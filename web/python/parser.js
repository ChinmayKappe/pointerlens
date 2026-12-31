// Reads Python code and builds a tree of statements and expressions.
import { CError } from '../engine/lexer.js';

const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const OPS = /^(\*\*=|\/\/=|>>=|<<=|\.\.\.|\*\*|\/\/|>>|<<|<=|>=|==|!=|->|:=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|@=|[-+*/%&|^~<>()[\]{},:.;@=])/;
const ESCAPES = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', v: '\v', '\n': '' };

function unescape(s) {
  return s.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|[0-7]{1,3}|[^])/g, (all, e) => {
    if (/^[xuU]./.test(e)) return String.fromCodePoint(parseInt(e.slice(1), 16));
    if (/^[0-7]/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return ESCAPES[e] ?? all;
  });
}

export function tokenize(source, firstLine = 1, inside = false) {
  const tokens = [], indents = [0];
  let i = 0, line = firstLine, depth = inside ? 1 : 0, fresh = !inside;
  const push = (t, v, start, extra) => tokens.push({ t, v, line: extra?.line ?? line, start, end: i, ...extra });
  while (i < source.length) {
    if (fresh) {
      let width = 0, j = i;
      for (; source[j] === ' ' || source[j] === '\t'; j++) width = source[j] === '\t' ? (Math.floor(width / 8) + 1) * 8 : width + 1;
      if (j >= source.length) break;
      if (source[j] === '#' || source[j] === '\n' || source[j] === '\r') { while (j < source.length && source[j] !== '\n') j++; i = j + 1; line++; continue; }
      i = j; fresh = false;
      if (width > indents.at(-1)) {
        indents.push(width); push('in', '', i);
      }
      while (width < indents.at(-1)) { indents.pop(); push('de', '', i); }
      if (width !== indents.at(-1)) throw new CError('the spaces at the start do not match any line above', line);
    }
    const c = source[i], start = i;
    if (c === '\n') { i++; if (!depth) { push('nl', '', start); fresh = true; } line++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '#') { while (i < source.length && source[i] !== '\n') i++; continue; }
    if (c === '\\' && /^\\\r?\n/.test(source.slice(i, i + 3))) { i = source.indexOf('\n', i) + 1; line++; continue; }
    let m = /^([rRbBuUfF]{0,2})('''|"""|'|")/.exec(source.slice(i, i + 5));
    if (m) {
      const [all, prefix, quote] = m, raw = /r/i.test(prefix), at = line;
      if (/b/i.test(prefix)) throw new CError('bytes (b"...") are not supported', line);
      let j = i + all.length;
      while (j < source.length && !source.startsWith(quote, j)) {
        if (source[j] === '\\') { if (source[j + 1] === '\n') line++; j += 2; continue; }
        if (source[j] === '\n') { if (quote.length === 1) throw new CError('this text has no closing quote', at); line++; }
        j++;
      }
      if (j >= source.length) throw new CError('this text has no closing quote', at);
      const body = source.slice(i + all.length, j);
      i = j + quote.length;
      if (/f/i.test(prefix)) push('fstr', pieces(body, raw, at), start, { line: at }); else push('str', raw ? body : unescape(body), start, { line: at });
      continue;
    }
    m = /^(0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*)?\.?\d[\d_]*\.?(?:[eE][-+]?\d+)?|\d+\.(?:[eE][-+]?\d+)?)/.exec(source.slice(i, i + 400));
    if (m && /[\d]/.test(m[0]) && /^[\d.]/.test(c)) {
      const text = /^\d[\d_]*\.?\d*(?:[eE][-+]?\d+)?|^\.\d+(?:[eE][-+]?\d+)?/.exec(m[0]), whole = /^0[xXbBoO]/.test(m[0]) ? m[0] : text[0];
      i += whole.length;
      if (/[A-Za-z_]/.test(source[i] || '')) throw new CError(`a name cannot start with a number: ${whole}${/^\w+/.exec(source.slice(i))[0]}`, line);
      const clean = whole.replace(/_/g, '');
      if (/^0\d/.test(clean) && !/[.eE]/.test(clean) && /[1-9]/.test(clean)) throw new CError('a whole number cannot start with 0', line);
      push('num', /^0[xXbBoO]/.test(clean) || !/[.eE]/.test(clean) ? BigInt(clean.replace(/^0+(?=\d)/, '')) : Number(clean), start);
      continue;
    }
    m = /^[\p{L}_][\p{L}\p{M}\p{N}_]*/u.exec(source.slice(i, i + 200));
    if (m) { i += m[0].length; push(KEYWORDS.has(m[0]) ? 'kw' : 'name', m[0], start); continue; }
    m = OPS.exec(source.slice(i, i + 3));
    if (!m) throw new CError(`'${c}' is not allowed here`, line);
    if ('([{'.includes(m[0])) depth++;
    if (')]}'.includes(m[0])) depth = Math.max(0, depth - 1);
    i += m[0].length; push('op', m[0], start);
  }
  if (!inside) { if (tokens.length && tokens.at(-1).t !== 'nl') push('nl', '', i); while (indents.length > 1) { indents.pop(); push('de', '', i); } }
  push('eof', '', i);
  return tokens;
}

/** The parts of f"...": texts and { code, convert, spec }. */
function pieces(body, raw, line) {
  const out = [], fix = s => (raw ? s : unescape(s));
  let text = '', i = 0;
  while (i < body.length) {
    const c = body[i];
    if ((c === '{' || c === '}') && body[i + 1] === c) { text += c; i += 2; continue; }
    if (c === '}') throw new CError("a single } is not allowed in an f-string", line);
    if (c !== '{') { text += c; i++; continue; }
    if (text) out.push(fix(text)); text = '';
    let j = i + 1, depth = 0, quote = null, colon = -1, bang = -1;
    for (; j < body.length; j++) {
      const d = body[j];
      if (quote) { if (d === quote) quote = null; continue; }
      if ((d === "'" || d === '"') && colon < 0) quote = d;
      else if ('([{'.includes(d)) depth++;
      else if (d === '}' && !depth) break;
      else if (')]}'.includes(d)) depth--;
      else if (d === ':' && !depth && colon < 0) colon = j;
      else if (d === '!' && !depth && colon < 0 && body[j + 1] !== '=') bang = j;
    }
    if (j >= body.length) throw new CError("this f-string has a { without a }", line);
    let code = body.slice(i + 1, bang >= 0 ? bang : colon >= 0 ? colon : j), shown = null;
    if (/[^=!<>]=\s*$/.test(code)) { shown = code; code = code.replace(/=\s*$/, ''); }
    if (!code.trim()) throw new CError('this f-string has an empty { }', line);
    if (shown) out.push(shown);
    out.push({ code: parseExpression(code.trim(), line), convert: bang >= 0 ? body[bang + 1] : shown && colon < 0 ? 'r' : null, spec: colon >= 0 ? pieces(body.slice(colon + 1, j), raw, line) : null });
    i = j + 1;
  }
  if (text) out.push(fix(text));
  return out;
}

export function parseExpression(code, line = 1) {
  const p = new Parser(code, tokenize(code, line, true)), e = p.listOf(() => p.star(), 'eof');
  p.need('eof');
  return e;
}
export const parse = source => new Parser(source, tokenize(source)).file();

const PRECEDENCE = [['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '//', '%', '@']];

class Parser {
  constructor(source, tokens) { this.source = source; this.tokens = tokens; this.i = 0; }
  get now() { return this.tokens[this.i]; }
  is(v) { const t = this.now; return (t.t === 'op' || t.t === 'kw') && t.v === v; }
  accept(v) { if (this.is(v)) return this.tokens[this.i++]; return null; }
  fail(message, line = this.now.line) { throw new CError(message, line); }
  need(v) {
    if (v === 'eof' || v === 'nl') { if (this.now.t === v) return this.tokens[this.i++]; this.unexpected(); }
    const t = this.accept(v);
    if (!t) { const before = this.tokens[this.i - 1]; if (this.is('=') && v === ':') this.fail("use == to compare; = stores a value"); this.fail(`expected '${v}'`, before?.t === 'nl' ? this.now.line : before?.line ?? this.now.line); }
    return t;
  }
  unexpected() {
    const t = this.now;
    if (t.t === 'eof' || t.t === 'nl') this.fail('this line is not finished');
    if (t.t === 'in') this.fail('this line has extra spaces at the start');
    if (t.v === '=') this.fail('= cannot be used here; use == to compare');
    this.fail(`'${this.source.slice(t.start, t.end) || t.v}' is not expected here`);
  }
  name() { if (this.now.t === 'name') return this.tokens[this.i++].v; if (this.now.t === 'kw') this.fail(`'${this.now.v}' is a Python word, so it cannot be a name`); return this.fail('a name is needed here'); }
  node(k, from, data) { return { k, line: from.line, start: from.start, end: this.tokens[this.i - 1].end, ...data }; }

  file() { const body = []; while (this.now.t !== 'eof') body.push(...this.statement()); return body; }

  block(what) {
    this.need(':');
    if (this.now.t !== 'nl') { const body = this.simple(); if (/^(if|elif|while|for|except|try)$/.test(what) && body[0]) body[0].joined = true; return body; }
    this.i++;
    if (this.now.t !== 'in') this.fail(`the lines inside ${what} need spaces at the start`, this.now.t === 'eof' ? this.tokens[this.i - 1].line : this.now.line);
    this.i++;
    const body = [];
    while (this.now.t !== 'de' && this.now.t !== 'eof') body.push(...this.statement());
    if (this.now.t === 'de') this.i++;
    return body;
  }

  statement() {
    const t = this.now;
    if (t.t === 'in') this.fail('this line has extra spaces at the start');
    if (t.t === 'kw') switch (t.v) {
      case 'if': return [this.ifStatement()];
      case 'while': { this.i++; const test = this.expression(), body = this.block('while'), other = this.accept('else') ? this.block('else') : null; return [this.node('while', t, { test, body, other })]; }
      case 'for': {
        this.i++;
        const target = this.targets(); this.need('in');
        const of = this.listOf(() => this.star()), body = this.block('for'), other = this.accept('else') ? this.block('else') : null;
        return [this.node('for', t, { target, of, body, other })];
      }
      case 'def': {
        this.i++; const name = this.name(); this.need('(');
        const params = this.params(')', true); this.need(')');
        if (this.accept('->')) this.expression();
        return [this.node('def', t, { name, params, body: this.block(`def ${name}`) })];
      }
      case 'class': {
        this.i++; const name = this.name(), bases = [];
        if (this.accept('(')) { while (!this.is(')')) { bases.push(this.expression()); if (!this.accept(',')) break; } this.need(')'); }
        return [this.node('class', t, { name, bases, body: this.block(`class ${name}`) })];
      }
      case 'try': {
        this.i++; const body = this.block('try'), handlers = [];
        while (this.is('except')) {
          const at = this.tokens[this.i++], type = this.is(':') ? null : this.expression(), name = type && this.accept('as') ? this.name() : null;
          handlers.push({ line: at.line, type, name, body: this.block('except') });
        }
        const other = handlers.length && this.accept('else') ? this.block('else') : null, last = this.accept('finally') ? this.block('finally') : null;
        if (!handlers.length && !last) this.fail("try needs 'except' or 'finally'", t.line);
        return [this.node('try', t, { body, handlers, other, last })];
      }
      case 'with': this.fail("'with' and files are not supported");
      // falls through
      case 'async': case 'await': this.fail(`'${t.v}' is not supported`);
      // falls through
      case 'elif': case 'else': case 'except': case 'finally': this.fail(`this '${t.v}' does not belong to any block above; check the spaces`);
      // falls through
      default:
    }
    if (t.v === '@' && t.t === 'op') this.fail('decorators (@) are not supported');
    return this.simple();
  }

  ifStatement() {
    const t = this.tokens[this.i++], test = this.expression(), body = this.block(t.v);
    const other = this.is('elif') ? [this.ifStatement()] : this.accept('else') ? this.block('else') : null;
    return this.node('if', t, { test, body, other });
  }

  simple() {
    const out = [];
    do { if (this.now.t === 'nl') break; const s = this.small(); s.joined = out.length > 0; out.push(s); } while (this.accept(';'));
    if (this.now.t === 'eof') return out;
    if (this.now.t !== 'nl') {
      const before = this.tokens[this.i - 1];
      if (before.t === 'name' && before.v === 'print' && this.now.t !== 'op') this.fail('print needs brackets: print(...)');
      this.unexpected();
    }
    this.i++;
    return out;
  }

  small() {
    const t = this.now, take = () => this.tokens[this.i++], ends = () => this.now.t === 'nl' || this.now.t === 'eof' || this.is(';');
    if (t.t === 'kw') switch (t.v) {
      case 'pass': case 'break': case 'continue': take(); return this.node(t.v, t);
      case 'return': take(); return this.node('return', t, { e: ends() ? null : this.listOf(() => this.star()) });
      case 'del': take(); return this.node('del', t, { targets: this.sequence(() => this.primary()) });
      case 'global': case 'nonlocal': take(); return this.node(t.v, t, { names: this.sequence(() => this.name()) });
      case 'assert': { take(); const test = this.expression(); return this.node('assert', t, { test, message: this.accept(',') ? this.expression() : null }); }
      case 'raise': { take(); const e = ends() ? null : this.expression(); if (this.accept('from')) this.expression(); return this.node('raise', t, { e }); }
      case 'import': { take(); const items = this.sequence(() => { const name = this.dotted(); return { name, as: this.accept('as') ? this.name() : name }; }); return this.node('import', t, { items }); }
      case 'from': {
        take(); const name = this.dotted(); this.need('import');
        if (this.is('*')) this.fail('import the names you need, not *');
        const round = this.accept('('), items = this.sequence(() => { const n = this.name(); return { name: n, as: this.accept('as') ? this.name() : n }; });
        if (round) this.need(')');
        return this.node('from', t, { name, items });
      }
      case 'yield': this.fail("generators ('yield') are not supported");
      // falls through
      default:
    }
    const first = this.listOf(() => this.star());
    if (this.now.t === 'op' && /^(\+|-|\*|\/|\/\/|%|\*\*|&|\||\^|<<|>>|@)=$/.test(this.now.v)) {
      const op = take().v.slice(0, -1);
      if (!['name', 'index', 'attr'].includes(first.k)) this.fail(`${op}= needs a name on the left`, t.line);
      return this.node('augment', t, { op, target: first, e: this.listOf(() => this.star()) });
    }
    if (this.is(':')) {                               // x: int = 5
      if (!['name', 'index', 'attr'].includes(first.k)) this.unexpected();
      take(); this.expression();
      return this.accept('=') ? this.node('assign', t, { targets: [first], e: this.listOf(() => this.star()) }) : this.node('note', t, { target: first });
    }
    if (!this.is('=')) return this.node('expr', t, { e: first });
    const all = [first];
    while (this.accept('=')) all.push(this.listOf(() => this.star()));
    const e = all.pop();
    for (const x of all) this.target(x);
    return this.node('assign', t, { targets: all, e });
  }

  target(e) {
    if (e.k === 'tuple' || e.k === 'list') { e.items.forEach(x => this.target(x.k === 'star' ? x.e : x)); return e; }
    if (['name', 'index', 'attr'].includes(e.k)) return e;
    const what = { call: 'the result of a call', num: 'a number', str: 'text', const: 'this value' }[e.k] || 'this';
    throw new CError(`cannot store a value in ${what}`, e.line);
  }
  targets() { const t = this.now, items = []; do { if (this.is('in')) break; const at = this.now; items.push(this.accept('*') ? this.node('star', at, { e: this.primary() }) : this.primary()); if (!this.is(',')) return this.target(items.length > 1 ? this.node('tuple', t, { items }) : items[0]); } while (this.accept(',')); return this.target(this.node('tuple', t, { items })); }
  dotted() { let n = this.name(); while (this.accept('.')) n += `.${this.name()}`; return n; }
  sequence(f) { const out = []; do out.push(f()); while (this.accept(',')); return out; }

  /** One expression, or a tuple if there are commas. */
  listOf(f, end = null) {
    const t = this.now, first = f();
    if (!this.is(',')) return first;
    const items = [first];
    while (this.accept(',')) { const n = this.now; if (n.t === 'nl' || n.t === 'eof' || (n.t === 'op' && [')', ']', '}', '=', ':', ';'].includes(n.v)) || n.t === end) break; items.push(f()); }
    return this.node('tuple', t, { items });
  }
  star() { const t = this.now; if (this.accept('*')) { const e = this.binary(0); return this.node('star', t, { e }); } return this.named(); }
  named() {
    const t = this.now, e = this.expression();
    if (e.k === 'name' && this.accept(':=')) return this.node('walrus', t, { name: e.name, e: this.expression() });
    return e;
  }

  params(end, notes) {
    const out = []; let mode = 'normal';
    while (!this.is(end)) {
      if (this.accept('/')) { this.accept(','); continue; }
      let kind = mode;
      if (this.accept('**')) kind = 'dict'; else if (this.accept('*')) { mode = 'keyword'; if (this.accept(',')) continue; kind = 'rest'; }
      const line = this.now.line, name = this.name();
      if (out.some(p => p.name === name)) this.fail(`the name ${name} is used twice`);
      if (notes && this.accept(':')) this.expression();
      const value = this.accept('=') ? this.expression() : null;
      if (!value && kind === 'normal' && out.some(p => p.kind === 'normal' && p.value)) this.fail(`${name} needs a default value too, because the one before it has one`);
      out.push({ name, kind, value, line });
      if (!this.accept(',')) break;
    }
    return out;
  }

  expression() {
    const t = this.now;
    if (this.accept('lambda')) { const params = this.params(':', false); this.need(':'); return this.node('lambda', t, { params, e: this.expression() }); }
    const e = this.or();
    if (!this.accept('if')) return e;
    const test = this.or(); this.need('else');
    return this.node('cond', t, { test, yes: e, no: this.expression() });
  }
  or() { const t = this.now; let a = this.and(); while (this.accept('or')) { const b = this.and(); a = this.node('or', t, { a, b }); } return a; }
  and() { const t = this.now; let a = this.not(); while (this.accept('and')) { const b = this.not(); a = this.node('and', t, { a, b }); } return a; }
  not() { const t = this.now; if (this.accept('not')) { const a = this.not(); return this.node('not', t, { a }); } return this.compare(); }
  compare() {
    const t = this.now, first = this.binary(0), rest = [];
    for (;;) {
      let op = null;
      for (const o of ['<', '>', '==', '>=', '<=', '!=', 'in', 'is']) if (this.accept(o)) { op = o; break; }
      if (op === 'is' && this.accept('not')) op = 'is not';
      if (!op && this.is('not') && this.tokens[this.i + 1].v === 'in') { this.i += 2; op = 'not in'; }
      if (!op) break;
      rest.push({ op, e: this.binary(0) });
    }
    return rest.length ? this.node('compare', t, { first, rest }) : first;
  }
  binary(level) {
    if (level === PRECEDENCE.length) return this.unary();
    const t = this.now; let a = this.binary(level + 1);
    while (this.now.t === 'op' && PRECEDENCE[level].includes(this.now.v)) { const op = this.tokens[this.i++].v, b = this.binary(level + 1); a = this.node('binary', t, { op, a, b }); }
    return a;
  }
  unary() { const t = this.now; if (this.now.t === 'op' && ['-', '+', '~'].includes(t.v)) { this.i++; const a = this.unary(); return this.node('unary', t, { op: t.v, a }); } return this.power(); }
  power() { const t = this.now, a = this.primary(); if (!this.accept('**')) return a; const b = this.unary(); return this.node('binary', t, { op: '**', a, b }); }

  primary() {
    const t = this.now; let e = this.atom();
    for (;;) {
      if (this.accept('.')) { const name = this.name(); e = this.node('attr', t, { a: e, name }); }
      else if (this.accept('(')) { const args = this.args(); this.close(')', t); e = this.node('call', t, { f: e, args }); }
      else if (this.accept('[')) {
        const at = this.now, i = this.listOf(() => this.slice()); this.close(']', at);
        e = this.node('index', t, { a: e, i });
      } else return e;
    }
  }
  close(v, from) { if (!this.accept(v)) { if (this.now.t === 'eof') this.fail(`the ${{ ')': '(', ']': '[', '}': '{' }[v]} here is never closed`, from.line); if (this.is('=')) { if (this.now.line > from.line) this.fail(`the ${{ ')': '(', ']': '[', '}': '{' }[v]} here is never closed`, from.line); this.fail('= cannot be used here; use == to compare'); } this.fail(`expected '${v}' or a comma`); } }
  slice() {
    const t = this.now, ends = () => this.is(':') || this.is(']') || this.is(','), from = ends() ? null : this.star();
    if (!this.accept(':')) return from ?? this.unexpected();
    const to = ends() ? null : this.expression(), step = this.accept(':') && !ends() ? this.expression() : null;
    return this.node('slice', t, { from, to, step });
  }
  args() {
    const out = [];
    while (!this.is(')') && this.now.t !== 'eof') {
      const t = this.now;
      if (this.accept('**')) out.push({ kind: 'dict', e: this.expression() });
      else if (this.accept('*')) out.push({ kind: 'rest', e: this.expression() });
      else if (t.t === 'name' && this.tokens[this.i + 1].v === '=' && this.tokens[this.i + 1].t === 'op') { this.i += 2; out.push({ kind: 'named', name: t.v, e: this.expression() }); }
      else { let e = this.named(); if (this.is('for')) e = this.node('comp', t, { type: 'gen', e, loops: this.loops() }); if (out.some(a => a.kind === 'named')) this.fail('a value without a name must come before the named ones'); out.push({ kind: 'plain', e }); }
      if (!this.accept(',')) break;
    }
    return out;
  }
  loops() {
    const out = [];
    while (this.accept('for')) { const target = this.targets(); this.need('in'); const of = this.or(), tests = []; while (this.accept('if')) tests.push(this.or()); out.push({ target, of, tests }); }
    return out;
  }

  atom() {
    const t = this.tokens[this.i++];
    switch (t.t) {
      case 'num': return this.node('num', t, { v: t.v });
      case 'name': return this.node('name', t, { name: t.v });
      case 'str': case 'fstr': {
        const parts = [t.v].flat(); let plain = t.t === 'str';
        while (this.now.t === 'str' || this.now.t === 'fstr') { if (this.now.t === 'fstr') plain = false; parts.push(...[this.tokens[this.i++].v].flat()); }
        return plain ? this.node('str', t, { v: parts.join('') }) : this.node('fstr', t, { parts });
      }
      case 'kw':
        if (t.v === 'None' || t.v === 'True' || t.v === 'False') return this.node('const', t, { v: { None: null, True: true, False: false }[t.v] });
        if (t.v === 'yield') this.fail("generators ('yield') are not supported", t.line);
        break;
      case 'op': {
        if (t.v === '(') {
          if (this.accept(')')) return this.node('tuple', t, { items: [] });
          let e = this.listOf(() => this.star());
          if (this.is('for')) e = { ...this.node('comp', t, { type: 'gen', e, loops: this.loops() }) };
          this.close(')', t);
          return { ...e, start: t.start, end: this.tokens[this.i - 1].end };
        }
        if (t.v === '[') {
          if (this.accept(']')) return this.node('list', t, { items: [] });
          const first = this.star();
          if (this.is('for')) { const loops = this.loops(); this.close(']', t); return this.node('comp', t, { type: 'list', e: first, loops }); }
          const items = [first];
          while (this.accept(',')) { if (this.is(']')) break; items.push(this.star()); }
          this.close(']', t);
          return this.node('list', t, { items });
        }
        if (t.v === '{') {
          if (this.accept('}')) return this.node('dict', t, { items: [] });
          const one = () => { if (this.accept('**')) return { all: this.binary(0) }; const key = this.star(); return this.accept(':') ? { key, value: this.expression() } : { key }; };
          const first = one(), isDict = !!(first.value || first.all);
          if (this.is('for')) { const loops = this.loops(); this.close('}', t); return this.node('comp', t, { type: isDict ? 'dict' : 'set', e: first.key, value: first.value, loops }); }
          const items = [first];
          while (this.accept(',')) { if (this.is('}')) break; const x = one(); if (!!(x.value || x.all) !== isDict) this.fail("every item here needs 'key: value'"); items.push(x); }
          this.close('}', t);
          return isDict ? this.node('dict', t, { items }) : this.node('set', t, { items: items.map(x => x.key) });
        }
        break;
      }
      default:
    }
    this.i--;
    return this.unexpected();
  }
}
