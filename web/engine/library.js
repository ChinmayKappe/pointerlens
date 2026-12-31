// The parts of the C library that beginners use.
import { T, pointerTo, isInt, typeName } from './types.js';
import { encoder } from './lexer.js';

const charPtr = pointerTo(T.char), voidPtr = pointerTo(T.void);
const num = v => ({ v: BigInt(v), u: false, p: null }), dbl = v => ({ v, u: false, p: null });
const move = (p, by) => ({ ...p, v: p.v + BigInt(by) });

export const CONSTANTS = {
  NULL: [voidPtr, 0n], EOF: [T.int, -1n], RAND_MAX: [T.int, 2147483647n], EXIT_SUCCESS: [T.int, 0n], EXIT_FAILURE: [T.int, 1n], true: [T.int, 1n], false: [T.int, 0n],
  INT_MAX: [T.int, 2147483647n], INT_MIN: [T.int, -2147483648n], UINT_MAX: [T.uint, 4294967295n], LONG_MAX: [T.long, (1n << 63n) - 1n], LONG_MIN: [T.long, -(1n << 63n)], LLONG_MAX: [T.llong, (1n << 63n) - 1n], LLONG_MIN: [T.llong, -(1n << 63n)], CHAR_MAX: [T.int, 127n], CHAR_MIN: [T.int, -128n], CHAR_BIT: [T.int, 8n],
};

const SPEC = /%([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d+)?)?(hh|h|ll|l|z|L)?([diouxXcspfFeEgG%])/g;

function format(rt, args, from, names) {
  const fmt = rt.textAt(args[from], 'format');
  let next = from + 1;
  const take = () => { const i = next++; if (i >= args.length) { rt.problem('printf_missing', 'printf'); return [{ v: 0n, u: true }, { type: T.int, name: 'value' }]; } return [args[i], names[i]]; };
  return fmt.replace(SPEC, (all, flags, width, precision, size, kind) => {
    if (kind === '%') return '%';
    if (width === '*') { width = Number(take()[0].v); if (width < 0) { flags += '-'; width = -width; } }
    if (precision === '*') precision = Number(take()[0].v);
    const dot = /\./.test(all), [value, about] = take(), type = about.type;
    let text = '', sign = '';
    const float = 'fFeEgG'.includes(kind);
    if (float !== (type.k === 'float') || (kind === 's' && type.k !== 'ptr') || ('diuxXoc'.includes(kind) && type.k === 'ptr')) {
      rt.problem('printf_type', about.name, { format: all, type: typeName(type) });
      if (kind === 's') rt.crash('SIGSEGV');
      if (float) return '0.000000';
      if (type.k === 'float') return '0';
    }
    if (value.u && kind !== 's') rt.used(value, about.name);
    if (kind === 's') {
      if (value.v === 0n && !value.u) text = '(null)';
      else text = new TextDecoder().decode(Uint8Array.from(rt.bytesAt(value, dot ? Number(precision || 0) : 100000, about.name)));
    } else if (kind === 'c') text = String.fromCharCode(Number(value.v & 255n));
    else if (kind === 'p') text = value.v === 0n ? '(nil)' : '0x' + BigInt.asUintN(64, value.v).toString(16);
    else if (float) {
      const p = precision === undefined ? (dot ? 0 : 6) : Number(precision), x = Math.abs(value.v);
      if (value.v < 0 || Object.is(value.v, -0)) sign = '-';
      const e = (v, d) => v.toExponential(d).replace(/e([+-])(\d)$/, 'e$10$2');
      if (!Number.isFinite(x)) text = Number.isNaN(x) ? 'nan' : 'inf';
      else if ('fF'.includes(kind)) text = fixed(x, p);
      else if ('eE'.includes(kind)) text = e(x, p);
      else {
        const d = p || 1, exp = x === 0 ? 0 : Number(x.toExponential(d - 1).split('e')[1]);
        text = exp < -4 || exp >= d ? e(x, d - 1) : fixed(x, d - 1 - exp);
        if (!flags.includes('#')) text = text.replace(/(\.\d*?)0+(?=e|$)/, '$1').replace(/\.(?=e|$)/, '');
      }
      if (kind === 'E' || kind === 'G') text = text.toUpperCase();
    } else {
      const bits = size === 'l' || size === 'll' || size === 'z' ? 64 : size === 'h' ? 16 : size === 'hh' ? 8 : 32;
      const v = 'di'.includes(kind) ? BigInt.asIntN(bits, value.v) : BigInt.asUintN(bits, value.v), a = v < 0n ? -v : v;
      if (v < 0n) sign = '-';
      text = kind === 'o' ? a.toString(8) : 'xX'.includes(kind) ? a.toString(16) : a.toString();
      if (kind === 'X') text = text.toUpperCase();
      if (dot) { text = text.padStart(Number(precision || 0), '0'); flags = flags.replace('0', ''); }
      if (flags.includes('#') && 'xX'.includes(kind) && v) sign = `0${kind}`;
    }
    if (!sign && 'dfFeEgGi'.includes(kind)) sign = flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';
    const w = Number(width || 0);
    if (flags.includes('-')) return (sign + text).padEnd(w);
    if (flags.includes('0') && !'csp'.includes(kind)) return sign + text.padStart(w - sign.length, '0');
    return (sign + text).padStart(w);
  });
}

