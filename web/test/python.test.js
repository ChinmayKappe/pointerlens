// The Python side: drawing, wrong ideas, the line you drew, practice and errors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trace } from '../python/interp.js';
import { makeQuestion, check, readAnswer } from '../core/compare.js';
import { codeForPicture, checkLine } from '../core/whatif.js';
import { drawingStep, layout } from '../core/layout.js';
import { newPlace, removePlace, PYTHON_IDEAS } from '../core/python.js';
import { story } from '../core/story.js';
import { makeTask, ideasOf, nextIdea } from '../core/practice.js';
import { makeCode, readCodes, summary } from '../core/classcode.js';
import { problemText, setLanguage, t } from '../core/i18n.js';

/** The question for the last time a line runs, and the starting answers. */
function ask(source, line) {
  const result = trace(source); result.options = {};
  assert.notEqual(result.status, 'compile_error', result.error?.message);
  const index = result.steps.findLastIndex(s => s.event === 'line' && s.line === line), q = makeQuestion(result, index);
  return { q, start: Object.fromEntries(q.rows.map(r => [r.key, r.before])) };
}
/** What a student who is right would draw. */
function real(q) {
  const out = {}, show = v => (v === 'new' ? 'new' : v[0] === '@' ? `-> ${v.slice(1)}` : v.slice(1));
  for (const [k, v] of q.after) out[k] = show(v);
  return out;
}
const idea = (q, answers) => check(q, answers).misconception?.id, line = (q, answers) => codeForPicture(q, check(q, answers).predicted);

test('the right picture is accepted, and an untouched one is not', () => {
  const { q, start } = ask('a = [1, 2]\nb = a\nb.append(3)\nprint(a)', 3);
  assert.deepEqual(q.rows.map(r => r.key), ['0|a', '0|b', 'heap|list#1[0]', 'heap|list#1[1]']);
  assert.equal(check(q, start).correct, false);
  const place = newPlace(q.result.steps[q.index].heap[0], '', start);
  assert.equal(place, 'heap|list#1[2]');
  assert.equal(check(q, { ...start, [place]: '3' }).correct, true);
  assert.equal(check(q, { ...start, [place]: '4' }).correct, false);
});

test('the wrong ideas are recognised', () => {
  const cases = [
    ['a = [1]\nb = a\nprint(b)', 2, { '0|b': 'new' }, 'py_assign_copies'],
    ['a=[1]\nb=a\nprint(b)', 2, { '0|b': 'new' }, 'py_assign_copies'],
    ['a=[1]\nb=a\na=a+[2]\nprint(b)', 3, { 'heap|list#1[1]': '2' }, 'py_plus_changes_old'],
    ['a=[2, 1]\nb=a.sort()\nprint(b)', 2, { '0|b': '-> list#1', 'heap|list#1[0]': '1', 'heap|list#1[1]': '2' }, 'py_method_returns_list'],
    ['def f(v, b=[]):\n    b.append(v)\n    return b\n\nx=f(1)\ny=f(2)\nprint(y)', 6, { '0|y': 'new' }, 'py_default_is_fresh'],
    ['a = [[1], [2]]\nr = a[0]\nprint(r)', 2, { '0|r': 'new' }, 'py_assign_copies'],
    ['a = 5\nb = a\na = 6\nprint(b)', 3, { '0|a': '6', '0|b': '6' }, 'py_names_stay_linked'],
    ['a = 5\nb = a\na += 1\nprint(b)', 3, { '0|a': '6', '0|b': '6' }, 'py_names_stay_linked'],
    ['a = [1]\nb = a\na = [2]\nprint(b)', 3, { '0|a': 'new', '0|b': 'new' }, 'py_names_stay_linked'],
    ['a = [1]\nb = a\na = a + [2]\nprint(b)', 3, { 'heap|list#1[1]': '2' }, 'py_plus_changes_old'],
    ['a = [1]\nb = a\na += [2]\nprint(b)', 3, { '0|a': 'new' }, 'py_plus_equal_makes_new'],
    ['a = [1]\nb = a\nb.append(2)\nprint(b)', 3, { '0|b': 'new' }, 'py_plus_equal_makes_new'],
    ['a = [2, 1]\nb = a.sort()\nprint(b)', 2, { '0|b': '-> list#1', 'heap|list#1[0]': '1', 'heap|list#1[1]': '2' }, 'py_method_returns_list'],
    ['def f(n):\n    n = n * 2\n\nx = 5\nf(x)\nprint(x)', 5, { '0|x': '10' }, 'py_call_changes_name'],
    ['def f(items):\n    items.append(0)\n\nx = [5]\nf(x)\nprint(x)', 5, {}, 'py_call_copies_list'],
    ['def f(v, b=[]):\n    b.append(v)\n    return b\n\nx = f(1)\ny = f(2)\nprint(y)', 6, { '0|y': 'new' }, 'py_default_is_fresh'],
  ];
  for (const [source, at, change, id] of cases) { const { q, start } = ask(source, at); assert.equal(idea(q, { ...start, ...change }), id, source); }
  assert.deepEqual(new Set(cases.map(c => c[3])), new Set(PYTHON_IDEAS));
});

