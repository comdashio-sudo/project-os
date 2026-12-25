const express = require('express'), path = require('path'), crypto = require('crypto');
const store = require('./store'), { apply, view, Refuse } = require('./shop');

const PORT = process.env.PORT || 3000, SECRET = process.env.SESSION_SECRET || '';
// كلمتا السر تُضبطان في الاستضافة، ولا تُكتبان في الملفات
const PASSWORDS = { owner: process.env.OWNER_PASSWORD || '', staff: process.env.STAFF_PASSWORD || '' };
const READY = SECRET.length >= 32 && PASSWORDS.owner.length >= 10 && PASSWORDS.staff.length >= 8 && PASSWORDS.owner !== PASSWORDS.staff;
const day = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // الرياض UTC+3 طول السنة

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const hash = v => crypto.createHash('sha256').update(String(v)).digest(), same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
// تذكرة موقعة 30 يوماً. تغيير كلمة سر دورٍ يُخرج كل من دخل بها.
const sign = (role, t) => crypto.createHmac('sha256', SECRET + PASSWORDS[role]).update(role + t).digest('hex');
const wrong = new Map(), address = req => req.get('x-real-ip') || req.socket.remoteAddress;

const app = express();
app.disable('x-powered-by');
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/login', (req, res) => {
  if (!READY) return res.status(503).json({ error: 'التطبيق لم يُجهّز بعد: كلمات السر ناقصة في إعدادات الاستضافة' });
  if (wrong.size > 5000) wrong.clear();
  const who = address(req), tries = (wrong.get(who) || []).filter(t => Date.now() - t < 5 * 60e3);
  if (tries.length >= 8) return res.status(429).json({ error: 'محاولات كثيرة، انتظر 5 دقائق' });
  const role = ['owner', 'staff'].find(r => same(req.body?.password ?? '', PASSWORDS[r]));
  if (!role) { wrong.set(who, [...tries, Date.now()]); return res.status(401).json({ error: 'كلمة السر غير صحيحة' }); }
  const until = String(Date.now() + 30 * 86400e3);
  res.json({ token: [role, until, sign(role, until)].join('.'), role });
});
function auth(req, res, next) {
  const [role, until, mac] = String(req.get('x-token') || '').split('.');
  if (READY && mac && Object.hasOwn(PASSWORDS, role) && Number(until) > Date.now() && same(mac, sign(role, until))) { req.role = role; return next(); }
  res.status(401).json({ error: 'سجل دخولك من جديد' });
}
app.get('/api/shop', auth, wrap(async (req, res) => {
  const { db, tag } = await store.read();
  res.json(tag && req.query.tag === tag ? { same: true } : { db: view(db, req.role), role: req.role, tag: tag || '' });
}));
app.post('/api/op', auth, wrap(async (req, res) => {
  const { type, ...b } = req.body || {}, now = Date.now();
  const { result, db, tag } = await store.change(day(), db => apply(db, req.role, String(type), b, now));
  res.json({ no: result, db: view(db, req.role), role: req.role, tag });
}));
app.use((err, req, res, next) => {
  if (err instanceof Refuse) return res.status(err.code).json({ error: err.message });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: 'الطلب غير مفهوم' });
  console.error(req.method, req.path, err.message);
  res.status(503).json({ error: 'لم يتم الحفظ. حاول مرة ثانية بعد لحظات' });
});
if (process.env.VERCEL) module.exports = app;
else app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
