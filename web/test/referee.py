#!/usr/bin/env python3
"""Compares the browser engine with real GDB, step by step.

    python3 test/referee.py            all programs (needs Linux, gcc and gdb)
    python3 test/referee.py some.c     only these

For every step of every program it checks the line, the function, every
variable, every heap block, every pointer target and the printed output.
"""
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB.parent))
from trace import trace  # noqa: E402

RUN = """
import { trace } from '%s/engine/interp.js';
import fs from 'fs';
const [file, stdin] = process.argv.slice(1);
console.log(JSON.stringify(trace(fs.readFileSync(file, 'utf8'), { stdin, maxSteps: 500 })));
""" % WEB
INPUT = "42 2.5\nAsha x\n"
UNSET = -16843010           # what gcc puts in unset ints; sums with it are unset too


def value(node):
    """A node as something that must be equal in both engines."""
    kind = node["kind"]
    if kind == "array":
        return [value(n) for n in node["elements"]]
    if kind == "struct":
        return {n["name"]: value(n) for n in node["fields"]}
    if not node["initialised"]:
        return "unset"
    if kind == "pointer":
        t = node["target"]
        return (t["status"], t["label"], t.get("offset"), t.get("text"))
    if kind == "int" and abs(int(node["value"]) - UNSET) < 1000000:
        return "unset"
    if kind == "int":
        return int(node["value"])       # very large numbers are written as text in JSON
    return node.get("char") if kind == "char" else node["value"]


def step(s):
    return {
        "event": s["event"], "line": s["line"], "function": s["function"], "output": s["output"],
        "signal": s.get("signal"), "reason": s.get("reason"),
        "globals": {n["name"]: value(n) for n in s["globals"]},
        "stack": [(f["function"], f["line"], [(n["name"], n["kind"], n["size"], value(n)) for n in f["variables"]]) for f in s["stack"]],
        "heap": [(b["label"], b["size"], b["freed"], b["allocated_line"], b["freed_line"], [value(n) for n in b["elements"]]) for b in s["heap"]],
    }


def without_quiet_returns(ours, real):
    """When a recursive call returns to the same line number one level up, GDB's
    "step" does not stop there. We do, so leave out exactly those steps."""
    kept = []
    for i, s in enumerate(ours):
        before, there = ours[i - 1], real[len(kept)] if len(kept) < len(real) else None
        quiet = i and s["line"] == before["line"] and s["function"] == before["function"] \
            and len(s["stack"]) == len(before["stack"]) - 1
        if not (quiet and s != there):
            kept.append(s)
    return kept


def compare(path):
    typed = INPUT if path.stem == "input" else ""
    real = trace(path, typed)
    out = subprocess.run(["node", "--input-type=module", "-e", RUN, str(path), typed], capture_output=True, text=True)
    if out.returncode:
        return path.name, 0, [out.stderr[-600:]]
    ours = json.loads(out.stdout)
    wrong = []
    if ours["status"] != real["status"]:
        wrong.append(f"status {ours['status']} {ours.get('error')} but GDB says {real['status']}")
    if real["status"] == "finished" and ours["steps"] and ours["steps"][-1].get("exit_code") != real["steps"][-1]["exit_code"]:
        wrong.append("exit code")
    a, b = [json.loads(json.dumps(step(s))) for s in ours["steps"]], [json.loads(json.dumps(step(s))) for s in real["steps"]]
    a = without_quiet_returns(a, b)
    for i, (x, y) in enumerate(zip(a, b)):
        if x != y:
            wrong += [f"step {i}, line {y['line']}: {k}\n      ours {x[k]}\n      GDB  {y[k]}" for k in x if x[k] != y[k]]
            break
    if len(a) != len(b):
        wrong.append(f"{len(a)} steps but GDB has {len(b)}")
    return path.name, len(b), wrong


def main():
    files = [Path(f).resolve() for f in sys.argv[1:]] or sorted((WEB.parent / "programs").glob("*.c")) + sorted((WEB / "test/c").glob("*.c"))
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(compare, files))
    bad = 0
    for name, steps, wrong in results:
        print(f"{'same     ' if not wrong else 'DIFFERENT'} {name} ({steps} steps)")
        for w in wrong:
            print("   ", w)
        bad += bool(wrong)
    print(f"\n{len(files) - bad} of {len(files)} programs match GDB, {sum(s for _, s, _ in results)} steps compared")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
