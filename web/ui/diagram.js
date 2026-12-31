// Turns a layout into an SVG picture. Everything from the program is escaped.
import { layout, CELL } from '../core/layout.js';
import { t } from '../core/i18n.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let count = 0;

function smooth(points) {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, n] = [points[i - 1], points[i], points[i + 1]], cut = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = Math.min(9, len / 2); return [a[0] + ((b[0] - a[0]) * r) / len, a[1] + ((b[1] - a[1]) * r) / len]; };
    d += `L${cut(c, p)}Q${c} ${cut(c, n)}`;
  }
  return `${d}L${points.at(-1)}`;
}

/** options: room (in pixels; a narrow room puts the heap below the stack), previous, addresses, marks (Map key -> style), editable, label */
export function diagram(step, { previous = null, addresses = false, marks = null, editable = false, label = '', room = Infinity } = {}) {
  const wide = layout(step, previous, { addresses, marks }), low = wide.width > room && layout(step, previous, { addresses, marks, narrow: true });
  const d = low && low.width < wide.width ? low : wide, id = `d${++count}`;
  if (!d.boxes.length) return `<p class="quiet">${t('empty_memory')}</p>`;
  const boxes = d.boxes.map(b => {
    const data = b.block && editable ? ` data-object="${esc(b.block)}"` : b.key ? ` data-key="${esc(b.key)}"` : b.untyped ? ' data-drop="1"' : '';
    const name = b.key && `${b.node.label}: ${b.node.plus ? t('add_box') : b.dot ? '→ ' + (b.node.target.label || '') : b.text || t('nothing')}`;
    const open = `<g class="box ${b.style}"${data}${editable && b.key ? ` tabindex="0" role="button" aria-label="${esc(name)}"` : ''}>`;
    const text = b.dot ? `<circle cx="${b.x + b.w / 2}" cy="${b.y + CELL / 2}" r="4.5"/>` : b.text ? `<text x="${b.x + b.w / 2}" y="${b.y + CELL / 2 + 5}" text-anchor="middle">${esc(b.node?.plus ? '+' : b.style === 'ghost' ? t('outside_box').split(' ')[0] : b.text)}</text>` : '';
    return `${open}${b.key ? `<title>${esc(`${b.node.type} ${name}`)}</title>` : ''}<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.frame || b.block ? 6 : 2}"/>${text}</g>`;
  });
  const words = d.words.map(w => {
    let text = w.text;
    if (w.globals) text = t('globals');
    if (w.empty) text = t('no_vars');
    if (w.more) text = `… ${t('more', { n: w.more })}`;
    if (w.text === '<module>') text = t('main_program');
    if (w.block?.python) { const b = w.block; text = b.fresh ? t('new_object_box') : `${t(b.node.kind === 'array' ? 'py_items' : 'py_parts', { n: b.size, line: b.allocated_line })}${w.addresses ? ` · id …${b.address.slice(-4)}` : ''}`; }
    else if (w.block) { const b = w.block; text = t(b.freed ? 'block_freed' : w.leak ? 'block_leak' : 'block_line', { n: b.size, line: b.freed ? b.freed_line : b.allocated_line }); }
    if (/^new#\d+$/.test(text)) text = t('new_object');
    return `<text class="${w.style}" x="${w.x}" y="${w.y + 5}"${w.anchor ? ` text-anchor="${w.anchor}"` : ''}>${esc(text)}</text>`;
  });
  const arrows = d.arrows.map(a => `<path class="arrow${a.bad || a.mark === 'wrong' ? ' bad' : a.changed || a.mark ? ' changed' : ''}" d="${smooth(a.points)}" marker-end="url(#${id}${a.bad || a.mark === 'wrong' ? 'b' : a.changed || a.mark ? 'c' : 'a'})"/>`);
  const head = (n, c) => `<marker id="${id}${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path class="${c}" d="M0 0L10 5L0 10z"/></marker>`;
  const w = Math.ceil(d.width), h = Math.ceil(d.height);
  return `<div class="scroll"${editable ? '' : ' tabindex="0"'}><svg class="diagram${editable ? ' editable' : ''}" viewBox="0 0 ${w} ${h}" style="min-width:${w}px;max-width:${Math.round(w * 1.35)}px" role="${editable ? 'group' : 'img'}" aria-label="${esc(label || t('real_memory'))}"><defs>${head('a', 'head')}${head('b', 'head bad')}${head('c', 'head changed')}</defs>${boxes.join('')}${arrows.join('')}${words.join('')}</svg></div>`;
}
