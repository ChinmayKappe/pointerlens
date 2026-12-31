// Runs Python programs. Every statement and expression becomes a JavaScript
// function that takes the running frame. Before each new line, a picture of
// all names and objects is saved, in the same format as the C engine.
import { CError } from '../engine/lexer.js';
import { parse } from './parser.js';
import { List, Tuple, Dict, PySet, Instance, Class, Func, Builtin, Method, Type, Range, Module, END, ERRORS, Raised, exception, fail, isError, typeName, touch, trackWith, object, hash, members } from './objects.js';
import * as lib from './library.js';

const { repr, str, truth } = lib, BREAK = 1, CONTINUE = 2, MAX_DEPTH = 330, MAX_SHOWN = 60;
class Stop extends Error { constructor(status) { super(status); this.status = status; } }
const noneMakers = new Set(['append', 'extend', 'insert', 'remove', 'sort', 'reverse', 'clear', 'update', 'add', 'discard']);

export class Runtime {
  constructor(source, { stdin = '', stdinClosed = true, maxSteps = 1000, maxWork = 1500000 } = {}) {
    Object.assign(this, { source, stdinClosed, maxSteps, maxWork, work: 0, output: '', steps: [], frames: [], problems: [], warnings: [], ended: [], numbers: new Map(), nextAddress: 0x7f3a10c04080n, seed: 1 });
    this.input = stdin ? stdin.replace(/\n$/, '').split('\n') : [];
    this.lines = source.split('\n');
    this.main = this.block(parse(source), { kind: 'module', names: new Set(), parent: null });
  }

  // ---------- what the library needs ----------

  tick() { if (++this.work > this.maxWork) throw new Stop('time_limit'); }
  tooLong() { throw new Stop('time_limit'); }
  print(s) { if (this.output.length < 20000) this.output += s; else if (!this.output.endsWith('[output cut]')) this.output += '\n[output cut]'; }
  readLine() { if (this.input.length) return this.input.shift(); if (!this.stdinClosed) throw new Stop('needs_input'); return fail('EOFError', 'EOF when reading a line'); }
  random() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
  address(v) { if (v === null || typeof v !== 'object') return `0x${(0x955e20n + BigInt(parseInt(hash(v).slice(-6), 36) || 0) * 32n).toString(16)}`; if (!v.address) { v.address = `0x${this.nextAddress.toString(16)}`; this.nextAddress += 64n; } return v.address; }

  // ---------- calling ----------

  call(f, args, kw = null, about = null) {
    this.tick();
    if (f instanceof Func) return this.run(f, args, kw);
    if (f instanceof Method) return this.call(f.f, [f.self, ...args], kw, about);
    if (f instanceof Builtin || f instanceof Type) return f.run(args, kw, about);
    if (f instanceof Class) {
      const o = new Instance(f);
      if (isError(o)) o.args = args;
      const init = f.find('__init__');
      if (init) this.call(init, [o, ...args], kw); else if (!isError(o) && (args.length || kw?.size)) fail('TypeError', `${f.name}() takes no arguments`);
      return o;
    }
    if (f instanceof Instance && f.cls.find('__call__')) return this.call(f.cls.find('__call__'), [f, ...args], kw);
    return fail('TypeError', `'${typeName(f)}' object is not callable`, about);
  }

