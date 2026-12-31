// Decides where every box, word and arrow of the memory diagram goes. The stack
// is the left column and the heap the right one. Nothing here touches the page.
import { leaves } from './compare.js';
import { pythonDrawing } from './python.js';

export const CELL = 32;
const CH = 8.5, PAD = 14, GAP = 18, PER_ROW = 8, TITLE = 32, BETWEEN = 104;
const BAD = ['freed', 'past_end', 'finished_function'];

/** Every single value of a step as text, to see what changed. */
function flat(step) {
  const out = new Map();
  if (!step) return out;
  const add = (place, nodes) => nodes.forEach(n => { for (const l of leaves(n)) out.set(`${place}|${l.label}`, plain(l)); });
  add('global', step.globals);
  step.stack.forEach((f, d) => add(`${d}`, f.variables));
  step.heap.forEach(b => add('heap', b.elements));
  return out;
}
const plain = n => `${n.initialised}${n.value}${n.target?.status || ''}`;

export function cellText(n) {
  if (n.blank) return '';
  if (!n.initialised) return '?';
  if (n.kind === 'py') return n.value.length > 24 ? `${n.value.slice(0, 23)}…` : n.value;
  if (n.kind === 'pointer') {
    const t = n.target;
    if (t.status === 'text') return `"${t.text.length > 18 ? t.text.slice(0, 17) + '…' : t.text}"`.replace(/\n/g, '\\n');
    return { null: 'NULL', finished_function: 'gone', function: `${t.label}()`, unknown: 'other', copy: 'copy', dead: 'freed', far: 'outside' }[t.status] ?? '';
  }
  return n.kind === 'char' ? `'${n.char}'` : n.kind === 'float' && typeof n.value === 'number' ? String(Number(n.value.toPrecision(6))) : String(n.value);
}

