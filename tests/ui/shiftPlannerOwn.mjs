// The Shift Planner on a buyer's own team, typed from nothing: node tests/ui/shiftPlannerOwn.mjs [outdir]. Needs playwright; PLAYWRIGHT and CHROMIUM name where they are.
// The page is committed closed, so this opens its own copy in the browser. Phone and computer, Arabic and English; every figure is read back from the page or the Excel file.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const root = path.resolve(import.meta.dirname, '../../client/public'), out = process.argv[2] ?? '/tmp/shift-own', XLSX = {}; new Function('exports', 'module', 'require', fs.readFileSync(path.join(root, 'tools/kit/vendor/xlsx.full.min.js'), 'utf8'))(XLSX, { exports: XLSX }, () => ({})); fs.mkdirSync(out, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': mime[path.extname(p)] ?? 'application/octet-stream', 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:" }); s.end(p.endsWith('shift-planner/index.html') ? fs.readFileSync(p, 'utf8').replace('data-own="closed"', '') : fs.readFileSync(p)); }).listen(0);
await new Promise(done => server.once('listening', done)); const port = server.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] }); let bad = 0, shots = 0;
for (const lang of ['ar', 'en']) for (const width of [360, 1440]) {
  const t = `${lang} ${width}`, ok = (yes, what) => { if (!yes) { bad++; console.log('FAIL', t, what); } }, ar = lang === 'ar';
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 800 : 900 }, acceptDownloads: true, timezoneId: 'Asia/Riyadh' }), page = await context.newPage(), errors = [], $ = q => page.locator(q);
  await page.clock.setFixedTime(new Date('2026-12-28T09:00:00+03:00')); page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text()); });
  const shot = async name => {
    await page.waitForTimeout(120); const w = await page.evaluate(() => { const off = [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 3).map(e => e.tagName + '.' + e.className + '#' + e.id), small = [...document.querySelectorAll('main button,main select,main input,main textarea,main summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5; }).slice(0, 3).map(e => e.outerHTML.slice(0, 90)); return { off, small, text: document.querySelector('main').innerText }; });
    ok(!w.off.length, name + ' runs off the screen: ' + w.off); ok(!w.small.length, name + ' small to press: ' + w.small); ok(!/undefined|NaN|null|\[object|؟ ·/.test(w.text), name + ' junk: ' + (w.text.match(/.{0,20}(undefined|NaN|null|\[object|؟ ·).{0,20}/) ?? [''])[0]);
    if (!ar) ok(!/[\u0600-\u06FF]/.test(w.text), name + ' Arabic on the English page: ' + (w.text.match(/.*[\u0600-\u06FF].*/) ?? [''])[0]);
    await page.screenshot({ path: `${out}/${lang}-${width}-${name}.png`, fullPage: true }); shots++;
  };
  const load = async () => { await page.goto(`http://localhost:${port}/tools/shift-planner/index.html?lang=${lang}`); await page.waitForTimeout(300); };
  const fill = async q => { await $(q).click(); await page.waitForFunction(() => !document.querySelector('#fix').disabled || document.querySelector('#fix').hidden, null, { timeout: 30000 }); await page.waitForTimeout(80); };
  try {
    await load(); ok(await $('#vWeek').isHidden(), 'nothing of theirs yet'); await $('#toOwn').click(); await shot('1-empty');
    await $('#start1').click(); ok(await $('#sShifts .shift').count() === 2, 'two shifts from the ready shape'); ok(await $('#goWeek').isDisabled(), 'not before there are people');
    await $('#addRole').click(); await page.keyboard.type(ar ? 'طبّاخ' : 'Cook'); await $('#sNeed .one input').first().fill(ar ? 'كاشير' : 'Cashier');
    const zero = $('#sNeed .need1').first().locator('.seven').nth(1).locator('input'); await zero.first().fill('١'); await $('#sNeed .need1').first().locator('.quiet').nth(1).click();
    ok((await $('#sNeed .need1').first().locator('.seven').nth(1).locator('input').evaluateAll(a => a.map(x => x.value))).join('') === '1111111', 'an Arabic digit is read and repeated');
    const team = ar ? ['مثال أحمد', 'مثال سارة', 'مثال خالد', 'مثال هدى', 'مثال ريم', 'مثال سارة'] : ['Example Ahmad', 'Example Sara', 'Example Khaled', 'Example Huda', 'Example Reem', 'example  sara'];
    await $('#names').fill(team.join('\n')); await $('#addNames').click(); ok(await $('.person').count() === 5, 'a repeated name is not added twice'); ok(await $('.warnline').count() === 1, 'and it is said');
    const p = n => $('.person').nth(n); await p(0).locator('summary').click(); await p(0).locator('.pickers').nth(1).locator('button').nth(5).click(); await p(0).locator('.pickers').nth(0).locator('button').nth(1).click(); // Friday off, and a cook too
    await p(1).locator('summary').click(); await p(1).locator('input').nth(1).fill('abc'); ok(await $('#goWeek').isDisabled(), 'letters are not hours'); await p(1).locator('input').nth(1).fill('٤٠'); ok(await $('#goWeek').isEnabled(), 'ready');
    await p(1).locator('.pickers').nth(2).locator('button').nth(1).click(); await shot('2-setup'); // never the evening shift
    await load(); ok(await $('.person').count() === 0 && await $('#week').isVisible(), 'it opens on their week'); await $('#vSetup').click(); ok(await $('.person').count() === 5, 'what was typed is still there after a reload'); ok(/40/.test(await p(1).locator('small').innerText()), 'with its hours');
    await $('#goWeek').click(); await page.waitForTimeout(150); await page.waitForFunction(() => document.querySelectorAll('.c[data-k]').length > 0, null, { timeout: 30000 }); await page.waitForTimeout(100);
    ok(await $('.c[data-bad]').count() === 0, 'no clash'); await shot('3-week');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dashio.shifts.v1'))); let T = await saved(); const start = Object.keys(T.weeks)[0]; ok(start === '2026-12-27', 'the week from Sunday ' + start);
    const check = (T, at) => page.evaluate(([T, at]) => { const M = ShiftTeam, w = M.week(T, at); return ShiftEngine.check(w, M.plan(T, at)); }, [T, at]); let c = await check(T, start); ok(!c.clashes.length, 'checked again: ' + JSON.stringify(c.clashes));
    ok(T.weeks[start].plan[T.staff[0].id][5] === null, 'nothing on a day off'); ok(!T.weeks[start].plan[T.staff[1].id].some(x => x && x.s === T.shifts[1].id), 'nor on a shift they never work');
    // by hand: a day off broken on purpose is said, and undo takes it back
    if (width < 500) await $('#days button').nth(5).click(); const cell = $(`[data-cell="${T.staff[0].id}-5"]`); await cell.click(); await shot('4-box'); await $('#pick button').nth(1).click(); ok(await $('#state').getAttribute('data-tone') === 'bad', 'a broken rule shows'); await shot('5-clash'); await $('#undo').click(); ok(await $('.c[data-bad]').count() === 0, 'undo');
    // away on a day, kept
    await $('#absWho').selectOption(T.staff[2].id); await $('#absDay').selectOption('1'); await shot('6-away'); const use = $('#abs button').first(); if (await use.count()) { await use.click(); T = await saved(); ok(T.staff[2].leave.includes('2026-12-28'), 'the absence is kept by its date'); ok(!(await check(T, start)).clashes.length, 'its replacement breaks nothing'); }
    // next week remembers the last night of this one
    await $('#next').click(); ok(/3/.test(await $('#nav p').innerText()), 'the next week'); await fill('#fix'); T = await saved(); ok(Object.keys(T.weeks).length === 2, 'two weeks saved'); ok(!(await check(T, '2027-01-03')).clashes.length, 'no clash across the two weeks'); await shot('7-next');
    // Excel
    await page.evaluate(() => { window.DASHIO_ENTITLEMENT = { 'shift-planner': true }; }); const [file] = await Promise.all([page.waitForEvent('download'), $('#toXlsx').click()]); const to = `${out}/${lang}-${width}.xlsx`; await file.saveAs(to);
    const book = XLSX.read(fs.readFileSync(to), { type: 'buffer' }), at = i => XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[i]], { header: 1 }), lines = at(1).slice(1), plan = T.weeks['2027-01-03'].plan, count = Object.values(plan).flat().filter(Boolean).length; ok(book.SheetNames.length === 5, 'five sheets'); ok(lines.length === count, `a line for each shift: ${lines.length} of ${count}`);
    T.staff.forEach((x, i) => { const h = lines.filter(l => l[2] === x.name).reduce((a, l) => a + l[7], 0); ok(at(0)[i + 2][8] === h && at(2)[i + 1][1] === h, 'hours of ' + x.name); });
    // a changed shift does not rewrite a week that has ended
    await page.clock.setFixedTime(new Date('2027-01-05T09:00:00+03:00')); await load(); await $('#prev').click(); ok(await $('#fix').isHidden(), 'a past week is to read only'); await shot('8-past'); T = await saved(); ok(Boolean(T.weeks[start].past), 'and is closed with its own hours');
    await $('#vExample').click(); ok(await $('#state').getAttribute('data-tone') === 'bad' && await $('#nav').isHidden(), 'the example is still there'); await page.locator('#dk-lang').click(); await page.waitForTimeout(80); await $('#vWeek').click(); await page.waitForTimeout(80); ok(await $('#nav').isVisible(), 'and back to their week');
  } catch (e) { bad++; console.log('FAIL', t, String(e).slice(0, 500)); await page.screenshot({ path: `${out}/${lang}-${width}-stopped.png`, fullPage: true }); }
  ok(!errors.length, 'errors ' + errors.slice(0, 3)); await context.close();
}
await browser.close(); server.close(); console.log(bad ? `${bad} FAILED` : `ALL PASSED, ${shots} pictures`); process.exit(bad ? 1 : 0);