  run(f, args, kw) {
    if (this.frames.length >= MAX_DEPTH) fail('RecursionError', 'maximum recursion depth exceeded');
    const vars = new Map(), { params } = f, normal = params.filter(p => p.kind === 'normal'), rest = params.find(p => p.kind === 'rest'), extra = params.find(p => p.kind === 'dict');
    const left = new Map(kw || []), title = `${f.full}()`;
    if (args.length > normal.length && !rest) {
      const least = normal.filter(p => !p.value).length, n = normal.length;
      fail('TypeError', `${title} takes ${least < n ? `from ${least} to ${n}` : n} positional argument${n === 1 ? '' : 's'} but ${args.length} ${args.length === 1 ? 'was' : 'were'} given`);
    }
    const missing = [];
    for (const p of params) {
      if (p.kind === 'rest') { vars.set(p.name, new Tuple(args.slice(normal.length))); continue; }
      if (p.kind === 'dict') continue;
      const i = p.kind === 'normal' ? normal.indexOf(p) : Infinity;
      if (i < args.length) { if (left.has(p.name)) fail('TypeError', `${title} got multiple values for argument '${p.name}'`); vars.set(p.name, args[i]); }
      else if (left.has(p.name)) { vars.set(p.name, left.get(p.name)); left.delete(p.name); }
      else if (f.defaults.has(p.name)) vars.set(p.name, f.defaults.get(p.name)); else missing.push(p.name);
    }
    if (missing.length) { const q = missing.map(n => `'${n}'`), names = q.length < 3 ? q.join(' and ') : `${q.slice(0, -1).join(', ')}, and ${q.at(-1)}`; fail('TypeError', `${title} missing ${missing.length} required positional argument${missing.length === 1 ? '' : 's'}: ${names}`); }
    if (extra) vars.set(extra.name, lib.dict(left)); else if (left.size) fail('TypeError', `${title} got an unexpected keyword argument '${[...left.keys()][0]}'`);
    const frame = { name: f.name, vars, outer: f.outer, line: f.line, params: new Set(params.map(p => p.name)), recorded: null };
    if (f.quick) { frame.hidden = true; return f.quick(frame); }
    this.frames.push(frame);
    const signal = f.body(frame);
    this.ended.push({ function: f.name, depth: this.frames.length - 1, values: params.map(p => vars.get(p.name)) });
    this.frames.pop();                       // after an error the frames stay, so the crash can be shown; try/except cleans up
    return signal && typeof signal === 'object' ? signal.value : null;
  }

  // ---------- pictures of memory ----------

  step(frame, line) {
    frame.line = line; this.tick();
    if (frame.quiet) return;
    if (this.steps.length >= this.maxSteps) throw new Stop('step_limit');
    this.steps.push(this.snapshot('line'));
  }

  snapshot(event, extra = {}) {
    const top = this.frames.at(-1), heap = [], waiting = [], seen = new Set();
    const holds = v => v instanceof List || v instanceof Tuple || v instanceof Dict || v instanceof PySet || (v instanceof Instance && !(isError(v)));
    const node = (v, label, more) => {
      const out = { label, type: typeName(v), address: null, size: 8, initialised: true, ...more };
      if (!holds(v)) return Object.assign(out, { kind: 'py', value: typeof v === 'string' && v.length > 300 ? `${repr(v.slice(0, 300))}… (${v.length})` : v instanceof Func ? `${v.name}()` : v instanceof Class || v instanceof Type ? `class ${v.name}` : v instanceof Range || v === null || typeof v !== 'object' ? repr(v) : isError(v) ? v.cls.name : typeName(v) });
      if (!v.label) { const n = (this.numbers.get(typeName(v)) || 0) + 1; this.numbers.set(typeName(v), n); v.label = `${typeName(v)}#${n}`; }
      if (!seen.has(v)) { seen.add(v); waiting.push(v); }
      return Object.assign(out, { kind: 'pointer', value: this.address(v), target: { status: 'valid', label: v.label, offset: 0 } });
    };
    const quiet = ([name, v]) => name.startsWith('__') || v instanceof Module || ((v instanceof Func || v instanceof Class || v instanceof Type || v instanceof Builtin) && v.name === name);
    const stack = this.frames.map((f, depth) => ({ function: depth ? f.name : '<module>', line: f.line, variables: [...f.vars].filter(x => !quiet(x)).map(([name, v]) => node(v, name, { name, parameter: f.params?.has(name) || false })) }));
    while (waiting.length) {
      const v = waiting.shift(), label = v.label, part = (x, end, more) => node(x, label + end, { parent: label, ...more });
      const whole = { label, type: typeName(v), address: this.address(v), size: 8, initialised: true };
      const list = v instanceof List || v instanceof Tuple ? v.items : v instanceof PySet ? members(v) : null, pairs = v instanceof Dict ? [...v.map.values()].map(([k, x]) => [repr(k), `[${repr(k)}]`, x]) : v instanceof Instance ? [...v.attrs].map(([n, x]) => [n, `.${n}`, x]) : null;
      if (list) Object.assign(whole, { kind: 'array', length: list.length, elements: list.slice(0, MAX_SHOWN).map((x, i) => part(x, `[${i}]`)), plain: v instanceof PySet });
      else Object.assign(whole, { kind: 'struct', length: pairs.length, fields: pairs.slice(0, MAX_SHOWN).map(([name, end, x]) => part(x, end, { name })) });
      heap.push({ label, address: whole.address, size: list ? list.length : pairs.length, freed: false, python: true, fixed: v instanceof Tuple, allocated_line: v.made?.line ?? null, elements: whole.elements || whole.fields, node: whole });
    }
    // What the parameters held when a call ended: no line runs after the last one to show it.
    const last = v => (!holds(v) ? `=${node(v, '').value}` : v.label && seen.has(v) ? `@${v.label}` : 'new'), ended = this.ended.slice(-20).map(e => ({ ...e, values: e.values.map(v => (v === undefined ? null : last(v))) }));
    this.ended = [];
    const number = b => Number(/\d+$/.exec(b.label)[0]);
    heap.sort((a, b) => (Number(a.address) - Number(b.address)) || number(a) - number(b));
    return { step: this.steps.length, event, line: event === 'exit' ? null : top.line, function: event === 'exit' ? null : top.name, globals: [], stack, heap, ended, output: this.output, ...extra };
  }

