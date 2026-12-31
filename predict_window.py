"""The window where a student types what memory looks like after a line."""
import tkinter as tk
from tkinter import ttk

from compare import AnswerError, check

GREEN, RED, INK = "#1c7c3c", "#b83217", "#1f2933"
HELP = ("The boxes show memory now. Change what you think will be different.\n"
        "Arrow: -> a     No value yet: ?     Null pointer: NULL     "
        "Freed block: freed")


class PredictWindow(tk.Toplevel):
    def __init__(self, parent, question, code_font, show_result):
        super().__init__(parent)
        self.question = question
        self.show_result = show_result      # moves the diagram to the next step
        self.entries, self.results = {}, {}
        self.title("Predict")
        self.geometry("620x560")
        self.minsize(480, 320)

        top = ttk.Frame(self, padding=10)
        top.pack(fill="x")
        ttk.Label(top, text=f"What is in memory after line {question.line}?").pack(anchor="w")
        tk.Label(top, text=question.source, font=code_font, bg="#ffe48a", fg=INK,
                 padx=8, pady=4).pack(anchor="w", pady=6)
        words = HELP
        if question.new_blocks:
            words += "\nThis line creates a heap block called " \
                     + ", ".join(question.new_blocks) + "."
        self.help = ttk.Label(top, text=words, justify="left")
        self.help.pack(anchor="w")

        # Packed before the rows, so that a small window keeps the buttons.
        bottom = ttk.Frame(self, padding=10)
        bottom.pack(side="bottom", fill="x")
        self.verdict = tk.Label(bottom, justify="left", anchor="w", fg=INK)
        self.verdict.pack(fill="x", pady=(0, 8))
        self.verdict.bind("<Configure>", lambda e: self.verdict.configure(
            wraplength=max(e.width - 10, 100)))
        self.check_button = ttk.Button(bottom, text="Check", command=self.check)
        self.check_button.pack(side="left")
        self.next_button = ttk.Button(bottom, text="Show in diagram",
                                      command=self.finish, state="disabled")
        self.next_button.pack(side="left", padx=6)

        middle = ttk.Frame(self)
        middle.pack(fill="both", expand=True, padx=10)
        canvas = tk.Canvas(middle, highlightthickness=0, bg="#f6f7f9")
        scroll = ttk.Scrollbar(middle, command=canvas.yview)
        canvas.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right", fill="y")
        canvas.pack(side="left", fill="both", expand=True)
        table = tk.Frame(canvas, bg="#f6f7f9", padx=8, pady=6)
        canvas.create_window(0, 0, window=table, anchor="nw")
        table.bind("<Configure>", lambda e: canvas.configure(
            scrollregion=canvas.bbox("all")))

        title, line = None, 0
        for row in question.rows:
            if row.title != title:
                title = row.title
                tk.Label(table, text=title, bg="#f6f7f9", fg=INK, font=code_font
                         ).grid(row=line, column=0, columnspan=3, sticky="w", pady=(8, 2))
                line += 1
            tk.Label(table, text=row.label, font=code_font, bg="#f6f7f9", fg=INK
                     ).grid(row=line, column=0, sticky="w", padx=(12, 10))
            entry = tk.Entry(table, font=code_font, width=20, bg="white", fg=INK)
            entry.insert(0, row.before)
            entry.grid(row=line, column=1, pady=2)
            entry.bind("<Return>", lambda e: self.check())
            result = tk.Label(table, font=code_font, bg="#f6f7f9")
            result.grid(row=line, column=2, sticky="w", padx=10)
            self.entries[row.key], self.results[row.key] = entry, result
            line += 1

    def check(self):
        if self.check_button.instate(["disabled"]):
            return
        typed = {key: entry.get() for key, entry in self.entries.items()}
        try:
            report = check(self.question, typed)
        except AnswerError as problem:
            self.verdict.configure(text=str(problem), fg=RED)
            return
        wrong = {d.row.key: d for d in report.differences}
        for key, label in self.results.items():
            if key in wrong:
                label.configure(text=f"really {wrong[key].actual}", fg=RED)
                self.entries[key].configure(disabledbackground="#fbdcd6")
            else:
                label.configure(text="ok", fg=GREEN)
                self.entries[key].configure(disabledbackground="#ddf1e2")
            self.entries[key].configure(state="disabled", disabledforeground=INK)
        if report.correct:
            words, colour = "Correct! Your picture of memory matches the real one.", GREEN
        elif report.misconception:
            words, colour = report.misconception.message, RED
        else:
            count = len(wrong)
            words = f"{count} {'box is' if count == 1 else 'boxes are'} different. " \
                    "Compare them with the line of code."
            colour = RED
        self.verdict.configure(text=words, fg=colour)
        self.check_button.state(["disabled"])       # one try, then see the answer
        self.next_button.state(["!disabled"])

    def finish(self):
        self.destroy()
        self.show_result()