export function layout(step, previous = null, { addresses = false, marks = null, narrow = false } = {}) {
  const out = { boxes: [], words: [], arrows: [], width: 0, height: 0 };
  const old = flat(previous), byAddress = new Map(), whole = new Map(), ghosts = new Map(), sources = [];
  const pastEnd = new Set(), word = (x, y, text, style, extra) => out.words.push({ x, y, text, style, ...extra });
  const all = [...step.globals, ...step.stack.flatMap(f => f.variables), ...step.heap.flatMap(b => b.elements)];
  for (const n of all) for (const l of leaves(n)) if (l.kind === 'pointer' && l.target?.status === 'past_end') pastEnd.add(l.target.label);

  const width = nodes => Math.max(48, ...nodes.map(n => cellText(n).length * CH + 20));
  const cell = (n, place, x, y, w, left = true, right = true) => {
    const key = `${place}|${n.label}`, status = n.kind === 'pointer' ? n.target?.status : null;
    let style = 'cell';
    if (previous && old.get(key) !== plain(n)) style = 'changed';
    if (!n.initialised && !n.blank) style = 'unset';
    if (BAD.includes(status)) style = 'bad';
    if (n.blank) style = 'blank';
    if (n.plus) style = 'plus';
    if (marks?.has(key)) style = marks.get(key);
    const box = { x, y, w, h: CELL, style, text: cellText(n), key, place, left, right, node: n };
    out.boxes.push(box);
    byAddress.set(Number(n.address), box);
    if (['valid', 'freed', 'past_end'].includes(status) && n.initialised && !n.blank) { box.dot = true; sources.push(box); }
    return box;
  };

  const node = (n, place, x, y) => {
    let size;
    if (n.kind === 'array') size = array(n.elements, n, place, x, y);
    else if (n.kind === 'struct') size = struct(n, place, x, y);
    else { const w = width([n]); cell(n, place, x, y, w); size = [w, CELL]; }
    if (pastEnd.has(n.label) && place !== 'heap') size = ghost(n.label, x, y, size);
    return size;
  };
  const ghost = (label, x, y, [w, h]) => {
    const box = { x: x + w + 8, y: y + Math.max(0, h - CELL - 16), w: 76, h: CELL, style: 'ghost', text: 'outside', left: false, right: true };
    if (h <= CELL) box.y = y;
    out.boxes.push(box); ghosts.set(label, box);
    return [w + 84, h];
  };
  const array = (list, n, place, x, y) => {
    if (list.some(e => e.kind === 'array' || e.kind === 'struct')) {
      let cy = y, w = 0;
      list.forEach((e, i) => { word(x, cy + CELL / 2, `[${i}]`, 'small'); const [ew, eh] = node(e, place, x + 34, cy); w = Math.max(w, ew + 34); cy += eh + 10; });
      if (n.length > list.length) { word(x, cy + 6, '…', 'small', { more: n.length }); cy += 18; }
      whole.set(`${Number(n.address)}|${n.label}`, { x, y, w, h: cy - 10 - y, left: true, right: true });
      return [w, cy - 10 - y];
    }
    const w = width(list), per = n.python ? Math.max(1, Math.min(PER_ROW, Math.floor(400 / w))) : PER_ROW;
    list.forEach((e, i) => {
      const row = Math.floor(i / per), col = i % per, cx = x + col * w, cy = y + row * (CELL + 24);
      cell(e, place, cx, cy, w, col === 0, col === per - 1 || i === list.length - 1);
      if (!n.plain && !e.plus) word(cx + w / 2, cy + CELL + 9, String(i), 'small', { anchor: 'middle' });
    });
    let h = (Math.floor((list.length - 1) / per) + 1) * (CELL + 24) - 8;
    if (n.length > list.length) { word(x, y + h + 8, '…', 'small', { more: n.length }); h += 18; }
    const size = [Math.min(list.length, per) * w, h];
    whole.set(`${Number(n.address)}|${n.label}`, { x, y, w: size[0], h, left: true, right: true });
    return size;
  };
  const struct = (n, place, x, y) => {
    const names = Math.max(0, ...n.fields.map(f => f.name.length)) * CH + 12, outline = { x, y, w: 0, h: 0, style: 'outline', left: true, right: true }, { bare } = n;
    if (!bare) out.boxes.push(outline);            // a Python object already has its own panel
    let cy = y + (bare ? 0 : 8), w = 0;
    for (const f of n.fields) { word(x + (bare ? 0 : 10), cy + CELL / 2, f.name, 'name'); const [fw, fh] = node(f, place, x + (bare ? 0 : 10) + names, cy); w = Math.max(w, fw); cy += fh + 8; }
    outline.w = names + w + 20; outline.h = cy - y;
    whole.set(`${Number(n.address)}|${n.label}`, outline);
    return [outline.w, outline.h];
  };

  const frame = (title, list, place, x, y) => {
    const panel = { x, y, w: 0, h: 0, style: 'panel', frame: true };
    out.boxes.push(panel);
    word(x + PAD, y + TITLE / 2 + 3, title, 'title');
    const names = Math.max(addresses ? 5 : 0, ...list.map(v => v.name.length)) * CH + 14;
    let cy = y + TITLE + 8, w = 0;
    for (const v of list) {
      word(x + PAD, cy + CELL / 2 - (addresses && v.address ? 7 : 0), v.name, 'name');
      if (addresses && v.address) word(x + PAD, cy + CELL / 2 + 9, '…' + v.address.slice(-4), 'small');
      const [vw, vh] = node(v, place, x + PAD + names, cy);
      w = Math.max(w, vw); cy += vh + GAP;
    }
    if (!list.length) { word(x + PAD, cy + 8, '', 'small', { empty: true }); cy += 28; }
    panel.w = Math.max(names + w, title.length * CH, 120) + 2 * PAD; panel.h = cy - y;
    return [panel.w, panel.h];
  };

  let y = 12, stackW = 0;
  const x = 12, show = (title, list, place) => { const [w, h] = frame(title, list, place, x, y); stackW = Math.max(stackW, w); y += h + 14; };
  if (step.globals.length) show('', step.globals, 'global');
  const top = out.words.find(w => w.style === 'title' && w.text === '');
  if (top) top.globals = true;
  step.stack.forEach((f, d) => show(f.function === '<module>' ? '<module>' : `${f.function}()`, f.variables, String(d)));
  for (const b of out.boxes) if (b.frame) b.w = stackW;

  const beside = stackW && !narrow, heapX = beside ? x + stackW + BETWEEN : x;
  let hy = beside ? 12 : y, heapW = 0;
  for (const b of step.heap) {
    const panel = { x: heapX, y: hy, w: 0, h: 0, style: b.freed ? 'freed' : 'panel', left: true, right: true, block: b.label }, cx = heapX + PAD, cy = hy + TITLE + 26;
    out.boxes.push(panel);
    const leak = step.event === 'exit' && !b.freed && !b.python;
    word(cx, hy + TITLE / 2 + 3, b.label, leak ? 'bad' : 'title');
    word(cx, hy + TITLE + 8, '', 'small', { block: b, leak, addresses });
    let size = [0, -8];
    if (!b.freed) {
      if (b.python) {
        if (b.node.kind === 'struct' && b.elements.length) size = struct({ ...b.node, bare: true }, 'heap', cx, cy);
        else if (b.elements.length) size = array(b.elements, { ...b.node, python: true, address: b.address, label: b.label, length: b.size > b.elements.length ? b.size : 0 }, 'heap', cx, cy);
        else size = [0, -8];
      } else if (!b.elements.length) {
        const box = { x: cx, y: cy, w: 120, h: CELL, style: 'unset', text: b.blank ? '' : '?', left: true, right: true, untyped: true };
        out.boxes.push(box); byAddress.set(Number(b.address), box); size = [120, CELL];
      } else if (b.elements.length === 1) size = node(b.elements[0], 'heap', cx, cy);
      else size = array(b.elements, { ...b, length: Math.floor(b.size / b.elements[0].size) }, 'heap', cx, cy);
      if (pastEnd.has(b.label)) size = ghost(b.label, cx, cy, size);
      whole.set(`${Number(b.address)}|${b.label}`, b.python ? panel : { x: cx, y: cy, w: size[0], h: size[1], left: true, right: true });
    }
    panel.w = Math.max(size[0], 210) + 2 * PAD; panel.h = cy + size[1] + PAD - hy;
    if (b.freed) whole.set(`${b.label}`, panel);
    heapW = Math.max(heapW, panel.w); hy += panel.h + 14;
  }

  // Arrows run through the free space beside the boxes, not across them.
  const inHeap = b => beside && b.x >= heapX;
  sources.forEach((s, i) => {
    const n = s.node, t = n.target, at = Number(n.value) - (t.offset || 0);
    const to = t.status === 'freed' ? whole.get(t.label) : t.status === 'past_end' ? ghosts.get(t.label) : whole.get(`${at}|${t.label}`) || byAddress.get(at);
    if (!to) return;
    const sx = s.x + s.w / 2, sy = s.y + CELL / 2, middle = to.y + Math.min(to.h, CELL) / 2, bend = 22 + 11 * (i % 6), across = inHeap(to) && !inHeap(s);
    let points;
    const side = () => {
      const lo = Math.min(s.y, to.y), hi = Math.max(s.y + s.h, to.y + to.h), left = Math.min(s.x, to.x);
      return Math.max(s.x + s.w, to.x + to.w, ...out.boxes.filter(b => !['panel', 'freed'].includes(b.style) && b.y < hi && b.y + b.h > lo && b.x >= left && inHeap(b) === inHeap({ x: left })).map(b => b.x + b.w)) + bend;
    };
    const lane = across ? heapX - bend : side();
    if (across && to.left) points = [[sx, sy], [lane, sy], [lane, middle], [to.x, middle]];
    else if (to.right && !across) points = [[sx, sy], [lane, sy], [lane, middle], [to.x + to.w, middle]];
    else {
      const tx = to.x + to.w / 2, above = sy < to.y, edge = above ? to.y : to.y + to.h, near = above ? edge - 11 : edge + 17;
      points = [[sx, sy], [lane, sy], [lane, near], [tx, near], [tx, edge]];
    }
    out.arrows.push({ points, bad: t.status !== 'valid', key: s.key, changed: s.style === 'changed', mark: marks?.get(s.key) });
  });
  const xs = out.arrows.flatMap(a => a.points.map(p => p[0]));
  out.width = Math.max(x + stackW, step.heap.length ? heapX + heapW : 0, ...xs) + 12;
  out.height = Math.max(y, hy) + 2;
  return out;
}

