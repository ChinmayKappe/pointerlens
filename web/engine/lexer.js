// Turns C source into tokens and applies simple #define macros.

export class CError extends Error {
  constructor(message, line) { super(message); this.line = line; }
}

export const KEYWORDS = new Set(('auto break case char const continue default do double else enum extern float for goto if ' +
  'inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while _Bool').split(' '));

const PUNCTUATION = ['...', '<<=', '>>=', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='];
const ESCAPES = { n: 10, t: 9, r: 13, 0: 0, a: 7, b: 8, f: 12, v: 11, '\\': 92, "'": 39, '"': 34, '?': 63 };

export const encoder = new TextEncoder();

/** Tokens of a piece of source. Each has: t (kind), v (value), line, start, end. */
export function scan(src, firstLine = 1, base = 0) {
  const tokens = [];
  let i = 0, line = firstLine;
  const fail = m => { throw new CError(m, line); };
  const escape = () => {                       // i is just after the backslash
    const c = src[i];
    if (c === 'x') {
      const m = /^x([0-9a-fA-F]+)/.exec(src.slice(i)) || fail('\\x needs hexadecimal digits');
      i += m[0].length; return parseInt(m[1], 16) & 255;
    }
    const m = /^[0-7]{1,3}/.exec(src.slice(i));
    if (m) { i += m[0].length; return parseInt(m[0], 8) & 255; }
    if (!(c in ESCAPES)) fail(`unknown escape \\${c}`);
    i++; return ESCAPES[c];
  };
  while (i < src.length) {
    const c = src[i], start = i;
    const push = (t, v, extra) => tokens.push({ t, v, line, start: base + start, end: base + i, ...extra });
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '\\' && /^\\\r?\n/.test(src.slice(i))) { i = src.indexOf('\n', i) + 1; line++; continue; }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) fail('this comment is never closed with */');
      line += src.slice(i, end).split('\n').length - 1; i = end + 2; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      while (i < src.length && /\w/.test(src[i])) i++;
      const word = src.slice(start, i);
      push(KEYWORDS.has(word) ? 'kw' : 'id', word); continue;
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)([uUlLfF]*)/.exec(src.slice(i));
      i += m[0].length;
      if (/\w/.test(src[i] || '')) fail(`'${m[0] + src[i]}' is not a number or a name`);
      const body = m[1], suffix = m[4].toLowerCase(), hex = /^0[xXbB]/.test(body);
      if (!hex && (/[.eE]/.test(body) || suffix.includes('f'))) push('num', Number(body), { float: suffix.includes('f') ? 'float' : 'double' });
      else push('num', !hex && /^0\d/.test(body) ? BigInt('0o' + body.slice(1)) : BigInt(body), { suffix, dec: !hex });
      continue;
    }
    if (c === '"' || c === "'") {
      const bytes = []; i++;
      while (src[i] !== c) {
        if (i >= src.length || src[i] === '\n') fail(c === '"' ? 'this text has no closing "' : "this character has no closing '");
        if (src[i] === '\\') { i++; bytes.push(escape()); }
        else { const ch = String.fromCodePoint(src.codePointAt(i)); i += ch.length; bytes.push(...encoder.encode(ch)); }
      }
      i++;
      if (c === "'" && bytes.length !== 1) fail("write exactly one character between ' and '");
      push(c === '"' ? 'str' : 'chr', c === '"' ? bytes : bytes[0]); continue;
    }
    const p = PUNCTUATION.find(x => src.startsWith(x, i)) || ('+-*/%=<>!&|^~?:;,.()[]{}'.includes(c) ? c : null);
    if (!p) fail(`unexpected character '${c}'`);
    i += p.length; push('p', p);
  }
  return tokens;
}

const HEADERS = new Set(['stdio.h', 'stdlib.h', 'string.h', 'math.h', 'ctype.h', 'limits.h', 'float.h', 'time.h', 'stdbool.h', 'stdint.h', 'stddef.h', 'assert.h']);

