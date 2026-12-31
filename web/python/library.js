// The parts of Python's library that beginners use.
import { List, Tuple, Dict, PySet, Instance, Class, Func, Builtin, Method, Type, Range, Iter, Module, View, END, ERRORS, Raised, exception, fail, isError, typeName, isNumber, number, chars, floatText, textRepr, hash, members, touch, object, clock } from './objects.js';

/** Things the engine must provide (calling functions, printing, counting work). */
let rt = null;
export const connect = engine => { rt = engine; clock.tick = () => engine.tick(); };

/** Bigger whole numbers than this (30,000 digits) take too long to work with. */
const HUGE = 1n << 100000n;
const sized = x => { if (x > HUGE || x < -HUGE) rt.tooLong(); return x; };

const int = n => BigInt(n), LIMIT = 200000;
const none = null;
export const list = items => new List(items), tuple = items => new Tuple(items);
export function dict(pairs) { const d = new Dict(); for (const [k, v] of pairs) put(d, k, v); return d; }
/** An old key keeps its first spelling: {1: 'a', True: 'b'} is {1: 'b'}. */
const put = (d, k, v) => { const h = hash(k); d.map.set(h, [d.map.has(h) ? d.map.get(h)[0] : k, v]); };
export function set(items) { const s = new PySet(); for (const v of items) { const h = hash(v); if (!s.map.has(h)) s.map.set(h, v); } return s; }
const special = (v, name) => (v instanceof Instance ? v.cls.find(name) : undefined);
const callSpecial = (v, name, ...args) => rt.call(new Method(v, special(v, name)), args);

// ---------- text ----------

export function repr(v, open = []) {
  rt.tick();
  if (v === null) return 'None';
  switch (typeof v) { case 'boolean': return v ? 'True' : 'False'; case 'bigint': return String(v); case 'number': return floatText(v); case 'string': return textRepr(v); default: }
  if (open.includes(v)) return v instanceof List ? '[...]' : v instanceof Dict ? '{...}' : '...';
  const inner = x => repr(x, [...open, v]);
  if (v instanceof List) return `[${v.items.map(inner).join(', ')}]`;
  if (v instanceof Tuple) return `(${v.items.map(inner).join(', ')}${v.items.length === 1 ? ',' : ''})`;
  if (v instanceof View) return `${v.name}([${v.items.map(inner).join(', ')}])`;
  if (v instanceof Dict) return `{${[...v.map.values()].map(([k, x]) => `${inner(k)}: ${inner(x)}`).join(', ')}}`;
  if (v instanceof PySet) return v.map.size ? `{${members(v).map(inner).join(', ')}}` : 'set()';
  if (v instanceof Instance) {
    if (special(v, '__repr__')) return callSpecial(v, '__repr__');
    if (isError(v)) return `${v.cls.name}(${v.args.map(inner).join(', ')})`;
    return `<__main__.${v.cls.name} object at ${rt.address(v)}>`;
  }
  if (v instanceof Range) return `range(${v.from}, ${v.to}${v.by === 1n ? '' : `, ${v.by}`})`;
  if (v instanceof Func) return `<function ${v.name} at ${rt.address(v)}>`;
  if (v instanceof Class) return ERRORS.has(v.name) ? `<class '${v.name}'>` : `<class '__main__.${v.name}'>`;
  if (v instanceof Type) return `<class '${v.name}'>`;
  if (v instanceof Builtin) return `<built-in function ${v.name}>`;
  if (v instanceof Method) return `<bound method ${v.f.name}>`;
  if (v instanceof Module) return `<module '${v.name}'>`;
  return `<${v.name} object at ${rt.address(v)}>`;
}
export function str(v) {
  if (typeof v === 'string') return v;
  if (v instanceof Instance) {
    if (special(v, '__str__')) return callSpecial(v, '__str__');
    if (isError(v) && !special(v, '__repr__')) return v.args.length === 0 ? '' : v.args.length === 1 ? (v.cls.name === 'KeyError' ? repr(v.args[0]) : str(v.args[0])) : repr(tuple(v.args));
  }
  return repr(v);
}

