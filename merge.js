// يجمع نسختي الكمبيوترين في سجل واحد: node merge.js كاونتر1.json كاونتر2.json الناتج.json
// أرقام الكاونتر الأول تبقى كما هي. ورقم الكاونتر الثاني يبقى إن لم يُستعمل، وإلا يأخذ رقماً جديداً ويُحفظ القديم لأنه مطبوع في يد الزبون.
const fs = require('fs'), { valid, paid } = require('./shop');
function merge(a, b) {
  for (const [n, d] of [['الأول', a], ['الثاني', b]]) if (!valid(d)) throw new Error('نسخة الكاونتر ' + n + ' غير سليمة. لم نغيّر شيئاً');
  const devices = a.devices.map(d => ({ ...d })), used = new Set(devices.map(d => d.no)), twice = [];
  let next = Math.max(a.next, b.next), renumbered = 0;
  for (const d of [...b.devices].sort((x, y) => x.no - y.no)) {
    const like = a.devices.find(x => x.phone === d.phone && x.model === d.model && Math.abs(x.at - d.at) < 36 * 3600e3);
    const x = { ...d };
    if (used.has(d.no)) { x.was = d.no; x.no = next++; renumbered++; }
    if (like) twice.push([like.no, x.no]);
    used.add(x.no); devices.push(x);
  }
  return { db: { next, devices, trash: [], seen: [], shop: a.shop }, renumbered, twice };
}
// دخل كل يوم في الرياض، وعدد الأجهزة في كل حالة: نقارنها قبل الجمع وبعده
const totals = list => { const t = { devices: 0, paid: 0, price: 0, days: {}, status: [0, 0, 0, 0] }; for (const db of list) for (const d of db.devices) { t.devices++; t.price += d.price; t.paid += paid(d); t.status[d.status]++; for (const p of d.pays) { const k = new Date(p.at + 3 * 3600e3).toISOString().slice(0, 10); t.days[k] = (t.days[k] || 0) + p.amt; } } t.days = Object.fromEntries(Object.entries(t.days).sort()); return t; };
module.exports = { merge, totals };
if (require.main === module) {
  const [a, b] = process.argv.slice(2, 4).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))), r = merge(a, b);
  const before = totals([a, b]), after = totals([r.db]);
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('المجاميع لا تطابق. لم نكتب شيئاً');
  fs.writeFileSync(process.argv[4], JSON.stringify(r.db));
  // أجهزة ما زالت في المحل وتغيّر رقمها: ورقة تُطبع لإعادة ترقيمها
  const relabel = r.db.devices.filter(d => d.was && d.status < 3).map(d => `${d.was} صار ${d.no}  ${d.model}  ${d.name}`);
  fs.writeFileSync(process.argv[4].replace(/\.json$/, '') + '-أرقام-للتغيير.txt', `الرقم القديم ثم الجديد (${relabel.length} جهاز)\n${relabel.join('\n')}\n`);
  console.log(`الأجهزة ${after.devices}، المدفوع ${after.paid / 100} ريال، أيام الدخل ${Object.keys(after.days).length}: مطابقة قبل الجمع وبعده.\nأرقام تغيّرت لأنها مكررة: ${r.renumbered}. أجهزة ربما سُجّلت مرتين، للمراجعة: ${r.twice.map(x => x.join(' و')).join('، ') || 'لا شيء'}`);
}
