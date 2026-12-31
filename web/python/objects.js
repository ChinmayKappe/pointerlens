// Python values. Simple ones are JavaScript values:
//   int -> BigInt, float -> number, str -> string, bool -> boolean, None -> null
// Everything that can hold other values is one of these classes.

class Thing { constructor() { this.made = Thing.where?.() ?? null; this.changed = null; this.label = null; } }
export const trackWith = f => { Thing.where = f; };
export const touch = o => { o.changed = Thing.where?.() ?? null; };

export class List extends Thing { constructor(items) { super(); this.items = items; } }
export class Tuple extends Thing { constructor(items) { super(); this.items = items; } }
export class Dict extends Thing { constructor() { super(); this.map = new Map(); } }          // hash -> [key, value]
export class PySet extends Thing { constructor() { super(); this.map = new Map(); } }         // hash -> key
/** d.keys(), d.values(), d.items(): a live look at a dictionary. */
export class View { constructor(name, of, get) { this.name = name; this.of = of; this.get = get; } get items() { return [...this.of.map.values()].map(this.get); } }
export class Instance extends Thing { constructor(cls) { super(); this.cls = cls; this.attrs = new Map(); } }
export class Class { constructor(name, bases, attrs) { this.name = name; this.bases = bases; this.attrs = attrs; this.mro = [this, ...new Set(bases.flatMap(b => b.mro))]; } find(n) { for (const c of this.mro) if (c.attrs.has(n)) return c.attrs.get(n); return undefined; } }
export class Func { constructor(data) { Object.assign(this, data); } }
export class Builtin { constructor(name, run) { this.name = name; this.run = run; } }
export class Method { constructor(self, f) { this.self = self; this.f = f; } }
export class Type { constructor(name, run) { this.name = name; this.run = run; } }            // int, str, list...
export class Range { constructor(from, to, by) { this.from = from; this.to = to; this.by = by; const n = by > 0n ? (to - from + by - 1n) / by : (from - to - by - 1n) / -by; this.length = n > 0n ? n : 0n; } }
export class Iter { constructor(next, name = 'iterator') { this.next = next; this.name = name; } }   // next() gives a value, or END
export class Module { constructor(name, attrs) { this.name = name; this.attrs = attrs; } }
export const END = Symbol('end');

/** A Python exception on its way up. */
export class Raised extends Error { constructor(value, about = {}) { super('raised'); this.value = value; this.about = about; } }

const ERRORS = new Map(), object = new Class('object', [], new Map());
const make = (name, base) => ERRORS.set(name, new Class(name, [ERRORS.get(base) || object], new Map()));
for (const [name, base] of [['BaseException'], ['Exception', 'BaseException'], ['ArithmeticError', 'Exception'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['LookupError', 'Exception'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['ValueError', 'Exception'], ['TypeError', 'Exception'], ['NameError', 'Exception'], ['UnboundLocalError', 'NameError'], ['AttributeError', 'Exception'], ['RuntimeError', 'Exception'], ['RecursionError', 'RuntimeError'], ['NotImplementedError', 'RuntimeError'], ['AssertionError', 'Exception'], ['StopIteration', 'Exception'], ['ImportError', 'Exception'], ['ModuleNotFoundError', 'ImportError'], ['EOFError', 'Exception'], ['OSError', 'Exception'], ['FileNotFoundError', 'OSError'], ['KeyboardInterrupt', 'BaseException'], ['SystemExit', 'BaseException']]) make(name, base);
export { ERRORS, object };

export function exception(name, ...args) { const e = new Instance(ERRORS.get(name)); e.args = args; return e; }
/** Stops with a Python error. about: what the error history needs { name, object }. */
export function fail(name, message, about) { throw new Raised(exception(name, message), about); }
export const isError = v => v instanceof Instance && v.cls.mro.includes(ERRORS.get('BaseException'));

export function typeName(v) {
  if (v === null) return 'NoneType';
  switch (typeof v) { case 'bigint': return 'int'; case 'number': return 'float'; case 'string': return 'str'; case 'boolean': return 'bool'; default: }
  if (v instanceof List) return 'list'; if (v instanceof Tuple) return 'tuple'; if (v instanceof Dict) return 'dict'; if (v instanceof PySet) return 'set';
  if (v instanceof Instance) return v.cls.name; if (v instanceof Range) return 'range'; if (v instanceof Func) return 'function'; if (v instanceof Method) return 'method';
  if (v instanceof Builtin) return 'builtin_function_or_method'; if (v instanceof Class || v instanceof Type) return 'type'; if (v instanceof Module) return 'module';
  return v.name;
}

export const isNumber = v => typeof v === 'bigint' || typeof v === 'number' || typeof v === 'boolean';
export const number = v => (typeof v === 'boolean' ? BigInt(v) : v);
export const chars = s => (/[\ud800-\udfff]/.test(s) ? Array.from(s) : s);

export function floatText(x) {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const [m, e] = x.toExponential().split('e'), n = Number(e);
  if (n < -4 || n >= 16) return `${m}e${n < 0 ? '-' : '+'}${String(Math.abs(n)).padStart(2, '0')}`;
  const s = n < 0 ? x.toFixed(Math.min(100, m.replace(/[-.]/g, '').length - 1 - n)) : String(x);
  return /[.]/.test(s) ? s : `${s}.0`;
}

export function textRepr(s) {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + s.replace(/[\\\x00-\x1f\x7f'"]/g, c => (c === q || c === '\\' ? `\\${c}` : c === "'" || c === '"' ? c : { '\n': '\\n', '\t': '\\t', '\r': '\\r' }[c] || `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`)) + q;
}

/** Counts work inside big values, so that no program can hang the page. The engine sets it. */
export const clock = { tick() {} };

export function hash(v) {
  clock.tick();
  if (v === null) return 'N';
  switch (typeof v) {
    case 'boolean': return `i${v ? 1 : 0}`;
    case 'bigint': return `i${v}`;
    case 'number': return Number.isInteger(v) ? `i${BigInt(v)}` : `f${v}`;
    case 'string': return `s${v}`;
    default:
  }
  if (v instanceof Tuple) return `t${v.items.map(x => { const h = hash(x); return `${h.length}:${h}`; }).join('')}`;
  if (v instanceof List || v instanceof Dict || v instanceof PySet) return fail('TypeError', `unhashable type: '${typeName(v)}'`);
  if (v instanceof Instance && v.cls.find('__eq__') && !v.cls.find('__hash__')) return fail('TypeError', `unhashable type: '${v.cls.name}'`);
  return `o${(v.id ??= hash.next++)}`;
}
hash.next = 1;

/** The members of a set, in the order real Python keeps small whole numbers: a copy of its hash table. */
export function members(s) {
  const all = [...s.map.values()];
  if (!all.every(v => typeof v === 'bigint' && v >= 0n && v < 1n << 60n)) return all;
  let table = new Array(s.size || 8).fill(null), used = 0;
  const put = v => {
    const mask = BigInt(table.length - 1); let i = v & mask, perturb = v;
    for (;;) {
      const near = i + 9n <= mask ? 9n : 0n;
      for (let k = 0n; k <= near; k++) if (table[Number(i + k)] === null) { table[Number(i + k)] = v; return; }
      perturb >>= 5n; i = (i * 5n + 1n + perturb) & mask;
    }
  };
  for (const v of all) {
    put(v); used++;
    if (used * 5 < (table.length - 1) * 3) continue;
    let size = 8; while (size <= used * 4) size *= 2;
    const old = table.filter(x => x !== null); table = new Array(size).fill(null); old.forEach(put);
  }
  return table.filter(x => x !== null);
}