  start() {
    lib.connect(this);
    trackWith(() => ({ step: this.steps.length - 1, line: this.frames.at(-1)?.line ?? null }));
    this.frames = [{ name: '<module>', vars: new Map(), outer: null, line: 1, recorded: null }];
    let status = 'finished', code = 0;
    try { this.main(this.frames[0]); } catch (e) {
      const deep = e instanceof RangeError;
      if (e instanceof Stop) { status = e.status; this.maxWork = Infinity;          // the last picture must still be drawn
        if (status !== 'step_limit') this.steps.push(this.snapshot(status)); }
      else if (e instanceof Raised && e.value.cls === ERRORS.get('SystemExit')) code = Number(e.value.args[0] ?? 0) || 0;
      else if (e instanceof Raised || deep) {
        const value = deep ? exception('RecursionError', 'maximum recursion depth exceeded') : e.value, { about } = e, type = value.cls.name;
        status = 'crashed';
        let text; try { text = str(value); } catch { text = ''; }
        this.maxWork = Infinity;
        this.steps.push(this.snapshot('crash', { signal: type, reason: text }));
        const o = about?.object;
        this.problems.push({ kind: 'python', error: type, text, name: about?.name ?? null, line: this.frames.at(-1).line, step: this.steps.length - 2, function: this.frames.at(-1).name, object: o?.label ?? null, index: about?.index, size: about?.size, madeLine: o?.made?.line, madeStep: o?.made?.step, changedLine: o?.changed?.line, changedStep: o?.changed?.step });
      } else throw e;
    }
    if (status === 'finished') { this.frames.length = 1; this.steps.push(this.snapshot('exit', { exit_code: code })); }
    return { language: 'python', status, steps: this.steps, problems: this.problems, warnings: this.warnings, source: this.lines };
  }

  // ---------- compiling: names ----------

  warn(line, code) { if (!this.warnings.some(w => w.line === line && w.code === code)) this.warnings.push({ line, code }); }
  text(n) { return this.source.slice(n.start, n.end); }

