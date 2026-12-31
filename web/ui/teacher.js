// The class table: which ideas are wrong, for whom.
import { MISCONCEPTIONS, ALL_IDEAS } from '../core/misconceptions.js';
import { makeCode, readCodes, summary } from '../core/classcode.js';
import { t } from '../core/i18n.js';
import { esc } from './diagram.js';
import { load, save } from './store.js';

const $ = id => document.getElementById(id);

/** Made-up counts for the example class, always the same. */
function example() {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, hard = [0.55, 0.4, 0.3, 0.72, 0.35, 0.62, 0.15, 0.6, 0.2, 0.45, 0.3, 0.55, 0.4, 0.5, 0.75];
  return Array.from({ length: 14 }, (_, s) => makeCode(Object.fromEntries(ALL_IDEAS.map((id, i) => { const all = Math.floor(random() * 5) + (random() < 0.15 ? 0 : 2), wrong = Math.min(all, Math.round(all * Math.max(0, hard[i] + random() * 0.6 - 0.3))); return [id, { right: all - wrong, wrong }]; })), `demo${String(s + 10)}`)).join('\n');
}

export function makeTeacher() {
  const box = $('codes');
  box.value = load('class', '') || example();

  function show() {
    const { students, bad } = readCodes(box.value), isExample = /PL\d-demo/.test(box.value);
    save('class', isExample ? '' : box.value);
    $('class-note').textContent = [isExample ? t('class_example') : '', bad ? t('class_bad', { n: bad }) : ''].filter(Boolean).join(' ');
    if (!students.length) { $('class-map').innerHTML = `<p class="quiet">${t('class_none')}</p>`; return; }
    const rows = summary(students), top = rows[0], tag = id => `<small class="tag">${MISCONCEPTIONS.includes(id) ? 'C' : 'Python'}</small> `;
    const cell = (right, wrong, all = right + wrong) => { const share = all ? wrong / all : null, level = share === null ? 'none' : Math.ceil(share * 5); return `<td class="l${level}" title="${all ? t('class_hover', { wrong, all }) : t('class_empty')}">${share === null ? '–' : `${Math.round(share * 100)}%`}</td>`; };
    $('class-map').innerHTML = `${top.wrong ? `<p class="lead">${esc(t('class_first', { idea: t(top.id) }))}</p><p>${t('class_share', top)}</p>` : ''}
      <div class="scroll" tabindex="0"><table class="heat"><thead><tr><th>${t('class_idea')}</th><th>${t('class_all')}</th>${students.map((_, i) => `<th><abbr title="${t('class_student', { n: i + 1 })}">${i + 1}</abbr></th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr><th scope="row">${tag(r.id)}${esc(t(r.id))}</th>${cell(r.right, r.wrong)}${students.map(s => cell(s[r.id].right, s[r.id].wrong)).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="scale"><span>${t('class_low')}</span>${[0, 1, 2, 3, 4, 5].map(l => `<i class="l${l}"></i>`).join('')}<span>${t('class_high')}</span></p>`;
  }
  box.oninput = show;
  $('class-sample').onclick = () => { box.value = example(); show(); };
  $('class-clear').onclick = () => { box.value = ''; show(); box.focus(); };
  $('class-file').onchange = async e => { const texts = await Promise.all([...e.target.files].map(f => f.text())); box.value = [/PL\d-demo/.test(box.value) ? '' : box.value, ...texts].filter(Boolean).join('\n'); e.target.value = ''; show(); };
  show();
  return { translate: show };
}
