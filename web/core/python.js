// Python version of "draw what this line does": questions, checking, the wrong
// ideas, and the line that the student really drew.
//
// A name or a place in an object holds one value, written as a short string:
//   "=5"      a simple value, as Python prints it
//   "@list#1" an arrow to an object that was already there
//   "new"     an arrow to an object that this line makes
import { trace } from '../python/interp.js';
import { parseExpression } from '../python/parser.js';
import { repr } from '../python/library.js';

export const PYTHON_IDEAS = ['py_assign_copies', 'py_names_stay_linked', 'py_plus_changes_old', 'py_plus_equal_makes_new', 'py_method_returns_list', 'py_call_changes_name', 'py_call_copies_list', 'py_default_is_fresh'];

const placeOf = key => key.slice(0, key.indexOf('|')), labelOf = key => key.slice(key.indexOf('|') + 1);
export const objectOf = key => /^heap\|(\w+#\d+)/.exec(key)?.[1] ?? null;

/** All values of one step. known: labels of the objects that were there before the line. */
function values(step, known = null) {
  const out = new Map(), put = (place, n) => out.set(`${place}|${n.label}`, n.kind === 'pointer' ? (known && !known.has(n.target.label) ? 'new' : `@${n.target.label}`) : `=${n.value}`);
  step.stack.forEach((f, depth) => f.variables.forEach(n => put(String(depth), n)));
  for (const b of step.heap) if (!known || known.has(b.label)) for (const n of b.elements) put('heap', n);
  return out;
}

export function makePythonQuestion(result, index, end) {
  const { steps } = result, step = steps[index], last = steps[end], known = new Set(step.heap.map(b => b.label));
  const before = values(step), after = values(last, known), kept = new Set(last.heap.filter(b => known.has(b.label)).map(b => b.label));
  // An object too long to show in full: ask only if the line does not touch it.
  const long = s => JSON.stringify(s.heap.filter(b => b.size > b.elements.length).map(b => [b.label, b.size, b.elements.map(n => n.value)]));
  if (long(step) !== long(last)) return null;
  const rows = [...after.keys()].filter(k => !k.startsWith('heap|')).concat([...before.keys()].filter(k => k.startsWith('heap|')))
    .map(key => ({ key, place: placeOf(key), label: labelOf(key), kind: 'py', before: before.has(key) ? show(before.get(key)) : '' }));
  return {
    python: true, source: result.source[step.line - 1].trim(), line: step.line, index, end, before, after, known, kept, rows,
    newBlocks: last.heap.filter(b => !known.has(b.label)).map(b => b.label), during: steps.slice(index + 1, end), result,
    depth: step.stack.length - 1,
  };
}

export const show = value => (value === undefined ? '' : value === 'new' ? 'new' : value[0] === '@' ? `-> ${value.slice(1)}` : value.slice(1));

/** Turns what the student typed into a value, or throws { code, word }. */
export function readPython(typed, question) {
  const text = typed.trim(), bad = code => { throw Object.assign(new Error(code), { code, word: text }); };
  if (text === 'new') return 'new';
  const m = /^(?:->|→)\s*(\S+)$/.exec(text);
  if (m) return question.known.has(m[1]) ? `@${m[1]}` : bad('no_object');
  let e;
  try { e = parseExpression(text); } catch { bad('not_value'); }
  const simple = n => { if (n.k === 'num' || n.k === 'str' || n.k === 'const') return n.v; if (n.k === 'unary' && n.op === '-' && n.a.k === 'num') return -n.a.v; return bad(n.k === 'name' ? 'needs_quotes' : 'not_value'); };
  return `=${repr(simple(e))}`;
}

/** The label of a new place in an object: list#1[3], dict#1['pen'], Node#1.next */
export function newPlace(block, typed, answers) {
  const inside = Object.keys(answers).filter(k => objectOf(k) === block.label), bad = code => { throw Object.assign(new Error(code), { code, word: typed }); };
  if (block.node.kind === 'array') return `heap|${block.label}[${inside.length}]`;
  let label;
  if (block.type === 'dict' || block.node.type === 'dict') { const v = readPython(typed, { known: new Set() }); if (v[0] !== '=') bad('not_value'); label = `[${v.slice(1)}]`; } else if (/^[\p{L}_]\w*$/u.test(typed.trim())) label = `.${typed.trim()}`; else bad('not_name');
  return answers[`heap|${block.label}${label}`] === undefined ? `heap|${block.label}${label}` : bad('same_key');
}

/** Takes one place out of an object. In a list the later ones move down. */
export function removePlace(key, answers) {
  const out = {}, m = /^(.*\[)(\d+)\]$/.exec(key), list = m && /^heap\|(list|set|tuple)#/.test(key);
  for (const [k, v] of Object.entries(answers)) {
    if (k === key) continue;
    const n = list && /^(.*\[)(\d+)\]$/.exec(k);
    out[n && n[1] === m[1] && Number(n[2]) > Number(m[2]) ? `${n[1]}${n[2] - 1}]` : k] = v;
  }
  return out;
}

/** Keys where two pictures differ. Objects that nothing uses any more do not count. */
function compare(question, said, real) {
  const out = [], kept = question.kept;
  const keys = new Set([...real.keys(), ...said.keys()].filter(k => !k.startsWith('heap|') || kept.has(objectOf(k))));
  const sets = new Map();
  for (const k of keys) if (k.startsWith('heap|set#')) { const o = objectOf(k); if (!sets.has(o)) sets.set(o, [...real].filter(([x]) => objectOf(x) === o).map(([, v]) => v)); }
  for (const key of keys) {
    const a = said.get(key), b = real.get(key), set = sets.get(objectOf(key));
    if (!set) { if (a !== b) out.push({ key, said: a, real: b }); continue; }
    if (said.has(key) && set.includes(a)) set.splice(set.indexOf(a), 1); else if (said.has(key)) out.push({ key, said: a, real: undefined });   // a set has no order
  }
  for (const [o, rest] of sets) rest.forEach((v, i) => out.push({ key: `heap|${o}[${question.rows.length + i}]`, said: undefined, real: v }));
  return out;
}

export function checkPython(question, answers) {
  const said = new Map();
  for (const [key, text] of Object.entries(answers)) said.set(key, text.trim() ? readPython(text, question) : null);
  for (const r of question.rows) if (!said.has(r.key) && !r.key.startsWith('heap|')) said.set(r.key, null);
  const differences = compare(question, said, question.after).map(d => ({ row: { key: d.key, label: labelOf(d.key).replace(/\[\d{3,}\]$/, '') }, predicted: d.said ? show(d.said) : '', actual: d.real === undefined ? null : show(d.real), extra: d.real === undefined, missing: d.said === undefined }));
  return { correct: !differences.length, differences, predicted: said, misconception: differences.length ? findIdea(question, said) : null };
}

// ---------- the wrong ideas ----------
// As in the C rules: each works out the picture that the wrong idea would give,
// and matches only if the student drew exactly that.

const NAME = '[\\p{L}_][\\p{L}\\p{N}_]*', re = s => new RegExp(s.replace(/NAME/g, NAME).replace(/ /g, '\\s*'), 'u');   // spaces are optional: b=a
const found = (id, v) => ({ id, values: v });
const here = (q, name) => [`${q.depth}|${name}`, `0|${name}`].find(k => q.after.has(k) || q.before.has(k)) ?? null;
const isOld = v => v?.[0] === '@';
/** The contents of one object in a picture, as text. */
const contents = (picture, label) => JSON.stringify([...picture].filter(([k]) => objectOf(k) === label));

/** b = a : the list was copied. */
function assignCopies(q, said) {
  const m = re('^(NAME) = (NAME(?:\\.NAME|\\[[^\\]]*\\])*)\\s*(?:#.*)?$').exec(q.source), b = m && here(q, m[1]);
  return b && isOld(q.after.get(b)) && said.get(b) === 'new' ? found('py_assign_copies', { b: m[1], a: m[2] }) : null;
}

/** a = 6 after b = a : b changed too. */
function namesLinked(q, said) {
  const m = re('^(NAME)\\s*(?:[-+*/%]|//|\\*\\*)?=(?!=)').exec(q.source), a = m && here(q, m[1]), old = a && q.before.get(a);
  if (!old || q.after.get(a) === old) return null;
  for (const [k, v] of q.before) if (k !== a && !k.startsWith('heap|') && v === old && q.after.get(k) === v && said.get(k) === q.after.get(a)) return found('py_names_stay_linked', { a: m[1], b: labelOf(k) });
  return null;
}

/** a = a + [3] : the old list was changed. */
function plusChangesOld(q, said) {
  const m = re('^(NAME) = (.*)$').exec(q.source), a = m && here(q, m[1]), old = a && q.before.get(a);
  return isOld(old) && q.after.get(a) === 'new' && said.get(a) === old && re(`(^|[^\\p{L}\\p{N}_.])${m[1]}($|[^\\p{L}\\p{N}_])`).test(m[2]) ? found('py_plus_changes_old', { a: m[1] }) : null;
}

/** a += [3], a.append(3) : a new list was made. */
function changeMakesNew(q, said) {
  const m = re('^(NAME)(?:\\s*[-+*|&]=|\\.NAME\\(|\\[.*\\]\\s*[-+*/]?=)').exec(q.source), a = m && here(q, m[1]), old = a && q.before.get(a);
  return isOld(old) && q.after.get(a) === old && said.get(a) === 'new' ? found('py_plus_equal_makes_new', { a: m[1] }) : null;
}

/** b = a.sort() : sort gives the list back. */
function methodReturns(q, said) {
  const m = re('^(NAME) = (NAME)\\.(append|extend|insert|remove|sort|reverse|clear|update|add)\\(').exec(q.source), b = m && here(q, m[1]), a = m && here(q, m[2]);
  return b && a && q.after.get(b) === '=None' && (said.get(b) === 'new' || said.get(b) === q.before.get(a)) ? found('py_method_returns_list', { b: m[1], a: m[2], f: m[3] }) : null;
}

/** double(x) and add_end(data) : what a function can change for its caller. */
function calls(q, said) {
  const seen = new Map();
  for (const step of q.during) { const f = step.stack[q.depth + 1]; if (f && !seen.has(f.function)) seen.set(f.function, [f, null]); }
  for (const step of [...q.during, q.result.steps[q.end]]) for (const e of step.ended) if (e.depth === q.depth + 1 && seen.has(e.function)) seen.get(e.function)[1] = e.values;
  for (const [name, [first, last]] of seen) {
    const m = new RegExp(`(?:^|[^\\w.])${name}\\s*\\(([^()]*)\\)`, 'u').exec(q.source);
    if (!m) continue;
    const args = m[1].split(',').map(a => a.trim()), start = first.variables.filter(v => v.parameter);
    const value = n => n && (n.kind === 'pointer' ? (q.known.has(n.target.label) ? `@${n.target.label}` : 'new') : `=${n.value}`);
    for (const [i, arg] of args.entries()) {
      const key = re('^NAME$').test(arg) && here(q, arg), a = value(start[i]), b = last?.[i], real = q.after.get(key);
      if (!key || !a || !b || real !== q.before.get(key)) continue;
      if (a !== b && said.get(key) === b) return found('py_call_changes_name', { name: arg, f: name });
      const object = isOld(real) && real.slice(1);
      if (object && said.get(key) === real && contents(q.after, object) !== contents(q.before, object) && contents(said, object) === contents(q.before, object)) return found('py_call_copies_list', { name: arg, f: name });
    }
  }
  return null;
}

/** second = add("cap") : each call starts with a fresh default list. */
function defaultFresh(q, said) {
  const m = re('^(NAME) = (NAME)\\(').exec(q.source), a = m && here(q, m[1]);
  if (!a || !isOld(q.after.get(a)) || said.get(a) !== 'new') return null;
  const made = q.result.warnings.some(w => w.code === 'py_mutable_default' && re(`^\\s*def ${m[2]}\\(`).test(q.result.source[w.line - 1]));
  return made ? found('py_default_is_fresh', { f: m[2], a: m[1] }) : null;
}

const RULES = [defaultFresh, assignCopies, namesLinked, plusChangesOld, methodReturns, changeMakesNew, calls];
function findIdea(q, said) { for (const rule of RULES) { const match = rule(q, said); if (match) return match; } return null; }

// ---------- the line that was drawn ----------

/** Runs the program with one line replaced. */
export function runPythonWith(question, code, stepAfter) {
  const lines = [...question.result.source];
  lines[question.line - 1] = /^\s*/.exec(lines[question.line - 1])[0] + code;
  const result = trace(lines.join('\n'), question.result.options);
  if (result.status === 'compile_error') return { error: result.error, result };
  const end = result.steps[question.index]?.line === question.line ? stepAfter(result.steps, question.index) : -1;
  return { result, end, after: end < 0 ? null : result.steps[end] };
}

const words = s => new Set(s.match(/[\p{L}_][\p{L}\p{N}_]*/gu) || []);
const BLOCK = /^(if|elif|else|for|while|def|class|try|except|finally|return|break|continue|import|from|global|nonlocal|pass|raise|assert|del)\b/;

export function pythonForPicture(question, said, stepAfter) {
  const { before, source, depth } = question;
  if (BLOCK.test(source) || [...said.values()].includes(null)) return null;
  const changed = compare({ ...question, kept: question.known }, said, before).map(d => ({ key: d.key, now: d.said, old: d.real }));
  if (!changed.length) return { nothing: true };
  if (changed.length > 3) return null;
  const original = words(source), cost = c => c.length / 10 + [...words(c)].filter(w => !original.has(w)).length * 3 + (/(^|= |\()-?\d+\)?$/.test(c) ? 4 : 0);
  const own = [...before].filter(([k]) => placeOf(k) === String(depth) || (placeOf(k) === '0' && !before.has(`${depth}|${labelOf(k)}`)));
  // Ways to reach an object from the running function: a, a[0], a.next
  const reach = label => { const direct = own.filter(([, v]) => v === `@${label}`).map(([k]) => labelOf(k)); if (direct.length) return direct; for (const [k, v] of before) if (v === `@${label}` && k.startsWith('heap|')) { const from = own.find(([, x]) => x === `@${objectOf(k)}`); if (from) return [labelOf(from[0]) + labelOf(k).slice(objectOf(k).length)]; } return []; };
  const right = (value, key) => {
    if (value === 'new') { const from = [...original].flatMap(w => { const k = here(question, w); return isOld(before.get(k)) ? [`${w}.copy()`] : []; }), kept = /^[^=]*[^=!<>]=(?!=)\s*(.+)$/.exec(source)?.[1]; return [...(kept ? [kept] : []), ...from]; }
    const same = [...before].filter(([k, v]) => v === value && k !== key && !k.startsWith('heap|') && own.some(([x]) => x === k)).map(([k]) => labelOf(k));
    return value[0] === '@' ? [...same, ...reach(value.slice(1))] : [...same, value.slice(1)];
  };
  const parts = changed.map(({ key, now, old }) => {
    const out = [];
    if (!key.startsWith('heap|')) {
      if (placeOf(key) !== String(depth)) return out;
      for (const r of right(now, key)) out.push(`${labelOf(key)} = ${r}`);
      return out;
    }
    const label = objectOf(key), tail = labelOf(key).slice(label.length);
    for (const o of reach(label)) {
      if (label.startsWith('set#')) { if (old === undefined) for (const r of right(now)) out.push(`${o}.add(${r})`); else if (now === undefined) out.push(`${o}.remove(${old.slice(1)})`); continue; }
      if (now === undefined) out.push(...(label.startsWith('list#') ? [`${o}.pop()`] : []), `del ${o}${tail}`);
      else if (old === undefined && label.startsWith('list#')) for (const r of right(now)) out.push(`${o}.append(${r})`);
      else for (const r of right(now)) out.push(`${o}${tail} = ${r}`);
    }
    return out;
  });
  if (parts.some(p => !p.length)) return null;
  const best = parts.map(p => [...new Set(p)].sort((a, b) => cost(a) - cost(b)));
  const options = best.length === 1 ? best[0] : [best.map(p => p[0]).join('; '), [...best].reverse().map(p => p[0]).join('; ')];
  for (const code of options.slice(0, 10)) {
    const { after } = runPythonWith(question, code, stepAfter);
    if (after && code !== source && !compare({ ...question, kept: new Set(after.heap.map(b => b.label).filter(l => question.known.has(l))) }, said, values(after, question.known)).length) return { code };
  }
  return null;
}

/** The whole picture with objects numbered in the order they are met, so two runs can be compared. */
export function shape(step) {
  const blocks = new Map(step.heap.map(b => [b.label, b])), numbers = new Map(), out = [], waiting = [];
  const small = n => { if (n.kind !== 'pointer') return n.value; const { label } = n.target; if (!numbers.has(label)) { numbers.set(label, numbers.size); waiting.push(label); } return `#${numbers.get(label)}`; };
  for (const f of step.stack) out.push([f.function, ...[...f.variables].sort((a, b) => (a.name < b.name ? -1 : 1)).map(n => [n.name, small(n)])]);
  while (waiting.length) { const b = blocks.get(waiting.shift()); out.push([b.node.type, b.size, ...b.elements.map(n => [n.name ?? '', small(n)])]); }
  return JSON.stringify(out);
}

/** The step to draw while the student changes the picture. */
export function pythonDrawing(question, answers, adding = true) {
  const { result, index, end } = question, before = result.steps[index], after = result.steps[end], fresh = [];
  const fill = (label, extra = {}) => {
    const base = { label, kind: 'py', type: '', address: null, size: 8, initialised: true, ...extra }, text = answers[`${extra.place}|${label}`] ?? '';
    if (!text.trim()) return { ...base, blank: true };
    const value = readPython(text, question);
    if (value[0] === '=') return { ...base, value: value.slice(1) };
    const target = value === 'new' ? `new#${fresh.push(1)}` : value.slice(1);
    return { ...base, kind: 'pointer', value: value === 'new' ? `0x${fresh.length}` : before.heap.find(b => b.label === target).address, target: { status: 'valid', label: target, offset: 0 } };
  };
  const stack = after.stack.map((f, d) => ({ ...f, line: before.stack[d]?.line ?? f.line, variables: f.variables.map(v => fill(v.label, { name: v.name, place: String(d) })) }));
  const heap = before.heap.map(b => {
    const tail = k => labelOf(k).slice(b.label.length), keys = Object.keys(answers).filter(k => objectOf(k) === b.label);
    const cells = keys.map(k => fill(labelOf(k), { name: b.node.kind === 'array' ? undefined : tail(k).replace(/^\.|^\[|\]$/g, ''), place: 'heap' }));
    if (adding && !b.fixed && b.size <= b.elements.length) cells.push({ label: `${b.label}+`, name: '', kind: 'py', type: '', address: null, size: 8, initialised: true, value: '+', plus: true });
    return { ...b, size: Math.max(keys.length, b.size > b.elements.length ? b.size : 0), elements: cells, node: { ...b.node, elements: cells, fields: cells } };
  });
  fresh.forEach((_, i) => heap.push({ label: `new#${i + 1}`, address: `0x${i + 1}`, size: 0, freed: false, python: true, fresh: true, elements: [], node: { kind: 'array', type: '', elements: [] } }));
  return { ...before, stack, heap };
}
