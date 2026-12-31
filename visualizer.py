#!/usr/bin/env python3
"""PointerLens desktop visualizer.

    python3 visualizer.py programs/01_copy_value.c

Keys: Right = next, Left = back, Home = first step, End = last step.
"""
import json
import sys
import threading
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, font, ttk

from compare import make_question
from layout import draw_step, problems
from predict_window import PredictWindow
from trace import TraceError, trace

FILL = {"panel": "#ffffff", "freed": "#ececec", "cell": "#eef4fb",
        "changed": "#ffe48a", "unset": "#e4e4e4", "bad": "#fbdcd6",
        "outline": "", "ghost": "#fbdcd6"}
EDGE = {"panel": "#8a94a3", "freed": "#a0a0a0", "cell": "#4a6fa5",
        "changed": "#a87b00", "unset": "#8c8c8c", "bad": "#b83217",
        "outline": "#4a6fa5", "ghost": "#b83217"}
DASHED = ("freed", "unset", "ghost")
RED, INK, GREY = "#b83217", "#1f2933", "#5f6b7a"


def describe(result, index):
    """The sentence under the diagram."""
    step = result["steps"][index]
    if step["event"] == "exit":
        lost = [b["label"] for b in step["heap"] if not b["freed"]]
        leak = f" Memory leak: {', '.join(lost)} was never freed." if lost else ""
        return f"The program ended with exit code {step['exit_code']}.{leak}"
    if step["event"] == "crash":
        why = {"double_free": "the same block was freed twice",
               "invalid_free": "free() was given an address that malloc did not return",
               }.get(step["reason"], {
                   "SIGSEGV": "it used memory it is not allowed to use",
                   "SIGFPE": "it did an impossible calculation, such as dividing by zero",
                   "SIGABRT": "it stopped itself (abort)",
               }.get(step["signal"], step["signal"]))
        return f"The program CRASHED at line {step['line']}: {why}."
    if step["event"] == "time_limit":
        return f"Stopped: line {step['line']} seems to run forever."
    message = f"Line {step['line']} runs next."
    if index == len(result["steps"]) - 1 and result["status"] == "step_limit":
        message += " Tracing stopped here: too many steps. Is there an endless loop?"
    return message


