import { setLanguage, getLanguage, setCodeLanguage, codeLanguage, t } from '../core/i18n.js';
import { makeLab } from './lab.js';
import { makePractice } from './practice.js';
import { makeTeacher } from './teacher.js';
import { load, save, saveFile } from './store.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const code = window.acquireVsCodeApi?.(), framed = window.top !== window;
const TABS = ['lab', 'practice', 'class', 'get'];

const words = () => {
  root.lang = getLanguage();
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-code]').forEach(e => { e.setAttribute('aria-pressed', e.dataset.code === codeLanguage()); });
  document.querySelectorAll('[data-label]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.label)); });
};

if (code) {
  // Inside VS Code: only the memory pane. The code stays in the real editor.
  document.body.classList.add('embedded');
  setLanguage(document.body.dataset.language || 'en'); words();
  const lab = makeLab({ post: m => code.postMessage(m) });
  addEventListener('message', ({ data }) => { if (data.type === 'code') { if (data.language !== codeLanguage()) { setCodeLanguage(data.language); words(); lab.translate(); } lab.open(data.source); } else if (data.type === 'line') lab.goLine(data.line); else if (data.type === 'language') { setLanguage(data.language); words(); lab.translate(); } });
  code.postMessage({ type: 'ready' });
} else {
  setLanguage(load('language', 'en')); setCodeLanguage(load('code', 'c')); $('language').value = getLanguage(); words();
  const setCode = l => { if (l === codeLanguage()) return; setCodeLanguage(l); save('code', l); words(); for (const p of Object.values(parts)) (p.codeChanged || p.translate)(); };
  document.querySelectorAll('[data-code]').forEach(b => { b.onclick = () => setCode(b.dataset.code); });
  const parts = { lab: makeLab({ setCode }) }, makers = { practice: makePractice, class: makeTeacher };
  const open = () => {
    const wanted = location.hash.slice(1), name = TABS.includes(wanted) ? wanted : 'lab';
    for (const id of TABS) { $(id).hidden = id !== name; document.querySelector(`nav a[href="#${id}"]`).toggleAttribute('aria-current', id === name); }
    if (makers[name]) { parts[name] ||= makers[name](); parts[name].refresh?.(); }
  };
  addEventListener('hashchange', () => { open(); scrollTo(0, 0); }); open();
  $('language').onchange = e => { setLanguage(e.target.value); save('language', e.target.value); words(); for (const p of Object.values(parts)) p.translate(); };

  // Downloads work on the website and in the offline file, but not inside a frame.
  document.body.classList.toggle('framed', framed);
  const built = root.dataset.site === 'true';
  $('get-ext').hidden = framed || !built; $('get-ext-where').hidden = !$('get-ext').hidden;
  $('get-file').hidden = framed; $('get-file-where').hidden = !framed;
  $('get-file').onclick = async () => {
    if (built) { try { const r = await fetch('pointerlens.html'); if (r.ok) { saveFile('pointerlens.html', await r.blob()); return; } } catch { /* offline: save this page itself */ } }
    saveFile('pointerlens.html', new Blob([window.PAGE], { type: 'text/html' }));
  };
  if (built && 'serviceWorker' in navigator && location.protocol !== 'file:' && !framed) navigator.serviceWorker.register('sw.js').catch(() => {});
  let install = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; $('install').hidden = false; });
  $('install').onclick = async () => { install?.prompt(); await install?.userChoice; $('install').hidden = true; };
}