test('the line that was drawn is found and proved', () => {
  const find = (source, at, change) => { const { q, start } = ask(source, at); return line(q, { ...start, ...change }); };
  assert.deepEqual(find('a = [1]\nb = a\nprint(b)', 2, { '0|b': 'new' }), { code: 'b = a.copy()' });
  assert.deepEqual(find('a = 5\nb = a\na = 6\nprint(b)', 3, { '0|b': '6' }), { code: 'b = 6' });
  assert.deepEqual(find('a = [1]\nb = a\na = a + [2]\nprint(b)', 3, { 'heap|list#1[1]': '2' }), { code: 'a.append(2)' });
  assert.deepEqual(find('a = {"x": 1}\nb = a\na["x"] = 2\nprint(b)', 3, { "heap|dict#1['x']": '7' }), { code: "a['x'] = 7" });
  assert.deepEqual(find('a = [1]\nb = a\nb.append(2)\nprint(b)', 3, {}), { nothing: true });
});

test('adding and removing boxes', () => {
  const { q, start } = ask('d = {"a": 1}\nl = [1, 2, 3]\nl.pop(0)\nd["b"] = 5\nprint(d)', 3), [d, l] = q.result.steps[q.index].heap;
  assert.equal(newPlace(d, '"b"', start), "heap|dict#1['b']");
  assert.throws(() => newPlace(d, "'a'", start), { code: 'same_key' });
  assert.throws(() => newPlace(d, 'b', start), { code: 'needs_quotes' });
  assert.equal(l.label, 'list#1');
  const shorter = removePlace('heap|list#1[0]', start);
  assert.deepEqual([shorter['heap|list#1[0]'], shorter['heap|list#1[1]'], shorter['heap|list#1[2]']], ['2', '3', undefined]);
  assert.equal(check(q, shorter).correct, true);
});

test('sets have no order, and answers are read as Python', () => {
  const { q, start } = ask('s = {5, 1}\ns.add(3)\nprint(s)', 2);
  assert.equal(check(q, { ...start, 'heap|set#1[0]': '3', 'heap|set#1[1]': '5', 'heap|set#1[2]': '1' }).correct, true);
  assert.equal(check(q, { ...start, 'heap|set#1[2]': '4' }).correct, false);
  const row = q.rows[0], read = x => readAnswer(x, row, q);
  assert.equal(read('"hi"'), "='hi'"); assert.equal(read('-2.50'), '=-2.5'); assert.equal(read('None'), '=None'); assert.equal(read('→ set#1'), '@set#1');
  for (const [x, code] of [['hi', 'needs_quotes'], ['-> list#9', 'no_object'], ['1 +', 'not_value'], ['[1]', 'not_value']]) assert.throws(() => read(x), { code });
});

test('a line that touches nothing on the picture, and one too long to draw', () => {
  const { q, start } = ask('a = [1]\nprint(a)\nb = 2', 2);
  assert.equal(check(q, start).correct, true);
  const r = trace('a = list(range(90))\nb = 1\na.append(5)\nb = 2'); r.options = {};
  assert.ok(makeQuestion(r, 1)); assert.equal(makeQuestion(r, 2), null);
});

test('practice: every task can be answered, and its own wrong idea is recognised', () => {
  let seed = 5; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, seen = new Set();
  assert.deepEqual(ideasOf('python'), PYTHON_IDEAS);
  for (const id of PYTHON_IDEAS) for (let i = 0; i < 25; i++) {
    const task = makeTask(id, 'draw', random), { question: q } = task;
    assert.ok(q, `${id}\n${task.source}`);
    seen.add(id);
    assert.equal(check(q, real(q)).correct, true, task.source);
    const start = Object.fromEntries(q.rows.map(r => [r.key, r.before]));
    assert.equal(check(q, start).correct, id === 'py_call_changes_name' && !/^result/m.test(task.source), task.source);
    assert.equal(checkLine(q, q.source).ok, true, task.source);
    const step = drawingStep(q, real(q), readAnswer); assert.ok(layout(step).boxes.length);
    if (id === 'py_assign_copies') assert.equal(idea(q, { ...start, [q.rows.find(r => !r.before).key]: 'new' }), id);
  }
  assert.equal(seen.size, 8);
  assert.ok(PYTHON_IDEAS.includes(nextIdea({}, Math.random, null, ideasOf('python'))));
});

test('writing the line for a picture', () => {
  const { q } = ask('a = [1, 2]\nb = a\na = a + [3]\nprint(b)', 3);
  for (const ok of ['a = a + [3]', 'a = [1, 2, 3]', 'a = [*b, 3]']) assert.equal(checkLine(q, ok).ok, true, ok);
  for (const no of ['a.append(3)', 'a += [3]', 'a = 3']) assert.equal(checkLine(q, no).ok, false, no);
  assert.equal(checkLine(q, '').empty, true); assert.equal(checkLine(q, 'if a:').tooMuch, true);
  assert.ok(checkLine(q, 'a = (').error); assert.ok(checkLine(q, 'a = zz').crashed);
});

