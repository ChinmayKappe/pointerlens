// The guide: what can come next while the student types.
// It reads the program up to the cursor, finds the names and their types,
// and offers names, library functions, and whole lines that fit them.
import { getLanguage } from './i18n.js';

/** Short explanations: [English, Marathi] */
const ABOUT = {
  variable: ['your variable', 'तुमचा व्हेरिएबल'], pointer: ['your pointer', 'तुमचा पॉइंटर'], array: ['your array', 'तुमचा अ‍ॅरे'], function: ['your function', 'तुमचे फंक्शन'], member: ['member of the struct', 'struct मधला भाग'], word: ['word of the language', 'भाषेतला शब्द'], list: ['your list', 'तुमची लिस्ट'], dict: ['your dictionary', 'तुमची डिक्शनरी'], attribute: ['name inside the object', 'ऑब्जेक्टमधले नाव'],
  print: ['print on the screen', 'स्क्रीनवर छापा'], read: ['read input', 'इनपुट वाचा'], loop_all: ['visit every item', 'प्रत्येक घटक पाहा'], loop_n: ['repeat a fixed number of times', 'ठरावीक वेळा पुन्हा करा'], loop_while: ['repeat while this is true', 'हे खरे असेपर्यंत पुन्हा करा'], test: ['do this only if it is true', 'खरे असेल तरच करा'], test_else: ['one of two ways', 'दोनपैकी एक मार्ग'],
  first: ['a small complete program', 'एक छोटा पूर्ण प्रोग्राम'], include: ['needed for these functions', 'या फंक्शनसाठी लागते'], make_int: ['a new whole number', 'नवीन पूर्णांक'], make_array: ['five numbers in a row', 'ओळीने पाच संख्या'], make_pointer: ['a pointer to {x}', '{x} कडे दाखवणारा पॉइंटर'], make_heap: ['ask for memory on the heap', 'heap वर मेमरी मागा'], check_null: ['malloc can fail, so check', 'malloc अपयशी होऊ शकते, म्हणून तपासा'],
  write_through: ['change the box {x} points to', '{x} दाखवतो ती चौकट बदला'], move_pointer: ['move the arrow of {x}', '{x} चा बाण हलवा'], free: ['give the memory back', 'मेमरी परत द्या'], clear_pointer: ['so nobody uses freed memory', 'म्हणजे free केलेली मेमरी कोणी वापरणार नाही'], end_main: ['the program ended well', 'प्रोग्राम नीट संपला'], give_back: ['give a value back', 'किंमत परत द्या'], new_function: ['your own function', 'तुमचे स्वतःचे फंक्शन'], new_struct: ['put several values together', 'अनेक किमती एकत्र ठेवा'], call: ['call your function', 'तुमचे फंक्शन वापरा'], add_one: ['add to {x}', '{x} मध्ये मिळवा'],
  make_list: ['a new list', 'नवीन लिस्ट'], make_dict: ['a new dictionary', 'नवीन डिक्शनरी'], make_text: ['a new text', 'नवीन मजकूर'], append: ['add at the end of {x}', '{x} च्या शेवटी जोडा'], copy: ['a second list with the same items', 'त्याच घटकांची दुसरी लिस्ट'], share: ['a second name for the same object', 'त्याच ऑब्जेक्टचे दुसरे नाव'], set_key: ['add or change one key', 'एक key जोडा किंवा बदला'], sort: ['sort it; gives None back', 'क्रमाने लावते; परत None देते'], read_number: ['input is text, so turn it into a number', 'इनपुट मजकूर असतो, त्याची संख्या करा'], new_class: ['your own kind of object', 'तुमच्या प्रकारचे ऑब्जेक्ट'], try: ['catch an error', 'चूक पकडा'], import: ['needed for these functions', 'या फंक्शनसाठी लागते'],
  printf: ['print text and values', 'मजकूर आणि किमती छापा'], scanf: ['read a value; needs &', 'किंमत वाचा; & लागतो'], malloc: ['ask for memory on the heap', 'heap वर मेमरी मागा'], calloc: ['the same, filled with 0', 'तेच, पण 0 ने भरलेले'], realloc: ['change the size of a block', 'ब्लॉकचा आकार बदला'], strlen: ['length of a text', 'मजकुराची लांबी'], strcpy: ['copy a text', 'मजकूर कॉपी करा'], strcmp: ['compare texts; 0 means equal', 'मजकूर तुलना; 0 म्हणजे सारखे'], strcat: ['join two texts', 'दोन मजकूर जोडा'], puts: ['print a text and a new line', 'मजकूर आणि नवी ओळ छापा'], putchar: ['print one letter', 'एक अक्षर छापा'], getchar: ['read one letter', 'एक अक्षर वाचा'], fgets: ['read a whole line', 'पूर्ण ओळ वाचा'], sizeof: ['size in bytes', 'बाइटमध्ये आकार'], sqrt: ['square root', 'वर्गमूळ'], pow: ['power', 'घात'], abs: ['without the minus sign', 'उणे चिन्हाशिवाय'], rand: ['a random number', 'यादृच्छिक संख्या'], exit: ['stop the program', 'प्रोग्राम थांबवा'],
  len: ['how many items', 'किती घटक'], range: ['numbers 0, 1, 2, …', 'संख्या 0, 1, 2, …'], input: ['read one line as text', 'एक ओळ मजकूर म्हणून वाचा'], int: ['turn into a whole number', 'पूर्णांकात बदला'], float: ['turn into a decimal number', 'दशांश संख्येत बदला'], str: ['turn into text', 'मजकुरात बदला'], sum: ['add all items', 'सर्वांची बेरीज'], min: ['the smallest', 'सर्वात लहान'], max: ['the largest', 'सर्वात मोठे'], sorted: ['a new list in order', 'क्रमाने नवीन लिस्ट'], enumerate: ['number and item together', 'क्रमांक आणि घटक एकत्र'], type: ['which kind of value', 'कोणत्या प्रकारची किंमत'], id: ['which object it is', 'कोणते ऑब्जेक्ट आहे'],
  insert: ['add at a place', 'ठरावीक जागी जोडा'], pop: ['take an item out', 'एक घटक काढून घ्या'], remove: ['remove this value', 'ही किंमत काढा'], reverse: ['turn the order around', 'क्रम उलटा करा'], index: ['where the value is', 'किंमत कुठे आहे'], count: ['how many times', 'किती वेळा'], extend: ['add all items of another list', 'दुसऱ्या लिस्टचे सर्व घटक जोडा'], clear: ['remove everything', 'सर्व काढा'], get: ['value of a key, or None', 'key ची किंमत, नाहीतर None'], keys: ['all keys', 'सर्व key'], values: ['all values', 'सर्व किमती'], items: ['keys with their values', 'key आणि किंमत एकत्र'], update: ['add from another one', 'दुसऱ्यातून जोडा'], add: ['add one value', 'एक किंमत जोडा'], upper: ['to capital letters', 'मोठी अक्षरे करा'], lower: ['to small letters', 'लहान अक्षरे करा'], split: ['cut into a list of words', 'शब्दांची लिस्ट करा'], strip: ['remove spaces at both ends', 'दोन्ही टोकांच्या मोकळ्या जागा काढा'], replace: ['put another text in place', 'त्या जागी दुसरा मजकूर ठेवा'], join: ['join a list into one text', 'लिस्टचा एक मजकूर करा'], find: ['where it is, or -1', 'कुठे आहे, नाहीतर -1'],
  randint: ['a random whole number', 'यादृच्छिक पूर्णांक'], choice: ['one random item', 'एक यादृच्छिक घटक'], deepcopy: ['copies the lists inside too', 'आतल्या लिस्टही कॉपी करते'],
};
export const aboutTexts = ABOUT;
const say = (key, x = '') => (ABOUT[key]?.[getLanguage() === 'mr' ? 1 : 0] ?? '').replaceAll('{x}', x);

