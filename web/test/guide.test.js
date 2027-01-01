// The guide: every line it offers must be correct code in that place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guide, accept, aboutTexts } from '../core/guide.js';
import { trace } from '../core/run.js';
import { SAMPLES } from '../ui/samples.js';
import { setLanguage } from '../core/i18n.js';

const show = (source, language = 'c') => { const at = source.indexOf('|'), g = guide(source.replace('|', ''), at, language); return g ? g.items.map(i => i.show) : null; };
const c = body => `#include <stdio.h>\n#include <stdlib.h>\nstruct Node { int data; struct Node *next; };\nint add(int a, int b)\n{\n    return a + b;\n}\nint main(void)\n{\n${body}\n}\n`;
const has = (list, ...wanted) => { for (const w of wanted) assert.ok(list?.includes(w), `${w} is not in ${JSON.stringify(list)}`); };

test('C: names, functions, members and whole lines', () => {
  has(show('|'), '#include <stdio.h> …'); has(show('#inc|'), '#include <stdio.h>');
  has(show(c('    int total = 5;\n    to|')), 'total'); has(show(c('    int total = 5;\n    pri|')), 'printf()', 'printf("%d\\n", total);');
  has(show(c('    for (int i = 0; i < 3; i++) {\n        |')), 'printf("%d\\n", i);'); has(show(c('    for (int count = 0; co|')), 'count'); assert.ok(!show(c('    for (int i = 0; i < 3; i++) { }\n    |')).includes('printf("%d\\n", i);'));
  has(show(c('    int total = 5\n    to|')), 'total');
  has(show(c('    float x = 2.5;\n    |')), 'printf("%.2f\\n", x);'); has(show(c('    int marks[4] = {1, 2, 3, 4};\n    for|')), 'for (int i = 0; i < 4; i++) { …');
  has(show(c('    int marks[4] = {1, 2, 3, 4};\n    for (|')), 'for (int i = 0; i < 4; i++) { …');
  has(show(c('    int *p = malloc(sizeof(int));\n    |')), 'if (p == NULL) return 1;', '*p = 10;', 'free(p);');
  has(show(c('    int *p = malloc(sizeof(int));\n    free(p);\n    |')), 'p = NULL;'); assert.ok(!show(c('    int *p = malloc(sizeof(int));\n    free(p);\n    |')).includes('*p = 10;'), 'never offers to use freed memory');
  has(show(c('    struct Node *head = malloc(sizeof(struct Node));\n    head->|')), 'data', 'next'); has(show(c('    int x = 2, y = 3;\n    int z = a|')), 'add(a, b)'); has(show(c('    int x = 2, y = 3;\n    ad|')), 'add(x, y);');
});
test('Python: names, methods and whole lines', () => {
  const p = (s, ...w) => has(show(s, 'python'), ...w);
  p('marks = [1, 2]\nfor|', 'for item in marks: …'); p('marks = [1, 2]\nmarks.|', 'append()', 'sort()'); p('marks = [1, 2]\nmarks.ap|', 'append()'); p('name = "Asha"\nname.|', 'upper()'); p('d = {"a": 1}\n|', 'for key, value in d.items(): …');
  p('total = 5\nprint(to|)', 'total'); p('total = 5\npri|', 'print()', 'print(total)'); p('import |', 'math'); p('import math\nx = math.|', 'sqrt()'); p('class Node:\n    def __init__(self, data):\n        self.data = data\n\nn = Node(4)\nn.|', 'data'); p('def add(a, b):\n    return a + b\n\nx = 2\ny = 3\nad|', 'add(a, b)');
});
test('it stays quiet where it cannot help', () => {
  for (const s of ['int main(void)\n{\n    // pri|\n}', 'int main(void)\n{\n    printf("pri|");\n}', 'int main(void)\n{\n    int co|\n}', 'int main(void)\n{\n    pr|intf("a");\n}']) assert.equal(show(s), null, s);
  for (const s of ['# pri|', 'x = "pri|"', 'def pri|', '"""\npri|\n"""', 'x = 1|']) assert.equal(show(s, 'python'), null, s);
});
test('every line it offers is correct code in that place', () => {
  let tried = 0; const bad = [];
  for (const s of SAMPLES) {
    const language = s.language || 'c', python = language === 'python', lines = s.source.replace(/\n$/, '').split('\n');
    if (trace(s.source, {}, language).error) continue;
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].trim() || /^\s*(else|elif|except|finally)/.test(lines[i + 1] || '')) continue;
      const opens = python ? /:\s*(#.*)?$/.test(lines[i]) : /\{\s*$/.test(lines[i]), old = /^ */.exec(lines[i])[0];
      if ((python && opens) || (!python && (/^\s*(struct|else|if|for|while)\b.*[^;{}\s]\s*$/.test(lines[i]) || /^(int|void|struct)[^;]*\)$/.test(lines[i]) || (/struct \w+ \{/.test(lines.slice(0, i + 1).join('\n').split('}').at(-1)))))) continue;
      const indent = old + (opens && old.length === lines[i].match(/^ */)[0].length ? '    ' : ''), before = [...lines.slice(0, i + 1), indent].join('\n'), source = [before, ...lines.slice(i + 1)].join('\n'), g = guide(source, before.length, language);
      for (const item of g?.items || []) {
        const a = accept(source, before.length, g, { ...item, code: python ? item.code.replace('$0', /\.append|"\]/.test(item.code.slice(item.code.indexOf('$0') - 8)) ? '0' : 'pass') .replace(/(\S)pass/g, '$1') : item.code }), next = source.slice(0, a.from) + a.text + source.slice(before.length);
        tried++; const e = trace(next.replace(/:\n( *)\n/g, ':\n$1pass\n').replace(/:\n( *)$/, ':\n$1pass'), { maxSteps: 1 }, language).error; if (e) bad.push([s.id, i + 1, item.show, e.message]);
      }
    }
  }
  console.log(`${tried} offered lines were put into the examples`); assert.deepEqual(bad.slice(0, 12), []); assert.ok(tried > 1500);
});
test('typing every example letter by letter never fails, and the wanted word is usually there', () => {
  let words = 0, hits = 0, slowest = 0;
  for (const s of SAMPLES) for (const m of s.source.matchAll(/[A-Za-z_]\w{3,}/g)) {
    const language = s.language || 'c', at = m.index + 2, source = s.source.slice(0, at), t = performance.now(), g = guide(source, at, language); slowest = Math.max(slowest, performance.now() - t);
    if (!g) continue; words++; if (g.items.some(i => i.code.replace('$0', '').includes(m[0]))) hits++;
  }
  console.log(`wanted word offered after 2 letters: ${hits} of ${words}; slowest ${slowest.toFixed(1)} ms`); assert.ok(hits / words > 0.8 && slowest < 60);
});
test('English and Marathi, and the cursor', () => {
  for (const [k, v] of Object.entries(aboutTexts)) { assert.equal(v.length, 2, k); assert.match(v[1], /[\u0900-\u097f]/, k); }
  setLanguage('mr'); assert.match(guide('pri', 3, 'python').items[0].note, /छापा/); setLanguage('en');
  const s = 'x = [1]\nif x:\n    fo', g = guide(s, s.length, 'python'), a = accept(s, s.length, g, g.items.find(i => i.show.startsWith('for item')));
  assert.equal(s.slice(0, a.from) + a.text, 'x = [1]\nif x:\n    for item in x:\n        '); assert.equal(a.caret, a.from + a.text.length);
});
test('every note is a whole sentence', () => {
  const note = (s, name) => guide(s, s.length, 'python').items.find(i => i.show === name).note;
  assert.equal(note('marks = [1]\nmarks.', 'append()'), 'add at the end of marks');
  for (const language of ['en', 'mr']) {
    setLanguage(language);
    for (const s of SAMPLES) for (const m of s.source.matchAll(/[.>\s]/g)) for (const i of guide(s.source.slice(0, m.index + 1), m.index + 1, s.language || 'c')?.items || []) assert.ok(i.note && i.note === i.note.trim() && !/\{x\}| {2}/.test(i.note), `${language}: ${i.show}: "${i.note}"`);
  }
  setLanguage('en');
});

test('it never offers a line that changes a const', () => {
  for (const line of ['const int *p = &a;', 'int *const p = &a;', 'const int k = 2;', 'const int m[3] = {1, 2, 3};']) {
    const head = `#include <stdio.h>\n#include <stdlib.h>\nint main(void)\n{\n    int a = 1;\n    ${line}\n    `, tail = '\n    return 0;\n}\n';
    for (const item of guide(head + tail, head.length).items) assert.doesNotMatch(trace(head + item.code.replace('$0', '') + tail).error?.message ?? '', /const/, `${line} ${item.code}`);
  }
});
