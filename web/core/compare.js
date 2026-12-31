// Asks what a line will do to memory, and checks the student's picture.
import { findMisconception } from './misconceptions.js';
import { makePythonQuestion, checkPython, readPython } from './python.js';

export class AnswerError extends Error { constructor(row, code, word) { super(code); this.row = row; this.code = code; this.word = word; } }

export function* leaves(node) {
  const parts = node.elements || node.fields;
  if (parts?.length) for (const p of parts) yield* leaves(p);
  else if (node.kind !== 'array' && node.kind !== 'struct') yield node;
}

/** The single values in one step. Values are short strings that can be compared:
 *  "=5", "@140737488347100" (an arrow to an address), "null", "unset", "freed", "outside", "gone". */
export class Picture {
  constructor(step) {
    this.depth = step.stack.length - 1;
    this.functions = step.stack.map(f => f.function);
    this.nodes = new Map(); this.addresses = new Map(); this.values = new Map(); this.places = new Map();
    for (const n of step.globals) this.add('global', n);
    step.stack.forEach((f, depth) => f.variables.forEach(n => this.add(String(depth), n)));
    for (const b of step.heap) if (!b.freed) {
      this.addresses.set(`heap|${b.label}`, Number(b.address));
      for (const n of b.elements) this.add('heap', n);
    }
    for (const [key, node] of this.nodes) this.values.set(key, valueOf(node));
  }

  add(place, node) {
    for (const leaf of leaves(node)) { this.nodes.set(`${place}|${leaf.label}`, leaf); this.places.set(`${place}|${leaf.label}`, place); }
    const waiting = [node];
    while (waiting.length) {
      const part = waiting.pop();
      if (part.address) this.addresses.set(`${place}|${part.label}`, Number(part.address));
      waiting.push(...(part.elements || part.fields || []));
    }
  }

  functionName(depth) {
    const name = this.functions[depth];
    if (this.functions.filter(f => f === name).length < 2) return name;
    return `${name}#${this.functions.slice(0, Number(depth) + 1).filter(f => f === name).length}`;
  }

  /** How to write a variable from inside another place: a, or main.a */
  fullName(key, seenFrom) {
    const at = key.indexOf('|'), place = key.slice(0, at), label = key.slice(at + 1);
    if (place === seenFrom || place === 'heap') return label;
    return place === 'global' ? `global.${label}` : `${this.functionName(place)}.${label}`;
  }

  find(name, seenFrom) {
    for (const [key, address] of this.addresses) if (this.fullName(key, seenFrom) === name) return address;
    const same = new Set([...this.addresses].filter(([k]) => k.slice(k.indexOf('|') + 1) === name).map(([, a]) => a));
    return same.size === 1 ? [...same][0] : null;
  }

  /** The key of the single value stored at an address. */
  keyAt(address) { for (const [key, a] of this.addresses) if (a === address && this.values.has(key)) return key; return null; }

  /** A value the way a student would type it. */
  show(key) { return this.write(this.values.get(key), key); }
  write(value, key) {
    const node = this.nodes.get(key), place = key.slice(0, key.indexOf('|'));
    const words = { unset: '?', null: 'NULL', freed: 'freed', outside: 'outside', gone: 'gone', copy: 'copy' };
    if (value in words) return words[value];
    if (value[0] === '=') return node?.kind === 'char' ? showChar(Number(value.slice(1))) : value.slice(1);
    const address = Number(value.slice(1));
    let best = null;
    for (const [k, a] of this.addresses) if (a === address && (this.values.has(k) || !best)) { best = k; if (this.values.has(k)) break; }
    if (best) return `-> ${this.fullName(best, place)}`;
    for (const [k, n] of this.nodes) { const a = Number(n.address); if (address > a && address < a + n.size) return `-> ${this.fullName(k, place)} + ${address - a} bytes`; }
    return '-> ?';
  }
}

export const showChar = n => { const c = n & 255; return c >= 32 && c < 127 ? `'${String.fromCharCode(c)}'` : `'\\${c}'`; };