/** The step to draw while the student fills in a prediction. */
export function drawingStep(question, answers, read, adding = true) {
  if (question.python) return pythonDrawing(question, answers, adding);
  const { result, index, end } = question, before = result.steps[index], after = structuredClone(result.steps[end]);
  const known = new Map(before.heap.map(b => [b.label, b])), rows = new Map(question.rows.map(r => [r.key, r]));
  after.heap = after.heap.map(b => (known.has(b.label) ? structuredClone(known.get(b.label)) : { ...b, elements: b.elements.map(blankAll), blank: true }));
  after.output = before.output; after.line = before.line;
  const fill = place => node => { for (const n of leaves(node)) { const row = rows.get(`${place}|${n.label}`); if (row) setAnswer(n, row, answers[row.key], read, question); } };
  after.globals.forEach(fill('global'));
  after.stack.forEach((f, d) => f.variables.forEach(fill(String(d))));
  after.heap.forEach(b => b.elements.forEach(fill('heap')));
  return after;
}
const blankAll = n => { for (const l of leaves(n)) { l.blank = true; l.target = null; } return n; };

function setAnswer(n, row, typed, read, question) {
  n.blank = false; n.target = null;
  if (!typed?.trim()) { n.blank = true; return; }
  const value = read(typed, row, question);
  n.initialised = value !== 'unset';
  if (n.kind !== 'pointer') { if (value[0] === '=') { n.value = n.kind === 'float' ? Number(value.slice(1)) : value.slice(1); if (n.kind === 'char') { const c = Number(n.value) & 255; n.char = c >= 32 && c < 127 ? String.fromCharCode(c) : `\\${c}`; } } return; }
  if (value[0] === '@') {
    const address = Number(value.slice(1)), key = question.after.keyAt(address) || question.before.keyAt(address);
    n.value = '0x' + address.toString(16);
    let label = key?.slice(key.indexOf('|') + 1) ?? '';
    if (!key) for (const p of [question.after, question.before]) for (const [k, a] of p.addresses) if (a === address) label = k.slice(k.indexOf('|') + 1);
    n.target = { status: 'valid', label, offset: 0 };
    if (!label) {                                  // an arrow into the middle of a box
      for (const [k, m] of question.before.nodes) { const a = Number(m.address); if (address > a && address < a + m.size) n.target = { status: 'valid', label: k.slice(k.indexOf('|') + 1), offset: address - a }; }
    }
  } else n.target = { status: { null: 'null', freed: 'dead', outside: 'far', gone: 'finished_function', copy: 'copy' }[value] || 'uninitialised', label: null };
}
