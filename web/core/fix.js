// "Did you mean this line?" Finds the small correction that makes a mistake go away.
//
// 1. Look at the line with the mistake, and at the lines that can cause it.
// 2. Write possible corrections: a missing ; or ), a spelling mistake, = for ==, ...
// 3. Run the program with each one. Keep a correction only if the mistake is really gone.
// 4. Do the same for the next mistake, until the program runs or nothing helps.
import { trace } from './run.js';
import { tokenize as readC } from '../engine/lexer.js';
import { parse as parseC } from '../engine/parser.js';
import { tokenize as readPython, parse as parsePython } from '../python/parser.js';
import { LIBRARY, CONSTANTS } from '../engine/library.js';
import { BUILTINS, METHODS, MODULES } from '../python/library.js';

const C_WORDS = 'int char float double void long short unsigned signed struct union enum typedef const static if else for while do switch case default break continue return sizeof bool include define main'.split(' ');
const PY_WORDS = 'False None True and as assert break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while self __init__'.split(' ');
const HEADERS = ['stdio.h', 'stdlib.h', 'string.h', 'math.h', 'ctype.h', 'limits.h', 'time.h', 'stdbool.h'];
const KNOWN = { c: [...C_WORDS, ...Object.keys(LIBRARY), ...Object.keys(CONSTANTS)], python: [...PY_WORDS, ...BUILTINS.keys(), ...Object.values(METHODS).flatMap(m => Object.keys(m)), ...Object.keys(MODULES)] };
// Only these can come from a slip of the hand. For the others, such as use after free, the history of the mistake helps more.
const SLIPS = ['out_of_bounds', 'printf_type', 'printf_missing', 'scanf_ampersand', 'scanf_type', 'NameError', 'AttributeError', 'TypeError', 'IndexError', 'KeyError', 'ModuleNotFoundError'];
const WARNINGS = ['assign_in_condition', 'scanf_ampersand', 'number_to_pointer', 'pointer_to_number', 'py_is_literal', 'py_method_none'];

/** How many letters must change, counting two swapped letters as one change. */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

// ---------- what is wrong now ----------

/** The first mistake of a program, or null. stage: 0 letters, 1 grammar, 2 meaning, 3 while running, 4 only suspicious. */
function mistake(source, language, options, run = true) {
  const r = trace(source, run ? options : { ...options, maxSteps: 1 }, language);
  if (r.status === 'compile_error') {
    const { line, message } = r.error, fails = f => { try { f(); return false; } catch { return true; } };
    const [read, parse] = language === 'python' ? [readPython, parsePython] : [readC, parseC];
    return { stage: fails(() => read(source)) ? 0 : fails(() => parse(source)) ? 1 : 2, line, step: 0, text: message, error: r.error, order: /never closed with }/.test(message) ? source.split('\n').length : line };
  }
  if (!run) return null;
  const p = r.problems.find(x => x.kind !== 'leak');
  const w = r.warnings.find(x => WARNINGS.includes(x.code));
  if (p && (!w || SLIPS.includes(p.error || p.kind))) return { stage: 3, line: p.line, step: p.step, text: p.kind + p.text + p.name, problem: p };
  return w ? { stage: 4, line: w.line, step: 0, text: w.code, warning: w } : null;
}

/** Is the program further on than before? Every stage reads the program from top to bottom. */
const later = (now, old) => !now || (now.stage !== old.stage ? now.stage > old.stage : now.stage === 3 ? now.step > old.step || (now.step === old.step && now.text !== old.text) : (now.order ?? now.line) > (old.order ?? old.line) || (now.stage % 4 === 0 && now.line === old.line && now.text !== old.text));

// ---------- possible corrections of one line ----------

