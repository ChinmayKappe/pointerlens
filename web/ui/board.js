// The drawing board: the student changes boxes and drags arrows, then checks.
import { check, readAnswer, AnswerError, showChar } from '../core/compare.js';
import { codeForPicture } from '../core/whatif.js';
import { drawingStep } from '../core/layout.js';
import { newPlace, removePlace, objectOf } from '../core/python.js';
import { t, ideaText } from '../core/i18n.js';
import { diagram, esc } from './diagram.js';
import { colour } from './editor.js';

export function makeBoard(root, question, { onFirst, onDone, nextLabel, stopLabel }) {
  const start = () => Object.fromEntries(question.rows.map(r => [r.key, r.before]));
  const fixed = new Map(question.rows.map(r => [r.key, r])), { python } = question, blocks = question.result.steps[question.index].heap;
  /** The row of a box. In Python the student can also add boxes to an object. */
  const rowOf = key => fixed.get(key) ?? (python && key in answers ? { key, place: 'heap', label: key.slice(5), kind: 'py', before: null } : undefined);
  let answers = start(), report = null, drew = null, level = 0, first = true, focus = null;

  const marks = wrongOnly => {
    const out = new Map();
    for (const key of Object.keys(answers)) if ((answers[key] || '') !== rowOf(key).before) out.set(key, 'drawn');
    if (report && !report.correct && wrongOnly) for (const d of report.differences) out.set(d.row.key, 'wrong');
    return out;
  };

  const half = () => (root.clientWidth > 650 ? root.clientWidth / 2 - 24 : root.clientWidth - 30);

  function render() {
    const shown = report?.correct || level >= 3, mine = drawingStep(question, answers, readAnswer, !shown), real = question.result.steps[question.end];
    let html = '';
    if (shown && !report?.correct) html += `<div class="pair"><figure><figcaption>${t('your_drawing')}</figcaption>${diagram(mine, { room: half(), marks: marks(true), label: t('your_drawing') })}</figure><figure><figcaption>${t('real_memory')}</figcaption>${diagram(real, { room: half(), marks: new Map(report.differences.map(d => [d.row.key, 'real'])) })}</figure></div>`;
    else html += `<p class="ask">${t('drawing')}</p>${shown ? '' : `<p class="quiet">${t('drawing_help')}</p>`}${diagram(shown ? real : mine, { room: root.clientWidth - 30, marks: marks(false), editable: !shown, label: t('your_drawing') })}`;
    root.innerHTML = `<div class="board">${html}<div class="reply" aria-live="polite">${reply()}</div><div class="row">${buttons(shown)}</div></div><div class="pop" hidden></div>`;
    if (focus) root.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus();
  }

  const word = v => (v === 'new' ? t('new_object') : v);

  function reply() {
    if (!report) return '';
    if (report.correct) return `<p class="good">${t('right')}</p>${question.newBlocks.map(name => `<p>${t('new_block', { name: esc(name) })}</p>`).join('')}`;
    const n = report.differences.length;
    let html = `<p class="bad">${n === 1 ? t('wrong_one') : t('wrong_many', { n })}</p>`;
    if (drew?.code) html += `<dl class="lines"><div><dt>${t('your_line')}</dt><dd><code>${colour(drew.code)}</code></dd></div><div><dt>${t('the_line')}</dt><dd><code>${colour(question.source)}</code></dd></div></dl>`;
    else if (drew?.nothing) html += `<p>${t('your_nothing')}</p>`;
    const idea = report.misconception;
    if (level >= 1) html += `<p>${esc(ideaText(idea, 1))}</p>`;
    if (level >= 2) html += `<p>${esc(ideaText(idea, 2))}</p>`;
    if (level >= 3) html += `<ul class="diffs">${report.differences.map(d => `<li>${esc(t('difference', { name: d.row.label, said: d.missing && d.row.key.startsWith('heap|') ? t('no_box') : word(d.predicted) || t('nothing'), real: d.extra ? t('no_box') : word(d.actual) }))}</li>`).join('')}</ul>`;
    return html;
  }

  function buttons(shown) {
    const b = (id, text, main) => `<button type="button" data-do="${id}"${main ? ' class="main"' : ''}>${text}</button>`;
    if (shown) return b('next', nextLabel(), true);
    return (report ? (level < 2 ? b('hint', t('hint')) : '') + b('show', t('show')) : '') + b('check', t('check'), !report || true) + b('reset', t('reset')) + (stopLabel ? b('stop', stopLabel()) : '');
  }

  function set(key, value) {
    try { if (value || !python) readAnswer(value || '?', rowOf(key), question); } catch (e) { if (e instanceof AnswerError) return t(`a_${e.code}`, { word: value }); throw e; }
    answers[key] = value; report = null; level = 0; focus = key; render();
    return null;
  }

  const chip = (key, value, text) => `<button type="button" data-set="${esc(value)}"${answers[key] === value ? ' aria-pressed="true"' : ''}>${esc(text)}</button>`;
  const form = (label, value, more = '') => `<form><input id="cell-value" aria-label="${esc(label)}" value="${esc(value)}" ${more} autocomplete="off" autocapitalize="off"><button class="main">${t('set')}</button></form>`;

  /** The window for one Python box: a value, an arrow, or nothing at all. */
  function pythonForm(key, row) {
    const now = answers[key] ?? '', simple = now === 'new' || now.startsWith('->') ? '' : now, own = objectOf(key), block = own && blocks.find(b => b.label === own);
    return `<p>${esc(t('value_of', { name: row.label }))}</p>${form(t('value_of', { name: row.label }), simple, `placeholder="${esc(t('value_example'))}"`)}
      <p>${t('or_arrow')}</p><div class="chips">${blocks.map(b => chip(key, `-> ${b.label}`, `→ ${b.label}`)).join('')}${chip(key, 'new', `→ ${t('new_object')}`)}</div>${block && !block.fixed ? `<div class="chips"><button type="button" data-remove>${t('remove_box')}</button></div>` : ''}`;
  }

  /** "+" on an object: a list gets one more box, a dictionary or object first asks for the name. */
  function add(label) {
    const block = blocks.find(b => b.label === label);
    if (block.node.kind === 'array') { const key = newPlace(block, '', answers); answers = { ...answers, [key]: '' }; changed(key); open(key); return; }
    const dict = block.node.type === 'dict', text = t(dict ? 'new_key' : 'new_attribute', { name: label });
    popup(`heap|${label}+`, `<p>${esc(text)}</p>${form(text, '', dict ? `placeholder="${esc(t('value_example'))}"` : '')}`);
  }
  const changed = key => { report = null; level = 0; focus = key; render(); };

  function open(key) {
    if (key.endsWith('+')) { add(key.slice(5, -1)); return; }
    if (python && rowOf(key)) { popup(key, pythonForm(key, rowOf(key))); return; }
    openC(key);
  }

  function openC(key) {
    const row = rowOf(key), chip = (value, text) => `<button type="button" data-set="${esc(value)}"${answers[key] === value ? ' aria-pressed="true"' : ''}>${esc(text)}</button>`;
    if (!row) return;
    let html = `<p>${esc(t(row.kind === 'pointer' ? 'arrow_of' : 'value_of', { name: row.label }))}</p>`;
    if (row.kind === 'pointer') {
      const type = question.after.nodes.get(key).type, places = [];
      for (const p of [question.after, question.before]) for (const [k, node] of p.nodes) if (k !== key) { const name = p.fullName(k, row.place), text = `-> ${name}`; if (!places.some(([v]) => v === text) && type.replace(/\s*\*$/, '') === node.type) places.push([text, name]); }
      for (const [k] of question.after.addresses) if (/\|heap#\d+$/.test(k)) { const name = k.slice(5); if (!places.some(([v]) => v === `-> ${name}`)) places.push([`-> ${name}`, name]); }
      const now = row.before, further = /^-> .*\]$/.test(now) ? chip(`${now} + 1 bytes`, `${now.slice(3)} + ${t('one_byte')}`) : '';
      html += `<div class="chips">${places.slice(0, 24).map(([v, text]) => chip(v, `→ ${text}`)).join('')}${further}</div><div class="chips">${chip('NULL', t('to_null'))}${chip('?', t('not_set'))}${chip('freed', t('to_freed'))}${chip('outside', t('outside_box'))}${chip('copy', t('to_copy'))}</div>`;
    } else html += `<form><input id="cell-value" aria-label="${esc(t('value_of', { name: row.label }))}" value="${esc(answers[key] === '?' ? '' : answers[key])}" ${row.kind === 'char' ? '' : 'inputmode="text"'} autocomplete="off"><button class="main">${t('set')}</button></form><div class="chips">${chip('?', t('not_set'))}</div>`;
    popup(key, html);
  }

  function popup(key, html) {
    const pop = root.querySelector('.pop'), cell = root.querySelector(`[data-key="${CSS.escape(key)}"] rect`);
    pop.innerHTML = `${html}<p class="bad" role="alert"></p><button type="button" class="plain" data-close>${t('close')}</button>`;
    pop.hidden = false; pop.dataset.key = key;
    const a = cell.getBoundingClientRect(), base = root.getBoundingClientRect();
    pop.style.left = `${Math.max(0, Math.min(a.left - base.left, base.width - pop.offsetWidth))}px`;
    pop.style.top = `${a.bottom - base.top + 8}px`;
    (pop.querySelector('input') || pop.querySelector('button')).focus();
    pop.querySelector('input')?.select();
  }
  const close = () => { const pop = root.querySelector('.pop'); if (pop && !pop.hidden) { pop.hidden = true; root.querySelector(`[data-key="${CSS.escape(pop.dataset.key)}"]`)?.focus(); } };

  function runCheck() {
    report = check(question, answers);
    drew = report.correct ? null : codeForPicture(question, report.predicted);
    if (first) { first = false; onFirst?.(report); }
    render();
  }

  // ----- events -----
  const control = new AbortController(), on = (type, f) => root.addEventListener(type, f, { signal: control.signal });
  on('click', e => {
    const b = e.target.closest('button');
    if (b?.dataset.set !== undefined) { set(root.querySelector('.pop').dataset.key, b.dataset.set); return; }
    if (b?.dataset.remove !== undefined) { answers = removePlace(root.querySelector('.pop').dataset.key, answers); changed(null); return; }
    if (b?.dataset.close !== undefined) { close(); return; }
    switch (b?.dataset.do) {
      case 'check': runCheck(); break;
      case 'hint': level = Math.min(2, level + 1); render(); break;
      case 'show': level = 3; render(); break;
      case 'reset': answers = start(); report = null; level = 0; render(); break;
      case 'stop': case 'next': onDone(b.dataset.do); break;
      default: if (!e.target.closest('.pop, .editable .box[data-key]')) close();      // a click on a box has just opened it
    }
  });
  on('submit', e => { e.preventDefault(); const pop = e.target.closest('.pop'), key = pop.dataset.key, row = rowOf(key); let v = pop.querySelector('input').value.trim(); if (key.endsWith('+')) { const label = key.slice(5, -1); try { const place = newPlace(blocks.find(b => b.label === label), v, answers); answers = { ...answers, [place]: '' }; changed(place); open(place); } catch (x) { if (!x.code) throw x; pop.querySelector('.bad').textContent = t(`a_${x.code}`, { word: v }); } return; } if (row.kind === 'char' && [...v].length === 1) v = showChar(v.codePointAt(0)); const wrong = set(key, v); if (wrong) pop.querySelector('.bad').textContent = wrong; });
  on('keydown', e => {
    if (e.key === 'Escape') close();
    const cell = e.target.closest?.('.editable .box[data-key]');
    if (cell && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(cell.dataset.key); }
  });

  let drag = null;
  on('pointerdown', e => {
    const cell = e.target.closest('.editable .box[data-key]');
    if (!cell || !(rowOf(cell.dataset.key) || cell.dataset.key.endsWith('+')) || e.button) return;
    drag = { key: cell.dataset.key, pointer: python ? !cell.dataset.key.endsWith('+') : rowOf(cell.dataset.key).kind === 'pointer', x: e.clientX, y: e.clientY, svg: cell.ownerSVGElement, moved: false };
    if (drag.pointer) { e.preventDefault(); cell.focus({ preventScroll: true }); }
  });
  const point = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(drag.svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  /** The Python object under the pen: its panel, or any box inside it. */
  const objectAt = aim => aim?.dataset.object ?? (aim?.dataset.key && objectOf(aim.dataset.key));
  const under = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.editable .box');
  addEventListener('pointermove', e => {
    if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)) return;
    drag.moved = true;
    if (!drag.pointer) return;
    const r = drag.svg.querySelector(`[data-key="${CSS.escape(drag.key)}"] rect`).getBBox(), from = [r.x + r.width / 2, r.y + r.height / 2], to = point(e);
    let line = drag.svg.querySelector('.dragging');
    if (!line) { line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('class', 'arrow dragging'); line.setAttribute('marker-end', `url(#${drag.svg.querySelector('marker:last-of-type').id})`); drag.svg.append(line); }
    line.setAttribute('d', `M${from}L${to}`);
    drag.svg.querySelectorAll('.aim').forEach(x => x.classList.remove('aim'));
    const aim = under(e); if (python) { const o = objectAt(aim); if (o) drag.svg.querySelector(`[data-object="${CSS.escape(o)}"]`).classList.add('aim'); return; }
    if (aim && (aim.dataset.key || aim.dataset.drop) && aim.dataset.key !== drag.key) aim.classList.add('aim');
  }, { signal: control.signal });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag, aim = under(e); drag = null;
    if (!d.moved) { open(d.key); return; }
    if (!d.pointer) return;
    if (python) { const o = objectAt(aim); if (o && !(aim.dataset.key === d.key)) set(d.key, o.startsWith('new#') ? 'new' : `-> ${o}`); else render(); return; }
    const row = rowOf(d.key), key = aim?.dataset.key;
    let name = null;
    if (key && key !== d.key) name = (question.after.nodes.has(key) ? question.after : question.before).fullName(key, row.place);
    else if (aim?.dataset.drop) { const y = aim.querySelector('rect').getBBox().y, blocks = [...d.svg.querySelectorAll('[data-drop]')].sort((a, b) => a.querySelector('rect').getBBox().y - b.querySelector('rect').getBBox().y); const untyped = question.result.steps[question.end].heap.filter(b => !b.freed && !b.elements.length); name = untyped[blocks.findIndex(b => b.querySelector('rect').getBBox().y === y)]?.label; }
    if (name) set(d.key, `-> ${name}`); else render();
  }, { signal: control.signal });
  addEventListener('pointercancel', () => { if (drag) { drag = null; render(); } }, { signal: control.signal });

  render();
  return { redraw: render, destroy() { control.abort(); root.innerHTML = ''; } };
}
