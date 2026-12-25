// سجل المحل في ملف واحد. على الاستضافة: تخزين خاص دائم. على الجهاز: ملف محلي.
// كل حفظ يشترط أن الملف لم يتغير منذ قراءته، فلا يمسح كاونترٌ ما سجّله الآخر معه.
const crypto = require('crypto');
const { blank } = require('./shop');
const PRE = process.env.BLOB_PREFIX || '', FILE = PRE + 'shop.json';
class Conflict extends Error {}

function cloud() {
  const { get, put } = require('@vercel/blob');
  const body = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
  return {
    async read() {
      // بلا ضغط: الضغط يغيّر بصمة الملف (تبدأ بـ W/) فيُرفض كل حفظ بعدها
      const r = await get(FILE, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
      if (!r || r.statusCode !== 200) return { db: blank(), tag: null };
      return { db: JSON.parse(await new Response(r.stream).text()), tag: r.blob.etag.replace(/^W\//, '') };
    },
    async write(db, tag) {
      try {
        const r = await put(FILE, JSON.stringify(db), { ...body, ...(tag ? { allowOverwrite: true, ifMatch: tag } : {}) });
        return r.etag.replace(/^W\//, '');
      } catch (e) {
        if (/precondition|already exists/i.test(e.name + e.message)) throw new Conflict();
        throw e;
      }
    },
    async backup(day, db) { await put(`${PRE}backup/${day}.json`, JSON.stringify(db), body).catch(() => {}); },
  };
}

function local(dir) {
  const fs = require('fs'), path = require('path'), f = path.join(dir, FILE);
  const now = () => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
  const tagOf = s => s && crypto.createHash('sha1').update(s).digest('hex');
  const wait = () => new Promise(r => setTimeout(r, 15));
  return {
    async read() { const s = now(); await wait(); return { db: s ? JSON.parse(s) : blank(), tag: tagOf(s) }; },
    async write(db, tag) {
      await wait();
      if (tagOf(now()) !== tag) throw new Conflict();
      const s = JSON.stringify(db); fs.writeFileSync(f + '.tmp', s); fs.renameSync(f + '.tmp', f); return tagOf(s);
    },
    async backup(day, db) {
      fs.mkdirSync(path.join(dir, 'backup'), { recursive: true });
      const b = path.join(dir, 'backup', day + '.json');
      if (!fs.existsSync(b)) fs.writeFileSync(b, JSON.stringify(db));
    },
  };
}

const s = process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN ? cloud() : local(process.env.DATA_DIR || __dirname);
exports.read = () => s.read();
// change(db) يعدّل السجل أو يرمي خطأ. لا يصل الرد إلى الكاونتر إلا بعد أن يُحفظ التعديل فعلاً.
// والطلبات التي تصل إلى الخادم نفسه تنتظر دورها، فلا تتصادم إلا مع نسخة أخرى من الخادم.
let turn = Promise.resolve();
exports.change = (day, change) => { const mine = turn.then(() => save(day, change)); turn = mine.catch(() => {}); return mine; };
async function save(day, change) {
  for (let i = 0; i < 12; i++) {
    const { db, tag } = await s.read(), before = JSON.stringify(db), result = change(db);
    try {
      if (tag && db.day !== day) await s.backup(day, JSON.parse(before)); // نسخة واحدة كل يوم، قبل أول تعديل فيه
      db.day = day;
      return { result, db, tag: await s.write(db, tag) };
    } catch (e) {
      if (!(e instanceof Conflict)) throw e;
      await new Promise(r => setTimeout(r, 30 + Math.random() * 120 * (i + 1)));
    }
  }
  throw new Error('busy');
}
