// A class code holds only counts: PL1-<random id>-<right.wrong for each idea>
import { MISCONCEPTIONS } from './misconceptions.js';

export const makeCode = (record, id) => `PL1-${id}-${MISCONCEPTIONS.map(m => `${record[m]?.right || 0}.${record[m]?.wrong || 0}`).join('-')}`;

export function readCodes(text) {
  const students = new Map();
  let bad = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const m = /^PL1-([a-z0-9]{4,8})-((?:\d{1,4}\.\d{1,4}-){6}\d{1,4}\.\d{1,4})$/.exec(word);
    if (!m) { bad++; continue; }
    const counts = m[2].split('-').map(x => x.split('.').map(Number));
    students.set(m[1], Object.fromEntries(MISCONCEPTIONS.map((id, i) => [id, { right: counts[i][0], wrong: counts[i][1] }])));   // a newer code replaces the older one
  }
  return { students: [...students.values()], bad };
}

export function summary(students) {
  return MISCONCEPTIONS.map(id => { let right = 0, wrong = 0; for (const s of students) { right += s[id].right; wrong += s[id].wrong; } return { id, right, wrong, all: right + wrong, share: right + wrong ? wrong / (right + wrong) : 0 }; }).sort((a, b) => b.share - a.share);
}
