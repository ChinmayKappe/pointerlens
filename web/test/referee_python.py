#!/usr/bin/env python3
"""Compares our Python engine with real Python, step by step.

    python3 test/referee_python.py            all programs
    python3 test/referee_python.py some.py    only these

For every line that runs, it checks the line, the function, every name, every
object, which names share an object, and the printed output.
"""
import ast
import builtins
import io
import json
import subprocess
import sys
import types
import warnings
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
RUN = """
import { trace } from '%s/python/interp.js';
import fs from 'fs';
const [file, stdin] = process.argv.slice(1);
const t = trace(fs.readFileSync(file, 'utf8'), { stdin });
const steps = t.steps.map(s => ({ ...s, stack: s.stack.map(f => ({ function: f.function, line: f.line, names: Object.fromEntries(f.variables.map(v => [v.name, small(v)])) })), objects: Object.fromEntries(s.heap.map(b => [b.label, [b.node.type, (b.node.elements || b.node.fields).map(e => [e.name ?? null, small(e)])]])) }));
function small(v) { return v.kind === 'pointer' ? { to: v.target.label } : { value: v.value }; }
console.log(JSON.stringify({ ...t, steps }));
""" % WEB
INPUT = "Asha\n70 80 90\n"


def record(path):
    """Runs a program in real Python and notes its state before every line."""
    source = path.read_text()
    tree = ast.parse(source)
    loops = {n.lineno for n in ast.walk(tree) if isinstance(n, ast.stmt) and not hasattr(n, 'body') and any(isinstance(c, (ast.ListComp, ast.SetComp, ast.DictComp)) for c in ast.walk(n))}
    starts = {n.lineno for n in ast.walk(tree) if isinstance(n, (ast.stmt, ast.excepthandler))}
    classes = {n.name for n in ast.walk(tree) if isinstance(n, ast.ClassDef)}
    out, steps, keep, last, inside = io.StringIO(), [], [], {}, set()
    typed = iter(INPUT.splitlines())

    def read(prompt=""):
        out.write(prompt)
        return next(typed)

    def quiet(name, v):
        return name.startswith("__") or isinstance(v, types.ModuleType) or (callable(v) and getattr(v, "__name__", "") == name)

    def state(event, frame):
        stack, objects, waiting = [], {}, []

        def small(v):
            mine = type(v).__module__ == "__main__" and not isinstance(v, (type, BaseException))
            if isinstance(v, (list, tuple, dict, set)) or mine:
                if id(v) not in objects:
                    keep.append(v)
                    objects[id(v)] = None
                    waiting.append(v)
                return {"to": id(v)}
            if isinstance(v, types.FunctionType):
                return {"value": f"{v.__name__}()"}
            if isinstance(v, BaseException):
                return {"value": type(v).__name__}
            return {"value": repr(v)}

        f = frame
        while f:
            if f.f_code.co_filename == "program" and not f.f_code.co_name.startswith("<") or f.f_code.co_name == "<module>" and f.f_code.co_filename == "program":
                stack.insert(0, {"function": f.f_code.co_name, "line": f.f_lineno, "names": {k: small(v) for k, v in f.f_locals.items() if k not in f.f_code.co_freevars and not quiet(k, v)}})
            f = f.f_back
        while waiting:
            v = waiting.pop(0)
            if isinstance(v, dict):
                parts = [[repr(k), small(x)] for k, x in v.items()]
            elif isinstance(v, (list, tuple, set)):
                parts = [[None, small(x)] for x in v]
            else:
                parts = [[k, small(x)] for k, x in vars(v).items()]
            objects[id(v)] = [type(v).__name__, parts]
        steps.append({"event": event, "line": frame.f_lineno, "stack": stack, "objects": objects, "output": out.getvalue()})

    def watch(frame, event, _):
        name = frame.f_code.co_name
        if frame.f_code.co_filename != "program" or name in classes or (name.startswith("<") and name != "<module>"):
            return None
        if event == "line" and frame.f_lineno not in starts:
            inside.add(frame)                      # in the middle of a statement that fills several lines
        elif event == "line":
            # Python reports a line again for every round of [x for ...] and when a long call ends.
            again = last.get(frame) == frame.f_lineno and (frame.f_lineno in loops or frame in inside)
            inside.discard(frame)
            last[frame] = frame.f_lineno
            if not again:
                state("line", frame)
        return watch

    space = {"__name__": "__main__", "print": lambda *a, **k: builtins.print(*a, **{"file": out, **k}), "input": read}
    space["print"].__name__, space["input"].__name__ = "print", "input"
    error = None
    code = compile(source, "program", "exec")
    sys.settrace(watch)
    try:
        exec(code, space)
    except Exception as e:  # noqa: BLE001  (the program's own error is what we want)
        error = [type(e).__name__, str(e)]
    finally:
        sys.settrace(None)
    return {"steps": steps, "error": error, "output": out.getvalue()}


