"""Run with:  python3 -m unittest discover tests"""
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from compare import AnswerError, check, make_question  # noqa: E402
from trace import trace  # noqa: E402

EXTRA = {
    "same names": '''#include <stdio.h>
void swap(int *a, int *b) {
    int t = *a;
    *a = *b;
    *b = t;
}
int main(void) {
    int a = 3, b = 7;
    int *p = &a;
    swap(&a, &b);
    *p = b;
    p = &b;
    return 0;
}''',
    "calls": '''#include <stdio.h>
int total = 1;
int add_one(int n) {
    n = n + 1;
    return n;
}
int main(void) {
    int x = 5, y = 0;
    float f = 0;
    char c = 'a';
    y = add_one(x);
    x = add_one(x);
    f = 0.1f;
    c = '5';
    total = 2;
    return 0;
}'''}


def setUpModule():
    global TRACES
    with tempfile.TemporaryDirectory() as folder:
        files = {f.name[:2]: f for f in sorted((ROOT / "programs").glob("*.c"))}
        for name, code in EXTRA.items():
            files[name] = Path(folder) / f"{name.replace(' ', '_')}.c"
            files[name].write_text(code)
        with ThreadPoolExecutor(4) as pool:
            TRACES = dict(zip(files, pool.map(trace, files.values())))


def ask(name, line, **changes):
    """Predict: everything stays as it was, except the changes given."""
    result = TRACES[name]
    index = next(i for i, s in enumerate(result["steps"]) if s["line"] == line)
    question = make_question(result, index)
    typed = {row.key: row.before for row in question.rows}
    depth = question.before.depth
    for label, value in changes.items():
        typed[(depth, question.before.functions[depth]), label] = value
    report = check(question, typed)
    return report, report.misconception and report.misconception.name


class EveryStep(unittest.TestCase):
    def questions(self):
        for name, result in TRACES.items():
            for i in range(len(result["steps"])):
                question = make_question(result, i)
                if question:
                    yield name, i, question

    def test_the_real_memory_is_always_correct(self):
        count = 0
        for name, i, question in self.questions():
            with self.subTest(program=name, step=i):
                typed = {r.key: question.after.show(r.key) for r in question.rows}
                self.assertEqual(check(question, typed).differences, [])
                count += 1
        self.assertGreater(count, 100)

    def test_each_single_wrong_box_is_found(self):
        for name, i, question in self.questions():
            right = {r.key: question.after.show(r.key) for r in question.rows}
            for row in question.rows:
                wrong = "?" if right[row.key] != "?" else \
                    ("NULL" if row.kind == "pointer" else "77")
                with self.subTest(program=name, step=i, row=row.label):
                    report = check(question, {**right, row.key: wrong})
                    self.assertEqual([d.row.key for d in report.differences], [row.key])
                    self.assertIsNone(report.misconception)

    def test_changing_nothing_is_never_a_misconception(self):
        for name, i, question in self.questions():
            with self.subTest(program=name, step=i):
                report = check(question, {r.key: r.before for r in question.rows})
                self.assertIsNone(report.misconception)


class Misconceptions(unittest.TestCase):
    def test_copy_value(self):
        report, found = ask("01", 9, p="-> b")
        self.assertEqual(found, "value_copy_moves_pointer")
        self.assertEqual({d.row.label: (d.predicted, d.actual) for d in report.differences},
                         {"a": ("5", "9"), "p": ("-> b", "-> a")})
        self.assertTrue(ask("01", 9, a="9")[0].correct)
        self.assertIsNone(ask("01", 9, a="8")[1])

    def test_copy_value_from_a_variable(self):
        self.assertEqual(ask("same names", 11, p="-> b")[1], "value_copy_moves_pointer")

    def test_copy_pointer(self):
        self.assertEqual(ask("02", 9, a="9")[1], "pointer_copy_copies_value")
        self.assertTrue(ask("02", 9, p="-> b")[0].correct)
        self.assertIsNone(ask("02", 9, p="NULL")[1])

    def test_swap_by_value(self):
        report, found = ask("03", 14, a="7", b="3")
        self.assertEqual(found, "call_changes_arguments")
        self.assertIn("a and b", report.misconception.message)
        self.assertTrue(ask("03", 14)[0].correct)
        self.assertIsNone(ask("03", 14, a="100")[1])

    def test_real_changes_through_a_call(self):
        self.assertTrue(ask("04", 14, a="7", b="3")[0].correct)
        self.assertTrue(ask("calls", 12, x="6")[0].correct)
        self.assertEqual(ask("calls", 11, x="6", y="6")[1], "call_changes_arguments")


class Answers(unittest.TestCase):
    def test_same_name_in_two_functions(self):
        result = TRACES["same names"]
        index = next(i for i, s in enumerate(result["steps"]) if s["line"] == 3)
        shown = {r.key: r.before for r in make_question(result, index).rows}
        self.assertEqual(shown[(1, "swap"), "a"], "-> main.a")
        self.assertEqual(shown[(0, "main"), "p"], "-> a")

    def test_ways_to_write_an_answer(self):
        for words in ("-> b", "->b", "b", "&b", " → b "):
            self.assertTrue(ask("02", 9, p=words)[0].correct, words)
        self.assertTrue(ask("06", 8, p="arr")[0].correct)       # arr means arr[0]
        self.assertTrue(ask("10", 15, squares="null")[0].correct)
        self.assertTrue(ask("10", 14, squares="freed")[0].correct)
        self.assertTrue(ask("calls", 13, f="0.1")[0].correct)
        self.assertTrue(ask("calls", 14, c="'5'")[0].correct)
        self.assertTrue(ask("calls", 14, c="5")[0].correct)

    def test_unreadable_answers(self):
        for changes in ({"p": "zebra"}, {"a": "five"}):
            with self.assertRaises(AnswerError):
                ask("02", 9, **changes)

    def test_freed_block_can_still_be_named(self):
        report, found = ask("11", 9)            # free(p): nothing changed
        self.assertEqual([(d.predicted, d.actual) for d in report.differences],
                         [("-> heap#1", "freed")])
        self.assertIsNone(found)

    def test_new_variable_must_be_filled_in(self):
        report, found = ask("01", 7)
        self.assertEqual([(d.row.label, d.predicted) for d in report.differences],
                         [("p", "(empty)")])
        self.assertIsNone(found)

    def test_no_question_for_crash_or_return(self):
        for name, line in (("08", 7), ("01", 12), ("03", 9)):
            result = TRACES[name]
            index = next(i for i, s in enumerate(result["steps"]) if s["line"] == line)
            self.assertIsNone(make_question(result, index))


if __name__ == "__main__":
    unittest.main()