/** Like toFixed, but rounds the exact binary value, as C does. */
function fixed(x, digits) {
  if (digits > 100) digits = 100;
  if (x < 1e21) return x.toFixed(digits);
  return BigInt(x).toString() + (digits ? '.' + '0'.repeat(digits) : '');
}

function scan(rt, args, names, from, read) {
  const fmt = rt.textAt(args[from], 'format');
  let i = 0, next = from + 1, count = 0, held = null, any = false;
  const get = () => { if (held !== null) { const c = held; held = null; return c; } return read(); };
  const back = c => { held = c; };
  const skip = () => { let c; do c = get(); while (c !== null && /\s/.test(c)); if (c !== null) any = true; back(c); return c !== null; };
  const finish = () => { if (held !== null) read.back?.(); return num(count || any ? count : -1); };
  while (i < fmt.length) {
    const m = /^%(\*)?(\d+)?(hh|h|ll|l|z)?(d|i|u|x|f|lf|e|g|c|s|\[(\^?)(\]?[^\]]*)\])/.exec(fmt.slice(i));
    if (/\s/.test(fmt[i])) { let c; do c = get(); while (c !== null && /\s/.test(c)); back(c); i++; continue; }
    if (!m) { const c = get(); if (c !== fmt[i]) { back(c); return finish(); } any = true; i++; continue; }
    i += m[0].length;
    const [, star, w, size, full, not, set] = m, kind = full[0], width = Number(w || (kind === 'c' ? 1 : 1e6));
    if (kind !== 'c' && kind !== '[' && !skip()) return finish();
    let word = '';
    const good = kind === 's' ? c => !/\s/.test(c) : kind === 'c' ? () => true : kind === '[' ? c => inSet(set, c) !== (not === '^') : 'feg'.includes(kind) ? c => /[-+.\deE]/.test(c) : kind === 'x' ? c => /[-+\da-fA-FxX]/.test(c) : (c, s) => /\d/.test(c) || (!s && /[-+]/.test(c));
    for (let c; word.length < width; word += c) { c = get(); if (c === null || !good(c, word)) { back(c); break; } any = true; }
    const float = 'feg'.includes(kind), integer = 'diux'.includes(kind);
    if (!word || (integer && !/\d/.test(word)) || (float && Number.isNaN(parseFloat(word)))) return finish();
    if (star) continue;
    const at = args[next], about = names[next]; next++;
    if (!at) { rt.problem('printf_missing', 'scanf'); return finish(); }
    if (about.type.k !== 'ptr') { rt.problem('scanf_ampersand', about.name); rt.crash('SIGSEGV'); }
    const via = { name: about.name };
    if (integer) {
      const type = size === 'l' || size === 'll' ? T.long : size === 'h' ? T.short : size === 'hh' ? T.char : T.int;
      const v = kind === 'x' ? BigInt('0x' + word.replace(/^0x/i, '')) : BigInt(word.replace('+', ''));
      expectType(rt, about, type, m[0]); rt.store(type, at, { v: BigInt.asIntN(type.size * 8, v), u: false, p: null }, via);
    } else if (float) { const type = size === 'l' ? T.double : T.float; expectType(rt, about, type, m[0]); rt.store(type, at, dbl(type.size === 4 ? Math.fround(parseFloat(word)) : parseFloat(word)), via); }
    else rt.writeBytes(at, [...encoder.encode(word), ...(kind === 'c' ? [] : [0])], about.name);
    count++;
  }
  return finish();
}
const inSet = (set, c) => { for (let i = 0; i < set.length; i++) { if (set[i + 1] === '-' && i + 2 < set.length) { if (c >= set[i] && c <= set[i + 2]) return true; i += 2; } else if (set[i] === c) return true; } return false; };
const expectType = (rt, about, type, format) => { const to = about.type.to; if (to.k !== 'void' && (to.size !== type.size || (to.k === 'float') !== (type.k === 'float'))) rt.problem('scanf_type', about.name, { format, type: typeName(to) }); };

