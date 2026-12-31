// Byte-level memory, laid out like a 64-bit Linux process.
import { isRecord } from './types.js';

export const TEXT = 0x555555555140, RODATA = 0x555555556004, GLOBALS = 0x555555558010, HEAP = 0x5555555592a0, STACK_TOP = 0x7fffffffe000;
const STACK_SIZE = 1 << 20, HEAP_MAX = 64 << 20;
const UNSET = 0xfe;                     // unset memory holds this byte, as in the GDB tracer
const f32 = new DataView(new ArrayBuffer(8));

class Region {
  constructor(lo, size, readOnly = false) { this.lo = lo; this.readOnly = readOnly; this.bytes = new Uint8Array(size).fill(UNSET); this.init = new Uint8Array(size); }
  get hi() { return this.lo + this.bytes.length; }
  grow(size) {
    if (size <= this.bytes.length) return;
    const next = Math.max(size, this.bytes.length * 2), bytes = new Uint8Array(next).fill(UNSET), init = new Uint8Array(next);
    bytes.set(this.bytes); init.set(this.init); this.bytes = bytes; this.init = init;
  }
}

export class Memory {
  constructor() {
    this.stack = new Region(STACK_TOP - STACK_SIZE, STACK_SIZE);
    this.heap = new Region(HEAP, 4096);
    this.globals = new Region(GLOBALS, 4096);
    this.text = new Region(RODATA, 4096, true);
    this.regions = [this.stack, this.heap, this.globals, this.text];
    this.origins = new Map();           // address of a stored pointer -> the object it points into
    this.writes = new Map();            // address -> { step, line } of the last write
    this.nextHeap = HEAP; this.nextGlobal = GLOBALS; this.nextText = RODATA;
  }

  find(address, size) { return this.regions.find(r => address >= r.lo && address + size <= r.hi) || null; }

  reserve(where, size, align = 16) {
    const key = { heap: 'nextHeap', globals: 'nextGlobal', text: 'nextText' }[where], region = this[where];
    const start = Math.ceil(this[key] / align) * align;
    if (where === 'heap' && start + size - region.lo > HEAP_MAX) return null;
    region.grow(start + size - region.lo + 128);
    this[key] = start + size;
    return start;
  }

  clear(address, size) {
    const r = this.find(address, size), at = address - r.lo;
    r.bytes.fill(UNSET, at, at + size); r.init.fill(0, at, at + size);
    for (let a = Math.ceil(address / 8) * 8; a < address + size; a += 8) { this.origins.delete(a); this.writes.delete(a); }
  }

  read(type, address) {
    const r = this.find(address, type.size);
    return decode(type, r.bytes, r.init, address - r.lo, at => this.origins.get(at + r.lo));
  }

  write(type, address, value) {
    const r = this.find(address, type.size), at = address - r.lo;
    if (isRecord(type)) {
      r.bytes.set(value.bytes, at); r.init.set(value.init, at);
      for (let i = 0; i < type.size; i += 8) this.origins.delete(address + i);
      for (const [offset, origin] of value.origins) this.origins.set(address + offset, origin);
      return;
    }
    encode(type, r.bytes, at, value.v);
    r.init.fill(value.u ? 0 : 1, at, at + type.size);
    if (type.k === 'ptr' && value.p) this.origins.set(address, value.p); else this.origins.delete(address);
  }

  copy(to, from, size) {
    const a = this.find(from, size), b = this.find(to, size);
    b.bytes.set(a.bytes.slice(from - a.lo, from - a.lo + size), to - b.lo);
    b.init.set(a.init.slice(from - a.lo, from - a.lo + size), to - b.lo);
    const moved = [];
    for (let i = 0; i < size; i++) { const o = this.origins.get(from + i); if (o) moved.push([to + i, o]); }
    for (let i = 0; i < size; i += 8) this.origins.delete(to + i);
    for (const [at, o] of moved) this.origins.set(at, o);
  }
}

function encode(type, bytes, at, v) {
  if (type.k === 'float') {
    if (type.size === 4) f32.setFloat32(0, v, true); else f32.setFloat64(0, v, true);
    for (let i = 0; i < type.size; i++) bytes[at + i] = f32.getUint8(i);
    return;
  }
  let n = BigInt.asUintN(type.size * 8, v);
  for (let i = 0; i < type.size; i++) { bytes[at + i] = Number(n & 255n); n >>= 8n; }
}

export function decode(type, bytes, init, at, origin) {
  if (isRecord(type)) {
    const origins = [];
    for (let i = 0; i < type.size; i++) { const o = origin(at + i); if (o) origins.push([i, o]); }
    return { bytes: bytes.slice(at, at + type.size), init: init.slice(at, at + type.size), origins };
  }
  let unset = false;
  for (let i = 0; i < type.size; i++) if (!init[at + i]) unset = true;
  if (type.k === 'float') {
    for (let i = 0; i < type.size; i++) f32.setUint8(i, bytes[at + i]);
    return { v: type.size === 4 ? f32.getFloat32(0, true) : f32.getFloat64(0, true), u: unset, p: null };
  }
  let n = 0n;
  for (let i = type.size - 1; i >= 0; i--) n = (n << 8n) | BigInt(bytes[at + i]);
  return { v: type.unsigned ? n : BigInt.asIntN(type.size * 8, n), u: unset, p: type.k === 'ptr' ? origin(at) || null : null };
}
