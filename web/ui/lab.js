// The lab: editor, stepping, memory picture, problems and the drawing board.
import { trace } from '../core/run.js';
import { makeQuestion } from '../core/compare.js';
import { didYouMean, applyFixes, changed } from '../core/fix.js';
import { guide } from '../core/guide.js';
import { story } from '../core/story.js';
import { t, problemText, warningText, codeLanguage } from '../core/i18n.js';
import { SAMPLES } from './samples.js';
import { diagram, esc } from './diagram.js';
import { colour, makeEditor } from './editor.js';
import { makeBoard } from './board.js';
import { count, load, save } from './store.js';

const $ = id => document.getElementById(id);

/** Each programming language keeps its own program. */
function restore() {
  const key = codeLanguage(), all = load('lab', {}), first = SAMPLES.find(s => (s.language || 'c') === key), old = all[key] ?? (key === 'c' && all.source !== undefined ? all : {});
  return { source: old.source ?? first.source, stdin: old.stdin ?? '', sample: old.sample ?? first.id };
}

export function makeLab({ post = null, setCode } = {}) {
  const embedded = !!post;
  let { source, stdin, sample } = embedded ? { source: '', stdin: '', sample: '' } : restore();
  let result = null, at = 0, board = null, addresses = false, help = null, thinking = null, timer = null, playing = null, file = null, told = null;

  const editor = embedded ? null : makeEditor($('editor'), { label: t('own'), onChange: v => { source = v; sample = ''; $('sample').value = ''; stopFollowing(); later(); }, onLine: line => { if (board || !result?.steps.length) return; const i = nearest(line); if (i >= 0) { at = i; show(false); } }, suggest: (code, place) => ($('guide').checked ? guide(code, place, codeLanguage()) : null) });
  const later = () => { clearTimeout(timer); timer = setTimeout(() => run(true), 350); };
  const nearest = line => { const { steps } = result; for (let d = 0; d < steps.length; d++) for (const i of [at + d, at - d]) if (steps[i]?.line === line && steps[i].event === 'line') return i; return -1; };

  function run(keep = false) {
    const place = result?.steps[at], options = { stdin, stdinClosed: false };
    result = trace(source, options, codeLanguage());
    result.options = options;
    stopDrawing(false); stopPlaying(); findFixes(keep);
    if (!keep || !result.steps.length) at = 0;
    else { at = Math.min(at, result.steps.length - 1); if (place?.line && result.steps[at].line !== place.line) { const i = nearest(place.line); if (i >= 0) at = i; } }
    if (!embedded) { const all = load('lab', {}); delete all.source; delete all.stdin; delete all.sample; save('lab', { ...all, [codeLanguage()]: { source, stdin, sample } }); }
    show();
    post?.({ type: 'problems', warnings: result.warnings.map(w => ({ line: w.line, text: warningText(w) })), error: result.error || null, problems: result.problems.map(p => ({ line: p.line, text: problemText(p), story: story(result, p).filter(e => e.line).map(e => ({ line: e.line, text: t(`e_${e.role}`) })) })) });
  }

  // ----- did you mean this line? -----
  function findFixes(typing) {
    clearTimeout(thinking); help = null; showFixes();
    if (!source.trim() || !(result.error || result.problems.length || result.warnings.length)) return;
    thinking = setTimeout(() => { help = didYouMean(source, { stdin, stdinClosed: false }, codeLanguage()); showFixes(); }, typing ? 500 : 60);
  }
  function showFixes() {
    const box = $('fixes'), fixes = help?.fixes || [], n = fixes.length, mine = !file;
    box.hidden = !n;
    if (!n) { box.innerHTML = ''; return; }
    const mark = (text, from, to) => `${esc(text.slice(0, from))}${to > from ? `<mark>${esc(text.slice(from, to))}</mark>` : ''}${esc(text.slice(to))}`, trim = s => s.trim();
    const why = f => (f.error ? f.error.message : f.problem ? problemText(f.problem) : warningText(f.warning));
    const cards = fixes.map((f, i) => {
      const shift = f.insert || !trim(f.after) || /^\s*/.exec(f.before)[0] === /^\s*/.exec(f.after)[0], old = shift ? trim(f.before) : f.before.trimEnd(), next = shift ? trim(f.after) : f.after.trimEnd(), [s, a, b] = changed(old, next);
      const spaces = x => (shift ? x : x.replace(/^ +/, y => '·'.repeat(y.length)));
      const line = (key, html, cls) => `<div class="${cls}"><dt>${t(key)}</dt><dd><code>${html}</code></dd></div>`;
      const good = (text, k) => `<div class="try">${f.insert ? line('fix_add', mark(text, 0, text.length), 'new') : trim(text) ? line(k ? 'fix_or' : 'fix_maybe', k ? mark(text, changed(old, text)[0], changed(old, text)[2]) : mark(spaces(text), s, b), 'new') : `<div class="new"><dt>${t('fix_remove')}</dt></div>`}${mine ? `<button type="button" data-fix="${i}" data-other="${k}">${t(trim(text) ? 'fix_use' : 'fix_remove_go')}</button>` : ''}</div>`;
      return `<li><p><b>${t('at_line', { line: f.line })}</b>${i || n > 1 ? ` ${esc(why(f))}` : ''}</p><dl>${f.insert ? '' : line('fix_yours', mark(spaces(old), s, a), 'old')}${good(next, 0)}${f.other ? good(trim(f.other), 1) : ''}</dl></li>`;
    });
    const left = help.left && (help.left.line || help.left.problem?.line);
    box.innerHTML = `<h3>${t(n > 1 ? 'fix_titles' : 'fix_title')}</h3><ol>${cards.join('')}</ol><div class="row">${n > 1 && mine ? `<button type="button" class="main" data-fix="all">${t('fix_all', { n })}</button>` : ''}<p class="quiet">${help.runs ? t(n > 1 ? 'fix_runs_all' : 'fix_runs') : t('fix_left', { line: left })}</p></div>`;
  }
  $('fixes').onclick = e => {
    const b = e.target.closest('[data-fix]'); if (!b) return;
    const all = b.dataset.fix === 'all', some = all ? help.fixes : [help.fixes[Number(b.dataset.fix)]], fixes = some.map(f => (b.dataset.other === '1' ? { ...f, after: f.other } : f));
    if (embedded) post({ type: 'use', source, next: applyFixes(source, fixes) }); else editor.change(applyFixes(source, fixes));
  };

  function status(step) {
    if (step.event === 'exit') return t('ended');
    if (step.event === 'crash') return t('stopped', { line: step.line });
    if (step.event === 'needs_input') return t('needs_input');
    if (step.event === 'time_limit') return t('limit_time');
    if (at === result.steps.length - 1 && result.status === 'step_limit') return t('limit_steps', { n: result.steps.length });
    return t('about_to', { line: step.line });
  }

  function show(follow = true) {
    const { steps, problems, error } = result, step = steps[at], marks = new Map();
    for (const w of result.warnings) marks.set(w.line, 'warned');
    for (const p of problems) if (p.line) marks.set(p.line, 'wrong');
    if (error) marks.set(error.line, 'wrong');
    if (step?.line) marks.set(step.line, `${marks.get(step.line) || ''} now`);
    editor?.mark(marks, follow);
    if (told !== step?.line) post?.({ type: 'line', line: told = step?.line ?? null });
    $('controls').hidden = !steps.length;
    if (!steps.length) {
      $('status').textContent = t('cannot_run_title');
      $('memory').innerHTML = source.trim() || !embedded ? `<p class="bad big">${esc(t('cannot_run', { line: error.line, message: error.message }))}</p>` : `<p class="quiet">${t('follow_none')}</p>`;
      $('problems').innerHTML = $('printed').innerHTML = '';
      return;
    }
    const question = step.event === 'line' ? makeQuestion(result, at) : null;
    $('status').innerHTML = `${esc(status(step))}${step.event === 'line' ? ` <code>${colour(result.source[step.line - 1].trim())}</code>` : ''}`;
    $('slider').max = steps.length - 1; $('slider').value = at;
    $('slider').setAttribute('aria-valuetext', t('step', { n: at + 1, all: steps.length }));
    $('count').textContent = `${at + 1} / ${steps.length}`;
    $('prev').disabled = $('first').disabled = at === 0; $('next').disabled = $('last').disabled = at === steps.length - 1;
    $('draw').disabled = !question || !question.rows.length; $('draw').title = $('draw').disabled ? t('cannot_draw') : '';
    $('play').textContent = t(playing ? 'pause' : 'play');
    if (!board) $('memory').innerHTML = diagram(step, { previous: steps[at - 1], addresses, room: $('memory').clientWidth - 26 });
    $('printed').innerHTML = `<h3>${t('output')}</h3>${step.output ? `<pre tabindex="0">${esc(step.output)}</pre>` : `<p class="quiet">${t('nothing_printed')}</p>`}`;
    const notes = result.warnings.map(w => `<li><button type="button" class="where" data-line="${w.line}">${t('at_line', { line: w.line })}</button> ${esc(warningText(w))}</li>`);
    $('problems').innerHTML = problems.length || notes.length ? `<h3>${t(problems.length > 1 ? 'problems' : 'problem')}</h3>${problems.map(p => {
      const events = story(result, p);
      return `<div class="fault"><p>${esc(problemText(p))}</p><ol class="story" aria-label="${t('trace_back')}">${events.map(e => `<li><button type="button" data-step="${e.step}"${e.step === at ? ' aria-current="step"' : ''}><b>${e.line ? t('at_line', { line: e.line }) : t('at_end')}</b> ${t(`e_${e.role}`)}</button></li>`).join('')}</ol></div>`;
    }).join('')}${notes.length ? `<ul class="notes">${notes.join('')}</ul>` : ''}` : `<p class="quiet">${t('no_problems')}</p>`;
  }

  const go = i => { stopDrawing(false); at = Math.max(0, Math.min(result.steps.length - 1, i)); show(); };
  const stopPlaying = () => { clearInterval(playing); playing = null; $('play').textContent = t('play'); };
  function stopDrawing(redraw = true) { if (!board) return; board.destroy(); board = null; document.body.classList.remove('drawing'); if (redraw) show(); }

  function draw() {
    const question = makeQuestion(result, at);
    if (!question) return;
    stopPlaying();
    document.body.classList.add('drawing');
    board = makeBoard($('memory'), question, {
      nextLabel: () => t('go_on'), stopLabel: () => t('cancel'),
      onFirst: report => { if (report.misconception) count(report.misconception.id, false); },
      onDone: how => { stopDrawing(false); if (how === 'next') at = question.end; show(); $(how === 'next' ? 'next' : 'draw').focus(); },
    });
  }

  $('prev').onclick = () => { stopPlaying(); go(at - 1); };
  $('next').onclick = () => { stopPlaying(); go(at + 1); };
  $('first').onclick = () => { stopPlaying(); go(0); };
  $('last').onclick = () => { stopPlaying(); go(1e9); };
  $('slider').oninput = e => { stopPlaying(); go(Number(e.target.value)); };
  $('play').onclick = () => { if (playing) { stopPlaying(); return; } if (at === result.steps.length - 1) go(0); playing = setInterval(() => { if (at >= result.steps.length - 1) stopPlaying(); else go(at + 1); }, 900); $('play').textContent = t('pause'); };
  $('draw').onclick = draw;
  $('addresses').onchange = e => { addresses = e.target.checked; if (!board) show(); };
  $('problems').onclick = e => { const b = e.target.closest('button'); if (!b) return; stopPlaying(); if (b.dataset.step) go(Number(b.dataset.step)); else { const i = nearest(Number(b.dataset.line)); if (i >= 0) go(i); } };
  $('lab').addEventListener('keydown', e => { if (e.target.matches('textarea,input,select') || board) return; if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); });

  // ----- samples, input, and following a file from any other editor -----
  function stopFollowing() { if (!file) return; clearInterval(file.timer); file = null; showFollow(); }
  function showFollow() {
    $('follow').hidden = !window.showOpenFilePicker || window.top !== window;
    $('follow').textContent = t(file ? 'unfollow' : 'follow');
    $('followed').textContent = file ? t('following', { name: file.name }) : '';
  }
  if (!embedded) {
    $('guide').checked = load('guide', false);
    $('guide').onchange = e => { save('guide', e.target.checked); if (e.target.checked) editor.offer(); else editor.close(); };
    editor.value = source;
    $('sample').onchange = e => { const s = SAMPLES.find(x => x.id === e.target.value); if (!s) return; stopFollowing(); sample = s.id; source = s.source; stdin = s.stdin || ''; $('stdin').value = stdin; editor.value = source; run(); };
    $('stdin').value = stdin;
    $('stdin').oninput = e => { stdin = e.target.value; later(); };
    $('follow').onclick = async () => {
      if (file) { stopFollowing(); return; }
      let handle;
      try { [handle] = await window.showOpenFilePicker({ types: [{ description: 'C, Python', accept: { 'text/x-c': ['.c', '.h', '.cpp'], 'text/x-python': ['.py'] } }] }); } catch { return; }
      setCode(/\.py$/i.test(handle.name) ? 'python' : 'c');
      const read = async () => { const f = await handle.getFile(); if (f.lastModified === file.time) return; file.time = f.lastModified; source = (await f.text()).replace(/\r\n?/g, '\n'); sample = ''; $('sample').value = ''; editor.value = source; run(true); };
      file = { name: handle.name, time: 0, timer: setInterval(() => read().catch(stopFollowing), 700) };
      showFollow(); await read();
    };
  }

  function translate() {
    if (!embedded) {
      $('sample').innerHTML = `<option value="">${t('own')}</option>${SAMPLES.filter(s => (s.language || 'c') === codeLanguage()).map(s => `<option value="${s.id}">${esc(s.title)}</option>`).join('')}`;
      $('sample').value = sample; editor.label(t('own')); showFollow();
    }
    if (result) { show(false); showFixes(); board?.redraw(); }
  }
  let width = 0;
  new ResizeObserver(() => { const w = $('memory').clientWidth; if (w && w !== width) { width = w; if (!board && result) show(false); } }).observe($('memory'));
  translate(); run();
  function codeChanged() {
    if (embedded) return;
    stopFollowing(); ({ source, stdin, sample } = restore());
    editor.value = source; $('stdin').value = stdin; result = null; translate(); run();
  }
  return { translate, codeChanged, open(code) { source = code; run(true); }, goLine(line) { if (!board && result?.steps.length) { const i = nearest(line); if (i >= 0 && result.steps[at].line !== line) { at = i; show(false); } } }, load(code) { source = code; sample = ''; $('sample').value = ''; editor.value = code; run(); } };
}