const C_CALLS = { printf: 'printf("$0");', scanf: 'scanf("%d", &$0);', malloc: 'malloc(sizeof(int)$0)', calloc: 'calloc($0, sizeof(int))', realloc: 'realloc($0)', free: 'free($0);', strlen: 'strlen($0)', strcpy: 'strcpy($0)', strcmp: 'strcmp($0)', strcat: 'strcat($0)', puts: 'puts("$0");', putchar: 'putchar($0);', getchar: 'getchar()', fgets: 'fgets($0)', sizeof: 'sizeof($0)', sqrt: 'sqrt($0)', pow: 'pow($0)', abs: 'abs($0)', rand: 'rand()', exit: 'exit($0);' };
const C_WORDS = ['int', 'char', 'float', 'double', 'void', 'struct', 'return', 'if', 'else', 'while', 'for', 'do', 'switch', 'case', 'break', 'continue', 'const', 'long', 'unsigned', 'NULL'];
const PY_CALLS = { print: 1, len: 1, range: 1, input: 1, int: 1, float: 1, str: 1, sum: 1, min: 1, max: 1, sorted: 1, enumerate: 1, abs: 1, type: 1, id: 1 };
const PY_WORDS = ['True', 'False', 'None', 'and', 'or', 'not', 'in', 'is', 'if', 'elif', 'else', 'for', 'while', 'def', 'return', 'class', 'break', 'continue', 'pass', 'import', 'from', 'try', 'except', 'global', 'del', 'lambda'];
const PY_METHODS = {
  list: ['append', 'insert', 'pop', 'remove', 'sort', 'reverse', 'copy', 'index', 'count', 'extend', 'clear'], dict: ['get', 'keys', 'values', 'items', 'pop', 'update', 'copy', 'clear'], set: ['add', 'remove', 'update', 'copy', 'clear'],
  str: ['upper', 'lower', 'split', 'strip', 'replace', 'join', 'find', 'count', 'index'], math: ['sqrt', 'pow'], random: ['randint', 'choice'], copy: ['copy', 'deepcopy'], number: [],
};
const NO_VALUES = new Set(['sort', 'reverse', 'copy', 'clear', 'keys', 'values', 'items', 'upper', 'lower', 'split', 'strip', 'pop']);