  /** All names that a function body stores into. */
  stored(body, out = { names: new Set(), global: new Set(), outer: new Set() }) {
    const target = e => { if (!e) return; if (e.k === 'name') out.names.add(e.name); else if (e.k === 'star') target(e.e); else if (e.items) e.items.forEach(target); };
    const inside = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(inside); return; } if (e.k === 'walrus') out.names.add(e.name); if (e.k === 'lambda') return; for (const x of Object.values(e)) if (x && typeof x === 'object') inside(x); };
    for (const s of body) {
      switch (s.k) {
        case 'assign': s.targets.forEach(target); inside(s.e); break;
        case 'augment': case 'note': target(s.target); break;
        case 'for': target(s.target); this.stored([...s.body, ...(s.other || [])], out); break;
        case 'while': case 'if': inside(s.test); this.stored([...s.body, ...(s.other || [])], out); break;
        case 'def': case 'class': out.names.add(s.name); break;
        case 'import': s.items.forEach(i => out.names.add(i.as)); break;
        case 'from': s.items.forEach(i => out.names.add(i.as)); break;
        case 'global': s.names.forEach(n => out.global.add(n)); break;
        case 'nonlocal': s.names.forEach(n => out.outer.add(n)); break;
        case 'del': s.targets.forEach(target); break;
        case 'try': for (const h of s.handlers) if (h.name) out.names.add(h.name); this.stored([...s.body, ...s.handlers.flatMap(h => h.body), ...(s.other || []), ...(s.last || [])], out); break;
        default: inside(s.e); inside(s.test);
      }
    }
    for (const n of [...out.global, ...out.outer]) out.names.delete(n);
    return out;
  }

  /** Finds where a name lives: { hops, scope } or null for global and built-in names. */
  locate(name, scope) {
    if (scope.global?.has(name)) return null;
    let hops = 0;
    for (let s = scope; s; s = s.parent) {
      if (s.kind === 'module') return null;
      if (s.names.has(name) && !(s !== scope && s.kind === 'class')) return { hops, scope: s };
      if (s.global?.has(name) && s !== scope) return null;
      hops++;
    }
    return null;
  }

  load(n, scope) {
    const { name } = n, at = this.locate(name, scope), rt = this;
    const outside = () => { const v = rt.frames[0].vars.get(name); if (v !== undefined) return v; const b = lib.BUILTINS.get(name); if (b !== undefined) return b; return fail('NameError', `name '${name}' is not defined`, { name }); };
    if (!at) return outside;
    const { hops } = at, own = hops === 0;
    return f => {
      let g = f; for (let i = 0; i < hops; i++) g = g.outer;
      const v = g.vars.get(name);
      if (v !== undefined) return v;
      if (at.scope.kind === 'class') return outside();
      if (own) return fail('UnboundLocalError', `cannot access local variable '${name}' where it is not associated with a value`, { name });
      return fail('NameError', `cannot access free variable '${name}' where it is not associated with a value in enclosing scope`, { name });
    };
  }
  keep(name, scope) {
    const at = scope.kind === 'module' ? null : this.locate(name, scope), rt = this;
    if (!at) return (f, v) => { rt.frames[0].vars.set(name, v); };
    const { hops } = at;
    return (f, v) => { let g = f; for (let i = 0; i < hops; i++) g = g.outer; g.vars.set(name, v); };
  }

  /** A function (frame, value) that stores into a target. */
  target(e, scope) {
    if (e.k === 'name') return this.keep(e.name, scope);
    const about = { name: e.a && this.text(e.a) };
    if (e.k === 'index') { const a = this.expression(e.a, scope), i = this.expression(e.i, scope); return (f, v) => { const o = a(f); lib.setItem(o, i(f), v, about); }; }
    if (e.k === 'attr') { const a = this.expression(e.a, scope); return (f, v) => { const o = a(f); if (!(o instanceof Instance || o instanceof Class)) fail('AttributeError', `'${typeName(o)}' object has no attribute '${e.name}'`, about); o.attrs.set(e.name, v); touch(o); }; }
    const parts = e.items.map(x => this.target(x.k === 'star' ? x.e : x, scope)), star = e.items.findIndex(x => x.k === 'star'), n = parts.length;
    return (f, v) => {
      if (!(v instanceof List || v instanceof Tuple || typeof v === 'string' || v instanceof Range || v instanceof Dict || v instanceof PySet || v instanceof Instance || v?.next)) fail('TypeError', `cannot unpack non-iterable ${typeName(v)} object`);
      let values = lib.all(v);
      if (star < 0 && values.length !== n) fail('ValueError', values.length > n ? `too many values to unpack (expected ${n})` : `not enough values to unpack (expected ${n}, got ${values.length})`);
      if (star >= 0) { if (values.length < n - 1) fail('ValueError', `not enough values to unpack (expected at least ${n - 1}, got ${values.length})`); const end = values.length - (n - 1 - star); values = [...values.slice(0, star), new List(values.slice(star, end)), ...values.slice(end)]; }
      parts.forEach((p, i) => p(f, values[i]));
    };
  }

  // ---------- compiling: statements ----------

  block(body, scope) {
    const parts = body.map(s => this.statement(s, scope)).filter(Boolean);
    return f => { for (const run of parts) { const signal = run(f); if (signal) return signal; } return 0; };
  }

  define(n, scope, body) {
    const own = body ? this.stored(body) : { names: new Set() }, inner = { kind: 'function', names: new Set([...own.names, ...n.params.map(p => p.name)]), global: own.global, parent: scope, cls: scope.kind === 'class' ? scope : scope.cls };
    for (const name of own.outer || []) if (!this.locate(name, scope)) throw new CError(`nonlocal: no outer function has a name '${name}'`, n.line);
    const defaults = n.params.filter(p => p.value).map(p => { if (['list', 'dict', 'set'].includes(p.value.k)) this.warn(p.line, 'py_mutable_default'); return [p.name, this.expression(p.value, scope)]; });
    const run = body ? this.block(body, inner) : null, quick = body ? null : this.expression(n.e, inner), name = n.name || '<lambda>';
    return f => new Func({ name, full: scope.kind === 'class' ? `${scope.name}.${name}` : name, params: n.params, line: n.line, body: run, quick, outer: f, defaults: new Map(defaults.map(([p, e]) => [p, e(f)])), scope: inner });
  }

  statement(s, scope) {
    const rt = this, { line } = s, say = s.joined ? () => rt.tick() : f => rt.step(f, line);   // a; b on one line is one step
    switch (s.k) {
      case 'expr': {
        if (['str', 'num', 'const'].includes(s.e.k)) return null;
        if (s.e.k === 'compare' && s.e.rest[0].op === '==') this.warn(line, 'py_compare_only');
        const e = this.expression(s.e, scope); return f => { say(f); e(f); return 0; };
      }
      case 'pass': return f => { say(f); return 0; };
      case 'break': return f => { say(f); return BREAK; };
      case 'continue': return f => { say(f); return CONTINUE; };
      case 'global': case 'nonlocal': case 'note': return null;
      case 'return': { if (scope.kind !== 'function') throw new CError("'return' is outside a function", line); const e = s.e ? this.expression(s.e, scope) : () => null; return f => { say(f); return { value: e(f) }; }; }
      case 'assign': {
        const e = this.expression(s.e, scope), targets = s.targets.map(x => this.target(x, scope));
        if (s.e.k === 'call' && s.e.f.k === 'attr' && noneMakers.has(s.e.f.name) && ['append', 'extend', 'sort', 'reverse', 'insert'].includes(s.e.f.name)) this.warn(line, 'py_method_none');
        return f => { say(f); const v = e(f); for (const put of targets) put(f, v); return 0; };
      }
      case 'augment': {
        const e = this.expression(s.e, scope), { op, target: x } = s, about = { left: this.text(x), right: this.text(s.e) };
        if (x.k === 'name') { const get = this.load(x, scope), put = this.keep(x.name, scope); return f => { say(f); const old = get(f); put(f, lib.augment(op, old, e(f), about)); return 0; }; }
        const a = this.expression(x.a, scope), name = { name: this.text(x.a) };
        if (x.k === 'index') { const i = this.expression(x.i, scope); return f => { say(f); const o = a(f), k = i(f); lib.setItem(o, k, lib.augment(op, lib.getItem(o, k, name), e(f), about), name); return 0; }; }
        return f => { say(f); const o = a(f), v = lib.augment(op, lib.getAttr(o, x.name, name), e(f), about); o.attrs.set(x.name, v); touch(o); return 0; };
      }
      case 'if': { const test = this.expression(s.test, scope), yes = this.block(s.body, scope), no = s.other && this.block(s.other, scope); return f => { say(f); return truth(test(f)) ? yes(f) : no ? no(f) : 0; }; }
      case 'while': {
        const test = this.expression(s.test, scope), body = this.block(s.body, scope), other = s.other && this.block(s.other, scope);
        return f => {
          for (;;) {
            say(f);
            if (!truth(test(f))) return other ? other(f) : 0;
            const signal = body(f);
            if (signal === BREAK) return 0;
            if (signal && signal !== CONTINUE) return signal;
          }
        };
      }
      case 'for': {
        const of = this.expression(s.of, scope), put = this.target(s.target, scope), body = this.block(s.body, scope), other = s.other && this.block(s.other, scope), about = { name: this.text(s.of) };
        return f => {
          say(f);
          const it = lib.iterator(of(f), about);
          for (let v = it.next(); v !== END; v = it.next()) {
            put(f, v);
            const signal = body(f);
            if (signal === BREAK) return 0;
            if (signal && signal !== CONTINUE) return signal;
            say(f);
          }
          return other ? other(f) : 0;
        };
      }
      case 'def': { const make = this.define(s, scope, s.body), put = this.keep(s.name, scope); return f => { say(f); put(f, make(f)); return 0; }; }
      case 'class': {
        const inner = { kind: 'class', names: this.stored(s.body).names, parent: scope, name: s.name }, bases = s.bases.map(b => this.expression(b, scope)), body = this.block(s.body, inner), put = this.keep(s.name, scope);
        return f => {
          say(f);
          const parents = bases.map(b => b(f)); for (const p of parents) if (!(p instanceof Class)) fail('TypeError', 'this cannot be used as a base class here');
          const g = { name: s.name, vars: new Map(), outer: f, line, quiet: true, hidden: true };
          body(g);
          const made = new Class(s.name, parents.length ? parents : [object], g.vars); inner.made = made;
          put(f, made); return 0;
        };
      }
      case 'del': {
        const each = s.targets.map(x => {
          if (x.k === 'name') { const get = this.load(x, scope), at = scope.kind === 'module' ? null : this.locate(x.name, scope); return f => { get(f); let g = f; if (!at) g = rt.frames[0]; else for (let i = 0; i < at.hops; i++) g = g.outer; if (!g.vars.delete(x.name)) fail('NameError', `name '${x.name}' is not defined`); }; }
          if (x.k !== 'index' && x.k !== 'attr') throw new CError('this cannot be deleted', line);
          const a = this.expression(x.a, scope), about = { name: this.text(x.a) };
          if (x.k === 'index') { const i = this.expression(x.i, scope); return f => lib.deleteItem(a(f), i(f), about); }
          return f => { const o = a(f); if (!o.attrs?.delete(x.name)) fail('AttributeError', `'${typeName(o)}' object has no attribute '${x.name}'`, about); touch(o); };
        });
        return f => { say(f); for (const run of each) run(f); return 0; };
      }
      case 'assert': { const test = this.expression(s.test, scope), message = s.message && this.expression(s.message, scope); return f => { say(f); if (!truth(test(f))) throw new Raised(message ? exception('AssertionError', message(f)) : exception('AssertionError')); return 0; }; }
      case 'raise': {
        const e = s.e && this.expression(s.e, scope);
        return f => {
          say(f);
          if (!e) { if (rt.handling) throw rt.handling; fail('RuntimeError', 'No active exception to reraise'); }
          let v = e(f); if (v instanceof Class) v = rt.call(v, []);
          if (!isError(v)) fail('TypeError', 'exceptions must derive from BaseException');
          throw new Raised(v);
        };
      }
      case 'import': { const parts = s.items.map(({ name, as }) => [name, this.keep(as, scope)]); return f => { say(f); for (const [name, put] of parts) put(f, rt.module(name)); return 0; }; }
      case 'from': { const parts = s.items.map(({ name, as }) => [name, this.keep(as, scope)]); return f => { say(f); const m = rt.module(s.name); for (const [name, put] of parts) { if (!m.attrs.has(name)) fail('ImportError', `cannot import name '${name}' from '${s.name}'`); put(f, m.attrs.get(name)); } return 0; }; }
      case 'try': return this.tryStatement(s, scope);
      default: throw new CError(`${s.k} is not supported here`, line);
    }
  }

  module(name) { return lib.importModule(name) || fail('ModuleNotFoundError', `No module named '${name}'`); }

  tryStatement(s, scope) {
    const rt = this, body = this.block(s.body, scope), other = s.other && this.block(s.other, scope), last = s.last && this.block(s.last, scope);
    const handlers = s.handlers.map(h => ({ line: h.line, type: h.type && this.expression(h.type, scope), put: h.name && this.keep(h.name, scope), name: h.name, body: this.block(h.body, scope) }));
    const guarded = f => {
      const depth = rt.frames.length;
      try { const signal = body(f); if (signal) return signal; } catch (e) {
        let error = e;
        if (e instanceof RangeError) error = new Raised(exception('RecursionError', 'maximum recursion depth exceeded'));
        if (!(error instanceof Raised)) throw e;
        rt.frames.length = depth;
        for (const h of handlers) {
          rt.step(f, h.line);
          if (h.type) { const t = h.type(f), types = t instanceof Tuple ? t.items : [t]; if (!types.every(x => x instanceof Class && x.mro.includes(ERRORS.get('BaseException')))) fail('TypeError', 'catching classes that do not inherit from BaseException is not allowed'); if (!types.some(x => error.value.cls.mro.includes(x))) continue; }
          h.put?.(f, error.value);
          const before = rt.handling; rt.handling = error;
          try { return h.body(f); } finally { rt.handling = before; if (h.name) (scope.kind === 'module' ? rt.frames[0] : f).vars.delete(h.name); }
        }
        throw error;
      }
      return other ? other(f) : 0;
    };
    if (!last) return f => { rt.step(f, s.line); return guarded(f); };
    return f => {
      rt.step(f, s.line);
      const depth = rt.frames.length; let signal;
      try { signal = guarded(f); } catch (e) { if (!(e instanceof Raised)) throw e; const kept = rt.frames.slice(); rt.frames.length = depth; const early = last(f); if (early) return early; if (kept.length > depth) rt.frames = kept; throw e; }
      return last(f) || signal;
    };
  }

  // ---------- compiling: expressions ----------

  expression(n, scope) {
    const rt = this, sub = x => this.expression(x, scope), name = x => ({ name: this.text(x) });
    switch (n.k) {
      case 'num': case 'str': case 'const': return () => n.v;
      case 'name': return this.load(n, scope);
      case 'fstr': {
        const build = parts => { const made = parts.map(p => (typeof p === 'string' ? () => p : (e => { const spec = p.spec && build(p.spec); return f => { let v = e(f); if (p.convert === 'r') v = repr(v); else if (p.convert === 's') v = str(v); return lib.format(v, spec ? spec(f) : ''); }; })(sub(p.code)))); return f => made.map(m => m(f)).join(''); };
        return build(n.parts);
      }
      case 'list': case 'tuple': case 'set': {
        const plain = n.items.length > 2 && n.items.every(x => ['num', 'str', 'const'].includes(x.k)), items = n.items.map(x => (x.k === 'star' ? { all: sub(x.e) } : { one: sub(x) }));
        return f => { const out = []; for (const i of items) if (i.one) out.push(i.one(f)); else out.push(...lib.all(i.all(f))); if (n.k === 'set' && plain) return literalSet(out); return n.k === 'list' ? new List(out) : n.k === 'tuple' ? new Tuple(out) : lib.set(out); };
      }
      case 'star': throw new CError('* cannot be used here', n.line);
      case 'dict': { const items = n.items.map(x => (x.all ? { all: sub(x.all) } : { key: sub(x.key), value: sub(x.value) })); return f => { const pairs = []; for (const i of items) if (i.all) pairs.push(...i.all(f).map.values()); else pairs.push([i.key(f), i.value(f)]); return lib.dict(pairs); }; }
      case 'comp': return this.comprehension(n, scope);
      case 'lambda': return this.define(n, scope, null);
      case 'walrus': { const e = sub(n.e), put = this.keep(n.name, scope); return f => { const v = e(f); put(f, v); return v; }; }
      case 'cond': { const t = sub(n.test), a = sub(n.yes), b = sub(n.no); return f => (truth(t(f)) ? a(f) : b(f)); }
      case 'or': { const a = sub(n.a), b = sub(n.b); return f => { const v = a(f); return truth(v) ? v : b(f); }; }
      case 'and': { const a = sub(n.a), b = sub(n.b); return f => { const v = a(f); return truth(v) ? b(f) : v; }; }
      case 'not': { const a = sub(n.a); return f => !truth(a(f)); }
      case 'unary': { const a = sub(n.a); return f => lib.unary(n.op, a(f)); }
      case 'binary': { const a = sub(n.a), b = sub(n.b), about = { left: this.text(n.a), right: this.text(n.b) }; return f => { rt.tick(); const x = a(f); return lib.binary(n.op, x, b(f), about); }; }
      case 'compare': {
        const first = sub(n.first), rest = n.rest.map(r => ({ op: r.op, e: sub(r.e) }));
        if (n.rest.some(r => r.op.startsWith('is') && ['num', 'str', 'list', 'tuple'].includes(r.e.k))) this.warn(n.line, 'py_is_literal');
        const is = (a, b) => (a === b) || (typeof a === 'number' && typeof b === 'number' && Object.is(a, b));
        const test = (op, a, b) => { switch (op) { case '==': return lib.same(a, b); case '!=': return !lib.same(a, b); case 'in': return lib.contains(b, a); case 'not in': return !lib.contains(b, a); case 'is': return is(a, b); case 'is not': return !is(a, b); default: return lib.order(op, a, b); } };
        return f => { let a = first(f); for (const { op, e } of rest) { const b = e(f); if (!test(op, a, b)) return false; a = b; } return true; };
      }
      case 'index': { const a = sub(n.a), i = sub(n.i), about = name(n.a); return f => { const v = a(f); return lib.getItem(v, i(f), about); }; }
      case 'slice': { const [a, b, c] = [n.from, n.to, n.step].map(x => (x ? sub(x) : () => null)); return f => ({ slice: true, from: a(f), to: b(f), by: c(f) }); }
      case 'attr': { const a = sub(n.a), about = name(n.a); return f => lib.getAttr(a(f), n.name, about); }
      case 'call': {
        if (n.f.k === 'name' && n.f.name === 'super' && !n.args.length) { if (!scope.cls) throw new CError('super() works only inside a class', n.line); return f => { let g = f; while (g.outer && !g.params) g = g.outer; return { superOf: [...g.vars.values()][0], after: scope.cls.made, name: 'super' }; }; }
        const f0 = sub(n.f), args = n.args.map(a => ({ ...a, e: sub(a.e) })), simple = args.every(a => a.kind === 'plain'), about = { name: n.args[0] && n.f.k === 'name' && lib.BUILTINS.has(n.f.name) ? this.text(n.args[0].e) : this.text(n.f) };
        return f => {
          const fn = f0(f);
          if (simple) return rt.call(fn, args.map(a => a.e(f)), null, about);
          const list = [], kw = new Map();
          for (const a of args) { const v = a.e(f); if (a.kind === 'plain') list.push(v); else if (a.kind === 'rest') list.push(...lib.all(v)); else if (a.kind === 'named') kw.set(a.name, v); else for (const [k, x] of v.map.values()) kw.set(k, x); }
          return rt.call(fn, list, kw, about);
        };
      }
      default: throw new CError(`'${this.text(n)}' is not supported here`, n.line);
    }
  }

  comprehension(n, scope) {
    const names = new Set(), collect = e => { if (e.k === 'name') names.add(e.name); else if (e.k === 'star') collect(e.e); else e.items?.forEach(collect); };
    n.loops.forEach(l => collect(l.target));
    const inner = { kind: 'comp', names, parent: scope, cls: scope.cls }, rt = this;
    const loops = n.loops.map((l, i) => ({ of: this.expression(l.of, i ? inner : scope), put: this.target(l.target, inner), tests: l.tests.map(t => this.expression(t, inner)) }));
    const e = this.expression(n.e, inner), value = n.value && this.expression(n.value, inner);
    return f => {
      const g = { vars: new Map(), outer: f, name: 'comp' }, out = [];
      const run = i => { if (i === loops.length) { rt.tick(); out.push(value ? [e(g), value(g)] : e(g)); return; } const l = loops[i]; lib.each(l.of(i ? g : f), v => { l.put(g, v); if (l.tests.every(t => truth(t(g)))) run(i + 1); }); };
      run(0);
      return n.type === 'dict' ? lib.dict(out) : n.type === 'set' ? lib.set(out) : n.type === 'gen' ? lib.iterator(new List(out)) : new List(out);
    };
  }
}

/** Python builds {3, 1, 2} from a ready-made set, which can change the order it is printed in. */
function literalSet(values) {
  const s = lib.set(members(lib.set(values))), n = s.map.size;
  if (n * 5 >= 21) for (s.size = 8; s.size <= n * 2;) s.size *= 2;
  return s;
}

/** Runs a Python program and returns its trace. Never throws for bad code. */
export function trace(source, options) {
  try { return new Runtime(source, options).start(); } catch (e) {
    if (e instanceof CError) return { language: 'python', status: 'compile_error', error: { message: e.message, line: e.line }, steps: [], problems: [], warnings: [], source: source.split('\n') };
    throw e;
  }
}