const commas = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function format(v, spec) {
  if (spec === '') return str(v);
  const m = /^(?:(.)?([<>=^]))?([-+ ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/u.exec(spec);
  if (!m) fail('ValueError', `Invalid format specifier '${spec}' for object of type '${typeName(v)}'`);
  let [, fill, align, sign, alt, zero, width, comma, precision, type] = m, text, mark = '';
  if (isNumber(v) && type !== 's' && !(typeof v === 'boolean' && !type)) {
    let x = number(v);
    if (typeof x === 'number' && 'bcdoxXn'.includes(type || '?')) fail('ValueError', `Unknown format code '${type}' for object of type 'float'`);
    const negative = x < 0 || Object.is(x, -0);
    if (typeof x === 'bigint' && (!type || 'bcdoxXn'.includes(type))) {
      if (precision !== undefined) fail('ValueError', 'Precision not allowed in integer format specifier');
      const a = x < 0n ? -x : x;
      text = type === 'c' ? String.fromCodePoint(Number(a)) : a.toString({ b: 2, o: 8, x: 16, X: 16 }[type] || 10);
      if (type === 'X') text = text.toUpperCase();
      if (alt && 'box'.includes((type || '?').toLowerCase())) mark = `0${type}`;
    } else {
      x = Math.abs(Number(x));
      const p = precision === undefined ? 6 : Number(precision), exp = (y, d) => y.toExponential(d).replace(/e([+-])(\d)$/, 'e$10$2');
      const general = d => { d ||= 1; const e = x === 0 ? 0 : Number(x.toExponential(d - 1).split('e')[1]); const s = e < -4 || e >= d ? exp(x, d - 1) : x.toFixed(Math.min(100, d - 1 - e)); return s.includes('.') ? s.replace(/\.?0+(?=e|$)/, '') : s; };
      if (!Number.isFinite(x)) text = Number.isNaN(x) ? 'nan' : 'inf';
      else if (!type) { text = precision === undefined ? floatText(x) : general(p); if (precision !== undefined && !/[.e]/.test(text)) text += '.0'; }
      else if ('fF'.includes(type)) text = x < 1e21 ? x.toFixed(p) : `${BigInt(x)}${p ? `.${'0'.repeat(p)}` : ''}`;
      else if (type === '%') text = `${(x * 100).toFixed(p)}%`;
      else if ('eE'.includes(type)) text = exp(x, p); else text = general(p);
      if (type === 'E' || type === 'G') text = text.toUpperCase();
    }
    if (comma) text = text.replace(/^\d+/, s => commas(s).replace(/,/g, comma));
    mark = (negative ? '-' : sign === '+' ? '+' : sign === ' ' ? ' ' : '') + mark;
    align ||= zero ? '=' : '>'; fill ||= zero ? '0' : ' ';
  } else {
    if (type && type !== 's') fail('ValueError', `Unknown format code '${type}' for object of type '${typeName(v)}'`);
    if (!['string', 'boolean'].includes(typeof v)) fail('TypeError', `unsupported format string passed to ${typeName(v)}.__format__`);
    text = str(v); if (precision !== undefined) text = [...text].slice(0, Number(precision)).join('');
    align ||= '<'; fill ||= zero ? '0' : ' ';
  }
  const space = Math.max(0, Number(width || 0) - [...(mark + text)].length);
  if (align === '=') return mark + fill.repeat(space) + text;
  const left = align === '<' ? 0 : align === '>' ? space : Math.floor(space / 2);
  return fill.repeat(left) + mark + text + fill.repeat(space - left);
}
export function percent(text, v) {
  const args = v instanceof Tuple ? v.items : [v]; let i = 0;
  const out = text.replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?([diouxXeEfFgGcrs%])/g, (_, flags, width = '', precision, type) => {
    if (type === '%') return '%';
    if (i >= args.length) fail('TypeError', 'not enough arguments for format string');
    let x = args[i++];
    if ('rs'.includes(type)) { x = type === 'r' ? repr(x) : str(x); return format(x, `${flags.includes('-') ? '<' : '>'}${width}${precision === undefined ? '' : `.${precision}`}`); }
    if (type === 'c') return typeof x === 'string' ? x : String.fromCodePoint(Number(x));
    if (!isNumber(x)) fail('TypeError', `%${type} format: a real number is required, not ${typeName(x)}`);
    if ('diu'.includes(type)) { x = typeof x === 'number' ? int(Math.trunc(x)) : number(x); type = 'd'; precision = undefined; }
    return format(x, `${flags.includes('-') ? '<' : ''}${flags.includes('+') ? '+' : ''}${flags.includes('0') && !flags.includes('-') ? '0' : ''}${width}${precision === undefined ? '' : `.${precision}`}${type}`);
  });
  if (i < args.length && !(v instanceof Dict)) fail('TypeError', 'not all arguments converted during string formatting');
  return out;
}

// ---------- truth, equality, order ----------

export function truth(v) {
  if (v === null) return false;
  switch (typeof v) { case 'boolean': return v; case 'bigint': return v !== 0n; case 'number': return v !== 0; case 'string': return v !== ''; default: }
  if (v instanceof List || v instanceof Tuple) return v.items.length > 0;
  if (v instanceof Dict || v instanceof PySet) return v.map.size > 0;
  if (v instanceof Range) return v.length > 0n;
  if (v instanceof View) return v.of.map.size > 0;
  if (special(v, '__bool__')) return truth(callSpecial(v, '__bool__'));
  if (special(v, '__len__')) return truth(callSpecial(v, '__len__'));
  return true;
}
export function same(a, b) {
  rt.tick();
  if (isNumber(a) && isNumber(b)) return number(a) == number(b);        // 1 == 1.0 also for big numbers
  if (a === b) return true;
  if (special(a, '__eq__')) return truth(callSpecial(a, '__eq__', b));
  if (special(b, '__eq__')) return truth(callSpecial(b, '__eq__', a));
  if ((a instanceof List && b instanceof List) || (a instanceof Tuple && b instanceof Tuple)) return a.items.length === b.items.length && a.items.every((x, i) => same(x, b.items[i]));
  if (a instanceof Dict && b instanceof Dict) return a.map.size === b.map.size && [...a.map].every(([h, [, x]]) => b.map.has(h) && same(x, b.map.get(h)[1]));
  if (a instanceof PySet && b instanceof PySet) return a.map.size === b.map.size && [...a.map.keys()].every(h => b.map.has(h));
  if (a instanceof Range && b instanceof Range) return a.length === b.length && (a.length === 0n || (a.from === b.from && (a.length === 1n || a.by === b.by)));
  return a instanceof Method && b instanceof Method && a.self === b.self && a.f === b.f;
}
const SPECIAL = { '<': '__lt__', '>': '__gt__', '<=': '__le__', '>=': '__ge__' }, FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
export function order(op, a, b) {
  const by = (x, y) => (op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y);
  if (isNumber(a) && isNumber(b)) return by(number(a), number(b));
  if (typeof a === 'string' && typeof b === 'string') return by(a, b);
  if ((a instanceof List && b instanceof List) || (a instanceof Tuple && b instanceof Tuple)) {
    for (let i = 0; i < Math.min(a.items.length, b.items.length); i++) if (!same(a.items[i], b.items[i])) return order(op, a.items[i], b.items[i]);
    return by(a.items.length, b.items.length);
  }
  if (a instanceof PySet && b instanceof PySet) { const inside = (x, y) => [...x.map.keys()].every(h => y.map.has(h)); return op[0] === '<' ? inside(a, b) && (op === '<=' || a.map.size < b.map.size) : inside(b, a) && (op === '>=' || a.map.size > b.map.size); }
  if (special(a, SPECIAL[op])) return truth(callSpecial(a, SPECIAL[op], b));
  if (special(b, SPECIAL[FLIP[op]])) return truth(callSpecial(b, SPECIAL[FLIP[op]], a));
  return fail('TypeError', `'${op}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`);
}

// ---------- loops over things ----------

export function iterator(v, about) {
  let i = 0;
  if (v instanceof List) return new Iter(() => (i < v.items.length ? v.items[i++] : END), 'list_iterator');
  if (v instanceof Tuple) return new Iter(() => (i < v.items.length ? v.items[i++] : END), 'tuple_iterator');
  if (typeof v === 'string') { const s = chars(v); return new Iter(() => (i < s.length ? s[i++] : END), 'str_iterator'); }
  if (v instanceof Range) { let n = 0n; return new Iter(() => (n < v.length ? v.from + v.by * n++ : END), 'range_iterator'); }
  if (v instanceof Dict || v instanceof PySet || v instanceof View) {
    const all = v instanceof Dict ? [...v.map.values()].map(x => x[0]) : v instanceof View ? v.items : members(v);
    if (v instanceof View) v = v.of;
    const size = v.map.size;
    return new Iter(() => { if (v.map.size !== size) fail('RuntimeError', `${v instanceof Dict ? 'dictionary' : 'Set'} changed size during iteration`); return i < all.length ? all[i++] : END; }, `${typeName(v)}_iterator`);
  }
  if (v instanceof Iter) return v;
  if (special(v, '__iter__')) { const inner = callSpecial(v, '__iter__'); if (inner instanceof Iter) return inner; return new Iter(() => { try { return callSpecial(inner, '__next__'); } catch (e) { if (e instanceof Raised && e.value.cls === ERRORS.get('StopIteration')) return END; throw e; } }); }
  if (special(v, '__getitem__')) return new Iter(() => { try { return callSpecial(v, '__getitem__', int(i++)); } catch (e) { if (e instanceof Raised && e.value.cls === ERRORS.get('IndexError')) return END; throw e; } });
  return fail('TypeError', `'${typeName(v)}' object is not iterable`, about);
}
export function each(v, f, about) { const it = iterator(v, about); for (let x = it.next(); x !== END; x = it.next()) { rt.tick(); if (f(x) === END) return; } }
export function all(v, about) { const out = []; each(v, x => { out.push(x); if (out.length > LIMIT) rt.tooLong(); }, about); return out; }

// ---------- arithmetic ----------

const DUNDER = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'truediv', '//': 'floordiv', '%': 'mod', '**': 'pow', '&': 'and', '|': 'or', '^': 'xor', '<<': 'lshift', '>>': 'rshift', '@': 'matmul' };
const repeat = (items, n) => { const k = Number(n < 0n ? 0n : n); if (items.length * k > LIMIT) rt.tooLong(); return k; };

