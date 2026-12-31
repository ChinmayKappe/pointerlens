"""Run with:  python3 -m unittest discover tests"""
import json
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from layout import draw_step, leaves, problems  # noqa: E402
from trace import trace  # noqa: E402

MIXED = '''#include <stdlib.h>
struct P { int id; char tag[3]; int *score; };
int total = 3;
int main(void) {
    int marks[10] = {40, 55, 70, 85, 1, 2, 3, 4, 5, 6};
    struct P team[2] = {{1, "a", &marks[2]}, {2, "b", &marks[9]}};
    int grid[2][3] = {{1, 2, 3}, {4, 5, 6}};
    int *row = grid[1];
    int **list = malloc(2 * sizeof(int *));
    list[0] = &total;
    list[1] = malloc(2 * sizeof(int));
    int *end = list[1] + 2;
    void *raw = malloc(5);
    return 0;
}'''


def setUpModule():
    global TRACES
    with tempfile.TemporaryDirectory() as folder:
        mixed = Path(folder) / "mixed.c"
        mixed.write_text(MIXED)
        files = sorted((ROOT / "programs").glob("*.c")) + [mixed]
        with ThreadPoolExecutor(4) as pool:
            TRACES = dict(zip([f.name[:2] for f in files], pool.map(trace, files)))


def steps():
    for name, result in TRACES.items():
        previous = None
        for step in result["steps"]:
            for addresses in (False, True):
                yield name, step, draw_step(step, previous, addresses)
            previous = step


def overlap(a, b):
    return a.x < b.x + b.w and b.x < a.x + a.w and a.y < b.y + b.h and b.y < a.y + a.h


class LayoutTest(unittest.TestCase):
    def test_boxes_do_not_overlap_and_fit(self):
        for name, step, drawing in steps():
            with self.subTest(program=name, step=step["step"]):
                cells = [b for b in drawing.boxes
                         if b.style not in ("panel", "freed", "outline")]
                panels = [b for b in drawing.boxes if b.style in ("panel", "freed")]
                for group in (cells, panels):
                    for i, box in enumerate(group):
                        self.assertFalse(any(overlap(box, o) for o in group[i + 1:]))
                for cell in cells:
                    self.assertTrue(any(
                        p.x <= cell.x and p.y <= cell.y and cell.x + cell.w <= p.x + p.w
                        and cell.y + cell.h <= p.y + p.h for p in panels), cell)
                for x, y in [pt for a in drawing.arrows for pt in a.points]:
                    self.assertTrue(0 <= x <= drawing.width and 0 <= y <= drawing.height)

    def test_every_arrow_pointer_has_an_arrow(self):
        for name, step, drawing in steps():
            nodes = step["globals"] + [v for f in step["stack"] for v in f["variables"]] \
                + [e for b in step["heap"] for e in b["elements"]]
            status = [n["target"]["status"] for node in nodes for n in leaves(node)
                      if n["kind"] == "pointer"]
            with self.subTest(program=name, step=step["step"]):
                self.assertEqual(sum(not a.bad for a in drawing.arrows), status.count("valid"))
                self.assertEqual(sum(a.bad for a in drawing.arrows),
                                 status.count("freed") + status.count("past_end"))

    def test_arrow_ends_at_the_right_box(self):
        def ends(name, line):
            result = TRACES[name]
            step = next(s for s in result["steps"] if s["line"] == line)
            drawing = draw_step(step)
            x, y = drawing.arrows[0].points[-1]
            return next(b.text for b in drawing.boxes if b.style == "cell"
                        and b.x <= x <= b.x + b.w and b.y <= y <= b.y + b.h)
        self.assertEqual(ends("02", 9), "5")     # before p = q
        self.assertEqual(ends("02", 10), "9")    # after p = q
        self.assertEqual(ends("05", 9), "55")    # p = marks + 1

    def test_changed_values_are_marked(self):
        all_steps = TRACES["01"]["steps"]
        changed = [b.text for b in draw_step(all_steps[4], all_steps[3]).boxes
                   if b.style == "changed"]
        self.assertEqual(changed, ["9"])

    def test_problems(self):
        def last(name):
            return problems(TRACES[name]["steps"][-2])
        self.assertEqual(last("01"), [])
        self.assertEqual(last("11"), ["p is dangling: heap#1 was freed at line 9."])
        self.assertEqual(last("mi"), ["end points past the end of heap#2."])


class WindowTest(unittest.TestCase):
    def setUp(self):
        try:
            import tkinter
            self.root = tkinter.Tk()
        except Exception as problem:
            self.skipTest(f"no window possible: {problem}")
        from visualizer import Visualizer
        self.window = Visualizer(self.root)
        self.addCleanup(self.root.destroy)

    def open(self, path):
        self.window.open(path)
        limit = time.time() + 30
        while self.window.answer is not None and time.time() < limit:
            self.root.update()
            time.sleep(0.01)

    def test_buttons(self):
        w = self.window
        self.open(ROOT / "programs" / "01_copy_value.c")
        self.assertEqual(w.counter["text"], "Step 1 of 8")
        self.assertTrue(w.back_buttons[1].instate(["disabled"]))
        w.next_buttons[0].invoke()
        self.assertEqual(w.message["text"], "Line 7 runs next.")
        w.next_buttons[1].invoke()
        self.assertEqual(w.message["text"], "The program ended with exit code 0.")
        self.assertEqual(w.output.get("1.0", "end").strip(), "9 9")
        self.assertTrue(w.next_buttons[0].instate(["disabled"]))
        w.back_buttons[1].invoke()
        self.assertEqual(w.index, 6)

    def test_predict(self):
        w = self.window
        self.open(ROOT / "programs" / "01_copy_value.c")
        w.go(3)
        w.predict_button.invoke()
        dialog = w.predicting
        entry = dialog.entries[(0, "main"), "p"]
        self.assertEqual(entry.get(), "-> a")
        entry.delete(0, "end")
        entry.insert(0, "zebra")
        dialog.check_button.invoke()
        self.assertIn("no variable called 'zebra'", dialog.verdict["text"])
        entry.delete(0, "end")
        entry.insert(0, "-> b")
        dialog.check_button.invoke()
        self.assertIn("You moved the arrow of p", dialog.verdict["text"])
        self.assertEqual(dialog.results[(0, "main"), "a"]["text"], "really 9")
        dialog.next_button.invoke()
        self.assertEqual(w.index, 4)
        w.predict_button.invoke()
        w.go(5)                                 # moving on closes the question
        self.assertIsNone(w.predicting)
        w.go(10 ** 9)
        self.assertTrue(w.predict_button.instate(["disabled"]))

    def test_crash_compile_error_and_saved_trace(self):
        self.open(ROOT / "programs" / "13_double_free.c")
        self.window.go(10 ** 9)
        self.assertIn("CRASHED at line 13: the same block was freed twice",
                      self.window.message["text"])
        with tempfile.TemporaryDirectory() as folder:
            broken = Path(folder) / "broken.c"
            broken.write_text("int main(void) { return x; }")
            self.open(broken)
            self.assertIn("does not compile", self.window.message["text"])
            saved = Path(folder) / "saved.json"
            saved.write_text(json.dumps(TRACES["02"]))
            self.open(saved)
            self.assertEqual(self.window.counter["text"], "Step 1 of 8")


if __name__ == "__main__":
    unittest.main()