const stdinReader = rt => Object.assign(() => rt.readChar(), { back: () => { rt.stdinAt--; } });
const needsAmpersand = (rt, args, n, from) => args.slice(from).forEach(a => { if (isInt(a.type) || a.type.k === 'float') rt.warn(n.line, 'scanf_ampersand', a.name); });

const line = (rt, max) => { let s = ''; while (s.length < max) { const c = rt.readChar(); if (c === null) break; s += c; if (c === '\n') break; } return s; };
const compare = (a, b) => { for (let i = 0; ; i++) { const x = a[i] ?? 0, y = b[i] ?? 0; if (x !== y || i >= a.length) return num(Math.sign(x - y)); } };
const math = (f, n = 1) => ({ ret: T.double, args: Array(n).fill(T.double), run: (rt, a, names) => { a.forEach((x, i) => rt.used(x, names[i].name)); return { v: f(...a.map(x => x.v)), u: a.some(x => x.u), p: null }; } });
const kind = test => ({ ret: T.int, args: [T.int], run: (rt, [c], names) => { rt.used(c, names[0].name); return num(test(String.fromCharCode(Number(c.v & 255n))) ? 1 : 0); } });
const block = (rt, a, n, write, name) => { if (n) rt.access(a, n, write, { name }); return Number(a.v); };