export function binary(op, a, b, about = {}) {
  if (isNumber(a) && isNumber(b)) {
    if (typeof a === 'boolean' && typeof b === 'boolean' && '&|^'.includes(op)) return op === '&' ? a && b : op === '|' ? a || b : a !== b;
    let x = number(a), y = number(b);
    const zero = text => fail('ZeroDivisionError', text, { name: about.right });
    if (typeof x === 'bigint' && typeof y === 'bigint') switch (op) {
      case '+': return sized(x + y); case '-': return sized(x - y); case '*': return sized(x * y);
      case '/': if (y === 0n) zero('division by zero'); return Number(x) / Number(y);
      case '//': case '%': {
        if (y === 0n) zero(op === '%' ? 'integer modulo by zero' : 'integer division or modulo by zero');
        const r = x % y, fix = r !== 0n && (r < 0n) !== (y < 0n);
        return op === '%' ? (fix ? r + y : r) : fix ? x / y - 1n : x / y;
      }
      case '**': if (y < 0n) { if (x === 0n) zero('0.0 cannot be raised to a negative power'); return Number(x) ** Number(y); } if (BigInt(x.toString(2).length) * y > 100000n && x > 1n) rt.tooLong(); return x ** y;
      case '&': return x & y; case '|': return x | y; case '^': return x ^ y;
      case '<<': case '>>': if (y < 0n) fail('ValueError', 'negative shift count'); if (op === '<<' && y > 100000n) rt.tooLong(); return op === '<<' ? sized(x << y) : x >> y;
      default:
    } else if ('+-*/%//**'.includes(op)) {
      x = Number(x); y = Number(y);
      switch (op) {
        case '+': return x + y; case '-': return x - y; case '*': return x * y;
        case '/': if (y === 0) zero('float division by zero'); return x / y;
        case '//': case '%': { if (y === 0) zero(op === '%' ? 'float modulo by zero' : 'float floor division by zero'); let r = x % y; if (r !== 0 && (r < 0) !== (y < 0)) r += y; return op === '%' ? r : Math.round((x - r) / y); }
        case '**': if (x === 0 && y < 0) zero('0.0 cannot be raised to a negative power'); return x ** y;
        default:
      }
    }
  }
  if (op === '+') {
    if (typeof a === 'string' && typeof b === 'string') { if (a.length + b.length > 1000000) rt.tooLong(); return a + b; }
    if (a instanceof List && b instanceof List) return list([...a.items, ...b.items]);
    if (a instanceof Tuple && b instanceof Tuple) return tuple([...a.items, ...b.items]);
  }
  if (op === '*') {
    if (isNumber(a) && typeof a !== 'number' && !isNumber(b)) [a, b] = [b, a];
    if (typeof b === 'bigint' || typeof b === 'boolean') {
      const n = number(b);
      if (typeof a === 'string') return a.repeat(repeat(a, n));
      if (a instanceof List || a instanceof Tuple) { const items = Array.from({ length: repeat(a.items, n) }, () => a.items).flat(); return a instanceof List ? list(items) : tuple(items); }
    }
  }
  if (op === '%' && typeof a === 'string') return percent(a, b);
  if (a instanceof PySet && b instanceof PySet) {
    const x = [...a.map.values()], y = [...b.map.values()], inA = v => a.map.has(hash(v)), inB = v => b.map.has(hash(v));
    if (op === '|') return set([...x, ...y]); if (op === '&') return set(x.filter(inB)); if (op === '-') return set(x.filter(v => !inB(v))); if (op === '^') return set([...x.filter(v => !inB(v)), ...y.filter(v => !inA(v))]);
  }
  if (op === '|' && a instanceof Dict && b instanceof Dict) return dict([...a.map.values(), ...b.map.values()]);
  if (special(a, `__${DUNDER[op]}__`)) return callSpecial(a, `__${DUNDER[op]}__`, b);
  if (special(b, `__r${DUNDER[op]}__`)) return callSpecial(b, `__r${DUNDER[op]}__`, a);
  const none_ = a === null ? about.left : b === null ? about.right : null;
  if (op === '+' && typeof a === 'string') return fail('TypeError', `can only concatenate str (not "${typeName(b)}") to str`, { name: none_ });
  if (op === '+' && (a instanceof List || a instanceof Tuple)) return fail('TypeError', `can only concatenate ${typeName(a)} (not "${typeName(b)}") to ${typeName(a)}`, { name: none_ });
  if (op === '*' && (typeof a === 'string' || a instanceof List || a instanceof Tuple)) return fail('TypeError', `can't multiply sequence by non-int of type '${typeName(b)}'`);
  return fail('TypeError', `unsupported operand type(s) for ${about.augment ? `${op}=` : op === '**' ? '** or pow()' : op}: '${typeName(a)}' and '${typeName(b)}'`, { name: none_ });
}
/** a += b: lists, dicts and sets change themselves. */
export function augment(op, a, b, about) {
  if (op === '+' && a instanceof List) { a.items.push(...all(b)); touch(a); return a; }
  if (op === '*' && a instanceof List && typeof b === 'bigint') { a.items = binary('*', a, b).items; touch(a); return a; }
  if (a instanceof PySet && b instanceof PySet && '|&-^'.includes(op)) { a.map = binary(op, a, b).map; touch(a); return a; }
  if (op === '|' && a instanceof Dict && b instanceof Dict) { for (const [h, p] of b.map) a.map.set(h, [...p]); touch(a); return a; }
  if (special(a, `__i${DUNDER[op]}__`)) return callSpecial(a, `__i${DUNDER[op]}__`, b);
  return binary(op, a, b, { ...about, augment: true });
}
export function unary(op, a) {
  if (isNumber(a)) { const x = number(a); if (op === '+') return x; if (op === '-') return -x; if (typeof x === 'bigint') return ~x; }
  const name = { '-': '__neg__', '+': '__pos__', '~': '__invert__' }[op];
  if (special(a, name)) return callSpecial(a, name);
  return fail('TypeError', `bad operand type for unary ${op}: '${typeName(a)}'`);
}
export function contains(v, x) {
  if (typeof v === 'string') { if (typeof x !== 'string') fail('TypeError', `'in <string>' requires string as left operand, not ${typeName(x)}`); return v.includes(x); }
  if (v instanceof Dict || v instanceof PySet) return v.map.has(hash(x));
  if (v instanceof Range && typeof x === 'bigint') { const d = x - v.from; return d % v.by === 0n && d / v.by >= 0n && d / v.by < v.length; }
  if (special(v, '__contains__')) return truth(callSpecial(v, '__contains__', x));
  if (!(v instanceof List || v instanceof Tuple || v instanceof Range || v instanceof View || v instanceof Iter || v instanceof Instance)) fail('TypeError', `argument of type '${typeName(v)}' is not iterable`);
  let found = false; each(v, y => { if (same(y, x)) { found = true; return END; } return null; }); return found;
}

