// Makes endless practice tasks. Every task is a real program that is run by the
// engine, so its answer is never written by hand.
import { trace } from '../engine/interp.js';
import { makeQuestion } from './compare.js';

const pick = (list, r) => list[Math.floor(r() * list.length)];
const numbers = (n, r) => { const s = new Set(); while (s.size < n) s.add(2 + Math.floor(r() * 97)); return [...s]; };
const PAIRS = [['a', 'b'], ['x', 'y'], ['m', 'n'], ['red', 'blue'], ['pen', 'cap']], POINTERS = [['p', 'q'], ['s', 't'], ['ptr', 'other']], ARRAYS = ['arr', 'marks', 'list', 'data'];

/** Each maker returns the program; the line to ask about ends with  //? */
const MAKERS = {
  value_copy_moves_pointer: [
    ({ a, b, p, q, n }) => `int ${a} = ${n[0]}, ${b} = ${n[1]};\nint *${p} = &${a};\nint *${q} = &${b};\n*${p} = *${q}; //?`,
    ({ a, b, p, n }) => `int ${a} = ${n[0]}, ${b} = ${n[1]};\nint *${p} = &${a};\n*${p} = ${b}; //?`,
    ({ arr, p, b, n }) => `int ${arr}[3] = {${n[0]}, ${n[1]}, ${n[2]}};\nint ${b} = ${n[3]};\nint *${p} = &${arr}[1];\n*${p} = ${b}; //?`,
  ],
  pointer_copy_copies_value: [
    ({ a, b, p, q, n }) => `int ${a} = ${n[0]}, ${b} = ${n[1]};\nint *${p} = &${a};\nint *${q} = &${b};\n${p} = ${q}; //?`,
    ({ a, b, p, n }) => `int ${a} = ${n[0]}, ${b} = ${n[1]};\nint *${p} = &${a};\n${p} = &${b}; //?`,
  ],
  call_changes_arguments: [
    ({ a, b, n }) => ({ before: 'void swap(int u, int v) {\n    int temp = u;\n    u = v;\n    v = temp;\n}\n', main: `int ${a} = ${n[0]}, ${b} = ${n[1]};\nswap(${a}, ${b}); //?` }),
    ({ a, n }) => ({ before: `void reset(int value) {\n    value = 0;\n}\n`, main: `int ${a} = ${n[0]};\nreset(${a}); //?` }),
    ({ a, b, n }) => ({ before: `int add(int u, int v) {\n    u = u + v;\n    return u;\n}\n`, main: `int ${a} = ${n[0]}, ${b} = ${n[1]};\nint sum = 0;\nsum = add(${a}, ${b}); //?` }),
  ],
  free_sets_null: [
    ({ p, n }) => `int *${p} = malloc(sizeof(int));\n*${p} = ${n[0]};\nfree(${p}); //?`,
    ({ p, q, n }) => `int *${p} = malloc(2 * sizeof(int));\n${p}[0] = ${n[0]};\n${p}[1] = ${n[1]};\nint *${q} = ${p};\nfree(${p}); //?`,
  ],
  plus_one_is_one_byte: [
    ({ arr, p, n }) => `int ${arr}[4] = {${n.slice(0, 4).join(', ')}};\nint *${p} = ${arr};\n${p} = ${p} + 1; //?`,
    ({ arr, p, n }) => `int ${arr}[4] = {${n.slice(0, 4).join(', ')}};\nint *${p} = &${arr}[1];\n${p}++; //?`,
    ({ arr, p, n }) => `int ${arr}[5] = {${n.slice(0, 5).join(', ')}};\nint *${p} = ${arr};\n${p} += 2; //?`,
  ],
  new_pointer_is_null: [
    ({ a, p, n }) => `int ${a} = ${n[0]};\nint *${p}; //?\n${p} = &${a};`,
  ],
  array_is_copied: [
    ({ arr, p, n }) => `int ${arr}[3] = {${n.slice(0, 3).join(', ')}};\nint *${p} = ${arr}; //?`,
    ({ arr, p, q, n }) => `int ${arr}[3] = {${n.slice(0, 3).join(', ')}};\nint *${p} = &${arr}[2];\n${p} = ${arr}; //?`,
  ],
};

export const IDEAS = Object.keys(MAKERS);
/** Ideas whose line can also be asked the other way round: picture to code. */
const WRITABLE = ['value_copy_moves_pointer', 'pointer_copy_copies_value', 'free_sets_null', 'plus_one_is_one_byte', 'array_is_copied'];

export function makeTask(idea, mode = 'draw', random = Math.random) {
  const [a, b] = pick(PAIRS, random), [p, q] = pick(POINTERS, random), n = numbers(6, random);
  const variants = MAKERS[idea], choose = mode === 'write' && idea === 'array_is_copied' ? 1 : Math.floor(random() * variants.length);
  const made = variants[choose]({ a, b, p, q, n, arr: pick(ARRAYS, random) }), { before = '', main } = typeof made === 'string' ? { main: made } : made;
  const marked = `#include <stdio.h>\n#include <stdlib.h>\n\n${before}${before && '\n'}int main(void) {\n${main.split('\n').map(l => `    ${l}`).join('\n')}\n    return 0;\n}\n`;
  const line = marked.split('\n').findIndex(l => l.endsWith('//?')) + 1, source = marked.replace(' //?', '');
  const result = trace(source);
  result.options = {};
  const question = makeQuestion(result, result.steps.findIndex(s => s.line === line));
  return { idea, mode, source, line, result, question };
}

/** Chooses the next idea: the ones answered wrongly, or not yet tried, come more often. */
export function nextIdea(record, random = Math.random, last = null) {
  const weights = IDEAS.map(id => { const { right = 0, wrong = 0 } = record[id] || {}; return id === last ? 0.2 : right + wrong === 0 ? 3 : 0.6 + (5 * wrong) / (right + wrong); });
  let at = random() * weights.reduce((x, y) => x + y);
  for (let i = 0; i < IDEAS.length; i++) if ((at -= weights[i]) <= 0) return IDEAS[i];
  return IDEAS.at(-1);
}
export const nextMode = (idea, record, random = Math.random) => (WRITABLE.includes(idea) && (record[idea]?.right || 0) >= 1 && random() < 0.5 ? 'write' : 'draw');
