#!/usr/bin/env python3
"""PointerLens tracer.

    python3 trace.py programs/01_copy_value.c             show every step
    python3 trace.py programs/01_copy_value.c -o t.json   also save the trace

It runs the C program with your own permissions, so only trace code you trust.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

TRACER = Path(__file__).resolve().parent / "tracer"
WRAPPED = ["malloc", "calloc", "realloc", "free"]


class TraceError(Exception):
    pass


def trace(source, stdin_text="", max_steps=500, timeout=60):
    """Compile and run a C file. Returns the whole trace as a dictionary."""
    source = Path(source).resolve()
    code = source.read_text()
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        program, helper = folder / "program", folder / "helper.o"
        subprocess.run(["gcc", "-O1", "-c", TRACER / "helper.c", "-o", helper],
                       check=True)
        # -ftrivial-auto-var-init=pattern fills unset locals with 0xFE bytes,
        # which is how the tracer knows a variable has no value yet.
        build = subprocess.run(
            ["gcc", "-g", "-O0", "-Wall", "-fno-stack-protector",
             "-fno-omit-frame-pointer", "-ftrivial-auto-var-init=pattern",
             source, helper, *[f"-Wl,--wrap={name}" for name in WRAPPED],
             "-lm", "-o", program],
            capture_output=True, text=True)
        if build.returncode != 0:
            raise TraceError("The program does not compile:\n" + build.stderr)

        (folder / "stdin").write_text(stdin_text)
        (folder / "stdout").touch()
        environment = dict(
            os.environ, PL_SOURCE=str(source), PL_STDIN=str(folder / "stdin"),
            PL_STDOUT=str(folder / "stdout"), PL_RESULT=str(folder / "result"),
            PL_MAX_STEPS=str(max_steps))
        try:
            run = subprocess.run(
                ["gdb", "-nx", "-batch", "-iex", "set debuginfod enabled off",
                 # hide any debug info of the C library, so we never step into it
                 "-iex", "set debug-file-directory /nonexistent",
                 "-x", TRACER / "tracer.py", program],
                env=environment, stdin=subprocess.DEVNULL,
                capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            raise TraceError(f"The program did not finish in {timeout} seconds.")
        if not (folder / "result").exists():
            raise TraceError("GDB failed:\n" + run.stderr)
        result = json.loads((folder / "result").read_text())
    if result["status"] == "tracer_error":
        raise TraceError("Bug in the tracer:\n" + result["error"])
    return {"file": source.name, "source": code.splitlines(),
            "warnings": build.stderr, **result}


# ---------- text view ----------

def text(node):
    """One node as short text, e.g. 5, {1, 2, ?} or -> a."""
    if node["kind"] == "array":
        parts = [text(n) for n in node["elements"]]
        if node["length"] > len(parts):
            parts.append("...")
        return "{" + ", ".join(parts) + "}"
    if node["kind"] == "struct":
        return "{" + ", ".join(f"{n['name']}: {text(n)}" for n in node["fields"]) + "}"
    if not node["initialised"]:
        return "?"
    if node["kind"] == "pointer":
        target = node["target"]
        if target["status"] == "valid":
            extra = f" + {target['offset']} bytes" if target["offset"] else ""
            return f"-> {target['label']}{extra}"
        if target["status"] == "null":
            return "NULL"
        if target["status"] == "text":
            return '-> "' + target["text"] + '"'
        words = {"freed": "DANGLING, freed", "past_end": "past the end of",
                 "finished_function": "DANGLING, variable of a finished function",
                 "stray": "not a variable", "function": "function",
                 "unknown": "address " + node["value"]}[target["status"]]
        return f"-> ({words}{' ' + target['label'] if target['label'] else ''})"
    if node["kind"] == "char":
        return f"'{node['char']}'"
    return str(node["value"])


def show(result):
    printed = ""
    for step in result["steps"]:
        if step["event"] == "exit":
            print(f"\n=== Step {step['step']}: program ended ===")
        else:
            source = result["source"][step["line"] - 1].strip()
            head = "about to run" if step["event"] == "line" else step["event"].upper() + " at"
            print(f"\n=== Step {step['step']}: {head} line {step['line']}: {source}")
        for node in step["globals"]:
            print(f"  global {node['name']} = {text(node)}")
        for frame in step["stack"]:
            print(f"  {frame['function']}()")
            for node in frame["variables"]:
                print(f"    {node['name']} = {text(node)}")
        for block in step["heap"]:
            state = f"freed at line {block['freed_line']}" if block["freed"] else \
                "{" + ", ".join(text(n) for n in block["elements"]) + "}"
            leak = "  <-- LEAK, never freed" if step["event"] == "exit" and not block["freed"] else ""
            print(f"  {block['label']} ({block['size']} bytes, line "
                  f"{block['allocated_line']}) = {state}{leak}")
        if step["output"] != printed:
            print("  printed: " + repr(step["output"][len(printed):]))
            printed = step["output"]
    last = result["steps"][-1]
    detail = f" ({last.get('reason') or last['signal']})" if last["event"] == "crash" else ""
    print(f"\nResult: {result['status']}{detail}")


def main():
    parser = argparse.ArgumentParser(description="Trace the memory of a C program.")
    parser.add_argument("source")
    parser.add_argument("-o", "--output", help="save the trace as JSON")
    parser.add_argument("-i", "--input", help="file to use as keyboard input")
    parser.add_argument("--max-steps", type=int, default=500)
    options = parser.parse_args()
    try:
        typed = Path(options.input).read_text() if options.input else ""
        result = trace(options.source, typed, options.max_steps)
    except (TraceError, OSError) as problem:
        sys.exit(str(problem))
    show(result)
    if options.output:
        Path(options.output).write_text(json.dumps(result, indent=1))
        print("Saved", options.output)


if __name__ == "__main__":
    main()