test('errors are explained and traced back', () => {
  const run = s => { const r = trace(s), p = r.problems[0]; return [problemText(p), story(r, p).map(e => `${e.role}@${e.line}`)]; };
  setLanguage('en');
  let [text, events] = run('m = [1, 2]\nm.append(3)\nx = 0\nprint(m[3])');
  assert.equal(text, 'IndexError: list index out of range. It has 3 items, numbered 0 to 2, but this uses number 3.');
  assert.deepEqual(events, ['py_made@1', 'py_changed@2', 'used@4']);
  [text, events] = run('m = [2, 1]\nm = m.sort()\ny = 1\nprint(m[0])');
  assert.match(text, /m is None here/); assert.deepEqual(events, ['py_became_none@2', 'used@4']);
  [text, events] = run('def mean(s, n):\n    return s / n\n\nmean(3, 0)');
  assert.match(text, /after the division sign is 0/);
  for (const [s, part] of [['print(y)', /stored in y yet/], ['a = "x" + 1', /f-string/], ['d = {}\nd["a"]', /^KeyError: 'a'\. The/], ['def f(a):\n    pass\n\nf()', /def line/], ['def f():\n    f()\n\nf()', /too many times/], ['a = []\na[0]', /has no items/], ['raise ValueError("bad!")', /^ValueError: bad! /], ['class E(Exception):\n    pass\n\nraise E', /^E\.$/]]) assert.match(run(s)[0], part);
});

test('mistakes in the program text give the line and a reason', () => {
  for (const [source, at, part] of [['x = (1,\ny = 2', 1, /closed|expected/], ['if x = 1:\n    pass', 1, /==/], ['for i in range(3)\n    print(i)', 1, /':'/], ['if True:\nx = 1', 2, /spaces/], ['x = 1\n  y = 2', 2, /extra spaces/], ['print "hi"', 1, /brackets/], ['x = "abc', 1, /closing quote/], ['def f():\n    yield 1', 2, /not supported/], ['1 = x', 1, /store/], ['return 5', 1, /outside/], ['else:\n    pass', 1, /belong/], ['x = 5 5', 1, /not expected/], ['class = 3', 1, /not expected|name/], ['with open("a") as f:\n    pass', 1, /not supported/]]) {
    const r = trace(source); assert.equal(r.status, 'compile_error', source); assert.equal(r.error.line, at, `${source}: ${r.error.message}`); assert.match(r.error.message, part);
  }
});

test('programs that never end, wait for input or call too deep stop safely', () => {
  assert.equal(trace('while True:\n    pass').status, 'step_limit');
  assert.equal(trace('x = sum(i for i in range(10 ** 9))').status, 'time_limit');
  assert.equal(trace('x = "a" * 10 ** 9').status, 'time_limit');
  assert.equal(trace('x = 9 ** 9 ** 9').status, 'time_limit');
  assert.equal(trace('n = input()', { stdin: '', stdinClosed: false }).status, 'needs_input');
  assert.equal(trace('def f(n):\n    return f(n + 1)\n\nf(0)').steps.at(-1).signal, 'RecursionError');
  assert.equal(trace('').status, 'finished');
  for (const s of ['x = 7\nfor i in range(50):\n    x = x * x', 't = ()\nfor i in range(60):\n    t = (t, t)\nd = {t: 1}', 'a = [1]\nfor i in range(40):\n    a = [a, a]\nprint(a)', 'a = [[0] * 1000] * 5000\nb = [x for r in a for x in r]']) {
    const from = performance.now(); assert.equal(trace(s).status, 'time_limit', s); assert.ok(performance.now() - from < 3000);
  }
  assert.match(trace('constructor = 1\n__proto__ = 2\nd = {"__proto__": 1}\nprint(d, hasattr([], "constructor"))').steps.at(-1).output, /'__proto__': 1} False/);
});

test('class codes with Python counts', () => {
  const code = makeCode({ py_assign_copies: { right: 1, wrong: 3 } }, 'abcdef');
  assert.match(code, /^PL2-/); assert.match(makeCode({ free_sets_null: { right: 1, wrong: 0 } }, 'abcdeg'), /^PL1-/);
  const { students, bad } = readCodes(`${code} PL2-abcdeh-1.1`);
  assert.equal(bad, 1); assert.equal(summary(students)[0].id, 'py_assign_copies'); assert.equal(summary(students).length, 8);
});

test('sentences for every idea and warning', () => {
  for (const id of PYTHON_IDEAS) for (const x of ['', '_1', '_2']) assert.notEqual(t(id + x), id + x);
  for (const w of trace('def f(a=[]):\n    pass\n\nx = [2, 1].sort()\nx == 3\ny = x is 5').warnings) assert.notEqual(t(`w_${w.code}`), `w_${w.code}`);
});