// ---------- a[i] ----------

const items = v => (typeof v === 'string' ? chars(v) : v.items);
const whole = (v, what) => { if (typeof v === 'boolean') return BigInt(v); if (typeof v !== 'bigint') fail('TypeError', what); return v; };
export function slicePlaces(length, { from, to, by }) {
  const step = by === null ? 1n : whole(by, 'slice indices must be integers or None or have an __index__ method'), n = BigInt(length);
  if (step === 0n) fail('ValueError', 'slice step cannot be zero');
  const fix = (x, other) => { if (x === null) return other; x = whole(x, 'slice indices must be integers or None or have an __index__ method'); if (x < 0n) x += n; const lo = step > 0n ? 0n : -1n, hi = step > 0n ? n : n - 1n; return x < lo ? lo : x > hi ? hi : x; };
  const a = fix(from, step > 0n ? 0n : n - 1n), b = fix(to, step > 0n ? n : -1n), out = [];
  for (let i = a; step > 0n ? i < b : i > b; i += step) out.push(Number(i));
  return { places: out, from: Number(a), to: Number(b), step: Number(step) };
}
export const isSlice = i => i && i.slice === true;
const place = (v, i, about, doing = '') => {
  const name = typeName(v), n = whole(i, name === 'str' ? `string indices must be integers, not '${typeName(i)}'` : `${name} indices must be integers or slices, not ${typeName(i)}`), k = Number(n), size = items(v).length;
  if (k >= size || k < -size) fail('IndexError', `${name === 'str' ? 'string' : name} ${doing}index out of range`, { ...about, object: v, index: k, size });
  return k < 0 ? k + size : k;
};
export function getItem(v, i, about) {
  if (typeof v === 'string' || v instanceof List || v instanceof Tuple) {
    if (isSlice(i)) { const all_ = items(v), got = slicePlaces(all_.length, i).places.map(k => all_[k]); return typeof v === 'string' ? got.join('') : v instanceof List ? list(got) : tuple(got); }
    return items(v)[place(v, i, about)];
  }
  if (v instanceof Dict) { const p = v.map.get(hash(i)); if (!p) throw new Raised(exception('KeyError', i), { ...about, object: v }); return p[1]; }
  if (v instanceof Range) { const k = whole(i, 'range indices must be integers or slices'), n = k < 0n ? k + v.length : k; if (n < 0n || n >= v.length) fail('IndexError', 'range object index out of range'); return v.from + v.by * n; }
  if (special(v, '__getitem__')) return callSpecial(v, '__getitem__', i);
  return fail('TypeError', `'${typeName(v)}' object is not subscriptable`, about);
}
export function setItem(v, i, x, about) {
  if (v instanceof List) {
    if (isSlice(i)) { const s = slicePlaces(v.items.length, i), values = all(x); if (s.step === 1) v.items.splice(s.from, Math.max(0, s.to - s.from), ...values); else { if (values.length !== s.places.length) fail('ValueError', `attempt to assign sequence of size ${values.length} to extended slice of size ${s.places.length}`); s.places.forEach((k, j) => { v.items[k] = values[j]; }); } } else v.items[place(v, i, about, 'assignment ')] = x;
    touch(v);
  } else if (v instanceof Dict) { const h = hash(i), old = v.map.get(h); if (old) v.map.set(h, [old[0], x]); else v.map.set(h, [i, x]); touch(v); }
  else if (special(v, '__setitem__')) callSpecial(v, '__setitem__', i, x);
  else fail('TypeError', `'${typeName(v)}' object does not support item assignment`, about);
}
export function deleteItem(v, i, about) {
  if (v instanceof List) { if (isSlice(i)) { const gone = new Set(slicePlaces(v.items.length, i).places); v.items = v.items.filter((_, k) => !gone.has(k)); } else v.items.splice(place(v, i, about, 'assignment '), 1); touch(v); }
  else if (v instanceof Dict) { const h = hash(i); if (!v.map.has(h)) throw new Raised(exception('KeyError', i), { ...about, object: v }); v.map.delete(h); touch(v); }
  else if (special(v, '__delitem__')) callSpecial(v, '__delitem__', i);
  else fail('TypeError', `'${typeName(v)}' object doesn't support item deletion`, about);
}

// ---------- methods ----------

