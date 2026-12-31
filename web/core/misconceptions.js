// Rules that recognise the wrong idea behind a wrong picture of memory.
//
// Each rule works out what memory would look like if the wrong idea were true,
// and matches only if the student drew exactly that. No AI is used.

import { PYTHON_IDEAS } from './python.js';

export const MISCONCEPTIONS = ['value_copy_moves_pointer', 'pointer_copy_copies_value', 'call_changes_arguments', 'free_sets_null', 'plus_one_is_one_byte', 'new_pointer_is_null', 'array_is_copied'];
export const ALL_IDEAS = [...MISCONCEPTIONS, ...PYTHON_IDEAS];

const NAME = '[A-Za-z_]\\w*';
const line = pattern => new RegExp(`^${pattern.replace(/NAME/g, NAME).replace(/ /g, '\\s*')};`);
const found = (id, values) => ({ id, values });

/** A variable as seen from the running function. */
function here(q, name, picture = q.before) {
  for (const key of [`${q.before.depth}|${name}`, `global|${name}`]) if (picture.values.has(key)) return key;
  return null;
}

/** *p = *q  or  *p = b : the arrow of p was moved. */
function valueCopy(q, said) {
  const m = line('\\* (NAME) = (\\*?) (NAME) ').exec(q.source);
  if (!m) return null;
  const p = here(q, m[1]), other = here(q, m[3]);
  if (!p || !other) return null;
  const moved = m[2] ? q.before.values.get(other) : `@${q.before.addresses.get(other)}`;
  return q.before.values.get(p) !== moved && said.get(p) === moved ? found('value_copy_moves_pointer', { p: m[1] }) : null;
}

/** p = q  or  p = &b : the value was copied and the arrow stayed. */
function pointerCopy(q, said) {
  const m = line('(NAME) = (&?) (NAME) ').exec(q.source);
  if (!m) return null;
  const p = here(q, m[1]), other = here(q, m[3]);
  if (!p || !other) return null;
  const old = q.before.values.get(p), next = m[2] ? `@${q.before.addresses.get(other)}` : q.before.values.get(other);
  if (old?.[0] !== '@' || next?.[0] !== '@' || old === next) return null;
  const oldBox = q.before.keyAt(Number(old.slice(1))), newBox = q.before.keyAt(Number(next.slice(1)));
  if (!oldBox || !newBox) return null;
  const copied = q.before.values.get(newBox);
  return said.get(p) === old && q.before.values.get(oldBox) !== copied && said.get(oldBox) === copied ? found('pointer_copy_copies_value', { p: m[1] }) : null;
}

/** swap(a, b) : the caller's a and b were changed. */
function callByValue(q, said) {
  const depth = q.before.depth + 1, calls = new Map();
  for (const step of q.during) {
    const frame = step.stack[depth];
    if (frame) calls.set(frame.function, [calls.get(frame.function)?.[0] || frame, frame]);
  }
  for (const [name, [first, last]] of calls) {
    const m = new RegExp(`\\b${name}\\s*\\(([^()]*)\\)`).exec(q.source);
    if (!m) continue;
    const args = m[1].split(',').map(a => a.trim()), start = first.variables.filter(v => v.parameter), end = last.variables.filter(v => v.parameter);
    const changed = args.filter((arg, i) => {
      const key = new RegExp(`^${NAME}$`).test(arg) && here(q, arg), a = start[i], b = end[i];
      if (!key || !a || !b || !['int', 'char', 'float'].includes(a.kind)) return false;
      const real = q.after.values.get(key);
      return real === q.before.values.get(key) && a.value !== b.value && said.get(key) !== real && said.get(key) === `=${b.value}`;
    });
    if (changed.length) return found('call_changes_arguments', { names: changed, f: name });
  }
  return null;
}

/** free(p) : p was set to NULL. */
function freeSetsNull(q, said) {
  const m = line('free \\( (NAME) \\) ').exec(q.source), p = m && here(q, m[1]);
  return p && q.after.values.get(p) === 'freed' && said.get(p) === 'null' ? found('free_sets_null', { p: m[1] }) : null;
}

/** p = p + 1, p++, p += 2 : the arrow moved by bytes, not by whole boxes. */
function pointerStep(q, said) {
  const m = line('(NAME) = (NAME) \\+ (\\d+) ').exec(q.source) || line('(NAME) (\\+=) (\\d+) ').exec(q.source) || line('(NAME) (\\+\\+) ').exec(q.source) || line('(?:\\+\\+) (NAME) ').exec(q.source);
  if (!m) return null;
  const p = here(q, m[1]), from = m[2] && /^\w/.test(m[2]) ? here(q, m[2]) : p, by = Number(m[3] || 1);
  if (!p || !from || q.before.nodes.get(p).kind !== 'pointer') return null;
  const old = q.before.values.get(from), answer = said.get(p);
  if (old?.[0] !== '@' || !answer) return null;
  const size = q.before.nodes.get(q.before.keyAt(Number(old.slice(1))))?.size || 0;
  if (size > 1 && answer === `@${Number(old.slice(1)) + by}`) return found('plus_one_is_one_byte', { p: m[1], size });
  return null;
}

/** int *p; : a new pointer was thought to be NULL. */
function newPointer(q, said) {
  const m = new RegExp(`\\*\\s*(${NAME})\\s*[,;]`).exec(q.source), p = m && here(q, m[1], q.after);
  return p && !q.before.values.has(p) && q.after.values.get(p) === 'unset' && said.get(p) === 'null' ? found('new_pointer_is_null', { p: m[1] }) : null;
}

/** p = arr : drawn as a new copy ("copy" is offered as an answer for this). */
function arrayCopy(q, said) {
  const m = new RegExp(`(?:^|\\*)\\s*(${NAME})\\s*=\\s*(${NAME})\\s*;`).exec(q.source), p = m && here(q, m[1], q.after);
  return p && q.after.nodes.get(p).kind === 'pointer' && q.before.addresses.has(`${q.before.depth}|${m[2]}[0]`) && said.get(p) === 'copy' ? found('array_is_copied', { p: m[1], a: m[2] }) : null;
}

const RULES = [valueCopy, pointerCopy, callByValue, freeSetsNull, pointerStep, newPointer, arrayCopy];

export function findMisconception(question, said) {
  for (const rule of RULES) { const match = rule(question, said); if (match) return match; }
  return null;
}
