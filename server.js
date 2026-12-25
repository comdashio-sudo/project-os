// لفحص النسخة المنشورة فقط، ولا يُسلَّم للعميل: يشغّل الفحص نفسه من داخل النسخة على عنوانها المنشور
const fs = require('fs'), app = require('./app-server.js'), express = require('express'), run = require('./tests.js'), { totals } = require('./merge.js');
const host = express(), seed = JSON.parse(fs.readFileSync(__dirname + '/seed.json', 'utf8'));
const O = process.env.OWNER_PASSWORD, S = process.env.STAFF_PASSWORD;
const base = req => (/^127\./.test(req.headers.host) ? 'http://' : 'https://') + req.headers.host, extra = req => ({ cookie: req.headers.cookie || '' });
const login = async (req, password) => (await (await fetch(base(req) + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', ...extra(req) }, body: JSON.stringify({ password }) })).json()).token;
host.get('/_check', async (req, res) => {
  const t0 = Date.now();
  try {
    const t = await login(req, O);
    const r = await fetch(base(req) + '/api/op', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-token': t, ...extra(req) }, body: JSON.stringify({ type: 'restore', data: { ...seed, next: seed.next } }) });
    if (r.status !== 200) return res.status(500).send('تعذر نقل السجل: ' + r.status + ' ' + (await r.text()).slice(0, 300));
    const out = await run(base(req), O, S, totals([seed]), extra(req));
    res.type('text/plain; charset=utf-8').send(out.map(o => (o.pass ? '✓ ' : '✗ ') + o.name + ' | ' + o.seen).join('\n') + `\n${out.filter(o => o.pass).length}/${out.length} في ${Math.round((Date.now() - t0) / 1000)} ثانية`);
  } catch (e) { res.status(500).type('text/plain').send(String(e.stack)); }
});
host.get('/_count', async (req, res) => { const t = await login(req, O), d = (await (await fetch(base(req) + '/api/shop', { headers: { 'x-token': t, ...extra(req) } })).json()).db; res.json({ devices: d.devices.length, paid: totals([d]).paid, next: d.next }); });
host.get('/_open', async (req, res) => { const t = await login(req, req.query.role === 'staff' ? S : O); res.send(`<script>localStorage.setItem("eslah-token",${JSON.stringify(t)});location.replace("/")</script>`); });
// نسختان من الخادم في اللحظة نفسها: النشرتان تكتبان معاً على السجل نفسه، كل واحدة باسمها
host.get('/_many', async (req, res) => {
  const { tag, at, secs } = req.query, t = await login(req, S), end = +at + secs * 1000, out = { tag, ok: 0, failed: {}, nos: [] };
  await new Promise(r => setTimeout(r, Math.max(0, +at - Date.now()))); out.started = Date.now();
  let n = 0;
  await Promise.all([1, 2, 3].map(async () => { while (Date.now() < end) {
    const i = ++n, r = await fetch(base(req) + '/api/op', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-token': t, ...extra(req) }, body: JSON.stringify({ type: 'add', id: `${tag}-${at}-${i}`, name: `${tag} ${i}`, phone: '0500000000', model: 'آيفون', fault: 'الشاشة', price: 10000, deposit: 1000 }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 200) { out.ok++; out.nos.push(d.no ?? (d.result && d.result.no)); } else out.failed[r.status + ' ' + (d.error || '')] = (out.failed[r.status + ' ' + (d.error || '')] || 0) + 1;
  } }));
  out.ended = Date.now(); res.json(out);
});
// يرد حالاً ويكمل في الخلفية، لتعمل النشرتان معاً في الوقت نفسه. النتيجة في سجل التشغيل و/_last
let last = null;
host.get('/_start', (req, res) => {
  const q = new URLSearchParams(req.query).toString(), run = new Promise(ok => { const l = host.listen(0, '127.0.0.1', () => ok(l.address().port)); }).then(port => fetch(`http://127.0.0.1:${port}/_many?${q}`)).then(r => r.json()).then(o => { last = o; console.log('RACE', JSON.stringify(o)); }, e => { last = String(e); });
  const ctx = globalThis[Symbol.for('@vercel/request-context')]?.get?.(); ctx?.waitUntil?.(run);
  res.json({ background: !!ctx?.waitUntil });
});
host.get('/_last', (req, res) => res.json(last));
host.get('/_audit', async (req, res) => {
  const t = await login(req, O), d = (await (await fetch(base(req) + '/api/shop', { headers: { 'x-token': t, ...extra(req) } })).json()).db, nos = d.devices.map(x => x.no), by = {};
  for (const x of d.devices) { const k = /^(copy\S+) /.exec(x.name); if (k) by[k[1]] = (by[k[1]] || 0) + 1; }
  res.json({ devices: nos.length, repeated: nos.length - new Set(nos).size, next: d.next, by, paid: totals([d]).paid });
});
host.use(app); module.exports = host;
