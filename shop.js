// قواعد المحل: كل عملية تأخذ السجل وتعدّله أو ترفض بسبب مفهوم. لا تعرف شيئاً عن التخزين ولا عن الشبكة.
class Refuse extends Error { constructor(msg, code = 409) { super(msg); this.code = code; } }
const paid = d => d.pays.reduce((s, p) => s + p.amt, 0), left = d => d.price - paid(d);
const blank = () => ({ next: 1001, devices: [], trash: [], seen: [], shop: { name: 'إصلاح سريع', phone: '', address: '', note: 'احتفظ بهذا الإيصال لاستلام جهازك.' } });
const KINDS = ['deposit', 'payment', 'refund'];
const text = (v, max, name) => { const t = (typeof v === 'string' ? v : '').trim().slice(0, max); if (!t && name) throw new Refuse('اكتب ' + name, 400); return t; };
const halalas = (v, name) => { if (!Number.isInteger(v) || v < 0 || v > 1e9) throw new Refuse(name + ' غير مفهوم', 400); return v; };

function valid(d) {
  return !!d && Number.isInteger(d.next) && d.shop && typeof d.shop.name === 'string' && Array.isArray(d.devices) &&
    new Set(d.devices.map(x => x && x.no)).size === d.devices.length &&
    d.devices.every(x => x && Number.isInteger(x.no) && x.no < d.next && ['name', 'phone', 'model', 'fault'].every(k => typeof x[k] === 'string') &&
      Number.isInteger(x.price) && Number.isFinite(x.at) && [0, 1, 2, 3].includes(x.status) && Array.isArray(x.pays) &&
      x.pays.every(p => p && Number.isInteger(p.amt) && Number.isFinite(p.at) && KINDS.includes(p.kind)));
}
const find = (db, no) => { const x = db.devices.find(d => d.no === Number(no)); if (!x) throw new Refuse('الجهاز غير موجود، يمكن انحذف', 404); return x; };
function fields(b, old) {
  const f = { name: text(b.name, 80, 'اسم الزبون'), phone: text(b.phone, 20, 'جوال الزبون'), model: text(b.model, 80, 'نوع الجهاز'), fault: text(b.fault, 400, 'العطل'), price: halalas(b.price, 'السعر') };
  if (!/^05\d{8}$|^00[1-9]\d{7,13}$/.test(f.phone) && !(old && old.phone === f.phone)) throw new Refuse('رقم الجوال ناقص أو غلط', 400);
  return f;
}
const STAFF = {
  add(db, b, now) {
    const f = fields(b), dep = halalas(b.deposit || 0, 'العربون');
    if (dep > f.price) throw new Refuse('العربون أكبر من السعر', 400);
    const x = { no: db.next++, status: 0, at: now, doneAt: 0, pays: dep ? [{ amt: dep, at: now, kind: 'deposit' }] : [], ...f };
    db.devices.push(x); return x.no;
  },
  edit(db, b, now, role) {
    const x = find(db, b.no), f = fields(b, x), dep = halalas(b.deposit || 0, 'العربون'), p = x.pays.find(y => y.kind === 'deposit'), was = p ? p.amt : 0;
    if (dep !== was) {
      if (dep < was && role !== 'owner') throw new Refuse('تنقيص العربون من صاحب المحل فقط', 403);
      if (dep > f.price) throw new Refuse('العربون أكبر من السعر', 400);
      if (p && dep) p.amt = dep; else if (p) x.pays.splice(x.pays.indexOf(p), 1); else x.pays.unshift({ amt: dep, at: now, kind: 'deposit' });
    }
    Object.assign(x, f); return x.no;
  },
  pay(db, b, now) {
    const x = find(db, b.no), amt = halalas(b.amt, 'المبلغ');
    if (!amt) throw new Refuse('اكتب المبلغ بالأرقام', 400);
    if (amt > left(x)) throw new Refuse('المبلغ أكبر من الباقي. يمكن الكاونتر الثاني سجّل دفعة، افتح الجهاز من جديد');
    x.pays.push({ amt, at: now, kind: 'payment' });
    if (b.deliver) { x.status = 3; x.doneAt = now; }
    return x.no;
  },
  status(db, b, now) {
    const x = find(db, b.no);
    if (![0, 1, 2, 3].includes(b.status)) throw new Refuse('الحالة غير مفهومة', 400);
    if (b.status === 3 && x.status === 3) throw new Refuse('الجهاز مسلَّم من قبل'); // كاونتران يسلّمان الجهاز نفسه
    x.status = b.status; x.doneAt = b.status === 3 ? now : 0; return x.no;
  },
  refund(db, b, now) { const x = find(db, b.no), l = left(x); if (l >= 0) throw new Refuse('ما للزبون عندنا شي'); x.pays.push({ amt: l, at: now, kind: 'refund' }); return x.no; },
};
const OWNER = {
  shop(db, b) { db.shop = { name: text(b.name, 60, 'اسم المحل'), phone: text(b.phone, 20), address: text(b.address, 120), note: text(b.note, 300) }; },
  del(db, b, now) { const x = find(db, b.no); db.devices.splice(db.devices.indexOf(x), 1); db.trash = [{ ...x, deletedAt: now }, ...db.trash].slice(0, 200); return x.no; },
  undel(db, b) { const i = db.trash.findIndex(d => d.no === Number(b.no)); if (i < 0) throw new Refuse('الجهاز غير موجود في المحذوف', 404); const { deletedAt, ...x } = db.trash.splice(i, 1)[0]; db.devices.push(x); return x.no; },
  delpay(db, b) { const x = find(db, b.no), p = x.pays[b.i]; if (!p || p.at !== b.at) throw new Refuse('تغيّر حساب هذا الجهاز. افتحه من جديد'); x.pays.splice(b.i, 1); return x.no; },
  restore(db, b) { if (!valid(b.data)) throw new Refuse('هذه ليست نسخة سليمة من هذا التطبيق', 400); const next = Math.max(db.next, b.data.next); db.trash = [...db.devices.filter(d => !b.data.devices.some(x => x.no === d.no)), ...db.trash].slice(0, 200); Object.assign(db, { next, devices: b.data.devices, shop: b.data.shop }); },
};
// التعديل نفسه لا يُنفَّذ مرتين إن أُعيد إرساله
function apply(db, role, type, b, now) {
  const fn = Object.hasOwn(STAFF, type) ? STAFF[type] : role === 'owner' && Object.hasOwn(OWNER, type) ? OWNER[type] : null;
  if (!fn) throw new Refuse('هذا لصاحب المحل فقط', 403);
  db.seen = db.seen || []; db.trash = db.trash || [];
  const old = db.seen.find(s => s.id === b.id); if (b.id && old) return old.no;
  const no = fn(db, b, now, role);
  if (b.id) db.seen = [{ id: String(b.id).slice(0, 60), no: no || 0 }, ...db.seen].slice(0, 50);
  return no;
}
// ما يصل إلى كل دور: الموظف يرى حساب كل جهاز، بلا تاريخ أي مبلغ، فلا يُجمع منه دخل يوم
function view(db, role) {
  const { trash, seen, ...d } = db;
  if (role === 'owner') return d;
  return { ...d, devices: d.devices.map(x => { const dep = x.pays.filter(p => p.kind === 'deposit').reduce((s, p) => s + p.amt, 0), rest = paid(x) - dep; return { ...x, pays: [...(dep ? [{ amt: dep, at: 0, kind: 'deposit' }] : []), ...(rest ? [{ amt: rest, at: 0, kind: 'payment' }] : [])] }; }) };
}
module.exports = { apply, view, valid, blank, paid, left, Refuse };