const arity = (name, args, least, most = least) => { if (args.length < least || args.length > most) fail('TypeError', most === least ? (least === 0 ? `${name}() takes no arguments (${args.length} given)` : `${name}() takes exactly ${least === 1 ? 'one argument' : `${least} arguments`} (${args.length} given)`) : args.length < least ? `${name} expected at least ${least} argument${least === 1 ? '' : 's'}, got ${args.length}` : `${name} expected at most ${most} argument${most === 1 ? '' : 's'}, got ${args.length}`); };
const sorted = (values, kw) => { const key = kw?.get('key') ?? null, keyed = values.map(v => [key === null ? v : rt.call(key, [v]), v]), back = truth(kw?.get('reverse') ?? false); if (back) keyed.reverse(); keyed.sort((a, b) => { rt.tick(); return order('<', a[0], b[0]) ? -1 : order('<', b[0], a[0]) ? 1 : 0; }); if (back) keyed.reverse(); return keyed.map(k => k[1]); };
const text = (v, message) => { if (typeof v !== 'string') fail('TypeError', message(typeName(v))); return v; };
const change = f => Object.assign((self, args, kw) => { const out = f(self, args, kw); touch(self); return out ?? null; }, { alone: f.length < 2 });
const strip = (s, set_, left, right) => { const c = [...s], drop = x => (set_ === undefined || set_ === null ? /\s/.test(x) : set_.includes(x)); let a = 0, b = c.length; if (left) while (a < b && drop(c[a])) a++; if (right) while (b > a && drop(c[b - 1])) b--; return c.slice(a, b).join(''); };
const words = s => { const w = s.trim(); return w ? w.split(/\s+/) : []; };
const cut = (s, args) => { const n = [...s].length, p = slicePlaces(n, { from: args[1] ?? null, to: args[2] ?? null, by: null }); return [chars(s).slice(p.from, Math.max(p.from, p.to)), p.from]; };
const where = (s, args, last) => { const [part, from] = cut(s, args), h = Array.isArray(part) ? part.join('') : part, i = last ? h.lastIndexOf(args[0]) : h.indexOf(args[0]); return i < 0 ? -1 : i + from; };
const starts = (s, args, end) => { const h = String(cut(s, args)[0]); return (args[0] instanceof Tuple ? args[0].items : [args[0]]).some(x => (end ? h.endsWith(x) : h.startsWith(x))); };
const kind = r => (s, a) => { arity('is', a, 0); return s.length > 0 && r.test(s); };

export const METHODS = {
  list: {
    append: change((l, a) => { arity('list.append', a, 1); l.items.push(a[0]); }),
    extend: change((l, a) => { arity('list.extend', a, 1); l.items.push(...all(a[0])); }),
    insert: change((l, a) => { arity('insert', a, 2, 2); let i = Number(whole(a[0], `'${typeName(a[0])}' object cannot be interpreted as an integer`)); if (i < 0) i = Math.max(0, i + l.items.length); l.items.splice(i, 0, a[1]); }),
    pop: change((l, a) => { arity('pop', a, 0, 1); if (!l.items.length) fail('IndexError', 'pop from empty list', { object: l }); const i = a.length ? Number(whole(a[0], `'${typeName(a[0])}' object cannot be interpreted as an integer`)) : -1, k = i < 0 ? i + l.items.length : i; if (k < 0 || k >= l.items.length) fail('IndexError', 'pop index out of range', { object: l }); return l.items.splice(k, 1)[0]; }),
    remove: change((l, a) => { arity('list.remove', a, 1); const i = l.items.findIndex(x => same(x, a[0])); if (i < 0) fail('ValueError', 'list.remove(x): x not in list', { object: l }); l.items.splice(i, 1); }),
    clear: change(l => { l.items = []; }),
    sort: change((l, a, kw) => { if (a.length) fail('TypeError', 'sort() takes no positional arguments'); l.items = sorted(l.items, kw); }),
    reverse: change(l => { l.items.reverse(); }),
    copy: l => list([...l.items]),
    index: (l, a) => { const i = l.items.findIndex((x, k) => k >= Number(a[1] ?? 0n) && same(x, a[0])); if (i < 0) fail('ValueError', `${repr(a[0])} is not in list`, { object: l }); return int(i); },
    count: (l, a) => int(l.items.filter(x => same(x, a[0])).length),
  },
  tuple: { index: (l, a) => { const i = l.items.findIndex(x => same(x, a[0])); if (i < 0) fail('ValueError', 'tuple.index(x): x not in tuple'); return int(i); }, count: (l, a) => int(l.items.filter(x => same(x, a[0])).length) },
  dict: {
    get: (d, a) => { arity('get', a, 1, 2); return d.map.get(hash(a[0]))?.[1] ?? (d.map.has(hash(a[0])) ? null : a[1] ?? null); },
    keys: d => new View('dict_keys', d, p => p[0]), values: d => new View('dict_values', d, p => p[1]), items: d => new View('dict_items', d, p => tuple([...p])),
    pop: change((d, a) => { arity('pop', a, 1, 2); const h = hash(a[0]), p = d.map.get(h); if (!p) { if (a.length > 1) return a[1]; throw new Raised(exception('KeyError', a[0]), { object: d }); } d.map.delete(h); return p[1]; }),
    popitem: change(d => { const last = [...d.map.keys()].at(-1); if (last === undefined) fail('KeyError', 'popitem(): dictionary is empty', { object: d }); const p = d.map.get(last); d.map.delete(last); return tuple([...p]); }),
    update: change((d, a, kw) => { if (a[0] instanceof Dict) for (const [h, p] of a[0].map) d.map.set(h, [...p]); else if (a.length) for (const p of all(a[0])) { const [k, v] = all(p); d.map.set(hash(k), [k, v]); } for (const [k, v] of kw || []) d.map.set(hash(k), [k, v]); }),
    setdefault: change((d, a) => { const h = hash(a[0]); if (!d.map.has(h)) d.map.set(h, [a[0], a[1] ?? null]); return d.map.get(h)[1]; }),
    clear: change(d => { d.map.clear(); }), copy: d => dict(d.map.values()),
  },
  set: {
    add: change((s, a) => { arity('set.add', a, 1); const h = hash(a[0]); if (!s.map.has(h)) s.map.set(h, a[0]); }),
    remove: change((s, a) => { if (!s.map.delete(hash(a[0]))) throw new Raised(exception('KeyError', a[0]), { object: s }); }),
    discard: change((s, a) => { s.map.delete(hash(a[0])); }), clear: change(s => { s.map.clear(); }), copy: s => set(s.map.values()),
    pop: change(s => { const v = members(s)[0]; if (v === undefined) throw new Raised(exception('KeyError', 'pop from an empty set'), { object: s }); s.map.delete(hash(v)); return v; }),
    update: change((s, a) => { for (const x of a) for (const v of all(x)) s.map.set(hash(v), v); }),
    union: (s, a) => a.reduce((x, y) => binary('|', x, set(all(y))), s), intersection: (s, a) => a.reduce((x, y) => binary('&', x, set(all(y))), s), difference: (s, a) => a.reduce((x, y) => binary('-', x, set(all(y))), s), symmetric_difference: (s, a) => binary('^', s, set(all(a[0]))),
    issubset: (s, a) => order('<=', s, set(all(a[0]))), issuperset: (s, a) => order('>=', s, set(all(a[0]))), isdisjoint: (s, a) => !all(a[0]).some(v => s.map.has(hash(v))),
  },
  str: {
    upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), title: s => s.toLowerCase().replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1)), capitalize: s => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase(), swapcase: s => [...s].map(c => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(''),
    strip: (s, a) => strip(s, a[0], true, true), lstrip: (s, a) => strip(s, a[0], true, false), rstrip: (s, a) => strip(s, a[0], false, true),
    split: (s, a, kw) => { const by = a[0] ?? kw?.get('sep') ?? null, most = Number(a[1] ?? kw?.get('maxsplit') ?? -1n); if (by === '') fail('ValueError', 'empty separator'); if (by === null && most < 0) return list(words(s)); const parts = by === null ? words(s) : s.split(by); if (most < 0 || parts.length <= most + 1) return list(parts); return list([...parts.slice(0, most), parts.slice(most).join(by ?? ' ')]); },
    splitlines: s => list(s.replace(/\n$/, '').split('\n').filter((x, i, l) => l.length > 1 || x)),
    join: (s, a) => { arity('str.join', a, 1); return all(a[0]).map((x, i) => text(x, t => `sequence item ${i}: expected str instance, ${t} found`)).join(s); },
    replace: (s, a) => { let n = Number(a[2] ?? -1n); return s.replaceAll(a[0], m => (n-- === 0 ? ((n = 0), m) : a[1])); },
    find: (s, a) => int(where(s, a)), rfind: (s, a) => int(where(s, a, true)), index: (s, a) => { const i = where(s, a); if (i < 0) fail('ValueError', 'substring not found'); return int(i); },
    count: (s, a) => int(a[0] === '' ? [...s].length + 1 : s.split(a[0]).length - 1),
    startswith: (s, a) => starts(s, a, false), endswith: (s, a) => starts(s, a, true),
    isdigit: kind(/^\d+$/), isnumeric: kind(/^\p{N}+$/u), isdecimal: kind(/^\p{Nd}+$/u), isalpha: kind(/^\p{L}+$/u), isalnum: kind(/^[\p{L}\p{N}]+$/u), isspace: kind(/^\s+$/), isupper: s => s !== s.toLowerCase() && s === s.toUpperCase(), islower: s => s !== s.toUpperCase() && s === s.toLowerCase(),
    center: (s, a) => { const n = Number(a[0]) - [...s].length, f = a[1] ?? ' '; if (n <= 0) return s; const l = Math.floor(n / 2) + (n & Number(a[0]) & 1); return f.repeat(l) + s + f.repeat(n - l); }, ljust: (s, a) => s.padEnd(Number(a[0]), a[1] ?? ' '), rjust: (s, a) => s.padStart(Number(a[0]), a[1] ?? ' '), zfill: (s, a) => { const m = /^[-+]/.exec(s)?.[0] || ''; return m + s.slice(m.length).padStart(Number(a[0]) - m.length, '0'); },
    format: (s, a, kw) => { let n = 0; return s.replace(/\{\{|\}\}|\{([^{}:!]*)(?:!([rs]))?(?::([^{}]*))?\}/g, (m, key, conv, spec) => { if (m === '{{') return '{'; if (m === '}}') return '}'; const v = key === '' ? a[n++] : /^\d+$/.test(key) ? a[Number(key)] : kw?.get(key); if (v === undefined) { if (/^\d*$/.test(key)) fail('IndexError', 'Replacement index 0 out of range for positional args tuple'); throw new Raised(exception('KeyError', key)); } return format(conv === 'r' ? repr(v) : v, spec || ''); }); },
  },
  float: { is_integer: x => Number.isInteger(x) }, int: { bit_length: x => int((x < 0n ? -x : x).toString(2).replace(/^0$/, '').length) }, range: {},
};

