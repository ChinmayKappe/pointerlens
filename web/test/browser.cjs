// Uses the built page the way a student would. Needs Playwright:  node test/browser.cjs [folder for pictures]
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), http = require('node:http');
const down = path.join(__dirname, '../../downloads'), site = path.join(__dirname, '../../site'), shots = process.argv[2];
const file = 'file://' + path.join(down, 'pointerlens.html');

(async () => {
  const browser = await chromium.launch(), errors = [];
  const open = async (url, options = {}) => { const c = await browser.newContext({ viewport: { width: 1360, height: 900 }, ...options }), p = await c.newPage(); p.setDefaultTimeout(5000); await p.route(/googleapis|gstatic/, r => (options.fonts ? r.continue() : r.abort())); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); return p; };
  const shot = (p, name, full = false) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage: full });
  const test = async (name, f) => { await f(); console.log('ok  ', name); };
  const end = async p => { if (await p.locator('#last').isEnabled()) await p.click('#last'); };
  const cell = (p, key) => p.locator(`#memory [data-key="${key}"]`);
  const toLine = async (p, code) => { for (let i = 0; i < 60; i++) { if ((await p.locator('#status').innerText()).includes(code)) return; await p.click('#next'); } throw new Error(`never reached ${code}`); };

  const p = await open(file);
  await test('step, drag an arrow, get the code you drew, hints, real memory', async () => {
    await toLine(p, '*p = *q;'); await shot(p, 'lab');
    await p.click('#draw');
    await cell(p, '0|p').locator('rect').scrollIntoViewIfNeeded();
    const a = await cell(p, '0|p').locator('rect').boundingBox(), b = await cell(p, '0|b').locator('rect').boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + 10); await p.mouse.down(); await p.mouse.move(a.x + 60, a.y - 20, { steps: 4 }); await p.mouse.move(b.x + b.width / 2, b.y + 10, { steps: 4 }); await p.mouse.up();
    await p.click('[data-do=check]');
    const text = await p.locator('.reply').innerText(); assert.match(text, /p = q;/); assert.match(text, /\*p = \*q;/);
    await p.click('[data-do=hint]'); await p.click('[data-do=hint]'); assert.match(await p.locator('.reply').innerText(), /the box that p points to/);
    await p.click('[data-do=show]'); assert.equal(await p.locator('#memory svg.diagram').count(), 2); await shot(p, 'reveal');
    await p.click('[data-do=next]'); assert.match(await p.locator('#status').innerText(), /printf/);
  });
  await test('draw with the keyboard only', async () => {
    await p.click('#prev'); await p.focus('#draw'); await p.keyboard.press('Enter');
    await cell(p, '0|a').focus(); await p.keyboard.press('Enter'); await p.keyboard.type('9'); await p.keyboard.press('Enter');
    await p.focus('[data-do=check]'); await p.keyboard.press('Enter');
    assert.match(await p.locator('.reply').innerText(), /Correct/);
    await p.click('[data-do=next]');
  });
  await test('draw by clicking boxes', async () => {
    await p.selectOption('#sample', '02'); await toLine(p, 'p = q;'); await p.click('#draw');
    await cell(p, '0|p').click(); await p.click('.pop [data-set="-> b"]');
    await cell(p, '0|a').click(); await p.fill('.pop input', 'cat'); await p.click('.pop form button'); assert.match(await p.locator('.pop .bad').innerText(), /not a number/);
    await p.click('[data-close]'); await p.click('[data-do=check]'); assert.match(await p.locator('.reply').innerText(), /Correct/); await p.click('[data-do=next]');
  });
  await test('Python: switch, draw a wrong picture, get the line, add a box', async () => {
    const q = await open(file), at = key => q.locator(`#memory [data-key="${key}"]`), say = () => q.locator('.reply').innerText();
    await q.click('#lab [data-code=python]'); assert.match(await q.locator('#code').inputValue(), /b = a/); assert.match(await q.locator('#sample').innerText(), /default list/); assert.doesNotMatch(await q.locator('#sample').innerText(), /Double free/);
    await toLine(q, 'b = a'); await q.click('#draw');
    await at('0|b').click(); await q.click('.pop [data-set=new]'); await shot(q, 'py-draw'); await q.click('[data-do=check]');
    assert.match(await say(), /b = a\.copy\(\)/); await q.click('[data-do=hint]'); await q.click('[data-do=hint]'); assert.match(await say(), /never copies an object/); await q.click('[data-do=show]'); await shot(q, 'py-reveal'); await q.click('[data-do=next]');
    assert.match(await q.locator('#status').innerText(), /append/); await q.click('#draw');
    await at('heap|list#1+').click(); await q.fill('.pop input', 'four'); await q.click('.pop form button'); assert.match(await q.locator('.pop .bad').innerText(), /quotes/);
    await q.fill('.pop input', '4'); await q.click('.pop form button'); await shot(q, 'py-append'); await q.click('[data-do=check]'); assert.match(await say(), /Correct/); await q.click('[data-do=next]');
    await q.selectOption('#sample', 'p11'); await toLine(q, 'stock["ruler"] = 7'); await q.click('#draw');
    await at('heap|dict#1+').click(); await q.fill('.pop input', '"ruler"'); await q.click('.pop form button'); await q.fill('.pop input', '7'); await q.click('.pop form button'); await q.click('[data-do=check]'); assert.match(await say(), /Correct/); await q.click('[data-do=next]');
    await q.click('#last'); assert.match(await q.locator('#problems').innerText(), /KeyError: 'bag'/); await shot(q, 'py-error');
    await q.context().close();
  });
  await test('Python: drag an arrow to an object, and keep both programs', async () => {
    const q = await open(file);
    await q.click('#lab [data-code=python]'); await toLine(q, 'b = a'); await q.click('#draw');
    const box = async s => { const l = q.locator(s); await l.scrollIntoViewIfNeeded(); return l.boundingBox(); }, a = await box('#memory [data-key="0|b"] rect'), b = await box('#memory [data-object="list#1"] rect');
    await q.mouse.move(a.x + a.width / 2, a.y + 10); await q.mouse.down(); await q.mouse.move(a.x + 90, a.y + 5, { steps: 4 }); await q.mouse.move(b.x + 12, b.y + 12, { steps: 4 }); await q.mouse.up();
    await q.click('[data-do=check]'); assert.match(await q.locator('.reply').innerText(), /Correct/); await q.click('[data-do=next]');
    await q.fill('#code', 'mine = 1\nx = mine'); await q.waitForTimeout(450);
    await q.click('#lab [data-code=c]'); assert.match(await q.locator('#code').inputValue(), /int main/);
    await q.reload(); await q.click('#lab [data-code=python]'); assert.match(await q.locator('#code').inputValue(), /mine = 1/);
    await q.fill('#code', 'n = input("How many? ")\nprint("<b>" + n)'); await q.waitForTimeout(450); await end(q); assert.match(await q.locator('#status').innerText(), /waiting for input/);
    await q.fill('#stdin', '3'); await q.waitForTimeout(450); await end(q); assert.match(await q.locator('#printed').innerText(), /<b>3/);
    await q.focus('#code'); await q.keyboard.press('Control+A'); await q.keyboard.type('for i in range(2):\nprint(i)'); assert.equal(await q.locator('#code').inputValue(), 'for i in range(2):\n    print(i)');
    await q.context().close();
  });
  await test('Python practice, and Marathi', async () => {
    const q = await open(file + '#practice');
    await q.click('#practice [data-code=python]'); assert.equal(await q.locator('#progress button').count(), 8); await shot(q, 'py-practice');
    await q.locator('#progress button').nth(0).click(); const target = await q.locator('#work [data-key]').evaluateAll(l => l.map(x => x.dataset.key).find(k => document.querySelector(`[data-key="${CSS.escape(k)}"]`).classList.contains('blank')));
    await q.locator(`#work [data-key="${target}"]`).click(); await q.click('.pop [data-set=new]'); await q.click('[data-do=check]'); assert.match(await q.locator('.reply').innerText(), /not right yet/);
    assert.match(await q.locator('#my-code').inputValue(), /^PL2-/);
    await q.selectOption('#language', 'mr'); assert.match(await q.locator('#progress').innerText(), /list कॉपी होते/); await shot(q, 'py-marathi');
    await q.click('#practice [data-code=c]'); assert.equal(await q.locator('#progress button').count(), 7);
    await q.context().close();
  });
  await test('did you mean this line: C and Python', async () => {
    const q = await open(file);
    await q.fill('#code', '#include <stdio.h>\nint main(void) {\n    int marks[3] = {4, 5, 6}\n    for (int i = 0; i < 3; i++) {\n        prinft("%d\\n", marks[i]);\n    return 0;\n}\n');
    await q.waitForSelector('#fixes li'); assert.equal(await q.locator('#fixes li').count(), 3); await shot(q, 'fix');
    await q.locator('[data-fix="1"]').click(); assert.match(await q.inputValue('#code'), /printf\("%d/); await q.waitForFunction(() => document.querySelectorAll('#fixes li').length === 2);
    await q.click('[data-fix=all]'); await q.waitForFunction(() => document.getElementById('fixes').hidden); assert.ok(await q.locator('#draw').isVisible());
    await q.click('#last'); assert.match(await q.locator('#printed').innerText(), /4\s+5\s+6/); await q.focus('#code'); await q.keyboard.press('Control+z'); assert.doesNotMatch(await q.inputValue('#code'), /\{4, 5, 6\};/);
    await q.click('#lab [data-code=python]'); await q.fill('#code', 'x = "5"\nprint(x + 2)\n'); await q.waitForSelector('[data-other="1"]'); await q.selectOption('#language', 'mr'); assert.match(await q.locator('#fixes').innerText(), /ही ओळ वापरा/); await q.click('[data-other="1"]'); assert.equal(await q.inputValue('#code'), 'x = "5"\nprint(int(x) + 2)\n');
    await q.fill('#code', 'print("<img src=x onerror=boom()>" + 2)'); await q.waitForSelector('#fixes li'); assert.equal(await q.locator('#fixes img').count(), 0);
  });
  await test('the guide: off at first, then a list while typing', async () => {
    const q = await open(file), type = s => q.keyboard.type(s), shown = () => q.locator('.guide').isVisible();
    await q.click('#lab [data-code=python]'); await q.fill('#code', ''); await type('pri'); assert.ok(!await shown(), 'off until ticked');
    await q.fill('#code', ''); await q.check('#guide'); assert.ok(await shown()); await q.keyboard.press('Escape'); assert.ok(!await shown());
    await type('marks = [40, 55]'); await q.keyboard.press('Enter'); assert.ok(await shown()); await q.keyboard.press('Enter'); assert.equal(await q.inputValue('#code'), 'marks = [40, 55]\n\n', 'Enter on an empty line is only a new line');
    await type('for'); await shot(q, 'guide'); await q.keyboard.press('Enter'); await type('pri'); await q.keyboard.press('Tab'); assert.equal(await q.inputValue('#code'), 'marks = [40, 55]\n\nfor item in marks:\n    print(item)');
    await q.keyboard.press('Escape'); await q.keyboard.press('Enter'); await type('marks.'); await q.locator('.guide [role=option]', { hasText: 'append()' }).click(); await type('9'); assert.match(await q.inputValue('#code'), /marks\.append\(9\)$/);
    await q.keyboard.press('Control+Space'); const box = await q.locator('.guide').evaluate(e => [getComputedStyle(e).overflowY, e.scrollHeight > 0]); assert.equal(box[0], 'auto');
    await q.reload(); await q.waitForSelector('#memory svg'); assert.ok(await q.locator('#guide').isChecked(), 'remembered'); await q.uncheck('#guide'); await q.focus('#code'); await q.keyboard.press('Control+End'); await type('\npri'); assert.ok(!await shown(), 'off again');
  });
  await test('time machine for a double free', async () => {
    await p.selectOption('#sample', '13');
    const s = p.locator('.story button'); assert.equal(await s.count(), 3);
    await s.nth(1).click(); assert.match(await p.locator('#status').innerText(), /free\(a\)/); await shot(p, 'story');
  });
  await test('typing code: errors, input, never-ending loops, hostile text', async () => {
    const type = async s => { await p.fill('#code', s); await p.waitForTimeout(450); };
    await type('int main(void) {\n    int x = 5\n    return x;\n}\n'); assert.match(await p.locator('#memory').innerText(), /expected ';'/);
    await type('#include <stdio.h>\nint main(void) {\n    int n;\n    scanf("%d", &n);\n    printf("<img src=x onerror=boom()>%d", n * 2);\n}\n');
    await end(p); assert.match(await p.locator('#status').innerText(), /waiting for input/);
    await p.fill('#stdin', '21'); await p.waitForTimeout(450); await end(p); assert.match(await p.locator('#printed').innerText(), /<img src=x onerror=boom\(\)>42/);
    await type('int main(void) {\n    while (1);\n}\n'); await end(p); assert.match(await p.locator('#status').innerText(), /never ends/);
  });
  await test('follow a file saved in another editor', async () => {
    await p.evaluate(() => { window.saved = new File(['int main(void) {\n    int first = 1;\n    return 0;\n}'], 'a.c', { lastModified: 1 }); window.showOpenFilePicker = async () => [{ name: 'a.c', getFile: async () => window.saved }]; });
    await p.click('#follow'); await p.locator('#editor pre', { hasText: 'first' }).waitFor();
    await p.evaluate(() => { window.saved = new File(['int main(void) {\n    int second = 2;\n    return 0;\n}'], 'a.c', { lastModified: 2 }); });
    await p.locator('#editor pre', { hasText: 'second' }).waitFor(); await p.click('#follow'); assert.equal(await p.locator('#followed').innerText(), '');
  });
  await test('every sample opens at every step', async () => {
    for (const language of ['python', 'c']) { await p.click(`#lab [data-code=${language}]`);
    for (const v of await p.locator('#sample option').evaluateAll(o => o.map(x => x.value).filter(Boolean))) { await p.selectOption('#sample', v); for (let i = 0; i < 12 && !(await p.locator('#next').isDisabled()); i++) await p.click('#next'); assert.ok(await p.locator('#memory svg, #memory .quiet').count()); } }
  });
  await test('practice: draw, then write the line', async () => {
    await p.click('nav a[href="#practice"]');
    await p.click('[data-idea=pointer_copy_copies_value]');
    await p.click('[data-do=check]'); assert.ok(await p.locator('.reply .bad').count()); await shot(p, 'practice');
    assert.match(await p.locator('[data-idea=pointer_copy_copies_value] small').innerText(), /0 of 1/);
    await p.evaluate(() => localStorage.setItem('pointerlens.record', '{"pointer_copy_copies_value":{"right":3,"wrong":0}}'));
    for (let i = 0; i < 40 && !(await p.locator('#line').count()); i++) await p.click('[data-idea=pointer_copy_copies_value]');
    await p.fill('#line', 'int zz = 1;'); await p.click('#write button'); await p.waitForSelector('#verdict .bad');
    await p.click('[data-show]'); const line = await p.locator('#verdict code').innerText();
    await p.fill('#line', line); await p.click('#write button'); assert.ok(await p.locator('#verdict .good').count()); await shot(p, 'write');
    assert.match(await p.inputValue('#my-code'), /^PL1-/);
  });
  await test('teacher page, Marathi, offline download', async () => {
    const code = await p.inputValue('#my-code');
    await p.click('nav a[href="#class"]'); await p.waitForSelector('.heat'); assert.equal(await p.locator('.heat tbody tr').count(), 15); await shot(p, 'class');
    await p.fill('#codes', code); assert.equal(await p.locator('.heat thead th').count(), 3);
    await p.selectOption('#language', 'mr'); assert.match(await p.locator('#class h1').innerText(), /वर्गाची/);
    await p.click('nav a[href="#lab"]'); await p.selectOption('#sample', '11'); await shot(p, 'marathi'); await p.selectOption('#language', 'en');
    await p.click('nav a[href="#get"]'); await shot(p, 'get');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#get-file')]), saved = await d.path(), copy = `${saved}.html`; fs.copyFileSync(saved, copy);
    const q = await open('file://' + copy); assert.ok(await q.locator('#memory svg').count(), 'the saved page works'); fs.unlinkSync(copy);
  });
  await test('no sideways scrolling on phones and in narrow panes', async () => {
    for (const width of [360, 400, 700]) for (const colorScheme of ['light', 'dark']) {
      const q = await open(file, { viewport: { width, height: 800 }, colorScheme, hasTouch: true });
      for (const tab of ['lab', 'practice', 'class', 'get']) { await q.click(`nav a[href="#${tab}"]`); if (tab === 'lab') { await q.selectOption('#sample', '15'); await q.click('#last'); await q.click('#prev'); } const w = await q.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= width, `${tab} at ${width}: ${w}`); if (['lab', 'practice'].includes(tab)) { await q.click(`#${tab} [data-code=python]`); if (tab === 'lab') { await q.selectOption('#sample', 'p14'); await toLine(q, 'total += at.data'); } const v = await q.evaluate(() => document.documentElement.scrollWidth); assert.ok(v <= width, `Python ${tab} at ${width}: ${v}`); if (width === 400) await shot(q, `phone-py-${tab}-${colorScheme}`, true); await q.click(`#${tab} [data-code=c]`); } if (width === 400) await shot(q, `phone-${tab}-${colorScheme}`); }
      await q.context().close();
    }
  });
  await test('the website works without internet after one visit', async () => {
    const types = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
    const server = http.createServer((q, r) => { const f = path.join(site, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' }).end(fs.readFileSync(f)); });
    await new Promise(r => server.listen(0, r));
    const url = `http://localhost:${server.address().port}/`, q = await open(url);
    await q.evaluate(() => navigator.serviceWorker.ready); await q.waitForFunction(() => navigator.serviceWorker.controller);
    server.closeAllConnections(); server.close(); await q.context().setOffline(true);
    await q.reload(); assert.ok(await q.locator('#memory svg').count());
  });
  assert.deepEqual(errors, []);
  await browser.close(); console.log('all browser checks passed');
})().catch(e => { console.error(e); process.exit(1); });
