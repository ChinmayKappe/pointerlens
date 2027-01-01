// Runs C programs. Every expression and statement becomes a JavaScript
// function once; running the program calls them. Before each new line, a
// picture of memory is saved, just as the GDB tracer does with "step".
import { T, pointerTo, isInt, isNumber, isScalar, isRecord, sameType, typeName } from './types.js';
import { CError } from './lexer.js';
import { parse } from './parser.js';
import { Memory, decode, TEXT, STACK_TOP } from './memory.js';
import { snapshot } from './snapshot.js';
import { LIBRARY, CONSTANTS } from './library.js';

const BREAK = 1, CONTINUE = 2, RETURN = 3;
const GAP = 64, MAX_DEPTH = 220, STACK_LIMIT = STACK_TOP - (1 << 20) + 4096;
const num = (v, u = false) => ({ v, u, p: null });
const ZERO = num(0n), ONE = num(1n);

class Crash extends Error { constructor(signal, reason = null) { super(signal); this.signal = signal; this.reason = reason; } }
class Stop extends Error { constructor(status) { super(status); this.status = status; } }
class Exit extends Error { constructor(code) { super('exit'); this.code = code; } }

const wrap = (type, v) => (type.unsigned ? BigInt.asUintN(type.size * 8, v) : BigInt.asIntN(type.size * 8, v));

export function convert(value, from, to) {
  if (to.k === 'void' || isRecord(to)) return value;
  if (to.k === 'float') {
    const v = from.k === 'float' ? value.v : Number(value.v);
    return { v: to.size === 4 ? Math.fround(v) : v, u: value.u, p: null };
  }
  if (from.k === 'float') {
    const v = Number.isFinite(value.v) ? BigInt(Math.trunc(value.v)) : -(1n << 31n);
    return { v: to.k === 'bool' ? BigInt(value.v !== 0) : wrap(to, v), u: value.u, p: null };
  }
  if (to.k === 'bool') return { v: BigInt(value.v !== 0n), u: value.u, p: null };
  return { v: wrap(to, value.v), u: value.u, p: to.k === 'ptr' || to.size === 8 ? value.p : null };
}

export class Runtime {
  constructor(source, { stdin = '', stdinClosed = true, maxSteps = 1000, maxWork = 4000000 } = {}) {
    Object.assign(this, { source, stdin, stdinClosed, maxSteps, maxWork, stdinAt: 0, work: 0, output: '', steps: [], frames: [], globals: [], blocks: [], objects: [], problems: [], warnings: [], functions: new Map(), order: 0, random: 1 });
    if (stdin && !stdinClosed && !stdin.endsWith('\n')) this.stdin += '\n';      // typed text ends with Enter
    this.memory = new Memory();
    this.texts = new Map();
    this.lines = source.split('\n');
    this.compile(parse(source));
  }

  // ---------- objects: variables, heap blocks and texts ----------

  object(kind, label, type, start, size, line) {
    const o = { kind, label, type, start, size, alive: true, visible: false, order: this.order++, madeLine: line, madeStep: this.steps.length - 1, freedLine: null, freedStep: null };
    this.objects.push(o);
    return o;
  }