for (const type in METHODS) Object.setPrototypeOf(METHODS[type], null);
Object.setPrototypeOf(METHODS, null);

export function getAttr(v, name, about) {
  if (v instanceof Instance) {
    if (v.attrs.has(name)) return v.attrs.get(name);
    const found = v.cls.find(name);
    if (found !== undefined) return found instanceof Func ? new Method(v, found) : found;
    if (isError(v) && name === 'args') return tuple(v.args);
    if (name === '__class__') return v.cls;
    if (name === '__dict__') return dict(v.attrs);
    return fail('AttributeError', `'${v.cls.name}' object has no attribute '${name}'`, about);
  }
  if (v instanceof Class) { const found = v.find(name); if (found !== undefined) return found; if (name === '__name__') return v.name; return fail('AttributeError', `type object '${v.name}' has no attribute '${name}'`, about); }
  if (v instanceof Module) { if (v.attrs.has(name)) return v.attrs.get(name); return fail('AttributeError', `module '${v.name}' has no attribute '${name}'`); }
  if ((v instanceof Func || v instanceof Type || v instanceof Builtin) && name === '__name__') return v.name;
  if (v instanceof Type && METHODS[v.name]?.[name]) { const run = METHODS[v.name][name]; return new Builtin(name, (a, kw) => run(a[0], a.slice(1), kw)); }
  if (v?.superOf) { const from = v.superOf.cls.mro, found = from.slice(from.indexOf(v.after) + 1).find(c => c.attrs.has(name))?.attrs.get(name); if (found) return new Method(v.superOf, found); if (name === '__init__') return new Builtin('__init__', a => { if (isError(v.superOf)) v.superOf.args = a; return none; }); return fail('AttributeError', `'super' object has no attribute '${name}'`); }
  const run = METHODS[typeName(v)]?.[name];
  if (run) return new Builtin(name, (a, kw) => { if (a.length && (run.alone ?? run.length < 2)) fail('TypeError', `${typeName(v)}.${name}() takes no arguments (${a.length} given)`); return run(v, a, kw); });
  return fail('AttributeError', `'${typeName(v)}' object has no attribute '${name}'`, about);
}

// ---------- built-in functions ----------

