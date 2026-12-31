// "The code you drew": finds the C statement that would produce the picture a
// student drew, and proves it by running the program with that statement.
import { trace } from '../engine/interp.js';
import { Picture, stepAfter } from './compare.js';
import { pythonForPicture, runPythonWith, shape } from './python.js';

const labelOf = key => key.slice(key.indexOf('|') + 1);
const placeOf = key => key.slice(0, key.indexOf('|'));

/** Runs the program with one line replaced. Returns memory after that line. */
export function runWith(question, code) {
  const lines = [...question.result.source], old = lines[question.line - 1];
  lines[question.line - 1] = /^\s*/.exec(old)[0] + code;
  const result = trace(lines.join('\n'), question.result.options);
  if (result.status === 'compile_error') return { error: result.error, result };
  const end = result.steps[question.index]?.line === question.line ? stepAfter(result.steps, question.index) : -1;
  return { result, end, after: end < 0 ? null : new Picture(result.steps[end]) };
}

const matches = (picture, wanted) => picture && [...wanted].every(([key, value]) => picture.values.get(key) === value);

/** All ways to write one box from inside the running function: x, *p, p->next, p[2] */
function names(picture, key) {
  const place = placeOf(key), label = labelOf(key), at = picture.addresses.get(key), out = [];
  if (place === String(picture.depth) || place === 'global') out.push(label);
  for (const [k, value] of picture.values) {
    if (!value) continue;
    if (value[0] !== '@' || k === key || ![String(picture.depth), 'global'].includes(placeOf(k))) continue;
    const to = Number(value.slice(1)), target = picture.keyAt(to), p = labelOf(k), node = picture.nodes.get(key);
    if (to === at) out.push(`*${p}`);
    const member = /^(.*)\.(\w+)$/.exec(label);
    if (member && picture.addresses.get(`${place}|${member[1]}`) === to) out.push(`${p}->${member[2]}`);
    else if (target && placeOf(target) === place && labelOf(target).replace(/\[\d+\]$/, '') === label.replace(/\[\d+\]$/, '') && at > to) out.push(`${p}[${(at - to) / node.size}]`);
  }
  return out;
}

/** Ways to write a value on the right side of =. */
function sources(picture, key, value) {
  const kind = picture.nodes.get(key)?.kind, out = [];
  if (value === 'null') return ['NULL'];
  for (const [k, v] of picture.values) if (v && k !== key && v === value && (picture.nodes.get(k).kind === 'pointer') === (kind === 'pointer')) out.push(...names(picture, k));
  if (value[0] === '@') {
    const address = Number(value.slice(1)), target = picture.keyAt(address);
    if (target) out.push(...names(picture, target).filter(n => !n.startsWith('*')).map(n => (/\[0\]$/.test(n) && !/[>.]/.test(n) ? n.slice(0, -3) : `&${n}`)));
    for (const [k, v] of picture.values) {
      if (!v) continue;
      if (v[0] !== '@' || placeOf(k) !== String(picture.depth)) continue;
      const from = Number(v.slice(1)), size = picture.nodes.get(picture.keyAt(from))?.size, by = (address - from) / size;
      if (size && Number.isInteger(by) && by && Math.abs(by) < 20) out.push(`${labelOf(k)} ${by > 0 ? '+' : '-'} ${Math.abs(by)}`);
    }
  }
  if (value[0] === '=') {
    const n = value.slice(1), before = picture.values.get(key);
    for (const by of [1, -1]) if (before?.[0] === '=' && Number(before.slice(1)) + by === Number(n)) out.push(...names(picture, key).slice(0, 1).map(x => `${x} ${by > 0 ? '+' : '-'} 1`));
    const c = Number(n);
    out.push(kind === 'char' && c >= 32 && c < 127 ? `'${String.fromCharCode(c)}'` : n);
  }
  return out;
}

const words = s => new Set(s.match(/[A-Za-z_]\w*/g) || []);
/** Prefers short code that uses the names of the original line, not numbers. */
function cost(code, original) {
  let n = code.length / 10;
  for (const w of words(code)) if (!original.has(w) && w !== 'NULL' && w !== 'int') n += 3;
  return n + (/= -?\d|= '/.test(code) ? 8 : 0);
}

function orders(list) { return list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [x, ...rest])); }

