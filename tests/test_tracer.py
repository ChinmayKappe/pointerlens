"""Run with:  python3 -m unittest discover tests

The expected values were worked out by hand from the C code.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from trace import TraceError, text, trace  # noqa: E402


def program(number, **options):
    return trace(next((ROOT / "programs").glob(f"{number:02}_*.c")), **options)


def snippet(code, **options):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "test.c"
        path.write_text("#include <stdio.h>\n#include <stdlib.h>\n" + code)
        return trace(path, **options)


def at(result, line, visit=0):
    """The step where this line is about to run."""
    return [s for s in result["steps"]
            if s["line"] == line and s["event"] == "line"][visit]


def values(step, frame=-1):
    return {n["name"]: text(n) for n in step["stack"][frame]["variables"]}


class SamplePrograms(unittest.TestCase):
    def test_all_programs_end_as_expected(self):
        crashes = {8: None, 9: None, 13: "double_free"}
        for number in range(1, 16):
            with self.subTest(program=number):
                result = program(number)
                last = result["steps"][-1]
                json.dumps(result, allow_nan=False)
                if number in crashes:
                    self.assertEqual(result["status"], "crashed")
                    self.assertEqual(last["reason"], crashes[number])
                else:
                    self.assertEqual(result["status"], "finished")
                    self.assertEqual((last["event"], last["exit_code"]), ("exit", 0))
                    leaks = [b["label"] for b in last["heap"] if not b["freed"]]
                    self.assertEqual(leaks, ["heap#1"] if number == 12 else [])

    def test_01_copy_value(self):
        result = program(1)
        self.assertEqual(values(at(result, 9)), {"a": "5", "b": "9", "p": "-> a", "q": "-> b"})
        self.assertEqual(values(at(result, 10)), {"a": "9", "b": "9", "p": "-> a", "q": "-> b"})

    def test_02_copy_pointer(self):
        self.assertEqual(values(at(program(2), 10)),
                         {"a": "5", "b": "9", "p": "-> b", "q": "-> b"})

    def test_03_swap_by_value(self):
        end = at(program(3), 9)
        self.assertEqual(values(end), {"x": "7", "y": "3", "temp": "3"})
        self.assertEqual(values(end, 0), {"a": "3", "b": "7"})

    def test_04_swap_by_pointer(self):
        end = at(program(4), 9)
        self.assertEqual(values(end), {"x": "-> a", "y": "-> b", "temp": "3"})
        self.assertEqual(values(end, 0), {"a": "7", "b": "3"})

    def test_05_pointer_arithmetic(self):
        result = program(5)
        self.assertEqual(values(at(result, 9))["p"], "-> marks[1]")
        self.assertEqual(values(at(result, 11)),
                         {"marks": "{40, 60, 70, 85}", "p": "-> marks[3]"})

    def test_06_array_pointer(self):
        result = program(6)
        self.assertEqual(values(at(result, 8))["p"], "?")
        self.assertEqual(values(at(result, 10)), {"arr": "{1, 2, 30}", "p": "-> arr[0]"})

    def test_07_uninitialised_variable(self):
        self.assertEqual(values(at(program(7), 9))["sum"], "?")

    def test_08_and_09_bad_pointers(self):
        last = program(8)["steps"][-1]
        self.assertEqual((last["line"], last["signal"], values(last)["p"]), (7, "SIGSEGV", "?"))
        last = program(9)["steps"][-1]
        self.assertEqual((last["line"], values(last)["p"]), (17, "NULL"))

    def test_10_malloc(self):
        result = program(10)
        self.assertEqual([text(n) for n in at(result, 13)["heap"][0]["elements"]], ["0", "1", "4"])
        self.assertEqual(values(at(result, 16))["squares"], "NULL")

    def test_11_use_after_free(self):
        step = at(program(11), 11)
        self.assertEqual(step["stack"][0]["variables"][0]["target"],
                         {"status": "freed", "label": "heap#1"})
        self.assertEqual((step["heap"][0]["allocated_line"], step["heap"][0]["freed_line"]), (7, 9))

    def test_14_past_end(self):
        p = at(program(14), 11, 3)["stack"][0]["variables"]
        self.assertEqual({n["name"]: n for n in p}["p"]["target"]["status"], "past_end")

    def test_15_linked_list(self):
        result = program(15)
        step = at(result, 31)
        self.assertEqual(values(step)["head"], "-> heap#2")
        self.assertEqual([text(b["elements"][0]) for b in step["heap"]],
                         ["{data: 10, next: NULL}", "{data: 20, next: -> heap#1}"])
        self.assertEqual(max(len(s["stack"]) for s in result["steps"]), 4)


class OtherCases(unittest.TestCase):
    def test_types(self):
        result = snippet('''int counter = 4;
int twice(int n) { return 2 * n; }
int main(void) {
    float f = 2.5f; char c = 'x'; char word[4] = "hi";
    int grid[2][2] = {{1, 2}, {3, 4}};
    const char *text = "hello"; int (*g)(int) = twice;
    void *v = &grid[1][0]; int (*row)[2] = &grid[1];
    return 0;
}''')
        step = at(result, 10)
        self.assertEqual(text(step["globals"][0]), "4")
        self.assertEqual(values(step), {
            "f": "2.5", "c": "'x'", "word": "{'h', 'i', '\\0', '\\0'}",
            "grid": "{{1, 2}, {3, 4}}", "text": '-> "hello"',
            "g": "-> (function twice)", "v": "-> grid[1]", "row": "-> grid[1]"})

    def test_pointer_to_finished_function(self):
        result = snippet('''int *make(void) { int x = 5; int *p = &x; return p; }
int main(void) {
    int *q = make();
    return 0;
}''')
        self.assertEqual(at(result, 6)["stack"][0]["variables"][0]["target"]["status"],
                         "finished_function")

    def test_second_call_starts_without_old_locals(self):
        result = snippet('''int f(int n) {
    int x = n;
    return x;
}
int main(void) {
    int r = f(1) + f(2);
    return r - 3;
}''')
        self.assertEqual(values(at(result, 4, 0)), {"n": "1"})
        self.assertEqual(values(at(result, 4, 1)), {"n": "2"})
        self.assertEqual(values(at(result, 9)), {"r": "3"})

    def test_keyboard_input(self):
        result = snippet('int main(void) {\n int n;\n scanf("%d", &n);\n return 0;\n}',
                         stdin_text="12\n")
        self.assertEqual(values(at(result, 6))["n"], "12")

    def test_exit_and_realloc(self):
        result = snippet('''int main(void) {
    int *p = malloc(4);
    *p = 7;
    p = realloc(p, 8);
    exit(3);
}''')
        last = result["steps"][-1]
        self.assertEqual((last["event"], last["exit_code"]), ("exit", 3))
        self.assertEqual([b["freed"] for b in last["heap"]], [True, False])
        self.assertEqual(text(at(result, 7)["heap"][1]["elements"][0]), "7")

    def test_free_of_local_variable(self):
        result = snippet("int main(void) {\n int a = 1; int *p = &a;\n free(p);\n return 0;\n}")
        self.assertEqual(result["steps"][-1]["reason"], "invalid_free")

    def test_programs_that_never_end(self):
        self.assertEqual(snippet("int main(void) {\n while (1);\n}",
                                 max_steps=20)["status"], "step_limit")
        self.assertEqual(snippet("int main(void) {\n int i = 0;\n while (1)\n  i++;\n}")["status"],
                         "time_limit")

    def test_compile_error(self):
        with self.assertRaises(TraceError):
            snippet("int main(void) { return x; }")


if __name__ == "__main__":
    unittest.main()