def plain(step):
    """The same picture with objects numbered in one fixed way, so both sides can be compared."""
    numbers, objects, waiting = {}, {}, []

    def small(v):
        if "to" not in v:
            return v["value"]
        key = str(v["to"])
        if key not in numbers:
            numbers[key] = len(numbers)
            waiting.append(key)
        return f"object {numbers[key]}"

    source = {str(k): v for k, v in step["objects"].items()}
    stack = [[f["function"], f["line"], {k: small(f["names"][k]) for k in sorted(f["names"])}] for f in step["stack"]]
    while waiting:
        key = waiting.pop(0)
        kind, parts = source[key]
        objects[numbers[key]] = [kind, [[n, small(v)] for n, v in parts]]
    return {"line": step["line"], "stack": stack, "objects": objects, "output": step["output"]}


def compare(path):
    done = subprocess.run([sys.executable, __file__, "--record", str(path)], capture_output=True, text=True)
    if done.returncode:
        return path.name, 0, ["real Python failed: " + done.stderr[-500:]]
    real = json.loads(done.stdout)
    run = subprocess.run(["node", "--input-type=module", "-e", RUN, str(path), INPUT], capture_output=True, text=True)
    if run.returncode:
        return path.name, 0, [run.stderr[-700:]]
    ours = json.loads(run.stdout)
    wrong = []
    a = [plain(s) for s in ours["steps"] if s["event"] == "line"]
    b = [plain(s) for s in real["steps"]]
    for i, (x, y) in enumerate(zip(a, b)):
        if x != y:
            wrong += [f"step {i}, line {y['line']}: {k}\n      ours   {x[k]}\n      Python {y[k]}" for k in x if x[k] != y[k]]
            break
    if len(a) != len(b):
        wrong.append(f"{len(a)} steps but Python has {len(b)}: ours {[s['line'] for s in a][:60]} Python {[s['line'] for s in b][:60]}")
    end = ours["steps"][-1] if ours["steps"] else {"output": "", "event": ours.get("error")}
    error = [end["signal"], end["reason"]] if end["event"] == "crash" else None
    if error != real["error"]:
        wrong.append(f"ended with {error or end['event']}, but Python with {real['error']}")
    if end["output"] != real["output"]:
        pairs = zip(end["output"].split("\n"), real["output"].split("\n"))
        wrong.append("printed text: " + "; ".join(f"{x!r} but Python {y!r}" for x, y in pairs if x != y))
    return path.name, len(b), wrong


def expressions(path):
    """Every line of a text file is one expression: the value or the error must be the same."""
    lines = [x for x in path.read_text().splitlines() if x]
    code = "import('%s/python/interp.js').then(({trace}) => { const fs = require('fs'); console.log(JSON.stringify(fs.readFileSync(process.argv[1], 'utf8').split('\\n').filter(Boolean).map(x => { const t = trace('print(repr((' + x + ')))'), e = t.steps.at(-1); return t.status === 'crashed' ? e.signal + ': ' + e.reason : t.status === 'finished' ? e.output.slice(0, -1) : JSON.stringify(t.error || t.status); }))); })" % WEB
    ours = json.loads(subprocess.run(["node", "-e", code, str(path)], capture_output=True, text=True, check=True).stdout)
    wrong = []
    for x, mine in zip(lines, ours):
        try:
            real = repr(eval(x, {}))
        except Exception as e:  # noqa: BLE001
            real = f"{type(e).__name__}: {e}"
        if mine != real:
            wrong.append(f"{x}\n      ours   {mine}\n      Python {real}")
    return path.name, 0, wrong


def main():
    if sys.argv[1:2] == ["--record"]:
        print(json.dumps(record(Path(sys.argv[2]))))
        return
    files = [Path(f).resolve() for f in sys.argv[1:]] or sorted((WEB.parent / "programs/python").glob("*.py")) + sorted((WEB / "test/py").glob("*.py"))
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(compare, files))
    if not sys.argv[1:]:
        warnings.simplefilter("ignore")
        results.append(expressions(WEB / "test/py/expressions.txt"))
    bad = 0
    for name, steps, wrong in results:
        print(f"{'same     ' if not wrong else 'DIFFERENT'} {name} ({steps} steps)")
        for w in wrong:
            print("   ", w)
        bad += bool(wrong)
    print(f"\n{len(results) - bad} of {len(results)} files match Python {sys.version.split()[0]}, {sum(s for _, s, _ in results)} steps compared")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