/** Is the end of this text inside a comment or a text in quotes? */
function quiet(before, python) {
  let inside = '';
  for (let i = 0; i < before.length; i++) {
    const c = before[i], three = before.slice(i, i + 3);
    if (!inside) { if (python ? c === '#' : before.startsWith('//', i)) inside = '\n'; else if (!python && before.startsWith('/*', i)) { inside = '*/'; i++; } else if (python && (three === '"""' || three === "'''")) { inside = three; i += 2; } else if (c === '"' || c === "'") inside = c; } else if (c === '\\' && inside !== '\n' && inside !== '*/') i++;
    else if (before.startsWith(inside, i)) { i += inside.length - 1; inside = ''; } else if (c === '\n' && inside.length === 1) inside = '';
  }
  return !!inside;
}

/** Cuts at the commas that are not inside brackets or quotes. */
function commas(s) { const out = ['']; let deep = 0; for (const m of s.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|./g)) { const c = m[0]; if ('([{'.includes(c)) deep++; if (')]}'.includes(c)) deep--; if (c === ',' && !deep) out.push(''); else out[out.length - 1] += c; } return out; }

const FORMAT = { int: '%d', char: '%c', float: '%.2f', double: '%.2f', long: '%ld', short: '%d', unsigned: '%u', bool: '%d' };