/** Returns { code } or { nothing: true }, or null if no simple code fits. */
export function codeForPicture(question, said) {
  if (question.python) return pythonForPicture(question, said, stepAfter);
  const { before, source } = question;
  if (!/;\s*(\/\/.*|\/\*.*\*\/)?$/.test(source) || /^(for|while|if|else|do|switch|return|case|default|break|continue)\b/.test(source)) return null;
  if ([...said.values()].some(v => v === null || v === 'copy' || v === 'gone' || v === 'outside')) return null;
  const original = words(source), fresh = question.rows.filter(r => !before.values.has(r.key)), changed = [...said].filter(([k, v]) => before.values.has(k) && before.values.get(k) !== v);
  let options = [];

  if (fresh.length === 1 && !changed.length) {             // a declaration: change what it starts with
    const declared = new RegExp(`^(.*?\\b${fresh[0].label.replace(/\W.*/, '')})\\s*(=[^,;]*)?;`).exec(source), value = said.get(fresh[0].key);
    if (!declared || /[[(]/.test(declared[1]) || fresh[0].label.includes('[')) return null;
    const picture = { ...question.after, nodes: question.after.nodes };
    options = value === 'unset' ? [`${declared[1]};`] : sources(Object.assign(Object.create(Picture.prototype), picture, { values: before.values }), fresh[0].key, value).map(s => `${declared[1]} = ${s};`);
  } else if (fresh.length) return null;
  else if (!changed.length) return { nothing: true };
  else if (changed.some(([, v]) => v === 'freed')) {
    if (!changed.every(([, v]) => v === 'freed')) return null;
    options = changed.map(([k]) => `free(${names(before, k)[0]});`);
  } else if (changed.length <= 3) {
    if (changed.length === 2) {
      const [[a, x], [b, y]] = changed;
      if (before.values.get(a) === y && before.values.get(b) === x) {
        const [one, two] = [names(before, a)[0], names(before, b)[0]], kind = before.nodes.get(a).type;
        if (one && two && !kind.includes('(')) return prove(question, said, [`${kind}${kind.endsWith('*') ? '' : ' '}t = ${one}; ${one} = ${two}; ${two} = t;`]);
      }
    }
    const single = changed.map(([k, v]) => names(before, k).flatMap(l => sources(before, k, v).filter(r => r !== l).map(r => {
      const step = new RegExp(`^${l.replace(/[^\w]/g, '\\$&')} ([+-]) 1$`).exec(r);
      return step ? `${/^\*/.test(l) ? `(${l})` : l}${step[1]}${step[1]};` : `${l} = ${r};`;
    })).sort((a, b) => cost(a, original) - cost(b, original)));
    if (single.some(s => !s.length)) return null;
    options = single.length === 1 ? single[0] : orders(single.map(s => s[0])).map(o => o.join(' '));
  } else return null;
  return prove(question, said, [...new Set(options)].sort((a, b) => cost(a, original) - cost(b, original)));
}

function prove(question, said, options) {
  for (const code of options.slice(0, 10)) if (matches(runWith(question, code).after, said)) return { code };
  return null;
}

/** For "write the code" tasks: does this line produce the wanted picture? */
export function checkLine(question, code) {
  if (!code.trim()) return { ok: false, empty: true };
  if (question.python) {
    if (/#|:\s*$/.test(code)) return { ok: false, tooMuch: true };
    const run = runPythonWith(question, code.trim(), stepAfter);
    if (run.error) return { ok: false, error: run.error };
    if (!run.after) return { ok: false, crashed: run.result.problems[0] || true };
    return { ok: shape(run.after) === shape(question.result.steps[question.end]), after: run.after, step: run.after };
  }
  if (/[{}]|\/[/*]/.test(code)) return { ok: false, tooMuch: true };
  const run = runWith(question, code.trim().endsWith(';') ? code : `${code};`);
  if (run.error) return { ok: false, error: run.error };
  if (!run.after) return { ok: false, crashed: run.result.problems[0] || true };
  return { ok: matches(run.after, question.after.values), after: run.after, step: run.result.steps[run.end] };
}