/** Tokens of a whole program, after #include, #define and #ifdef. */
export function tokenize(src) {
  const macros = new Map(), out = [], chunks = [];
  const lines = src.split('\n');
  const skipping = [];
  let offset = 0, comment = false, text = '', textLine = 1, textBase = 0;
  const flush = () => { if (text) chunks.push({ text, line: textLine, base: textBase }); text = ''; };
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n], at = offset;
    offset += line.length + 1;
    const directive = !comment && /^\s*#\s*(\w*)\s*(.*)$/.exec(line.replace(/\/\/.*$|\/\*.*?\*\//g, ' ').replace(/\r$/, ''));
    if (!directive) {
      if (skipping.includes(true)) continue;
      if (!text) { textLine = n + 1; textBase = at; }
      text += line + '\n';
      // Are we inside a block comment at the end of this line?
      let i = 0;
      while (i < line.length) {
        if (comment) { const e = line.indexOf('*/', i); if (e < 0) break; comment = false; i = e + 2; }
        else if (line.startsWith('//', i)) break;
        else if (line.startsWith('/*', i)) { comment = true; i += 2; }
        else if (line[i] === '"' || line[i] === "'") { const q = line[i++]; while (i < line.length && line[i] !== q) i += line[i] === '\\' ? 2 : 1; i++; }
        else i++;
      }
      continue;
    }
    flush();
    const [, name, rest] = directive;
    const fail = m => { throw new CError(m, n + 1); };
    if (name === 'ifdef' || name === 'ifndef') skipping.push(macros.has(rest.trim()) !== (name === 'ifdef'));
    else if (name === 'else') skipping.push(!skipping.pop());
    else if (name === 'endif') skipping.pop();
    else if (skipping.includes(true)) continue;
    else if (name === 'include') {
      const m = /^[<"]([^>"]+)[>"]/.exec(rest) || fail('write it as #include <stdio.h>');
      if (!HEADERS.has(m[1])) fail(`the header ${m[1]} is not supported here`);
    } else if (name === 'define') {
      const m = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(rest) || fail('#define needs a name');
      chunks.push({ define: m[1], params: m[2] ? m[3].split(',').map(s => s.trim()).filter(Boolean) : null, body: scan(m[4], n + 1, at) });
      macros.set(m[1], true);
    } else if (name === 'undef') { chunks.push({ undef: rest.trim() }); macros.delete(rest.trim()); }
    else if (name && name !== 'pragma') fail(`#${name} is not supported here`);
  }
  flush();

  const table = new Map();
  const expand = (tokens, hidden, place) => {
    const result = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i], macro = token.t === 'id' && !hidden.has(token.v) && table.get(token.v);
      if (!macro || (macro.params && tokens[i + 1]?.v !== '(')) { result.push(place ? { ...token, ...place } : token); continue; }
      const where = place || { line: token.line, start: token.start, end: token.end };
      let body = macro.body;
      if (macro.params) {
        const args = [[]];
        let depth = 0;
        for (i++; i < tokens.length; i++) {
          const v = tokens[i].t === 'p' ? tokens[i].v : null;
          if (v === '(' && depth++ === 0) continue;
          if (v === ')' && --depth === 0) break;
          if (v === ',' && depth === 1) args.push([]); else args.at(-1).push(tokens[i]);
        }
        const ready = args.map(a => expand(a, hidden, where));
        body = body.flatMap(b => (b.t === 'id' && macro.params.includes(b.v) ? ready[macro.params.indexOf(b.v)] || [] : [b]));
      }
      result.push(...expand(body, new Set([...hidden, token.v]), where));
    }
    return result;
  };
  for (const c of chunks) {
    if (c.define) table.set(c.define, c);
    else if (c.undef) table.delete(c.undef);
    else out.push(...expand(scan(c.text, c.line, c.base), new Set(), null));
  }
  out.push({ t: 'eof', v: 'the end of the file', line: lines.length, start: src.length, end: src.length });
  return out;
}
