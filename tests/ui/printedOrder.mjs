// Where the words and figures of an Arabic line really stand, on the screen and on the page that is printed or kept as a PDF. A check that reads the text never sees a swap: «3/5 ÷ 1/2» was
// right in the file and printed as «1/2 ÷ 3/5» (2026-12-26). Every tool page is opened with its example; those that print must print; Latin names are typed where the page takes them.
// The Word files are checked in shared/printedOrder.test.ts. PLAYWRIGHT=… CHROMIUM=… node tests/ui/printedOrder.mjs
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright'), root = path.resolve(import.meta.dirname, '../../client/public');
const PRINTS = ['cashflow-simulator', 'cv-studio', 'feasibility-builder', 'instant-dashboard', 'menu-profit', 'property-simulator', 'quote-builder', 'report-factory', 'shop-stock', 'smart-compare'];
const ENGLISH_LISTS = { 'profit-lens': /Salla help|DASHIO · Profit Lens/ }; // names of English pages, in an English list
const slugs = fs.readdirSync(path.join(root, 'tools')).filter(d => fs.existsSync(path.join(root, 'tools', d, 'index.html')) && !process.argv[3] || process.argv[3] === d);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  const body = fs.readFileSync(p); s.writeHead(200, { 'content-type': mime[path.extname(p)] ?? 'application/octet-stream' }); s.end(p.endsWith('index.html') ? body.toString('utf8').replace(' data-own="closed"', '') : body); }).listen(0);
await new Promise(done => server.once('listening', done));

/** Two neighbours with a sign or an Arabic comma between them, on one line, where the second does not stand to the left of the first. */
const look = () => {
  const out = [], word = /[0-9A-Za-z\u0660-\u0669]+(?:[.,/:%°٪⁄@_#&'\u200E-]+[0-9A-Za-z\u0660-\u0669]+)*/g, sign = /[،؛•|·÷×+−=<>]|\s[-–]\s/, blocks = new Map(), walk = document.createTreeWalker(document.body, 4);
  for (let n; (n = walk.nextNode());) { if (!n.data.trim() || /^(SCRIPT|STYLE|OPTION|TITLE|TEXT|TSPAN)$/i.test(n.parentElement.tagName)) continue; let b = n.parentElement; while (b && /^(inline|contents)$/.test(getComputedStyle(b).display)) b = b.parentElement; if (b && getComputedStyle(b).direction === 'rtl') (blocks.get(b) ?? blocks.set(b, []).get(b)).push(n); }
  for (const [block, nodes] of blocks) {
    const at = nodes.flatMap(n => Array.from({ length: n.length }, (_, i) => [n, i])), text = nodes.map(n => n.data).join(''), words = [...text.matchAll(word)];
    const box = m => { const r = document.createRange(), a = at[m.index], z = at[m.index + m[0].length - 1]; r.setStart(a[0], a[1]); r.setEnd(z[0], z[1] + 1); return r.getBoundingClientRect(); };
    words.slice(1).forEach((z, k) => { const a = words[k], gap = text.slice(a.index + a[0].length, z.index); if (/[\u0621-\u064A]/.test(gap) || !sign.test(gap)) return; const x = box(a), y = box(z); if (!x.width || !y.width || Math.abs(x.top - y.top) > x.height * 0.8) return;
      let e = at[a.index][0].parentElement, ltr = false; for (; e && e !== block; e = e.parentElement) if (getComputedStyle(e).direction === 'ltr' && e.contains(at[z.index][0])) ltr = true; // an address or a formula set left to right on purpose
      if (!ltr && y.left > x.left) out.push(`${a[0]}${gap}${z[0]} in: ${text.trim().replace(/\s+/g, ' ').slice(0, 120)}`); });
  }
  return [...new Set(out)];
};
const pair = t => [t, ''], CV = { name: pair('عمر المثالي'), role: pair('محاسب'), city: pair('جدة'), phone: '0500000000', mail: 'omar@example.com', link: 'linkedin.com/in/omar', summary: pair('أعمل على Odoo، Excel، SAP'), courses: [], tongues: [{ id: 'g', t: pair('IELTS'), level: 2 }], studies: [{ id: 's', what: pair('CMA'), at: pair('IMA'), year: 2019 }],
  jobs: [{ id: 'j', title: pair('كاشير'), at: pair('Example Market'), from: 24260, to: null, points: ['استخدمت Kafka، Redis، Docker في العمل', 'الفروع 111، 222، 333', 'أنظمة Maya، 777، Blender', 'بين 2011 - 2013 في الفرع', 'نسب 41%، 63%'].map((t, i) => ({ id: `p${i}`, t: pair(t) })) }], skills: ['Figma', 'ISO 9001', 'Slack'].map((t, i) => ({ id: `k${i}`, t: pair(t) })) };
const typed = {
  'cv-studio': async p => { await p.evaluate(cv => window.DK.save('mine', { cv, ad: '', picks: {}, gaps: {}, look: 'plain', tone: 'navy', both: 'ar', let3: { job: '', firm: '', mine: false, text: '' } }), CV); await p.reload(); await p.waitForTimeout(300); },
  'feasibility-builder': async p => { await p.locator('#city').fill('Jeddah'); const items = p.locator('#items input:not([inputmode]):not([type=checkbox])'); for (const [i, t] of ['POS • iPad', 'Oven، Mixer'].entries()) await items.nth(i).fill(t); await p.waitForTimeout(300); },
  'property-simulator': async p => { await p.locator('#btnOwn').click(); await p.locator('#b-name').fill('Unit 12، Tower B'); for (const [k, v] of Object.entries({ price: 750000, buy: 5, down: 30, rate: 4.5, years: 20, rent: 4000, empty: 2, upkeep: 10, hold: 5, alt: 4 })) { await p.locator(`#b-${k}`).fill(String(v)); await p.locator(`#b-${k}`).dispatchEvent('change'); } await p.waitForTimeout(300); },
  'instant-dashboard': async p => { await p.locator('button:has-text("جرّب ملفاً")').first().click(); await p.waitForTimeout(700); await p.locator('#pdf').click(); await p.locator('[data-act="print"]').first().click(); },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] }); let bad = 0;
