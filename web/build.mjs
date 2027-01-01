// Builds everything from the same source:
//   ../downloads/pointerlens.html          one offline file
//   ../downloads/pointerlens-vscode.vsix   the VS Code extension
//   ../site/                               the website (can be installed as an app)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const at = p => new URL(p, import.meta.url), read = p => fs.readFileSync(at(p), 'utf8');
const TITLES = ['Copy a value: *p = *q', 'Copy a pointer: p = q', 'Swap by value', 'Swap by pointer', 'Pointer arithmetic', 'Arrays and pointers', 'Variable never set', 'Pointer never set', 'NULL pointer crash', 'malloc and free', 'Use after free', 'Memory leak', 'Double free', 'Outside the array', 'Linked list'];
const samples = fs.readdirSync(at('../programs')).filter(f => f.endsWith('.c')).sort().map((f, i) => ({ id: f.slice(0, 2), title: TITLES[i], source: read(`../programs/${f}`).replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '') }));   // the first comment gives the answer away
samples.push({ id: 'sort', title: 'Bubble sort', source: read('test/c/sorting.c') }, { id: 'rec', title: 'Recursion', source: read('test/c/recursion.c') }, { id: 'bst', title: 'Binary search tree', source: read('test/c/bst.c') }, { id: 'in', title: 'Reading input with scanf', source: read('test/c/input.c'), stdin: '42 2.5\nAsha x\n' });
const PY_TITLES = ['Two names, one list', 'A real copy of a list', 'Two names, one number', '+ and += on a list', 'sort() returns None', 'Give a number to a function', 'Give a list to a function', 'A default list', 'A list of lists', 'Copy a list of lists', 'Dictionary', 'Outside the list', 'Remove while looping', 'Linked list with a class', 'Recursion'];
samples.push(...fs.readdirSync(at('../programs/python')).filter(f => f.endsWith('.py')).sort().map((f, i) => ({ id: `p${f.slice(0, 2)}`, language: 'python', title: PY_TITLES[i], source: read(`../programs/python/${f}`).replace(/^#.*\n+/, '') })));
for (const [id, title, f, stdin] of [['psort', 'Bubble sort', 'sorting'], ['pbst', 'Binary search tree', 'tree'], ['perr', 'try and except', 'errors'], ['pin', 'Reading input', 'input', 'Asha\n70 80 90\n']]) samples.push({ id, language: 'python', title, source: read(`test/py/${f}.py`), stdin });
fs.writeFileSync(at('ui/samples.js'), `// Made by build.mjs from ../programs. Do not edit.\nexport const SAMPLES = ${JSON.stringify(samples, null, 1)};\n`);

const bundle = async (entry, extra) => (await build({ entryPoints: [at(entry).pathname], bundle: true, write: false, charset: 'utf8', target: 'es2022', legalComments: 'none', ...extra })).outputFiles[0].text;
const app = (await bundle('ui/main.js', { format: 'iife' })).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono&display=swap" media="print" onload="this.media=\'all\'">';
// The font (Mukta, SIL Open Font License) is inside the page, so it also works offline.
const font = (set, range) => [400, 600, 700].map(weight => `@font-face{font-family:Mukta;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(at(`node_modules/@fontsource/mukta/files/mukta-${set}-${weight}-normal.woff2`)).toString('base64')}) format("woff2");unicode-range:${range}}`).join('');
const css = read('ui/style.css').replace('/*FONTS*/', () => font('latin', 'U+0000-00FF,U+2000-206F') + font('devanagari', 'U+0900-097F,U+200C-200D,U+25CC'));
const page = links => read('ui/index.html').replace('<!--LINKS-->', () => links).replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => `window.PAGE = '<!DOCTYPE html>\\n' + document.documentElement.outerHTML; {${app}}`);

const single = page(FONTS);
fs.mkdirSync(at('../downloads'), { recursive: true });
fs.writeFileSync(at('../downloads/pointerlens.html'), single);

// The extension
fs.mkdirSync(at('vscode/media'), { recursive: true });
fs.writeFileSync(at('vscode/media/app.js'), app);
fs.writeFileSync(at('vscode/media/app.css'), css);
fs.writeFileSync(at('vscode/media/guide.js'), await bundle('core/guide-extension.js', { format: 'cjs', platform: 'node' }));
fs.writeFileSync(at('vscode/media/body.html'), /<body>([\s\S]*)<script>/.exec(read('ui/index.html'))[1]);
execFileSync(at('node_modules/.bin/vsce').pathname, ['package', '--no-dependencies', '--allow-missing-repository', '--skip-license', '-o', at('../downloads/pointerlens-vscode.vsix').pathname], { cwd: at('vscode').pathname, stdio: ['ignore', 'ignore', 'inherit'] });

// The website
const site = at('../site/'), put = (f, x) => fs.writeFileSync(new URL(f, site), x);
fs.mkdirSync(site, { recursive: true });
put('index.html', page(`${FONTS}<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#1d3fc4">`).replace('<html lang="en">', '<html lang="en" data-site="true">'));
put('manifest.webmanifest', JSON.stringify({ name: 'PointerLens', short_name: 'PointerLens', description: 'Draw what a line of C or Python does to memory', start_url: './', scope: './', display: 'standalone', background_color: '#ffffff', theme_color: '#1d3fc4', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })) }, null, 1));
const version = Buffer.from(await crypto.subtle.digest('SHA-256', Buffer.from(single))).toString('hex').slice(0, 10);
put('sw.js', `// Keeps the app working without internet.
const NAME = 'pointerlens-${version}', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'pointerlens.html', 'pointerlens-vscode.vsix'];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('pointerlens-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
`);
for (const f of ['pointerlens.html', 'pointerlens-vscode.vsix']) fs.copyFileSync(at(`../downloads/${f}`), new URL(f, site));
for (const s of [192, 512]) fs.copyFileSync(at(`ui/icon-${s}.png`), new URL(`icon-${s}.png`, site));
console.log(`built: ${(single.length / 1024).toFixed(0)} KB page, version ${version}`);