class Visualizer:
    def __init__(self, root):
        self.root = root
        self.path = None
        self.result = None
        self.index = 0
        self.question = None        # about the current step, or None
        self.predicting = None      # the open PredictWindow
        self.answer = None          # filled by the tracing thread
        root.title("PointerLens")
        root.geometry("1180x720")
        root.minsize(800, 500)
        family = "DejaVu Sans Mono" if "DejaVu Sans Mono" in font.families() \
            else font.nametofont("TkFixedFont").actual("family")
        # Negative sizes are pixels, so text fits the boxes made by layout.py.
        self.code_font = font.Font(family=family, size=-14)
        self.fonts = {
            "name": font.Font(family=family, size=-13),
            "title": font.Font(family=family, size=-13, weight="bold"),
            "small": font.Font(family=family, size=-11)}
        self.fonts["bad_title"] = self.fonts["title"]
        self.build()
        for key, move in (("<Right>", lambda: self.go(self.index + 1)),
                          ("<Left>", lambda: self.go(self.index - 1)),
                          ("<Home>", lambda: self.go(0)),
                          ("<End>", lambda: self.go(10 ** 9))):
            root.bind(key, lambda event, move=move: self.on_key(event, move))

    # ----- window -----

    def build(self):
        bar = ttk.Frame(self.root, padding=6)
        bar.pack(fill="x")
        ttk.Button(bar, text="Open...", command=self.choose).pack(side="left")
        self.run_button = ttk.Button(bar, text="Run again", command=self.run)
        self.run_button.pack(side="left", padx=(4, 16))
        self.back_buttons = [
            ttk.Button(bar, text="First", width=6, command=lambda: self.go(0)),
            ttk.Button(bar, text="< Back", command=lambda: self.go(self.index - 1))]
        self.next_buttons = [
            ttk.Button(bar, text="Next >", command=lambda: self.go(self.index + 1)),
            ttk.Button(bar, text="Last", width=6, command=lambda: self.go(10 ** 9))]
        for button in self.back_buttons + self.next_buttons:
            button.pack(side="left", padx=2)
        self.slider = ttk.Scale(bar, from_=0, to=1, length=170,
                                command=lambda v: self.go(round(float(v))))
        self.slider.pack(side="left", padx=10)
        self.counter = ttk.Label(bar)
        self.counter.pack(side="left")
        self.predict_button = ttk.Button(bar, text="Predict...", command=self.predict)
        self.predict_button.pack(side="left", padx=12)
        self.addresses = tk.BooleanVar(value=False)
        ttk.Checkbutton(bar, text="Show addresses", variable=self.addresses,
                        command=self.refresh).pack(side="right")

        self.message = tk.Label(self.root, anchor="w", justify="left", padx=10,
                                pady=6, bg="#eef1f5", fg=INK)
        self.message.pack(side="bottom", fill="x")
        self.message.bind("<Configure>", lambda e: self.message.configure(
            wraplength=e.width - 20))

        panes = ttk.PanedWindow(self.root, orient="horizontal")
        panes.pack(fill="both", expand=True, padx=6, pady=(0, 6))
        left, right = ttk.Frame(panes), ttk.Frame(panes)
        panes.add(left, weight=2)
        panes.add(right, weight=3)

        # The bottom boxes are packed first, so a small window keeps them.
        self.output = self.text_box(left, "Program output", 5, "bottom")
        self.typed = self.text_box(left, "Keyboard input (type it, then Run again)",
                                   2, "bottom")
        self.typed.configure(state="normal", bg="white")
        code_frame = ttk.Frame(left)
        code_frame.pack(fill="both", expand=True)
        self.code = tk.Text(code_frame, font=self.code_font, width=48, wrap="none",
                            state="disabled", bg="#fbfbfb", fg=INK, padx=6)
        scroll = ttk.Scrollbar(code_frame, command=self.code.yview)
        self.code.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right", fill="y")
        self.code.pack(side="left", fill="both", expand=True)
        self.code.tag_configure("now", background="#ffe48a")
        self.code.tag_configure("crash", background="#f7b7aa")

        self.canvas = tk.Canvas(right, bg="#f6f7f9", highlightthickness=0)
        across = ttk.Scrollbar(right, orient="horizontal", command=self.canvas.xview)
        down = ttk.Scrollbar(right, command=self.canvas.yview)
        self.canvas.configure(xscrollcommand=across.set, yscrollcommand=down.set)
        across.pack(side="bottom", fill="x")
        down.pack(side="right", fill="y")
        self.canvas.pack(fill="both", expand=True)
        self.say("Open a C program to begin.")
        self.update_buttons()

    def text_box(self, parent, title, height, side):
        frame = ttk.Frame(parent)
        frame.pack(side=side, fill="x")
        ttk.Label(frame, text=title).pack(anchor="w", pady=(6, 2))
        box = tk.Text(frame, height=height, width=48, font=self.code_font,
                      state="disabled", bg="#f1f1f1", fg=INK, padx=6)
        box.pack(fill="x")
        return box

    @staticmethod
    def write(box, words):
        box.configure(state="normal")
        box.delete("1.0", "end")
        box.insert("1.0", words)
        box.configure(state="disabled")

    def say(self, words, bad=False):
        self.message.configure(text=words, fg=RED if bad else INK)

    # ----- running a program -----

    def choose(self):
        name = filedialog.askopenfilename(
            initialdir=self.path.parent if self.path else Path(__file__).parent / "programs",
            filetypes=[("C programs and saved traces", "*.c *.json"), ("All files", "*")])
        if name:
            self.open(name)

    def open(self, name):
        self.path = Path(name)
        self.run()

    def run(self):
        """Trace in a second thread, so that the window does not freeze."""
        if self.path is None or self.answer is not None:
            return
        self.close_prediction()
        self.answer = []
        self.update_buttons()
        self.say("Running the program...")
        typed = self.typed.get("1.0", "end")
        threading.Thread(target=self.work, args=(self.path, typed, self.answer),
                         daemon=True).start()
        self.root.after(50, self.wait)

    @staticmethod
    def work(path, typed, answer):
        try:
            if path.suffix == ".json":
                answer.append(json.loads(path.read_text()))
            else:
                answer.append(trace(path, typed))
        except (TraceError, OSError, ValueError) as problem:
            answer.append(str(problem))
        except Exception as problem:    # never leave the window waiting
            answer.append(f"Unexpected problem: {problem!r}")

    def wait(self):
        if not self.answer:
            self.root.after(50, self.wait)
            return
        answer, self.answer = self.answer[0], None
        if isinstance(answer, str):
            self.result = None
            self.canvas.delete("all")
            try:
                self.write(self.code, self.numbered(self.path.read_text().splitlines()))
            except (OSError, ValueError):
                self.write(self.code, "")
            self.write(self.output, "")
            self.counter.configure(text="")
            self.say(answer, bad=True)
            self.update_buttons()
            return
        self.show(answer)

    @staticmethod
    def numbered(lines):
        return "\n".join(f"{i:3}  {line}" for i, line in enumerate(lines, 1))

    def show(self, result):
        self.result = result
        self.root.title(f"PointerLens - {result['file']}")
        self.write(self.code, self.numbered(result["source"]))
        self.index = 0
        self.slider.configure(to=max(len(result["steps"]) - 1, 1))
        self.refresh()

    # ----- moving through the steps -----

    def on_key(self, event, move):
        if event.widget is not self.typed:
            move()

    def go(self, index):
        if self.result is None:
            return
        index = max(0, min(index, len(self.result["steps"]) - 1))
        if index != self.index:
            self.close_prediction()
            self.index = index
            self.refresh()

    def predict(self):
        """Ask the student what the highlighted line will do."""
        self.close_prediction()
        self.predicting = PredictWindow(self.root, self.question, self.code_font,
                                        lambda: self.go(self.question.end))

    def close_prediction(self):
        if self.predicting is not None:
            self.predicting.destroy()
            self.predicting = None

    def update_buttons(self):
        def switch(button, on):
            button.state(["!disabled" if on else "disabled"])
        ready = self.result is not None and self.answer is None
        switch(self.run_button, self.path is not None and self.answer is None)
        switch(self.slider, ready)
        switch(self.predict_button, ready and self.question is not None)
        for button in self.back_buttons:
            switch(button, ready and self.index > 0)
        for button in self.next_buttons:
            switch(button, ready and self.index < len(self.result["steps"]) - 1)

    def refresh(self):
        if self.result is None:
            return
        steps = self.result["steps"]
        step = steps[self.index]
        previous = steps[self.index - 1] if self.index else None
        self.question = make_question(self.result, self.index)
        self.slider.set(self.index)
        self.counter.configure(text=f"Step {self.index + 1} of {len(steps)}")
        self.update_buttons()

        self.code.tag_remove("now", "1.0", "end")
        self.code.tag_remove("crash", "1.0", "end")
        if step["line"]:
            tag = "now" if step["event"] == "line" else "crash"
            self.code.tag_add(tag, f"{step['line']}.0", f"{step['line'] + 1}.0")
            self.code.see(f"{step['line']}.0")
        self.write(self.output, step["output"])
        self.output.see("end")

        notes = problems(step)
        bad = bool(notes) or step["event"] in ("crash", "time_limit") \
            or (step["event"] == "exit" and any(not b["freed"] for b in step["heap"]))
        self.say(" ".join([describe(self.result, self.index)] + notes), bad)
        self.draw(draw_step(step, previous, self.addresses.get()))

    # ----- drawing -----

    def draw(self, drawing):
        canvas = self.canvas
        canvas.delete("all")
        for box in drawing.boxes:
            canvas.create_rectangle(
                box.x, box.y, box.x + box.w, box.y + box.h,
                fill=FILL[box.style], outline=EDGE[box.style],
                dash=(4, 3) if box.style in DASHED else ())
            if box.text and box.text != "●":
                canvas.create_text(box.x + box.w / 2, box.y + box.h / 2,
                                   text=box.text, font=self.fonts["name"],
                                   fill=RED if box.style in ("bad", "ghost") else INK)
        for word in drawing.words:
            colour = {"small": GREY, "bad_title": RED}.get(word.style, INK)
            canvas.create_text(word.x, word.y, text=word.text, fill=colour,
                               font=self.fonts[word.style], anchor=word.anchor)
        for arrow in drawing.arrows:
            colour = RED if arrow.bad else INK
            x, y = arrow.points[0]
            canvas.create_oval(x - 4, y - 4, x + 4, y + 4, fill=colour, outline="")
            canvas.create_line(arrow.points, smooth=True, arrow="last", width=2,
                               fill=colour, dash=(6, 3) if arrow.bad else ())
        canvas.configure(scrollregion=(0, 0, drawing.width, drawing.height))


def main():
    try:
        root = tk.Tk()
    except tk.TclError as problem:
        sys.exit(f"Cannot open a window: {problem}")
    window = Visualizer(root)
    if len(sys.argv) > 1:
        window.open(sys.argv[1])
    root.mainloop()


if __name__ == "__main__":
    main()