export function length(v, about) {
  if (typeof v === 'string') return int(chars(v).length);
  if (v instanceof List || v instanceof Tuple) return int(v.items.length);
  if (v instanceof Dict || v instanceof PySet) return int(v.map.size);
  if (v instanceof Range) return v.length;
  if (v instanceof View) return int(v.of.map.size);
  if (special(v, '__len__')) return callSpecial(v, '__len__');
  return fail('TypeError', `object of type '${typeName(v)}' has no len()`, about);
}
function toInt(a) {
  arity('int', a, 0, 2);
  if (a.length === 0) return 0n;
  const v = a[0];
  if (typeof v === 'number') { if (!Number.isFinite(v)) fail(Number.isNaN(v) ? 'ValueError' : 'OverflowError', Number.isNaN(v) ? 'cannot convert float NaN to integer' : 'cannot convert float infinity to integer'); return BigInt(Math.trunc(v)); }
  if (isNumber(v)) return number(v);
  if (typeof v === 'string') {
    const base = Number(a[1] ?? 10n), s = v.trim().replace(/_/g, '').toLowerCase().replace(base === 16 ? /^([-+]?)0x/ : base === 2 ? /^([-+]?)0b/ : base === 8 ? /^([-+]?)0o/ : /^$/, '$1'), body = s.replace(/^[-+]/, '');
    if (body && [...body].every(c => { const d = parseInt(c, 36); return d < base; })) { let n = 0n; if (base === 10) n = BigInt(body); else for (const c of body) n = n * BigInt(base) + BigInt(parseInt(c, 36)); return s[0] === '-' ? -n : n; }
    fail('ValueError', `invalid literal for int() with base ${base}: ${repr(v)}`);
  }
  if (special(v, '__int__')) return callSpecial(v, '__int__');
  return fail('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${typeName(v)}'`);
}
function toFloat(a) {
  const v = a[0]; if (!a.length) return 0;
  if (isNumber(v)) return Number(v);
  if (typeof v === 'string') { const s = v.trim().toLowerCase(); if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(s)) return Number(s); const m = /^([-+]?)(inf|infinity|nan)$/.exec(s); if (m) return m[2] === 'nan' ? NaN : m[1] === '-' ? -Infinity : Infinity; fail('ValueError', `could not convert string to float: ${repr(v)}`); }
  return fail('TypeError', `float() argument must be a string or a real number, not '${typeName(v)}'`);
}
function toRange(a) { arity('range', a, 1, 3); const [x, y, z] = a.map(v => whole(v, `'${typeName(v)}' object cannot be interpreted as an integer`)); if (z === 0n) fail('ValueError', 'range() arg 3 must not be zero'); return a.length === 1 ? new Range(0n, x, 1n) : new Range(x, y, z ?? 1n); }
const best = (name, op) => (a, kw) => { const values = a.length > 1 ? a : all(a[0]), key = kw?.get('key') ?? null, by = v => (key === null ? v : rt.call(key, [v])); if (!values.length) { if (kw?.has('default')) return kw.get('default'); fail('ValueError', `${name}() iterable argument is empty`); } let out = values[0], k = by(out); for (const v of values.slice(1)) { const n = by(v); if (order(op, n, k)) { out = v; k = n; } } return out; };
function round(a) {
  const [v, digits] = a; if (!isNumber(v)) fail('TypeError', `type ${typeName(v)} doesn't define __round__ method`);
  const x = number(v); if (typeof x === 'bigint') { if (digits == null || digits >= 0n) return x; const unit = 10n ** -digits, down = binary('//', x, unit), rest = x - down * unit; return (rest * 2n > unit || (rest * 2n === unit && down % 2n !== 0n) ? down + 1n : down) * unit; }
  if (digits === undefined || digits === null) { const f = Math.floor(x), d = x - f; return BigInt(d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1); }
  const n = Number(digits); if (n < 0) return Math.round(x / 10 ** -n) * 10 ** -n;
  // toFixed rounds the exact binary value; only exact ties need the even rule.
  const s = Number(x.toFixed(Math.min(n, 100))), scaled = Math.abs(x) * 10 ** n;
  if (scaled % 1 === 0.5 && Number.isInteger(scaled * 2) && Number((scaled / 10 ** n)) === Math.abs(x) && Number.isInteger(x * 2 ** 20)) { const f = Math.floor(scaled); return (Math.sign(x) * (f % 2 ? f + 1 : f)) / 10 ** n; }
  return s;
}
export function isInstance(v, type) {
  if (type instanceof Tuple) return type.items.some(t => isInstance(v, t));
  if (type === object) return true;
  if (type instanceof Class) return v instanceof Instance && v.cls.mro.includes(type);
  if (type instanceof Type) return typeName(v) === type.name || (type.name === 'int' && typeof v === 'boolean');
  return fail('TypeError', 'isinstance() arg 2 must be a type, a tuple of types, or a union');
}
const TYPES = {
  int: toInt, float: toFloat, str: a => (a.length ? str(a[0]) : ''), bool: a => (a.length ? truth(a[0]) : false),
  list: a => list(a.length ? all(a[0]) : []), tuple: a => (a[0] instanceof Tuple ? a[0] : tuple(a.length ? all(a[0]) : [])), set: a => set(a.length ? all(a[0]) : []),
  dict: (a, kw) => { const d = dict([]); METHODS.dict.update(d, a, kw); return d; }, range: toRange,
};
const type = Object.fromEntries(Object.entries(TYPES).map(([n, f]) => [n, new Type(n, f)]));
type.type = new Type('type', a => (a[0] instanceof Instance ? a[0].cls : type[typeName(a[0])] || new Type(typeName(a[0]), () => null)));

const FUNCTIONS = {
  print: (a, kw) => { a.forEach((v, i) => { if (i) rt.print(kw?.get('sep') ?? ' '); rt.print(str(v)); }); rt.print(kw?.get('end') ?? '\n'); return none; },
  input: a => { if (a.length) rt.print(str(a[0])); return rt.readLine(); },
  len: (a, kw, about) => { arity('len', a, 1); return length(a[0], about); },
  abs: a => { arity('abs', a, 1); if (!isNumber(a[0])) { if (special(a[0], '__abs__')) return callSpecial(a[0], '__abs__'); fail('TypeError', `bad operand type for abs(): '${typeName(a[0])}'`); } const x = number(a[0]); return x < 0 ? -x : x; },
  sum: a => { let out = a[1] ?? 0n; if (typeof out === 'string') fail('TypeError', "sum() can't sum strings [use ''.join(seq) instead]"); let lost = 0; each(a[0], x => { if (typeof out === 'number' && isNumber(x)) { const y = Number(x), s = out + y; lost += Math.abs(out) >= Math.abs(y) ? out - s + y : y - s + out; out = s; } else out = binary('+', out, x); }); return typeof out === 'number' && Number.isFinite(lost) ? out + lost : out; },
  min: best('min', '<'), max: best('max', '>'), round,
  sorted: (a, kw) => list(sorted(all(a[0]), kw)), reversed: a => { const v = a[0] instanceof List || a[0] instanceof Tuple || typeof a[0] === 'string' ? [...items(a[0])] : all(a[0]); return new Iter(() => (v.length ? v.pop() : END), 'reversed'); },
  enumerate: (a, kw) => { const it = iterator(a[0]); let i = kw?.get('start') ?? a[1] ?? 0n; return new Iter(() => { const x = it.next(); return x === END ? END : tuple([i++, x]); }, 'enumerate'); },
  zip: a => { const its = a.map(x => iterator(x)); return new Iter(() => { const out = []; for (const it of its) { const x = it.next(); if (x === END) return END; out.push(x); } return out.length ? tuple(out) : END; }, 'zip'); },
  map: a => { const its = a.slice(1).map(x => iterator(x)); return new Iter(() => { const out = its.map(it => it.next()); return out.includes(END) ? END : rt.call(a[0], out); }, 'map'); },
  filter: a => { const it = iterator(a[1]); return new Iter(() => { for (let x = it.next(); x !== END; x = it.next()) { rt.tick(); if (truth(a[0] === null ? x : rt.call(a[0], [x]))) return x; } return END; }, 'filter'); },
  any: a => { let r = false; each(a[0], x => { if (truth(x)) { r = true; return END; } return null; }); return r; }, all: a => { let r = true; each(a[0], x => { if (!truth(x)) { r = false; return END; } return null; }); return r; },
  isinstance: a => isInstance(a[0], a[1]), id: a => int(rt.address(a[0])), repr: a => repr(a[0]), hash: a => { hash(a[0]); return 1n; },
  ord: a => { if (typeof a[0] !== 'string' || [...a[0]].length !== 1) fail('TypeError', `ord() expected a character, but string of length ${[...String(a[0])].length} found`); return int(a[0].codePointAt(0)); }, chr: a => String.fromCodePoint(Number(a[0])),
  bin: a => format(a[0], '#b'), hex: a => format(a[0], '#x'), oct: a => format(a[0], '#o'), divmod: a => tuple([binary('//', a[0], a[1]), binary('%', a[0], a[1])]), pow: a => (a.length > 2 ? binary('%', binary('**', a[0], a[1]), a[2]) : binary('**', a[0], a[1])),
  iter: a => iterator(a[0]), next: a => { const x = a[0] instanceof Iter ? a[0].next() : callSpecial(a[0], '__next__'); if (x === END) { if (a.length > 1) return a[1]; throw new Raised(exception('StopIteration')); } return x; },
  callable: a => [Func, Method, Builtin, Type, Class].some(c => a[0] instanceof c), format: a => format(a[0], a[1] ?? ''),
  getattr: a => { try { return getAttr(a[0], a[1]); } catch (e) { if (a.length > 2 && e instanceof Raised) return a[2]; throw e; } }, setattr: a => { a[0].attrs.set(a[1], a[2]); touch(a[0]); return none; }, hasattr: a => { try { getAttr(a[0], a[1]); return true; } catch (e) { if (e instanceof Raised) return false; throw e; } },
};
export const BUILTINS = new Map([...Object.entries(FUNCTIONS).map(([n, f]) => [n, new Builtin(n, f)]), ...Object.entries(type), ...ERRORS, ['object', object], ['__name__', '__main__']]);

const fn = (name, run) => [name, new Builtin(name, run)], real = f => a => { if (!isNumber(a[0])) fail('TypeError', `must be real number, not ${typeName(a[0])}`); return f(...a.map(Number)); }, positive = (f, least) => real(x => { if (x < 0 || (least && x === 0)) fail('ValueError', 'math domain error'); return f(x); });
function copyOf(v, deep, seen = new Map()) {
  rt.tick();
  if (seen.has(v)) return seen.get(v);
  const inner = x => (deep ? copyOf(x, true, seen) : x), keep = c => { seen.set(v, c); return c; };
  if (v instanceof List) { const c = keep(list([])); c.items = v.items.map(inner); return c; }
  if (v instanceof Tuple) { const made = v.items.map(inner); return made.every((x, i) => x === v.items[i]) ? v : keep(tuple(made)); }
  if (v instanceof Dict) { const c = keep(dict([])); for (const [h, [k, x]] of v.map) c.map.set(h, [k, inner(x)]); return c; }
  if (v instanceof PySet) return keep(set(v.map.values()));
  if (v instanceof Instance) { const c = keep(new Instance(v.cls)); for (const [n, x] of v.attrs) c.attrs.set(n, inner(x)); return c; }
  return v;
}
const random = () => rt.random();
const between = a => { const [x, y] = a.map(Number); return int(x + Math.floor(random() * (y - x + 1))); };
export const MODULES = {
  math: [['pi', Math.PI], ['e', Math.E], ['inf', Infinity], ['nan', NaN], fn('sqrt', positive(Math.sqrt)), fn('floor', real(x => int(Math.floor(x)))), fn('ceil', real(x => int(Math.ceil(x)))), fn('trunc', real(x => int(Math.trunc(x)))), fn('fabs', real(Math.abs)), fn('pow', real((x, y) => x ** y)), fn('exp', real(Math.exp)), fn('sin', real(Math.sin)), fn('cos', real(Math.cos)), fn('tan', real(Math.tan)), fn('log2', positive(Math.log2, true)), fn('log10', positive(Math.log10, true)), fn('radians', real(x => (x * Math.PI) / 180)), fn('degrees', real(x => (x * 180) / Math.PI)), fn('hypot', real(Math.hypot)), fn('log', a => positive(x => (a.length > 1 ? Math.log(x) / Math.log(Number(a[1])) : Math.log(x)), true)([a[0]])),
    fn('gcd', a => { let [x, y] = a.map(v => (number(v) < 0n ? -number(v) : number(v))); while (y) [x, y] = [y, x % y]; return x; }), fn('factorial', a => { if (a[0] < 0n) fail('ValueError', 'factorial() not defined for negative values'); if (a[0] > 2000n) rt.tooLong(); let r = 1n; for (let i = 2n; i <= a[0]; i++) r *= i; return r; }), fn('isqrt', a => { let x = int(Math.floor(Math.sqrt(Number(a[0])))); while (x * x > a[0]) x--; while ((x + 1n) * (x + 1n) <= a[0]) x++; return x; })],
  copy: [fn('copy', a => copyOf(a[0], false)), fn('deepcopy', a => copyOf(a[0], true))],
  random: [fn('random', random), fn('randint', between), fn('randrange', a => { const r = toRange(a); return getItem(r, int(Math.floor(random() * Number(r.length)))); }), fn('choice', a => { if (!truth(a[0])) fail('IndexError', 'Cannot choose from an empty sequence'); return getItem(a[0], int(Math.floor(random() * Number(length(a[0]))))); }), fn('shuffle', a => { const l = a[0].items; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } touch(a[0]); return none; }), fn('seed', () => none), fn('uniform', a => Number(a[0]) + random() * (Number(a[1]) - Number(a[0])))],
};
export const importModule = name => { if (!Object.hasOwn(MODULES, name)) return null; return new Module(name, new Map(MODULES[name])); };
