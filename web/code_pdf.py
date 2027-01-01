"""Puts all the source code into one PDF:  python3 web/code_pdf.py

Writes site/code.pdf (on the website: /code.pdf). Needs Pygments, pypdf and Playwright (Node.js).
"""
import html, json, pathlib, subprocess, sys, tempfile
from datetime import date

from pygments import lex
from pygments.lexers import get_lexer_for_filename
from pygments.token import Comment, Keyword, Name, Number, String
from pypdf import PdfReader

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = 'https://github.com/ChinmayKappe/pointerlens'
PARTS = [
    ('Main feature and rules', 'web/core', 'Comparing drawings, naming wrong ideas, finding the line that was drawn, error history, corrections and the guide.',
     'whatif python compare misconceptions story fix guide practice classcode layout run guide-extension i18n'),
    ('C interpreter', 'web/engine', 'Reads and runs C in the browser, with its own byte-level memory.', 'lexer parser types memory interp library snapshot'),
    ('Python interpreter', 'web/python', 'Reads and runs Python in the browser. Names point to objects.', 'parser objects interp library'),
    ('Web page', 'web/ui', 'What the student and the teacher see.', 'index.html main lab board diagram editor practice teacher store style.css'),
    ('VS Code extension and build', 'web', 'The extension, and the program that makes the website and the downloads.', 'vscode/extension vscode/package.json build.mjs code_pdf.py package.json'),
    ('Desktop version', '', 'The first version, for C on Linux: Python, GDB and Tkinter.', 'trace.py tracer/tracer.py tracer/helper.c layout.py visualizer.py compare.py misconceptions.py predict_window.py'),
    ('Sample programs', 'programs', 'The programs a student can open.', '*.c python/*.py'),
    ('Tests', '', 'They check every part, and compare our interpreters with GDB and with real Python.', 'web/test/*.js web/test/*.cjs web/test/*.py tests/*.py web/test/c/*.c web/test/py/*'),
]
# Made by the build from the files above, or not code.
LEFT_OUT = {'web/ui/samples.js', 'web/vscode/media/guide.js', 'web/package-lock.json', 'README.md', 'web/vscode/README.md', 'web/vscode/.vscodeignore', '.gitignore', 'web/.gitignore', 'vercel.json', 'web/ui/icon-192.png', 'web/ui/icon-512.png', 'web/vscode/media/icon.png'}

tracked = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\n')
source = {f for f in tracked if f and not f.startswith(('site/', 'downloads/'))}


def files(folder, names):
    for name in names.split():
        path = '/'.join(p for p in (folder, name) if p)
        if '*' in path:
            yield from sorted(f for f in source if pathlib.PurePath(f).match(path) and f.count('/') == path.count('/'))
        else:
            yield path if '.' in name else path + '.js'


parts = [(title, about, list(files(folder, names))) for title, folder, about, names in PARTS]
used = [f for _, _, fs in parts for f in fs]
if missing := source - set(used) - LEFT_OUT:
    sys.exit(f'Not in the PDF: {sorted(missing)}')
assert len(used) == len(set(used)), 'a file is there twice'

COLOURS = [(Comment, 'c'), (String, 's'), (Number, 'n'), (Keyword, 'k'), (Name.Tag, 'k')]


def code(path):
    """One div for each line, so the line numbers can be counted by CSS."""
    text = (ROOT / path).read_text('utf8').rstrip('\n')
    try:
        tokens = list(lex(text, get_lexer_for_filename(path, stripnl=False, ensurenl=False)))
    except Exception:
        tokens = [(None, text)]
    assert ''.join(v for _, v in tokens) == text, f'{path} would be printed wrongly'
    lines = ['']
    for kind, value in tokens:
        mark = next((c for k, c in COLOURS if kind and kind in k), None)
        for i, piece in enumerate(value.split('\n')):
            if i:
                lines.append('')
            if piece:
                lines[-1] += f'<i class="{mark}">{html.escape(piece)}</i>' if mark else html.escape(piece)
    return len(lines), ''.join(f'<div>{x or " "}</div>' for x in lines)


books, total = [], 0
for title, about, names in parts:
    done = [(f, *code(f)) for f in names]
    total += sum(n for _, n, _ in done)
    books.append((title, about, done))
anchor = {f: f'f{i}' for i, f in enumerate(used)}


