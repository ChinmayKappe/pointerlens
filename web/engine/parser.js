// Builds a syntax tree from C tokens. Types are worked out here as well.
import { T, pointerTo, arrayOf, funcOf, layoutRecord, isRecord } from './types.js';
import { CError, tokenize } from './lexer.js';

const BINARY = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const TYPE_WORDS = new Set('void char short int long float double signed unsigned _Bool struct union enum const volatile static extern register auto inline typedef'.split(' '));
const NUMBER_TYPES = {
  size_t: T.ulong, bool: T.bool, int8_t: T.schar, uint8_t: T.uchar, int16_t: T.short, uint16_t: T.ushort,
  int32_t: T.int, uint32_t: T.uint, int64_t: T.long, uint64_t: T.ulong, time_t: T.long, ptrdiff_t: T.long, intptr_t: T.long, uintptr_t: T.ulong,
};

export function parse(src) {
  const tokens = tokenize(src);
  let pos = 0;
  const scopes = [{ names: new Map(Object.entries(NUMBER_TYPES).map(([n, type]) => [n, { typedef: type }])), tags: new Map() }];

  const peek = (n = 0) => tokens[Math.min(pos + n, tokens.length - 1)];
  const show = t => (t.t === 'str' ? 'a text' : t.t === 'eof' ? t.v : `'${t.t === 'chr' ? String.fromCharCode(t.v) : t.v}'`);
  const fail = (m, line = peek().line) => { throw new CError(m, line); };
  const is = (v, n = 0) => (peek(n).t === 'p' || peek(n).t === 'kw') && peek(n).v === v;
  const accept = v => is(v) && tokens[pos++];
  const expect = v => {
    if (is(v)) return tokens[pos++];
    // A missing ; is reported on the line where it is missing.
    const before = tokens[pos - 1] || peek();
    return fail(`expected '${v}' ${v === ';' ? `after '${before.t === 'str' ? '"' : before.v}'` : `but found ${show(peek())}`}`, v === ';' ? before.line : peek().line);
  };
  const lookup = name => { for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].names.has(name)) return scopes[i].names.get(name); return null; };
  const tag = name => { for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].tags.has(name)) return scopes[i].tags.get(name); return null; };
  const isType = (n = 0) => (peek(n).t === 'kw' && TYPE_WORDS.has(peek(n).v)) || (peek(n).t === 'id' && !!lookup(peek(n).v)?.typedef);
  const node = (from, k, extra) => ({ k, line: from.line, start: from.start, end: tokens[pos - 1].end, ...extra });
  const scoped = f => { scopes.push({ names: new Map(), tags: new Map() }); try { return f(); } finally { scopes.pop(); } };

  // ----- types -----

  function specifiers() {
    const words = [], flags = {};
    let type = null;
    const first = peek();
    while (true) {
      const t = peek();
      if (t.t === 'kw' && ['static', 'extern', 'typedef', 'inline', 'register', 'auto', 'const', 'volatile'].includes(t.v)) { flags[t.v] = true; pos++; }
      else if (t.t === 'kw' && (t.v === 'struct' || t.v === 'union')) type = record();
      else if (t.t === 'kw' && t.v === 'enum') type = enumeration();
      else if (t.t === 'kw' && TYPE_WORDS.has(t.v)) { words.push(t.v); pos++; }
      else if (t.t === 'id' && !type && !words.length && lookup(t.v)?.typedef) { type = lookup(t.v).typedef; if (lookup(t.v).isConst) flags.const = true; pos++; }
      else break;
    }
    if (!type) {
      if (!words.length) fail(`expected a type but found ${show(first)}`, first.line);
      const has = w => words.includes(w), unsigned = has('unsigned'), longs = words.filter(w => w === 'long').length;
      type = has('void') ? T.void : has('_Bool') ? T.bool : has('float') ? T.float : has('double') ? T.double
        : has('char') ? (unsigned ? T.uchar : has('signed') ? T.schar : T.char)
          : has('short') ? (unsigned ? T.ushort : T.short)
            : longs > 1 ? (unsigned ? T.ullong : T.llong) : longs ? (unsigned ? T.ulong : T.long) : unsigned ? T.uint : T.int;
    }
    return { type, flags };
  }

  function record() {
    const k = tokens[pos++].v, name = peek().t === 'id' ? tokens[pos++].v : null;
    let type = name && (is('{') ? scopes.at(-1).tags.get(name) : tag(name));
    if (!type) { type = { k, tag: name, size: 0, align: 1, fields: null }; if (name) scopes.at(-1).tags.set(name, type); }
    if (accept('{')) {
      if (type.fields) fail(`${k} ${name} is defined twice`);
      const fields = [];
      while (!accept('}')) {
        const { type: base, flags } = specifiers();
        do {
          const d = declarator(base, flags.const);
          if (is(':')) fail('bit-fields are not supported here');
          if (d.type.k !== 'ptr' && !d.type.size) fail(`the member ${d.name} needs a complete type`, d.line);
          if (fields.some(f => f.name === d.name)) fail(`the member ${d.name} appears twice`, d.line);
          fields.push({ name: d.name, type: d.type, isConst: d.isConst });
        } while (accept(','));
        expect(';');
      }
      layoutRecord(type, fields);
    }
    return type;
  }

  function enumeration() {
    pos++;
    if (peek().t === 'id') pos++;
    if (accept('{')) {
      let next = 0n;
      while (!accept('}')) {
        const name = tokens[pos++];
        if (accept('=')) next = constant(conditional());
        scopes.at(-1).names.set(name.v, { constant: next++ });
        if (!accept(',') && !is('}')) expect('}');
      }
    }
    return T.int;
  }

  /** Reads names such as *p, a[3], (*f)(int). Returns { name, type, isConst, line }. */
  function declarator(base, isConst = false, abstract = false) {
    let type = base;
    while (accept('*')) {
      type = pointerTo(type, !!isConst);
      isConst = false;                          // const before the * is about the value, after it about the pointer
      while (is('const') || is('volatile')) if (tokens[pos++].v === 'const') isConst = true;
    }
    let name = null, line = peek().line, inner = null, start = peek().start;
    if (is('(') && (is('*', 1) || (is('(', 1) && !abstract))) {
      pos++; inner = pos;                       // read the inside again, once the outside is known
      let depth = 1;
      while (depth) { if (peek().t === 'eof') expect(')'); if (is('(')) depth++; if (is(')')) depth--; pos++; }
    } else if (peek().t === 'id') { name = peek().v; start = peek().start; pos++; }
    else if (!abstract) fail(`expected a name but found ${show(peek())}`);
    type = suffix(type);
    if (type.k === 'func') isConst = false;
    if (inner !== null) {
      const after = pos;
      pos = inner;
      const d = declarator(type, isConst, abstract);
      expect(')');
      pos = after;
      return d;
    }
    return { name, type, isConst: !!isConst, line, start };
  }

  function suffix(type) {
    if (accept('[')) {
      let len = null, dynamic = null;
      if (!is(']')) {
        const e = conditional(), value = tryConstant(e);
        if (value === null) dynamic = e; else if (value < 0n) fail('an array cannot have a negative size'); else len = Number(value);
      }
      expect(']');
      const of = suffix(type);
      if (of.k !== 'ptr' && !of.size && !of.dynamic) fail('the array needs a complete element type');
      const t = arrayOf(of, len);
      if (dynamic) t.dynamic = dynamic;
      return t;
    }
    if (accept('(')) {
      const params = [];
      let variadic = false;
      if (is('void') && is(')', 1)) pos++;
      while (!is(')')) {
        if (accept('...')) { variadic = true; break; }
        const { type: base, flags } = specifiers(), d = declarator(base, flags.const, true);
        if (d.type.k === 'array') { d.type = pointerTo(d.type.of, d.isConst); d.isConst = false; }
        if (d.type.k === 'func') d.type = pointerTo(d.type);
        params.push(d);
        if (!accept(',')) break;
      }
      expect(')');
      return funcOf(type, params, variadic);
    }
    return type;
  }

  const typeInBrackets = () => { const { type, flags } = specifiers(), d = declarator(type, flags.const, true); expect(')'); return d.type; };

  // ----- constants -----

  function constant(e) { const v = tryConstant(e); return v === null ? fail('this must be a constant number', e.line) : v; }
  function tryConstant(e) {
    if (e.k === 'num' && typeof e.v === 'bigint') return e.v;
    if (e.k === 'chr') return BigInt(e.v);
    if (e.k === 'id' && lookup(e.name)?.constant !== undefined) return lookup(e.name).constant;
    if (e.k === 'sizeofType') return e.of.dynamic ? null : BigInt(e.of.size);
    if (e.k === 'unary' && ['-', '+', '~', '!'].includes(e.op)) {
      const v = tryConstant(e.a);
      return v === null ? null : e.op === '-' ? -v : e.op === '~' ? ~v : e.op === '!' ? BigInt(!v) : v;
    }
    if (e.k === 'binary') {
      const a = tryConstant(e.a), b = tryConstant(e.b);
      if (a === null || b === null || ('/%'.includes(e.op) && b === 0n)) return null;
      const f = { '+': () => a + b, '-': () => a - b, '*': () => a * b, '/': () => a / b, '%': () => a % b, '<<': () => a << b, '>>': () => a >> b, '|': () => a | b, '&': () => a & b }[e.op];
      return f ? f() : null;
    }
    return null;
  }

  // ----- expressions -----

  function expression() {
    const from = peek();
    let e = assignment();
    while (accept(',')) e = node(from, 'comma', { a: e, b: assignment() });
    return e;
  }

  function assignment() {
    const from = peek(), left = conditional();
    if (peek().t === 'p' && ASSIGN.has(peek().v)) {
      const op = tokens[pos++].v, right = assignment();
      return node(from, 'assign', { op: op.slice(0, -1), a: left, b: right });
    }
    return left;
  }

  function conditional() {
    const from = peek(), test = binary(1);
    if (!accept('?')) return test;
    const yes = expression();
    expect(':');
    const no = conditional();
    return node(from, 'cond', { test, yes, no });
  }

  function binary(level) {
    const from = peek();
    let left = unary();
    while (peek().t === 'p' && BINARY[peek().v] >= level) {
      const op = tokens[pos++].v, right = binary(BINARY[op] + 1);
      left = node(from, 'binary', { op, a: left, b: right });
    }
    return left;
  }

  function unary() {
    const from = peek();
    if (from.t === 'p' && ['++', '--'].includes(from.v)) { pos++; const a = unary(); return node(from, 'pre', { op: from.v[0], a }); }
    if (from.t === 'p' && ['&', '*', '+', '-', '!', '~'].includes(from.v)) { pos++; const a = unary(); return node(from, 'unary', { op: from.v, a }); }
    if (accept('sizeof')) {
      if (is('(') && isType(1)) { pos++; const of = typeInBrackets(); return node(from, 'sizeofType', { of }); }
      const a = unary();
      return node(from, 'sizeof', { a });
    }
    if (is('(') && isType(1)) {
      pos++;
      const to = typeInBrackets();
      if (is('{')) fail('compound literals such as (int[]){1, 2} are not supported here');
      const a = unary();
      return node(from, 'cast', { to, a });
    }
    return postfix();
  }

  function postfix() {
    const from = peek();
    let e = primary();
    while (true) {
      if (accept('[')) { const i = expression(); expect(']'); e = node(from, 'index', { a: e, i }); }
      else if (accept('(')) {
        const args = [];
        while (!is(')')) { args.push(assignment()); if (!accept(',')) break; }
        expect(')');
        e = node(from, 'call', { f: e, args });
      } else if (is('.') || is('->')) {
        const arrow = tokens[pos++].v === '->', name = peek();
        if (name.t !== 'id') fail(`expected a member name but found ${show(name)}`);
        pos++;
        e = node(from, 'member', { a: e, name: name.v, arrow });
      } else if (is('++') || is('--')) { const op = tokens[pos++].v[0]; e = node(from, 'post', { op, a: e }); }
      else return e;
    }
  }

  function primary() {
    const t = tokens[pos++];
    if (t.t === 'num') return node(t, 'num', { v: t.v, float: t.float, suffix: t.suffix, dec: t.dec });
    if (t.t === 'chr') return node(t, 'chr', { v: t.v << 24 >> 24 });
    if (t.t === 'str') { const bytes = [...t.v]; while (peek().t === 'str') bytes.push(...tokens[pos++].v); return node(t, 'str', { bytes }); }
    if (t.t === 'id') {
      const known = lookup(t.v);
      return known?.constant !== undefined ? node(t, 'num', { v: known.constant, suffix: '', dec: true }) : node(t, 'id', { name: t.v });
    }
    if (t.t === 'p' && t.v === '(') { const e = expression(); expect(')'); return { ...e, start: t.start, end: tokens[pos - 1].end }; }
    pos--;
    return fail(`expected a value but found ${show(t)}`, t.line);
  }

  // ----- declarations -----

  function initializer() {
    const from = peek();
    if (!accept('{')) return assignment();
    const items = [];
    while (!is('}')) {
      let field = null, index = null;
      if (accept('.')) { field = tokens[pos++].v; expect('='); }
      else if (accept('[')) { index = Number(constant(conditional())); expect(']'); expect('='); }
      items.push({ field, index, value: initializer() });
      if (!accept(',')) break;
    }
    expect('}');
    return node(from, 'list', { items });
  }

  function declaration(global) {
    const from = peek(), { type: base, flags } = specifiers(), found = [];
    if (accept(';')) return node(from, 'decl', { vars: [], silent: true });
    do {
      const d = declarator(base, flags.const);
      if (flags.typedef) {
        if (isRecord(d.type) && !d.type.tag) d.type.alias = d.name;
        scopes.at(-1).names.set(d.name, { typedef: d.type, isConst: d.isConst });
        continue;
      }
      if (d.type.k === 'func') {
        if (global && is('{')) return functionBody(from, d);
        found.push({ ...d, prototype: true });
        continue;
      }
      if (d.type.k === 'void') fail(`a variable cannot have the type void`, d.line);
      const again = scopes.at(-1).names.get(d.name);
      if (again && !again.typedef && !(global && flags.extern)) fail(`${d.name} is declared twice`, d.line);
      scopes.at(-1).names.set(d.name, { variable: true });
      const init = accept('=') ? initializer() : null;
      if (d.type.k === 'array' && d.type.len === null && !d.type.dynamic) {
        if (!init) fail(`the array ${d.name} needs a size`, d.line);
        const n = init.k === 'str' ? init.bytes.length + 1 : init.k === 'list' ? listLength(init) : fail('an array must be initialised with { }', d.line);
        d.type = arrayOf(d.type.of, n);
      }
      if (!d.type.size && !d.type.dynamic && isRecord(d.type)) fail(`${d.type.k} ${d.type.tag || ''} is not defined yet`, d.line);
      found.push({ ...d, init, static: !!flags.static, extern: !!flags.extern });
    } while (accept(','));
    expect(';');
    return node(from, 'decl', { vars: found, silent: !!flags.typedef || found.every(v => v.prototype) });
  }

  const listLength = list => { let i = 0, max = 0; for (const item of list.items) { if (item.index !== null) i = item.index; max = Math.max(max, ++i); } return max; };

  function functionBody(from, d) {
    return scoped(() => {
      for (const p of d.type.params) { if (!p.name) fail(`a parameter of ${d.name} has no name`, d.line); scopes.at(-1).names.set(p.name, { variable: true }); }
      expect('{');
      const body = [];
      while (!is('}')) { if (peek().t === 'eof') fail(`the function ${d.name} is never closed with }`, d.line); body.push(statement()); }
      const end = expect('}');
      return node(from, 'function', { name: d.name, type: d.type, body, endLine: end.line, at: d.line });
    });
  }

  // ----- statements -----

  function statement() {
    const from = peek();
    if (accept(';')) return node(from, 'empty', {});
    if (accept('{')) {
      return scoped(() => {
        const body = [];
        while (!is('}')) { if (peek().t === 'eof') fail('this { is never closed with }', from.line); body.push(statement()); }
        pos++;
        return node(from, 'block', { body });
      });
    }
    if (isType() && !(peek().t === 'id' && is(':', 1))) return declaration(false);
    if (accept('if')) {
      expect('('); const test = expression(); expect(')');
      const yes = scoped(statement), no = accept('else') ? scoped(statement) : null;
      return node(from, 'if', { test, yes, no });
    }
    if (accept('while')) { expect('('); const test = expression(); expect(')'); const body = scoped(statement); return node(from, 'while', { test, body }); }
    if (accept('do')) {
      const body = scoped(statement), at = expect('while');
      expect('('); const test = expression(); expect(')'); expect(';');
      return node(from, 'do', { test, body, testLine: at.line });
    }
    if (accept('for')) {
      return scoped(() => {
        expect('(');
        const init = accept(';') ? null : isType() ? declaration(false) : (() => { const e = expression(); expect(';'); return { k: 'expr', e, line: e.line }; })();
        const test = is(';') ? null : expression(); expect(';');
        const next = is(')') ? null : expression(); expect(')');
        const body = scoped(statement);
        return node(from, 'for', { init, test, next, body });
      });
    }
    if (accept('switch')) { expect('('); const test = expression(); expect(')'); const body = scoped(statement); return node(from, 'switch', { test, body }); }
    if (accept('case')) { const value = constant(conditional()); expect(':'); return node(from, 'case', { value }); }
    if (accept('default')) { expect(':'); return node(from, 'case', { value: null }); }
    if (accept('break')) { expect(';'); return node(from, 'break', {}); }
    if (accept('continue')) { expect(';'); return node(from, 'continue', {}); }
    if (accept('return')) { const e = is(';') ? null : expression(); expect(';'); return node(from, 'return', { e }); }
    if (accept('goto')) fail('goto is not supported here', from.line);
    if (accept('else')) fail("this 'else' has no 'if' before it", from.line);
    const e = expression();
    expect(';');
    return node(from, 'expr', { e });
  }

  const items = [];
  while (peek().t !== 'eof') {
    if (accept(';')) continue;
    if (!isType()) fail(peek().t === 'id' && is('(', 1) ? `the function ${peek().v} needs a return type, such as int or void` : `expected a declaration but found ${show(peek())}`);
    items.push(declaration(true));
  }
  return items;
}
