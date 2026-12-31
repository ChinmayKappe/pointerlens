// Practice: draw the memory for a line, or write the line for a picture.
import { makeTask, nextIdea, nextMode, ideasOf } from '../core/practice.js';
import { checkLine } from '../core/whatif.js';
import { makeCode } from '../core/classcode.js';
import { t, problemText, codeLanguage } from '../core/i18n.js';
import { diagram, esc } from './diagram.js';
import { colour, listing } from './editor.js';
import { makeBoard } from './board.js';
import { count, copy, load, save } from './store.js';

const $ = id => document.getElementById(id);

export function makePractice() {
  let task = null, board = null, answered = false, state = null;

  function next(idea = null) {
    const record = load('record', {});
    idea ||= nextIdea(record, Math.random, task?.idea, ideasOf(codeLanguage()));
    task = makeTask(idea, nextMode(idea, record));
    answered = false; state = null; show();
  }
  function done(right) { if (answered) return; answered = true; count(task.idea, right); progress(); }

  function show() {
    board?.destroy(); board = null;
    const write = task.mode === 'write', lines = task.source.split('\n');
    if (write) lines[task.line - 1] = `${/^\s*/.exec(lines[task.line - 1])[0]}____${codeLanguage() === 'c' ? ';' : ''}`;
    $('task').innerHTML = `<div class="paper-code"><h2>${t(write ? 'task_write' : 'task_draw')}</h2><pre class="listing" tabindex="0">${listing(lines.join('\n'), new Map([[task.line, 'now']]))}</pre></div><div id="work"></div>`;
    if (!write) { board = makeBoard($('work'), task.question, { onFirst: r => done(r.correct), onDone: () => next(), nextLabel: () => t('another') }); return; }
    const { steps } = task.result, { index, end } = task.question, all = $('work').clientWidth, room = all > 650 ? all / 2 - 24 : all - 30;
    $('work').innerHTML = `<div class="pair"><figure><figcaption>${t('before')}</figcaption>${diagram(steps[index], { room, label: t('before') })}</figure><figure><figcaption>${t('after')}</figcaption>${diagram(steps[end], { room, previous: steps[index], label: t('after') })}</figure></div><form id="write"><label for="line">${t('your_code')}</label><div class="row"><input id="line" class="code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="main">${t('try_line')}</button></div></form><div id="verdict" aria-live="polite"></div>`;
    $('line').value = state?.code || '';
    $('write').onsubmit = e => { e.preventDefault(); state = { code: $('line').value, ...checkLine(task.question, $('line').value) }; if (!state.empty && !state.tooMuch && !state.error) done(state.ok); verdict(); };
    if (state) verdict();
  }

  function verdict() {
    const s = state, again = `<button type="button" data-show>${t('show')}</button>`;
    let html;
    if (s.ok) html = `<p class="good">${t('write_right')}</p>`;
    else if (s.empty || s.tooMuch) html = `<p class="bad">${t(s.empty ? 'write_empty' : 'write_much')}</p>`;
    else if (s.error) html = `<p class="bad">${esc(s.error.message)}</p>`;
    else if (s.crashed) html = `<p class="bad">${t('write_crash')}</p>${s.crashed.kind ? `<p>${esc(problemText(s.crashed))}</p>` : ''}`;
    else html = `<p class="bad">${t('write_wrong')}</p>${diagram(s.step, { previous: task.result.steps[task.question.index] })}`;
    if (s.shown) html += `<p>${t('shown_answer')} <code>${colour(task.question.source)}</code></p>`;
    $('verdict').innerHTML = `${html}<div class="row">${s.ok || s.shown ? `<button type="button" class="main" data-next>${t('another')}</button>` : again}</div>`;
    $('verdict').onclick = e => { if (e.target.dataset.next !== undefined) next(); if (e.target.dataset.show !== undefined) { state.shown = true; verdict(); } };
  }

  function progress() {
    const record = load('record', {});
    $('progress').innerHTML = ideasOf(codeLanguage()).map(id => {
      const { right = 0, wrong = 0 } = record[id] || {}, all = right + wrong;
      return `<li><button type="button" data-idea="${id}"><span>${esc(t(id))}</span><span class="bar" aria-hidden="true"><i style="width:${all ? (100 * right) / all : 0}%"></i></span><small>${all ? t('right_of', { right, all }) : t('not_tried')}</small></button></li>`;
    }).join('');
    let id = load('id', null);
    if (!id) { id = Math.random().toString(36).slice(2, 8).padEnd(6, 'x'); save('id', id); }
    $('my-code').value = makeCode(record, id);
  }
  $('progress').onclick = e => { const b = e.target.closest('button'); if (b) { next(b.dataset.idea); $('task').scrollIntoView({ block: 'start' }); } };
  $('clear').onclick = () => { save('record', {}); progress(); };
  $('copy-code').onclick = async () => { const ok = await copy($('my-code').value); if (!ok) $('my-code').select(); $('copy-code').textContent = t(ok ? 'copied' : 'copy_failed'); setTimeout(() => { $('copy-code').textContent = t('copy'); }, 2000); };
  next();
  return { translate() { show(); progress(); }, refresh: progress, codeChanged() { task = null; next(); progress(); } };
}
