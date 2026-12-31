// Remembers things in this browser only. Private windows may refuse: then we forget.
export const load = (key, other) => { try { return JSON.parse(localStorage.getItem(`pointerlens.${key}`)) ?? other; } catch { return other; } };
export const save = (key, value) => { try { localStorage.setItem(`pointerlens.${key}`, JSON.stringify(value)); } catch { /* not allowed here */ } };

export function count(idea, right) {
  const record = load('record', {}), now = (record[idea] ||= { right: 0, wrong: 0 });
  now[right ? 'right' : 'wrong']++;
  save('record', record);
}

export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

export function saveFile(name, blob) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
