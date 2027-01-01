// "Did you mean this line?": a mistake is put into a good program, and the right line must come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { didYouMean, applyFixes, distance, changed } from '../core/fix.js';
import { trace } from '../core/run.js';

const main = body => `#include <stdio.h>\n#include <stdlib.h>\n\nint main(void)\n{\n${body.split('\n').map(l => `    ${l}`).join('\n')}\n    return 0;\n}\n`;
/** wrong line -> the line we expect. The other lines are the program around it. */
const C = [
  ['int a = 5', 'int a = 5;', 'printf("%d\\n", a);'],
  ['printf("%d\\n", 5;', 'printf("%d\\n", 5);'],
  ['printf("hello\\n);', 'printf("hello\\n");'],
  ['int x = 1; printf("x = %d, x);', 'int x = 1; printf("x = %d", x);'],
  ['prinft("hi\\n");', 'printf("hi\\n");'],
  ['Printf("hi\\n");', 'printf("hi\\n");'],
  ['int x = 3; if (x = 4) x = 1;', 'int x = 3; if (x == 4) x = 1;'],
  ['int x = 3; if x > 2 x = 1;', null],
  ['for (int i = 0, i < 3, i++) printf("%d", i);', 'for (int i = 0; i < 3; i++) printf("%d", i);'],
  ['for (i = 0; i < 3; i++) printf("%d", i);', 'for (int i = 0; i < 3; i++) printf("%d", i);'],
  ['total = 5;', 'int total = 5;', 'printf("%d\\n", total);'],
  ['pritnf("%d\\n", 4)', 'printf("%d\\n", 4);'],
  ['Int n = 4;', 'int n = 4;', 'printf("%d\\n", n);'],
  ['int n = 4; if (n => 4) n = 1;', 'int n = 4; if (n >= 4) n = 1;'],
  ['int *p = mallco(sizeof(int)); free(p);', 'int *p = malloc(sizeof(int)); free(p);'],
  ['int n; scanf("%d", n);', 'int n; scanf("%d", &n);'],
  ['float f = 2.5; printf("%d\\n", f);', 'float f = 2.5; printf("%f\\n", f);'],
  ['int a[3] = {1, 2, 3}; for (int i = 0; i <= 3; i++) printf("%d ", a[i]);', 'int a[3] = {1, 2, 3}; for (int i = 0; i < 3; i++) printf("%d ", a[i]);'],
  ["char s[] = 'hello'; printf(\"%s\", s);", 'char s[] = "hello"; printf("%s", s);'],
  ['printf(“hi\\n”);', 'printf("hi\\n");'],
  ['int value = 5; printf("%d\\n", vlaue);', 'int value = 5; printf("%d\\n", value);'],
  ['int a = 5; int *p = a; printf("%d", *p);', 'int a = 5; int *p = &a; printf("%d", *p);'],
  ['int x = (2 + 3 * 4;', 'int x = (2 + 3) * 4;', 'printf("%d", x);', 'int x = (2 + 3 * 4);'],
  ['int x = 2 + 3) * 4;', 'int x = (2 + 3) * 4;', 'printf("%d", x);', 'int x = 2 + 3 * 4;'],
  ['retrun 0;', 'return 0;'],
  ['printf("%d\\n" 5);', 'printf("%d\\n", 5);'],
];
const PY = [
  ['for i in range(3)\n    print(i)', 'for i in range(3):'],
  ['if 3 > 2\n    print("yes")', 'if 3 > 2:'],
  ['print("hello"', 'print("hello")'],
  ['print("hello)', 'print("hello")'],
  ['print "hello"', 'print("hello")'],
  ['pritn("hello")', 'print("hello")'],
  ['x = 5\nif x = 5:\n    print(x)', 'if x == 5:'],
  ['total = 4\nprint(totla)', 'print(total)'],
  ['x = 5\nprint("x is " + x)', 'print("x is " + str(x))'],
  ['x = 1\nif x > 5:\n    print("a")\nelse if x > 0:\n    print("b")', 'elif x > 0:'],
  ['x = 1\nx++\nprint(x)', 'x += 1'],
  ['x = true\nprint(x)', 'x = True'],
  ['x = null\nprint(x)', 'x = None'],
  ['x = 3\nif x > 1 && x < 5:\n    print(x)', 'if x > 1 and x < 5:'],
  ['def f():\nreturn 5\n\nprint(f())', '    return 5'],
  ['x = 1\n  y = 2\nprint(x, y)', 'y = 2'],
  ['a = [3, 1]\na.apend(4)\nprint(a)', 'a.append(4)'],
  ['a = [3, 1]\na.push(4)\nprint(a)', 'a.append(4)'],
  ['a = [3, 1]\nprint(a.length)', 'print(len(a))'],
  ['a = [3, 1]\na = a.sort()\nprint(a[0])', 'a.sort()'],
  ['a = [3, 1]\nb = a.sort()\nprint(b[0])', 'b = sorted(a)'],
  ['a = [3, 1]\nfor i in range(len(a) + 1):\n    print(a[i])', 'for i in range(len(a)):'],
  ['a = [3, 1]\nprint(a[len(a)])', 'print(a[len(a) - 1])'],
  ['for i in 5:\n    print(i)', 'for i in range(5):'],
  ['print(math.sqrt(4))', 'import math'],
  ['n = input()\nprint(n + 1)', 'n = int(input())'],
  ['int x = 5\nprint(x)', 'x = 5'],
  ['class A:\n    def show():\n        print(1)\n\nA().show()', '    def show(self):'],
  ['d = {"name": 1}\nprint(d["nmae"])', 'print(d["name"])'],
  ['a = [1, 2\nprint(a)', 'a = [1, 2]'],
  ['dfe add(a, b):\n    return a + b\n\nprint(add(1, 2))', 'def add(a, b):'],
  ['print(Hello)', 'print("Hello")'],
  ['import maths\nprint(maths.pi)', null],
  ['class N:\n    def _init_(self, v):\n        self.v = v\n\nprint(N(4).v)', '    def __init__(self, v):'],
  ['whlie False:\n    pass', 'while False:'],
  ['def f(x):\n    return x\nprint(f(2)', 'print(f(2))'],
];
const slow = [];
const ask = (source, language) => { const t = performance.now(), r = didYouMean(source, { stdin: '4\n' }, language); slow.push([performance.now() - t, source]); return r; };