const TOKEN = /(\/\/.*|\/\*.*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(["'].*)|([A-Za-z_]\w*)|(\d[\w.]*)|(\s+)|(->|[-+*/%=!<>&|^]=|&&|\|\||\+\+|--|<<|>>|.)/g;
function split(code, python) {
  const out = [];
  for (const m of (python ? code.replace(/\/\//g, '\u0001\u0001') : code).matchAll(TOKEN)) out.push({ v: m[0].replace(/\u0001/g, '/'), at: m.index, t: ['note', 'text', 'open', 'word', 'num', 'space', 'op'][m.slice(1).findIndex(x => x !== undefined)] });
  return out;
}

/** Possible corrections of a line, as a Map from the new line to its cost. Small, likely changes are cheap. */
function corrections(line, all, language, bad) {
  const out = new Map(), python = language === 'python', message = bad.text || '', problem = bad.problem || {};
  const indent = /^\s*/.exec(line)[0], noteAt = split(line, python).find(t => (python ? t.v === '#' : t.t === 'note'))?.at ?? line.length;
  const code = line.slice(indent.length, noteAt).trimEnd(), tail = line.slice(indent.length + code.length);
  const add = (text, cost) => { const full = (text.startsWith('\t\t>') ? text.slice(3) : indent + text.trimStart()) + tail; if (full !== line && (!out.has(full) || out.get(full) > cost)) out.set(full, cost); };
  const put = (from, to, text, cost) => add(code.slice(0, from) + text + code.slice(to), cost);
  if (!code) return out;
  const tokens = split(code, python), words = tokens.filter(t => t.t === 'word'), solid = tokens.filter(t => t.t !== 'space'), last = solid.at(-1);

  // Letters from a document or a phone keyboard
  const plain = code.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/[\u00a0\u2009]/g, ' ').replace(/[–—−]/g, '-').replace(/×/g, '*').replace(/；/g, ';').replace(/，/g, ',');
  if (plain !== code) add(plain, 0.1);

  // The end of the line
  if (!python && !/[;{}:,]$/.test(code) && code[0] !== '#') add(`${code};`, 0.5);
  if (!python && !indent && /^(?!else\b|if\b|while\b|for\b)[\w*\s]+\w\s*\([^;{]*\)$/.test(code) && all.slice(all.indexOf(line) + 1).find(l => l.trim())?.trim() !== '{') add(`${code} {`, 0.3);
  if (!python && (code === '}' || /=\s*\{.*\}$/.test(code))) add(`${code};`, 0.6);
  if (!python && /^(if|while|for)\b.*\)$/.test(code)) add(`${code} {`, 1.2);
  if (!python && /^(if|for|while)\b.*\)\s*;$/.test(code)) add(code.replace(/\s*;$/, ''), 1);
  if (python && /^(if|elif|else|for|while|def|class|try|except|finally)\b/.test(code) && !code.endsWith(':')) { add(`${code.replace(/\s*[{;]$/, '')}:`, 0.5); if (/^(def|class)\s+\w+$/.test(code)) add(`${code}():`, 0.8); }

  // A quote that is missing
  const open = tokens.find(t => t.t === 'open');
  if (open) {
    const q = open.v[0], ends = [...open.v.matchAll(/[),;:\]}]|$/g)].map(m => open.at + m.index).filter(i => i > open.at);
    ends.forEach((i, n) => { put(i, i, q, 1 + (ends.length - n) * 0.02); if (!python && /\)$/.test(code.slice(0, i) + ')') && !code.includes(')', i)) put(i, i, `${q})`, 1.6); });
    const before = solid[solid.indexOf(open) - 1];
    if (before?.t === 'word') put(before.at, before.at, q, 1.3);
    if (/["']$/.test(code) && !code.endsWith(q)) put(code.length - 1, code.length, q, 0.8);
  }
  // A bracket that is missing, or one too many
  const pairs = { '(': ')', '[': ']', '{': '}' }, stack = [], extra = [];
  for (const t of solid) if (t.t === 'op') { if (pairs[t.v]) stack.push(t); else if (')]}'.includes(t.v)) { if (pairs[stack.at(-1)?.v] === t.v) stack.pop(); else extra.push(t); } }
  for (const o of stack) if (python || o.v !== '{' || code.includes('=')) for (const t of [...solid.filter(t => t.at > o.at), { at: code.length, v: '' }]) put(t.at, t.at, pairs[o.v], 1 + (/^[;:{]?$/.test(t.v) ? 0 : t.v === ')' || t.v === ',' ? 0.15 : 0.3));
  for (const e of extra) {
    put(e.at, e.at + 1, '', 1);
    const o = Object.keys(pairs).find(k => pairs[k] === e.v);
    for (const t of solid) if (t.at < e.at) put(t.at + (t.t === 'word' ? t.v.length : 0), t.at + (t.t === 'word' ? t.v.length : 0), o, 1.1);
    if (stack.length) put(e.at, e.at + 1, pairs[stack.at(-1).v], 0.9);
  }
  if (bad.stage < 2) solid.forEach((t, i) => { const n = solid[i + 1]; if (n && ['text', 'num', 'word'].includes(t.t) && ['text', 'num', 'word'].includes(n.t) && stack.length + solid.slice(0, i).filter(x => '([{'.includes(x.v)).length) put(t.at + t.v.length, t.at + t.v.length, ',', 0.9); });
  const head = /^(else if|if|while|for|switch)\s*(?!\()([^{;]+?)\s*(\{?)$/.exec(code);
  if (!python && head) add(`${head[1]} (${head[2].replace(/:$/, '')})${head[3] ? ' {' : ''}`, 0.9);

  // = and ==, and signs in the wrong order
  for (const t of solid) {
    if (bad.stage >= 3 && !/assign/.test(message)) break;
    if (t.v === '=' && /\b(if|elif|while|return|for)\b[^;]*$/.test(code.slice(0, t.at))) put(t.at, t.at + 1, '==', 0.7);
    if (t.v === '==' && /^[\w\s*[\].]+==/.test(code)) put(t.at, t.at + 2, '=', 1.2);
  }
  for (const [wrong, right] of [['=<', '<='], ['=>', '>='], ['=!', '!='], ['<>', '!='], ['===', '=='], ['!==', '!='], ['< =', '<='], ['> =', '>='], ['! =', '!='], ['= =', '==']]) for (let i = code.indexOf(wrong); i >= 0; i = code.indexOf(wrong, i + 1)) put(i, i + wrong.length, right, 0.8);

  // Spelling: the nearest known word
  const near = new Map();
  for (const l of all) for (const w of l === line ? [] : l.match(/[A-Za-z_]\w*/g) || []) near.set(w, 0);
  for (const w of words) if (!near.has(w.v)) near.set(w.v, words.filter(x => x.v === w.v).length > 1 ? 0 : 0.2);
  for (const w of KNOWN[language]) if (!near.has(w)) near.set(w, 0.3);
  const spelling = (w, at, from) => {
    const most = w.length < 3 ? 0 : w.length < 6 ? 1 : 2, found = [];
    for (const [k, more] of from) if (k !== w && Math.abs(k.length - w.length) <= 2) {
      const d = k.toLowerCase() === w.toLowerCase() ? 0.3 : w.length > 1 && k.length > 1 ? distance(w, k) : 9;
      if (d <= most || d === 0.3 || (d === 1 && w.length === 2 && k.length === 3 && !more) || (d === 2 && w.length > 3 && w[0] === k[0])) found.push([k, 0.6 + d * 0.5 + more]);
    }
    found.sort((a, b) => a[1] - b[1]).slice(0, 6).forEach(([k, cost]) => put(at, at + w.length, k, cost));
  };
  for (const t of words) {
    if (/is not declared|no member called/.test(message) && !message.includes(t.v)) continue;
    if (bad.stage >= 3 && !(['NameError', 'AttributeError', 'ModuleNotFoundError'].includes(problem.error) && problem.text.includes(`'${t.v}'`))) continue;
    spelling(t.v, t.at, near);
    if (problem.error === 'NameError') put(t.at, t.at + t.v.length, `"${t.v}"`, 1.9);
    for (const k of python ? ['def', 'return', 'import', 'print', 'if', 'while', 'for', 'in', 'not', 'else', 'elif', 'class'] : ['int', 'char', 'float', 'double', 'return', 'else', 'void', 'struct']) if (t.v.startsWith(k) && t.v.length > k.length && !(near.get(t.v) === 0)) put(t.at, t.at + k.length, `${k} `, 1.2);
  }

  if (!python) {
    for (const t of solid) {
      if (t.v === '.') put(t.at, t.at + 1, '->', 0.8); else if (t.v === '->') put(t.at, t.at + 2, '.', 0.8);
      if (t.t === 'text' && t.v[0] === "'" && t.v.length > 3 && t.v[1] !== '\\') put(t.at, t.at + t.v.length, `"${t.v.slice(1, -1)}"`, 0.8);
      if (t.t === 'text' && t.v[0] === '"' && t.v.length === 3) put(t.at, t.at + 3, `'${t.v[1]}'`, 1);
      if (t.v === 'and' || t.v === 'or') put(t.at, t.at + t.v.length, t.v === 'and' ? '&&' : '||', 0.8);
      if (t.v === 'elif') put(t.at, t.at + 4, 'else if', 0.8);
    }
    if (/\bfor\b/.test(code)) { const inside = /\bfor\s*\(([^()]*)\)/.exec(code); if (inside) { add(code.replace(inside[1], inside[1].replace(/,/g, ';')), 1); add(code.replace(inside[1], inside[1].replace(/,(\s*\w+\s*[<>!=])/, ';$1')), 1); } }
    const at = /^for\s*\(\s*(?=\w+\s*=)/.exec(code);
    if (at) put(at[0].length, at[0].length, 'int ', 1);
    const first = /^(\w+)\s*=(?!=)\s*(.*?);?$/.exec(code);
    if (first && /is not declared/.test(message)) { const v = first[2], kind = /^"/.test(v) ? [`char ${first[1]}[]`] : /^'/.test(v) ? [`char ${first[1]}`] : /^(&|malloc|calloc)/.test(v) ? [`int *${first[1]}`] : /^\{/.test(v) ? [`int ${first[1]}[]`] : /^\d*\.\d/.test(v) ? [`float ${first[1]}`] : [`int ${first[1]}`, `float ${first[1]}`]; kind.forEach((k, i) => add(k + code.slice(first[1].length), 1.4 + i)); }
    if (/needs a return type/.test(message)) { add(`int ${code}`, 0.8); add(`void ${code}`, 1); }
    if (/^#?\s*(include|\w*clud\w*)\b/.test(code)) {
      const name = /[<"]?\s*([\w.]+)\s*[>"]?\s*;?$/.exec(code)?.[1] || '';
      for (const h of HEADERS) { const d = Math.min(distance(name, h), distance(`${name}.h`, h)); if (d <= 2) add(`#include <${h}>`, 0.6 + d * 0.3); }
    }
    if (/^#define\b.*[;=]/.test(code)) add(code.replace(/\s*=\s*/, ' ').replace(/;$/, ''), 1);
    // & and *: only when the message is about them
    if (bad.stage < 3 ? /pointer|cannot store/.test(message) : /scanf|number_to_pointer|pointer_to_number|printf_type/.test(message)) for (const t of words) {
      if (C_WORDS.includes(t.v) || t.v in LIBRARY) continue;
      const before = code[t.at - 1];
      if (before === '&' || before === '*') put(t.at - 1, t.at, '', 1.1); else { put(t.at, t.at, '&', /scanf/.test(message) ? 0.6 : 1); put(t.at, t.at, '*', 1.1); }
    }
    if (problem.kind === 'printf_type' || problem.kind === 'scanf_type') for (const m of code.matchAll(/%[-\d.]*(l?[a-z])/g)) for (const s of ['d', 'f', 'c', 's', 'p', 'lf', 'ld']) if (s !== m[1] && !(problem.kind === 'printf_type' && s === 'lf')) put(m.index + m[0].length - m[1].length, m.index + m[0].length, s, 0.7);
    if (/^\}$/.test(code)) add('', 1.5);
  } else {
    // Words from C and other languages
    const other = { '&&': 'and', '||': 'or', null: 'None', NULL: 'None', nil: 'None', true: 'True', false: 'False', function: 'def', func: 'def' };
    for (const t of solid) if (Object.hasOwn(other, t.v)) put(t.at, t.at + t.v.length, other[t.v], 0.5);
    if (/&&|\|\|/.test(code)) add(code.replace(/\s*&&\s*/g, ' and ').replace(/\s*\|\|\s*/g, ' or '), 0.5);
    for (const t of solid) if (t.v === '!' ) put(t.at, t.at + 1, 'not ', 0.7);
    if (/^(else if|elseif|elsif)\b/.test(code)) add(`${code.replace(/^(else if|elseif|elsif)/, 'elif').replace(/:?$/, ':')}`, 0.4);
    const step = /^(?:\+\+|--)?(\w+)(?:\+\+|--)?;?$/.exec(code); if (step && /\+\+|--/.test(code)) add(`${step[1]} ${code.includes('+') ? '+' : '-'}= 1`, 0.5);
    if (/^print\b\s*[^(\s]/.test(code)) add(`print(${code.slice(5).trim().replace(/;$/, '')})`, 0.3);
    const typed = /^(?:int|float|str|string|String|char|double|var|let|const)\s+(\w+\s*=[^=].*?);?$/.exec(code); if (typed) add(typed[1], 0.6);
    if (/^(if|while|elif|for)\b.*\{$/.test(code)) add(code.replace(/\s*\{$/, ':'), 0.6);
    // Spaces at the start
    if (/spaces|does not belong|not expected here|outside/.test(message)) { const i = all.indexOf(line), width = l => /^ */.exec(l.replace(/\t/g, '    '))[0].length, above = all.slice(0, i < 0 ? 0 : i).filter(l => l.trim()).reverse(); const seen = new Set(above.slice(0, 12).flatMap(l => [width(l), width(l) + 4])); let n = 0; for (const w of [...(above[0]?.trimEnd().endsWith(':') ? [width(above[0]) + 4] : []), ...(above[0] ? [width(above[0])] : []), ...seen, 0]) add(`\t\t>${' '.repeat(w)}${code}`, 0.6 + n++ * 0.1); }
    // Ways to write a length, and to add to a list
    for (const m of code.matchAll(/(\w+(?:\[\w+\])?)\.(?:length|size|len|count)(?:\(\))?/g)) put(m.index, m.index + m[0].length, `len(${m[1]})`, 0.6);
    for (const m of code.matchAll(/\.(push_back|push|add|insert|append)\(/g)) put(m.index + 1, m.index + 1 + m[1].length, m[1] === 'append' ? 'add' : 'append', 0.8);
    if (/NoneType/.test(message) || /py_method_none/.test(message)) { const m = /^(\w+)\s*=\s*(\w+)(\.(sort|reverse|append|extend|insert|remove|clear|update|add)\((.*)\))$/.exec(code); if (m) { if (m[1] === m[2]) add(m[2] + m[3], 0.6); else if (m[4] === 'sort') add(`${m[1]} = sorted(${[m[2], m[5]].filter(Boolean).join(', ')})`, 0.7); else if (m[4] === 'reverse') add(`${m[1]} = ${m[2]}[::-1]`, 0.8); } }
    if (/py_is_literal/.test(message)) { add(code.replace(/\bis not\b/, '!='), 0.5); add(code.replace(/\bis\b(?! not)/, '=='), 0.6); }
    if (problem.error === 'TypeError') {
      const thing = /(?:[A-Za-z_]\w*|\d[\d.]*)(?:\([^()]*\)|\[[^\][]*\]|\.\w+)*/y;
      if (/str/.test(problem.text)) for (const t of solid) if (t.t === 'word' || t.t === 'num') { thing.lastIndex = t.at; const m = thing.exec(code); if (!m || PY_WORDS.includes(t.v) || t.v === 'print' || code[t.at - 1] === '.') continue; put(t.at, t.at + m[0].length, `str(${m[0]})`, 0.8 + (t.t === 'num' ? 0.1 : 0)); put(t.at, t.at + m[0].length, `int(${m[0]})`, 1.1); }
      for (const m of code.matchAll(/(?<!int\()(?<!float\()input\((?:"[^"]*"|'[^']*')?\)/g)) put(m.index, m.index + m[0].length, `int(${m[0]})`, 0.5);
      if (/^def\s+_*init_*\s*\(/.test(code)) add(code.replace(/_*init_*/, '__init__'), 0.4);
      const loop = /^(for\s+\w+\s+in\s+)(\w+|len\(.*\))\s*:$/.exec(code); if (loop) add(`${loop[1]}range(${loop[2]}):`, 0.6);
      const method = /^def\s+\w+\s*\(/.exec(code); if (method && !/\(\s*self/.test(code) && indent) put(method[0].length, method[0].length, /\(\s*\)/.test(code) ? 'self' : 'self, ', 0.7);
    }
    if (problem.error === 'KeyError') for (const t of tokens) if (t.t === 'text') { const keys = new Map(all.flatMap(l => l === line ? [] : [...l.matchAll(/["']([^"']+)["']/g)].map(m => [m[1], 0]))); spelling(t.v.slice(1, -1), t.at + 1, keys); }
  }
  // One step too far in a loop, or after the last item
  if (problem.kind === 'out_of_bounds' || problem.error === 'IndexError') {
    for (const t of solid) if (t.v === '<=' ) put(t.at, t.at + 2, '<', 0.6);
    for (const m of code.matchAll(/range\((.*?)\s*\+\s*1\)/g)) put(m.index, m.index + m[0].length, `range(${m[1]})`, 0.6);
    for (const m of code.matchAll(/(\w+)\[len\(\1\)\]/g)) put(m.index, m.index + m[0].length, `${m[1]}[len(${m[1]}) - 1]`, 0.6);
  }
  return out;
}

// ---------- corrections of the whole program ----------

/** Possible edits: { line, text } puts text in place of a line; { line, text, insert } puts a new line before it. */
function edits(lines, bad, language) {
  const out = [], python = language === 'python', at = bad.line - 1, width = l => /^\s*/.exec(l)[0].length;
  const one = (i, more) => { if (lines[i] !== undefined) for (const [text, cost] of corrections(lines[i], lines, language, bad)) out.push({ line: i + 1, text, cost: cost + more }); };
  one(at, 0);
  const above = []; for (let i = at - 1; i >= 0 && above.length < 3; i--) if (lines[i].trim()) above.push(i);
  if (bad.stage < 3) above.forEach((i, n) => one(i, 0.25 + n * 0.3));
  if (bad.problem) {
    const p = bad.problem, seen = new Set([at]), more = (i, cost) => { if (!seen.has(i)) { seen.add(i); one(i, cost); } };
    if (p.name && /NoneType/.test(p.text)) lines.forEach((l, i) => { if (i < at && new RegExp(`^\\s*${p.name}\\s*=`).test(l)) more(i, 0); });
    if (p.kind === 'out_of_bounds' || p.error === 'IndexError') lines.forEach((l, i) => { if (/^\s*(for|while)\b/.test(l)) more(i, 0.1); });
    if (p.error === 'TypeError') lines.forEach((l, i) => { if (/\binput\(|^\s*def\s/.test(l)) more(i, 0.1); });
    if (p.error === 'NameError' && p.name) { lines.forEach((l, i) => { if (new RegExp(`^\\s*(def|class)\\s`).test(l)) more(i, 0.6); }); if (Object.hasOwn(MODULES, p.name)) out.push({ line: 1, text: `import ${p.name}`, insert: true, cost: 0.2 }); }
  }
  if (/needs a main function/.test(bad.text)) lines.forEach((l, i) => { const m = /^(\s*\w+\s+)(\w+)\s*\(/.exec(l); if (m && distance(m[2], 'main') <= 2) out.push({ line: i + 1, text: `${m[1]}main${l.slice(m[1].length + m[2].length)}`, cost: 0.5 }); });
  if (!python && bad.stage < 2) {
    // A missing }: before the first line that is indented less, or at the end
    const last = lines.findLastIndex(l => l.trim());
    out.push({ line: last + 2, text: '}', insert: true, cost: 1.5 });
    for (let i = 0; i < lines.length; i++) if (/\{\s*(\/\/.*)?$/.test(lines[i])) { const j = lines.findIndex((l, k) => k > i && l.trim() && width(l) <= width(lines[i])); if (j > 0 && !/^\s*\}/.test(lines[j])) out.push({ line: j + 1, text: `${' '.repeat(width(lines[i]))}}`, insert: true, cost: 1.3 }); }
  }
  return out.sort((a, b) => a.cost - b.cost);
}

const change = (lines, e) => lines.toSpliced(e.line - 1, e.insert ? 0 : 1, e.text);

/** The best edit for the first mistake of a program. */
function repair(lines, bad, language, options, time) {
  if (bad.problem && !SLIPS.includes(bad.problem.error || bad.problem.kind)) return null;
  const works = [], tried = new Set(), check = e => {
    const next = change(lines, e), source = next.join('\n');
    if (tried.has(source)) return; tried.add(source);
    let now = mistake(source, language, options, false);
    if (now && !later(now, bad)) return;
    if (!now || bad.stage >= 3) { now = mistake(source, language, options); if (now && !later(now, bad)) return; }
    works.push({ ...e, next, now, score: e.cost + (now ? 1.5 - now.stage * 0.3 : 0) });
  };
  const list = edits(lines, bad, language);
  for (const e of list) { if (time() > 0.8 || (works.length && e.cost > Math.min(...works.map(w => w.score)) + (bad.problem?.error === 'TypeError' ? 0.4 : 0))) break; check(e); }
  // Two mistakes in one line
  if (!works.length && bad.stage < 2) for (const e of list.filter(x => !x.insert).slice(0, 14)) { if (time() > 0.8) break; for (const [text, cost] of [...corrections(e.text, lines, language, bad)].sort((a, b) => a[1] - b[1]).slice(0, 14)) check({ line: e.line, text, cost: e.cost + cost }); }
  const [best, ...more] = works.sort((a, b) => a.score - b.score);
  if (!best) return null;
  // Text or a number? The program cannot know, so show both: str(2) and int(x)
  const other = bad.problem?.error === 'TypeError' && !best.now && more.find(w => !w.now && w.line === best.line && /\bint\(/.test(w.text) !== /\bint\(/.test(best.text));
  return other ? { ...best, other: other.text } : best;
}

/**
 * All mistakes of a program with a correction for each.
 * Returns { fixes: [{ line, before, after, other, insert, error | problem | warning }], runs, left }.
 * runs: with all corrections the program has no mistake left. left: a mistake that has no correction.
 */
export function didYouMean(source, options = {}, language = 'c', budget = 900) {
  const start = performance.now(), time = () => (performance.now() - start) / budget;
  const first = source.split('\n'), fixes = [], limits = { ...options, maxSteps: 400 };
  let lines = [...first], origin = first.map((_, i) => i + 1), bad = mistake(source, language, limits);
  for (let n = 0; bad && n < 6; n++) {
    const e = time() < 0.8 ? repair(lines, bad, language, limits, time) : null;
    if (!e) return { fixes, runs: false, left: bad };
    const about = { error: bad.error, problem: bad.problem, warning: bad.warning }, line = origin[e.line - 1] ?? first.length + 1;
    if (e.insert) { fixes.push({ line, before: '', after: e.text, insert: true, ...about }); origin = origin.toSpliced(e.line - 1, 0, 0); } else {
      const same = line && fixes.find(f => f.line === line && !f.insert);
      if (same) { same.after = e.text; same.other = e.other; } else if (line) fixes.push({ line, before: first[line - 1], after: e.text, other: e.other, ...about });
    }
    lines = e.next; bad = e.now;
  }
  return { fixes: fixes.sort((a, b) => a.line - b.line), runs: !bad, left: bad };
}

/** The program with these corrections. */
export function applyFixes(source, fixes) {
  const lines = source.split('\n');
  for (const f of [...fixes].sort((a, b) => b.line - a.line)) lines.splice(f.line - 1, f.insert ? 0 : 1, f.after);
  return lines.join('\n');
}

/** The part of two lines that is different: [start, end in a, end in b]. */
export function changed(a, b) {
  let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  while (e < a.length - s && e < b.length - s && a.at(-1 - e) === b.at(-1 - e)) e++;
  return [s, a.length - e, b.length - e];
}
