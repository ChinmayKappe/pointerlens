import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { trace } from '../engine/interp.js';
import { makeQuestion, check, readAnswer, AnswerError, leaves } from '../core/compare.js';
import { codeForPicture, checkLine } from '../core/whatif.js';
import { story } from '../core/story.js';
import { KEYS, RAW } from '../core/i18n.js';
import { makeCode, readCodes, summary } from '../core/classcode.js';
import { layout, drawingStep } from '../core/layout.js';
import { makeTask, IDEAS, nextIdea } from '../core/practice.js';

const root = new URL('../../programs/', import.meta.url), extra = new URL('./c/', import.meta.url);
const files = [root, extra].flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.c')).map(f => [f.replace('.c', ''), fs.readFileSync(new URL(f, d), 'utf8')]));
const TRACES = new Map(files.map(([name, source]) => { const options = { stdin: '42 2.5\nAsha x\n', maxSteps: 500 }; return [name, Object.assign(trace(source, options), { options })]; }));
const program = n => TRACES.get([...TRACES.keys()].find(k => k.startsWith(n)));
const run = body => { const r = trace(`#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n${body}\nreturn 0;\n}`); r.options = {}; return r; };
const kinds = r => r.problems.map(p => `${p.kind} ${p.name} ${p.line}`);
function ask(result, line, changes = {}) {
  const q = makeQuestion(result, result.steps.findIndex(s => s.line === line)), typed = Object.fromEntries(q.rows.map(r => [r.key, r.before]));
  for (const [name, value] of Object.entries(changes)) typed[`${q.before.depth}|${name}`] = value;
  const report = check(q, typed);
  return { q, report, id: report.misconception?.id, drew: codeForPicture(q, report.predicted) };
}
const questions = function* () { for (const [name, r] of TRACES) for (let i = 0; i < r.steps.length; i++) { const q = makeQuestion(r, i); if (q) yield [name, i, q]; } };

test('the real memory is always marked correct', () => {
  let n = 0;
  for (const [name, i, q] of questions()) {
    const report = check(q, Object.fromEntries(q.rows.map(r => [r.key, q.after.show(r.key)])));
    assert.deepEqual(report.differences.map(d => [d.row.label, d.predicted, d.actual]), [], `${name} step ${i}`); n++;
  }
  assert.ok(n > 400, `${n} questions`);
});

test('changing nothing is never diagnosed as a wrong idea', () => {
  for (const [name, i, q] of questions()) assert.equal(check(q, Object.fromEntries(q.rows.map(r => [r.key, r.before]))).misconception, null, `${name} step ${i}`);
});

test('all seven wrong ideas, and the code that was drawn', () => {
  let r = ask(program('01'), 9, { p: '-> b' });
  assert.equal(r.id, 'value_copy_moves_pointer'); assert.equal(r.drew.code, 'p = q;');
  r = ask(program('02'), 9, { a: '9' });
  assert.equal(r.id, 'pointer_copy_copies_value'); assert.equal(r.drew.code, '*p = *q;');
  r = ask(program('03'), 14, { a: '7', b: '3' });
  assert.equal(r.id, 'call_changes_arguments'); assert.equal(r.drew.code, 'int t = a; a = b; b = t;');
  r = ask(program('11'), 9, { p: 'NULL' });
  assert.equal(r.id, 'free_sets_null'); assert.equal(r.drew.code, 'p = NULL;');
  r = ask(program('05'), 8, { p: '-> marks[0] + 1 bytes' });
  assert.equal(r.id, 'plus_one_is_one_byte');
  r = ask(program('06'), 7, { p: 'NULL' });
  assert.equal(r.id, 'new_pointer_is_null'); assert.equal(r.drew.code, 'int *p = NULL;');
  r = ask(program('06'), 8, { p: 'copy' });
  assert.equal(r.id, 'array_is_copied');
});

test('correct answers and other mistakes are not diagnosed', () => {
  assert.ok(ask(program('01'), 9, { a: '9' }).report.correct);
  assert.ok(ask(program('02'), 9, { p: '&b' }).report.correct);
  assert.ok(ask(program('04'), 14, { a: '7', b: '3' }).report.correct);
  assert.equal(ask(program('01'), 9, { a: '8' }).id, undefined);
  assert.equal(ask(program('03'), 14, { a: '100' }).id, undefined);
  assert.equal(ask(program('01'), 9, { b: '5' }).drew.code, '*q = *p;');
  assert.deepEqual(ask(program('01'), 9).drew, { nothing: true });
});