test('C: the right line is suggested', () => {
  const bad = [];
  for (const [wrong, right, after = '', other] of C) {
    const r = ask(main(wrong + (after && `\n${after}`)), 'c'), got = r.fixes.map(f => f.after.trim());
    if (right === null ? r.fixes.length && !r.runs : !r.runs || got.length !== 1 || ![right, other].includes(got[0])) bad.push([wrong, got, r.left?.text]);
  }
  assert.deepEqual(bad, []);
});
test('Python: the right line is suggested', () => {
  const bad = [];
  for (const [source, right] of PY.filter(x => x[1])) { const r = ask(`${source}\n`, 'python'), got = r.fixes.map(f => f.after); if (!r.runs || got.length !== 1 || got[0].trimEnd() !== right) bad.push([source, got, r.left?.text]); }
  assert.deepEqual(bad, []);
});
test('several mistakes, and a missing }', () => {
  let r = ask('#include <stdoi.h>\nint mian(void) {\n    int a = 5\n    for (int i = 0; i < a; i++) {\n        printf("%d\\n", i);\n    return 0;\n}\n', 'c');
  assert.ok(r.runs, JSON.stringify(r)); assert.deepEqual(r.fixes.map(f => [f.line, f.after]), [[1, '#include <stdio.h>'], [2, 'int main(void) {'], [3, '    int a = 5;'], [6, '    }']]);
  const source = 'x = 5\nif x > 3\n    pritn("big" + x)\n'; r = ask(source, 'python');
  assert.deepEqual(r.fixes.map(f => f.after), ['if x > 3:', '    print("big" + str(x))']);
  assert.equal(trace(applyFixes(source, r.fixes), {}, 'python').steps.at(-1).output, 'big5\n');
});
test('every suggestion for a program with one letter missing really helps', () => {
  let n = 0, same = 0;
  for (const [dir, language] of [['../../programs/', 'c'], ['../../programs/python/', 'python']]) for (const f of fs.readdirSync(new URL(dir, import.meta.url)).filter(x => /\.(c|py)$/.test(x))) {
    const source = fs.readFileSync(new URL(dir + f, import.meta.url), 'utf8').replace(/\n$/, ''), lines = source.split('\n');
    for (let i = 0; i < lines.length; i++) { const at = lines[i].search(language === 'c' ? /;\s*$/ : /:\s*$/); if (at < 0 || n > 400 || /\/\/|#/.test(lines[i])) continue; const wrong = lines.with(i, lines[i].slice(0, at)).join('\n'), r = didYouMean(wrong, {}, language); n++; if (r.fixes.some(x => x.line === i + 1 && x.after === lines[i])) same++; else console.log(f, i + 1, lines[i], JSON.stringify(r.fixes.map(x => [x.line, x.after])), r.left?.text); }
  }
  console.log(`${same} of ${n} lines found again`); assert.ok(same / n > 0.97);
});
test('good programs get no suggestion, and nothing takes long', () => {
  for (const s of ['x = 1\nprint(x)', '']) assert.deepEqual(didYouMean(s, {}, 'python').fixes, []);
  for (const s of ['int main(void) { %% garbage ((( "', '}}}}{{{{', 'while True:\n    x = = 5 5 5 (((', 'x = [[[[[[[[[[[[[[[[[[1, 2, 3', 'int main(void) { for(;;) { x } }', 'y'.repeat(4000), '((((((((((((((((((((((((((((((a b c d e f g h i j k l m']) for (const l of ['c', 'python']) ask(s, l);
  slow.sort((a, b) => b[0] - a[0]); console.log('slowest', slow.slice(0, 4).map(([t, s]) => `${Math.round(t)} ms ${JSON.stringify(s.slice(-60))}`));
  assert.ok(slow[0][0] < 2500);
});
test('text or a number: both are shown', () => { const r = ask('x = "5"\nprint(x + 2)', 'python'); assert.deepEqual([r.fixes[0].after, r.fixes[0].other], ['print(x + str(2))', 'print(int(x) + 2)']); });
test('no suggestion when the mistake is an idea, not a slip', () => {
  for (const s of ['int *p = malloc(4); free(p); *p = 3;', 'int *p = NULL; *p = 3;', 'int *p; *p = 3;', 'int *p = malloc(4); free(p); free(p);', 'int a = 1 / 0;']) assert.deepEqual(ask(main(s), 'c').fixes, [], s);
});
test('small tools', () => { assert.equal(distance('prinft', 'printf'), 1); assert.deepEqual(changed('int a = 5', 'int a = 5;'), [9, 9, 10]); });