/** Names of a C program that can be used at its end. */
function readC(before) {
  const short = new Map();                                                 // typedef struct Node { … } Node;
  before = before.replace(/typedef\s+struct\s*(\w*)\s*\{([^}]*)\}\s*(\w+)\s*;/g, (_, tag, inside, name) => { short.set(name, tag || name); return `struct ${tag || name} {${inside}};`; });
  for (const [name, tag] of short) before = before.replace(new RegExp(`(struct\\s+)?\\b${name}\\b`, 'g'), (m, s1) => (s1 ? m : `struct ${tag}`));
  before = before.replace(/^([ \t]*(?:int|char|float|double|long)[ \t]+[*\w \t,=&.'"+\-[\]]*[\w\]'"])[ \t]*(?=\n)/gm, '$1;');     // a forgotten ; must not hide the name
  const structs = {}, functions = [], scopes = [[]];
  for (const m of before.matchAll(/struct\s+(\w+)\s*\{([^}]*)\}/g)) structs[m[1]] = m[2].split(';').flatMap(d => variables(d));
  let returns = null, main = false, current = null;
  const text = before.replace(/"(?:\\.|[^"\\\n])*"/g, '""').replace(/struct\s+\w+\s*\{[^}]*\}\s*;/g, '').replace(/\/\/.*|\/\*[\s\S]*?\*\/|^\s*#.*$/gm, '').replace(/=\s*\{[^}]*\}/g, m => m.replace(/[{}]/g, x => (x === '{' ? '[' : ']')))
    .replace(/\bfor\s*\((?:[^()]|\([^()]*\))*\)/g, m => m.replace(/;/g, '\u0001'));      // the ; inside for ( ) do not end a line
  for (const m of text.matchAll(/([^;{}]*)([;{}])/g)) {
    const [, part, end] = m, piece = part.trim();
    if (end === '}') { if (scopes.length > 1) scopes.pop(); continue; }
    const head = /^((?:struct\s+)?\w+[\s*]+)(\w+)\s*\(([^()]*)\)$/.exec(piece);
    if (end === '{' && head && scopes.length === 1) { const inputs = head[3].trim() === 'void' ? [] : commas(head[3]).flatMap(d => variables(d)).map(v => ({ ...v, input: true })); functions.push({ name: head[2], inputs, type: head[1].trim() }); returns = head[1].trim(); main = head[2] === 'main'; scopes.push([...inputs]); current = head[2]; continue; }
    if (end === '{') { scopes.push(counter(piece)); continue; }
    scopes.at(-1).push(...variables(piece));
  }
  const loops = counter(/[^{}]*$/.exec(text)[0].split(';').slice(/\bfor\s*\([^)]*$/.test(text) ? 0 : -1).join(';'));
  const all = new Map(); for (const v of [...scopes.flat(), ...loops]) all.set(v.name, v);
  return { structs, functions, names: [...all.values()].reverse(), top: scopes.length === 1, returns, main, current, node: short.has('Node') ? 'Node' : 'struct Node' };
}
const counter = s => { const all = [...s.matchAll(/\bfor\s*\(\s*int\s+(\w+)/g)]; return all.map(m => ({ name: m[1], base: 'int', stars: 0, size: null, value: '0' })); };
function variables(piece) {
  const m = /^\s*(?:const\s+|static\s+)*((?:unsigned\s+|signed\s+|long\s+)*(?:int|char|float|double|long|short|unsigned|bool)|struct\s+\w+)\b([\s\S]+)$/.exec(piece);
  if (!m || /^\s*\*?\s*\w+\s*\(/.test(m[2])) return [];
  const fixed = /^\s*(static\s+)?const\b/.test(piece); return commas(m[2]).flatMap(d => { const n = /^\s*(\**)\s*(\w+)\s*(?:\[\s*(\w*)\s*\])?\s*(?:=\s*([\s\S]*))?$/.exec(d); return n ? [{ name: n[2], base: m[1].replace(/\s+/g, ' ').trim(), stars: n[1].length, size: n[3] === undefined ? null : n[3] || String(commas((n[4] || '').replace(/^\s*[[{]|[\]}]\s*$/g, '')).filter(x => x.trim()).length || ''), value: n[4]?.trim(), fixed }] : []; });
}

function linesC(info, before, source) {
  const out = [], add = (code, about, x) => out.push({ code, note: say(about, x) }), { names } = info, has = h => source.includes(`<${h}>`);
  const body = (head, inner = '$0') => `${head} {\n    ${inner}\n}`;
  if (!source.trim()) add('#include <stdio.h>\n\nint main(void)\n{\n    int a = 5;\n    $0printf("%d\\n", a);\n    return 0;\n}\n', 'first');
  if (info.top) {
    if (!has('stdio.h')) add('#include <stdio.h>', 'include');
    if (!has('stdlib.h')) add('#include <stdlib.h>', 'include');
    if (!has('string.h')) add('#include <string.h>', 'include');
    if (!/\bmain\s*\(/.test(source)) add('int main(void)\n{\n    $0\n    return 0;\n}', 'new_function');
    if (!/\bswap\b/.test(source)) add('void swap(int *a, int *b)\n{\n    int t = *a;\n    *a = *b;\n    *b = t;$0\n}', 'new_function');
    if (!/\badd\b/.test(source)) add('int add(int a, int b)\n{\n    return a + b;$0\n}', 'new_function');
    if (!/\bNode\b/.test(source)) add('struct Node {\n    int data;\n    struct Node *next;$0\n};', 'new_struct');
    return out;
  }
  const fresh = (...wanted) => wanted.find(w => !new RegExp(`\\b${w}\\b`).test(source)) || 'value', last = before.trimEnd().split('\n').at(-1) || '';
  const freed = n => new RegExp(`free\\(\\s*${n}\\s*\\)`).test(before), heap = n => new RegExp(`\\b${n}\\s*=\\s*(\\([^)]*\\)\\s*)?(malloc|calloc|realloc)\\b`).test(before);
  const just = /^\s*free\((\w+)\);/.exec(last); if (just) add(`${just[1]} = NULL;`, 'clear_pointer');
  const numbers = names.filter(n => !n.stars && n.size === null && FORMAT[n.base]), pointers = names.filter(n => n.stars === 1 && n.size === null), arrays = names.filter(n => n.size !== null && !n.stars), i = fresh('i', 'j', 'k');
  for (const p of pointers) if (heap(p.name) && last.includes('alloc') && last.includes(p.name)) add(`if (${p.name} == NULL) return 1;`, 'check_null');
  for (const a of arrays.slice(0, 2)) {
    if (a.base === 'char') { if (a.value) add(`printf("%s\\n", ${a.name});`, 'print'); } else if (a.size && FORMAT[a.base]) add(body(`for (int ${i} = 0; ${i} < ${a.size}; ${i}++)`, `printf("${FORMAT[a.base]} ", ${a.name}[${i}]);$0`), 'loop_all');
  }
  for (const p of pointers.slice(0, 3)) {
    if (freed(p.name)) continue;
    const same = numbers.find(n => n.base === p.base && (p.fixed || !n.fixed));
    if (p.value === undefined && same && !heap(p.name) && !p.input) add(`${p.name} = &${same.name};`, 'move_pointer', p.name);
    else if (FORMAT[p.base] && p.base !== 'char') { if (!p.fixed) add(`*${p.name} = 10;`, 'write_through', p.name); add(`printf("${FORMAT[p.base]}\\n", *${p.name});`, 'print'); }
    if (heap(p.name)) add(`free(${p.name});`, 'free');
  }
  for (const n of numbers.slice(0, 3)) {
    const shown = before.includes(`%`) && new RegExp(`printf\\([^;]*\\b${n.name}\\b`).test(before);
    if (!shown) add(`printf("${FORMAT[n.base]}\\n", ${n.name});`, 'print');
    if (n.value === undefined && !n.input && n.base === 'int' && !new RegExp(`&${n.name}\\b`).test(before)) add(`scanf("%d", &${n.name});`, 'read');
  }
  const x = numbers.find(n => n.base === 'int');
  for (const f of info.functions) if (f.name !== 'main' && f.name !== info.current && !before.slice(before.lastIndexOf('\n}')).includes(`${f.name}(`)) { const used = new Map(), values = f.inputs.map(v => { const fits = names.filter(n => n.base === v.base && (n.stars === v.stars || (n.stars === 0 && v.stars === 1 && (v.fixed || !n.fixed)))), k = `${v.base}${v.stars}`, at = used.get(k) || 0; used.set(k, at + 1); const n = fits[fits.length - 1 - at] || fits[0]; return !n ? null : n.stars < v.stars && n.size === null ? `&${n.name}` : n.size !== null && !v.stars && v.size === null ? null : n.name; }); if (!values.includes(null)) add(`${f.name}(${values.join(', ')});`, 'call'); }
  if (x) { add(`${x.fixed ? 'const ' : ''}int *${fresh('p', 'q', 'r')} = &${x.name};`, 'make_pointer', x.name); add(body(`if (${x.name} > 0)`), 'test'); add(`if (${x.name} > 0) {\n    $0\n} else {\n    \n}`, 'test_else'); if (!x.fixed) add(body(`while (${x.name} > 0)`, `${x.name}--;$0`), 'loop_while'); }
  add(body(`for (int ${i} = 0; ${i} < 5; ${i}++)`), 'loop_n');
  add(`int ${fresh('a', 'b', 'c', 'n')} = 5;`, 'make_int'); add(`int ${fresh('marks', 'numbers', 'data')}[5] = {1, 2, 3, 4, 5};`, 'make_array');
  if (has('stdlib.h')) { add(`int *${fresh('p', 'q', 'r')} = malloc(sizeof(int));`, 'make_heap'); if (info.structs.Node) add(`${info.node} *${fresh('head', 'node', 'next')} = malloc(sizeof(${info.node}));`, 'make_heap'); }
  add('printf("Hello\\n");', 'print');
  if (info.main) add('return 0;', 'end_main'); else if (info.returns !== 'void' && x && info.returns === 'int') add(`return ${x.name};`, 'give_back');
  return out;
}

/** Names of a Python program, with the kind of their last value. */
function readPython(before, source) {
  const kinds = new Map(), newest = (n, k) => { kinds.delete(n); kinds.set(n, k); }, functions = [], classes = {};
  for (const m of source.matchAll(/^( *)def\s+(\w+)\s*\(([^)]*)\)/gm)) if (!m[1]) functions.push({ name: m[2], inputs: commas(m[3]).map(x => x.split(/[=:]/)[0].trim()).filter(Boolean), least: commas(m[3]).filter(x => x.trim() && !x.includes('=')).length });
  for (const m of source.matchAll(/^class\s+(\w+)[^\n]*\n((?:[ \t]+.*\n?|\n)*)/gm)) classes[m[1]] = { inputs: commas(/def\s+__init__\s*\(([^)]*)\)/.exec(m[2])?.[1] || '').slice(1).map(x => x.trim()).filter(Boolean), names: [...new Set([...m[2].matchAll(/self\.(\w+)\s*=/g)].map(x => x[1]))], methods: [...m[2].matchAll(/def\s+((?!__)\w+)/g)].map(x => x[1]) };
  const kind = v => { const t = v.trim(), other = /^(\w+)(?:\.copy\(\))?$/.exec(t), made = /^(\w+)\(/.exec(t); return /^\[|^(list|sorted)\(|\.split\(/.test(t) ? 'list' : /^\{\s*\}|^\{[^{}]*?:|^dict\(/.test(t) ? 'dict' : /^\{|^set\(/.test(t) ? 'set' : /^[fFrR]?["']|^(str|input)\(/.test(t) ? 'str' : /^-?\d|^(int|float|len|sum)\(/.test(t) ? 'number' : classes[made?.[1]] ? made[1] : kinds.get(other?.[1]) || ''; };
  const now = /^ */.exec(before.slice(before.lastIndexOf('\n') + 1))[0].length, lines = before.split('\n');
  let inside = null;
  for (let i = lines.length - 2, most = now; i >= 0 && most > 0; i--) { const n = /^ */.exec(lines[i])[0].length; if (!lines[i].trim() || n >= most) continue; if (/^\s*def\s/.test(lines[i])) { inside = i; break; } most = n; }
  lines.forEach((l, i) => {
    const def = /^( *)def\s+\w+\s*\(([^)]*)\)/.exec(l);
    if (def) { if (i === inside) for (const x of commas(def[2])) { const [n, v] = x.split('='); if (n.trim()) kinds.set(n.trim(), v ? kind(v) : ''); } return; }
    if (/^ /.test(l) && inside !== null && i < inside) return;
    if (/^ /.test(l) && inside === null) { let k = i; while (k >= 0 && (/^ /.test(lines[k]) || !lines[k].trim())) k--; if (/^(def|class)\b/.test(lines[k] || '')) return; }
    const m = /^\s*(\w+)\s*=(?!=)\s*(.+)$/.exec(l), loop = /^\s*for\s+(\w+(?:\s*,\s*\w+)*)\s+in\s+(.*?):/.exec(l);
    if (m) newest(m[1], kind(m[2])); if (loop) for (const n of loop[1].split(',')) newest(n.trim(), /^range/.test(loop[2]) ? 'number' : '');
    const mod = /^\s*import\s+(\w+)/.exec(l); if (mod) kinds.set(mod[1], `module ${mod[1]}`);
  });
  return { names: [...kinds].filter(([n]) => n !== 'self').map(([name, k]) => ({ name, kind: k })).reverse(), self: kinds.has('self'), functions, classes, inside: inside !== null, modules: new Set([...source.matchAll(/^\s*import\s+(\w+)/gm)].map(m => m[1])), current: inside === null ? null : /def\s+(\w+)/.exec(lines[inside])[1] };
}

function linesPython(info, before, source) {
  const out = [], add = (code, about, x) => out.push({ code, note: say(about, x) }), { names } = info, free = (...w) => w.find(x => !new RegExp(`\\b${x}\\b`).test(source)) || 'value';
  const of = k => names.filter(n => n.kind === k), printed = n => new RegExp(`print\\([^\\n]*\\b${n}\\b`).test(before);
  if (!source.trim()) add('a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)$0\n', 'first');
  if (names[0] && !names[0].kind.startsWith('module') && !printed(names[0].name)) add(`print(${names[0].name})`, 'print');      // the newest name first
  for (const l of of('list').slice(0, 2)) { add(`for ${free('item', 'x', 'one')} in ${l.name}:\n    $0`, 'loop_all'); add(`${l.name}.append($0)`, 'append', l.name); if (!printed(l.name)) add(`print(${l.name})`, 'print'); add(`${free('b', 'other', 'saved')} = ${l.name}`, 'share'); add(`${free('b', 'other', 'saved')} = ${l.name}.copy()`, 'copy'); add(`${l.name}.sort()`, 'sort'); }
  for (const d of of('dict').slice(0, 2)) { add(`for key, value in ${d.name}.items():\n    $0`, 'loop_all'); add(`${d.name}["$0"] = 1`, 'set_key'); if (!printed(d.name)) add(`print(${d.name})`, 'print'); }
  for (const n of of('number').slice(0, 2)) { if (!printed(n.name)) add(`print(${n.name})`, 'print'); add(`if ${n.name} > 0:\n    $0`, 'test'); add(`if ${n.name} > 0:\n    $0\nelse:\n    `, 'test_else'); add(`${n.name} += 1`, 'add_one', n.name); add(`while ${n.name} > 0:\n    ${n.name} -= 1$0`, 'loop_while'); }
  for (const n of names.filter(x => x.kind === 'str' || x.kind === '').slice(0, 2)) if (!printed(n.name)) add(`print(${n.name})`, 'print');
  const around = before.slice(Math.max(before.lastIndexOf('\ndef '), 0));
  for (const f of info.functions) if (f.name !== info.current && !around.includes(`${f.name}(`, around.startsWith('\ndef ') ? around.indexOf(':') : 0) && f.least <= names.length) add(`${f.name}(${f.inputs.slice(0, f.least).map((x, i) => (names.find(n => n.name === x) || names[names.length - 1 - i] || { name: x }).name).join(', ')})`, 'call');
  add(`for ${free('i', 'j', 'k')} in range(5):\n    $0`, 'loop_n'); add(`${free('a', 'marks', 'data')} = [1, 2, 3]`, 'make_list'); add(`${free('stock', 'ages', 'table')} = {"pen": 4, "cap": 9}`, 'make_dict'); add(`${free('x', 'n', 'total')} = 5`, 'make_int'); add(`${free('name', 'text')} = input("Name: ")`, 'read'); add(`${free('n', 'number')} = int(input("Number: "))`, 'read_number'); add('print("Hello")', 'print');
  if (info.inside) { const x = names.find(n => n.kind !== ''); add(`return ${x ? x.name : names[0]?.name ?? 'None'}`, 'give_back'); } else { if (!/\badd\b/.test(source)) add('def add(a, b):\n    return a + b$0', 'new_function'); if (!/class\s+Node\b/.test(source)) add('class Node:\n    def __init__(self, data):\n        self.data = data\n        self.next = None$0', 'new_class'); }
  add('try:\n    $0\nexcept ValueError:\n    print("Not a number")', 'try');
  if (!info.inside) for (const m of ['math', 'random', 'copy']) if (!info.modules.has(m)) add(`import ${m}`, 'import');
  return out;
}

/**
 * What can come at the cursor. Returns null, or
 * { from, typed, items: [{ show, code, note, kind }] }: code replaces the text from `from` to the cursor; $0 is where the cursor goes.
 */
export function guide(source, at, language = 'c') {
  const python = language === 'python', before = source.slice(0, at), start = before.lastIndexOf('\n') + 1, left = before.slice(start), rest = source.slice(at).split('\n')[0];
  if (/^\w/.test(rest) || quiet(before, python)) return null;
  const word = /\w*$/.exec(left)[0], typed = left.trimStart(), above = before.slice(0, start), items = [], low = word.toLowerCase();
  if (/^\d/.test(word)) return null;
  const add = (show, code, note, kind) => { if (!items.some(i => i.show === show)) items.push({ show, code, note, kind }); };
  const done = from => { const t = source.slice(from, at); const list = items.filter(i => i.code.replace('$0', '') !== t); return list.length ? { from, typed: t, items: list.slice(0, 40) } : null; };
  const starts = n => n.toLowerCase().startsWith(low), info = python ? readPython(before, source) : readC(before), alone = !rest.trim();
  const call = (n, about = n, x = '') => add(`${n}()`, NO_VALUES.has(n) ? `${n}()$0` : `${n}($0)`, say(about, x), 'function');

  // After a dot or an arrow: what is inside
  const inside = /(\w+)(?:\[[^\]]*\])?\s*(\.|->)\s*\w*$/.exec(left);
  if (inside) {
    if (!python) { const v = info.names.find(n => n.name === inside[1]); for (const m of info.structs[v?.base.replace('struct ', '')] || []) if (starts(m.name)) add(m.name, m.name, say('member'), 'name'); } else {
      const k = inside[1] === 'self' ? Object.keys(info.classes).at(-1) : info.names.find(n => n.name === inside[1])?.kind || '', c = info.classes[k];
      if (c) { c.names.filter(starts).forEach(n => add(n, n, say('attribute'), 'name')); c.methods.filter(starts).forEach(n => call(n, 'function')); } else for (const n of PY_METHODS[k.replace('module ', '')] || (k ? [] : [...new Set([...PY_METHODS.list, ...PY_METHODS.dict, ...PY_METHODS.str])])) if (starts(n)) call(n, n, inside[1]);
    }
    return done(at - word.length);
  }
  if (python ? /^\s*(def|class|from)\s|^\s*for\s+[\w, ]*$/.test(left) && !/^\s*for\s+\w+\s+$/.test(left) : /\b(int|char|float|double|long|struct)\s*[\s*]+\w*$/.test(left) && !/^\s*int\s+m?a?i?n?$/.test(left)) return null;   // a new name: only the student knows it
  if (python && /^\s*import\s/.test(left)) { for (const m of ['math', 'random', 'copy']) if (starts(m)) add(m, m, say('import'), 'word'); return done(at - word.length); }

  // Whole lines that begin with what was typed
  const begin = typed.toLowerCase().replace(/\s+/g, ' ');
  if (alone) for (const l of python ? linesPython(info, above + left.slice(0, left.length - typed.length), source) : linesC(info, above, source)) {
    const first = l.code.replace('$0', '').split('\n')[0];
    if (first.toLowerCase().startsWith(begin)) add(l.code.replace('$0', '').split('\n').length > 1 ? `${first} …` : first, l.code, l.note, 'line');
  }
  if (!typed) { items.splice(12); return done(at); }
  const lineItems = items.splice(0), startOfLine = word === typed;

  // Single words
  if (word) {
    for (const n of info.names) if (starts(n.name)) add(n.name, n.name, python ? say(n.kind === 'list' ? 'list' : n.kind === 'dict' ? 'dict' : 'variable') : `${n.base}${n.stars ? ` ${'*'.repeat(n.stars)}` : ''}${n.size !== null ? ` [${n.size}]` : ''}, ${say(n.size !== null ? 'array' : n.stars ? 'pointer' : 'variable')}`, 'name');
    for (const f of info.functions) if (f.name !== 'main' && starts(f.name)) add(`${f.name}(${f.inputs.map(x => x.name || x).join(', ')})`, `${f.name}($0)`, say('function'), 'function');
    if (python) { for (const c of Object.keys(info.classes)) if (starts(c)) add(`${c}(${info.classes[c].inputs.join(', ')})`, `${c}($0)`, say('new_class'), 'function'); for (const n of Object.keys(PY_CALLS)) if (starts(n)) call(n); for (const w of PY_WORDS) if (starts(w)) add(w, w, say('word'), 'word'); } else {
      if (!info.top) for (const [n, code] of Object.entries(C_CALLS)) if (starts(n)) { const end = startOfLine && alone; add(`${n}()`, end ? code : code.replace(/;$/, ''), say(n), 'function'); }
      for (const w of C_WORDS) if (starts(w)) add(w, w, say('word'), 'word');
    }
  }
  // Lines and words replace different parts, so lines are kept whole
  const wholeFrom = at - typed.length, words = items.map(i => ({ ...i, code: startOfLine ? i.code : typed.slice(0, typed.length - word.length) + i.code }));
  const exact = w => w.show.replace(/\(.*/, '').toLowerCase() === low;
  items.length = 0;
  for (const i of [...words.filter(w => w.kind !== 'word' && !(w.kind === 'function' && lineItems.length && startOfLine && !exact(w))), ...lineItems, ...words]) if (!items.some(x => x.show === i.show)) items.push(i);
  return word || lineItems.length ? done(wholeFrom) : null;
}

/** What the chosen item writes: { from, text, caret }. New lines get the same spaces at the start. */
export function accept(source, at, { from }, item) {
  const indent = /^\s*/.exec(source.slice(source.lastIndexOf('\n', at - 1) + 1, at))[0], code = item.code.replace(/\n/g, `\n${indent}`), place = code.indexOf('$0');
  return { from, text: code.replace('$0', ''), caret: from + (place < 0 ? code.length : place) };
}