test('the code for the real picture always produces that picture', () => {
  let proved = 0;
  for (const [name, i, q] of questions()) {
    if (q.result.steps.length > 45) continue;
    const drew = codeForPicture(q, new Map(q.rows.map(r => [r.key, q.after.values.get(r.key)])));
    if (drew?.code) { proved++; assert.ok(checkLine(q, drew.code).ok || q.after.values.size !== q.rows.length || q.newBlocks.length, `${name} step ${i}: ${drew.code}`); }
  }
  assert.ok(proved > 80, `${proved} proved`);
});

test('unreadable answers', () => {
  const { q } = ask(program('02'), 9), row = name => q.rows.find(r => r.label === name);
  assert.throws(() => readAnswer('zebra', row('p'), q), AnswerError);
  assert.throws(() => readAnswer('five', row('a'), q), AnswerError);
  assert.equal(readAnswer('b', row('p'), q), readAnswer('-> b', row('p'), q));
});

test('problems are found on the right line', () => {
  assert.deepEqual(kinds(program('07')), ['uninitialised sum 10']);
  assert.deepEqual(kinds(program('11')), ['use_after_free p 11']);
  assert.deepEqual(kinds(program('12')), ['leak heap#1 7']);
  assert.deepEqual(kinds(program('14')), ['out_of_bounds p 11']);
  for (const n of ['01', '02', '03', '04', '05', '06', '10', '15', 'sorting', 'recursion', 'strings', 'types', 'pointers', 'loops', 'bst', 'structs', 'input']) assert.deepEqual(kinds(program(n)), [], n);
  assert.deepEqual(kinds(run('int a[3] = {1, 2, 3};\nint i = 3;\na[i] = 4;')), ['out_of_bounds a 6']);
  assert.deepEqual(kinds(run('int g[2][3] = {{0}};\ng[0][3] = 1;')), ['out_of_bounds g[0] 5']);
  assert.deepEqual(kinds(run('int a = 2147483647;\na = a + 1;')), ['overflow a + 1 5']);
  assert.deepEqual(kinds(run('printf("%d\\n", 2.5);')), ['printf_type 2.5 4']);
  assert.deepEqual(kinds(run('int a[2] = {1, 2};\nint *end = a + 2;\nint n = *(end - 1);')), []);
});

test('stories lead back to the cause', () => {
  const tell = (r, i = 0) => story(r, r.problems[i]).map(e => `${e.role} ${e.line}`);
  assert.deepEqual(tell(program('11')), ['made 7', 'freed 9', 'used 11']);
  assert.deepEqual(tell(program('12')), ['made 7', 'lost 9', 'never_freed null']);
  assert.deepEqual(tell(program('13')), ['made 7', 'freed 12', 'freed_again 13']);
  assert.deepEqual(tell(program('09')), ['became_null 16', 'used 17']);
  assert.deepEqual(tell(program('08')), ['declared 6', 'used 7']);
  assert.deepEqual(tell(program('crash_divide')), ['became_zero 8', 'used 3']);
  // Only a real pointer can move, not an array
  for (const code of ['int m[3] = {1, 2, 3};\nm[3] = 4;', 'int m[3];\nm[3] = 4;', 'char w[3] = "hi";\nw[5] = 1;']) assert.deepEqual(tell(run(code)), ['declared 4', 'outside 5'], code);
  assert.deepEqual(tell(run('int m[3];\nm[0] = 1;\nm[3] = 4;')), ['declared 4', 'outside 6']);
  assert.deepEqual(tell(run('int m[3];\nint *p = m;\np = p + 3;\n*p = 4;')), ['made 4', 'moved 6', 'outside 7']);
});

test('const protects variables, pointers and what they point to', () => {
  const error = code => run(code).error?.message ?? null;
  for (const [code, name] of [['const int x = 1;\nx = 2;', 'x'], ['int a = 1;\nconst int *p = &a;\n*p = 5;', '*p'], ['int a = 1;\nint *const p = &a;\np = 0;', 'p'],
    ['const int m[2] = {1, 2};\nm[0] = 5;', 'm[0]'], ['int m[2] = {1, 2};\nconst int *p = m;\np[1]++;', 'p[1]'], ['struct S { int x; } s;\nconst struct S *p = &s;\np->x = 1;', 'p->x']]) assert.equal(error(code), `'${name}' is const, so it cannot change`, code);
  for (const code of ['int a = 1, b = 2;\nconst int *p = &a;\np = &b;', 'int a = 1;\nint *const p = &a;\n*p = 5;', 'const int m[2] = {1, 2};\nint x = m[1];\nx = 3;', 'int a = 1;\nconst int *p = &a;\n*(int *)p = 5;']) assert.equal(error(code), null, code);
});

