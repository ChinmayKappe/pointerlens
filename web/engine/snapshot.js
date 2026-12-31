// Describes memory at one moment, in the same format as the GDB tracer.
import { isRecord, typeName } from './types.js';

const MAX_ELEMENTS = 100;
const hex = n => '0x' + BigInt(n).toString(16);

export function snapshot(rt, event, extra = {}) {
  const pointers = [], memory = rt.memory;

  const node = (type, address, label) => {
    const out = { label, type: typeName(type), address: hex(address), size: type.size };
    if (type.k === 'array') {
      const shown = Math.min(type.len, MAX_ELEMENTS);
      return Object.assign(out, { kind: 'array', length: type.len, elements: Array.from({ length: shown }, (_, i) => node(type.of, address + i * type.of.size, `${label}[${i}]`)) });
    }
    if (type.k === 'struct') return Object.assign(out, { kind: 'struct', fields: type.fields.map(f => Object.assign(node(f.type, address + f.offset, `${label}.${f.name}`), { name: f.name })) });
    if (type.k === 'union') {
      const parts = type.fields.filter(f => f.type.k !== 'array' && !isRecord(f.type)).map(f => `${f.name}=${memory.read(f.type, address).v}`);
      return Object.assign(out, { kind: 'other', initialised: true, value: `{${parts.join(', ')}}` });
    }
    const value = memory.read(type, address);
    out.kind = type.k === 'ptr' ? 'pointer' : type.k === 'float' ? 'float' : type.k === 'char' ? 'char' : 'int';
    out.initialised = !value.u; out.value = null;
    if (value.u) { if (type.k === 'ptr') out.target = { status: 'uninitialised', label: null }; return out; }
    if (type.k === 'ptr') { out.value = hex(value.v); pointers.push({ node: out, value, to: type.to }); }
    else if (type.k === 'float') out.value = Number.isFinite(value.v) ? value.v : value.v > 0 ? 'inf' : value.v < 0 ? '-inf' : 'nan';
    else {
      out.value = Number.isSafeInteger(Number(value.v)) ? Number(value.v) : String(value.v);
      if (type.k === 'char') { const n = Number(value.v) & 255; out.char = n >= 32 && n < 127 ? String.fromCharCode(n) : `\\${n}`; }
    }
    return out;
  };
  const variable = o => Object.assign(node(o.type, o.start, o.label), { name: o.label });

  const step = { step: rt.steps.length, event, line: null, function: null, globals: [], stack: [], ...extra };
  if (event !== 'exit') {
    const top = rt.frames.at(-1);
    step.line = top.line; step.function = top.name;
    step.globals = rt.globals.filter(o => !o.hidden).map(variable);
    step.stack = rt.frames.map(frame => {
      const names = new Set(), shown = [];
      for (let i = frame.scopes.length - 1; i >= 0; i--) for (const o of frame.scopes[i]) {
        if (o.visible && !names.has(o.label)) { names.add(o.label); shown.push(o); }
      }
      shown.sort((a, b) => (b.kind === 'param') - (a.kind === 'param') || a.order - b.order);
      return { function: frame.name, line: frame.line, variables: shown.map(o => Object.assign(variable(o), { parameter: o.kind === 'param' })) };
    });
  }

  // A heap block has no type of its own: use the type of the pointers to it.
  const described = new Map();
  for (let more = true; more;) {
    more = false;
    for (const { value, to } of pointers) {
      const block = value.p;
      if (block?.kind === 'heap' && !block.type && Number(value.v) === block.start && to.size && to.k !== 'func' && to.k !== 'void' && block.size >= to.size) block.type = to;
    }
    for (const block of rt.blocks) {
      if (!block.alive || !block.type || described.has(block)) continue;
      const count = Math.floor(block.size / block.type.size);
      described.set(block, Array.from({ length: Math.min(count, MAX_ELEMENTS) }, (_, i) => node(block.type, block.start + i * block.type.size, count > 1 ? `${block.label}[${i}]` : block.label)));
      more = true;
    }
  }
  step.heap = rt.blocks.map(b => ({ label: b.label, address: hex(b.start), size: b.size, freed: !b.alive, allocated_line: b.madeLine, freed_line: b.freedLine, elements: described.get(b) || [] }));
  for (const p of pointers) p.node.target = target(rt, p.value, p.to);
  step.output = rt.output;
  return step;
}

/** Where a pointer goes: the same words as the GDB tracer uses. */
export function target(rt, value, to) {
  const address = Number(value.v);
  if (!address) return { status: 'null', label: null };
  if (to.k === 'func') return { status: 'function', label: rt.functionAt(address)?.name ?? null };
  const o = value.p || rt.objectAt(address);
  if (!o) return { status: 'unknown', label: null };
  if (!o.alive) return { status: o.kind === 'heap' ? 'freed' : 'finished_function', label: o.kind === 'heap' ? o.label : null };
  if (o.kind === 'text') return { status: 'text', label: null, text: rt.peekText(address) };
  if (address < o.start || address >= o.start + Math.max(o.size, 1)) return { status: 'past_end', label: o.label };
  const wanted = to.k === 'void' ? Infinity : to.size;
  let type = o.type, label = o.label, start = o.start;
  if (o.kind === 'heap' && type) {
    const count = Math.floor(o.size / type.size), i = Math.floor((address - start) / type.size);
    if (i < count && !(start === address && o.size <= wanted)) { if (count > 1) label += `[${i}]`; start += i * type.size; } else type = null;
  }
  while (type && !(start === address && type.size <= wanted)) {
    const offset = address - start;
    if (type.k === 'array') { const i = Math.floor(offset / type.of.size); label += `[${i}]`; start += i * type.of.size; type = type.of; }
    else if (type.k === 'struct') {
      const f = type.fields.find(m => offset >= m.offset && offset < m.offset + m.type.size);
      if (!f) break;
      label += `.${f.name}`; start += f.offset; type = f.type;
    } else break;
  }
  return { status: 'valid', label, offset: address - start };
}

