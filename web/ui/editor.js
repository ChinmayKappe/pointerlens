// A small code editor: a text box with coloured text behind it.
import { esc } from './diagram.js';
import { codeLanguage } from '../core/i18n.js';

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

export function makeEditor(root, { label, onChange, onLine }) {
  root.innerHTML = '<div class="editor"><pre aria-hidden="true"></pre><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea></div>';
  const pre = root.querySelector('pre'), area = root.querySelector('textarea');
  let marks = new Map();
  area.setAttribute('aria-label', label);
  const paint = () => { pre.innerHTML = listing(area.value + (area.value.endsWith('\n') ? ' ' : ''), marks); area.style.height = 'auto'; area.style.height = `${pre.offsetHeight}px`; area.style.width = 'auto'; area.style.width = `${Math.max(pre.scrollWidth, root.clientWidth)}px`; };
  area.addEventListener('input', () => { paint(); onChange(area.value); });
  area.addEventListener('keydown', e => {
    const { selectionStart: s, selectionEnd: end, value } = area;
    if (e.key === 'Tab' && !e.shiftKey && !area.dataset.leave) { e.preventDefault(); insert('    '); }
    else if (e.key === 'Escape') { area.dataset.leave = '1'; return; }         // Escape, then Tab, leaves the editor
    else if (e.key === 'Enter' && s === end) { e.preventDefault(); const before = value.slice(value.lastIndexOf('\n', s - 1) + 1, s); insert('\n' + /^\s*/.exec(before)[0] + ((codeLanguage() === 'python' ? /:\s*(#.*)?$/ : /\{\s*$/).test(before) ? '    ' : '')); }
    else if (e.key === 'Backspace' && codeLanguage() === 'python' && s === end && /(^|\n)(?: {4})+$/.test(value.slice(0, s))) { e.preventDefault(); area.setSelectionRange(s - 4, s); if (!document.execCommand('delete')) insert(''); }
    else if (e.key === '}' && codeLanguage() === 'c' && /(^|\n) {4,}$/.test(value.slice(0, s))) { e.preventDefault(); area.setSelectionRange(s - 4, end); insert('}'); }
    delete area.dataset.leave;
  });
  const insert = text => { if (!document.execCommand('insertText', false, text)) { area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); } };
  area.addEventListener('click', () => onLine?.(area.value.slice(0, area.selectionStart).split('\n').length));
  return {
    get value() { return area.value; },
    set value(v) { area.value = v; paint(); },
    mark(next, follow) {
      marks = next; paint();
      const now = pre.querySelector('.now'), box = root.firstChild;
      if (follow && now) { const y = now.offsetTop; if (y < box.scrollTop + 20 || y > box.scrollTop + box.clientHeight - 50) box.scrollTop = y - box.clientHeight / 2; }
    },
    label(text) { area.setAttribute('aria-label', text); },
  };
}