const run = async slug => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), page = await context.newPage(), fail = what => { bad++; console.log('FAIL', slug, what); }, known = ENGLISH_LISTS[slug];
  await page.addInitScript(() => { window.DASHIO_ENTITLEMENT = new Proxy({}, { get: () => true }); window.__prints = 0; window.print = () => { window.__prints++; window.dispatchEvent(new Event('beforeprint')); }; });
  await page.goto(`http://localhost:${server.address().port}/tools/${slug}/index.html?lang=ar`); await page.waitForTimeout(400); if (typed[slug]) await typed[slug](page);
  const check = async where => { for (const line of await page.evaluate(look)) if (!known?.test(line) && !(slug === 'feasibility-builder' && where === 'screen')) fail(`${where}: ${line}`); };
  await check('screen');
  if (PRINTS.includes(slug)) { if (!await page.evaluate(() => window.__prints)) for (const b of await page.locator('button:visible').all()) if (/PDF|اطبع|طباعة/.test(await b.textContent().catch(() => '')) && await b.isEnabled()) { await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForFunction(() => window.__prints, null, { timeout: 5000 }).catch(() => {}); break; } if (!await page.evaluate(() => window.__prints)) fail('its print button did not print'); }
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(150); await check('print'); await context.close();
};
const queue = [...slugs]; await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await run(queue.shift()); }));
await browser.close(); server.close(); if (!bad) console.log(`ok   ${slugs.length} tool pages in Arabic, ${PRINTS.length} of them printed: every figure and Latin word stands where it is written`);
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