export const LIBRARY = {
  printf: { ret: T.int, args: [charPtr], variadic: true, run: (rt, a, names) => { const s = format(rt, a, 0, names); rt.print(s); return num(encoder.encode(s).length); } },
  fprintf: { ret: T.int, args: [voidPtr, charPtr], variadic: true, run: (rt, a, names) => { const s = format(rt, a, 1, names); rt.print(s); return num(s.length); } },
  sprintf: { ret: T.int, args: [charPtr, charPtr], variadic: true, run: (rt, a, names) => { const b = [...encoder.encode(format(rt, a, 1, names))]; rt.writeBytes(a[0], [...b, 0], names[0].name); return num(b.length); } },
  snprintf: { ret: T.int, args: [charPtr, T.ulong, charPtr], variadic: true, run: (rt, a, names) => { const b = [...encoder.encode(format(rt, a, 2, names))], n = Number(a[1].v); if (n) rt.writeBytes(a[0], [...b.slice(0, n - 1), 0], names[0].name); return num(b.length); } },
  puts: { ret: T.int, args: [charPtr], run: (rt, [s], names) => { rt.print(rt.textAt(s, names[0].name) + '\n'); return num(1); } },
  putchar: { ret: T.int, args: [T.int], run: (rt, [c], names) => { rt.used(c, names[0].name); rt.print(String.fromCharCode(Number(c.v & 255n))); return c; } },
  getchar: { ret: T.int, args: [], run: rt => { const c = rt.readChar(); return num(c === null ? -1 : c.charCodeAt(0)); } },
  scanf: { ret: T.int, args: [charPtr], variadic: true, check: (rt, a, n) => needsAmpersand(rt, a, n, 1), run: (rt, a, names) => scan(rt, a, names, 0, stdinReader(rt)) },
  sscanf: { ret: T.int, args: [charPtr, charPtr], variadic: true, check: (rt, a, n) => needsAmpersand(rt, a, n, 2), run: (rt, a, names) => { const s = rt.textAt(a[0], names[0].name); let i = 0; return scan(rt, a, names, 1, () => s[i++] ?? null); } },
  gets: { ret: charPtr, args: [charPtr], run: (rt, [p], names) => { const s = line(rt, 1e5); if (!s) return num(0); rt.writeBytes(p, [...encoder.encode(s.replace(/\n$/, '')), 0], names[0].name); return p; } },
  fgets: { ret: charPtr, args: [charPtr, T.int, voidPtr], run: (rt, [p, n], names) => { const s = line(rt, Number(n.v) - 1); if (!s) return num(0); rt.writeBytes(p, [...encoder.encode(s), 0], names[0].name); return p; } },
  fflush: { ret: T.int, args: [voidPtr], run: () => num(0) },

  malloc: { ret: voidPtr, args: [T.ulong], run: (rt, [n], names) => { rt.used(n, names[0].name); return rt.malloc(n.v); } },
  calloc: { ret: voidPtr, args: [T.ulong, T.ulong], run: (rt, [n, s]) => rt.malloc(n.v * s.v, true) },
  realloc: { ret: voidPtr, args: [voidPtr, T.ulong], run: (rt, [p, n], names) => {
    if (p.v === 0n && !p.u) return rt.malloc(n.v);
    const old = p.p;
    if (!old || !old.alive) { rt.free(p, names[0].name, names[0].at?.()); return num(0); }
    const q = rt.malloc(n.v);
    if (q.v) { rt.memory.copy(Number(q.v), old.start, Math.min(old.size, Number(n.v))); q.p.type = old.type && q.p.size >= old.type.size ? old.type : null; rt.free(p, names[0].name); }
    return q;
  } },
  free: { ret: T.void, args: [voidPtr], run: (rt, [p], names) => { rt.free(p, names[0].name, names[0].at?.()); return num(0); } },

  strlen: { ret: T.ulong, args: [charPtr], run: (rt, [s], names) => num(rt.bytesAt(s, 1e5, names[0].name).length) },
  strcpy: { ret: charPtr, args: [charPtr, charPtr], run: (rt, [d, s], names) => { rt.writeBytes(d, [...rt.bytesAt(s, 1e5, names[1].name), 0], names[0].name); return d; } },
  strncpy: { ret: charPtr, args: [charPtr, charPtr, T.ulong], run: (rt, [d, s, n], names) => { const b = rt.bytesAt(s, Number(n.v), names[1].name); while (b.length < Number(n.v)) b.push(0); rt.writeBytes(d, b, names[0].name); return d; } },
  strcat: { ret: charPtr, args: [charPtr, charPtr], run: (rt, [d, s], names) => { const n = rt.bytesAt(d, 1e5, names[0].name).length; rt.writeBytes(move(d, n), [...rt.bytesAt(s, 1e5, names[1].name), 0], names[0].name); return d; } },
  strncat: { ret: charPtr, args: [charPtr, charPtr, T.ulong], run: (rt, [d, s, n], names) => { const k = rt.bytesAt(d, 1e5, names[0].name).length; rt.writeBytes(move(d, k), [...rt.bytesAt(s, Number(n.v), names[1].name), 0], names[0].name); return d; } },
  strcmp: { ret: T.int, args: [charPtr, charPtr], run: (rt, [a, b], names) => compare(rt.bytesAt(a, 1e5, names[0].name), rt.bytesAt(b, 1e5, names[1].name)) },
  strncmp: { ret: T.int, args: [charPtr, charPtr, T.ulong], run: (rt, [a, b, n], names) => compare(rt.bytesAt(a, Number(n.v), names[0].name), rt.bytesAt(b, Number(n.v), names[1].name)) },
  strchr: { ret: charPtr, args: [charPtr, T.int], run: (rt, [s, c], names) => { const b = [...rt.bytesAt(s, 1e5, names[0].name), 0], i = b.indexOf(Number(c.v & 255n)); return i < 0 ? num(0) : move(s, i); } },
  strstr: { ret: charPtr, args: [charPtr, charPtr], run: (rt, [s, t], names) => { const i = String.fromCharCode(...rt.bytesAt(s, 1e5, names[0].name)).indexOf(String.fromCharCode(...rt.bytesAt(t, 1e5, names[1].name))); return i < 0 ? num(0) : move(s, i); } },
  strdup: { ret: charPtr, args: [charPtr], run: (rt, [s], names) => { const b = rt.bytesAt(s, 1e5, names[0].name), p = rt.malloc(BigInt(b.length + 1)); rt.writeBytes(p, [...b, 0], names[0].name); return p; } },
  memset: { ret: voidPtr, args: [voidPtr, T.int, T.ulong], run: (rt, [p, c, n], names) => { block(rt, p, Number(n.v), true, names[0].name); const r = rt.memory.find(Number(p.v), Number(n.v)), at = Number(p.v) - r.lo; r.bytes.fill(Number(c.v & 255n), at, at + Number(n.v)); r.init.fill(1, at, at + Number(n.v)); return p; } },
  memcpy: { ret: voidPtr, args: [voidPtr, voidPtr, T.ulong], run: (rt, [d, s, n], names) => { const k = Number(n.v); if (k) rt.memory.copy(block(rt, d, k, true, names[0].name), block(rt, s, k, false, names[1].name), k); return d; } },

  exit: { ret: T.void, args: [T.int], run: (rt, [c]) => rt.exit(Number(c.v & 255n)) },
  abort: { ret: T.void, args: [], run: rt => rt.crash('SIGABRT') },
  assert: { ret: T.void, args: [T.int], run: (rt, [c], names) => { if (c.v === 0n) { rt.problem('assert_failed', names[0].name); rt.crash('SIGABRT'); } return num(0); } },
  abs: { ret: T.int, args: [T.int], run: (rt, [x], names) => { rt.used(x, names[0].name); return { ...x, v: x.v < 0n ? -x.v : x.v }; } },
  labs: { ret: T.long, args: [T.long], run: (rt, [x]) => ({ ...x, v: x.v < 0n ? -x.v : x.v }) },
  atoi: { ret: T.int, args: [charPtr], run: (rt, [s], names) => num(parseInt(rt.textAt(s, names[0].name), 10) || 0) },
  atof: { ret: T.double, args: [charPtr], run: (rt, [s], names) => dbl(parseFloat(rt.textAt(s, names[0].name)) || 0) },
  srand: { ret: T.void, args: [T.uint], run: (rt, [s]) => { rt.random = Number(s.v) || 1; return num(0); } },
  rand: { ret: T.int, args: [], run: rt => { rt.random = Number((BigInt(rt.random) * 48271n) % 2147483647n) || 1; return num(rt.random); } },
  time: { ret: T.long, args: [voidPtr], run: () => num(Math.floor(Date.now() / 1000)) },
  qsort: { ret: T.void, args: [voidPtr, T.ulong, T.ulong, voidPtr], run: (rt, [base, n, size, f], names) => {
    const w = Number(size.v), at = i => move(base, i * w);
    if (n.v) block(rt, base, Number(n.v) * w, true, names[0].name);
    const spare = rt.memory.reserve('globals', w);
    for (let i = 1; i < Number(n.v); i++) for (let j = i; j > 0; j--) {        // insertion sort: easy to follow
      if (rt.call(f, [at(j - 1), at(j)]).v <= 0n) break;
      const a = Number(at(j - 1).v), b = Number(at(j).v);
      rt.memory.copy(spare, a, w); rt.memory.copy(a, b, w); rt.memory.copy(b, spare, w);
    }
    return num(0);
  } },

  sqrt: math(Math.sqrt), pow: math(Math.pow, 2), fabs: math(Math.abs), ceil: math(Math.ceil), floor: math(Math.floor), fmod: math((a, b) => a % b, 2),
  round: math(x => Math.sign(x) * Math.round(Math.abs(x))), sin: math(Math.sin), cos: math(Math.cos), tan: math(Math.tan), log: math(Math.log), log10: math(Math.log10), exp: math(Math.exp),
  isdigit: kind(c => /\d/.test(c)), isalpha: kind(c => /[A-Za-z]/.test(c)), isalnum: kind(c => /[A-Za-z\d]/.test(c)), isspace: kind(c => /\s/.test(c)), isupper: kind(c => /[A-Z]/.test(c)), islower: kind(c => /[a-z]/.test(c)), ispunct: kind(c => /[!-/:-@[-`{-~]/.test(c)),
  toupper: { ret: T.int, args: [T.int], run: (rt, [c]) => (c.v >= 97n && c.v <= 122n ? { ...c, v: c.v - 32n } : c) },
  tolower: { ret: T.int, args: [T.int], run: (rt, [c]) => (c.v >= 65n && c.v <= 90n ? { ...c, v: c.v + 32n } : c) },
};
LIBRARY.memmove = LIBRARY.memcpy;