def page(numbers):
    toc = ''.join(f'<h3>{i}. {html.escape(title)} <small>{sum(n for _, n, _ in done):,} lines</small></h3><p>{html.escape(about)}</p><ul>'
                  + ''.join(f'<li><a href="#{anchor[f]}"><span>{f}</span><b>{numbers.get(anchor[f], "000")}</b></a></li>' for f, _, _ in done) + '</ul>'
                  for i, (title, about, done) in enumerate(books, 1))
    body = ''.join(f'<section{" class=part" if not k else ""}>' + (f'<h1>{i}. {html.escape(title)}</h1>' if not k else '')
                   + f'<h2 id="{anchor[f]}">{f} <a href="{REPO}/blob/main/{f}">{n:,} lines, open on GitHub</a></h2><div class="code">{lines}</div></section>'
                   for i, (title, _, done) in enumerate(books, 1) for k, (f, n, lines) in enumerate(done))
    return f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>PointerLens: all the code</title><style>
@page{{size:A4;margin:14mm 14mm 15mm}} body{{margin:0;font:10pt/1.45 Mukta,Inter,sans-serif;color:#15181f}} a{{color:#1d3fc4;text-decoration:none}}
.top h1{{font-size:30pt;line-height:1.1;margin:0 0 6px;color:#1d3fc4}} .top p{{margin:0 0 4px}}
.toc{{columns:2;column-gap:12mm;margin-top:14px}} .toc h3{{font-size:12pt;margin:12px 0 0;break-after:avoid}} .toc h3 small{{font-weight:400;color:#565d6b;font-size:9pt}} .toc p{{margin:0 0 3px;color:#565d6b;font-size:9pt;break-after:avoid}}
.toc ul{{list-style:none;margin:0;padding:0}} .toc li a{{display:flex;justify-content:space-between;border-bottom:.5px solid #dfe5f0;font:7.8pt/1.75 "DejaVu Sans Mono",monospace;color:#15181f}} .toc li b{{color:#1d3fc4}}
.part{{break-before:page}} h1{{font-size:20pt;margin:0 0 8px;color:#1d3fc4;break-after:avoid}} h2{{font-size:12.5pt;margin:20px 0 6px;padding-bottom:3px;border-bottom:1.5px solid #1d3fc4;break-after:avoid}} .part h2{{margin-top:0}} h2 a{{font-size:8.5pt;font-weight:400;margin-left:8px}}
.code{{counter-reset:n;font:7.3pt/1.42 "DejaVu Sans Mono","Noto Sans Devanagari",Mukta,monospace;tab-size:4}} .code div{{counter-increment:n;position:relative;padding-left:3.6em;white-space:pre-wrap;overflow-wrap:anywhere;orphans:2;widows:2}}
.code div::before{{content:counter(n);position:absolute;left:0;width:2.8em;text-align:right;color:#8a93a5}} i{{font-style:normal}} .c{{color:#5d6675}} .s{{color:#0a6b3d}} .n{{color:#b01226}} .k{{color:#1d3fc4}}
</style><div class="top"><h1>PointerLens: all the code</h1><p>{len(used)} files, {total:,} lines. Printed on {date.today():%d %b %Y}.</p><p>Newest version: <a href="{REPO}">{REPO.removeprefix("https://")}</a> &nbsp; Try it: <a href="https://pointerlens.vercel.app">pointerlens.vercel.app</a></p></div><div class="toc">{toc}</div>{body}</html>'''


PRINT = '''const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + process.argv[1]); await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: process.argv[2], preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="font:8px sans-serif;color:#565d6b;width:100%;padding:0 14mm;text-align:right">PointerLens, all the code &nbsp; <span class="pageNumber"></span></div>' }); await b.close(); })();'''


def pages_of(reader):
    return {name.lstrip('/'): reader.get_destination_page_number(d) + 1 for name, d in reader.named_destinations.items()}


out = ROOT / 'site/code.pdf'
with tempfile.TemporaryDirectory() as folder:
    at = pathlib.Path(folder, 'code.html')
    numbers = {}
    for _ in range(3):                       # the contents need the page numbers, and those need a first print
        at.write_text(page(numbers), 'utf8')
        subprocess.run(['node', '-e', PRINT, str(at), str(out)], check=True)
        reader = PdfReader(out)
        if (now := pages_of(reader)) == numbers:
            break
        numbers = now
assert all(a in numbers for a in anchor.values()), 'a page number is missing'
print(json.dumps({'files': len(used), 'lines': total, 'pages': len(reader.pages), 'MB': round(out.stat().st_size / 1e6, 2), 'parts': {t: sum(n for _, n, _ in d) for t, _, d in books}}, indent=1))