function valueOf(node) {
  if (!node.initialised) return 'unset';
  if (node.kind === 'pointer') {
    const { status } = node.target;
    if (status === 'valid') return `@${Number(node.value)}`;
    return { null: 'null', freed: 'freed', past_end: 'outside', finished_function: 'gone' }[status] || null;
  }
  if (node.kind === 'int' || node.kind === 'char') return `=${node.value}`;
  if (node.kind === 'float' && typeof node.value === 'number') return `=${Number(node.value.toPrecision(6))}`;
  return null;
}

/** The step after the line at this step has run, or -1. Calls run completely. */
export function stepAfter(steps, index) {
  const step = steps[index], depth = step.stack.length;
  if (step.event !== 'line') return -1;
  for (let i = index + 1; i < steps.length; i++) {
    if (steps[i].stack.length > depth) continue;
    return steps[i].event === 'line' && steps[i].stack.length === depth ? i : -1;
  }
  return -1;
}

export function makeQuestion(result, index) {
  const { steps } = result, step = steps[index], end = stepAfter(steps, index);
  if (end < 0) return null;
  if (result.language === 'python') return makePythonQuestion(result, index, end);
  const before = new Picture(step), after = new Picture(steps[end]), rows = [];
  for (const [key, value] of after.values) {
    const known = before.values.has(key), place = after.places.get(key);
    if (value === null || (known && before.values.get(key) === null) || (place === 'heap' && !known)) continue;
    rows.push({ key, place, label: after.nodes.get(key).label, kind: after.nodes.get(key).kind, before: known ? before.show(key) : '' });
  }
  const old = new Set(step.heap.map(b => b.label));
  return {
    source: result.source[step.line - 1].trim(), line: step.line, index, end, before, after, rows,
    newBlocks: steps[end].heap.filter(b => !old.has(b.label)).map(b => b.label), during: steps.slice(index + 1, end), result,
  };
}

/** Turns what the student wrote into a value. */
export function readAnswer(typed, row, question) {
  const text = typed.trim(), bad = (code, word = text) => { throw new AnswerError(row, code, word); };
  if (question.python) { try { return readPython(text, question); } catch (e) { return bad(e.code); } }
  if (text === '?') return 'unset';
  if (row.kind === 'pointer') {
    const word = text.replace(/^(->|→|&)\s*/, ''), special = { null: 'null', 0: 'null', freed: 'freed', dangling: 'freed', outside: 'outside', gone: 'gone', copy: 'copy' }[word.toLowerCase()];
    if (special) return special;
    const m = /^(.+?)(?:\s*\+\s*(\d+)\s*bytes?)?$/.exec(word);
    const address = m && (question.after.find(m[1].trim(), row.place) ?? question.before.find(m[1].trim(), row.place));
    if (address == null) bad('no_variable', word);
    return `@${address + Number(m[2] || 0)}`;
  }
  if (row.kind === 'char') {
    const word = /^'(.+)'$/.exec(text)?.[1] ?? text;
    if (word === '\\n') return '=10';
    if ([...word].length === 1) return `=${word.codePointAt(0)}`;
    if (/^\\?\d+$/.test(word)) return `=${Number(word.replace('\\', '')) << 24 >> 24}`;
    bad('not_char');
  }
  if (row.kind === 'float') { const n = Number(text); return text && Number.isFinite(n) ? `=${Number(n.toPrecision(6))}` : bad('not_number'); }
  return /^[-+]?\d+$/.test(text) ? `=${BigInt(text.replace('+', ''))}` : bad('not_number');
}

export function check(question, typed) {
  if (question.python) return checkPython(question, typed);
  const predicted = new Map(), differences = [];
  for (const row of question.rows) {
    const answer = (typed[row.key] ?? '').trim(), value = answer ? readAnswer(answer, row, question) : null, real = question.after.values.get(row.key);
    predicted.set(row.key, value);
    const equal = value !== null && (value === real || (row.kind === 'char' && value[0] === '=' && real[0] === '=' && ((value.slice(1) - real.slice(1)) & 255) === 0));
    if (!equal) differences.push({ row, predicted: answer, actual: question.after.show(row.key) });
  }
  return { correct: !differences.length, differences, predicted, misconception: differences.length ? findMisconception(question, predicted) : null };
}
