# PointerLens

## Website, app and extension

The newest part of the project runs C and Python in the browser, with no compiler,
no installed Python and no server. A button switches between the two languages.

| You want | Use |
|---|---|
| One offline file for a lab computer or phone | `downloads/pointerlens.html` (open it in a browser) |
| The VS Code extension | `downloads/pointerlens-vscode.vsix` (Extensions, `…` menu, Install from VSIX) |
| A website to put online | the `site/` folder, on any static host over HTTPS. It can then be installed as an app |
| Any other editor | the offline file in Chrome or Edge, then **Follow a file** |

All the code is also in one PDF with page numbers: [site/code.pdf](site/code.pdf), or
https://pointerlens.vercel.app/code.pdf. After a change, make it again with
`python3 web/code_pdf.py`.

What it does:

- **Draw your memory**: the student draws what a line will do, by dragging arrows. Fifteen wrong ideas are recognised: seven for C, eight for Python.
- **The code you drew**: finds the line that the wrong picture is right for, and runs it to be sure.
- **Did you mean this line?**: for small slips (a missing `;`, a wrong spelling, `=` for `==`, one step too far in a loop). It writes possible corrections, runs the program with each one, and shows a line only if the mistake is gone. Mistakes that are wrong ideas, such as use after free, get no correction: their history explains them.
- **Guide**: a tick box above the code, off at first. While the student types, a list offers their own names, functions and whole lines that fit the program. Up, Down, Enter or Tab, Escape; Ctrl+Space opens it.
- **Bug history**: every memory mistake is traced back to the lines that caused it.
- **Practice**: endless new programs, more often about ideas the student gets wrong. Some ask the student to write the line for a picture.
- **Class table**: students share a code with counts only; the teacher sees which idea to teach first.
- **English and Marathi**. Messages about code that cannot run are in English only.

How it is made (`web/`):

- `engine/`: a small C interpreter with real byte-level memory. It writes the same trace as `trace.py`.
- `python/`: a small Python interpreter with the same trace format. Names point to objects.
- `core/`: comparison, wrong ideas, the code you drew, corrections (`fix.js`), the guide (`guide.js`), bug history, practice, drawing layout, texts.
- `ui/`: the page. `vscode/`: the extension. `build.mjs` makes everything in `downloads/` and `site/`.

```bash
cd web && npm install && npm run build
```

To put it online with Vercel, import the repository. `vercel.json` already says to
serve the ready-made `site/` folder, so there is nothing to build. After a change
in `web/`, run the build again and commit `site/`.

Tests:

```bash
cd web && npm test                  # engines and features
```

```bash
python3 web/test/referee.py         # compares the engine with real GDB, step by step
```

```bash
python3 web/test/referee_python.py  # compares the other engine with real Python 3.13
```

```bash
node web/test/browser.cjs           # uses the page like a student (needs Playwright)
```

The referee compares 32 programs, 737 steps. One difference is allowed: when a
recursive call returns to the same line one level up, GDB does not stop there and
our engine does.

The Python referee compares 44 programs, 899 steps: the line, every name, every
object, which names share an object, and the printed text. It also compares 112
lines of small expressions, with their error messages. Repeated stops on one line
(one for each round of `[x for ...]`) are counted once.

### Python

An arrow goes from a name to its object. In a drawing the student chooses "a new
object" when the line makes one, and presses `+` to add a box to an object that is
already there. The new object is not shown before that, because it would give the
answer away. What is inside a new object is not asked.

| Wrong idea | Example line |
|---|---|
| `b = a` copies the list | `b = a` |
| After `b = a` the names stay tied | `a = 6` |
| `a = a + [3]` changes the old list | `a = a + [3]` |
| `append` and `+=` make a new list | `a += [3]` |
| `sort()` gives the list back | `b = a.sort()` |
| A function changes my names | `double(x)` |
| A function gets a copy of my list | `add_end(data)` |
| A default list is new in every call | `second = add("cap")` |

Python limits: no files, `with`, generators, decorators, `async`, bytes or modules other
than `math`, `random` and `copy`. Simple values (numbers, text, True, None) are drawn
inside the box to keep the picture small, although they are objects too. A program
stops after 1000 steps or 330 calls inside each other. `random` gives the same
numbers in every run. Sets of text keep the order in which it was added; in real
Python that order changes from run to run.

### C

C limits: it runs one file of beginner C. Files, `goto`, bit-fields and threads are
not supported. Memory addresses are realistic but not the same as on a real
computer. Feedback comes from fixed rules; the AI tutor is not built yet.
The font is Mukta (SIL Open Font License).


## The desktop version (C only)

A C memory visualizer that asks students to draw what they think memory looks
like, then finds the misconception behind a wrong drawing.

**Done:** Semester 1, Phases 1 to 4: sample programs, tracer, desktop
visualizer, and the comparison engine with three misconception rules.
**Also done:** the web page with drag-and-drop drawing, all rules and Python (above).

## Run it (Linux)

