// A small code editor: a text box with coloured text behind it.
import { esc } from './diagram.js';
import { codeLanguage, t } from '../core/i18n.js';
import { accept } from '../core/guide.js';

const WORDS = /(\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#.*$)|\b(\d[\w.]*)\b|\b(int|char|float|double|void|long|short|unsigned|signed|struct|union|enum|typedef|const|static|if|else|for|while|do|switch|case|default|break|continue|return|sizeof|bool)\b/gm;
const PYTHON = /(#.*)|([fFrR]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(^[ \t]*@.*$)|\b(\d[\w.]*)\b|\b(False|None|True|and|as|assert|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b/gm;
const CLASSES = ['c-note', 'c-text', 'c-pre', 'c-num', 'c-word'];

export function colour(source) {
  let out = '', at = 0;
  for (const m of source.matchAll(codeLanguage() === 'python' ? PYTHON : WORDS)) { out += esc(source.slice(at, m.index)) + `<span class="${CLASSES[m.slice(1).findIndex(Boolean)]}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + esc(source.slice(at));
}

/** Code as numbered lines. marks: Map line -> class */
export function listing(source, marks = new Map()) {
  if (codeLanguage() === 'python') return pythonListing(source, marks);
  let open = false;                                // keeps /* long comments */ coloured on every line
  return source.replace(/\n$/, '').split('\n').map((l, i) => {
    const html = open && !l.includes('*/') ? `<span class="c-note">${esc(l)}</span>` : colour(l);
    if (l.includes('/*')) open = !l.includes('*/', l.indexOf('/*')); else if (l.includes('*/')) open = false;
    return `<span class="line ${marks.get(i + 1) || ''}"><i>${i + 1}</i>${html || ' '}\n</span>`;
  }).join('');
}

/** Python texts in three quotes can go over several lines, so the whole source is coloured first. */
function pythonListing(source, marks) {
  let open = '';
  return colour(source.replace(/\n$/, '')).split('\n').map((l, i) => {
    const html = open + l, tags = html.match(/<span class="[\w-]+">|<\/span>/g) || [];
    open = tags.length && tags.at(-1) !== '</span>' ? tags.at(-1) : '';
    return `<span class="line ${marks.get(i + 1) || ''}"><i>${i + 1}</i>${html || ' '}${open && '</span>'}\n</span>`;
  }).join('');
}

export function makeEditor(root, { label, onChange, onLine, suggest = () => null }) {
  root.innerHTML = '<div class="editor"><pre aria-hidden="true"></pre><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-autocomplete="list" aria-controls="guide-list"></textarea></div><div id="guide-list" class="guide" role="listbox" hidden></div>';
  const pre = root.querySelector('pre'), area = root.querySelector('textarea');
  let marks = new Map();
  area.setAttribute('aria-label', label);
  const paint = () => { pre.innerHTML = listing(area.value + (area.value.endsWith('\n') ? ' ' : ''), marks); area.style.height = 'auto'; area.style.height = `${pre.offsetHeight}px`; area.style.width = 'auto'; area.style.width = `${Math.max(pre.scrollWidth, root.clientWidth)}px`; };
  area.addEventListener('input', () => { paint(); onChange(area.value); if (busy) close(); else offer(); });

  // ----- the guide: a list under the cursor, as in VS Code -----
  const list = root.querySelector('.guide');
  let found = null, chosen = -1, busy = false;
  const close = () => { found = null; chosen = -1; list.hidden = true; area.removeAttribute('aria-activedescendant'); };
  const pick = i => {
    chosen = i;
    [...list.children].forEach((e, n) => e.setAttribute('aria-selected', n === i));
    if (i < 0) { area.removeAttribute('aria-activedescendant'); return; }
    const e = list.children[i]; area.setAttribute('aria-activedescendant', e.id);
    if (e.offsetTop < list.scrollTop) list.scrollTop = e.offsetTop; else if (e.offsetTop + e.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = e.offsetTop + e.offsetHeight - list.clientHeight;
  };
  function offer(asked = false) {
    const s = area.selectionStart, g = s === area.selectionEnd ? suggest(area.value, s) : null;
    if (!g) { close(); return; }
    found = { ...g, at: s };
    list.setAttribute('aria-label', t('guide_list'));
    list.innerHTML = g.items.map((x, i) => `<div role="option" id="guide-${i}" data-kind="${x.kind}"><code>${colour(x.show)}</code><small>${esc(x.note)}</small></div>`).join('');
    list.hidden = false; list.scrollTop = 0;
    const box = root.firstChild, style = getComputedStyle(area), pen = document.createElement('canvas').getContext('2d'); pen.font = `${style.fontSize} ${style.fontFamily}`;
    const before = area.value.slice(0, g.from).split('\n'), x = 52 + pen.measureText(before.at(-1).replace(/\t/g, '    ')).width - box.scrollLeft, y = 8 + 26 * before.length - box.scrollTop;
    list.style.left = `${Math.max(0, Math.min(x, root.clientWidth - list.offsetWidth))}px`;
    const room = innerHeight - root.getBoundingClientRect().top - y, above = room < list.offsetHeight + 8 && root.getBoundingClientRect().top + y - 26 > list.offsetHeight;
    list.style.top = `${above ? y - 26 - list.offsetHeight - 2 : y + 2}px`;
    pick(g.typed.trim() || asked ? 0 : -1);                                  // on an empty line Enter still makes a new line
  }
  function use(i) {
    const a = accept(area.value, found.at, found, found.items[i]);
    area.focus(); area.setSelectionRange(a.from, found.at);
    busy = true; insert(a.text); busy = false;
    area.setSelectionRange(a.caret, a.caret); close();
  }
  list.addEventListener('mousedown', e => e.preventDefault());               // the cursor stays in the code
  list.addEventListener('click', e => { const o = e.target.closest('[role=option]'); if (o) use([...list.children].indexOf(o)); });
  area.addEventListener('blur', close);
  root.firstChild.addEventListener('scroll', () => { if (found) close(); });
  area.addEventListener('keydown', e => {
    if (e.key === ' ' && e.ctrlKey) { e.preventDefault(); offer(true); return; }
    if (found) {
      const n = found.items.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick(e.key === 'ArrowDown' ? (chosen + 1) % n : chosen <= 0 ? n - 1 : chosen - 1); return; }
      if ((e.key === 'Enter' || e.key === 'Tab') && chosen >= 0 && !e.shiftKey) { e.preventDefault(); use(chosen); return; }
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) close();
    }
    const { selectionStart: s, selectionEnd: end, value } = area;
    if (e.key === 'Tab' && !e.shiftKey && !area.dataset.leave) { e.preventDefault(); insert('    '); }
    else if (e.key === 'Escape') { area.dataset.leave = '1'; return; }         // Escape, then Tab, leaves the editor
    else if (e.key === 'Enter' && s === end) { e.preventDefault(); const before = value.slice(value.lastIndexOf('\n', s - 1) + 1, s); insert('\n' + /^\s*/.exec(before)[0] + ((codeLanguage() === 'python' ? /:\s*(#.*)?$/ : /\{\s*$/).test(before) ? '    ' : '')); }
    else if (e.key === 'Backspace' && codeLanguage() === 'python' && s === end && /(^|\n)(?: {4})+$/.test(value.slice(0, s))) { e.preventDefault(); area.setSelectionRange(s - 4, s); if (!document.execCommand('delete')) insert(''); }
    else if (e.key === '}' && codeLanguage() === 'c' && /(^|\n) {4,}$/.test(value.slice(0, s))) { e.preventDefault(); area.setSelectionRange(s - 4, end); insert('}'); }
    delete area.dataset.leave;
  });
  const insert = text => { if (!document.execCommand('insertText', false, text)) { area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); } };
  area.addEventListener('click', () => { close(); }); area.addEventListener('click', () => onLine?.(area.value.slice(0, area.selectionStart).split('\n').length));
  return {
    get value() { return area.value; },
    set value(v) { area.value = v; paint(); },
    mark(next, follow) {
      marks = next; paint();
      const now = pre.querySelector('.now'), box = root.firstChild;
      if (follow && now) { const y = now.offsetTop; if (y < box.scrollTop + 20 || y > box.scrollTop + box.clientHeight - 50) box.scrollTop = y - box.clientHeight / 2; }
    },
    label(text) { area.setAttribute('aria-label', text); },
    /** Writes the new program as one small change, so that Ctrl+Z takes it back. */
    change(next) {
      const old = area.value; if (next === old) return;
      let a = 0, b = 0; while (a < old.length && a < next.length && old[a] === next[a]) a++; while (b < old.length - a && b < next.length - a && old.at(-1 - b) === next.at(-1 - b)) b++;
      area.focus({ preventScroll: true }); area.setSelectionRange(a, old.length - b); busy = true; if (a === next.length - b) { if (!document.execCommand('delete')) insert(''); } else insert(next.slice(a, next.length - b)); busy = false;
    },
    offer() { area.focus(); offer(true); }, close,
  };
}
