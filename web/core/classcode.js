// A class code holds only counts: PL1-<random id>-<right.wrong for each C idea>
// PL2 is the same with the Python ideas after the C ideas.
import { MISCONCEPTIONS, ALL_IDEAS } from './misconceptions.js';

export function makeCode(record, id) {
  const python = ALL_IDEAS.slice(MISCONCEPTIONS.length).some(m => record[m]), ideas = python ? ALL_IDEAS : MISCONCEPTIONS;
  return `PL${python ? 2 : 1}-${id}-${ideas.map(m => `${record[m]?.right || 0}.${record[m]?.wrong || 0}`).join('-')}`;
}

export function readCodes(text) {
  const students = new Map();
  let bad = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const m = /^PL([12])-([a-z0-9]{4,8})-((?:\d{1,4}\.\d{1,4}-)*\d{1,4}\.\d{1,4})$/.exec(word), counts = m?.[3].split('-').map(x => x.split('.').map(Number));
    if (counts?.length !== (m?.[1] === '2' ? ALL_IDEAS : MISCONCEPTIONS).length) { bad++; continue; }
    students.set(m[2], Object.fromEntries(ALL_IDEAS.map((id, i) => [id, { right: counts[i]?.[0] ?? 0, wrong: counts[i]?.[1] ?? 0 }])));   // a newer code replaces the older one
  }
  return { students: [...students.values()], bad };
}

/** One row per idea, the most often wrong first. Ideas of a language that nobody tried are left out. */
export function summary(students) {
  const tried = ids => ids.some(id => students.some(s => s[id].right + s[id].wrong)), python = ALL_IDEAS.slice(MISCONCEPTIONS.length);
  return [...(tried(MISCONCEPTIONS) || !tried(python) ? MISCONCEPTIONS : []), ...(tried(python) ? python : [])].map(id => { let right = 0, wrong = 0; for (const s of students) { right += s[id].right; wrong += s[id].wrong; } return { id, right, wrong, all: right + wrong, share: right + wrong ? wrong / (right + wrong) : 0 }; }).sort((a, b) => b.share - a.share);
}
