// C types, as small objects. Sizes are those of 64-bit Linux.

const int = (name, size, unsigned = false, k = 'int') => ({ k, name, size, align: size, unsigned });

export const T = {
  void: { k: 'void', name: 'void', size: 0, align: 1 },
  bool: int('_Bool', 1, true, 'bool'),
  char: int('char', 1, false, 'char'), schar: int('signed char', 1, false, 'char'),
  uchar: int('unsigned char', 1, true, 'char'),
  short: int('short', 2), ushort: int('unsigned short', 2, true),
  int: int('int', 4), uint: int('unsigned int', 4, true),
  long: int('long', 8), ulong: int('unsigned long', 8, true),
  llong: int('long long', 8), ullong: int('unsigned long long', 8, true),
  float: { k: 'float', name: 'float', size: 4, align: 4 },
  double: { k: 'float', name: 'double', size: 8, align: 8 },
};

/** constTo: the value it points to may not be changed through this pointer. */
export const pointerTo = (to, constTo = false) => ({ k: 'ptr', to, constTo, size: 8, align: 8, unsigned: true });
export const arrayOf = (of, len) => ({ k: 'array', of, len, size: len == null ? 0 : of.size * len, align: of.align });
export const funcOf = (ret, params, variadic) => ({ k: 'func', ret, params, variadic, size: 1, align: 1 });

export const isInt = t => t.k === 'int' || t.k === 'char' || t.k === 'bool';
export const isNumber = t => isInt(t) || t.k === 'float';
export const isScalar = t => isNumber(t) || t.k === 'ptr';
export const isRecord = t => t.k === 'struct' || t.k === 'union';

/** Works out where each member of a struct or union goes. */
export function layoutRecord(type, fields) {
  let offset = 0, align = 1, size = 0;
  type.fields = fields.map(f => {
    align = Math.max(align, f.type.align);
    if (type.k === 'union') { size = Math.max(size, f.type.size); return { ...f, offset: 0 }; }
    offset = Math.ceil(offset / f.type.align) * f.type.align;
    const placed = { ...f, offset };
    offset += f.type.size;
    size = offset;
    return placed;
  });
  type.align = align;
  type.size = Math.ceil(size / align) * align;
}

export function typeName(t, inner = '') {
  if (t.k === 'ptr') {
    const star = '*' + inner;
    return t.to.k === 'array' || t.to.k === 'func' ? typeName(t.to, `(${star})`) : typeName(t.to, star);
  }
  if (t.k === 'array') return typeName(t.of, `${inner}[${t.len ?? ''}]`);
  if (t.k === 'func') return typeName(t.ret, `${inner}(${t.params.map(p => typeName(p.type)).join(', ') || 'void'})`);
  const name = isRecord(t) ? (t.tag ? `${t.k} ${t.tag}` : t.alias || t.k) : t.name;
  return inner ? `${name} ${inner}` : name;
}

export function sameType(a, b) {
  if (a === b) return true;
  if (a.k !== b.k) return false;
  if (a.k === 'ptr') return sameType(a.to, b.to);
  if (a.k === 'array') return sameType(a.of, b.of);
  if (a.k === 'func') return true;
  return !isRecord(a) && a.name === b.name;
}