  objectAt(address) {
    let dead = null;
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      if (address >= o.start && address < o.start + Math.max(o.size, 1)) { if (o.alive) return o; dead ||= o; }
    }
    return dead;
  }

  functionAt(address) { return [...this.functions.values()].find(f => f.address === address); }
  get line() { return this.frames.at(-1)?.line ?? null; }

  problem(kind, name, data = {}) {
    if (this.problems.some(p => p.kind === kind && p.name === name && (p.line === this.line || kind === 'uninitialised' || kind === 'use_after_free'))) return;
    this.problems.push({ kind, name, line: this.line, step: this.steps.length - 1, function: this.frames.at(-1)?.name ?? null, ...data });
  }

  /** Reports the use of a value that was never set. */
  used(value, name) {
    if (!value.u) return;
    const from = typeof value.u === 'string' ? value.u : name;
    this.problem('uninitialised', from);
  }

  // ---------- checked access to memory ----------

  /** Checks that size bytes at a pointer may be used; "via" says how we got it. */
  access(a, size, write, via) {
    const address = Number(a.v), o = a.p, about = () => {
      const at = via?.at, w = at != null ? this.memory.writes.get(at) : null;
      return { write, setLine: w?.line ?? null, setStep: w?.step ?? null };
    };
    const name = via?.name ?? 'pointer';
    if (a.u) { this.problem('wild_pointer', typeof a.u === 'string' ? a.u : name, about()); throw new Crash('SIGSEGV'); }
    if (address >= 0 && address < 4096) { this.problem('null_pointer', name, about()); throw new Crash('SIGSEGV'); }
    if (o && !o.alive) {
      if (o.kind === 'heap') this.problem('use_after_free', name, { ...about(), object: o.label, madeLine: o.madeLine, madeStep: o.madeStep, freedLine: o.freedLine, freedStep: o.freedStep });
      else this.problem('use_after_return', name, { ...about(), object: o.label, owner: o.owner, freedStep: o.freedStep });
    } else if (a.outside) this.problem('out_of_bounds', a.outside.name, { ...about(), ...a.outside });
    else if (o && (address < o.start || address + size > o.start + o.size)) {
      const unit = o.type && o.type.k === 'array' ? o.type.of.size : size;
      this.problem('out_of_bounds', name, { ...about(), object: o.label, index: Math.floor((address - o.start) / unit), length: Math.floor(o.size / unit), madeLine: o.madeLine, madeStep: o.madeStep });
    }
    const region = this.memory.find(address, size);
    if (!region) { if (!o || o.alive) this.problem('bad_address', name, about()); throw new Crash('SIGSEGV'); }
    if (write && region.readOnly) { this.problem('write_to_text', name, about()); throw new Crash('SIGSEGV'); }
    return address;
  }

  load(type, a, via) {
    if (++this.work > this.maxWork) throw new Stop('time_limit');
    const value = this.memory.read(type, this.access(a, type.size, false, via));
    if (value.u && via) value.u = via.self || true;
    return value;
  }

  store(type, a, value, via) {
    if (++this.work > this.maxWork) throw new Stop('time_limit');
    const address = this.access(a, type.size, true, via);
    this.memory.write(type, address, value);
    this.memory.writes.set(address, { step: this.steps.length - 1, line: this.line });
  }

  // ---------- help for library functions ----------

  bytesAt(a, max, name) {
    const out = [];
    for (let i = 0; i < max; i++) {
      const c = this.load(T.uchar, { ...a, v: a.v + BigInt(i) }, { name, self: name });
      if (c.u) this.used(c, name);
      if (c.v === 0n) return out;
      out.push(Number(c.v));
    }
    return out;
  }
  textAt(a, name) { return new TextDecoder().decode(Uint8Array.from(this.bytesAt(a, 100000, name))); }
  peekText(address) {
    const out = [], r = this.memory.find(address, 1);
    for (let i = address - r.lo; r.bytes[i] && out.length < 200; i++) out.push(r.bytes[i]);
    return new TextDecoder().decode(Uint8Array.from(out));
  }
  writeBytes(a, bytes, name) { bytes.forEach((b, i) => this.store(T.uchar, { ...a, v: a.v + BigInt(i) }, num(BigInt(b)), { name })); }
  print(text) {
    if (this.output.length < 20000) this.output += text;
    else if (!this.output.endsWith('[output cut]')) this.output += '\n[output cut]';
  }
  readChar() {
    if (this.stdinAt < this.stdin.length) return this.stdin[this.stdinAt++];
    if (!this.stdinClosed) throw new Stop('needs_input');
    return null;
  }
  exit(code) { throw new Exit(code); }
  crash(signal, reason) { throw new Crash(signal, reason); }
  call(value, args) {
    const f = this.functionAt(Number(value.v));
    if (!f?.run) { this.problem('bad_call', 'function pointer'); throw new Crash('SIGSEGV'); }
    return f.run(args);
  }

  malloc(size, zero = false) {
    if (size > 50000000n || size < 0n || this.blocks.length >= 1000) return num(0n);
    const n = Number(size), start = this.memory.reserve('heap', n + GAP);
    if (start === null) return num(0n);
    this.memory.clear(start, n);
    if (zero) { const r = this.memory.heap; r.bytes.fill(0, start - r.lo, start - r.lo + n); r.init.fill(1, start - r.lo, start - r.lo + n); }
    const o = this.object('heap', `heap#${this.blocks.length + 1}`, null, start, n, this.line);
    this.blocks.push(o);
    return { v: BigInt(start), u: false, p: o };
  }

  free(a, name, at) {
    if (a.v === 0n && !a.u) return;
    const o = a.p?.kind === 'heap' ? a.p : this.blocks.find(b => b.start === Number(a.v));
    if (a.u) { this.problem('wild_pointer', typeof a.u === 'string' ? a.u : name, { write: true }); throw new Crash('SIGABRT', 'invalid_free'); }
    if (!o || o.start !== Number(a.v)) { this.problem('invalid_free', name, { object: a.p?.label ?? null }); throw new Crash('SIGABRT', 'invalid_free'); }
    if (!o.alive) {
      this.problem('double_free', name, { object: o.label, madeLine: o.madeLine, madeStep: o.madeStep, freedLine: o.freedLine, freedStep: o.freedStep, setLine: this.memory.writes.get(at)?.line ?? null });
      throw new Crash('SIGABRT', 'double_free');
    }
    o.alive = false; o.freedLine = this.line; o.freedStep = this.steps.length - 1;
  }

  // ---------- steps ----------

  step(line) {
    const frame = this.frames.at(-1);
    if (!frame) return;
    frame.line = line;
    if (++this.work > this.maxWork) throw new Stop('time_limit');
    if (frame.recorded === line) return;
    frame.recorded = line;
    if (this.steps.length >= this.maxSteps) throw new Stop('step_limit');
    this.steps.push(snapshot(this, 'line'));
  }

  enter() { this.frames.at(-1).scopes.push([]); }
  leave() { for (const o of this.frames.at(-1).scopes.pop()) if (o.kind !== 'static') { o.alive = false; o.freedStep = this.steps.length; } }

  run() {
    const main = this.functions.get('main');
    let status = 'finished', code = 0;
    try {
      for (const start of this.starters) start();
      const args = main.type.params.length ? [num(1n), this.programName()] : [];
      const result = main.run(args.slice(0, main.type.params.length));
      code = result ? Number(BigInt.asUintN(8, result.v)) : 0;
    } catch (e) {
      const deep = e instanceof RangeError && /call stack/i.test(e.message);
      if (e instanceof Exit) code = e.code;
      else if (e instanceof Crash || deep) {
        if (deep) this.problem('deep_recursion', this.frames.at(-1).name);
        status = 'crashed';
        this.steps.push(snapshot(this, 'crash', { signal: deep ? 'SIGSEGV' : e.signal, reason: deep ? null : e.reason }));
      } else if (e instanceof Stop) {
        status = e.status;
        if (status === 'time_limit' || status === 'needs_input') this.steps.push(snapshot(this, status));
      } else throw e;
    }
    if (status === 'finished') {
      this.frames = [];
      this.steps.push(snapshot(this, 'exit', { exit_code: code }));
      for (const b of this.blocks) if (b.alive) this.problems.push({ kind: 'leak', name: b.label, object: b.label, line: b.madeLine, step: this.steps.length - 1, function: null, madeLine: b.madeLine, madeStep: b.madeStep, size: b.size });
    }
    return { status, steps: this.steps, problems: this.problems, warnings: this.warnings, source: this.lines };
  }

  programName() {
    const text = this.malloc(8n), list = this.malloc(16n);
    for (const b of [text, list]) { b.p.kind = 'static'; }
    this.blocks = [];
    this.writeBytes(text, [112, 114, 111, 103, 0], 'argv');
    this.memory.write(pointerTo(T.char), Number(list.v), text);
    this.memory.write(pointerTo(T.char), Number(list.v) + 8, ZERO);
    return list;
  }

  // ---------- compiling ----------

  compile(items) {
    this.names = [new Map()];
    this.starters = [];
    for (const [name, [type, value]] of Object.entries(CONSTANTS)) this.names[0].set(name, { constant: num(value), type });
    for (const item of items) {
      if (item.k === 'function') {
        const old = this.functions.get(item.name);
        if (old?.run) throw new CError(`the function ${item.name} is defined twice`, item.at);
        this.declareFunction(item.name, item.type, item);
      } else for (const v of item.vars) {
        if (v.prototype) this.declareFunction(v.name, v.type, null);
        else {
          this.names[0].delete(v.name);
          const o = this.global(v, v.name);
          this.globals.push(o);
          this.names[0].set(v.name, { object: o, type: v.type, isConst: v.isConst });
        }
      }
    }
    for (const item of items) if (item.k === 'function') this.compileFunction(item);
    for (const v of items.flatMap(i => i.vars || [])) if (v.init) {
      const e = this.names[0].get(v.name);
      this.starters.push(this.initialise(v.type, () => ({ v: BigInt(e.object.start), u: false, p: e.object }), v.init, { name: v.name }));
    }
    if (!this.functions.get('main')?.run) throw new CError('the program needs a main function', this.lines.length);
  }

  declareFunction(name, type) {
    if (!this.functions.has(name)) this.functions.set(name, { name, type, address: TEXT + 32 * this.functions.size });
    this.functions.get(name).type = type;
  }

  global(v, label) {
    const start = this.memory.reserve('globals', v.type.size, Math.max(v.type.align, 4)), r = this.memory.globals;
    r.bytes.fill(0, start - r.lo, start - r.lo + v.type.size); r.init.fill(1, start - r.lo, start - r.lo + v.type.size);
    return Object.assign(this.object('static', label, v.type, start, v.type.size, v.line), { visible: true });
  }

  find(name) { for (let i = this.names.length - 1; i >= 0; i--) if (this.names[i].has(name)) return this.names[i].get(name); return null; }
  text(n) { return this.source.slice(n.start, n.end).replace(/\s+/g, ' '); }
  warn(line, code, ...args) { if (!this.warnings.some(w => w.line === line && w.code === code)) this.warnings.push({ line, code, args }); }

  compileFunction(item) {
    const f = this.functions.get(item.name), rt = this;
    f.run = () => { throw new Error('not ready'); };
    f.item = item;
    this.current = f;
    const scope = new Map(), params = item.type.params.map(p => { const v = { type: p.type, isConst: p.isConst }; scope.set(p.name, v); return { ...p, v }; });
    this.names.push(scope);
    const body = this.list(item.body);
    this.names.pop();
    if (item.type.ret.k !== 'void' && item.name !== 'main' && !returns(item.body)) this.warn(item.endLine, 'no_return', item.name);
    f.run = args => {
      const caller = rt.frames.at(-1), sp = caller ? caller.sp : STACK_TOP - 256;
      const frame = { name: item.name, line: item.line, recorded: null, scopes: [[]], places: new Map(), sp: sp - 48, result: null };
      rt.frames.push(frame);
      if (rt.frames.length > MAX_DEPTH) { rt.problem('deep_recursion', item.name); throw new Crash('SIGSEGV'); }
      params.forEach((p, i) => {
        const o = rt.local(p.v, p.name, p.type, 'param', p.line);
        rt.memory.write(p.type, o.start, args[i]);
        rt.memory.writes.set(o.start, { step: rt.steps.length - 1, line: caller?.line ?? null });
        o.visible = true;
      });
      const signal = body();
      rt.step(item.endLine);
      if (signal !== RETURN && item.name === 'main') frame.result = ZERO;
      while (frame.scopes.length) rt.leave();
      rt.frames.pop();
      return frame.result ?? num(0n, true);
    };
  }

  local(v, name, type, kind, line) {
    const frame = this.frames.at(-1);
    let start = frame.places.get(v);
    if (start === undefined || type.dynamic) {
      frame.sp = Math.floor((frame.sp - type.size) / Math.max(type.align, 4)) * Math.max(type.align, 4);
      if (frame.sp < STACK_LIMIT) { this.problem('stack_full', name); throw new Crash('SIGSEGV'); }
      start = frame.sp;
      frame.places.set(v, start);
    }
    if (type.size) this.memory.clear(start, type.size);
    const o = Object.assign(this.object(kind, name, type, start, type.size, line), { owner: frame.name });
    frame.scopes.at(-1).push(o);
    (frame.objects ||= new Map()).set(v, o);
    return o;
  }

  // ----- statements -----

  list(items) {
    const parts = items.map(s => this.statement(s));
    return () => { for (const run of parts) { const signal = run(); if (signal) return signal; } return 0; };
  }

  scoped(make) {
    this.names.push(new Map());
    const run = make();
    this.names.pop();
    return () => { this.enter(); const signal = run(); this.leave(); return signal; };
  }

  condition(e) {
    if (e.k === 'assign' && !e.op) this.warn(e.line, 'assign_in_condition', this.text(e));
    const c = this.value(e);
    if (!isScalar(c.type)) throw new CError('a condition must be a number or a pointer', e.line);
    const name = this.text(e);
    return () => { const v = c.ev(); if (v.u) this.used(v, name); return c.type.k === 'float' ? v.v !== 0 : v.v !== 0n; };
  }

  statement(s) {
    const rt = this;
    switch (s.k) {
      case 'empty': return () => 0;
      case 'block': return this.scoped(() => this.list(s.body));
      case 'expr': { const e = this.expression(s.e); return () => { rt.step(s.line); e.ev(); return 0; }; }
      case 'decl': return this.declaration(s);
      case 'if': {
        const test = this.condition(s.test), yes = this.scoped(() => this.statement(s.yes)), no = s.no && this.scoped(() => this.statement(s.no));
        return () => { rt.step(s.line); return test() ? yes() : no ? no() : 0; };
      }
      case 'while': {
        const test = this.condition(s.test), body = this.scoped(() => this.statement(s.body));
        return () => {
          while (true) {
            rt.step(s.line);
            if (!test()) return 0;
            const signal = body();
            if (signal === BREAK) return 0;
            if (signal === RETURN) return signal;
          }
        };
      }
      case 'do': {
        const body = this.scoped(() => this.statement(s.body)), test = this.condition(s.test);
        return () => {
          do {
            const signal = body();
            if (signal === BREAK) return 0;
            if (signal === RETURN) return signal;
            rt.step(s.testLine);
          } while (test());
          return 0;
        };
      }
      case 'for': return this.scoped(() => {
        const init = s.init && this.statement(s.init), test = s.test && this.condition(s.test), next = s.next && this.expression(s.next);
        const body = this.scoped(() => this.statement(s.body));
        return () => {
          rt.step(s.line);
          if (init) init();
          while (!test || test()) {
            const signal = body();
            if (signal === BREAK) return 0;
            if (signal === RETURN) return signal;
            rt.step(s.line);
            if (next) next.ev();
          }
          return 0;
        };
      });
      case 'switch': {
        const test = this.value(s.test);
        if (!isInt(test.type)) throw new CError('switch needs a whole number', s.line);
        const items = s.body.k === 'block' ? s.body.body : [s.body], cases = new Map();
        let fallback = -1;
        items.forEach((x, i) => { if (x.k === 'case') { if (x.value === null) fallback = i; else cases.set(x.value, i); } });
        const run = this.scoped(() => {
          const parts = items.map(x => (x.k === 'case' ? () => 0 : this.statement(x)));
          return () => { for (let i = rt.jump; i < parts.length; i++) { const signal = parts[i](); if (signal) return signal; } return 0; };
        });
        return () => {
          rt.step(s.line);
          const v = test.ev();
          rt.used(v, rt.text(s.test));
          rt.jump = cases.get(v.v) ?? fallback;
          if (rt.jump < 0) return 0;
          const signal = run();
          return signal === BREAK ? 0 : signal;
        };
      }
      case 'case': throw new CError("'case' must be directly inside a switch", s.line);
      case 'break': return () => { rt.step(s.line); return BREAK; };
      case 'continue': return () => { rt.step(s.line); return CONTINUE; };
      case 'return': {
        const type = this.current.type.ret, e = s.e && this.expression(s.e);
        if (e && type.k === 'void' && e.type.k !== 'void') throw new CError(`${this.current.name} returns void, so it cannot return a value`, s.line);
        if (!e && type.k !== 'void') this.warn(s.line, 'empty_return', this.current.name);
        const get = e && type.k !== 'void' && this.assignable(e, type, s.line);
        return () => { rt.step(s.line); if (get) rt.frames.at(-1).result = get(); else if (e) e.ev(); return RETURN; };
      }
      default: throw new CError(`${s.k} is not supported here`, s.line);
    }
  }

  declaration(s) {
    const rt = this, parts = [];
    for (const d of s.vars) {
      if (d.prototype) { this.declareFunction(d.name, d.type); continue; }
      if (d.static) {
        const o = this.global(d, d.name);
        o.hidden = true;
        this.names.at(-1).set(d.name, { object: o, type: d.type, isConst: d.isConst });
        if (d.init) this.starters.push(this.initialise(d.type, () => ({ v: BigInt(o.start), u: false, p: o }), d.init, { name: d.name }));
        parts.push(() => { rt.frames.at(-1).scopes.at(-1).push(o); return o; });
        continue;
      }
      const v = { type: d.type, isConst: d.isConst };
      const length = d.type.dynamic && this.value(d.type.dynamic);
      this.names.at(-1).set(d.name, v);         // in C, a name is known in its own initialiser
      const place = { current: null };
      const init = d.init && this.initialise(d.type, () => ({ v: BigInt(place.current.start), u: false, p: place.current }), d.init, { name: d.name });
      parts.push(() => {
        let type = d.type;
        if (length) {
          const n = length.ev();
          rt.used(n, rt.text(d.type.dynamic));
          if (n.v < 0n || n.v > 100000n) { rt.problem('bad_array_size', d.name, { size: Number(n.v) }); throw new Crash('SIGSEGV'); }
          type = { ...d.type, len: Number(n.v), size: Number(n.v) * d.type.of.size };
        }
        const o = rt.local(v, d.name, type, 'local', d.line), before = place.current;
        place.current = o;
        if (init) init();
        place.current = before;
        return o;
      });
    }
    return () => {
      if (!s.silent && s.vars.some(v => !v.static)) rt.step(s.line);
      const made = parts.map(run => run());
      for (const o of made) o.visible = true;
      return 0;
    };
  }

  initialise(type, place, init, via) {
    const rt = this;
    if (init.k === 'list' || (init.k === 'str' && type.k === 'array')) {
      if (init.k === 'list' && isScalar(type)) {
        if (init.items.length !== 1) throw new CError(`${via.name} holds one value, but got ${init.items.length}`, init.line);
        return this.initialise(type, place, init.items[0].value, via);
      }
      const writes = [];
      const fill = (t, offset, e) => {
        if (t.k === 'array' && e.k === 'str' && t.of.k === 'char') {
          if (e.bytes.length > t.len) throw new CError(`the text is too long for ${via.name}`, e.line);
          e.bytes.forEach((b, i) => writes.push([T.uchar, offset + i, () => num(BigInt(b))]));
          return;
        }
        if (e.k !== 'list') { writes.push([t, offset, this.assignable(this.expression(e), t, e.line)]); return; }
        if (isScalar(t)) { fill(t, offset, e.items[0].value); return; }
        // Braces may be left out for inner arrays: int a[2][2] = {1, 2, 3, 4}
        const items = [...e.items];
        const take = (tt, at) => {
          if (!items.length) return;
          const first = items[0];
          if (isScalar(tt) || first.value.k === 'list' || (first.value.k === 'str' && tt.k === 'array')) { items.shift(); fill(tt, at, first.value); return; }
          if (isRecord(tt)) { const x = this.expression(first.value); if (isRecord(x.type)) { items.shift(); writes.push([tt, at, () => x.ev()]); return; } }
          inside(tt, at);
        };
        const inside = (tt, at) => {
          const count = tt.k === 'array' ? tt.len : tt.k === 'union' ? 1 : tt.fields.length;
          for (let i = 0; i < count && items.length; i++) {
            if (items[0].index !== null && tt.k === 'array') i = items[0].index;
            if (items[0].field !== null && isRecord(tt)) { i = tt.fields.findIndex(f => f.name === items[0].field); if (i < 0) throw new CError(`there is no member ${items[0].field}`, e.line); }
            if (i >= count) break;
            const [part, off] = tt.k === 'array' ? [tt.of, i * tt.of.size] : [tt.fields[i].type, tt.fields[i].offset];
            items[0] = { ...items[0], index: null, field: null };
            take(part, at + off);
          }
        };
        inside(t, offset);
        if (items.length) throw new CError(`too many values for ${via.name}`, e.line);
      };
      fill(type, 0, init);
      return () => {
        const a = place(), address = Number(a.v), r = rt.memory.find(address, type.size);
        r.bytes.fill(0, address - r.lo, address - r.lo + type.size); r.init.fill(1, address - r.lo, address - r.lo + type.size);
        for (const [t, offset, get] of writes) { const v = get(); rt.memory.write(t, address + offset, v); rt.memory.writes.set(address + offset, { step: rt.steps.length - 1, line: rt.line }); }
      };
    }
    if (type.k === 'array') throw new CError(`the array ${via.name} must be initialised with { }`, init.line);
    const get = this.assignable(this.expression(init), type, init.line, via.name);
    return () => { const v = get(); rt.store(type, place(), v, via); };
  }

  // ----- expressions: { type, ev, addr?, via? } -----

  /** An expression whose value is used: arrays become pointers. */
  value(n) { return this.decay(this.expression(n), n); }

  decay(e, n) {
    if (e.type.k === 'array') {
      const type = pointerTo(e.type.of, e.isConst);
      return { type, ev: () => { const a = e.addr(); return a; }, array: e };
    }
    if (e.type.k === 'func') return { type: pointerTo(e.type), ev: e.addr };
    if (e.type.k === 'void' && n) return e;
    return e;
  }

  assignable(e, type, line, name = null) {
    const from = this.decay(e);
    if (from.type.k === 'void') throw new CError('this function returns nothing, so its result cannot be used', line);
    if (isRecord(type) || isRecord(from.type)) {
      if (from.type !== type) throw new CError(`cannot store ${typeName(from.type)} in ${typeName(type)}`, line);
      return from.ev;
    }
    if (type.k === 'array') throw new CError('an array cannot be assigned as a whole; copy its elements', line);
    if (type.k === 'ptr' && isNumber(from.type) && !(e.zero)) {
      if (from.type.k === 'float') throw new CError('a pointer cannot hold a decimal number', line);
      this.warn(line, 'number_to_pointer', name || '');
    }
    if (isInt(type) && from.type.k === 'ptr' && type.k !== 'bool') this.warn(line, 'pointer_to_number', name || '');
    if (type.k === 'float' && from.type.k === 'ptr') throw new CError('a decimal number cannot hold a pointer', line);
    if (type.k === 'ptr' && from.type.k === 'ptr' && type.to.k !== 'void' && from.type.to.k !== 'void' && !sameType(type, from.type) && !(type.to.k === 'char' && from.type.to.k === 'char')) this.warn(line, 'pointer_types', typeName(from.type), typeName(type));
    if (sameType(from.type, type)) return from.ev;
    return () => convert(from.ev(), from.type, type);
  }

  lvalue(n, what) {
    const e = this.expression(n);
    if (!e.addr || e.type.k === 'func') throw new CError(`${what} needs a variable, but '${this.text(n)}' is not one`, n.line);
    return e;
  }

  /** Makes a readable and writable expression from an address. */
  place(type, addr, via, extra = {}) {
    const rt = this;
    return { type, addr, via, ev: isScalar(type) || isRecord(type) ? () => rt.load(type, addr(), via) : addr, ...extra };
  }

  expression(n) {
    const rt = this, text = () => this.text(n);
    switch (n.k) {
      case 'num': {
        if (typeof n.v === 'number') { const type = n.float === 'float' ? T.float : T.double, v = num(type.size === 4 ? Math.fround(n.v) : n.v); return { type, ev: () => v }; }
        const s = n.suffix || '', big = n.v > 0x7fffffffn, u = s.includes('u');
        const type = s.includes('l') || (big && (n.dec || n.v > 0xffffffffn)) ? (u ? T.ulong : T.long) : u || big ? T.uint : T.int, v = num(wrap(type, n.v));
        return { type, ev: () => v, zero: n.v === 0n };
      }
      case 'chr': { const v = num(BigInt(n.v)); return { type: T.int, ev: () => v }; }
      case 'str': {
        const o = this.literal(n.bytes), type = o.type;
        return this.place(type, () => ({ v: BigInt(o.start), u: false, p: o }), { name: 'text' });
      }
      case 'id': return this.name(n);
      case 'comma': { const a = this.expression(n.a), b = this.value(n.b); return { type: b.type, ev: () => { a.ev(); return b.ev(); } }; }
      case 'assign': return this.assignment(n);
      case 'cond': {
        const test = this.condition(n.test), a = this.value(n.yes), b = this.value(n.no);
        if (a.type.k === 'void' || isRecord(a.type)) return { type: a.type, ev: () => (test() ? a.ev() : b.ev()) };
        const type = isNumber(a.type) && isNumber(b.type) ? common(a.type, b.type) : a.type.k === 'ptr' && !(a.type.to.k === 'void' && b.type.k === 'ptr') ? a.type : b.type;
        return { type, ev: () => (test() ? convert(a.ev(), a.type, type) : convert(b.ev(), b.type, type)) };
      }
      case 'binary': return this.binary(n);
      case 'pre': case 'post': {
        const a = this.lvalue(n.a, `${n.op}${n.op}`), type = a.type, name = this.text(n.a);
        if (!isScalar(type)) throw new CError(`${n.op}${n.op} works only on numbers and pointers`, n.line);
        this.guard(a, n);
        const by = n.op === '+' ? 1 : -1;
        return {
          type,
          ev: () => {
            const at = a.addr(), old = rt.load(type, at, a.via);
            rt.used(old, name);
            const v = type.k === 'float' ? old.v + by : old.v + BigInt(by * (type.k === 'ptr' ? type.to.size || 1 : 1));
            const next = type.k === 'float' ? { ...old, v } : { v: rt.fit(type, v, name), u: old.u, p: old.p };
            rt.store(type, at, next, a.via);
            return n.k === 'pre' ? next : old;
          },
        };
      }
      case 'unary': return this.unary(n);
      case 'sizeofType': { const v = num(BigInt(n.of.size)); return { type: T.ulong, ev: () => v }; }
      case 'sizeof': {
        const e = this.expression(n.a);
        if (e.type.dynamic) return { type: T.ulong, ev: () => num(BigInt(e.addr().p.size)) };
        const v = num(BigInt(e.type.size));
        if (e.parameterArray) this.warn(n.line, 'sizeof_parameter', this.text(n.a));
        return { type: T.ulong, ev: () => v };
      }
      case 'cast': {
        const a = this.value(n.a);
        if (n.to.k !== 'void' && (!isScalar(n.to) || !isScalar(a.type))) throw new CError(`cannot turn ${typeName(a.type)} into ${typeName(n.to)}`, n.line);
        return { type: n.to, zero: a.zero, ev: () => convert(a.ev(), a.type, n.to) };
      }
      case 'index': return this.index(n);
      case 'member': return this.member(n);
      case 'call': return this.callExpression(n);
      default: throw new CError(`'${text()}' is not supported here`, n.line);
    }
  }

  literal(bytes) {
    const key = bytes.join();
    if (!this.texts.has(key)) {
      const type = { k: 'array', of: T.char, len: bytes.length + 1, size: bytes.length + 1, align: 1 };
      const start = this.memory.reserve('text', type.size, 1), r = this.memory.text;
      r.bytes.set([...bytes, 0], start - r.lo); r.init.fill(1, start - r.lo, start - r.lo + type.size);
      this.texts.set(key, this.object('text', 'text', type, start, type.size, 0));
    }
    return this.texts.get(key);
  }

  name(n) {
    const found = this.find(n.name), rt = this;
    if (found?.constant) return { type: found.type, ev: () => found.constant, zero: n.name === 'NULL' };
    if (found) {
      const via = { name: n.name, self: n.name };
      const addr = found.object ? () => ({ v: BigInt(found.object.start), u: false, p: found.object })
        : () => { const o = rt.frames.at(-1).objects.get(found); return { v: BigInt(o.start), u: false, p: o }; };
      return this.place(found.type, addr, via, { isConst: found.isConst, variable: found });
    }
    const f = this.functions.get(n.name);
    if (f) return { type: f.type, addr: () => num(BigInt(f.address)), ev: () => num(BigInt(f.address)) };
    if (LIBRARY[n.name]) return { type: { k: 'func', ret: LIBRARY[n.name].ret, params: [], size: 1 }, library: n.name, addr: () => num(0n), ev: () => num(0n) };
    if (n.name === 'stdin' || n.name === 'stdout' || n.name === 'stderr') { const v = num(BigInt({ stdin: 1, stdout: 2, stderr: 3 }[n.name])); return { type: pointerTo(T.void), ev: () => v }; }
    throw new CError(`${n.name} is not declared`, n.line);
  }

  guard(a, n) { if (a.isConst) throw new CError(`'${this.text(n.a)}' is const, so it cannot change`, n.line); }

  /** Wraps a whole number to its type and reports signed overflow. */
  fit(type, v, name) {
    const w = wrap(type, v);
    if (w !== v && !type.unsigned && type.k !== 'char' && type.k !== 'ptr') this.problem('overflow', name, { value: String(v), type: typeName(type) });
    return w;
  }

  assignment(n) {
    const a = this.lvalue(n.a, '='), type = a.type, rt = this;
    if (type.k === 'array') throw new CError(`the array ${this.text(n.a)} cannot be assigned as a whole; copy its elements`, n.line);
    this.guard(a, n);
    if (!n.op) {
      const get = this.assignable(this.expression(n.b), type, n.line, this.text(n.a));
      return { type, ev: () => { const v = get(); rt.store(type, a.addr(), v, a.via); return v; } };
    }
    const b = this.value(n.b), name = this.text(n.a), other = this.text(n.b);
    if (!isScalar(type) || !isScalar(b.type)) throw new CError(`${n.op}= works only on numbers and pointers`, n.line);
    const run = this.operate(n.op, type, b.type, n.line, name, other, this.text(n)), middle = run.type;
    return {
      type,
      ev: () => {
        const right = b.ev(), at = a.addr(), v = convert(run(rt.load(type, at, a.via), right), middle, type);
        rt.store(type, at, v, a.via);
        return v;
      },
    };
  }

  binary(n) {
    const { op } = n, rt = this;
    if (op === '&&' || op === '||') {
      const a = this.condition(n.a), b = this.condition(n.b);
      return { type: T.int, ev: op === '&&' ? () => (a() && b() ? ONE : ZERO) : () => (a() || b() ? ONE : ZERO) };
    }
    const a = this.value(n.a), b = this.value(n.b);
    const run = this.operate(op, a.type, b.type, n.line, this.text(n.a), this.text(n.b), this.text(n));
    return { type: run.type, ev: () => { const x = a.ev(); return run(x, b.ev()); } };
  }

  /** A function that does one arithmetic operation on two values. */
  operate(op, ta, tb, line, nameA, nameB, whole) {
    const rt = this, done = (type, f) => Object.assign(f, { type });
    if (!isScalar(ta) || !isScalar(tb)) throw new CError(`${op} works only on numbers and pointers`, line);
    const used = (x, y) => { if (x.u) rt.used(x, nameA); if (y.u) rt.used(y, nameB); return x.u || y.u; };
    const compare = { '==': (x, y) => x === y, '!=': (x, y) => x !== y, '<': (x, y) => x < y, '>': (x, y) => x > y, '<=': (x, y) => x <= y, '>=': (x, y) => x >= y }[op];
    if (ta.k === 'ptr' || tb.k === 'ptr') {
      if (compare) return done(T.int, (x, y) => ({ v: BigInt(compare(BigInt(x.v), BigInt(y.v))), u: used(x, y), p: null }));
      if (op === '-' && ta.k === 'ptr' && tb.k === 'ptr') return done(T.long, (x, y) => ({ v: (x.v - y.v) / BigInt(ta.to.size || 1), u: used(x, y), p: null }));
      const left = ta.k === 'ptr', type = left ? ta : tb;
      if (!isInt(left ? tb : ta) || !(op === '+' || (op === '-' && left))) throw new CError(`${op} is not possible with these pointers`, line);
      const size = BigInt(type.to.size || 1), sign = op === '-' ? -1n : 1n;
      return done(type, (x, y) => { const p = left ? x : y, i = left ? y : x; return { v: BigInt.asUintN(64, p.v + sign * i.v * size), u: used(x, y), p: p.p }; });
    }
    const type = op === '<<' || op === '>>' ? common(ta, T.int) : common(ta, tb);
    if (type.k === 'float') {
      if (compare) return done(T.int, (x, y) => ({ v: BigInt(compare(Number(x.v), Number(y.v))), u: used(x, y), p: null }));
      const f = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => x / y }[op];
      if (!f) throw new CError(`${op} needs whole numbers`, line);
      const round = type.size === 4 ? Math.fround : x => x;
      return done(type, (x, y) => ({ v: round(f(Number(x.v), Number(y.v))), u: used(x, y), p: null }));
    }
    const fix = v => wrap(type, v);
    if (compare) return done(T.int, (x, y) => ({ v: BigInt(compare(fix(x.v), fix(y.v))), u: used(x, y), p: null }));
    const f = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '&': (x, y) => x & y, '|': (x, y) => x | y, '^': (x, y) => x ^ y, '/': (x, y) => x / y, '%': (x, y) => x % y, '<<': (x, y) => x << (y & 63n), '>>': (x, y) => x >> (y & 63n) }[op];
    const divides = op === '/' || op === '%';
    return done(type, (x, y) => {
      const u = used(x, y), l = fix(x.v), r = op === '<<' || op === '>>' ? y.v : fix(y.v);
      if (divides && r === 0n) { rt.problem('divide_by_zero', nameB); throw new Crash('SIGFPE'); }
      return { v: u ? fix(f(l, r)) : rt.fit(type, f(l, r), whole), u, p: null };
    });
  }

  unary(n) {
    const { op } = n, rt = this;
    if (op === '&') {
      if (n.a.k === 'unary' && n.a.op === '*') return this.value(n.a.a);
      const a = this.expression(n.a);
      if (!a.addr) throw new CError(`& needs a variable, but '${this.text(n.a)}' is not one`, n.line);
      return { type: pointerTo(a.type, a.isConst), ev: () => { const { outside, ...rest } = a.addr(); return rest; }, addressOf: true };
    }
    if (op === '*') {
      const a = this.value(n.a);
      if (a.type.k !== 'ptr') throw new CError(`* needs a pointer, but '${this.text(n.a)}' is ${typeName(a.type)}`, n.line);
      if (a.type.to.k === 'func') return { type: a.type.to, addr: a.ev, ev: a.ev };
      if (a.type.to.k === 'void') throw new CError('a void * has no type to read; cast it first', n.line);
      return this.place(a.type.to, a.ev, this.through(n.a, a, this.text(n)), { isConst: a.type.constTo });
    }
    if (op === '!') { const c = this.condition(n.a); return { type: T.int, ev: () => (c() ? ZERO : ONE) }; }
    const a = this.value(n.a), name = this.text(n.a);
    if (!isNumber(a.type) || (op === '~' && !isInt(a.type))) throw new CError(`${op} works only on numbers`, n.line);
    const type = a.type.k === 'float' ? a.type : common(a.type, T.int);
    return { type, ev: () => { const x = convert(a.ev(), a.type, type); rt.used(x, name); return { v: type.k === 'float' ? (op === '-' ? -x.v : x.v) : rt.fit(type, op === '-' ? -x.v : op === '~' ? ~x.v : x.v, rt.text(n)), u: x.u, p: null }; } };
  }

  /** Remembers which pointer led to an address, for messages. */
  through(node, e, self) {
    const base = e.array ? e.array.via?.name : null, rt = this;
    const via = { name: base || this.text(node), self };
    const at = node.k === 'id' && !e.array ? this.find(node.name) : null;       // an array is not a pointer that can move
    if (at && !at.constant) Object.defineProperty(via, 'at', { get: () => (at.object || rt.frames.at(-1).objects.get(at)).start });
    return via;
  }

  index(n) {
    const rt = this, base = this.expression(n.a), i = this.value(n.i);
    const a = this.decay(base);
    if (a.type.k !== 'ptr') throw new CError(`'${this.text(n.a)}' is not an array or a pointer`, n.line);
    if (!isInt(i.type)) throw new CError('an array index must be a whole number', n.line);
    const type = a.type.to, size = BigInt(type.size), len = base.type.k === 'array' ? base.type.len : null, name = this.text(n.a), indexName = this.text(n.i);
    if (type.k === 'void' || !type.size) throw new CError('this pointer has no element type to read', n.line);
    return this.place(type, () => {
      const p = a.ev(), k = i.ev();
      rt.used(k, indexName);
      const out = { v: BigInt.asUintN(64, p.v + k.v * size), u: p.u, p: p.p };
      if (p.outside) out.outside = p.outside;
      else if (len !== null && (k.v < 0n || k.v >= BigInt(len))) out.outside = { name, index: Number(k.v), length: len, indexName, object: name };
      return out;
    }, this.through(n.a, a, this.text(n)), { isConst: a.type.constTo });
  }

  member(n) {
    const rt = this, a = n.arrow ? this.value(n.a) : this.expression(n.a), type = n.arrow ? a.type.to : a.type, name = this.text(n.a);
    if (n.arrow && a.type.k !== 'ptr') throw new CError(`-> needs a pointer; use . because '${name}' is not one`, n.line);
    if (!n.arrow && a.type.k === 'ptr') throw new CError(`'${name}' is a pointer, so use -> in place of .`, n.line);
    if (!isRecord(type)) throw new CError(`'${name}' is not a struct`, n.line);
    const f = type.fields?.find(x => x.name === n.name);
    if (!f) throw new CError(`${typeName(type)} has no member called ${n.name}`, n.line);
    if (!n.arrow && !a.addr) return { type: f.type, ev: () => { const r = a.ev(), o = new Map(r.origins); return decode(f.type, r.bytes, r.init, f.offset, at => o.get(at)); } };
    const base = n.arrow ? a.ev : a.addr, offset = BigInt(f.offset);
    const via = n.arrow ? this.through(n.a, a, this.text(n)) : { ...a.via, name: a.via?.name, self: this.text(n) };
    return this.place(f.type, () => {
      const p = base();
      if (n.arrow) rt.access(p, type.size, false, via);
      return { ...p, v: p.v + offset };
    }, via, { isConst: f.isConst || (n.arrow ? a.type.constTo : a.isConst) });
  }

  callExpression(n) {
    const rt = this;
    if (n.f.k === 'id' && !this.find(n.f.name) && !this.functions.has(n.f.name)) {
      const lib = LIBRARY[n.f.name];
      if (!lib) throw new CError(`the function ${n.f.name} is not declared`, n.line);
      const args = n.args.map(a => ({ ...this.value(a), node: a, name: this.text(a) }));
      for (const a of args) if (a.node.k === 'id' && !a.node.fake) { const v = this.find(a.node.name); if (v && !v.constant) a.at = () => (v.object || rt.frames.at(-1).objects.get(v)).start; }
      const least = lib.args?.length ?? 0;
      if (args.length < least || (!lib.variadic && args.length > least)) throw new CError(`${n.f.name} needs ${least} value${least === 1 ? '' : 's'}, but got ${args.length}`, n.line);
      const gets = args.map((a, i) => (lib.args?.[i] ? this.assignable(a, lib.args[i], n.line, a.name) : a.type.k === 'float' || a.type.k === 'ptr' || isRecord(a.type) ? a.ev : () => convert(a.ev(), a.type, common(a.type, T.int))));
      lib.check?.(rt, args, n);
      return { type: lib.ret, ev: () => lib.run(rt, gets.map(g => g()), args) };
    }
    const f = this.value(n.f), type = f.type.k === 'ptr' ? f.type.to : f.type;
    if (type.k !== 'func') throw new CError(`'${this.text(n.f)}' is not a function`, n.line);
    const name = this.text(n.f);
    if (n.args.length !== type.params.length) throw new CError(`${name} needs ${type.params.length} value${type.params.length === 1 ? '' : 's'}, but got ${n.args.length}`, n.line);
    const gets = n.args.map((a, i) => this.assignable(this.expression(a), type.params[i].type, n.line, type.params[i].name));
    const known = n.f.k === 'id' && !this.find(n.f.name) ? this.functions.get(n.f.name) : null;
    return {
      type: type.ret,
      ev: () => {
        const args = gets.map(g => g());
        if (known) { if (!known.run) throw new CError(`the function ${name} is declared but never defined`, n.line); return known.run(args); }
        const p = f.ev();
        if (p.u) { rt.problem('wild_pointer', name); throw new Crash('SIGSEGV'); }
        if (p.v === 0n) { rt.problem('null_pointer', name); throw new Crash('SIGSEGV'); }
        return rt.call(p, args);
      },
    };
  }
}

