# PointerLens

Open a C file and press the PointerLens button at the top right, or run
**PointerLens: Draw memory** (Ctrl+Alt+M).

- Memory is drawn beside your code and updates while you type.
- The line about to run is marked in your editor. Click a line to jump to it.
- **Draw this line**: draw what the line will do, then check your idea.
- Memory mistakes are underlined, with links to the lines that caused them.

Everything runs inside VS Code. No compiler is needed and no code is sent anywhere.
The setting `pointerlens.language` changes the explanations to Marathi.

It runs the C used in first courses: pointers, arrays, structs, functions,
strings and the heap. Files, `goto` and programs in several files are not supported.