test('programs that do not end, and bad code', () => {
  assert.equal(run('while (1);').status, 'time_limit');
  assert.equal(run('int i = 0;\nwhile (1) {\ni++;\n}').status, 'step_limit');
  assert.equal(trace('int f(int n) { return f(n + 1); }\nint main(void) { return f(1); }').problems[0].kind, 'deep_recursion');
  assert.equal(trace('#include <stdio.h>\nint main(void) { int n; scanf("%d", &n); }', { stdinClosed: false }).status, 'needs_input');
  for (const [code, text, line] of [['int x = 5\nx = 6;', "expected ';'", 4], ['y = 1;', 'y is not declared', 4], ['foo();', 'foo is not declared', 4], ['int a; a = "x" * 2;', 'not possible with these pointers', 4], ['int a[2]; a = 0;', 'cannot be assigned', 4]]) {
    const { status, error } = run(code);
    assert.equal(status, 'compile_error'); assert.ok(error.message.includes(text), error.message); assert.equal(error.line, line);
  }
});

test('diagrams: boxes do not overlap, and every arrow ends somewhere', () => {
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [name, r] of TRACES) r.steps.forEach((step, i) => {
    const d = layout(step, r.steps[i - 1], { addresses: i % 2 === 0, narrow: i % 3 === 0 }), cells = d.boxes.filter(b => !['panel', 'freed', 'outline'].includes(b.style)), panels = d.boxes.filter(b => ['panel', 'freed'].includes(b.style));
    for (const group of [cells, panels]) group.forEach((b, j) => group.slice(j + 1).forEach(o => assert.ok(!overlap(b, o), `${name} step ${i}`)));
    for (const c of cells) assert.ok(panels.some(p => c.x >= p.x && c.y >= p.y && c.x + c.w <= p.x + p.w && c.y + c.h <= p.y + p.h), `${name} step ${i}`);
    const pointers = [...step.globals, ...step.stack.flatMap(f => f.variables), ...step.heap.flatMap(b => b.elements)].flatMap(n => [...leaves(n)]).filter(n => ['valid', 'freed', 'past_end'].includes(n.target?.status));
    assert.equal(d.arrows.length, pointers.length, `${name} step ${i}`);
  });
});

test('the drawing board starts from memory before the line', () => {
  for (const [name, i, q] of questions()) {
    const step = drawingStep(q, Object.fromEntries(q.rows.map(r => [r.key, r.before])), readAnswer);
    assert.ok(layout(step).boxes.length, `${name} ${i}`);
  }
  const { q } = ask(program('11'), 9);
  assert.equal(drawingStep(q, { '0|p': '-> heap#1' }, readAnswer).heap[0].freed, false);     // must not give the answer away
});

test('practice tasks are valid, and each wrong idea is recognised in them', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const idea of IDEAS) for (let i = 0; i < 12; i++) {
    const task = makeTask(idea, i % 3 === 2 && idea !== 'call_changes_arguments' && idea !== 'new_pointer_is_null' ? 'write' : 'draw', random);
    assert.ok(task.question, `${idea}\n${task.source}`);
    assert.deepEqual(task.result.problems.filter(p => p.kind !== 'leak'), []);
    if (task.mode === 'write') assert.ok(checkLine(task.question, task.question.source).ok, task.source);
  }
  assert.ok(IDEAS.includes(nextIdea({}, random)));
});

test('writing the line for a picture', () => {
  const { q } = ask(program('02'), 9);
  for (const line of ['p = q;', 'p = &b;', 'p = q', 'p = &*q;']) assert.ok(checkLine(q, line).ok, line);
  for (const line of ['*p = *q;', 'p = NULL;', '', 'p = zebra;', '} int x = {1;', '*NULL = 1;']) assert.ok(!checkLine(q, line).ok, line);
});

test('both languages have the same sentences and blanks', () => {
  assert.deepEqual(KEYS.mr, KEYS.en);
  const blanks = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const k of KEYS.en) assert.deepEqual(blanks(RAW.mr[k]), blanks(RAW.en[k]), k);
});

test('class codes', () => {
  const a = makeCode({ free_sets_null: { right: 1, wrong: 3 } }, 'abc123'), newer = makeCode({ free_sets_null: { right: 2, wrong: 3 } }, 'abc123');
  const { students, bad } = readCodes(`${a}\nhello\n${newer}\n`);
  assert.equal(students.length, 1); assert.equal(bad, 1);
  assert.deepEqual([summary(students)[0].id, summary(students)[0].share], ['free_sets_null', 0.6]);
});
