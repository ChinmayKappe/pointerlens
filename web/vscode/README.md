# PointerLens

Open a C or Python file and press the PointerLens button at the top right, or run
**PointerLens: Draw memory** (Ctrl+Alt+M).

- Memory is drawn beside your code and updates while you type.
- The line about to run is marked in your editor. Click a line to jump to it.
- **Draw this line**: draw what the line will do, then check your idea.
- Memory mistakes are underlined, with links to the lines that caused them.
- **Did you mean this line?** shows a correction for small slips, and can put it in your file.
- **Guide**: turn on the setting `pointerlens.guide` to get names and whole lines while you type.

Everything runs inside VS Code. No compiler or Python is needed and no code is sent anywhere.
The setting `pointerlens.language` changes the explanations to Marathi.

It runs the C and Python used in first courses. C: pointers, arrays, structs,
functions, strings and the heap, but not files, `goto` or programs in several files.
Python: lists, dictionaries, sets, functions, classes, exceptions and
comprehensions, but not files, generators, decorators or modules other than
`math`, `random` and `copy`.
