/* Instant Dashboard V7, step 2: understand the file, or ask.
   understand(books, decisions, {lang}) -> { ok, asks[], flags[], notes[], checks[], recs[], cols[], roles[], model, … }
   Rules this file keeps (owner 2026-12-23: a wrong number must never reach a buyer):
   - a value, a date order, a sales column, a currency, a cancelled row that can be read two ways becomes a question (asks, blocking),
     never a silent choice; while a blocking question is open the dashboard shows no figure;
   - nothing disappears silently: every row left out is listed with its row number and the reason;
   - every record keeps the sheet, row and column its amount came from;
   - the same file and the same answers give the same result. Pure: no DOM, no network, no clock except opts.today. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../kit/kit.js'), require('./read.js'));
  else root.DashUnderstand = factory(root.DK, root.DashRead);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, Read) {
  'use strict';
  const memo = (m, k, f) => { if (m.has(k)) return m.get(k); const v = f(k); if (m.size > 200000) m.clear(); m.set(k, v); return v; }, mNorm = new Map(), mKey = new Map(), mTot = new Map();
  const norm = s => memo(mNorm, String(s || ''), DK.norm), nameKey = s => memo(mKey, String(s == null ? '' : s), DK.nameKey), Unread = Read.Unread;
  const ROLES = ['date', 'amount', 'qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'status', 'currency', 'dim', 'ignore'];
  const MEASURE = { amount: 1, qty: 1, price: 1, cost: 1 };
  const DIM = { product: 1, category: 1, branch: 1, customer: 1, person: 1, dim: 1, status: 1 };
  const SINGLE = ['date', 'amount', 'qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'currency'];

  /* ---------- words people write in headers (Arabic, English, Urdu) ---------- */
  const WORDS = {
    date: ['date', 'day', 'period', 'order date', 'invoice date', 'sale date', 'تاريخ', 'يوم', 'فتره', 'تاريخ الفاتوره', 'تاريخ البيع', 'تاريخ الطلب', 'تاریخ', 'دن', 'انوائس کی تاریخ', 'فروخت کی تاریخ', 'آرڈر کی تاریخ', 'مدت'],
    amount: ['amount', 'total', 'sales', 'revenue', 'value', 'net', 'net sales', 'gross', 'line total', 'subtotal', 'turnover', 'income', 'مبلغ', 'اجمالي', 'مبيعات', 'ايراد', 'ايرادات', 'قيمه', 'صافي', 'قيمه البيع', 'اجمالي المبيعات', 'مجموع', 'دخل', 'رقم', 'کل', 'کل رقم', 'فروخت', 'کل فروخت', 'خالص فروخت', 'آمدنی', 'مالیت', 'ٹوٹل', 'بل کی رقم', 'نیٹ'],
    qty: ['qty', 'quantity', 'units', 'unit sold', 'units sold', 'pcs', 'pieces', 'count', 'كميه', 'عدد', 'وحدات', 'حبه', 'عدد الوحدات', 'الكميه المباعه', 'مقدار', 'تعداد', 'یونٹس', 'پیس', 'فروخت شدہ مقدار', 'نگ'],
    price: ['price', 'unit price', 'rate', 'سعر', 'سعر الوحده', 'سعر البيع', 'سعر الحبه', 'قیمت', 'یونٹ قیمت', 'فی یونٹ قیمت', 'فی پیس قیمت', 'ریٹ', 'قیمت فروخت'],
    cost: ['cost', 'cogs', 'unit cost', 'cost of goods', 'purchase price', 'تكلفه', 'كلفه', 'تكلفه البضاعه', 'سعر الشراء', 'لاگت', 'قیمت خرید', 'خرید', 'لاگت قیمت', 'مال کی لاگت'],
    order: ['invoice', 'invoice no', 'invoice number', 'order', 'order id', 'order no', 'order number', 'receipt', 'receipt no', 'bill', 'bill no', 'transaction', 'transaction id', 'ref', 'reference', 'رقم الفاتوره', 'فاتوره', 'رقم الطلب', 'طلب', 'ايصال', 'رقم الايصال', 'مرجع', 'رقم العمليه', 'رقم الحركه', 'انوائس', 'انوائس نمبر', 'بل', 'بل نمبر', 'رسید', 'رسید نمبر', 'آرڈر', 'آرڈر نمبر', 'حوالہ', 'ٹرانزیکشن'],
    category: ['category', 'group', 'class', 'segment', 'department', 'family', 'فئه', 'تصنيف', 'مجموعه', 'قسم', 'تصنيف الصنف', 'کیٹیگری', 'گروپ', 'زمرہ', 'شعبہ', 'سیکشن'],
    person: ['salesperson', 'sales person', 'sales rep', 'rep', 'salesman', 'employee', 'agent', 'staff', 'cashier', 'seller', 'sold by', 'موظف', 'مندوب', 'بائع', 'كاشير', 'مندوب المبيعات', 'سیلزمین', 'سیلز مین', 'سیلز ریپ', 'ملازم', 'کیشیئر', 'فروخت کنندہ', 'نمائندہ', 'ایجنٹ', 'اسٹاف'],
    customer: ['customer', 'client', 'buyer', 'account', 'customer name', 'client name', 'عميل', 'زبون', 'مشتري', 'اسم العميل', 'گاہک', 'کسٹمر', 'گاہک کا نام', 'کسٹمر کا نام', 'کلائنٹ', 'خریدار'],
    branch: ['branch', 'store', 'shop', 'outlet', 'location', 'region', 'area', 'city', 'channel', 'site', 'فرع', 'منطقه', 'مدينه', 'قناه', 'متجر', 'معرض', 'نقطه البيع', 'موقع', 'برانچ', 'شاخ', 'دکان', 'اسٹور', 'آؤٹ لیٹ', 'مقام', 'علاقہ', 'شہر', 'چینل'],
    product: ['product', 'item', 'sku', 'service', 'description', 'product name', 'item name', 'منتج', 'صنف', 'خدمه', 'بند', 'وصف', 'اسم المنتج', 'اسم الصنف', 'ماده', 'بيان', 'بيان الصنف', 'آئٹم', 'آئٹم کا نام', 'پروڈکٹ', 'پروڈکٹ کا نام', 'سامان', 'تفصیل', 'سروس', 'مال'],
    status: ['status', 'state', 'order status', 'type', 'transaction type', 'حاله', 'حاله الطلب', 'حاله الفاتوره', 'وضع', 'نوع', 'نوع العمليه', 'حالت', 'کیفیت'],
    currency: ['currency', 'curr', 'عمله', 'کرنسی']
  };
  const NW = {}; Object.keys(WORDS).forEach(r => { NW[r] = Array.from(new Set(WORDS[r].map(norm).filter(Boolean))); });
  const has = (n, re) => re.test(n);
  const W = list => new RegExp('(^| )(' + list + ')( |$)');
  const VAT = /(^| )(vat|tax|gst|ضريبه|ضريبيه|ضرائب|ٹیکس|زكاه)( |$)/, EXCL = W('excl|excluding|exclusive|before|without|ex|pre|قبل|بدون|غير شامل|غير شامله|غير خاضع|سے پہلے|علاوہ'), INCL = W('incl|including|inclusive|with|after|inc|شامل|شامله|شاملا|مع|بعد|سمیت|بشمول');
  const DISC = W('discount|disc|rebate|خصم|خصومات|تخفيض|رعایت|ڈسکاؤنٹ');
  const OTHER = [
    ['target', W('target|goal|budget|plan|planned|forecast|quota|هدف|مستهدف|ميزانيه|موازنه|خطه|مخطط|توقع|ہدف|بجٹ')], ['profit', W('profit|margin|markup|ربح|ارباح|هامش|منافع')], ['commission', W('commission|عموله|عمولات|کمیشن')],
    ['shipping', W('shipping|freight|delivery|delivery fee|شحن|توصيل|رسوم|fee|fees|ڈیلیوری')], ['paid', W('paid|payment|collected|received|deposit|مدفوع|سداد|دفعه|محصل|مقبوض|مستلم|ادا')], ['balance', W('balance|due|outstanding|remaining|owed|رصيد|متبقي|مستحق|باقي|بقایا')],
    ['returns', W('returns|return|refund|refunds|refunded|مرتجع|مرتجعات|مسترجع|مسترد|واپسی')], ['stock', W('stock|inventory|on hand|مخزون|اسٹاک')], ['percent', W('percent|pct|percentage|share|نسبه|حصه|فیصد')], ['phone', W('phone|mobile|tel|whatsapp|جوال|هاتف|موبايل|فون|موبائل')],
    ['other', W('weight|rating|age|tip|tips|discount rate|exchange rate|وزن|تقييم|عمر|اكراميه|سعر الصرف')]];
  const ID_WORD = /(^| )(رقم|no|nr|number|num|id|code|نمبر|كود|رمز)( |$)/, YEARW = W('year|سنه|عام|سال'), MONTHW = W('month|شهر|مہینہ|ماہ');
  const NOT_SALE_DATE = W('due|delivery|delivered|ship|shipped|birth|expiry|expire|payment|paid|created|updated|modified|print|استحقاق|توصيل|تسليم|استلام|انتهاء|ميلاد|سداد|دفع|طباعه|تعديل|انشاء|شحن');
  function wordHits(name) { const n = ' ' + norm(name) + ' ', h = {}; Object.keys(NW).forEach(r => { NW[r].forEach(w => { if (w.length > (h[r] || 0) && n.indexOf(' ' + w + ' ') >= 0) h[r] = w.length; }); }); return h; }
  /** What a header says about a column of numbers: {role, sub}. sub tells net / gross / before discount apart. */
  function numberHeader(name) {
    const n = norm(name), h = wordHits(name);
    if (has(n, VAT)) { if (has(n, ID_WORD) && !h.amount) return { role: 'ignore', sub: 'id' }; if (has(n, EXCL)) return { role: 'amount', sub: 'net' }; if (has(n, INCL)) return { role: 'amount', sub: 'gross' }; return { role: 'ignore', sub: 'tax' }; }
    if (has(n, DISC)) { if (has(n, EXCL)) return { role: 'amount', sub: 'before' }; if (has(n, INCL) || has(n, W('net|صافي'))) return { role: 'amount', sub: 'net' }; return { role: 'ignore', sub: 'discount' }; }
    for (const o of OTHER) if (has(n, o[1])) return { role: 'ignore', sub: o[0] };
    if (h.price && has(n, W('total|اجمالي|مجموع|کل|extended'))) return { role: 'amount', sub: null };
    const idWord = has(n, ID_WORD) && h.order;
    if (idWord && !(h.amount > h.order)) return { role: 'order', sub: null };
    if (h.cost && h.cost >= (h.price || 0)) return { role: 'cost', sub: has(n, W('unit|وحده|حبه|purchase price|سعر الشراء|قیمت خرید|یونٹ')) ? 'unit' : has(n, W('total|اجمالي|cogs|cost of goods|کل')) ? 'line' : null };
    if (h.price) return { role: 'price', sub: null };
    if (h.qty) return { role: 'qty', sub: null };
    if (h.amount) return { role: 'amount', sub: has(n, W('net|صافي|خالص|subtotal')) ? 'net' : has(n, W('gross')) ? 'gross' : null };
    if (h.order) return { role: 'order', sub: null };
    return { role: null, sub: null };
  }

  /* ---------- cells ---------- */
  const INVIS = /[\u200b-\u200f\u061c\u202a-\u202e\u2060-\u2069\ufeff]/g;
  const tidy = s => String(s).replace(INVIS, '').replace(/[\u00a0\u202f]/g, ' ').trim();
  const filled = v => v !== null && v !== undefined && !(typeof v === 'string' && tidy(v) === '');
  const PLACEHOLDER = /^([-–—_.*]+|n\/?a|null|none|nil|لا يوجد|بدون)$/i;
  const memoN = new Map(), memoD = new Map();
  const isNumCell = v => typeof v === 'number' ? isFinite(v) : typeof v === 'string' && !memo(memoN, v, DK.readings).text;
  /** A cell rewritten only where the shared date reader has no form for it: 20260901 (common in system exports). Hijri dates are
      turned into Gregorian with the Umm al-Qura calendar, and counted, so the buyer is told. */
  const YMD = /^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;
  function dateCell(v, inDateCol) {
    if (v instanceof Date) return v;
    if (typeof v === 'number') { const s = String(v); if (YMD.test(s)) return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6); return inDateCol ? v : null; }
    if (typeof v !== 'string') return null;
    let s = DK.latinDigits(tidy(v)); if (YMD.test(s)) return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6);
    if (inDateCol && /^\d{5}(\.\d+)?$/.test(s)) return +s;
    s = s.replace(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*[,\s]+/i, '').replace(/^(ال)?(أحد|احد|اثنين|إثنين|ثلاثاء|أربعاء|اربعاء|خميس|جمعة|سبت)[،,\s]+/, '').replace(/\s*(هـ|ه|AH|م|AD)\.?$/i, m => (/ه|AH/i.test(m) ? ' H' : ''));
    return s.replace(/ H$/, '');
  }
  const dRead = v => (v === null || v === undefined ? { text: true, empty: true } : typeof v === 'string' ? memo(memoD, v, DK.dateReadings) : DK.dateReadings(v));
  const isDateCell = v => { if (v instanceof Date) return true; if (typeof v !== 'string') return false; const r = dRead(dateCell(v)); return !r.text; };
  let HJ = null;
  /** Umm al-Qura month starts, from the calendar data every modern browser carries. key 'y-m' -> Date of day 1. */
  function hijriMonths() {
    if (HJ) return HJ; HJ = {};
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
      for (let t = Date.UTC(2000, 3, 6); t < Date.UTC(2050, 0, 1); t += 864e5) { const p = {}; f.formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; }); if (p.day === '1') { HJ[+p.year + '-' + +p.month] = t; t += 27 * 864e5; } }
    } catch (e) { /* no calendar data: Hijri dates stay unread and are listed */ }
    return HJ;
  }
  function hijri(y, m, d) { const t = hijriMonths()[y + '-' + m]; if (!t || d < 1 || d > 30) return null; const g = new Date(t + (d - 1) * 864e5), nx = hijriMonths()[(m === 12 ? y + 1 : y) + '-' + (m === 12 ? 1 : m + 1)]; if (nx && t + (d - 1) * 864e5 >= nx) return null; return new Date(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate(), 12); }
  function hijriCell(s, order) {
    let m = String(s).match(/^(1[34]\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return { fixed: hijri(+m[1], +m[2], +m[3]) };
    m = String(s).match(/^(\d{1,2})[-/.](\d{1,2})[-/.](1[34]\d{2})/); if (!m) return { fixed: null };
    const a = hijri(+m[3], +m[2], +m[1]), b = +m[2] <= 30 && +m[1] <= 12 ? hijri(+m[3], +m[1], +m[2]) : null;
    if (a && +m[1] > 12) return { fixed: a, only: 'dmy' }; if (+m[2] > 12) return { fixed: b, only: 'mdy' };
    if (a && b && +a !== +b) return order ? { fixed: order === 'dmy' ? a : b } : { dmy: a, mdy: b }; return { fixed: a || b };
  }

  /* ---------- small tools ---------- */
  const colName = i => { let s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
  const r2 = x => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100;
  const add = a => { let s = 0, c = 0; for (const x of a) { const y = x - c, t = s + y; c = (t - s) - y; s = t; } return Math.round(s * 1e6) / 1e6; };
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.011, Math.abs(b) * 1e-9);
  const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const show = v => (v instanceof Date ? ymd(v) : v instanceof Unread ? v.text : v === null || v === undefined ? '' : typeof v === 'string' ? tidy(v) : String(v));
  const ymOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const nextYm = (ym, k) => { const p = ym.split('-'); let mo = +p[1] - 1 + (k === undefined ? 1 : k); const y = +p[0] + Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + String(mo + 1).padStart(2, '0'); };
  const daysIn = ym => { const p = ym.split('-'); return new Date(+p[0], +p[1], 0).getDate(); };
  const TOTAL = /(^| )(total|totals|grand total|sub ?total|sum|اجمالي|مجموع|كلي|کل|میزان|ٹوٹل|ذیلی ٹوٹل|سب ٹوٹل|گرینڈ ٹوٹل|مجموعی)( |$)/, SUMMARY = /^(average|avg|mean|max|min|count|متوسط|معدل|اعلي|ادني|عدد|اوسط)( |$)/;
  const isTotalWord = v => typeof v === 'string' && memo(mTot, v, x => { const n = norm(x); return n.split(' ').length <= 7 && (TOTAL.test(n) || SUMMARY.test(n)); });

  /* ---------- 1. the table inside a sheet ---------- */
  const monthNames = {}; ['يناير,january,jan,جنوری,كانون الثاني', 'فبراير,february,feb,فروری,شباط', 'مارس,march,mar,مارچ,اذار', 'ابريل,april,apr,اپریل,نيسان', 'مايو,may,مئی,ايار', 'يونيو,june,jun,جون,حزيران', 'يوليو,july,jul,جولائی,تموز', 'اغسطس,august,aug,اگست,اب', 'سبتمبر,september,sep,sept,ستمبر,ايلول', 'اكتوبر,october,oct,اکتوبر,تشرين الاول', 'نوفمبر,november,nov,نومبر,تشرين الثاني', 'ديسمبر,december,dec,دسمبر,كانون الاول'].forEach((l, i) => l.split(',').forEach(w => { monthNames[norm(w)] = i + 1; }));
  function monthCell(v) { if (v instanceof Date) return { ym: ymOf(v) }; if (typeof v !== 'string') return null; const n = norm(v); if (monthNames[n]) return { m: monthNames[n] }; if (/\d/.test(n) && n.length < 20) { const r = dRead(dateCell(v)); if (r.fixed && r.monthOnly) return { ym: ymOf(r.fixed) }; const k = DK.latinDigits(tidy(v)).match(/^(20\d{2})[-/.](\d{1,2})$/) || null; if (k && +k[2] >= 1 && +k[2] <= 12) return { ym: k[1] + '-' + k[2].padStart(2, '0') }; const j = DK.latinDigits(tidy(v)).match(/^(\d{1,2})[-/.](20\d{2})$/); if (j && +j[1] >= 1 && +j[1] <= 12) return { ym: j[2] + '-' + j[1].padStart(2, '0') }; } return null; }
  const isText = v => typeof v === 'string' && filled(v) && !isNumCell(v) && !isDateCell(v);
  function findTable(sh) {
    const rows = sh.rows.filter(x => x.c.some(filled)); if (!rows.length) return { ok: false, why: 'empty', sheet: sh };
    let hi = -1, best = -1, cross = false;
    const top = Math.min(rows.length, 30);
    for (let i = 0; i < top; i++) {
      const c = rows[i].c, f = c.filter(filled).length, tx = c.filter(isText).length, mo = c.filter(v => monthCell(v)).length;
      if (mo >= 3 && rows.slice(i + 1, i + 6).some(x => x.c.filter((v, j) => filled(v) && monthCell(c[j]) && isNumCell(v)).length >= 1)) { const sc = 1000 + mo; if (sc > best) { best = sc; hi = i; cross = true; } continue; }
      if (cross || tx < 2 || tx / f < 0.6) continue;
      const hits = c.filter(v => isText(v) && (Object.keys(wordHits(v)).length || numberHeader(v).role)).length, below = rows.slice(i + 1, i + 6).filter(x => x.c.some(v => filled(v) && !isText(v))).length;
      const sc = hits * 3 + tx + (below ? 2 : 0) - (hits ? 0 : 4); if (sc > best) { best = sc; hi = i; }
    }
    // no header row at all: the first line is already data
    const headless = hi < 0 || (!cross && best <= 2 && rows[hi].c.filter(isText).length < 2);
    if (hi < 0) hi = 0;
    if (!cross && !headless) { const c = rows[hi].c, hits = c.filter(v => isText(v) && (Object.keys(wordHits(v)).length || numberHeader(v).role)).length; if (!hits && rows[hi].c.some(v => filled(v) && !isText(v))) return tableFrom(sh, rows, -1, false); }
    return tableFrom(sh, rows, headless ? -1 : hi, cross);
  }
  function tableFrom(sh, rows, hi, cross) {
    const head = hi < 0 ? [] : rows[hi].c, data = rows.slice(hi + 1); let width = head.length; data.forEach(x => { if (x.c.length > width) width = x.c.length; });
    const keep = []; for (let k = 0; k < width; k++) if (filled(head[k]) || data.some(x => filled(x.c[k]))) keep.push(k);
    const names = keep.map(k => { const h = head[k]; return h instanceof Date ? ymOf(h) : filled(h) ? tidy(h) : ''; });
    // two header rows (a group name above the column names): the group goes in front of names that repeat
    if (hi > 0) { const up = rows[hi - 1], seen = {}; names.forEach(n => { seen[norm(n)] = (seen[norm(n)] || 0) + 1; }); if (up.r === rows[hi].r - 1 && up.c.filter(isText).length >= 2) { let g = ''; keep.forEach((k, i) => { if (filled(up.c[k])) g = tidy(up.c[k]); if (g && (names[i] === '' || seen[norm(names[i])] > 1)) names[i] = (g + ' ' + names[i]).trim(); }); } }
    const t = { ok: true, sheet: sh, hi: hi, headRow: hi < 0 ? 0 : rows[hi].r, keep: keep, names: names, cross: cross, titles: rows.slice(0, Math.max(hi, 0)).map(x => x.c.filter(filled).map(String).join(' ')), headless: hi < 0,
      body: data.map(x => ({ sh: sh, r: x.r, v: keep.map(k => { let v = x.c[k]; if (v === undefined) v = null; if (typeof v === 'string') { v = v.replace(INVIS, ''); if (v.trim() === '') v = null; } return v; }), at: keep, hidden: x.hidden, broken: x.broken, filled: x.filled })) };
    return t;
  }
  /** Months (or branches) spread across columns become one row per value, each still pointing at its own cell. */
  function unpivot(t, valueIdx, label, dimHead, amountHead) {
    const dims = t.names.map((n, i) => i).filter(i => valueIdx.indexOf(i) < 0 && t.dropCols.indexOf(i) < 0), body = [];
    t.body.forEach(x => {
      if (x.v.some(isTotalWord) && x.v.filter(isText).length <= 1) { x.preTotal = true; t.preTotals.push(x); return; }
      const texts = dims.filter(i => filled(x.v[i])); if (!valueIdx.some(i => filled(x.v[i]))) { if (texts.length) t.loose.push(x); return; }
      valueIdx.forEach(i => { if (!filled(x.v[i])) return; body.push({ sh: x.sh, r: x.r, v: dims.map(d => x.v[d]).concat([label(i), x.v[i]]), at: dims.map(d => x.at[d]).concat([x.at[i], x.at[i]]), hidden: x.hidden, broken: x.broken, spread: true }); });
    });
    return Object.assign({}, t, { names: dims.map(d => t.names[d]).concat([dimHead, amountHead]), body: body, spreadCols: valueIdx.length });
  }

  /* Words that say what kind of thing a name is, not which one. «فرع العليا» and «العليا» may be one branch: that is offered, never done silently.
     Words on one line are the same kind; «معرض الرياض» and «مستودع الرياض» are two kinds, so those two are not offered as one. */
  const KINDS = ['فرع الفرع فروع branch br برانچ شاخ', 'معرض المعرض صاله showroom gallery شوروم', 'مستودع المستودع مخزن المخزن warehouse depot گودام', 'متجر المتجر محل المحل بقاله store shop outlet mart اسٹور دکان', 'مكتب المكتب office دفتر', 'مطعم المطعم restaurant ریسٹورنٹ', 'مقهي المقهي كافيه كوفي cafe coffee کیفے', 'مصنع المصنع factory plant فیکٹری', 'شركه الشركه company co corp corporation inc incorporated ltd limited llc wll کمپنی لمیٹڈ', 'موسسه الموسسه establishment est ادارہ', 'مجموعه المجموعه group گروپ',
    'منتج المنتج صنف الصنف product item sku پروڈکٹ آئٹم', 'فيه الفيه قسم القسم category dept department section کیٹیگری شعبہ', 'عميل العميل زبون customer client گاہک', 'السيد سيد الاستاذ استاذ السيده ا mr mrs ms miss جناب محترم صاحب', 'المهندس مهندس م eng engineer انجینئر', 'الدكتور دكتور د dr doctor ڈاکٹر', 'مندوب المندوب بائع البائع كاشير موظف salesperson salesman rep cashier agent سیلزمین', 'مدينه المدينه حي الحي منطقه city district area region شہر علاقہ'];
  const TAIL = new Set('المحدوده محدوده ذ م مم التجاريه للتجاره trading'.split(' ').map(w => DK.nameKey(w)).filter(w => w.length > 1)), KIND = new Map(); KINDS.forEach((l, i) => l.split(' ').forEach(w => KIND.set(DK.nameKey(w), i)));
  /** {core, kinds}: the name without kind words at its start or end, and without the article «ال». A name made of kind words only is left alone. */
  const mCore = new Map(); function coreOf(name) { return memo(mCore, name, n => { let w = nameKey(n).split(' ').filter(Boolean); const all = w.slice(), kinds = []; const take = x => { if (w.length < 2 || !(KIND.has(x) || TAIL.has(x))) return false; if (KIND.has(x)) kinds.push(KIND.get(x)); return true; }; while (take(w[0])) w.shift(); while (take(w[w.length - 1])) w.pop(); if (w.length === 1 && KIND.has(w[0])) w = all; return { plain: w.join(' '), core: w.map(x => (/^ال.{3,}/.test(x) ? x.slice(2) : x)).join(' '), kinds: kinds.sort().join() }; }); }

  /* ---------- 2. understand ---------- */
  const TXT = { month: { ar: 'الشهر', en: 'Month', ur: 'مہینہ' }, sales: { ar: 'المبيعات', en: 'Sales', ur: 'فروخت' }, branch: { ar: 'الفرع', en: 'Branch', ur: 'برانچ' }, sheet: { ar: 'الورقة', en: 'Sheet', ur: 'شیٹ' }, file: { ar: 'الملف', en: 'File', ur: 'فائل' }, section: { ar: 'القسم في الملف', en: 'Section in the file', ur: 'فائل کا حصہ' }, col: { ar: 'عمود ', en: 'Column ', ur: 'کالم ' } };
  /** A number or a date that can be read two ways may still be proved by the file itself: only one reading makes the printed totals add up,
      or makes amount = quantity × price. Then it is settled, and the buyer is told how. Without such proof it stays a question. */
  function understand(books, dec, opts) {
    let d = dec || {}; const proved = [];
    for (let turn = 0; turn < 6; turn++) {
      const u = core(books, d, opts), a = u.asks.find(x => (x.kind === 'number' || x.kind === 'date') && !proved.some(p => p.id === x.id)); if (!a) { proved.filter(p => p.v).forEach(p => u.notes.push(p)); return u; }
      const k = a.kind === 'number' ? 'style' : 'order', id = a.id.slice(a.id.indexOf(':') + 1), tryOne = v => { const x = core(books, Object.assign({}, d, { [k]: Object.assign({}, d[k], { [id]: v }) }), opts), miss = x.flags.filter(f => f.kind === 'TOTAL_MISMATCH').length, ar = x.arith || { n: 0, ok: 0 }; return { ok: x.okTotals || 0, miss: miss, share: ar.n >= 3 ? ar.ok / ar.n : null }; };
      const A = a.options[0].v, B = a.options[1].v, x = tryOne(A), y = tryOne(B), better = (p, q) => (p.ok >= 1 && !p.miss && q.miss > 0 && q.ok < p.ok) || (p.share !== null && p.share >= 0.95 && !p.miss && (q.share === null || q.share < 0.9 && p.share - q.share > 0.04));
      const v = better(x, y) ? A : better(y, x) ? B : null; proved.push({ kind: 'proved', id: a.id, v: v, raw: a.raw, n: v === null ? null : (a.options.find(o => o.v === v).n !== undefined ? a.options.find(o => o.v === v).n : null), d: v === null ? null : a.options.find(o => o.v === v).d || null, by: x.ok || y.ok ? 'totals' : 'arith' });
      if (v !== null) d = Object.assign({}, d, { [k]: Object.assign({}, d[k], { [id]: v }) });
    }
    return core(books, d, opts);
  }
  function core(books, dec, opts) {
    dec = dec || {}; opts = opts || {}; const L = opts.lang === 'en' || opts.lang === 'ur' ? opts.lang : 'ar', tx = k => TXT[k][L];
    const asks = [], flags = [], notes = [], out = { ok: false, asks: asks, flags: flags, notes: notes, checks: [], recs: [], cols: [], roles: [], lang: L };
    const D = k => dec[k] || {}, key = n => nameKey(n);
    const sheets = []; books.forEach(b => b.sheets.forEach(s => sheets.push(s)));
    let tables = sheets.map(findTable).filter(t => t.ok && t.body.length); const empties = sheets.length - tables.length;
    if (!tables.length) { out.error = sheets.some(s => s.rows.some(x => x.c.some(filled))) ? 'noRows' : 'empty'; return out; }

    // months across columns
    tables = tables.map(t => {
      t.dropCols = []; t.preTotals = []; t.loose = []; if (!t.cross) return t;
      const mc = t.names.map((n, i) => monthCell(t.hi >= 0 ? (rawHead(t, i)) : n)), idx = mc.map((m, i) => (m ? i : -1)).filter(i => i >= 0); let year = null;
      if (idx.some(i => !mc[i].ym)) {
        const src = t.titles.concat([t.sheet.name, t.sheet.file]).join(' '), ys = DK.latinDigits(src).match(/20[1-4]\d/g); year = dec.year || (ys && new Set(ys).size === 1 ? +ys[0] : null);
        if (!year) { const now = (opts.today || new Date()).getFullYear(); asks.push({ id: 'year', kind: 'year', options: [now, now - 1, now - 2].map(y => ({ v: y })) }); year = now; }
        else notes.push({ kind: 'yearFrom', n: year });
      }
      if (year) { let y = year, last = 0; idx.forEach(i => { if (mc[i].ym) return; if (last && mc[i].m < last) y++; last = mc[i].m; mc[i] = { ym: y + '-' + String(mc[i].m).padStart(2, '0') }; }); } // Nov, Dec, Jan: the January is next year's
      t.names.forEach((n, i) => { if (!mc[i] && isTotalWord(n)) t.dropCols.push(i); });
      return unpivot(t, idx, i => { const p = (mc[i].ym || year + '-' + String(mc[i].m).padStart(2, '0')).split('-'); return new Date(+p[0], +p[1] - 1, 1, 12); }, tx('month'), tx('sales'));
    });
    function rawHead(t, i) { const row = t.sheet.rows.find(x => x.r === t.headRow); return row ? row.c[t.keep[i]] : t.names[i]; }

    // branches (or products) across columns: a date column and several number columns whose names are not measures
    tables = tables.map(t => {
      if (t.cross || t.headless) return t;
      const s = t.body.slice(0, 400), looksDate = i => { const h = wordHits(t.names[i]).date, f = s.map(x => x.v[i]).filter(filled); return f.length && f.filter(v => isDateCell(v) || YMD.test(DK.latinDigits(String(v))) || (h && /^[2-7]\d{4}$/.test(DK.latinDigits(String(v)))) || (typeof v === 'string' && monthNames[norm(v)])).length / f.length > 0.6; }, numIdx = t.names.map((n, i) => i).filter(i => { const f = s.filter(x => filled(x.v[i])); return f.length && !looksDate(i) && f.filter(x => isNumCell(x.v[i])).length / f.length > 0.8; });
      const plain = numIdx.filter(i => { const h = numberHeader(t.names[i]); return t.names[i] && !h.role && !/^\d+$/.test(t.names[i]) && !isTotalWord(t.names[i]) && !has(norm(t.names[i]), YEARW) && !has(norm(t.names[i]), MONTHW) && !has(norm(t.names[i]), ID_WORD); });
      const dateIdx = t.names.map((n, i) => i).filter(looksDate);
      const measures = numIdx.filter(i => { const r = numberHeader(t.names[i]).role; return (r === 'amount' || r === 'qty' || r === 'price') && plain.indexOf(i) < 0; });
      if (plain.length < 2 || !dateIdx.length) return t;
      const totals = measures.filter(i => isTotalWord(t.names[i])), vals = (x, i, st) => { const r = DK.readings(x.v[i]); return r.text ? null : r[st] === null ? r[st === 'dot' ? 'comma' : 'dot'] : r[st]; };
      const sumsOk = totals.find(i => { const rs = s.filter(x => isNumCell(x.v[i])); return rs.length > 1 && ['dot', 'comma'].some(st => rs.filter(x => near(add(plain.map(p => vals(x, p, st) || 0)), vals(x, i, st))).length / rs.length > 0.9); });
      if (sumsOk === undefined && measures.length) return t;
      const names = plain.map(i => t.names[i]), k = 'spread:' + names.map(key).join('|'), ans = D('spread')[k];
      if (sumsOk === undefined && ans === undefined) asks.push({ id: k, kind: 'spread', names: names, options: [{ v: 'yes' }].concat(names.slice(0, 6).map((n, i) => ({ v: 'only:' + key(n), name: n }))) });
      if (sumsOk === undefined && ans && ans !== 'yes') { const only = plain.find(i => 'only:' + key(t.names[i]) === ans); return Object.assign(t, { forceAmount: t.names[only] }); }
      t.dropCols = totals.slice(); if (sumsOk !== undefined) notes.push({ kind: 'spreadTotal', names: names });
      return unpivot(t, plain, i => t.names[i], tx('branch'), tx('sales'));
    });

    // sheets with the same columns are one table; the largest such group that has amounts is the sales data
    const groups = []; tables.forEach(t => {
      const set = new Set(t.names.map(key).filter(Boolean)); let g = groups.find(x => { const inter = Array.from(set).filter(n => x.set.has(n)).length; return inter === set.size && inter === x.set.size || (inter >= 3 && inter / Math.max(set.size, x.set.size) >= 0.75); });
      if (!g || t.headless) { g = { set: set, names: t.names.slice(), tables: [] }; groups.push(g); } else t.names.forEach(n => { if (!g.set.has(key(n))) { g.set.add(key(n)); g.names.push(n); } });
      g.tables.push(t); g.rows = (g.rows || 0) + t.body.length;
    });
    groups.forEach(g => { const u = columns(g); g.u = u; g.sales = (u.roles.indexOf('amount') >= 0 || (u.roles.indexOf('qty') >= 0 && u.roles.indexOf('price') >= 0) || u.amountCands.length > 0); g.dated = u.roles.indexOf('date') >= 0; });
    groups.sort((a, b) => (b.sales - a.sales) || (b.dated - a.dated) || (b.rows - a.rows));
    const rivals = groups.filter(g => g.sales && g.dated); let G = groups[0];
    if (dec.sheet) G = groups.find(g => sig(g) === dec.sheet) || G;
    else if (rivals.length > 1) asks.push({ id: 'sheet', kind: 'sheet', options: rivals.slice(0, 5).map(g => ({ v: sig(g), names: g.tables.map(sheetLabel), rows: g.rows })) });
    function sig(g) { return Array.from(g.set).sort().join('|'); }
    function sheetLabel(t) { return books.length > 1 ? (t.sheet.name ? t.sheet.file + ' · ' + t.sheet.name : t.sheet.file) : (t.sheet.name || t.sheet.file); }
    groups.filter(g => g !== G).forEach(g => g.tables.forEach(t => notes.push({ kind: 'sheetOut', name: sheetLabel(t), n: t.body.length })));
    if (empties && sheets.length > 1) notes.push({ kind: 'sheetEmpty', n: empties });

    /** Column types and roles of a group of same-shaped tables. */
    function columns(g) {
      const names = g.names.slice(), rows = []; g.tables.forEach((t, ti) => { const at = names.map(n => t.names.findIndex(m => key(m) === key(n) && m !== '') >= 0 ? t.names.findIndex(m => key(m) === key(n)) : (n === '' ? t.names.indexOf('') : -1)); if (g.tables.length === 1) at.forEach((x, i) => { at[i] = i; }); t.body.forEach(x => rows.push({ x: x, t: ti, v: at.map(i => (i < 0 ? null : x.v[i])), at: at.map(i => (i < 0 ? -1 : x.at[i])), sh: x.sh, r: x.r, hidden: x.hidden, broken: x.broken })); });
      let hn = names.map((n, i) => n || tx('col') + (g.tables[0].headless ? colName(g.tables[0].keep[i] === undefined ? i : g.tables[0].keep[i]) : i + 1));
      if (g.tables.length > 1) {
        const bySheet = new Set(g.tables.map(t => t.sheet.name)).size > 1, labels = g.tables.map(t => bySheet ? t.sheet.name : t.sheet.file.replace(/\.[a-z]+$/i, ''));
        const dull = labels.every(l => /^(sheet|ورقه|ورقة|شیٹ)?\s*\d*$/i.test(tidy(l)) || monthCell(l) || /^\d[\d\s_.-]*$/.test(l) || Object.keys(monthNames).some(m => m.length > 2 && (' ' + norm(l) + ' ').indexOf(' ' + m + ' ') >= 0));
        if (!dull) { hn = hn.concat([bySheet ? tx('sheet') : tx('file')]); rows.forEach(r => { r.v.push(labels[r.t]); r.at.push(-1); }); g.virtual = hn.length - 1; }
      }
      const sample = rows.length > 6000 ? rows.filter((r, i) => i % Math.ceil(rows.length / 6000) === 0) : rows;
      const cols = hn.map((name, i) => {
        const c = { i: i, name: name, key: key(name), virtual: g.virtual === i, letter: null, filled: 0, num: 0, date: 0, text: 0, serial: 0, uniq: new Set(), pct: 0, int: true, samples: [] };
        const f = sample.map(r => r.v[i]).filter(filled), h = wordHits(name), n = norm(name);
        f.forEach(v => { const s = v instanceof Unread ? v.text : v instanceof Date ? ymd(v) : String(v); if (c.uniq.size < 3000) c.uniq.add(s); if (c.samples.length < 3 && c.samples.indexOf(s) < 0) c.samples.push(s);
          if (typeof v === 'number') { c.num++; if (!Number.isInteger(v)) c.int = false; if (v > 20000 && v < 80000 && Number.isInteger(v)) c.serial++; if (YMD.test(String(v))) c.ymd = (c.ymd || 0) + 1; }
          else if (v instanceof Unread) c.bad = (c.bad || 0) + 1; else if (isDateCell(v)) { c.date++; if (YMD.test(DK.latinDigits(tidy(String(v))))) c.ymd = (c.ymd || 0) + 1; } else if (isNumCell(v)) { c.num++; if (/^[2-7]\d{4}$/.test(DK.latinDigits(tidy(v)))) c.serial++; if (/[%٪]/.test(v)) c.pct++; const r = DK.readings(v); if (!Number.isInteger(r.dot) && !Number.isInteger(r.comma)) c.int = false; } else c.text++; });
        c.filled = f.length; const N = Math.max(f.length - (c.bad || 0), 1); c.hits = h;
        if (c.date / N >= 0.6 || (c.ymd || 0) / N >= 0.9 || (h.date && (c.date + c.serial) / N >= 0.5)) c.type = 'date';
        else if (h.date && c.num / N >= 0.5 && c.serial / N >= 0.5) c.type = 'date';
        else if (c.pct / N > 0.5) c.type = 'percent';
        else if (c.num / N >= 0.6) c.type = 'number'; else c.type = 'text';
        if (c.type !== 'date' && h.date && c.date / N >= 0.4) c.type = 'date';
        c.uniqN = c.uniq.size; c.head = c.type === 'number' ? numberHeader(name) : { role: null }; c.n = n;
        c.counter = c.type === 'number' && c.int && c.uniqN === c.filled && c.filled > 2 && (() => { const a = f.filter(v => isNumCell(v)).map(v => DK.num(v)); let st = 0; for (let j = 1; j < a.length; j++) if (a[j] - a[j - 1] === 1) st++; return st >= (a.length - 1) * 0.9 && !c.head.role; })();
        return c;
      });
      g.tables.forEach(t => { if (t.forceAmount) { const c = cols.find(x => x.key === key(t.forceAmount)); if (c) c.head = { role: 'amount', sub: null }; } });
      const roles = cols.map(() => null), user = D('roles');
      cols.forEach((c, i) => {
        if (user[c.key] && ROLES.indexOf(user[c.key]) >= 0) { roles[i] = user[c.key]; c.byUser = true; return; }
        if (c.type === 'date') roles[i] = 'date';
        else if (c.type === 'percent') roles[i] = 'ignore';
        else if (c.type === 'number') { if (c.counter) roles[i] = 'ignore'; else if (has(c.n, YEARW) || has(c.n, MONTHW)) roles[i] = 'ignore'; else if (c.head.role) roles[i] = c.head.role === 'order' && !c.int ? null : c.head.role; }
        else { const h = c.hits, o = ['order', 'currency', 'status', 'category', 'person', 'customer', 'branch', 'product'].filter(r => h[r]).sort((a, b) => h[b] - h[a])[0]; const tw = has(c.n, W('payment|دفع|طريقه الدفع|method')); if (o && !tw) roles[i] = o; if (c.hits.date && !o && c.uniqN <= 12) roles[i] = null; }
        if (g.virtual === i) roles[i] = 'dim';
      });
      const one = (role, pick) => { const ix = roles.map((r, i) => (r === role ? i : -1)).filter(i => i >= 0); if (ix.length < 2) return; const u = ix.filter(i => cols[i].byUser), k = u.length ? u[0] : pick(ix); ix.forEach(i => { if (i !== k) roles[i] = null; }); };
      ['qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'currency'].forEach(r => one(r, ix => ix.slice().sort((a, b) => (cols[b].hits[r] || 0) - (cols[a].hits[r] || 0) || cols[b].filled - cols[a].filled || a - b)[0]));
      // several date columns: the sale's own date
      let dateCands = roles.map((r, i) => (r === 'date' ? i : -1)).filter(i => i >= 0);
      if (dateCands.length > 1) { const u = dateCands.filter(i => cols[i].byUser), good = dateCands.filter(i => !has(cols[i].n, NOT_SALE_DATE)); dateCands = u.length ? u.slice(0, 1) : good.length ? good : dateCands; roles.forEach((r, i) => { if (r === 'date' && dateCands.indexOf(i) < 0) roles[i] = 'ignore'; }); }
      const amountCands = roles.map((r, i) => (r === 'amount' ? i : -1)).filter(i => i >= 0);
      const loose = cols.filter((c, i) => c.type === 'number' && roles[i] === null && !c.counter && !(c.int && c.uniqN === c.filled && c.filled > 5 && c.samples.every(s => s.length >= 5 && !/[.,]/.test(s)))).map(c => c.i);
      cols.forEach((c, i) => { if (roles[i] === null && c.type === 'text') { const share = c.uniqN / Math.max(c.filled, 1); if (!roles.includes('order') && c.filled > 5 && share > 0.6 && c.samples.every(s => /\d/.test(s)) && !/@/.test(c.samples.join(''))) roles[i] = 'order'; else if (c.uniqN > 1 && c.uniqN <= Math.max(40, c.filled * 0.5)) roles[i] = 'dim'; } });
      return { cols: cols, rows: rows, roles: roles, amountCands: amountCands, dateCands: dateCands, loose: loose };
    }

    let { cols, rows, roles, amountCands, dateCands, loose } = G.u; const books1 = books.length > 1;
    cols.forEach(c => { const r = rows.find(x => x.at[c.i] >= 0); c.letter = r ? colName(r.at[c.i]) : ''; });
    if (G.tables.length > 1) notes.push({ kind: 'sheetsIn', n: G.tables.length, names: G.tables.map(sheetLabel) });
    G.tables.forEach(t => { if (t.spreadCols) notes.push({ kind: 'spreadCols', n: t.spreadCols }); if (t.headless) notes.push({ kind: 'headless' }); });
    if (G.tables[0].hi > 0) notes.push({ kind: 'title', n: G.tables[0].hi, row: G.tables[0].headRow });
    const shs = Array.from(new Set(G.tables.map(t => t.sheet)));
    const calc = shs.reduce((s, x) => s + (x.calc || 0), 0), rep = shs.reduce((s, x) => s + (x.repaired || 0), 0); if (calc) notes.push({ kind: 'calc', n: calc }); if (rep) notes.push({ kind: 'repaired', n: rep });

    // the date, when it is a year column and a month column
    let ymPair = null;
    if (!roles.includes('date')) { const yi = cols.findIndex(c => has(c.n, YEARW) && c.samples.every(s => /^(19|20)\d{2}$/.test(DK.latinDigits(s)))), mi = cols.findIndex(c => has(c.n, MONTHW) || (c.type === 'text' && c.uniqN > 0 && Array.from(c.uniq).every(s => monthNames[norm(s)]))); if (mi >= 0) { ymPair = { y: yi, m: mi }; roles[mi] = 'date'; if (yi >= 0) roles[yi] = 'ignore'; else { const ys = DK.latinDigits(G.tables[0].titles.concat([G.tables[0].sheet.name, G.tables[0].sheet.file]).join(' ')).match(/20[1-4]\d/g); ymPair.year = dec.year || (ys && new Set(ys).size === 1 ? +ys[0] : null); if (!ymPair.year) { const now = (opts.today || new Date()).getFullYear(); asks.push({ id: 'year', kind: 'year', options: [now, now - 1, now - 2].map(v => ({ v: v })) }); } else notes.push({ kind: 'yearFrom', n: ymPair.year }); } } }

    // «Total Energies Oil» is a product and «Total Riyadh» is a subtotal: a label counts as a total only when nothing is left of it but
    // total words, a date or a name already in the table, or when that text never appears in a real sales row
    const JOIN = /^(of|for|the|day|month|week|year|quarter|sales|amount|branch|store|page|to|date|value|rows|عام|يوم|شهر|اسبوع|سنه|فرع|مبيعات|مبلغ|صفحه|ل|قيمه|ریال|sar)$/, TW = /^(total|totals|grand|sub|subtotal|sum|اجمالي|مجموع|كلي|کل|میزان|ٹوٹل|ذیلی|سب|گرینڈ|مجموعی|average|avg|mean|max|min|count|متوسط|معدل|اعلي|ادني|عدد|اوسط)$/;
    const inData = new Map(), dimWords = new Set(); { const dc = cols.findIndex(c => c.type === 'date'); rows.forEach(r => { const live = dc >= 0 ? filled(r.v[dc]) && !isTotalWord(r.v[dc]) && (r.v[dc] instanceof Date || typeof r.v[dc] === 'number' || !dRead(dateCell(r.v[dc], true)).text || dRead(dateCell(r.v[dc], true)).hijri) : false; r.v.forEach((v, i) => { if (typeof v !== 'string' || cols[i].type !== 'text') return; if (isTotalWord(v)) { const n = norm(v); inData.set(n, (inData.get(n) || 0) + (live ? 3 : 1)); } else if (cols[i].uniqN <= 60) norm(v).split(' ').forEach(w => dimWords.add(w)); }); }); }
    const strictTotal = v => norm(v).split(' ').every(w => TW.test(w) || JOIN.test(w) || /^\d+$/.test(w) || monthNames[w] || dimWords.has(w));
    const totalLabel = v => isTotalWord(v) && (strictTotal(v) || !(inData.get(norm(v)) >= 3));

    /* ----- numbers: one decision per column and file, from the shared reader ----- */
    const files = Array.from(new Set(rows.map(r => r.sh.file))), numCols = cols.filter(c => c.type === 'number' || MEASURE[roles[c.i]]).map(c => c.i), nums = cols.map(() => null), styleNote = {};
    const styles = {}; files.forEach(f => { const rs = rows.filter(r => r.sh.file === f); styles[f] = DK.fileStyle(numCols.map(i => Array.from(new Set(rs.map(r => (r.v[i] instanceof Unread || r.v[i] instanceof Date ? null : r.v[i])))))); });
    const askedStyle = {};
    numCols.forEach(i => {
      nums[i] = new Array(rows.length).fill(null); const used = MEASURE[roles[i]] || amountCands.indexOf(i) >= 0 || (loose.indexOf(i) >= 0 && !amountCands.length);
      files.forEach(f => {
        const idx = []; rows.forEach((r, k) => { if (r.sh.file === f) idx.push(k); });
        const uq = new Map(); idx.forEach(k => { const v = rows[k].v[i]; if (typeof v === 'string' && !PLACEHOLDER.test(tidy(v)) && !uq.has(v)) uq.set(v, uq.size); });
        const arr = Array.from(uq.keys()), R = DK.readColumn(arr, { style: D('style')[cols[i].key], fileStyle: styles[f] });
        if (R.ambiguous && used && !askedStyle[cols[i].key]) { askedStyle[cols[i].key] = 1; asks.push({ id: 'style:' + cols[i].key, kind: 'number', col: i, column: cols[i].name, raw: tidy(R.example.raw), dot: R.example.dot, comma: R.example.comma, mixed: R.conflict ? R.conflicts.map(tidy) : null, options: [{ v: 'dot', n: R.example.dot }, { v: 'comma', n: R.example.comma }] }); }
        else if (R.conflict && used && !styleNote[i]) { styleNote[i] = 1; notes.push({ kind: 'mixedStyle', column: cols[i].name, a: tidy(R.conflicts[0]), b: tidy(R.conflicts[1]) }); }
        if (R.style === 'comma' && used && !styles.said) { styles.said = 1; const ex = arr.find(v => { const x = DK.readings(v); return !x.text && x.dot !== x.comma; }); if (ex) notes.push({ kind: 'comma', raw: tidy(ex), n: DK.readings(ex).comma }); }
        idx.forEach(k => { const v = rows[k].v[i]; if (typeof v === 'number') nums[i][k] = v; else if (typeof v === 'string' && uq.has(v)) nums[i][k] = R.values[uq.get(v)]; });
      });
      const sc = DK.headerScale(cols[i].name); if (sc > 1 && MEASURE[roles[i]] && roles[i] !== 'qty') { if (D('scale')[cols[i].key] !== false) { nums[i] = nums[i].map(x => (x === null ? null : Math.round(x * sc * 1e6) / 1e6)); notes.push({ kind: 'scale', column: cols[i].name, n: sc, key: cols[i].key }); } }
    });
    // amounts the buyer corrected on the dashboard
    const edits = D('edits'); const cellId = (r, i) => (r.sh.file || '') + '|' + (r.sh.name || '') + '|' + (r.at[i] >= 0 ? colName(r.at[i]) + r.r : 'c' + i + 'r' + r.r);

    /* ----- which column is the sales amount ----- */
    const dataRow = rows.map(r => !r.v.some(totalLabel));
    if (!amountCands.length && !(roles.includes('qty') && roles.includes('price'))) {
      if (loose.length) { amountCands = loose.slice(); }
      else if (roles.includes('price') && !roles.includes('qty')) { amountCands = [roles.indexOf('price')]; notes.push({ kind: 'priceAsAmount', column: cols[amountCands[0]].name }); }
      else { const o = cols.filter((c, i) => c.type === 'number' && roles[i] === 'ignore' && c.head.sub && ['paid', 'balance', 'returns'].indexOf(c.head.sub) >= 0); amountCands = o.map(c => c.i); if (amountCands.length === 1) amountCands.push(-1); }
    }
    let amt = -1;
    const colSum = i => add(rows.map((r, k) => (dataRow[k] && nums[i] && nums[i][k] !== null ? nums[i][k] : 0)));
    if (dec.amount && cols.some(c => c.key === dec.amount)) amt = cols.find(c => c.key === dec.amount).i;
    else if (cols.some((c, i) => c.byUser && roles[i] === 'amount')) amt = cols.findIndex((c, i) => c.byUser && roles[i] === 'amount');
    else if (amountCands.length === 1) amt = amountCands[0];
    else if (amountCands.length > 1) {
      const real = amountCands.filter(i => i >= 0), same = real.every(i => rows.every((r, k) => !dataRow[k] || nums[i][k] === null || nums[real[0]][k] === null || near(nums[i][k], nums[real[0]][k])));
      if (same && real.length > 1) amt = real[0];
      else asks.push({ id: 'amount', kind: 'amount', options: real.slice(0, 6).map(i => ({ v: cols[i].key, name: cols[i].name, sum: colSum(i), sub: cols[i].head.sub })), incl: relation(real) });
    }
    /** true when one candidate is the other plus the tax column (or plus 15%): the question then says so. */
    function relation(ix) { const tax = cols.findIndex(c => c.head.sub === 'tax'); for (const a of ix) for (const b of ix) { if (a === b) continue; let n = 0, ok = 0; rows.forEach((r, k) => { if (!dataRow[k] || nums[a][k] === null || nums[b][k] === null) return; n++; const t = tax >= 0 && nums[tax] ? nums[tax][k] || 0 : r2(nums[a][k] * 0.15); if (t && Math.abs(nums[a][k] + t - nums[b][k]) < 0.06) ok++; }); if (n > 2 && ok / n > 0.9) return { net: cols[a].name, gross: cols[b].name }; } return null; }
    roles.forEach((r, i) => { if (r === 'amount' && i !== amt) roles[i] = 'ignore'; }); if (amt >= 0) roles[amt] = 'amount';
    const qi = roles.indexOf('qty'), pi = roles.indexOf('price'), ci = roles.indexOf('cost'), oi = roles.indexOf('order'), useQP = amt < 0 && qi >= 0 && pi >= 0 && !asks.some(a => a.id === 'amount');
    if (dateCands.length > 1) {
      if (dec.dateCol && cols.some(c => c.key === dec.dateCol)) roles.forEach((r, i) => { if (r === 'date' && cols[i].key !== dec.dateCol) roles[i] = 'ignore'; });
      else asks.push({ id: 'dateCol', kind: 'dateCol', options: dateCands.slice(0, 5).map(i => ({ v: cols[i].key, name: cols[i].name, sample: cols[i].samples[0] })) });
    }
    const di = roles.indexOf('date');

    /* ----- dates ----- */
    const dates = new Array(rows.length).fill(null); let hij = 0, serialN = 0, textN = 0;
    if (di >= 0 && ymPair) rows.forEach((r, k) => { const mv = r.v[ymPair.m], y = ymPair.y >= 0 ? DK.num(r.v[ymPair.y], NaN) : ymPair.year, m = typeof mv === 'number' ? mv : filled(mv) ? monthNames[norm(mv)] || (isNumCell(mv) ? DK.num(mv) : 0) : 0; if (y >= 1990 && m >= 1 && m <= 12) dates[k] = new Date(y, m - 1, 1, 12); });
    else if (di >= 0) files.forEach(f => {
      const idx = []; rows.forEach((r, k) => { if (r.sh.file === f) idx.push(k); });
      const K = cols[di].key, prep = idx.map(k => { const v = rows[k].v[di]; return v === null || v instanceof Unread || isTotalWord(v) ? null : dateCell(v, true); });
      const uq = Array.from(new Set(prep.filter(v => typeof v === 'string'))), cells = uq.slice(), hj = uq.map(v => (dRead(v).hijri ? 1 : 0)), ord0 = D('order')[K];
      let hv = null; if (hj.some(Boolean)) { hv = uq.map((v, j) => (hj[j] ? hijriCell(v, ord0) : null)); let o = ord0; if (!o) { const vt = { dmy: 0, mdy: 0 }; hv.forEach(x => { if (x && x.only) vt[x.only]++; }); o = vt.dmy && !vt.mdy ? 'dmy' : vt.mdy && !vt.dmy ? 'mdy' : null; } hv = uq.map((v, j) => (hj[j] ? hijriCell(v, o) : null)); }
      const R = DK.readDateColumn(cells.map((v, j) => (hj[j] ? null : v)), { order: ord0 }), at = new Map(uq.map((v, j) => [v, j]));
      const openH = hv ? hv.findIndex(x => x && x.dmy) : -1;
      if ((R.ambiguous || openH >= 0) && !asks.some(a => a.id === 'order:' + K)) {
        const ex = R.ambiguous ? R.example : { raw: uq[openH], dmy: hv[openH].dmy, mdy: hv[openH].mdy };
        asks.push({ id: 'order:' + K, kind: 'date', col: di, column: cols[di].name, raw: ex.raw, dmy: ex.dmy, mdy: ex.mdy, mixed: !!R.conflict, hint: orderHint(uq), options: [{ v: 'dmy', d: ex.dmy }, { v: 'mdy', d: ex.mdy }] });
      }
      // Excel dates that were stored with day and month swapped: every stored date has a day of 12 or less, every date left as text has more than 12
      const typed = prep.filter(v => v instanceof Date || typeof v === 'number'), tv = prep.filter(v => typeof v === 'string').map(v => dRead(v)).filter(x => x.only), fk = 'flip:' + K;
      const td = typed.map(v => (v instanceof Date ? v : DK.dateReadings(v).fixed)).filter(Boolean); let flip = D('flip')[K];
      if (td.length >= 3 && tv.length >= 3 && td.every(d => d.getDate() <= 12) && tv.length === prep.filter(v => typeof v === 'string').length && td.some(d => d.getDate() !== d.getMonth() + 1)) { if (flip === undefined && !asks.some(a => a.id === fk)) { const e = td.find(d => d.getDate() !== d.getMonth() + 1); asks.push({ id: fk, kind: 'flip', column: cols[di].name, n: td.length, options: [{ v: 'swap', d: new Date(e.getFullYear(), e.getDate() - 1, e.getMonth() + 1, 12) }, { v: 'keep', d: e }] }); } } else flip = undefined;
      idx.forEach((k, j) => {
        const v = prep[j]; if (v === null) return; let d = null;
        if (typeof v === 'string') { const u = at.get(v); if (hj[u]) { d = hv[u].fixed || null; if (d) hij++; } else { d = R.values[u] || null; if (d) textN++; } }
        else { d = v instanceof Date ? v : DK.dateReadings(v).fixed || null; if (d) { serialN++; if (flip === 'swap' && d.getDate() <= 12) d = new Date(d.getFullYear(), d.getDate() - 1, d.getMonth() + 1, 12); } }
        dates[k] = d;
      });
      if (R.order && R.decidedBy === 'column') out.dateOrder = R.order;
    });
    if (hij) notes.push({ kind: 'hijri', n: hij });
    /** The order of the rows may show which reading is right (a file sorted by date): offered as a hint, never applied. */
    function orderHint(uq) { const t = { dmy: 0, mdy: 0 }; ['dmy', 'mdy'].forEach(o => { let p = null; uq.forEach(v => { const x = dRead(v), d = x.fixed || x[o]; if (!d) return; if (p && d < p) t[o]++; p = d; }); }); return t.dmy === 0 && t.mdy > 0 ? 'dmy' : t.mdy === 0 && t.dmy > 0 ? 'mdy' : null; }

    /* ----- rows: data, totals, headings, other tables ----- */
    const headKey = cols.map(c => c.key).join('|'), textIdx = cols.filter(c => c.type === 'text' && !c.virtual).map(c => c.i), typicalText = median(rows.slice(0, 2000).map(r => textIdx.filter(i => filled(r.v[i])).length));
    const kind = rows.map(() => 'data'), sect = rows.map(() => null); let curSect = null, sectN = 0, foreign = null, prevR = null; const totalRows = [], loose1 = [];
    const names0 = new Set(cols.filter(c => !c.virtual).map(c => c.key));
    const dateShare = di >= 0 ? dates.filter(Boolean).length / rows.length : 0;
    rows.forEach((r, k) => {
      const texts = textIdx.filter(i => typeof r.v[i] === 'string'), label = r.v.find(totalLabel), hasNum = [amt, qi, pi].some(i => i >= 0 && nums[i] && nums[i][k] !== null), f = r.v.filter((v, i) => filled(v) && !cols[i].virtual).length;
      const strs = r.v.filter((v, i) => typeof v === 'string' && !isNumCell(v) && !cols[i].virtual), gap = prevR !== null && (r.sh !== rows[prevR].sh || r.r > rows[prevR].r + 1); if (prevR !== null && r.sh !== rows[prevR].sh) { foreign = null; curSect = null; } prevR = k;
      const same = r.v.filter((v, i) => typeof v === 'string' && key(v) === cols[i].key).length;
      if (same >= 2 && same >= f * 0.6 && same >= names0.size * 0.6) { kind[k] = 'header'; foreign = null; return; }
      // a second table lower in the same sheet, with its own column names
      if (gap && strs.length >= 2 && strs.length === f && !hasNum && !dates[k] && strs.filter(v => names0.has(key(v)) || Object.keys(wordHits(v)).length || numberHeader(v).role).length >= Math.max(2, strs.length * 0.6)) { foreign = { row: r.r, n: 0, names: strs.map(tidy) }; kind[k] = 'foreign'; out.foreign = (out.foreign || []).concat([foreign]); return; }
      const strongOrder = oi >= 0 && filled(r.v[oi]) && !totalLabel(r.v[oi]), others = texts.filter(i => !totalLabel(r.v[i])).length;
      if (label && !strongOrder && (di >= 0 && dateShare > 0.3 ? !dates[k] || strictTotal(label) : true) && others <= Math.max(di >= 0 ? 1 : 0, Math.floor(typicalText / 2))) { kind[k] = 'total'; totalRows.push(k); return; }
      if (foreign) { if (di >= 0 && dates[k] && hasNum && others >= Math.max(1, typicalText - 1)) foreign = null; else { kind[k] = 'foreign'; foreign.n++; return; } }
      if (f === 1 && strs.length === 1 && !hasNum) { kind[k] = 'section'; loose1.push(k); curSect = tidy(strs[0]); sectN++; return; }
      if (!strs.length && !dates[k] && hasNum && f <= 2 && typicalText >= 1) { kind[k] = 'bare'; return; }
      if (!hasNum && !dates[k] && f <= Math.max(1, typicalText - 1)) { kind[k] = 'note'; loose1.push(k); return; }
      sect[k] = curSect;
    });
    // a bare number under the table is a total when it adds up; otherwise the buyer is told it was left out
    const val = k => (amt >= 0 ? nums[amt][k] : qi >= 0 && pi >= 0 && nums[qi][k] !== null && nums[pi][k] !== null ? r2(nums[qi][k] * nums[pi][k]) : null);
    const bare = []; rows.forEach((r, k) => { if (kind[k] !== 'bare') return; const x = val(k); if (x === null) { kind[k] = 'note'; return; } bare.push(k); });
    // blank cells that mean «same as above» (a name or date written once per block)
    [di, roles.indexOf('branch'), roles.indexOf('customer'), roles.indexOf('category'), roles.indexOf('product'), oi].filter((i, p, a) => i >= 0 && a.indexOf(i) === p).forEach(i => {
      const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data'), blank = ks.filter(k => !filled(rows[k].v[i])); if (blank.length < 2 || blank.length / ks.length < 0.3 || !filled(rows[ks[0]].v[i])) return;
      const K = cols[i].key, a = D('fill')[K]; if (a === undefined) { asks.push({ id: 'fill:' + K, kind: 'fill', column: cols[i].name, n: blank.length, row: rows[blank[0]].r, above: show(rows[ks[ks.indexOf(blank[0]) - 1]].v[i]), options: [{ v: true }, { v: false }] }); return; }
      if (a) { let last = null, ld = null; ks.forEach(k => { if (filled(rows[k].v[i])) { last = rows[k].v[i]; ld = dates[k]; } else { rows[k].v[i] = last; if (i === di) dates[k] = ld; } }); notes.push({ kind: 'filled', column: cols[i].name, n: blank.length }); }
    });

    /* ----- currency and cancelled / returned rows ----- */
    const curI = roles.indexOf('currency'), curs = {}, rowCur = rows.map((r, k) => { let c = null; if (kind[k] !== 'data') return null; if (curI >= 0 && filled(r.v[curI])) c = Read.currencyOf(r.v[curI]) || tidy(String(r.v[curI])).toUpperCase(); if (!c && amt >= 0) { const v = r.v[amt]; c = typeof v === 'string' ? Read.currencyOf(v) : r.sh.cur[(r.r - 1) + ':' + r.at[amt]] || null; } if (c) { const x = curs[c] = curs[c] || { n: 0, sum: 0 }; x.n++; x.sum += val(k) || 0; } return c; });
    const curKeys = Object.keys(curs).sort((a, b) => curs[b].n - curs[a].n), headCur = amt >= 0 ? Read.currencyOf(cols[amt].name) : null; let keepCur = null;
    if (curKeys.length > 1) { if (dec.currency && curs[dec.currency]) keepCur = dec.currency; else asks.push({ id: 'currency', kind: 'currency', options: curKeys.slice(0, 5).map(c => ({ v: c, rows: curs[c].n, sum: r2(curs[c].sum) })) }); }
    out.currency = keepCur || curKeys[0] || headCur || dec.showCurrency || 'SAR'; out.currencyFound = !!(curKeys[0] || headCur);
    const CANCEL = /(cancel|cancelled|canceled|void|voided|draft|failed|rejected|declined|ملغ|ملغي|ملغاه|الغاء|الغي|مرفوض|مسوده|فشل|منسوخ)/, RET = /(return|returned|refund|refunded|credit note|مرتجع|مرتجعه|مسترجع|مسترد|استرجاع|ارجاع|اشعار دائن|واپس|واپسی)/;
    const outBy = {}, signBy = {};
    cols.forEach((c, i) => {
      if (c.type !== 'text' || c.uniqN > 15 || ['product', 'customer', 'person', 'order', 'branch', 'ignore'].indexOf(roles[i]) >= 0 && roles[i] !== 'ignore') return;
      if (roles[i] === 'product' || roles[i] === 'customer') return;
      Array.from(c.uniq).forEach(v => {
        const n = norm(v), isC = CANCEL.test(n), isR = !isC && RET.test(n); if (!isC && !isR) return; if (/^(non|no|not|غير|بدون) /.test(n)) return;
        const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data' && show(rows[k].v[i]) === tidy(v)); if (!ks.length) return;
        const sum = add(ks.map(k => val(k) || 0)); if (isR && sum <= 0) return; // already negative: it subtracts itself
        const id = 'status:' + c.key + ':' + n, a = D('status')[id];
        if (!a) asks.push({ id: id, kind: isC ? 'cancelled' : 'returned', column: c.name, value: tidy(v), rows: ks.length, sum: sum, options: (isC ? ['out', 'in'] : ['minus', 'out', 'in']).map(x => ({ v: x })) });
        ks.forEach(k => { if (a === 'out') outBy[k] = { why: isC ? 'cancelled' : 'returned', value: tidy(v) }; if (a === 'minus') signBy[k] = -1; });
        if (a) notes.push({ kind: 'status', value: tidy(v), a: a, n: ks.length, sum: sum });
      });
    });
    // the same sheet twice in one workbook («Sheet1» and «Sheet1 (2)»)
    if (G.tables.length > 1 && G.tables.length <= 40) {
      const sets = G.tables.map((t, ti) => { const s = new Map(); rows.forEach((r, k) => { if (r.t === ti && kind[k] === 'data') { const x = r.v.filter((v, i) => !cols[i].virtual && !cols[i].counter).map(show).join('¦'); s.set(x, (s.get(x) || 0) + 1); } }); return s; });
      for (let a = 0; a < sets.length; a++) for (let b = a + 1; b < sets.length; b++) { if (sets[b].size < 3) continue; let hit = 0; sets[b].forEach((n, x) => { if (sets[a].has(x)) hit++; }); if (hit / sets[b].size < 0.8) continue; const id = 'copy:' + sheetLabel(G.tables[b]), ans = D('copy')[id]; if (ans === undefined) asks.push({ id: id, kind: 'copy', a: sheetLabel(G.tables[a]), b: sheetLabel(G.tables[b]), n: hit, options: [{ v: 'out' }, { v: 'in' }] }); else if (ans === 'out') rows.forEach((r, k) => { if (r.t === b && kind[k] === 'data') { kind[k] = 'copy'; } }); }
    }
    // the cost column: for one unit or for the whole line
    let costMode = null; if (ci >= 0) { const sub = cols[ci].head.sub; costMode = D('cost').v || sub || (qi < 0 ? 'line' : null); if (!costMode) { const t = rows.map((r, k) => k).filter(k => kind[k] === 'data' && nums[ci][k] && nums[qi][k] > 1 && val(k) > 0); const over = t.filter(k => nums[ci][k] * nums[qi][k] > val(k) * 1.6).length, under = t.filter(k => nums[ci][k] < val(k) / nums[qi][k]).length; if (t.length && over / t.length > 0.8 && under / t.length < 0.2) costMode = 'line'; else if (t.length) asks.push({ id: 'cost', kind: 'cost', soft: true, column: cols[ci].name, options: [{ v: 'unit' }, { v: 'line' }] }); else costMode = 'line'; } }

    /* ----- records ----- */
    const dimIdx = cols.map((c, i) => i).filter(i => DIM[roles[i]]), skip = D('skip'), left = { noAmount: [], broken: [], currency: 0, cancelled: 0, bare: [], user: [] }, recs = [];
    // names that differ only in case or spaces are one name (said, and can be undone); other spellings are offered
    const canon = {}, merged = [], offers = [], compared = [];
    dimIdx.forEach(i => {
      if (cols[i].virtual) return; const cnt = new Map(); rows.forEach((r, k) => { if (kind[k] === 'data' && filled(r.v[i])) { const n = show(r.v[i]).replace(/\s+/g, ' '); cnt.set(n, (cnt.get(n) || 0) + 1); } });
      if (cnt.size > 4000) return; const map = canon[i] = {}, tier = f => { const g = new Map(); cnt.forEach((n, v) => { const k = f(map[v] || v); if (!g.has(k)) g.set(k, new Map()); const x = map[v] || v; g.get(k).set(x, (g.get(k).get(x) || 0) + n); }); return g; };
      tier(v => DK.latinDigits(v).normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '')).forEach((m, k) => { if (m.size < 2) return; const forms = Array.from(m.entries()).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1)), id = cols[i].key + '|' + k; if (D('merge')[id] === false) return; forms.slice(1).forEach(x => { map[x[0]] = forms[0][0]; }); merged.push({ id: id, col: i, column: cols[i].name, keep: forms[0][0], forms: forms.map(x => x[0]) }); });
      tier(v => nameKey(v)).forEach((m, k) => { if (m.size < 2 || !k) return; const forms = Array.from(m.entries()).sort((a, b) => b[1] - a[1]), id = cols[i].key + '~' + k, a = D('merge')[id], o = { id: id, col: i, column: cols[i].name, keep: forms[0][0], forms: forms.map(x => x[0]) }; if (a === true) { Object.keys(map).forEach(z => { if (forms.some(x => x[0] === map[z])) map[z] = forms[0][0]; }); forms.slice(1).forEach(x => { map[x[0]] = forms[0][0]; }); merged.push(o); } else if (a === undefined) offers.push(o); });
      if (['branch', 'customer', 'person', 'category', 'product', 'dim'].includes(roles[i])) {
        const names = Array.from(new Set(Array.from(cnt.keys()).map(v => map[v] || v))), c2 = new Map(); cnt.forEach((n, v) => { const x = map[v] || v; c2.set(x, (c2.get(x) || 0) + n); }); const at = v => map[v] || v, seenPair = new Set();
        const offer = (a, b, more) => { const id = cols[i].key + '≈' + nameKey(a) + '>' + nameKey(b), x = D('merge')[id], o = Object.assign({ id: id, col: i, column: cols[i].name, keep: b, forms: [b, a] }, more); if (x === true) { const to = at(b), from = at(a); if (to !== from) { Object.keys(map).forEach(z => { if (map[z] === from) map[z] = to; }); map[from] = to; map[a] = to; } merged.push(o); } else if (x === undefined) offers.push(o); };
        // one name with a kind word before or after it, or with «ال», and the same name without
        const g = new Map(); names.forEach(v => { const c = coreOf(v).core; if (!c) return; if (!g.has(c)) g.set(c, []); g.get(c).push(v); });
        g.forEach(l => { if (l.length < 2) return; l.sort((a, b) => c2.get(b) - c2.get(a) || (a < b ? -1 : 1)); const bare = l.filter(v => !coreOf(v).kinds), pair = (a, b) => { const k = [a, b].sort().join('\u0001'); if (seenPair.has(k)) return; seenPair.add(k); if (c2.get(a) > c2.get(b)) offer(b, a, { kindWord: true }); else offer(a, b, { kindWord: true }); }; l.forEach((v, x) => l.slice(x + 1).forEach(w => { if (nameKey(v) === nameKey(w)) return; const p = coreOf(v).kinds, q = coreOf(w).kinds; if (p === q || (!p || !q) && (bare[0] === v || bare[0] === w)) pair(w, v); })); });
        // one letter apart, one of them rare
        if (names.length <= 300) names.forEach(a => names.forEach(b => { if (a === b || c2.get(a) * 3 > c2.get(b) || a.length < 4 || /\d/.test(a + b) || coreOf(a).core === coreOf(b).core || !oneWordTypo(coreOf(a).plain, coreOf(b).plain)) return; offer(a, b, { typo: true }); }));
        compared.push({ column: cols[i].name, n: names.length, typo: names.length <= 300, scripts: names.some(v => /[\u0600-\u06FF]/.test(v)) && names.some(v => /[a-z]/i.test(v) && !/[\u0600-\u06FF]/.test(v)) });
      }
    });
    const rename = D('rename');
    const arith = { n: 0, ok: 0 }; if (amt >= 0 && qi >= 0 && pi >= 0) rows.forEach((r, k) => { if (kind[k] !== 'data') return; const a = nums[amt][k], q = nums[qi][k], p = nums[pi][k]; if (a === null || q === null || p === null) return; arith.n++; if (Math.abs(q * p - a) < 0.06) arith.ok++; });
    const arithOn = arith.n >= 3 && arith.ok / arith.n >= 0.7;
    const sectOn = sectN >= 2 && sect.filter(Boolean).length >= 2; let sectCol = -1;
    if (sectOn) { sectCol = cols.length; cols = cols.concat([{ i: sectCol, name: tx('section'), key: 'section', virtual: true, type: 'text', samples: [], uniq: new Set(), uniqN: sectN, letter: '', head: {}, hits: {}, filled: 0 }]); roles = roles.concat([loose1.some(k => has(norm(show(rows[k].v.find(filled))), W('branch|store|فرع|معرض|برانچ'))) && !roles.includes('branch') ? 'branch' : 'dim']); dimIdx.push(sectCol); notes.push({ kind: 'sections', n: sectN }); }
    let filledQP = 0, neg = 0, hiddenN = 0;
    rows.forEach((r, k) => {
      if (kind[k] !== 'data') return; const rk = (r.sh.file || '') + '|' + (r.sh.name || '') + '|' + r.r + (r.x.spread ? '|' + r.at[amt] : '');
      if (r.broken) { left.broken.push(info(k)); return; }
      if (keepCur && rowCur[k] && rowCur[k] !== keepCur) { left.currency++; return; }
      if (outBy[k]) { left.cancelled++; return; }
      let a = amt >= 0 ? nums[amt][k] : null, computed = false; const ed = amt >= 0 ? edits[cellId(r, amt)] : undefined, q = qi >= 0 ? nums[qi][k] : null, p = pi >= 0 ? nums[pi][k] : null;
      if (useQP && q !== null && p !== null) { a = Math.round(q * p * 1e6) / 1e6; computed = true; }
      else if (a === null && amt >= 0 && arithOn && q !== null && p !== null && !filled(r.v[amt])) { a = r2(q * p); computed = true; filledQP++; }
      let edited = false; if (typeof ed === 'number') { a = ed; edited = true; }
      if (a === null) { left.noAmount.push(info(k)); return; }
      if (signBy[k]) a = -Math.abs(a);
      const d = dates[k], dims = {}; dimIdx.forEach(i => { let v = i === sectCol ? sect[k] : filled(r.v[i]) ? show(r.v[i]).replace(/\s+/g, ' ') : null; if (v !== null && canon[i] && canon[i][v]) v = canon[i][v]; if (v !== null && rename[cols[i].key + '|' + v]) v = rename[cols[i].key + '|' + v]; dims[i] = v === null || v === undefined ? '—' : DK.latinDigits(v); });
      const rec = { amt: a, qty: q === null ? 0 : q, price: p, cost: ci >= 0 && nums[ci][k] !== null && costMode ? (costMode === 'unit' && q !== null ? nums[ci][k] * q : nums[ci][k]) : null, order: oi >= 0 && filled(r.v[oi]) ? show(r.v[oi]) : null, dims: dims, d: d, key: rk, computed: computed, edited: edited,
        src: { file: r.sh.file, sheet: r.sh.name, row: r.r, col: amt >= 0 ? r.at[amt] : -1, cell: amt >= 0 && r.at[amt] >= 0 ? colName(r.at[amt]) + r.r : '', raw: amt >= 0 ? show(r.v[amt]) : '', qp: computed ? [q, p] : null, k: k, id: amt >= 0 ? cellId(r, amt) : null } };
      if (d) { rec.ym = ymOf(d); rec.day = d.getDate(); rec.wd = d.getDay(); }
      if (skip[rk]) { rec.off = true; left.user.push(rec); return; }
      if (a < 0) neg++; if (r.hidden) hiddenN++; recs.push(rec);
    });
    // the trial shows the first rows only, but reads them with everything the whole file proves about its numbers and dates
    if (opts.limit && recs.length > opts.limit) { out.full = recs.length; recs.length = opts.limit; }
    function info(k) { const r = rows[k]; return { row: r.r, sheet: r.sh.name, file: r.sh.file, cell: amt >= 0 && r.at[amt] >= 0 ? colName(r.at[amt]) + r.r : '', raw: amt >= 0 ? show(r.v[amt]) : '', bad: amt >= 0 && r.v[amt] instanceof Unread ? r.v[amt].kind : null, what: textIdx.slice(0, 3).map(i => show(r.v[i])).filter(Boolean).join(' · '), date: dates[k] ? ymd(dates[k]) : '', id: amt >= 0 ? cellId(r, amt) : null }; }
    /** «Riyadh» and «Riyad», but not «Mall A» and «Mall B»: the one word that differs has four letters or more. */
    function oneWordTypo(a, b) { const x = a.split(' '), y = b.split(' '); if (x.length !== y.length) return false; const d = x.map((w, i) => i).filter(i => x[i] !== y[i]); return d.length === 1 && Math.min(x[d[0]].length, y[d[0]].length) >= 4 && oneApart(x[d[0]], y[d[0]]); }
    function oneApart(a, b) { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }
    // identical spellings: undo list for the page
    out.merged = merged; out.offers = offers;

    /* ----- what the buyer must see ----- */
    const F = (k, o) => { flags.push(Object.assign({ kind: k }, o)); return flags[flags.length - 1]; };
    const total = add(recs.map(x => x.amt));
    // printed totals against the rows above them
    let checkedTotals = 0; const okT = [], seenT = []; {
      const bySheet = {}, every = {}; recs.forEach(x => { const s = x.src.file + '|' + x.src.sheet; (bySheet[s] = bySheet[s] || []).push(x); });
      rows.forEach((r, k) => { if (kind[k] !== 'data' || r.broken) return; const v = val(k); if (v !== null) (every[r.sh.file + '|' + r.sh.name] = every[r.sh.file + '|' + r.sh.name] || []).push({ r: r.r, v: v, ym: dates[k] ? ymOf(dates[k]) : null }); });
      totalRows.concat(bare).sort((a, b) => a - b).forEach(k => {
        const r = rows[k], x = val(k) !== null ? val(k) : amt >= 0 ? nums[amt][k] : null, isBare = kind[k] === 'bare', label = isBare ? '' : show(r.v.find(totalLabel)); if (x === null || (SUMMARY.test(norm(label)) && !TOTAL.test(norm(label)))) { return; }
        const list = (bySheet[r.sh.file + '|' + r.sh.name] || []).filter(z => z.src.row < r.r), prev = seenT.filter(t => t.sh === r.sh && t.r < r.r).map(t => t.r), from = prev.length ? Math.max.apply(null, prev) : 0;
        const all = add(list.map(z => z.amt)), part = add(list.filter(z => z.src.row > from).map(z => z.amt)), after = (bySheet[r.sh.file + '|' + r.sh.name] || []).filter(z => z.src.row > r.r), aft = add(after.map(z => z.amt));
        const named = dimIdx.some(i => { const nm = norm(label); return Array.from(new Set(recs.map(z => z.dims[i]))).some(v => v !== '—' && norm(v) && (' ' + nm + ' ').indexOf(' ' + norm(v) + ' ') >= 0 && near(add(recs.filter(z => z.dims[i] === v).map(z => z.amt)), x)); });
        const ev = (every[r.sh.file + '|' + r.sh.name] || []), lm = dRead(dateCell(label.replace(/^.*?(?=(19|20)\d{2}[-/])/, ''))), ymL = (DK.latinDigits(label).match(/(20\d{2})[-/.](\d{1,2})(?!\d)/) || []).slice(1), wantYm = ymL.length ? ymL[0] + '-' + ymL[1].padStart(2, '0') : lm.fixed && lm.monthOnly ? ymOf(lm.fixed) : null;
        const withOut = near(x, add(ev.filter(z => z.r < r.r).map(z => z.v))) || near(x, add(ev.filter(z => z.r < r.r && z.r > from).map(z => z.v))) || (wantYm && near(x, add(ev.filter(z => z.ym === wantYm).map(z => z.v))));
        const ok = withOut || near(x, all) || near(x, part) || named || (!list.length && near(x, aft)); checkedTotals++;
        seenT.push({ sh: r.sh, r: r.r }); if (ok) okT.push({ sh: r.sh, r: r.r }); else if (isBare) left.bare.push(Object.assign(info(k), { v: x })); else if (list.length || after.length) { const exp = Math.abs(x - part) < Math.abs(x - all) ? part : all; F('TOTAL_MISMATCH', { sev: 'bad', label: label, printed: x, sum: exp, diff: r2(x - exp), row: r.r, cell: amt >= 0 && r.at[amt] >= 0 ? colName(r.at[amt]) + r.r : '', holes: left.noAmount.length + left.broken.length }); }
      });
    }
    if (left.bare.length) F('BARE_NUMBER', { sev: 'warn', list: left.bare });
    if (left.noAmount.length) F('NO_AMOUNT', { sev: 'bad', list: left.noAmount });
    if (left.broken.length) F('BROKEN_ROW', { sev: 'bad', list: left.broken });
    (out.foreign || []).forEach(f => F('SECOND_TABLE', { sev: 'info', row: f.row, n: f.n, names: f.names }));
    // rows with the same content twice (a row counter column does not count as content)
    const dupKey = new Map(), cmp = cols.filter(c => !c.counter && !(c.virtual && c.i !== sectCol)).map(c => c.i).filter(i => i !== sectCol);
    recs.forEach((x, i) => { const r = rows[x.src.k]; if (r.x.spread) return; const s = cmp.map(j => { const v = r.v[j]; if (j === di && dates[x.src.k]) return ymd(dates[x.src.k]) + (typeof v === 'string' && /:/.test(v) ? v.slice(-8) : ''); if (nums[j]) return nums[j][x.src.k] === null ? show(v) : nums[j][x.src.k]; return nameKey(show(v)); }).join('¦'); if (!dupKey.has(s)) dupKey.set(s, []); dupKey.get(s).push(i); });
    const dups = Array.from(dupKey.values()).filter(g => g.length > 1), extra = dups.reduce((s, g) => s + g.length - 1, 0);
    if (dups.length) F('DUPLICATE_ROW', { sev: extra / recs.length > 0.08 && oi < 0 ? 'info' : 'bad', groups: dups, n: extra, sum: add([].concat.apply([], dups.map(g => g.slice(1).map(i => recs[i].amt)))), usual: extra / recs.length > 0.08 && oi < 0 });
    // amounts far from the usual, measured on ratios so that small and large sales are treated alike
    const pos = recs.map((x, i) => i).filter(i => recs[i].amt > 0);
    if (pos.length >= 5) {
      const lg = pos.map(i => Math.log10(recs[i].amt)), md = median(lg), mad = median(lg.map(v => Math.abs(v - md))) * 1.4826, lim = Math.min(Math.max(3.2 * mad, 0.9), 1.5), cap = Math.max(2, Math.floor(pos.length * 0.01)), ord = pos.map((i, j) => [lg[j], i]).sort((a, b) => a[0] - b[0]);
      const side = (arr, sgn) => { for (let n = Math.min(cap, arr.length - 3); n >= 1; n--) { const gap = Math.abs(arr[n][0] - arr[n - 1][0]); if (gap >= 0.6 && sgn * (arr[n - 1][0] - md) > lim) return arr.slice(0, n).filter(a => sgn * (a[0] - md) > lim).map(a => a[1]); } return []; };
      const low = side(ord, -1), high = side(ord.slice().reverse(), 1), usual = r2(Math.pow(10, md));
      const why = i => { if (qi < 0) return null; const same = recs.filter(z => z !== recs[i] && z.qty && z.amt > 0 && roles.includes('product') && z.dims[roles.indexOf('product')] === recs[i].dims[roles.indexOf('product')]).map(z => z.amt / z.qty); if (same.length < 3 || !recs[i].qty) return null; const u = median(same), ratio = u / (recs[i].amt / recs[i].qty); return ratio > 0.8 && ratio < 1.25 ? 'qty' : null; };
      const lowX = low.filter(i => why(i) !== 'qty'), highX = high.filter(i => why(i) !== 'qty');
      if (lowX.length) F('OUTLIER_LOW', { sev: 'bad', rows: lowX, usual: usual, times: lowX.map(i => usual / recs[i].amt) });
      if (highX.length) F('OUTLIER_HIGH', { sev: 'warn', rows: highX, usual: usual, times: highX.map(i => recs[i].amt / usual) });
      out.usual = usual;
      // the same product at ten or a hundred times its usual unit price
      const pc = roles.indexOf('product'); if (pc >= 0 && (qi >= 0 || pi >= 0)) { const by = {}; recs.forEach((x, i) => { const u = x.price !== null && x.price !== undefined ? x.price : x.qty ? x.amt / x.qty : null; if (u > 0) (by[x.dims[pc]] = by[x.dims[pc]] || []).push([i, u]); }); const bad = []; Object.keys(by).forEach(p => { const l = by[p]; if (l.length < 4) return; const m = median(l.map(z => z[1])); l.forEach(z => { const t = z[1] / m; if ((t >= 5 || t <= 0.2) && lowX.concat(highX).indexOf(z[0]) < 0) bad.push({ i: z[0], u: r2(z[1]), usual: r2(m), p: p }); }); }); if (bad.length && bad.length <= Math.max(3, recs.length * 0.03)) F('PRICE_JUMP', { sev: 'warn', rows: bad.map(b => b.i), list: bad }); }
    }
    if (arithOn && arith.ok < arith.n) { const bad = recs.map((x, i) => i).filter(i => !recs[i].computed && !recs[i].edited && recs[i].price !== null && qi >= 0 && nums[qi][recs[i].src.k] !== null && Math.abs(recs[i].qty * recs[i].price - Math.abs(recs[i].amt)) >= 0.06 && Math.abs(recs[i].qty * recs[i].price - recs[i].amt) >= 0.06); if (bad.length) F('ARITHMETIC', { sev: 'warn', rows: bad, list: bad.map(i => ({ i: i, is: recs[i].amt, should: r2(recs[i].qty * recs[i].price) })) }); }
    const ti = cols.findIndex(c => c.head && c.head.sub === 'tax'); if (ti >= 0 && nums[ti] && amt >= 0) { const rt = recs.filter(x => x.amt && nums[ti][x.src.k] !== null).map(x => ({ x: x, t: nums[ti][x.src.k] })), base = [0.15, 0.05].find(q => rt.length >= 3 && rt.filter(z => Math.abs(z.x.amt * q - z.t) < 0.06).length / rt.length >= 0.7), inc = !base && rt.length >= 3 && rt.filter(z => Math.abs(z.x.amt * 15 / 115 - z.t) < 0.06).length / rt.length >= 0.7; if (base || inc) { const bad = rt.filter(z => Math.abs((inc ? z.x.amt * 15 / 115 : z.x.amt * base) - z.t) >= 0.06); if (bad.length) F('VAT', { sev: 'warn', rows: bad.map(z => recs.indexOf(z.x)), list: bad.map(z => ({ i: recs.indexOf(z.x), is: z.t, should: r2(inc ? z.x.amt * 15 / 115 : z.x.amt * base) })), rate: inc ? 0.15 : base }); out.vatChecked = rt.length; } }
    const zero = recs.map((x, i) => i).filter(i => recs[i].amt === 0 && !rows[recs[i].src.k].x.spread); if (zero.length) F('ZERO', { sev: 'info', rows: zero });
    // time: dates out of place, months with nothing, months not finished
    const undated = recs.filter(x => !x.d), dated = recs.filter(x => x.d);
    if (di >= 0 && undated.length) F('NO_DATE', { sev: 'bad', rows: recs.map((x, i) => i).filter(i => !recs[i].d), sum: add(undated.map(x => x.amt)) });
    if (dated.length >= 5) {
      const s = dated.slice().sort((a, b) => a.d - b.d), cap = Math.max(1, Math.floor(s.length * 0.01)), far = [];
      const gapAt = (a, b) => (b.d - a.d) / 864e5; for (let n = cap; n >= 1; n--) { if (s.length > n + 3 && gapAt(s[n - 1], s[n]) > 200) { far.push.apply(far, s.slice(0, n)); break; } } for (let n = cap; n >= 1; n--) { if (s.length > n + 3 && gapAt(s[s.length - n - 1], s[s.length - n]) > 200) { far.push.apply(far, s.slice(s.length - n)); break; } }
      far.forEach(x => { x.far = true; }); if (far.length) F('DATE_FAR', { sev: 'bad', rows: far.map(x => recs.indexOf(x)) });
    }
    const line = dated.filter(x => !x.far), today = opts.today || new Date(), daily = line.some(x => x.day !== 1) && new Set(line.map(x => x.ym + x.day)).size > new Set(line.map(x => x.ym)).size;
    const fut = line.filter(x => x.d - today > 2 * 864e5); if (fut.length && fut.length < line.length) F('FUTURE', { sev: 'warn', rows: fut.map(x => recs.indexOf(x)) });
    let partial = null, partialFirst = null, missing = [];
    if (line.length) {
      const s = line.slice().sort((a, b) => a.d - b.d), a = s[0].ym, b = s[s.length - 1].ym, have = new Set(line.map(x => x.ym)); let m = a, g = 0; while (m <= b && g++ < 600) { if (!have.has(m)) missing.push(m); m = nextYm(m); }
      if (missing.length) F('MISSING_MONTH', { sev: 'bad', months: missing, many: missing.length > have.size });
      if (daily) {
        const uniq = Array.from(new Set(s.map(x => +x.d))).sort((x, y) => x - y), gaps = uniq.slice(1).map((x, i) => (x - uniq[i]) / 864e5), step = gaps.length ? median(gaps) : 1, last = s[s.length - 1].d, tail = daysIn(b) - last.getDate(), head = s[0].d.getDate() - 1;
        const now = ymOf(today) === b && last <= today;
        if (tail >= Math.max(5, 1.5 * step) || (now && tail > 0 && today.getDate() < daysIn(b))) { partial = { ym: b, day: last.getDate(), days: daysIn(b) }; F('PARTIAL_LAST_MONTH', { sev: 'warn', ym: b, day: partial.day, days: partial.days }); }
        if (head >= Math.max(7, 2 * step) && a !== b) { partialFirst = { ym: a, day: s[0].d.getDate(), days: daysIn(a) }; F('PARTIAL_FIRST_MONTH', { sev: 'info', ym: a, day: partialFirst.day }); }
      }
      // a branch that has nothing in a month the others sold in
      const bi = roles.indexOf('branch'); if (bi >= 0 && line.length >= 30) { const ms = Array.from(have).sort().filter(x => !(partial && partial.ym === x)), bs = Array.from(new Set(line.map(x => x.dims[bi]))).filter(x => x !== '—'); if (bs.length >= 2 && bs.length <= 30 && ms.length >= 3) { const holes = []; bs.forEach(z => { const h = new Set(line.filter(x => x.dims[bi] === z).map(x => x.ym)); if (h.size < ms.length * 0.6) return; const first = Array.from(h).sort()[0]; ms.forEach(y => { if (y > first && !h.has(y)) holes.push({ b: z, ym: y }); }); }); if (holes.length && holes.length <= 12) F('BRANCH_HOLE', { sev: 'warn', list: holes }); } }
    }
    // invoice numbers: gaps in the run, and one number used for two customers or two days
    if (oi >= 0) {
      const by = {}, seen = {}; recs.forEach((x, i) => { if (x.order === null) return; const m = x.order.match(/^(.*?)(\d{1,12})$/); if (m) { (by[m[1]] = by[m[1]] || new Set()).add(+m[2]); } (seen[x.order] = seen[x.order] || []).push(i); });
      const gapsL = []; let run = 0; Object.keys(by).forEach(p => { const a = Array.from(by[p]).sort((x, y) => x - y); if (a.length < 8) return; const span = a[a.length - 1] - a[0] + 1; if (span > a.length * 1.25) return; run += a.length; const w = {}; Object.keys(seen).forEach(o => { if (o.indexOf(p) === 0) w[+o.slice(p.length)] = o; }); const pad = (w[a[0]] || '').length - p.length; for (let v = a[0]; v <= a[a.length - 1]; v++) if (!by[p].has(v)) gapsL.push(p + String(v).padStart(pad, '0')); });
      if (run) out.invoiceRun = run; if (gapsL.length) F('INVOICE_GAP', { sev: 'warn', list: gapsL });
      const cu = roles.indexOf('customer'), re = Object.keys(seen).filter(o => { const l = seen[o]; if (l.length < 2) return false; const ds = new Set(l.map(i => (recs[i].d ? +recs[i].d : 0))), cs = cu >= 0 ? new Set(l.map(i => recs[i].dims[cu])) : new Set([1]); return (ds.size > 1 || cs.size > 1) && l.every(i => recs[i].amt > 0); }); if (re.length && re.length <= Math.max(5, Object.keys(seen).length * 0.05)) F('INVOICE_REUSED', { sev: 'warn', list: re, rows: [].concat.apply([], re.map(o => seen[o])) });
    }
    if (offers.length) F('NAMES', { sev: 'warn', list: offers }); if (merged.length) notes.push({ kind: 'merged', n: merged.length, list: merged });
    if (hiddenN) F('HIDDEN', { sev: 'warn', n: hiddenN, rows: recs.map((x, i) => i).filter(i => rows[recs[i].src.k].hidden) });
    if (left.currency) notes.push({ kind: 'currencyOut', n: left.currency, cur: keepCur });
    if (totalRows.length || bare.length - left.bare.length || G.tables.some(t => t.preTotals.length)) notes.push({ kind: 'totals', n: totalRows.length + bare.length - left.bare.length + G.tables.reduce((s, t) => s + t.preTotals.length, 0), ok: okT.length });
    const hn = kind.filter(x => x === 'header').length; if (hn) notes.push({ kind: 'headers', n: hn }); if (loose1.length && !sectOn) notes.push({ kind: 'texts', n: loose1.length, rows: loose1.slice(0, 5).map(k => rows[k].r) });
    if (filledQP) notes.push({ kind: 'filledQP', n: filledQP }); if (useQP) notes.push({ kind: 'qp' });
    const copies = kind.filter(x => x === 'copy').length; if (copies) notes.push({ kind: 'copyOut', n: copies });

    // what was checked, said plainly (instead of a blanket «your data is fine»)
    const C = (k, n, ok) => out.checks.push({ k: k, n: n, ok: ok }), bad = k => !flags.some(f => f.kind === k);
    C('rows', recs.length, true); if (checkedTotals) C('totals', checkedTotals, bad('TOTAL_MISMATCH')); C('dup', recs.length, bad('DUPLICATE_ROW')); if (pos.length >= 5) C('odd', pos.length, bad('OUTLIER_LOW') && bad('OUTLIER_HIGH') && bad('PRICE_JUMP')); if (arithOn) C('arith', arith.n, bad('ARITHMETIC')); if (out.vatChecked) C('vat', out.vatChecked, bad('VAT')); if (line.length) C('months', new Set(line.map(x => x.ym)).size, !missing.length); if (oi >= 0 && out.invoiceRun) C('invoices', out.invoiceRun, bad('INVOICE_GAP') && bad('INVOICE_REUSED')); if (compared.length) { C('names', compared.reduce((t, x) => t + x.n, 0), !offers.length); out.checks[out.checks.length - 1].cols = compared; }

    const mapping = { roles: roles }; roles.forEach((r, i) => { if (SINGLE.indexOf(r) >= 0) mapping[r] = i; });
    const missingAmount = amt < 0 && !useQP && !asks.some(a => a.id === 'amount' || a.kind === 'spread');
    if (missingAmount) { out.error = 'noAmount'; out.cols = cols; out.roles = roles; out.mapping = mapping; out.signature = headKey; return out; }
    if (!recs.length && !asks.length) { out.error = left.noAmount.length ? 'noReadable' : 'noRows'; out.left = left; out.cols = cols; out.roles = roles; out.mapping = mapping; return out; }
    out.arith = arith; out.okTotals = okT.length; out.ok = true; out.ready = !asks.some(a => !a.soft); out.recs = recs; out.cols = cols; out.roles = roles; out.mapping = mapping; out.total = total; out.left = left; out.rows = rows; out.kinds = kind; out.nums = nums; out.dates = dates; out.signature = headKey; out.header = cols.map(c => c.name); out.sheets = shs.map(s => ({ file: s.file, name: s.name })); out.many = books1 || shs.length > 1; out.costMode = costMode; out.readAs = { serial: serialN, text: textN };
    out.model = { recs: recs, mapping: mapping, cols: cols, header: out.header, hasDate: di >= 0 && line.length > 0, hasAmount: true, hasQty: qi >= 0, hasCost: ci >= 0 && !!costMode, dailyDates: daily, partial: partial, partialFirst: partialFirst, missing: missing, currency: out.currency, flags: flags };
    // how each column's first values were read, for the «how I read your file» card
    cols.forEach((c, i) => { c.role = roles[i]; c.read = []; if (c.virtual) return; const seen = {}; for (let k = 0; k < rows.length && c.read.length < 3; k++) { if (kind[k] !== 'data' || !filled(rows[k].v[i])) continue; const raw = show(rows[k].v[i]); if (seen[raw]) continue; seen[raw] = 1; c.read.push([raw, i === di ? (dates[k] ? ymd(dates[k]) : null) : MEASURE[roles[i]] && nums[i] ? nums[i][k] : raw]); } });
    return out;
  }
  return { understand: understand, ROLES: ROLES, numberHeader: numberHeader, wordHits: wordHits, colName: colName, add: add, median: median, near: near, nextYm: nextYm, daysIn: daysIn, ymOf: ymOf, monthNames: monthNames, hijri: hijri };
});
