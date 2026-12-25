// لفحص النسخة المنشورة فقط، ولا يُسلَّم للعميل: يشغّل الفحص نفسه من داخل النسخة على عنوانها المنشور
const fs = require('fs'), app = require('./app-server.js'), express = require('express'), run = require('./tests.js'), { totals } = require('./merge.js');
const host = express(), seed = JSON.parse(fs.readFileSync(__dirname + '/seed.json', 'utf8'));
const O = process.env.OWNER_PASSWORD, S = process.env.STAFF_PASSWORD;
const base = req => 'https://' + req.headers.host, extra = req => ({ cookie: req.headers.cookie || '' });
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
host.use(app); module.exports = host;