function common(a, b) {
  if (a.k === 'float' || b.k === 'float') return a.size === 8 && a.k === 'float' ? a : b.k === 'float' && (b.size === 8 || a.k !== 'float') ? b : a;
  const up = t => (t.size < 4 ? T.int : t), x = up(a), y = up(b);
  if (x.size !== y.size) return x.size > y.size ? x : y;
  return x.unsigned ? x : y.unsigned ? y : x;
}

/** Does every path through these statements end with return? (A simple guess.) */
function returns(items) {
  const s = items.at(-1);
  if (!s) return false;
  if (s.k === 'return') return true;
  if (s.k === 'expr' && s.e.k === 'call' && s.e.f.name === 'exit') return true;
  if (s.k === 'block') return returns(s.body);
  if (s.k === 'if') return !!s.no && returns([s.yes]) && returns([s.no]);
  if (s.k === 'while' || s.k === 'for') return !s.test || (s.test.k === 'num' && s.test.v !== 0n);
  return s.k === 'switch' || s.k === 'do';
}


/** Runs a C program and returns its trace. Never throws for bad C code. */
export function trace(source, options) {
  try {
    return new Runtime(source, options).run();
  } catch (e) {
    if (e instanceof CError) return { status: 'compile_error', error: { message: e.message, line: e.line }, steps: [], problems: [], warnings: [], source: source.split('\n') };
    throw e;
  }
}