```bash
sudo apt install gcc gdb python3 python3-tk
```

```bash
python3 visualizer.py programs/01_copy_value.c
```

The same trace as text, without a window:

```bash
python3 trace.py programs/01_copy_value.c
```

```bash
python3 trace.py programs/01_copy_value.c -o trace.json
```

```bash
python3 -m unittest discover tests
```

Use `-i file.txt` to give a program its keyboard input. The tracer runs C code
with your own permissions, so only trace code you trust.

## Files

| File | Job |
|---|---|
| `trace.py` | Compiles the program, starts GDB, prints or saves the trace |
| `tracer/tracer.py` | Runs inside GDB: steps line by line and records memory |
| `tracer/helper.c` | Linked into the program: keeps a list of heap blocks |
| `layout.py` | Decides where the boxes and arrows go; does not need Tkinter |
| `visualizer.py` | The window: draws the layout, buttons, code and output |
| `compare.py` | Makes a question about a line and checks the student's answers |
| `misconceptions.py` | The rules that name the wrong idea |
| `predict_window.py` | The window where the student types a prediction |
| `programs/` | 15 sample programs, each starting with its idea or bug. `programs/python/` has 15 for the web page |
| `tests/` | Checks the traces (values worked out by hand), the layout, the window and the comparison |

## Reading the diagram

- The highlighted line runs **next**. Yellow boxes were changed by the last step.
- `?` is a variable with no value yet. `NULL` is a null pointer.
- A dashed red arrow is an unsafe pointer: its block was freed, or it points
  past the end (`outside`).
- The grey dashed block has been freed.
- If the program reads the keyboard, type the input in the box and press
  **Run again**. This also reloads the file after you edit it.

Keys: Right and Left step, Home and End jump to the first and last step.

## Predicting memory

Go to a line and press **Predict...** The boxes show memory before the line.
The student changes what they think will be different and presses **Check**.

| Write | Meaning |
|---|---|
| `-> a` (or `&a`) | an arrow to a |
| `-> main.a` | the a of `main()`, when another a is nearer |
| `NULL`, `?` | null pointer, no value yet |
| `freed`, `outside`, `gone` | a freed block, past the end of a block, a variable of a finished function |

The button is off when there is nothing to ask: the line crashes, or leaves the
function. A line with a function call is run as a whole.

| Rule | Code | Wrong idea |
|---|---|---|
| `value_copy_moves_pointer` | `*p = *q;` `*p = b;` | the arrow of p moves |
| `pointer_copy_copies_value` | `p = q;` `p = &b;` | the value is copied |
| `call_changes_arguments` | `swap(a, b)` | the function changes a and b of the caller |

A rule fires only if the prediction is exactly what the wrong idea would give.
Every other mistake is shown as a difference without a diagnosis. The rules read
simple lines like those above; `*(p) = *q` or two statements on one line are
compared correctly but not diagnosed.

## How it works

1. **Stepping.** GDB runs the program with its `step` command. Before each line,
   `tracer.py` reads all variables of every running function.
2. **Pointers.** For each pointer, the tracer looks for the variable, array
   element or heap block at that address and stores its name, such as `marks[1]`.
3. **Unset variables.** GCC's `-ftrivial-auto-var-init=pattern` fills unset
   variables with the byte `0xFE`. If all bytes are still `0xFE`, the variable
   has no value yet.
4. **Heap.** The linker option `--wrap=malloc` sends `malloc` and `free` to
   `helper.c`, which lists each block. Freed blocks are marked but their
   addresses are never reused, so dangling pointers can be recognised.

## Trace format

Step *n* is the memory **before** its line runs, so the memory **after** that
line is step *n + 1*. Loops can visit the same line many times.

```json
{
  "status": "finished",
  "steps": [{
    "step": 4, "event": "line", "line": 10, "function": "main",
    "stack": [{"function": "main", "line": 10, "variables": [
      {"name": "a", "kind": "int", "initialised": true, "value": 9},
      {"name": "p", "kind": "pointer", "initialised": true,
       "value": "0x7ffe...", "target": {"status": "valid", "label": "a", "offset": 0}}
    ]}],
    "globals": [], "heap": [], "output": ""
  }]
}
```

(Some fields are left out here.)

- `status`: `finished`, `crashed`, `time_limit`, `step_limit`
- `event`: `line`, `crash`, `time_limit`, `exit`
- pointer `target.status`: `valid`, `null`, `uninitialised`, `freed` (dangling),
  `past_end` (after a heap block), `finished_function` (dangling), `stray`
  (stack address that is no variable), `text`, `function`, `unknown`

## Known limits

- A variable calculated from an unset one, like `sum = sum + 1`, is shown with
  its garbage value, not as unset.
- A real value whose bytes are all `0xFE` (the int -16843010) looks unset.
- A pointer just past a local array may be labelled as the variable next to it.
- Unions are shown as plain text, and predictions do not ask about them.
- Predictions do not ask about pointers to string constants or functions.
- Needs an x86-64 Linux computer.
