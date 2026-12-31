// The bug time machine: follows a memory problem back to where it began.
import { leaves } from './compare.js';

const variablesAt = step => [...step.globals, ...step.stack.flatMap(f => f.variables)];

/** Labels of the heap blocks that some variable can still reach at a step. */
export function reachable(step) {
  const seen = new Set(), waiting = variablesAt(step);
  while (waiting.length) for (const leaf of leaves(waiting.pop())) {
    const label = leaf.kind === 'pointer' && leaf.target?.label?.match(/^heap#\d+/)?.[0];
    if (label && !seen.has(label)) { seen.add(label); waiting.push(...(step.heap.find(b => b.label === label)?.elements || [])); }
  }
  return seen;
}

function declaredAt(steps, problem) {
  const base = problem.name.replace(/[^\w].*$/, '');
  let first = -1;
  for (let i = problem.step; i >= 0; i--) {
    const frame = steps[i].stack.at(-1);
    if (steps[i].stack.length < (steps[problem.step].stack.length)) break;
    if (frame?.function === problem.function && frame.variables.some(v => v.name === base)) first = i;
  }
  return first > 0 ? { step: first - 1, line: steps[first - 1].line } : null;
}

/** When did this variable get the value it has at the problem? */
function lastChange(steps, problem) {
  const get = i => { const f = steps[i].stack.at(-1), n = f?.function === problem.function && f.variables.flatMap(v => [...leaves(v)]).find(v => v.label === problem.name); return n ? JSON.stringify([n.value, n.initialised, n.target?.status]) : null; };
  const depth = steps[problem.step].stack.length, now = get(problem.step);
  if (now === null) return null;
  let last = problem.step;
  for (let i = problem.step - 1; i >= 0; i--) {
    if (steps[i].stack.length < depth) return { step: i, line: steps[i].line };
    if (steps[i].stack.length > depth) continue;
    if (get(i) !== now) return { step: i, line: steps[i].line };
    last = i;
  }
  return last ? { step: last - 1, line: steps[last - 1].line } : null;
}

/** Events, oldest first: { role, step, line }. The last one is the problem itself. */
export function story(result, problem) {
  const { steps } = result, events = [], add = (role, at) => { if (at?.line != null && at.step >= 0 && !events.some(e => e.step === at.step && e.role === role)) events.push({ role, step: at.step, line: at.line }); };
  const made = { step: problem.madeStep, line: problem.madeLine }, here = { step: problem.step, line: problem.line };
  switch (problem.kind) {
    case 'use_after_free': add('made', made); add('freed', { step: problem.freedStep, line: problem.freedLine }); add('used', here); break;
    case 'double_free': add('made', made); add('freed', { step: problem.freedStep, line: problem.freedLine }); add('freed_again', here); break;
    case 'leak': {
      add('made', made);
      let last = -1;
      steps.forEach((s, i) => { if (s.event === 'line' && reachable(s).has(problem.object)) last = i; });
      const end = steps.length - 1;
      if (last >= 0 && last < end - 1) add('lost', { step: last, line: steps[last].line });
      events.push({ role: 'never_freed', step: end, line: null });
      break;
    }
    case 'null_pointer': add('became_null', problem.setStep != null ? { step: problem.setStep, line: problem.setLine } : lastChange(steps, problem)); add('used', here); break;
    case 'wild_pointer': case 'uninitialised': add('declared', declaredAt(steps, problem)); add('used', here); break;
    case 'out_of_bounds': if (problem.madeLine) add('made', made); else add('declared', declaredAt(steps, { ...problem, name: problem.object || problem.name })); if (problem.setStep != null) add('moved', { step: problem.setStep, line: problem.setLine }); add('outside', here); break;
    case 'divide_by_zero': add('became_zero', lastChange(steps, problem)); add('used', here); break;
    case 'use_after_return': if (problem.setStep != null) add('kept', { step: problem.setStep, line: problem.setLine }); add('used', here); break;
    case 'python':
      if (problem.madeLine) add('py_made', { step: problem.madeStep, line: problem.madeLine });
      if (problem.changedLine) add('py_changed', { step: problem.changedStep, line: problem.changedLine });
      if (problem.name && !problem.object && /^\w+$/.test(problem.name)) { const node = steps[problem.step].stack.at(-1)?.variables.find(v => v.name === problem.name); if (node) add(node.value === 'None' ? 'py_became_none' : problem.error === 'ZeroDivisionError' ? 'became_zero' : 'py_got_value', lastChange(steps, problem)); }
      add('used', here); break;
    default: add('used', here);
  }
  return events.sort((a, b) => a.step - b.step);
}
