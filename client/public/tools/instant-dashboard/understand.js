/* Instant Dashboard V7, step 2: understand the file, or ask.
   understand(books, decisions, {lang}) -> { ok, asks[], flags[], notes[], checks[], recs[], cols[], roles[], model, … }
   Rules this file keeps (owner 2026-12-23: a wrong number must never reach a buyer):
   - a value, a date order, a sales column, a currency, a cancelled row that can be read two ways becomes a question (asks, blocking),
     never a silent choice; while a blocking question is open the dashboard shows no figure;
   - nothing disappears silently: every row left out is listed with its row number and the reason;
   - every record keeps the sheet, row and column its amount came from;
   - the same file and the same answers give the same result. Pure: no DOM, no network, no clock except opts.today. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kit.js'), require('./read.js'), require('./names.js'));
  else root.DashUnderstand = factory(root.DK, root.DashRead, root.DashNames);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, Read, Names) {
  'use strict';
  const GENERIC_CUSTOMER = /^(cash|cash customer|walk ?in|walkin|walk in customer|general|retail|guest|unknown|n a|na|none|عميل نقدي|نقدي|نقدا|كاش|عميل عام|زبون عام|عميل كاش|عملاء نقديين|افراد|غير محدد|عميل|نقد گاہک|نقد|کیش|کیش کسٹمر|عام گاہک|واک ان|واک ان کسٹمر|متفرق گاہک|گاہک|نامعلوم)$/, genericName = s => GENERIC_CUSTOMER.test(norm(s)); // «cash customer»: many people under one name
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
  const yearOf = v => { if (typeof v !== 'number' && typeof v !== 'string') return null; const m = DK.latinDigits(String(v)).trim().match(/^(20[1-3]\d)$/); return m ? +m[1] : null; };
  function findTable(sh) {
    const rows = sh.rows.filter(x => x.c.some(filled)); if (!rows.length) return { ok: false, why: 'empty', sheet: sh };
    let hi = -1, best = -1, cross = false;
    const top = Math.min(rows.length, 30);
    // years as headings («2025 | 2026») are numbers, yet the row is a heading: two or more different years, and larger or other numbers below them
    for (let i = 0; i < Math.min(top, 8); i++) {
      const c = rows[i].c, yr = c.map((v, j) => (yearOf(v) ? j : -1)).filter(j => j >= 0), num = c.filter(isNumCell).length; if (num && yr.length !== num && !(yr.length >= 2)) break;
      if (yr.length >= 2 && new Set(yr.map(j => yearOf(c[j]))).size === yr.length && c.slice(0, yr[0]).filter(filled).length <= 2 && !c.slice(0, yr[0]).some(isNumCell)) { const b = rows.slice(i + 1, i + 13).filter(x => yr.some(j => isNumCell(x.c[j]))); if (b.length >= 2 && b.every(x => x.c.slice(0, yr[0]).some(isText)) && b.some(x => yr.some(j => isNumCell(x.c[j]) && !yearOf(x.c[j])))) return Object.assign(tableFrom(sh, rows, i, false), { years: yr }); }
      if (num) break;
    }
    for (let i = 0; i < top; i++) {
      const c = rows[i].c, f = c.filter(filled).length, tx = c.filter(isText).length, mo = c.filter(v => monthCell(v)).length;
      if (mo >= 3 && rows.slice(i + 1, i + 6).some(x => x.c.filter((v, j) => filled(v) && monthCell(c[j]) && isNumCell(v)).length >= 1)) { const sc = 1000 + mo; if (sc > best) { best = sc; hi = i; cross = true; } continue; }
      if (cross || tx < 2 || tx / f < 0.6) continue;
      const hits = c.filter(v => isText(v) && (Object.keys(wordHits(v)).length || numberHeader(v).role)).length, below = rows.slice(i + 1, i + 6).filter(x => x.c.some(v => filled(v) && !isText(v))).length;
      const sc = hits * 3 + tx + (below ? 2 : 0) - (hits ? 0 : 4); if (sc > best) { best = sc; hi = i; }
    }
    // two tables in one sheet: the lower one may have more words in its header, but the upper one comes first
    if (hi > 1) { const num = x => x.c.some(v => isNumCell(v)); for (let i = 0; i < hi; i++) { const c = rows[i].c.filter(filled), hit = c.filter(v => isText(v) && (Object.keys(wordHits(v)).length || numberHeader(v).role)).length; if (c.length >= 2 && c.every(isText) && hit >= Math.max(2, c.length * 0.6) && c.some(v => { const r = numberHeader(v); return r.role === 'amount' || r.sub === 'target'; }) && rows.slice(i + 1, hi).filter(num).length >= 2 && num(rows.slice(i + 1).find(x => x.c.filter(filled).length > 1))) { hi = i; cross = false; break; } } }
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
  const mPair = new Map(), mCore = new Map(); function coreOf(name) { return memo(mCore, name, n => { let w = nameKey(n).split(' ').filter(Boolean); const all = w.slice(), kinds = []; const take = x => { if (w.length < 2 || !(KIND.has(x) || TAIL.has(x))) return false; if (KIND.has(x)) kinds.push(KIND.get(x)); return true; }; while (take(w[0])) w.shift(); while (take(w[w.length - 1])) w.pop(); if (w.length === 1 && KIND.has(w[0])) w = all; return { plain: w.join(' '), core: w.map(x => (/^ال.{3,}/.test(x) ? x.slice(2) : x)).join(' '), kinds: kinds.sort().join() }; }); }

  /* ---------- one sheet, several tables ----------
     Tables are cut apart before anything is added. Each part is the same sheet with only its own rows and cells, so row numbers and cells stay true. */
  const headish = v => isText(v) && (Object.keys(wordHits(v)).length > 0 || !!numberHeader(v).role), partsOf = new WeakMap();
  function regions(sh) { if (!partsOf.has(sh)) { const out = []; sides(sh).forEach(p => stacked(p).forEach(q => out.push(q))); partsOf.set(sh, out.length > 1 ? out.map((p, i) => Object.assign({}, p, { part: i, base: sh, calc: i ? 0 : sh.calc, repaired: i ? 0 : sh.repaired })) : [sh]); } return partsOf.get(sh); }
  /** A part that could stand alone: a header, something to name a row by, and a column of money. */
  function alone(sh) {
    const t = findTable(sh); if (!t.ok || t.headless || t.cross || !t.body.length || t.names.filter(Boolean).length < 2) return false; const b = t.body.slice(0, 300); let money = false, name = false;
    t.names.forEach((n, i) => { const f = b.map(x => x.v[i]).filter(filled); if (!f.length) return; const nm = f.filter(isNumCell).length / f.length, h = numberHeader(n); if (wordHits(n).date || f.filter(isDateCell).length / f.length > 0.6 || nm < 0.4) name = true; else if (nm >= 0.6 && (h.role === 'amount' || h.sub === 'target' || (!h.role && n && !has(norm(n), ID_WORD)))) money = true; }); return money && name;
  }
  function sides(sh) {
    const t = findTable(sh); if (!t.ok || t.headless || t.cross || t.keep.length < 4) return [sh]; const live = sh.rows.filter(x => x.c.some(filled)), low = live.slice(t.hi), a = t.keep[0], z = t.keep[t.keep.length - 1], cuts = [];
    for (let k = a + 1; k < z; k++) if (!low.some(x => filled(x.c[k]))) cuts.push(k + 1);
    const hr = live[t.hi].c, nm = t.keep.map(k => nameKey(filled(hr[k]) ? tidy(hr[k]) : '')); for (let p = 2; p * 2 <= nm.length; p++) if (nm[0] && nm.slice(0, p).every((n, i) => n === nm[p + i])) { for (let q = p; q + p <= nm.length && nm.slice(0, p).every((n, i) => n === nm[q + i]); q += p) cuts.push(t.keep[q]); break; }
    if (!cuts.length) return [sh]; const edge = [a].concat(Array.from(new Set(cuts)).sort((x, y) => x - y)), seg = edge.map((e, i) => { let q = i + 1 < edge.length ? edge[i + 1] - 1 : z; while (q > e && !low.some(x => filled(x.c[q]))) q--; return [e, q]; }).filter(g => low.some(x => x.c.slice(g[0], g[1] + 1).some(filled)));
    const cutTo = g => Object.assign({}, sh, { rows: sh.rows.map(x => Object.assign({}, x, { c: x.c.map((v, k) => (k >= g[0] && k <= g[1] ? v : null)) })), side: colName(g[0]) + ':' + colName(g[1]) });
    const good = []; seg.forEach(g => { if (alone(cutTo(g))) good.push(g.slice()); else if (good.length) good[good.length - 1][1] = g[1]; else if (seg.length > 1) good.push(null, g); }); // a part that cannot stand alone belongs to the table beside it
    const l = []; let hold = null; good.forEach(g => { if (g === null) return; if (hold) { g = [hold[0], g[1]]; hold = null; } if (!alone(cutTo(g)) && !l.length) hold = g; else l.push(g); }); return l.length > 1 && l.every(g => alone(cutTo(g))) ? l.map(cutTo) : [sh];
  }
  function stacked(sh) {
    const t = findTable(sh); if (!t.ok || t.headless || t.cross) return [sh]; const live = sh.rows.filter(x => x.c.some(filled)), names = t.names.map(nameKey), set = new Set(names.filter(Boolean)), body = t.body.slice(0, 400), share = f => t.names.map((n, i) => { const l = body.map(x => x.v[i]).filter(filled); return l.length ? l.filter(v => f(v, n)).length / l.length : 0; });
    const dc = share((v, n) => isDateCell(v) || wordHits(n).date && dateLike(v)).findIndex((x, i) => x >= 0.15 && wordHits(t.names[i]).date || x >= 0.7), am = share(v => isNumCell(v)).map((x, i) => (x >= 0.3 && numberHeader(t.names[i]).role === 'amount' ? i : -1)).filter(i => i >= 0);
    const main = { rows: live.slice(0, t.hi + 1) }, parts = [main]; let now = main, held = [], prev = t.hi >= 0 ? live[t.hi].r : 0;
    for (let i = t.hi + 1; i < live.length; i++) {
      if (now === main && !held.length && dc >= 0 && live[i].r === prev + 1) { // an ordinary row of the list: a day, and a plain amount
        const c = live[i].c, d = c[t.keep[dc]], plain = v => typeof v === 'number' || (typeof v === 'string' && /^-?\d[\d.,]*$/.test(v)); if ((d instanceof Date || (typeof d === 'string' && /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(d))) && am.some(j => plain(c[t.keep[j]]))) { prev = live[i].r; main.rows.push(live[i]); continue; }
      }
      const x = live[i], gap = x.r > prev + 1, f = x.c.filter(filled), tx = f.filter(isText), mon = f.filter(v => monthCell(v)).length; prev = x.r;
      const allText = f.length >= 2 && tx.length === f.length, known = allText ? tx.filter(v => set.has(nameKey(v))).length : 0, repeat = allText && known >= 2 && t.keep.filter((k, j) => names[j] && filled(x.c[k]) && nameKey(tidy(x.c[k])) === names[j]).length >= Math.max(2, set.size * 0.8);
      if (repeat) { main.rows.push.apply(main.rows, held); held = []; now = main; main.rows.push(x); continue; }
      const nx = live.slice(i + 1, i + 4).find(z => z.c.filter(filled).length > 1), head = allText && tx.filter(v => headish(v) || set.has(nameKey(v))).length >= Math.max(2, f.length * 0.6) && nx && nx.c.some(v => isNumCell(v)) && (gap || held.length || tx.every(headish)),
        under = nx ? x.c.map((v, k) => (filled(v) ? k : -1)).filter(k => k >= 0).slice(1) : [], grid = (gap || held.length || mon >= 2 || (mon && f.every(v => headish(v) || monthCell(v)))) && f.length >= 3 && isText(f[0]) && (allText || mon === f.length - 1 || mon + tx.length >= f.length) && !dateLike(f[0]) && under.filter(k => isNumCell(nx.c[k])).length === under.length && nx.c.some(isText);
      if (head && !t.names.some(n => wordHits(n).date) && parts.length === 1 && tx.some(v => wordHits(v).date)) { // the list itself starts here: a small table stood above it
        const rest = stacked(Object.assign({}, sh, { rows: held.concat(live.slice(i)) })), top = Object.assign({}, sh, { rows: main.rows, title: '' }); return [top].concat(rest.map((p, j) => (j ? p : Object.assign({}, p, { below: held.length ? held[0].r : x.r, title: held.map(h => tidy(String(h.c.find(filled)))).join(' ') })))); }
      if (head || grid) { now = { rows: held.concat([x]), title: held.map(h => tidy(String(h.c.find(filled)))).join(' '), dated: tx.some(v => wordHits(v).date) }; held = []; parts.push(now); continue; }
      const hx = f.length === 1 && tx.length === 1 && live[i + 1] ? live[i + 1].c.filter(filled) : [], opens = hx.length >= 2 && hx.every(isText) && hx.filter(headish).length >= Math.max(2, hx.length * 0.6);
      if (f.length === 1 && tx.length === 1 && (gap || held.length || opens)) { held.push(x); continue; } // a line of its own after a gap may be the title of what follows
      if (now !== main && !now.dated && dc >= 0 && dateLike(x.c[t.keep[dc]]) && am.some(j => isNumCell(x.c[t.keep[j]]))) now = main;
      now.rows.push.apply(now.rows, held); held = []; now.rows.push(x);
    }
    now.rows.push.apply(now.rows, held); if (parts.length < 2) return [sh]; return parts.map(p => Object.assign({}, sh, { rows: p.rows, below: p === main ? undefined : p.rows[0].r, title: p.title || '' }));
  }
  const dateLike = v => isDateCell(v) || YMD.test(DK.latinDigits(String(v))) || (typeof v === 'number' && Number.isInteger(v) && v > 20000 && v < 80000) || (typeof v === 'string' && /^[2-7]\d{4}$/.test(DK.latinDigits(tidy(v))));

  /* ---------- what a word says about a row ----------
     A row counts as a sale without asking only when every word about its state is one of these. Anything else is shown to the buyer with its amount. */
  const NS = (k, w) => [k, W(w), w], NOT_SALE = [
    NS('quote', 'quotation|quotations|quote|quotes|quoted|estimate|estimates|estimation|proforma|pro forma|offer|offers|proposal|proposals|عرض سعر|عرض الاسعار|عرض اسعار|عروض اسعار|عروض الاسعار|عروض سعر|تسعيره|التسعيره|تسعير|مبدئي|مبدئيه|المبدئيه|کوٹیشن|کوٹیشنز|تخمینہ|تخمينه|پروفارما'),
    NS('target', 'target|targets|goal|goals|budget|budgets|plan|planned|forecast|forecasts|quota|expected|estimated|projected|projection|anticipated|potential|pipeline|متوقع|متوقعه|المتوقع|المتوقعه|تقديري|تقديريه|التقديري|التقديريه|متوقعہ|هدف|اهداف|الاهداف|مستهدف|المستهدف|مستهدفات|المستهدفات|ميزانيه|الميزانيه|موازنه|الموازنه|خطه|الخطه|مخطط|توقع|توقعات|ہدف|اہداف|بجٹ'),
    NS('draft', 'unconfirmed|not confirmed|not yet confirmed|pending orders|on hold|لم توكد|غير موكده|غير موكد|معلقه|المعلقه|قيد الانتظار|غیر تصدیق شدہ|draft|drafts|مسوده|المسوده|مسودات|ڈرافٹ'), NS('summary', 'opening balance|opening balances|last year|previous year|ارصده افتتاحيه|رصيد افتتاحي|العام الماضي|السنه الماضيه|عام ماضي|سنه ماضيه|پچھلا سال|پچھلے سال|ابتدائی بیلنس|summary|summaries|recap|overview|ملخص|الملخص|خلاصه|الخلاصه|خلاصہ'),
    NS('purchase', 'collections|payments|payments received|تحصيلات|التحصيلات|مقبوضات|المقبوضات|مدفوعات|المدفوعات|وصولیاں|ادائیگیاں|purchase|purchases|purchasing|expense|expenses|مشتريات|المشتريات|مصروف|مصروفات|المصروفات|rent|salaries|payroll|wages|deposits|bank deposit|withdrawal|withdrawals|staff advances|advances|loans|ايجار|الايجار|رواتب|الرواتب|اجور|ايداعات|الايداعات|سحوبات|المسحوبات|سلف|السلف|قروض|القروض|تنخواہیں|کرایہ|ڈپازٹ|خریداری|اخراجات'), NS('returns', 'return|returns|refund|refunds|credit notes?|مرتجع|مرتجعات|المرتجعات|مردودات|واپسی')];
  const SALEWORD = W('sale|sales|مبيعات|المبيعات|بيع|فروخت|سیلز'), meaning = text => { const n = norm(String(text || '').replace(/[_\-.]+/g, ' ')); const x = NOT_SALE.find(c => has(n, c[1])); return !x || (x[0] === 'returns' && has(n, SALEWORD)) ? null : x[0]; };
  const CANCEL = /(cancel|void|draft|failed|reject|decline|deleted|revoked|written off|ملغ|الغاء|الغي|مرفوض|رفض|مسوده|فشل|منسوخ|محذوف|ڈرافٹ|مسترد شد|(^| )(غ(ي|يت|اء|اها|اه|وها)|لاغي|يلغي)( |$))/, RET = /(return|refund|credit note|مرتجع|مسترجع|مسترد|استرجاع|ارجاع|اشعار دا[ئي]ن|دا[ئي]نه|واپس)/, NEGATED = /^(non|no|not|غير|بدون) /;
  const FINE = new Set(('sale sales sold invoice invoices invoiced tax simplified receipt bill cash credit card visa mada mastercard amex applepay apple pay stc bank transfer cheque check online pos app web website store instore delivery delivered dispatch dispatched ship shipped pickup collected collection dine in takeaway take away complete completed done paid unpaid partial partially partly fully full overdue due not yet closed close fulfilled confirmed confirm approved approve accepted posted issued finished finalised finalized final active success successful succeeded ok okay yes received settled b2b b2c retail wholesale regular normal standard urgent vip new the a an of to by at on for and with has been was is customer client order call before after gift wrap wrapped thanks thank you morning evening home office shop branch showroom picked received ' +
    'مبيعات بيع مباع فاتوره فواتير الفاتوره ضريبيه ضريبي مبسطه ايصال نقدي نقدا نقد كاش اجل اجله شبكه بطاقه مدي فيزا تحويل بنكي شيك اونلاين متجر تطبيق توصيل تم التوصيل التسليم الدفع السداد البيع الاستلام الشحن الاصدار مكتمل مكتمله اكتمل اكتملت منتهي منتهيه مدفوع مدفوعه مسدد مسدده غير جزئي جزئيا جزئيه كامل كامله كليا مستحق مستحقه متاخر مسلم مسلمه تسليم مشحون مشحونه مغلق مغلقه مقفل موكد موكده معتمد معتمده مقبول مقبوله مرحل مرحله صادر صادره نهائي نهائيه ناجح ناجحه نعم جمله تجزئه قطاعي عادي عاديه عاجل مستعجل جديد من الي في علي مع قبل بعد العميل عميل الطلب طلب الاتصال اتصال هديه تغليف شكرا صباحا مساء المنزل المكتب المحل المعرض الفرع المتجر المستودع للمنزل للمكتب بالمحل بالمعرض استلام دفع سداد ' +
    'فروخت انوائس بل رسید نقد ادھار کارڈ ادا شدہ غیر ادا مکمل ڈیلیور ڈیلیوری ہو گیا گئی بند تصدیق منظور وصول جزوی واجب آن لائن اسٹور ہول سیل ریٹیل عام نیا فوری').split(' ').map(norm).filter(Boolean));
  const LINK = new Set('new the a an of to by at on for and with has been was is customer client order call before after not yet no sales shop branch showroom المحل المعرض الفرع المتجر المستودع جديد من الي في علي مع قبل بعد العميل عميل الطلب طلب الاتصال اتصال غير ہو گیا گئی نیا'.split(' ').map(norm));
  const FLAG_YES = new Set('yes y true t x v ok 1 نعم اي صح تم ہاں جی cancelled canceled void voided returned refunded ملغي ملغاه مرتجع مسترجع منسوخ واپس'.split(' ').map(norm).concat(['✓', '✔', '√', '✅', '☑'])), FLAG_NO = new Set('no n false f 0 لا كلا نہیں none nil'.split(' ').map(norm).concat(['-', '—', '–', '✗', '✘', '✕', '❌', '☐', '⬜']));
  /** «Blue Star (cancelled)», «ملغي - قهوة»: the word stands apart from the name it was added to. */
  const namedWord = v => { const p = String(v).split(/[()\[\]\-–—:،,|\/*]+/).map(norm).filter(Boolean); for (const x of p) { if (x.split(' ').length > 3 || NEGATED.test(x)) continue; if (/^(cancel|void(ed)?$|ملغ|غ(ي|يت|اء|اها|اه)( |$)|لاغي|منسوخ)/.test(x)) return 'cancel'; if (/^(refund|return(ed|s)?$|return(ed)? |مرتجع|مسترجع|واپس)/.test(x)) return 'return'; const w = p.length > 1 && WHOLE.get(x); if (w && w !== 'purchase') return w; } return null; };
  /** The whole cell is a name for money that is not a sale, whatever its column: «Opening balance», «Rent», «Target», «TEST». */
  const WHOLE = new Map([].concat.apply([], NOT_SALE.filter(x => x[0] !== 'returns').map(x => x[2].split('|').map(w => [norm(w), x[0]]))).concat(
    'closing balance|balance|balance brought forward|brought forward|carried forward|b f|c f|to date|till date|year to date|month to date|ytd|mtd|cumulative|running total|total to date|balance to date|رصيد|الرصيد|رصيد ختامي|رصيد اخر المده|رصيد اول المده|رصيد سابق|رصيد مرحل|ما قبله|مرحل|تراكمي|التراكمي|حتي تاريخه|اجمالي حتي تاريخه|المجموع التراكمي|اختتامی بیلنس|بیلنس|بقایا|اب تک|مجموعی'.split('|').map(w => [norm(w), 'summary']),
    'test|testing|test row|test order|test customer|sample|sample row|example|dummy|demo|xxx|تجربه|تجريبي|تجربه فقط|اختبار|مثال|نموذج|عينه|ٹیسٹ|نمونہ|مثال'.split('|').map(w => [norm(w), 'draft']),
    'purchase|buy|bought|expense|out|cash out|payment out|outgoing|withdraw|withdrawal|transfer out|internal|internal transfer|inter branch transfer|interbranch transfer|branch transfer|stock transfer|internal use|own use|staff use|adjustment|stock adjustment|damage|damaged|damaged stock|waste|wastage|write off|gift|free sample|petty cash|salary|utilities|electricity|water bill|capital|loan|vat payment|zakat|شراء|مشتري|صرف|مصروف|خرج|خارج|سحب|تحويل داخلي|تحويل بين الفروع|تحويل مخزني|استهلاك داخلي|استخدام داخلي|تسويه|تسويه مخزون|تالف|هالك|هدر|راتب|كهرباء|عهده|عهد|راس المال|قرض|زكاه|خرید|خریداری|خرچ|اندرونی منتقلی|ضائع|تنخواہ|بجلی|قرض'.split('|').map(w => [norm(w), 'purchase'])));
  [['return', 'discount|discounts|خصم|خصومات|الخصم|ڈسکاؤنٹ|رعایت'], ['summary', 'net sales|net|net total|gross sales|growth|growth rate|change|variance|difference|share|percentage|صافي المبيعات|الصافي|صافي|اجمالي المبيعات|النمو|نمو|نسبه النمو|التغير|الفرق|النسبه|خالص فروخت|اضافہ|فرق|vat|tax|value added tax|sales tax|ضريبه|الضريبه|ضريبه القيمه المضافه|ٹیکس|all branches|all stores|all|company total|كل الفروع|جميع الفروع|الكل|كافه الفروع|تمام برانچیں|تمام'], ['purchase', 'advance|advance payment|deposit|down payment|security deposit|عربون|دفعه مقدمه|دفعه اولي|تامين|ایڈوانس|بیعانہ'], ['draft', 'trial|free trial|free|free of charge|sister company|related party|intercompany|inter company|شركه شقيقه|طرف ذو علاقه|complimentary|no charge|foc|staff meal|staff meals|barter|exchange|مجاني|مجانا|تجربه مجانيه|ضيافه|وجبه موظف|وجبات موظفين|وجبات الموظفين|مقايضه|مفت|duplicate|duplicated|repeated|مكرر|مكرره|دہرایا گیا|lost|lost deal|خاسر|خاسره|خسرناها|ضائعه']].forEach(c => c[1].split('|').forEach(w => WHOLE.set(norm(w), c[0])));
  const whole = v => { const n = norm(String(v).replace(/\d+/g, ' ')); return n && !NEGATED.test(n) ? WHOLE.get(n) || null : null; };
  /** Words that often name a cost, a deposit or a transfer. They put a name first on the list the buyer looks through and never decide. «cost»: always; «maybe»: only when the name stands on few rows. */
  const COSTW = new RegExp('(^| )(' + ['rent|house rent|shop rent|office rent|lease|salary|salaries|wage|wages|payroll|staff pay|deposit|deposits|cash deposit|bank deposit|withdrawal|withdrawals|withdraw|petty cash|supplier|suppliers|vendor payment|purchase|purchases|electricity|electric bill|utility|utilities|water bill|gas bill|phone bill|bank charge|bank charges|bank fee|bank fees|loan|loans|expense|expenses|zakat|vat payment|tax payment|government fees|iqama|landlord|drawings|owner drawing|owner withdrawal|transfer to|transfer from|transferred to|cash advance|advance to|opening balance|capital|overhead|overheads|payment to|paid to|pay to|payable',
    'ايجار|ايجارات|الايجار|رواتب|راتب|اجور|اجره عامل|سلفه|سلف|ايداع|ايداعات|سحب|سحوبات|مسحوبات|عهده|نثريات|نثريه|مصروف|مصروفات|مصاريف|سداد|تسديد|مورد|موردين|المورد|الموردين|للمورد|لمورد|صاحب العقار|مالك العقار|مالك المحل|صاحب المحل|فاتوره كهرباء|فاتوره الكهرباء|فاتوره مياه|فاتوره المياه|فاتوره ماء|فاتوره هاتف|زكاه|تامينات|قرض|قروض|رسوم بنكيه|رسوم بنك|عموله بنكيه|عموله البنك|غرامه|مخالفه|رخصه|سجل تجاري|اقامه|رسوم حكوميه|تحويل الي|تحويل الى|تحويل لحساب|تحويل لفرع|تحويل من|حواله الي|حواله الى|مشتريات|شراء|رصيد افتتاحي|راس المال|تغذيه الصندوق|صرف',
    'کرایہ|دکان کا کرایہ|تنخواہ|تنخواہیں|اجرت|بجلی|بجلی بل|گیس بل|پانی کا بل|سپلائر|سپلائرز|ادائیگی|بینک میں جمع|بینک جمع|جمع بینک|نکاسی|رقم نکالی|خرچ|خرچہ|اخراجات|قرض|مالک مکان|مکان مالک|دکان مالک|خریداری|خرید|منتقلی|ٹرانسفر|زکوه|زکات'].join('|').split('|').map(norm).filter(Boolean).join('|') + ')( |$)'),
    MAYBEW = new RegExp('(^| )(' + ['maintenance|repair|repairs|cleaning|internet|telephone|telecom|fuel|petrol|diesel|stationery|hospitality|advertising|advertisement|marketing|ads|freight|courier|insurance|subscription|software|hosting|license|licence|printing|legal fees|accounting|audit|travel|training|security guard|commission|donation|tax|vat|customs|owner|supplies|consumables|uniform|uniforms|misc|miscellaneous|sundry|sundries|ministry|fees|cleaner|guard|staff|water board|city water|national water|electric co|electricity company|stc|mobily|zain|ptcl|jazz|aramex|smsa|dhl|fedex|ups|naqel|tcs|leopards',
    'صيانه|اصلاح|نظافه|تنظيف|انترنت|اتصالات|كهرباء|مياه|وقود|بنزين|ديزل|ضيافه|قرطاسيه|اعلان|اعلانات|تسويق|دعايه|شحن|عموله|قسط|اقساط|تامين|اشتراك|تدريب|سفر|تذاكر|حراسه|مطبعه|مطبوعات|استضافه|محاسب|محامي|عماله|عمال|عامل|تبرع|صدقه|ضريبه|جمارك|رسوم|المالك|تحويل|نقل|متفرقات|متنوعات|لوازم|مستلزمات|يونيفورم|وزاره|حارس|موظفين|المياه الوطنيه|شركه المياه|شركه الكهرباء|اس تي سي|موبايلي|زين|ارامكس|سمسا|ناقل',
    'مرمت|صفائی|انٹرنیٹ|پیٹرول|ڈیزل|اشتہار|اشتہارات|اسٹیشنری|بیمہ|فون بل|ٹیکس|کمیشن|قسط|مالک|وزارت|فیس|پٹرول|واٹر بورڈ|پی ٹی سی ایل|لیپرڈز|ٹی سی ایس|صفائی والا|چوکیدار|عملے|عملہ'].join('|').split('|').map(norm).filter(Boolean).join('|') + ')( |$)'), DESCH = W('description|desc|details|detail|particulars|narration|narrative|memo|statement|item description|بيان|البيان|وصف|الوصف|تفاصيل|التفاصيل|شرح|الشرح|تفصيل|تفصیل|تفصیلات|وضاحت');
  const PAYHEADN = W('دفع|سداد|طريقه دفع|payment|payments|ادائیگی|طریقہ ادائیگی|ادائیگی کا طریقہ|طریقہ'.split('|').map(norm).join('|'));
  /** «Hall rental income», «إيراد تأجير قاعة»: money that comes in for renting out. */
  const RENTIN = /(^| )(rental|rent|hire|lease|ايجار|تاجير|ايجارات|کرایہ)( |$)/, INWORD = /(^| )(income|revenue|sales?|ايراد|ايرادات|دخل|مبيعات|بيع|امدنی|آمدنی|فروخت)( |$)/;
  /* What tells the buyer's own goods and sales apart from a person, a supplier or a bare reference. It never decides: a name with none of these is shown apart and asked about, one tap for all of them. */
  const Wn = l => W(Array.from(new Set(l.split('|').map(norm).filter(Boolean))).join('|')), SALEW1 = Wn('sale|sales|sold|revenue|income|pos|order|orders|online order|walk in|dine in|takeaway|take away|delivery order|service|services|booking|session|ticket|membership|مبيعات|مبيع|بيع|ايراد|ايرادات|دخل|طلب|طلبات|سفري|محلي|خدمه|خدمات|حجز|جلسه|تذكره|عضويه|فروخت|سیلز|آمدنی|آرڈر|سروس'), PAYALL = Wn('cash|visa|mada|mastercard|card|apple pay|stc pay|نقدي|نقد|كاش|شبكه|مدي|بطاقه|فيزا|نقد فروخت|کارڈ'), INVW = Wn('invoice|invoices|bill|فاتوره|فواتير|انوائس'),
    ORG = Wn('company|co|est|establishment|trading|group|llc|ltd|inc|corp|contracting|factory|bros|brothers|sons|shop|store|foods|dealer|agency|abu|umm|bin|mr|mrs|eng|dr|شركه|موسسه|محل|مكتبه|وكاله|اغذيه|دکان|فوڈز|مجموعه|مصنع|للتجاره|للمقاولات|واولاده|واخوانه|ابو|ابي|ام|الشيخ|السيد|المهندس|کمپنی|ٹریڈرز|اینڈ سنز'),
    GOODS = Wn(['cheesecake|cupcake|cheesecakes|coffee|espresso|latte|cappuccino|americano|mocha|macchiato|cortado|flat white|cold brew|v60|matcha|tea|karak|chai|juice|water|milk|soda|cola|drink|drinks|beverage|smoothie|shake|milkshake|lemonade|bean|beans|cake|cakes|cookie|cookies|brownie|croissant|muffin|donut|donuts|pastry|bread|bun|toast|sandwich|sandwiches|burger|burgers|pizza|pasta|salad|soup|rice|chicken|beef|meat|lamb|fish|shrimp|egg|eggs|cheese|butter|cream|yogurt|honey|date|dates|nuts|almond|almonds|cashew|pistachio|chocolate|candy|sweets|dessert|ice cream|fries|wrap|shawarma|falafel|hummus|kebab|steak|meal|combo|sauce|spice|spices|saffron|cardamom|sugar|salt|flour|oil|olive|fruit|fruits|apple|orange|mango|banana|strawberry|vegetable|vegetables|tomato|potato|onion',
      'shirt|shirts|t shirt|dress|dresses|abaya|abayas|thobe|scarf|shoes|shoe|sandal|sandals|sneakers|boots|jacket|coat|trousers|pants|jeans|skirt|hat|cap|socks|belt|bag|bags|handbag|wallet|watch|watches|ring|necklace|bracelet|earrings|sunglasses|perfume|perfumes|oud|incense|bakhoor|musk|soap|shampoo|lotion|makeup|lipstick|candle|candles|gift|gifts|flower|flowers|bouquet|rose|roses|vase|toy|toys|doll|book|books|notebook|notebooks|pen|pens|pencil|paper|mug|mugs|cup|cups|glass|glasses|plate|plates|bowl|spoon|knife|pan|pot|kettle|tray|thermos|bottle|bottles|box|boxes|basket|towel|towels|blanket|pillow|curtain|carpet|rug|mat|lamp|lamps|chair|chairs|table|tables|desk|sofa|bed|mattress|cabinet|shelf|mirror|door|window|paint|tile|tiles|cement|steel|wood|brush|broom|mop|hammer|drill|screw|screws|pipe|pipes|mixer|faucet|valve|cable|cables|wire|charger|chargers|adapter|battery|batteries|phone|phones|mobile|laptop|laptops|computer|tablet|monitor|screen|keyboard|mouse|printer|toner|headphone|headphones|earbuds|speaker|camera|router|case|cover|tv|fridge|refrigerator|washer|oven|microwave|blender|fan|heater|air conditioner|iron|vacuum|filter|filters|tyre|tyres|tire|tires|brake|engine|wash|haircut|hair|beard|shave|trim|nail|nails|spa|repairing|pad|pads|plug|plugs|hose|blade|blades|bulb|bulbs|absorber|radiator|bumper|clutch|gasket|bearing|bearings|vitamin|vitamins|syrup|tablets|capsules|cream|gel|mask|masks|gloves|sticker|stickers|poster|frame|album|card|cards|ticket|jar|can|tin|pouch|sachet|carton|bundle|seed|seeds|plant|plants|pet|cat food|dog food|bike|bicycle|helmet|ball|racket|tent|usb|ssd|hdd|ram|hub|dock|stand|holder|strap|sleeve|protector|massage|facial|manicure|consultation|installation|design|course|class|kit|set|pack|piece|item|items|product|products|goods|merchandise',
      'قهوه|اسبريسو|لاتيه|كابتشينو|امريكانو|موكا|ماكياتو|كورتادو|فلات وايت|كولد برو|ماتشا|شاي|كرك|عصير|عصاير|عصائر|ماء|حليب|مشروب|مشروبات|سموذي|ليمون|ليمونادا|بن|كيك|كيكه|كوكيز|براوني|كرواسون|مافن|دونات|معجنات|فطيره|فطاير|خبز|توست|ساندويتش|ساندوتش|برجر|برغر|بيتزا|باستا|مكرونه|سلطه|شوربه|رز|ارز|كبسه|مندي|دجاج|لحم|سمك|روبيان|بيض|جبن|جبنه|زبده|قشطه|زبادي|لبن|عسل|تمر|تمور|معمول|مكسرات|لوز|كاجو|فستق|شوكولاته|حلي|حلا|حلويات|حلاوه|ايس كريم|بطاطس|شاورما|فلافل|حمص|كباب|وجبه|وجبات|صوص|بهارات|زعفران|هيل|سكر|ملح|طحين|زيت|زيتون|فواكه|تفاح|برتقال|مانجو|موز|فراوله|خضار|طماطم|بصل|مويه|تشيز كيك|سبانش',
      'قميص|قمصان|فستان|فساتين|عبايه|عبايات|ثوب|اثواب|شماغ|غتره|طرحه|حذاء|احذيه|صندل|جاكيت|معطف|بنطلون|بناطيل|تنوره|قبعه|جوارب|حزام|حقيبه|حقايب|شنطه|شنط|محفظه|ساعه|ساعات|خاتم|سلسله|اسواره|اسوره|عقد|حلق|نظاره|نظارات|عطر|عطور|عود|دهن|بخور|مسك|مبخره|صابون|شامبو|كريم|مكياج|شمعه|شموع|هديه|هدايا|طقم|اطقم|ورد|ورود|باقه|مزهريه|لعبه|العاب|كتاب|كتب|دفتر|دفاتر|قلم|اقلام|ورق|كوب|اكواب|فنجان|فناجين|صحن|صحون|ملعقه|سكين|سكاكين|مقلاه|قدر|غلايه|صينيه|ترمس|دله|علبه|علب|سله|منشفه|مناشف|بطانيه|مخده|ستاره|ستاير|سجاده|سجاد|مفرش|لمبه|كرسي|كراسي|طاوله|طاولات|مكتب|كنبه|كنب|سرير|مرتبه|خزانه|دولاب|رف|رفوف|مرايه|باب|ابواب|شباك|دهان|بلاط|اسمنت|حديد|خشب|فرشاه|مكنسه|ممسحه|مطرقه|دريل|مسمار|مسامير|ماسوره|انبوب|خلاط|حنفيه|صنبور|محبس|كيبل|كابل|سلك|شاحن|بطاريه|جوال|جوالات|لابتوب|كمبيوتر|تابلت|شاشه|كيبورد|ماوس|طابعه|حبر|سماعه|سماعات|كاميرا|راوتر|كفر|تلفزيون|ثلاجه|غساله|فرن|ميكرويف|مروحه|دفايه|مكيف|مكواه|فلتر|فلاتر|كفرات|اطار|اطارات|غسيل|حلاقه|شعر|لحيه|صبغه|بشره|اظافر|حامل|لوحه|مفاتيح|فحمات|بواجي|مساعدات|رديتر|مساحات|كلتش|بيرنج|سير|لصقه|واقي|حمايه|استاند|يو اس بي|هارد|ذاكره|فيتامين|فيتامينات|شراب|اقراص|كبسولات|كريمات|جل|كمامه|كمامات|قفاز|قفازات|ملصق|ملصقات|بوستر|برواز|كرت|كروت|بطاقات|عبوه|كرتون|كيس|اكياس|بذور|نبات|نباتات|شتله|شتلات|طعام قطط|دراجه|خوذه|كره|مضرب|خيمه|مساج|استشاره|تركيب|تصميم|دوره|باقات|قطعه|صنف|منتج|منتجات|بضاعه',
      'پیپر|کیتلی|موکا|لاٹے|لاتے|کیپوچینو|ایسپریسو|کارڈ|گفٹ کارڈ|مگ|بن|بنز|پیسٹری|ڈونٹ|کوکیز|براؤنی|آئس کریم|شیک|لسی|دہی|مکھن|پراٹھا|نان|بریانی|کڑاہی|کباب|تکہ|رول|سموسہ|پکوڑے|فرائز|دال|مصالحہ|الائچی|زعفران|آم|کیلا|سیب|سنترہ|پیاز|آلو|ٹماٹر|انار|مشروب|بوتل|ڈبہ|ڈبے|پیکٹ|تھیلا|تولیہ|چادر|تکیہ|پردہ|قالین|دوپٹہ|کرتا|ساڑھی|سوٹ|پینٹ|جیکٹ|ٹوپی|موزے|چپل|سینڈل|انگوٹھی|ہار|چشمہ|کریم|لوشن|فلٹر|بلب|پنکھا|استری|فریج|اوون|بلینڈر|واشنگ مشین|ٹی وی|لیپ ٹاپ|ماؤس|کی بورڈ|ہیڈفون|پرنٹر|سیاہی|کور|بریک|پیڈ|پیڈز|ٹائر|انجن آئل|آئل|پلگ|ہوز|بال|کٹائی|کٹنگ|شیو|فیشل|مساج|رنگ|الماری|پلنگ|شیلف|گلدان|پھول|موم بتی|گیند|کپڑا|کپڑے|سروس چارج|'+
      'کافی|چائے|جوس|پانی|دودھ|کیک|بسکٹ|روٹی|برگر|پیزا|سینڈوچ|چاول|چکن|گوشت|مچھلی|انڈے|پنیر|مکھن|شہد|کھجور|بادام|چاکلیٹ|مٹھائی|چینی|نمک|آٹا|تیل|پھل|سبزی|قمیض|شلوار|جوتے|بیگ|گھڑی|پرفیوم|عطر|صابن|شیمپو|کتاب|کاپی|قلم|کپ|پلیٹ|چمچ|کرسی|میز|صوفہ|لیمپ|چارجر|موبائل|فون|بیٹری|کیبل|تحفہ|کھلونا'].join('|')),
    UNITS = /(^| )\d+([.,]\d+)? ?(ml|l|ltr|litre|g|gm|gr|kg|cm|mm|m|inch|pcs|pc|gb|tb|w|v|mah|جم|جرام|غرام|كجم|كيلو|مل|لتر|سم|ملم|متر|حبه|حبات|قطعه|بوصه|جيجا|واط|گرام|کلو|لیٹر)( |$)/;
  const CATHEAD = Wn('category|categories|class|classification|group|segment|section|kind|فئه|الفئه|تصنيف|التصنيف|مجموعه|المجموعه|قسم|القسم|زمره|درجہ|زمرہ|قسم');
  /* A short column of labels (type, status, kind, category) is a list of groups. The values that say money in are counted; every other value, a word we know or not, is the buyer's to answer. */
  const DOCIN = v => { const n = norm(v); return SALEVAL.has(n) || (/(^| )(sales?|invoices?|invoiced|sold|مبيعات|بيع|فاتوره|فواتير|فروخت|سیلز|انوايس|انوائس)( |$)/.test(n) && wordKind(v) === 'fine'); };
  // a paper or a bank movement: what it is for is not said
  const PAPER = v => norm(v).split(' ').every(w => /^(bills?|receipts?|cheques?|checks?|transfers?|bank|ايصال|شيك|تحويل|بنكي|رسيد|رسید|بل)$/.test(w));
  /* nothing says what the values are: those that stand on a few rows among values that come again and again */
  const rareOf = (all, z) => { const n = z(all), few = all.filter(x => x.ks.length <= Math.max(1, Math.min(3, n * 0.13))), more = all.filter(x => few.indexOf(x) < 0); return few.length && few.length <= 3 && more.length && z(more) >= more.length * 4 ? few : null; };
  /** the values of a label column that do not say money in; null when nothing in the column says what its values are */
  const notIn = (all, state) => { const z = l => l.reduce((t, x) => t + x.ks.length, 0), whole1 = z(all), doc = all.filter(x => DOCIN(x.v)); if (!state && doc.length && z(doc) >= whole1 * 0.5) return all.filter(x => doc.indexOf(x) < 0); const fine = all.filter(x => wordKind(x.v) === 'fine' && !PAPER(x.v)); if (fine.length && z(fine) >= whole1 * 0.5) return all.filter(x => fine.indexOf(x) < 0); return rareOf(all, z); };
  /** «مطعم الضيافة»: in Arabic the first word says what it is, so a weak cost word after it is part of a customer's name; «ضيافة المكتب» and «شركة الكهرباء» are not such names */
  const tailWeak = v => { const p = norm(v).split(' '); return p.length > 1 && /[\u0621-\u064a]/.test(v) && !/[ٹڈڑںےہھگپچ]/.test(v) && p[0] !== 'شركه' && !MAYBEW.test(p[0]); };
  /** «TRX-88213», «4471902», «REF 5521»: nothing but a reference */
  const bareRef = v => !norm(DK.latinDigits(String(v || '')).replace(/\d+/g, ' ')).split(' ').some(w => w.length > 2 && !/^(ref|trx|txn|inv|num|payment|payments|paid|pay|transfer|amount|various|other|others|رقم|مرجع|عمليه|حواله|دفعه|دفعات|مبلغ|اخري|اخرى|متنوع|تحويل|ادائیگی|متفرق|رقوم)$/.test(w));
  const goodsLike = v => { const n = norm(v); if (!n) return false; if (has(n, SALEW1)) return true; if (has(n, ORG) || /\S بن \S/.test(n)) return false; return has(n, GOODS) || UNITS.test(DK.latinDigits(n)) || (has(n, PAYALL) && n.split(' ').length <= 2) || (has(n, INVW) && n.split(' ').length <= 3); };
  const costWord = (v, light) => { const n0 = norm(v), n = RENTIN.test(n0) && INWORD.test(n0) ? n0.replace(RENTIN, ' ').trim() : n0, h = n === n0 ? whole(v) : null; if (COSTW.test(n) || (h && h !== 'return' && h !== 'cancel')) return 'cost'; const g = namedWord(v), w = g || wordKind(v); return w !== 'fine' && w !== 'unknown' && w !== 'return' && w !== 'cancel' ? 'tag' : !light && MAYBEW.test(n) ? 'maybe' : null; };
  const SALEVAL = new Set('sale|sales|revenue|income|sales invoice|بيع|مبيعات|المبيعات|ايراد|ايرادات|الايرادات|فاتوره بيع|فاتوره مبيعات|فروخت|سیلز|آمدنی'.split('|').map(norm));
  /** the word on the money-in side → the word on the other side */
  const PAIR = [['in|cash in|incoming|وارد|داخل|دخل|قبض|سند قبض|receipt|وصول|آمد', 'out|cash out|outgoing|صادر|خارج|خرج|صرف|سند صرف|payment|ادائیگی|خرچ'], ['credit|دائن|له|cr|c', 'debit|مدين|عليه|dr|d']].map(p => p.map(x => new Set(x.split('|').map(norm))));
  /** the letters before a document number, when they name something other than an invoice */
  const CODES = [['quote', 'qt|qtn|quo|quot|quote|q|est|pf|pfi|pi|pro|prof|proforma|rfq|عرض|عرض سعر|تسعيره|کوٹیشن'], ['draft', 'dr|drf|draft|dft|so|ord|order|res|rsv|book|bkg|مسوده|امر|امر بيع|حجز|طلب|آرڈر'], ['purchase', 'po|pr|grn|pv|pmt|pay|exp|jv|trf|trn|tr|adj|شراء|امر شراء|سند صرف|مصروف|قيد|تحويل|تسويه'], ['return', 'cn|crn|cr|cnt|ret|rtn|rma|sr|credit note|refund|return|اشعار دائن|اشعار|مرتجع|واپسی']].reduce((m, c) => { c[1].split('|').forEach(w => m.set(norm(w), c[0])); return m; }, new Map());
  const INVCODE = new Set('inv|invoice|in|i|si|tax|bill|rcpt|rec|فاتوره|ف|انوائس|بل'.split('|').map(norm));
  const POSHEAD = W('ok|okay|done|completed|complete|final|finalised|finalized|تم|منجز|منفذ|مكتمل|مكتمله|نهائي|مکمل|approved|approval|confirmed|valid|won|sold|invoiced|billed|معتمد|معتمده|الاعتماد|موكد|موكده|التاكيد|مفوتر|مفوتره|تمت الفوتره|تم البيع|منظور|تصدیق شدہ|فروخت شدہ');
  /** column headings that say the list is not sales */
  const COLWORD = [['purchase', W('supplier|vendor|supplier name|vendor name|expense|expense type|expense item|payee|المورد|مورد|اسم المورد|المصروف|بند المصروف|نوع المصروف|المستفيد|سپلائر|خرچ')], ['draft', W('probability|likelihood|win chance|chance of winning|close probability|expected close|expected close date|احتمال الاغلاق|نسبه الاغلاق|احتمال|الاحتمال|امکان')]];
  const NOTDONE = /(^| )(non|no|not|never|isn t|wasn t|didn t|غير|لم|ما|بدون|بلا|نہیں|غیر)( |$)/;
  /** 'fine' | 'cancel' | 'return' | 'quote'… | 'unknown' */
  const CONT = new Set(['تابع', 'يتبع', 'متابعه', 'استكمال', 'تكمله', 'continued', 'cont', 'contd', 'continuation', 'continue', 'جاري', 'بقیہ', 'بقيه'].map(x => norm(x))), LISTW = new Set('الكشف كشف القائمه قائمه الجدول جدول التقرير تقرير صفحه الصفحه السابقه من ما قبله المبيعات مبيعات sales list table report statement sheet page previous from the of d فروخت فہرست صفحہ جدول'.split(' ').map(x => norm(x))), NOTE1 = new Set(['note', 'notes', 'nb', 'remark', 'ملاحظة', 'ملاحظات', 'ملحوظة', 'تنويه', 'تنبيه', 'نوٹ'].map(x => norm(x))),
    POINTS = new Set('below following follow follows next these those this after under except only other last previous old new until from since starting between sample example test draft pending unpaid owed due expected forecast plan budget ادناه التاليه التالي الاتيه الاتي هذه هذا تلك يلي بعد تحت فقط ماعدا عدا باستثناء السابق السابقه القديم الماضي منذ حتي ابتداء مثال تجربه معلق متوقع اجل نیچے درج ذیل یہ صرف سوائے پچھلے'.split(' ').map(x => norm(x))), VATW = /(^| )(vat|tax|ضريبه|الضريبه|للضريبه|ٹیکس)( |$)/, INCW = /(^| )(include|includes|including|inclusive|incl|شامله|شامل|تشمل|شاملا|شمول|شامل ہے)( |$)/;
  /** Does this line on its own say only that the list goes on, or a remark about it? prev: the section it stands in. */
  function carryOn(title, prev) {
    const w = norm(title).split(' ').filter(Boolean); if (!w.length || w.length > 14) return false;
    if (CONT.has(w[0]) || CONT.has(w[w.length - 1])) { const rest = w.filter(x => !CONT.has(x) && !LISTW.has(x) && !/^\d{1,3}$/.test(x)); return !rest.length || (!!prev && coreOf(rest.join(' ')).core === coreOf(prev).core); }
    const n = NOTE1.has(w[0]) || (w[0] === 'n' && w[1] === 'b'); if (!n && !(VATW.test(norm(title)) && INCW.test(norm(title)))) return false; const body = n ? w.slice(w[0] === 'n' ? 2 : 1) : w; if (!body.length) return false;
    return !body.some(x => POINTS.has(x) || monthNames[x] || /^(19|20)\d\d$/.test(x) || !['fine', 'unknown'].includes(wordKind(x))) && !meaning(body.join(' '));
  }
  const PAYHEAD = W('دفع|سداد|طريقه دفع|وسيله دفع|نوع دفع|payment|payments|paid by|pay|tender|method|payment method|الدفع|طريقه الدفع|طريقة الدفع|وسيله الدفع|نوع الدفع|السداد|طريقة السداد|ادائیگی|طریقہ ادائیگی'), PAYW = new Set('cash card credit debit transfer bank mada visa mastercard amex apple stc pay cheque check online tabby tamara wire deposit cod on delivery نقد نقدا نقدي كاش شبكه بطاقه تحويل حواله بنكي بنكيه مدي فيزا شيك اجل ابل باي تابي تمارا ایداع عند الاستلام کارڈ ٹرانسفر چیک ادھار بینک'.split(' ').map(x => norm(x)));
  const MOVEW = new Set('ٹرانسفر transfer transferred transfers internal warehouse stock restock inventory stocktake تحويل نقل منقول مناقله تحويلات داخلي مستودع المستودع مخزن المخزن مخزون المخزون جرد منتقلی منتقل اندرونی گودام اسٹاک ذخیرہ'.split(' ').map(norm));
  const memoCol = f => { const m = {}; return i => (m[i] === undefined ? (m[i] = f(i)) : m[i]); };
  // the longest run that never goes back: its length, and the places that every such run needs (when two neighbours disagree, neither is sure)
  const keepsOrder = a => { const ends = l => { const t = []; return l.map(v => { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] <= v) lo = m + 1; else hi = m; } t[lo] = v; return lo + 1; }); }; const A = ends(a), B = ends(a.slice().reverse().map(v => -v)).reverse(), max = Math.max.apply(null, A), at = {}; a.forEach((v, i) => { if (A[i] + B[i] - 1 === max) at[A[i]] = (at[A[i]] || 0) + 1; }); return { length: max, sure: a.map((v, i) => A[i] + B[i] - 1 === max && at[A[i]] === 1) }; };
  const OTHERW = new Set('other others misc miscellaneous sundry sundries various اخرى أخرى اخري متفرقات متفرقه متنوع متنوعه منوعات غيرها دیگر متفرق'.split(' ').map(x => norm(x))), plainSheet = n => /^(sheet|ورقه|ورقة|شیٹ|feuil|tabelle)?\s*\d*$/i.test(DK.latinDigits(tidy(n || '')).trim());
  const wordKind = v => { const n = norm(v); if (!n || PLACEHOLDER.test(tidy(v))) return 'fine'; const neg = NEGATED.test(n); if (NOTDONE.test(n)) return /(cancel|void|return|refund|ملغ|مرتجع|مسترجع|منسوخ|واپس)/.test(n) ? 'fine' : /(paid|pay|due|overdue|مدفوع|مسدد|ادا)/.test(n) ? 'fine' : 'unknown'; if (!neg && CANCEL.test(n)) return 'cancel'; if (!neg && RET.test(n)) return 'return'; const m = meaning(v); if (m && m !== 'returns') return m; const ws = n.split(' '); return ws.every(w => FINE.has(w) || /^\d+$/.test(w)) && (ws.some(w => !LINK.has(w) && !/^\d+$/.test(w)) || ws.every(w => /^\d+$/.test(w))) ? 'fine' : 'unknown'; };
  const STATEHEAD = W('status|state|stage|حاله|الحاله|وضع|الوضع|حالت|کیفیت|اسٹیٹس|سٹیٹس'), TYPEHEAD = W('type|kind|movement|transaction|الحركه|حركه|doc|document|نوع|النوع|مستند|المستند|قسم الحركه|قسم'), DOCHEAD = W('document|doc|invoice|transaction|مستند|المستند|الفاتوره|فاتوره|العمليه|عمليه|الحركه|حركه|دستاویز'), NOTEHEAD = W('note|notes|remark|remarks|comment|comments|memo|ملاحظه|ملاحظات|الملاحظات|تعليق|تعليقات|نوٹ|نوٹس|تبصرہ|ریمارکس');

  /* ---------- 2. understand ---------- */
  const TXT = { month: { ar: 'الشهر', en: 'Month', ur: 'مہینہ' }, sales: { ar: 'المبيعات', en: 'Sales', ur: 'فروخت' }, branch: { ar: 'الفرع', en: 'Branch', ur: 'برانچ' }, sheet: { ar: 'الورقة', en: 'Sheet', ur: 'شیٹ' }, file: { ar: 'الملف', en: 'File', ur: 'فائل' }, table: { ar: 'الجدول', en: 'Table', ur: 'ٹیبل' }, row: { ar: 'الصف ', en: 'row ', ur: 'قطار ' }, section: { ar: 'القسم في الملف', en: 'Section in the file', ur: 'فائل کا حصہ' }, col: { ar: 'عمود ', en: 'Column ', ur: 'کالم ' } };
  /** A number or a date that can be read two ways may still be proved by the file itself: only one reading makes the printed totals add up,
      or makes amount = quantity × price. Then it is settled, and the buyer is told how. Without such proof it stays a question. */
  /** a × b to two decimals, half away from zero, worked on the digits as written: 1.34 × 3.75 = 5.025 is 5.03, as Excel's ROUND gives and a binary product may not. */
  function times(a, b) {
    const p = x => { const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(x)); return m && { n: BigInt(m[2] + (m[3] || '')), d: (m[3] || '').length, s: m[1] ? -1 : 1 }; }, x = p(a), y = p(b); if (!x || !y) return r2(a * b);
    const d = x.d + y.d; let n = x.n * y.n; if (d > 2) { const k = BigInt('1' + '0'.repeat(d - 2)); n = (n * BigInt(2) + k) / (BigInt(2) * k); } else n *= BigInt('1' + '0'.repeat(2 - d)); const v = Number(n) / 100; return v ? v * x.s * y.s : 0;
  }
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
    const asks = [], flags = [], notes = [], before = [], out = { ok: false, before: before, asks: asks, flags: flags, notes: notes, checks: [], recs: [], cols: [], roles: [], lang: L };
    const D = k => dec[k] || {}, key = n => nameKey(n);
    const sheets = []; books.forEach(b => b.sheets.forEach(s => regions(s).forEach(p => sheets.push(p))));
    let tables = sheets.map(findTable).filter(t => t.ok && t.body.length); const empties = sheets.length - tables.length;
    if (!tables.length) { out.error = sheets.some(s => s.rows.some(x => x.c.some(filled))) ? 'noRows' : 'empty'; return out; }

    // months down, years across
    tables = tables.map(t => {
      if (!t.years) return t; const yi = t.keep.map((k, i) => (t.years.indexOf(k) >= 0 ? i : -1)).filter(i => i >= 0), live = t.body.filter(x => !x.v.some(isTotalWord) && yi.some(i => filled(x.v[i]))), mi = t.names.findIndex((n, i) => i < yi[0] && live.length >= 2 && live.every(x => { const m = monthCell(x.v[i]); return m && !m.ym; })); if (mi < 0) return t;
      const dims = t.names.map((n, i) => i).filter(i => i < yi[0] && i !== mi), body = [], left = []; t.preTotals = [];
      t.body.forEach(x => { if (x.v.some(isTotalWord)) { x.preTotal = true; t.preTotals.push(x); return; } if (live.indexOf(x) < 0) { left.push(x); return; } yi.forEach(i => { if (filled(x.v[i])) body.push({ sh: x.sh, r: x.r, v: dims.map(d => x.v[d]).concat([new Date(+t.names[i], monthCell(x.v[mi]).m - 1, 1, 12), x.v[i]]), at: dims.map(d => x.at[d]).concat([x.at[mi], x.at[i]]), hidden: x.hidden, broken: x.broken, spread: true }); }); });
      return Object.assign({}, t, { names: dims.map(i => t.names[i]).concat([tx('month'), tx('sales')]), body: body, spreadCols: yi.length, dropCols: [], loose: left, cross: false, twoRow: true });
    });

    // two rows of headings: a month or a branch above, and the same few columns under each («Jan: sales, returns · Feb: sales, returns»)
    tables = tables.map(t => {
      if (t.headless || !t.keep || t.twoRow) return t; const hr = t.sheet.rows.find(x => x.r === t.headRow), up = t.sheet.rows.filter(x => x.r < t.headRow && x.r >= t.headRow - 2 && x.c.some(filled)).pop(); if (!hr || !up) return t;
      const n = t.keep.length, sb = t.keep.map(k => (typeof hr.c[k] === 'string' ? norm(hr.c[k]) : '')), top = t.keep.map(k => (filled(up.c[k]) ? up.c[k] : null)); let hit = null;
      for (let at = 0; at < Math.min(n - 3, 8) && !hit; at++) for (let m = 2; m <= 6 && !hit; m++) { const cyc = sb.slice(at, at + m); if (cyc.length < m || cyc.some(x => !x) || new Set(cyc).size < m || top[at] === null) continue; let g = 0; while (at + (g + 1) * m <= n && cyc.every((x, j) => sb[at + g * m + j] === x) && top[at + g * m] !== null && Array.from({ length: m - 1 }, (_, j) => top[at + g * m + j + 1]).every(v => v === null || show(v) === show(top[at + g * m]))) g++; if (g >= 2 && at + g * m === n && !sb.slice(0, at).some(x => cyc.indexOf(x) >= 0)) hit = { at: at, m: m, g: g }; }
      if (!hit) return t; const gs = Array.from({ length: hit.g }, (_, g) => ({ i: hit.at + g * hit.m, label: top[hit.at + g * hit.m] })).filter(x => !isTotalWord(show(x.label))), mon = gs.map(x => monthCell(x.label)); if (gs.length < 2 || new Set(gs.map(x => norm(show(x.label)))).size < gs.length || (mon.some(Boolean) && !mon.every(x => x && x.ym))) return t;
      const dims = Array.from({ length: hit.at }, (_, i) => i), isM = mon.every(Boolean), body = [], heads = dims.map(i => t.names[i]), left = []; t.preTotals = [];
      t.body.forEach(x => { if (x.v.some(isTotalWord) && x.v.filter(isText).length <= 1) { x.preTotal = true; t.preTotals.push(x); return; } const has1 = gs.map(q => Array.from({ length: hit.m }, (_, j) => x.v[q.i + j]).some(filled)); if (!has1.some(Boolean)) { if (dims.some(i => filled(x.v[i]))) left.push(x); return; }
        gs.forEach((q, gi) => { if (!has1[gi]) return; const js = Array.from({ length: hit.m }, (_, j) => q.i + j), p = isM ? mon[gi].ym.split('-') : null; body.push({ sh: x.sh, r: x.r, v: dims.map(i => x.v[i]).concat([isM ? new Date(+p[0], +p[1] - 1, 1, 12) : show(q.label)], js.map(i => x.v[i])), at: dims.map(i => x.at[i]).concat([x.at[q.i]], js.map(i => x.at[i])), hidden: x.hidden, broken: x.broken, spread: true }); }); });
      return Object.assign({}, t, { names: heads.concat([isM ? tx('month') : heads.some(h => wordHits(h).branch) ? tx('section') : tx('branch')], Array.from({ length: hit.m }, (_, j) => tidy(show(hr.c[t.keep[hit.at + j]])))), body: body, spreadCols: hit.g, dropCols: [], loose: left, cross: false, twoRow: true });
    });

    // months across columns
    tables = tables.map(t => {
      if (t.twoRow) return t; t.dropCols = []; t.preTotals = []; t.loose = []; if (!t.cross) return t;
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
      if (t.cross || t.headless || t.twoRow) return t;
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
      const set = new Set(t.names.map(key).filter(Boolean)); let g = groups.find(x => { if (x.tables[0].sheet.side) return false; const inter = Array.from(set).filter(n => x.set.has(n)).length; return inter === set.size && inter === x.set.size || (t.sheet.part === undefined && x.tables[0].sheet.part === undefined && inter >= 3 && inter / Math.max(set.size, x.set.size) >= 0.75); });
      if (!g || t.headless || t.sheet.side) { g = { set: set, names: t.names.slice(), tables: [] }; groups.push(g); } else t.names.forEach(n => { if (!g.set.has(key(n))) { g.set.add(key(n)); g.names.push(n); } });
      g.tables.push(t); g.rows = (g.rows || 0) + t.body.length;
    });
    groups.forEach(g => { const u = columns(g); g.u = u; g.sales = (u.roles.indexOf('amount') >= 0 || (u.roles.indexOf('qty') >= 0 && u.roles.indexOf('price') >= 0) || u.amountCands.length > 0); g.dated = u.roles.indexOf('date') >= 0; });
    groups.sort((a, b) => (b.sales - a.sales) || (b.dated - a.dated) || (b.rows - a.rows));
    /* Which tables are the sales. The largest dated one leads; another table with money in it is never added, and never dropped, without a reason the file proves or the buyer gives. */
    let G = groups[0]; const elsewhere = []; // tables left out, each with its reason
    groups.forEach(g => { g.cash = cashOf(g); g.word = tableWord(g); });
    if (G.tables.some(t => t.cross) && G.cash >= 0) { const l = groups.find(g => g !== G && g.sales && g.dated && !g.tables.some(t => t.cross) && summaryOf(G, g, true)); if (l) G = l; } // a table of months that only adds up the list beside it
    const others = groups.filter(g => g !== G && g.cash >= 0), rivals = [G];
    others.forEach(g => {
      const sum = summaryOf(g, G); if (sum) { g.why = sum; return; }
      if (g.word === 'target' || (g.word && !g.dated)) { g.why = 'word'; return; }
      rivals.push(g);
    });
    if (rivals.length > 1) {
      const ids = rivals.map(sig), pick = dec.sheet === 'all' ? ids : Array.isArray(dec.sheet) ? ids.filter(x => dec.sheet.indexOf(x) >= 0) : ids.filter(x => x === dec.sheet);
      if (pick.length) { const l = rivals.filter(g => pick.indexOf(sig(g)) >= 0); G = l[0]; rivals.forEach(g => { if (l.indexOf(g) < 0) g.why = 'choice'; }); if (l.length > 1) { G = join(l); l.forEach(g => { g.joined = true; }); notes.push({ kind: 'tablesIn', n: l.length, names: l.map(g => g.tables.map(sheetLabel).join('، ')) }); } else notes.push({ kind: 'tableOnly', name: l[0].tables.map(sheetLabel).join('، ') }); }
      else asks.push({ id: 'sheet', kind: 'sheet', side: rivals.some(g => g.tables[0].sheet.side), options: rivals.slice(0, 40).map(g => ({ v: sig(g), names: g.tables.map(sheetLabel), rows: g.rows, sum: cashSum(g), head: g.names.filter(Boolean).slice(0, 5), dated: g.dated, at: g.tables.reduce((a, t) => a.concat(t.body.map(x => at0(t, x))), []) })).concat([{ v: 'all' }]) });
    }
    function at0(t, x) { return { file: t.sheet.file, sheet: t.sheet.name, r: x.r, side: t.sheet.side }; }
    function sig(g) { return (g.tables[0].sheet.side ? g.tables[0].sheet.side + '#' : '') + Array.from(g.set).sort().join('|'); }
    /** What to call a table: its own title when it has one, else its sheet, columns or first row. */
    function sheetLabel(t) { const sh = t.sheet, base = books.length > 1 ? (sh.name ? sh.file + ' · ' + sh.name : sh.file) : (sh.name || sh.file), own = sh.side ? ownTitle(t) || sh.side : sh.below !== undefined ? sh.title || tx('row') + sh.below : ''; return own ? (base && sheets.some(z => z.name !== sh.name || z.file !== sh.file) ? base + ' · ' + own : own) : base; }
    function ownTitle(t) { const l = t.titles.map(tidy).filter(x => x && !DK.latinDigits(x).match(/^\d+$/)); return l.length ? l[l.length - 1] : ''; }
    function tableWord(g) { for (const t of g.tables) { const w = meaning(t.sheet.name) || (t.sheet.title && meaning(t.sheet.title)) || (t.sheet.side && meaning(ownTitle(t))); if (w) return w; } const c = g.cash >= 0 ? g.u.cols[g.cash] : null; return c && c.head.sub === 'target' ? 'target' : null; }
    /** The one column of money in a table, read with its own number style; -1 when it has none (a price list, a phone list). */
    function totalRow(r) { return r.v.some(isTotalWord) && r.v.filter(filled).length <= Math.max(2, r.v.length * 0.6); } // «Total Energies» in a full row is a product
    function cashOf(g) { const u = g.u; if (u.amountCands.length) return u.amountCands[0]; if (u.roles.indexOf('qty') >= 0 && u.roles.indexOf('price') >= 0) return u.roles.indexOf('price'); const tg = u.cols.findIndex(c => c.head && c.head.sub === 'target'); if (tg >= 0) return tg; return u.loose.length ? u.loose[0] : -1; }
    function cashNums(g) { if (g.cn) return g.cn; const i = g.cash, v = g.u.rows.map(r => r.v[i]), R = DK.readColumn(v.map(x => (typeof x === 'string' ? x : null)), { style: D('style')[g.u.cols[i].key], fileStyle: 'dot' }), q = !g.u.amountCands.length && g.u.roles.indexOf('qty') >= 0 && g.u.roles.indexOf('price') === i ? g.u.roles.indexOf('qty') : -1; g.cn = v.map((x, k) => { const n = typeof x === 'number' ? x : typeof x === 'string' ? R.values[k] : null; return n === null || n === undefined ? null : q < 0 ? n : r2(n * (DK.num(g.u.rows[k].v[q]) || 0)); }); return g.cn; }
    function cashSum(g) { const n = cashNums(g); return add(g.u.rows.map((r, k) => (totalRow(r) ? 0 : n[k] || 0))); }
    /** True when every line of a small table is already the sum of rows in the main one: then it is a summary, proved by the figures. */
    function summaryOf(g, M, any) {
      const n = cashNums(g), items = g.u.rows.map((r, k) => ({ r: r, v: n[k] })).filter(x => x.v !== null && !totalRow(x.r)).map(x => ({ labels: x.r.v.filter((v, i) => i !== g.cash && filled(v)), v: x.v })); if (!items.length || (g.rows > M.rows && !any && !g.tables.some(t => t.cross))) return null;
      const gd = g.u.cols.findIndex(c => c.type === 'date'), md = M.u.cols.findIndex(c => c.type === 'date'), dayOf = v => { const d = v instanceof Date ? v : typeof v === 'string' ? dRead(dateCell(v, true)) : null; return d instanceof Date ? d : d && !d.monthOnly ? d.fixed || d.dmy || null : null; };
      if (!any && gd >= 0 && items.length > 1) { const ds = g.u.rows.filter((r, k) => n[k] !== null && !totalRow(r)).map(r => dayOf(r.v[gd])); if (ds.every(Boolean) && ds.some(d => d.getDate() > 1 && d.getDate() < 28)) { // rows with days of their own are a list, unless each is the sum of its day
        const m = cashNums(M), by = new Map(); if (md >= 0) M.u.rows.forEach((r, k) => { const d = m[k] === null || totalRow(r) ? null : dayOf(r.v[md]); if (d) by.set(ymd(d), (by.get(ymd(d)) || 0) + m[k]); }); let j = 0; const vs = items.map(x => x.v); if (!ds.every(d => near(by.get(ymd(d)) || 0, vs[j++])) || new Set(ds.map(ymd)).size < ds.length) return null; } }
      for (const c of M.u.amountCands.length ? M.u.amountCands : [M.cash]) { const keep = M.cash; M.cash = c; M.cn = null; const m = cashNums(M); const ok = summed(items, M.u.rows.map((r, k) => ({ r: r, v: m[k] })).filter(x => x.v !== null && !totalRow(x.r)), M.u.cols); M.cash = keep; M.cn = null; if (ok) return 'summary'; } return null;
    }
    /** Join tables the buyer said are all sales: columns that mean the same thing are given one name. */
    function join(l) {
      const B = l[0], used = new Set(B.names.map(key)); l.slice(1).forEach(g => { const map = {}; ['date', 'amount', 'qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'currency', 'status'].forEach(r => { const pick = z => { const c = r === 'amount' ? (z.u.amountCands.length ? z.u.amountCands : z.cash >= 0 && z.u.roles.indexOf('price') !== z.cash ? [z.cash] : []) : r === 'date' ? z.u.dateCands : [z.u.roles.indexOf(r)].filter(i => i >= 0); return c; }, b = pick(B), c = pick(g); if (!b.length || !c.length) return; const bn = b.map(i => B.u.cols[i].name); if (c.some(i => bn.some(n => key(n) === g.u.cols[i].key))) return; const i = c.find(i => g.u.cols[i].head.sub && b.some(j => B.u.cols[j].head.sub === g.u.cols[i].head.sub)) || c[0]; map[g.u.cols[i].name] = bn[0]; });
        g.tables.forEach(t => { const take = new Set(Object.keys(map).map(k => key(map[k]))); t.names = t.names.map(n => (map[n] !== undefined ? map[n] : n && take.has(key(n)) ? n + ' (2)' : n)); }); });
      const G2 = { set: new Set(), names: [], tables: [].concat.apply([], l.map(g => g.tables)), rows: l.reduce((a, g) => a + g.rows, 0), joinedAll: true }; G2.tables.forEach(t => t.names.forEach(n => { if (!G2.set.has(key(n))) { G2.set.add(key(n)); G2.names.push(n); } })); G2.u = columns(G2); G2.cash = cashOf(G2); G2.dated = G2.u.roles.indexOf('date') >= 0; return G2;
    }
    groups.filter(g => g !== G && !g.joined).forEach(g => { elsewhere.push(g); g.tables.forEach(t => notes.push({ kind: 'sheetOut', name: sheetLabel(t), n: t.body.length, why: g.why || (g.cash < 0 ? 'noCash' : null) })); });
    if (empties && sheets.length > 1) notes.push({ kind: 'sheetEmpty', n: empties });

    /** items [{labels, v}] against rows [{r, v}]: every labelled amount is the sum of the rows that carry that name (or month), or the whole adds up to the same total. */
    function summed(items, main, mcols) {
      if (!main.length) return false; const text = mcols.filter(c => c.type === 'text' || c.type === 'date').map(c => c.i), stateOf = x => text.map(i => (typeof x.r.v[i] === 'string' ? wordKind(x.r.v[i]) : 'fine'));
      const st = main.map(stateOf), ways = [main.map(x => x.v), main.map((x, k) => (st[k].some(w => w === 'cancel') ? 0 : x.v)), main.map((x, k) => (st[k].some(w => w === 'cancel') ? 0 : st[k].some(w => w === 'return') ? -Math.abs(x.v) : x.v))], nk = v => (v instanceof Date ? ymOf(v) : coreOf(show(v)).core), mk = v => { const m = monthCell(v); return m && m.ym ? m.ym : m && m.m ? 'm' + m.m : null; };
      for (const w of ways) {
        const tot = add(w); if (items.length > 1 && near(add(items.map(x => x.v)), tot) && tot) return true; if (items.length === 1 && near(items[0].v, tot) && tot) return true;
        const maps = text.map(i => { const m = new Map(), put = (k, v) => { if (k) m.set(k, (m.get(k) || 0) + v); }; main.forEach((x, k) => { const v = x.r.v[i]; if (!filled(v)) return; if (mcols[i].type === 'date') { const d = v instanceof Date ? v : dRead(dateCell(v, true)).fixed; if (d) { put(ymOf(d), w[k]); put('m' + (d.getMonth() + 1), w[k]); } } else put(nk(v), w[k]); }); return m; });
        if (maps.some((m, j) => items.filter(x => x.v).length && items.filter(x => x.v).every(x => x.labels.some(l => { const k = mcols[text[j]].type === 'date' ? mk(l) : nk(l); return k && m.has(k) && near(m.get(k), x.v); })))) return true;
      } return false;
    }

    /** Column types and roles of a group of same-shaped tables. */
    function columns(g) {
      const names = g.names.slice(), rows = []; g.tables.forEach((t, ti) => { const at = names.map(n => t.names.findIndex(m => key(m) === key(n) && m !== '') >= 0 ? t.names.findIndex(m => key(m) === key(n)) : (n === '' ? t.names.indexOf('') : -1)); if (g.tables.length === 1) at.forEach((x, i) => { at[i] = i; }); t.body.forEach(x => rows.push({ x: x, t: ti, v: at.map(i => (i < 0 ? null : x.v[i])), at: at.map(i => (i < 0 ? -1 : x.at[i])), sh: x.sh, r: x.r, hidden: x.hidden, broken: x.broken })); });
      let hn = names.map((n, i) => n || tx('col') + (g.tables[0].headless ? colName(g.tables[0].keep[i] === undefined ? i : g.tables[0].keep[i]) : i + 1));
      if (g.tables.length > 1) {
        const parted = g.joinedAll && g.tables.some(t => t.sheet.part !== undefined), bySheet = new Set(g.tables.map(t => t.sheet.name)).size > 1, labels = g.tables.map(t => parted ? sheetLabel(t) : bySheet ? t.sheet.name : t.sheet.file.replace(/\.[a-z]+$/i, ''));
        const dull = labels.every(l => /^(sheet|ورقه|ورقة|شیٹ)?\s*\d*$/i.test(tidy(l)) || monthCell(l) || /^\d[\d\s_.-]*$/.test(l) || Object.keys(monthNames).some(m => m.length > 2 && (' ' + norm(l) + ' ').indexOf(' ' + m + ' ') >= 0));
        if (!dull) { hn = hn.concat([parted ? tx('table') : bySheet ? tx('sheet') : tx('file')]); rows.forEach(r => { r.v.push(labels[r.t]); r.at.push(-1); }); g.virtual = hn.length - 1; }
      }
      const sample = rows.length > 6000 ? rows.filter((r, i) => i % Math.ceil(rows.length / 6000) === 0) : rows;
      const cols = hn.map((name, i) => {
        const c = { i: i, name: name, key: key(name), virtual: g.virtual === i, letter: null, filled: 0, num: 0, date: 0, text: 0, serial: 0, uniq: new Set(), pct: 0, int: true, samples: [] };
        const f = sample.map(r => r.v[i]).filter(v => filled(v) && !(typeof v === 'string' && c.key && key(v) === c.key)), h = wordHits(name), n = norm(name);
        f.forEach(v => { const s = v instanceof Unread ? v.text : v instanceof Date ? ymd(v) : String(v); if (c.uniq.size < 3000) c.uniq.add(s); if (c.samples.length < 3 && c.samples.indexOf(s) < 0) c.samples.push(s);
          if (typeof v === 'number') { c.num++; if (!Number.isInteger(v)) c.int = false; if (v > 20000 && v < 80000 && Number.isInteger(v)) c.serial++; if (YMD.test(String(v))) c.ymd = (c.ymd || 0) + 1; }
          else if (v instanceof Unread) c.bad = (c.bad || 0) + 1; else if (isDateCell(v)) { c.date++; if (YMD.test(DK.latinDigits(tidy(String(v))))) c.ymd = (c.ymd || 0) + 1; } else if (isNumCell(v)) { c.num++; if (/^[2-7]\d{4}$/.test(DK.latinDigits(tidy(v)))) c.serial++; if (/[%٪]/.test(v)) c.pct++; const r = DK.readings(v); if (!Number.isInteger(r.dot) && !Number.isInteger(r.comma)) c.int = false; } else c.text++; });
        c.filled = f.length; const N = Math.max(f.length - (c.bad || 0), 1); c.hits = h;
        if (c.date / N >= 0.6 || (c.ymd || 0) / N >= 0.9 || (h.date && (c.date + c.serial) / N >= 0.5)) c.type = 'date';
        else if (h.date && c.num / N >= 0.5 && c.serial / N >= 0.5) c.type = 'date';
        else if (h.date && c.serial >= 2 && c.serial === c.num && (c.date + c.serial) / N >= 0.25) c.type = 'date'; // the rest of the column is section headings and total labels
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
      // «Invoice type», «Transaction»: the same few words again and again, none with a digit, are labels and not a number of a paper
      cols.forEach((c, i) => { if (roles[i] === 'order' && !c.byUser && c.type === 'text' && c.uniqN <= 12 && c.filled >= 6 && c.uniqN <= c.filled * 0.4 && Array.from(c.uniq).every(v => !/[\d٠-٩۰-۹]/.test(String(v)))) roles[i] = 'status'; });
      ['qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'currency'].forEach(r => one(r, ix => ix.slice().sort((a, b) => (cols[b].hits[r] || 0) - (cols[a].hits[r] || 0) || cols[b].filled - cols[a].filled || a - b)[0]));
      // several date columns: the sale's own date
      let dateCands = roles.map((r, i) => (r === 'date' ? i : -1)).filter(i => i >= 0);
      // «رقم السند», «رقم القيد»: whole numbers, each its own, beside a column of money: a number of the paper, not a figure
      cols.forEach((c, i) => { if (roles[i] === 'amount' && !c.byUser && c.type === 'number' && c.int && c.filled > 2 && c.uniqN >= c.filled * 0.95 && /^رقم( |$)/.test(c.n) && c.hits.amount === 3 && roles.some((r, j) => r === 'amount' && j !== i && !/^رقم( |$)/.test(cols[j].n))) roles[i] = 'ignore'; });
      if (dateCands.length > 1) { const u = dateCands.filter(i => cols[i].byUser), good = dateCands.filter(i => !has(cols[i].n, NOT_SALE_DATE)); dateCands = u.length ? u.slice(0, 1) : good.length ? good : dateCands; roles.forEach((r, i) => { if (r === 'date' && dateCands.indexOf(i) < 0) roles[i] = 'ignore'; }); }
      if (cols.some(c => c.type === 'number' && has(c.n, W('opening stock|closing stock|stock|in stock|on hand|received|رصيد اول|المخزون|مخزون|الرصيد الافتتاحي|اسٹاک')) && !has(c.n, W('value|amount|قيمه|مبلغ')))) roles.forEach((r, i) => { if (!cols[i].byUser && (r === 'amount' || r === null) && /^(sold|units sold|qty sold|sales qty|المباع|مباع|الكميه المباعه|فروخت شدہ)$/.test(cols[i].n)) roles[i] = roles.includes('qty') ? 'ignore' : 'qty'; });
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
    const inData = new Map(), dimWords = new Set(); { const dc = cols.findIndex(c => c.type === 'date'); rows.forEach(r => { const live = dc >= 0 ? filled(r.v[dc]) && !isTotalWord(r.v[dc]) && (r.v[dc] instanceof Date || typeof r.v[dc] === 'number' || !dRead(dateCell(r.v[dc], true)).text || dRead(dateCell(r.v[dc], true)).hijri) : false; r.v.forEach((v, i) => { if (typeof v !== 'string' || cols[i].type !== 'text') return; if (isTotalWord(v)) { const n = norm(v); inData.set(n, (inData.get(n) || 0) + (live ? 3 : dc >= 0 ? 0 : 1)); } else if (cols[i].uniqN <= 60) norm(v).split(' ').forEach(w => dimWords.add(w)); }); }); }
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
      const sc = Math.max(DK.headerScale(cols[i].name) || 1, has(cols[i].n, W('million|millions|in millions|بالملايين|مليون|بالمليون|ملین')) ? 1e6 : has(cols[i].n, W('thousand|thousands|in thousands|000|بالالاف|بالالف|الاف|ہزار|ہزاروں')) ? 1e3 : 1); if (sc > 1 && MEASURE[roles[i]] && roles[i] !== 'qty') { if (D('scale')[cols[i].key] !== false) { nums[i] = nums[i].map(x => (x === null ? null : Math.round(x * sc * 1e6) / 1e6)); notes.push({ kind: 'scale', column: cols[i].name, n: sc, key: cols[i].key }); } }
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
    const kind = rows.map(() => 'data'), sect = rows.map(() => null), sectN2 = {}, alt = {}, held = {}, said = {}, told = {}, toldPart = {}, minus1 = {}; let curSect = null, sectN = 0, foreign = null, prevR = null; const totalRows = [], loose1 = [];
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
      if (!hasNum && !dates[k] && f <= Math.max(1, typicalText - 1)) { kind[k] = 'note'; loose1.push(k); sectN2[k] = curSect; return; }
      sect[k] = curSect;
    });
    // a bare number under the table is a total when it adds up; otherwise the buyer is told it was left out
    const val = k => (alt[k] ? alt[k].v : amt >= 0 ? nums[amt][k] : qi >= 0 && pi >= 0 && nums[qi][k] !== null && nums[pi][k] !== null ? r2(nums[qi][k] * nums[pi][k]) : null);
    { // a dated row with no name at all, under rows that have one, whose amount is their sum: a day's total
      const nm = k => textIdx.some(i => filled(rows[k].v[i])), live = rows.map((r, k) => k).filter(k => kind[k] === 'data' && val(k) !== null), no = live.filter(k => !nm(k) && dates[k]);
      if (no.length >= 2 && no.length <= live.length * 0.5) { const S0 = new Set(no), ok = no.filter(k => { let t = 0, n = 0; for (let q = k - 1; q >= 0 && rows[q].t === rows[k].t && !S0.has(q); q--) if (kind[q] === 'data') { t = add([t, val(q) || 0]); n++; } return n > 0 && near(t, val(k)); }), many = ok.filter(k => kind[k - 1] === 'data' && kind[k - 2] === 'data' && !S0.has(k - 2)); if (ok.length === no.length && many.length) ok.forEach(k => { kind[k] = 'total'; }); }
    }
    const bare = []; rows.forEach((r, k) => { if (kind[k] !== 'bare') return; const x = val(k); if (x === null) { kind[k] = 'note'; return; } bare.push(k); });
    /* ----- proof, row by row -----
       A row with an amount is a sale only when it looks like the sales around it: it has a date where they have one, and the names they have. A run of rows that
       does not is a small table of its own. It is left out when its figures are already the sums of rows above, and is otherwise the buyer's to say. */
    const at1 = k => ({ file: rows[k].sh.file, sheet: rows[k].sh.name, r: rows[k].r, side: rows[k].sh.side }), why = {}, labelOf = k => rows[k].v.filter((v, i) => i !== amt && filled(v) && !cols[i].virtual && !(nums[i] && MEASURE[roles[i]])).map(show).join(' · ');
    if (amt >= 0 || (qi >= 0 && pi >= 0)) {
      const dk = rows.map((r, k) => k).filter(k => kind[k] === 'data' && val(k) !== null), own = cols.filter(c => !c.virtual).map(c => c.i), hasDates = di >= 0 && !ymPair && dk.filter(k => dates[k]).length / Math.max(dk.length, 1) > 0.3, monthOnly = v => { if (typeof v !== 'string') return false; const t = DK.latinDigits(v), g = t.match(/\d+/g) || []; return /[^\d\s\-\/.,:]/.test(t) ? g.length === 0 || (g.length === 1 && g[0].length === 4) : g.length === 2 && g.filter(x => x.length === 4).length === 1; }, unread = v => { const x = dRead(dateCell(v, true)); return !x || !(x.fixed || x.dmy || x.mdy); }, wholeDays = dk.filter(k => dates[k] && !monthOnly(rows[k].v[di])).length > dk.filter(k => dates[k]).length * 0.6,
        noDay = k => di >= 0 && rows[k].at[di] >= 0 && (!filled(rows[k].v[di]) || (wholeDays && monthOnly(rows[k].v[di])) || (!dates[k] && typeof rows[k].v[di] === 'string' && (!/\d/.test(DK.latinDigits(rows[k].v[di])) || norm(rows[k].v[di]).split(' ').some(w => w.length > 2 && !/\d/.test(w) && !monthNames[w]) || /^[a-z]{1,4}[- ]?\d+$/i.test(DK.latinDigits(tidy(rows[k].v[di]))) || unread(rows[k].v[di]))));
      const good = hasDates ? dk.filter(k => dates[k]) : dk, typ = own.filter(i => i !== amt && i !== di && good.filter(k => rows[k].at[i] >= 0).length && good.filter(k => rows[k].at[i] >= 0 && filled(rows[k].v[i])).length / good.filter(k => rows[k].at[i] >= 0).length >= 0.8), miss = k => typ.filter(i => rows[k].at[i] >= 0 && !filled(rows[k].v[i])).length;
      // a note line («Note: prices include VAT») or «continued» between two parts of one list is no title, when the rows under it carry on the same table; anything else keeps its question
      const soft = {}; { const ups = [], tn = k => tidy(rows[k].v.find(v => typeof v === 'string' && filled(v)) || ''); let prev = null;
        rows.forEach((r, k) => { if (k && r.sh !== rows[k - 1].sh) { ups.length = 0; prev = null; } if (kind[k] === 'data' && val(k) !== null) ups.push(k); if (kind[k] !== 'section') return; const ti = tn(k), c = carryOn(ti, prev); if (!c) { prev = ti; return; } const ks = []; let e = k + 1; for (; e < rows.length && rows[e].sh === r.sh && kind[e] !== 'section' && kind[e] !== 'total' && kind[e] !== 'foreign'; e++) { if (ks.length && rows[e].r > rows[e - 1].r + 1) break; if (kind[e] === 'data' && val(e) !== null) { if (miss(e) || (hasDates && (!dates[e] || noDay(e)))) break; ks.push(e); } }
          if (!ks.length || ups.length < 3 || !carries(ups, ks)) { prev = ti; return; } soft[k] = 1; kind[k] = 'note'; sectN--; for (e = k + 1; e < rows.length && rows[e].sh === r.sh && kind[e] !== 'section'; e++) if (sect[e] === ti) sect[e] = prev; }); }
      function carries(up, ks) { // the same columns, the same kinds of thing in them, names already met, and the days not going back
        if (hasDates ? !ks.every(k => dates[k] && !noDay(k)) : ks.some(k => dates[k])) return false; if (ks.some(k => miss(k)) || !typ.length && !hasDates) return false;
        const text = own.filter(i => cols[i].type === 'text' && i !== di && i !== amt), dg = k => i => /\d/.test(DK.latinDigits(show(rows[k].v[i])));
        if (own.some(i => i !== amt && !up.some(k => filled(rows[k].v[i])) && ks.some(k => filled(rows[k].v[i])))) return false;
        if (!text.every(i => { const u = up.filter(k => filled(rows[k].v[i])), h = ks.filter(k => filled(rows[k].v[i])); if (u.length < up.length * 0.8 || !h.length) return true; const n = u.filter(k => dg(k)(i)).length / u.length, m = h.filter(k => dg(k)(i)).length / h.length; if ((n >= 0.95 && m < 0.5) || (n <= 0.05 && m > 0.5)) return false; if (roles[i] === 'order') return true; const seen = new Set(u.map(k => coreOf(show(rows[k].v[i])).core)); const here = new Set(h.map(k => coreOf(show(rows[k].v[i])).core)); return seen.size > u.length * 0.6 || Array.from(here).some(v => seen.has(v)) || (here.size === 1 && u.length < seen.size * 4 && text.some(j => j !== i && roles[j] !== 'order' && h.some(k => filled(rows[k].v[j]) && u.some(q => filled(rows[q].v[j]) && coreOf(show(rows[q].v[j])).core === coreOf(show(rows[k].v[j])).core)))); })) return false;
        const d = up.map(k => dates[k]).filter(Boolean), z = ks.map(k => dates[k]).filter(Boolean); if (d.length > 2 && z.length) { if (d.every((x, j) => !j || x >= d[j - 1]) && z.some(x => x < d[d.length - 1])) return false; if (d.every((x, j) => !j || x <= d[j - 1]) && +d[0] !== +d[d.length - 1] && z.some(x => x > d[d.length - 1])) return false; }
        return true;
      }
      const segs = []; let c0 = null, brk = false; rows.forEach((r, k) => { const jump = k > 0 && (r.sh !== rows[k - 1].sh || r.r > rows[k - 1].r + 1); if (k > 0 && r.sh !== rows[k - 1].sh) brk = false; else if (jump || kind[k] === 'section' || kind[k] === 'header' || soft[k]) brk = true; if (kind[k] !== 'data' || val(k) === null) { c0 = kind[k] === 'data' ? c0 : null; return; } if (!c0 || jump) { c0 = { ks: [], gap: brk, sh: r.sh, title: sect[k] && k > 0 && kind[k - 1] === 'section' ? sect[k] : null }; segs.push(c0); } c0.ks.push(k); brk = false; });
      const seen = new Map(); segs.forEach(g => { g.first = !seen.has(g.sh); seen.set(g.sh, 1); });
      // a run under a gap whose figures are the sums of the rows before it is a summary, however its cells look
      segs.forEach((g, gi) => { if (g.first || !g.gap || g.ks.length < 2) return; const up = [].concat.apply([], segs.slice(0, gi).filter(h => h.sh === g.sh && !h.sums).map(h => h.ks)); if (up.length < g.ks.length || (di >= 0 && g.ks.every(k => dates[k] && !monthOnly(rows[k].v[di]) && !noDay(k)) && g.ks.some(k => dates[k].getDate() > 1))) return; if (summed(g.ks.map(k => ({ labels: rows[k].v.filter((v, i) => i !== amt && filled(v) && !cols[i].virtual), v: val(k) })), up.map(k => ({ r: rows[k], v: val(k) })), cols) && !(up.length === g.ks.length && up.every((k, j) => near(val(k), val(g.ks[j]))))) { g.sums = true; g.ks.forEach(k => { kind[k] = 'summary'; }); } });
      for (let i = segs.length - 1; i >= 0; i--) if (segs[i].sums) segs.splice(i, 1); const odd = [], mark = (ks, g) => odd.push({ ks: ks, title: g.title });
      /* A group of rows set apart (by a blank line, a heading, a subtotal or its own sheet) whose names were never met in the main list is not counted until the file shows it is sales.
         Groups are joined when they share a name; the largest joined part is the main list. What shows sales: a printed total that adds the group up, invoice numbers that run on in the same series,
         a heading that is a month, a known place, a branch word or a name from the data, or a file whose groups are all like that, one after the other in time. */
      const lone = {}, known0 = {}, part = {}, shown = {}; {
        const gs = [], free = k => kind[k] === 'data' && val(k) !== null; let g = null, head = null, soft0 = false;
        rows.forEach((r, k) => {
          const first = !k || r.sh !== rows[k - 1].sh; if (first) { g = null; head = shs.length > 1 && !plainSheet(r.sh.name) && !kind.some((x, q) => x === 'section' && rows[q].sh === r.sh && !soft[q]) ? { t: r.sh.name, sheet: true } : null; }
          if (soft[k]) { soft0 = true; return; } if (kind[k] === 'section') { g = null; head = { t: tidy(r.v.find(v => typeof v === 'string' && filled(v)) || '') }; return; } if (kind[k] === 'total' || kind[k] === 'header' || kind[k] === 'foreign') { if (g) g.closed = kind[k] === 'total' ? k : g.closed; g = null; return; }
          if (!free(k)) { if (kind[k] === 'data') g = null; return; } if (!first && r.r > rows[k - 1].r + 1 && !soft0) g = null; soft0 = false;
          if (!g) { g = { ks: [], head: head, sh: r.sh, gap: !first }; head = null; gs.push(g); } g.ks.push(k);
        });
        gs.forEach(x => { if (x.head && x.head.sheet && gs.some(y => y !== x && y.sh === x.sh)) x.head = null; }); // a sheet's name speaks for a sheet that is one list
        const live = [].concat.apply([], gs.map(x => x.ks)); if (gs.length > 1 && gs.length <= 400 && live.length >= 3) {
          const cv = (k, i) => (roles[i] === 'product' || roles[i] === 'category' ? nameKey(show(rows[k].v[i])) : coreOf(show(rows[k].v[i])).core), col = own.filter(i => cols[i].type === 'text' && i !== di && i !== amt && DIM[roles[i]] && roles[i] !== 'status' && !has(cols[i].n, NOTEHEAD) && live.filter(k => filled(rows[k].v[i])).length >= live.length * 0.5 && !has(cols[i].n, PAYHEAD) && !live.every(k => !filled(rows[k].v[i]) || wordKind(rows[k].v[i]) === 'fine' || norm(show(rows[k].v[i])).split(' ').every(q => PAYW.has(q))));
          gs.forEach((x, n) => { x.n = n; x.v = col.map(i => new Set(x.ks.filter(k => filled(rows[k].v[i])).map(k => cv(k, i)))); });
          const part0 = {}; gs.forEach(x => x.ks.forEach(k => { part0[k] = x; }));
          const own1 = (x, c) => !!x.head && x.v[c].size === 1 && coreOf(x.head.t).core === Array.from(x.v[c])[0];
          // a column that only names the group itself (one value each, never shared) says nothing about whether the group belongs
          const keyed = col.map((i, c) => gs.filter(x => own1(x, c)).length >= Math.max(2, gs.length * 0.5));
          const use = col.map((i, c) => c).filter(c => !keyed[c]), up = gs.map((x, n) => n), root = n => { while (up[n] !== n) n = up[n]; return n; }, join = (a, b) => { a = root(a); b = root(b); if (a !== b) up[Math.max(a, b)] = Math.min(a, b); };
          use.forEach(c => { const at = new Map(); gs.forEach(x => x.v[c].forEach(v => { if (at.has(v)) join(at.get(v), x.n); else at.set(v, x.n); })); });
          const crossed = []; if (use.length) use.forEach(c => { const all = []; gs.forEach(x => x.v[c].forEach(v => all.push({ v: v, core: v, n: x.n }))); if (all.length > 600 || !all.some(z => Names.arabic(z.v)) || all.every(z => Names.arabic(z.v))) return; const uq = Array.from(new Map(all.map(z => [z.v, z])).values()); (Names.pairs(uq) || []).forEach(p => { const a = all.find(z => z.v === p[0]).n, b = all.find(z => z.v === p[1]).n; join(a, b); crossed.push([c, a, b]); }); });
          const other = h => !!h && norm(h.t).split(' ').some(w => OTHERW.has(w)), good = h => !!h && !other(h) && !meaning(h.t) && (gs.some(y => y.v.some(q => q.has(coreOf(h.t).core))) || !!monthCell(h.t) || dateLike(h.t) || has(norm(h.t), SALEWORD) || (!!coreOf(h.t).kinds && gs.some(y => y.head && y.head !== h && coreOf(y.head.t).kinds === coreOf(h.t).kinds)) || Names.place(h.t)), placed = x => col.some((i, c) => x.v[c].size && Array.from(x.v[c]).every(v => Names.place(v))), of = r => gs.filter(x => root(x.n) === r), sure = r => (of(r).some(x => good(x.head) || placed(x)) ? 1 : 0), weak = r => (of(r).some(x => other(x.head)) && !sure(r) ? 1 : 0), size = new Map(); gs.forEach(x => size.set(root(x.n), (size.get(root(x.n)) || 0) + x.ks.length)); const mainR = Array.from(size.entries()).sort((a, b) => weak(a[0]) - weak(b[0]) || sure(b[0]) - sure(a[0]) || b[1] - a[1] || a[0] - b[0])[0][0], inMain = x => root(x.n) === mainR;
          const ser = k => { const m = oi >= 0 && filled(rows[k].v[oi]) ? DK.latinDigits(show(rows[k].v[oi])).match(/^(.*?)(\d{2,12})$/) : null; return m ? [norm(m[1]), +m[2]] : null; };
          const series = (x, any) => { const a = [].concat.apply([], gs.filter(y => y !== x && (any || inMain(y))).map(y => y.ks)).map(ser), b = x.ks.map(ser); if (oi < 0 || !b.every(Boolean) || a.filter(Boolean).length < Math.max(2, a.length * 0.9)) return false; const l = a.filter(Boolean), lo = Math.min.apply(null, l.map(z => z[1])), hi = Math.max.apply(null, l.map(z => z[1])), sp = Math.max(hi - lo, l.length) + b.length; return b.every(z => l.some(q => q[0] === z[0]) && z[1] >= lo - sp && z[1] <= hi + sp); };
          const word = x => { if (x.closed === undefined) return null; const own2 = new Set((x.head ? norm(x.head.t).split(' ') : []).concat([].concat.apply([], own.filter(i => cols[i].type === 'text').map(i => norm(show(rows[x.ks[0]].v[i] || '')).split(' '))))); return norm(rows[x.closed].v.find(totalLabel) || '').split(' ').filter(w => w && !own2.has(w)).join(' '); }, proven = x => x.closed !== undefined && word(x) && near(add(x.ks.map(val)), val(x.closed)) && gs.some(y => y !== x && y.closed !== undefined && near(add(y.ks.map(val)), val(y.closed)) && word(y) === word(x));
          gs.forEach(x => { if (!other(x.head) && (proven(x) || series(x) || series(x, true))) x.ks.forEach(k => { shown[k] = 1; }); });
          if (use.length) gs.forEach(x => x.ks.forEach(k => { part[k] = x; x.root = root(x.n); }));
          gs.forEach(x => { if (inMain(x) && use.length && !x.head) x.ks.forEach(k => { known0[k] = 1; }); });
          // a part with no name in common that is not small beside the main one, and nothing that says which is the sales: both are asked
          const rest = Array.from(size.entries()).filter(z => z[0] !== mainR && !weak(z[0]) && !of(z[0]).every(x => series(x))).reduce((a, z) => a + z[1], 0), unsure = rest * 8 > size.get(mainR) || (rest > 0 && size.get(mainR) < 12);
          /* A heading like those of the sales (a branch, a month) shows where rows stand, not what they are. So a group that only its heading or its branch ties to the sales is held against the rest of the file:
             how often does a name turn up there that was not met before, and how often is a cell blank that is blank all through this group? When the answer makes the group unlikely, it is asked about. */
          const who = col.map((i, c) => c).filter(c => ['customer', 'product', 'category'].includes(roles[col[c]])), whole = new Map(); who.forEach(c => { const t = new Map(); gs.forEach(x => x.ks.forEach(k => { if (!filled(rows[k].v[col[c]])) return; const v = cv(k, col[c]); let q = t.get(v); if (!q) t.set(v, q = { n: 0, by: new Map() }); q.n++; q.by.set(x.n, (q.by.get(x.n) || 0) + 1); })); whole.set(c, t); });
          // the groups that share such a name are looked at together, so two lists of the same payees do not vouch for each other
          const wup = gs.map((x, n) => n), wr = n => { while (wup[n] !== n) n = wup[n]; return n; }, wj = (a, b) => { a = wr(a); b = wr(b); if (a !== b) wup[Math.max(a, b)] = Math.min(a, b); };
          whole.forEach(t => t.forEach(q => { const l = Array.from(q.by.keys()); l.forEach(n => wj(l[0], n)); })); crossed.forEach(p => { if (who.includes(p[0])) wj(p[1], p[2]); });
          const side = own.filter(i => i !== amt && i !== di && (DIM[roles[i]] || i === oi || (cols[i].type === 'text' && has(cols[i].n, PAYHEAD)))), doubt = {}; gs.forEach(z => {
            const id = wr(z.n); if (doubt[id] !== undefined) return; doubt[id] = false; const xs = gs.filter(x => wr(x.n) === id), ks = [].concat.apply([], xs.map(x => x.ks)), N = live.length - ks.length, val1 = c => new Set([].concat.apply([], xs.map(x => Array.from(x.v[c])))); if (!who.some(c => val1(c).size) || !N) return;
            if (N < 3 || ks.length > N * 2) return; let p = 1;
            who.forEach(c => { const v = val1(c); let f = 0, n = 0; whole.get(c).forEach((q, key) => { if (v.has(key)) return; if (q.n === 1) f++; n += q.n; }); if (n && v.size) p = Math.min(p, Math.pow((f + 0.5) / (n + 1), Math.min(3, v.size))); });
            const inX = new Set(ks); side.forEach(i => { if (ks.some(k => filled(rows[k].v[i]))) return; const b = live.filter(k => !inX.has(k) && !filled(rows[k].v[i])).length; p *= Math.pow((b + 0.5) / (N + 1), Math.min(2, ks.length)); });
            doubt[id] = p < 0.3; });
          const fits = x => good(x.head) || (placed(x) && !other(x.head));
          gs.forEach(x => {
            if (x.head && meaning(x.head.t)) return; const o = other(x.head); let bad;
            if (!inMain(x)) bad = use.length > 0 && !fits(x); else if (unsure && !fits(x) && use.length && !o) bad = true; else bad = o && (!use.length || use.some(c => x.v[c].size && !Array.from(x.v[c]).some(v => gs.some(y => y !== x && y.v[c].has(v)))));
            if (!bad && keyed.some((q, c) => q && !own1(x, c) && x.v[c].size && gs.filter(y => y !== x && own1(y, c)).length >= 2 && !Array.from(x.v[c]).some(v => gs.some(y => own1(y, c) && y.v[c].has(v)))) && !good(x.head)) bad = true;
            if (!bad && !proven(x) && !series(x) && !series(x, true) && doubt[wr(x.n)]) bad = true;
            if (!bad || proven(x) || series(x)) return; const tag = { t: x.head ? x.head.t : null }; x.ks.forEach(k => { lone[k] = tag; });
          });
        }
      }
      // a date written once per block leaves many short blank runs, each under a dated row: that is the «same as above» question, not a second table
      let runs = 0; if (hasDates) segs.forEach(g => { g.ks.forEach((k, j) => { if (j && noDay(k) && dates[g.ks[j - 1]]) runs++; }); }); const once = runs >= 3;
      /* the list runs in date order and this run, under a gap, goes back in time */
      const backwards = g => { const up = above(g).filter(k => dates[k] && !lone[k]); if (up.length < 6 || g.ks.length < 2 || sect[g.ks[0]] || !g.ks.every(k => dates[k])) return false; let top = up[0]; for (const k of up) { if (dates[k] < dates[top]) return false; top = k; } return g.ks.every(k => dates[k] < dates[top]); };
      const above = g => [].concat.apply([], segs.slice(0, segs.indexOf(g)).filter(h => h.sh === g.sh).map(h => h.ks));
      segs.forEach(g => {
        const n = g.ks.length, m = g.ks.reduce((a, k) => a + miss(k), 0) / n;
        if (hasDates) {
          if (g.ks.every(noDay) && segs.length > 1) { if (n === 1 && typ.length >= 3 && !m) return; mark(g.ks, g); return; }
          if (!g.first && g.gap && typ.length >= 2 && m > typ.length * 0.5) { const own = g.ks.filter(k => noDay(k) || miss(k) > typ.length / 2); mark(own.length ? own : g.ks, g); return; }
          if (!g.first && g.gap && n > 1 && own.some(i => { if (i === amt || i === di || !g.ks.every(k => rows[k].at[i] >= 0) || CANCEL.test(cols[i].n) || RET.test(cols[i].n) || has(cols[i].n, NOTEHEAD)) return false; const up = above(g); if (up.length < 3) return false; const f = up.filter(k => filled(rows[k].v[i])); if (f.length < up.length * 0.9) return false; if (g.ks.every(k => !filled(rows[k].v[i]))) return true;
            if (cols[i].type === 'text' && f.filter(k => /\d/.test(DK.latinDigits(show(rows[k].v[i])))).length >= f.length * 0.95 && f.length >= 4) { const h = g.ks.filter(k => filled(rows[k].v[i])); return h.length > 1 && !h.some(k => /\d/.test(DK.latinDigits(show(rows[k].v[i])))); } // invoice numbers above, names here
            return false; }) || (!g.ks.some(k => lone[k]) && backwards(g))) { mark(g.ks, g); return; } // a column that is always filled above is always blank here
          if (once) return; let run = []; const close = j => { if (!run.length) return; const inside = run[0] !== g.ks[0] && j < n, mm = run.reduce((a, k) => a + miss(k), 0) / run.length; const ok = (!mm && typ.length >= (run.length > 1 ? 4 : 3)) || (run.length === 1 && inside && mm <= typ.length / 2); if (!ok) mark(run, g); run = []; };
          g.ks.forEach((k, j) => { if (noDay(k)) run.push(k); else close(j); }); close(n);
        } else if (di < 0 || !dates.some(Boolean)) {
          if (!g.first && g.gap && (typ.length <= 1 || m > typ.length * 0.4)) { mark(g.ks, g); return; }
          if (typ.length >= 2) { let e = n; while (e > 0 && miss(g.ks[e - 1]) > typ.length / 2) e--; if (e < n && e > 0) mark(g.ks.slice(e), g); }
        }
      });
      // rows below the file's own grand total, and rows under a title that comes late and names nothing in the table, were not part of the list when it was written
      const grand = v => !!v && !/\d/.test(DK.latinDigits(String(v))) && !/^(sub|ذيل)|جزئي|فرعي/.test(norm(v)) && norm(v).split(' ').every(w => TW.test(w) || JOIN.test(w));
      const taken = new Set([].concat.apply([], odd.map(o => o.ks))), addOdd = (ks, title) => { ks = ks.filter(k => !taken.has(k)); if (!ks.length) return; ks.forEach(k => taken.add(k)); odd.push({ ks: ks, title: title || null, apart: true }); };
      new Set(rows.map(r => r.sh)).forEach(sh => {
        const all = rows.map((r, k) => k).filter(k => rows[k].sh === sh), data = all.filter(k => kind[k] === 'data' && val(k) !== null); if (!data.length) return;
        const tot = all.filter(k => kind[k] === 'total'), T = tot[tot.length - 1];
        if (T !== undefined && grand(rows[T].v.find(totalLabel)) && data[0] < T) {
          const up = data.filter(k => k < T), after = data.filter(k => k > T), tv = val(T), back = k => own.some(i => cols[i].type === 'text' && typeof rows[k].v[i] === 'string' && wordKind(rows[k].v[i]) === 'return'), bad = k => own.some(i => cols[i].type === 'text' && typeof rows[k].v[i] === 'string' && wordKind(rows[k].v[i]) !== 'fine' && wordKind(rows[k].v[i]) !== 'unknown');
          if (after.length && tv !== null && (tot.length === 1 || !tot.slice(0, -1).some(k => grand(rows[k].v.find(totalLabel))) || near(add(up.map(val)), tv) || near(add(up.filter(k => !bad(k)).map(val)), tv) || near(add(up.map(k => (back(k) ? -Math.abs(val(k)) : bad(k) ? 0 : val(k)))), tv))) { const by = new Map(); const full = new Map(); after.forEach(k => { const z = sect[k] || ''; if (z && !full.has(z)) full.set(z, taken.has(k) || !all.some(q => q > T && q < k && kind[q] === 'section') ? null : z); }); after.forEach(k => { const z = full.get(sect[k] || '') || ''; if (!by.has(z)) by.set(z, []); by.get(z).push(k); }); by.forEach((ks, z) => addOdd(ks, z)); }
        }
        const vals = new Set(); own.forEach(i => { if (cols[i].type === 'text') data.forEach(k => { if (!taken.has(k) && filled(rows[k].v[i]) && sect[k] !== undefined) vals.add(coreOf(show(rows[k].v[i])).core); }); });
        // every section closes with its own subtotal: rows under the last one, with no title of their own, belong to none of them
        const heads = all.filter(k => kind[k] === 'section'), subs = tot.filter(k => !grand(rows[k].v.find(totalLabel))); if (heads.length >= 2 && subs.length && sect[data[0]]) { const last = subs[subs.length - 1], tail = data.filter(k => k > last && !heads.some(h => h > last && h < k)); if (tail.length && heads.filter(h => h > subs[0]).length >= subs.length - 1 && !data.some(k => subs.some((b, j) => j < subs.length - 1 && k > b && k < subs[j + 1] && !heads.some(h => h > b && h < k)))) { addOdd(tail, null); tail.forEach(k => { sect[k] = null; }); } }
        // sections named after a column («Olaya» over the rows of Olaya): a row that says another name has left its section
        own.forEach(i => { if (cols[i].type !== 'text') return; const l = data.filter(k => sect[k] && filled(rows[k].v[i])); if (l.length < 4) return; const same = l.filter(k => { const p = coreOf(show(rows[k].v[i])), q = coreOf(sect[k]); return p.core === q.core || (Names.arabic(p.core) !== Names.arabic(q.core) && memo(mPair, p.core + '|' + q.core, () => Names.score(p.plain, q.plain) !== null)); }), titles = new Set(same.map(k => sect[k])); if (titles.size < 2 || same.length < l.length * 0.55) return; const out1 = l.filter(k => titles.has(sect[k]) && same.indexOf(k) < 0); if (out1.length) { out1.forEach(k => { sect[k] = null; }); addOdd(out1, null); } });
        const names = Array.from(new Set(data.map(k => sect[k]).filter(Boolean))), otherYear = z => { const y = (DK.latinDigits(z).match(/(^|\D)((?:19|20)\d\d)(?!\d)/) || [])[2]; return !!y && hasDates && data.some(k => sect[k] === z && dates[k]) && !data.some(k => sect[k] === z && dates[k] && dates[k].getFullYear() === +y); }, known = z => !otherYear(z) && (vals.has(coreOf(z).core) || !!monthCell(z) || dateLike(z) || has(norm(z), SALEWORD) || !!meaning(z)), strange = names.filter(z => !known(z)); if (!strange.length) return;
        const lines = z => { const k = all.find(q => kind[q] === 'section' && tidy(rows[q].v.find(v => typeof v === 'string' && filled(v)) || '') === z), p = all.indexOf(k); return p > 0 ? rows[k].r - rows[all[p - 1]].r : 1; }, far = z => names.length > 1 && lines(z) >= 3 && names.every(y => y === z || lines(y) < 3); // set apart by more blank lines than the others
        const late = !sect[data[0]] || names.length - strange.length >= Math.max(1, strange.length) || known(sect[data[0]]); const headed = z => { const k = all.find(q => kind[q] === 'section' && tidy(rows[q].v.find(v => typeof v === 'string' && filled(v)) || '') === z); return k !== undefined && kind[k + 1] === 'header'; }; strange.forEach(z => { if (data.filter(k => sect[k] === z).every(k => shown[k])) return; if (late || far(z) || (headed(z) && !names.every(headed))) addOdd(data.filter(k => sect[k] === z && !(known0[k] && data.some(q => q < k && sect[q] === z && lone[q]))), z); });
      });
      // a small table whose amounts stand in another column: a name and one number, where the sales have a date and an amount
      { let run = []; const free = cols.map((c, i) => i).filter(i => !cols[i].virtual && i !== amt), one = k => { if (kind[k] !== 'note' && !(kind[k] === 'data' && val(k) === null)) return -1; if (dates[k] && typeof rows[k].v[di] !== 'number') return -1; const v = rows[k].v, l = free.filter(i => filled(v[i]) && isNumCell(v[i])); return l.length === 1 && v.some((x, i) => i !== l[0] && isText(x)) && v.filter(filled).length <= 3 ? l[0] : -1; };
        const wordy = (i, k0) => { const l = rows.map((r, k) => k).filter(k => k !== k0 && kind[k] === 'data' && val(k) !== null && filled(rows[k].v[i])), n = l.filter(k => isNumCell(rows[k].v[i])).length; return l.length - n >= 2 && n < l.length * 0.6; };
        const close = () => { if (!run.length) return; const i = one(run[0]), tl = sectN2[run[0]] || sect[run[0]], R = DK.readColumn(run.map(k => (typeof rows[k].v[i] === 'string' ? rows[k].v[i] : null)), { fileStyle: styles[rows[run[0]].sh.file] }), before = run[0] > 0 && (rows[run[0]].r > rows[run[0] - 1].r + 1 || kind[run[0] - 1] === 'section'), named = hasDates && isText(rows[run[0]].v[di]) && !filled(rows[run[0]].v[amt]); /* one row alone: a name where the days stand, and its figure beside it; or a name and one number, the number in a column that holds words */ const stray = !filled(rows[run[0]].v[amt]) && rows[run[0]].v.filter(filled).length === 2 && wordy(i, run[0]); if (run.length > 1 || before || named || stray) { run.forEach((k, j) => { const x = rows[k].v[i]; alt[k] = { i: i, v: typeof x === 'number' ? x : R.values[j] }; if (alt[k].v === null || alt[k].v === undefined) delete alt[k]; }); const ks = run.filter(k => alt[k]); if (ks.length) odd.push({ ks: ks, title: tl && kind[ks[0] - 1] === 'section' ? tl : tl && meaning(tl) ? tl : null }); } run = []; };
        rows.forEach((r, k) => { const i = one(k); if (run.length && (i < 0 || i !== one(run[0]) || r.sh !== rows[run[0]].sh)) close(); if (i >= 0) run.push(k); }); close(); odd.sort((a, b) => a.ks[0] - b.ks[0]); }
      { let run = []; const flush = () => { if (run.length) addOdd(run, lone[run[0]].t); run = []; }; rows.forEach((r, k) => { if (!lone[k]) return; if (run.length && lone[run[0]] !== lone[k]) flush(); run.push(k); }); flush(); }
      // the file's own grand total counts these rows: that is the proof
      new Set(rows.map(r => r.sh)).forEach(sh => { const all = rows.map((r, k) => k).filter(k => rows[k].sh === sh); all.filter(k => kind[k] === 'total' && grand(rows[k].v.find(totalLabel)) && val(k)).forEach(T => {
        const up = all.filter(k => k < T && kind[k] === 'data' && val(k) !== null), w = k => (own.some(i => cols[i].type === 'text' && typeof rows[k].v[i] === 'string' && ['cancel', 'return'].indexOf(wordKind(rows[k].v[i])) >= 0)), ok = near(add(up.map(val)), val(T)) ? () => true : near(add(up.filter(k => !w(k)).map(val)), val(T)) ? k => !w(k) : null; if (!ok) return;
        odd.forEach(o => { o.ks = o.ks.filter(k => k > T || rows[k].sh !== sh || !ok(k) || alt[k]); }); }); }); for (let i = odd.length - 1; i >= 0; i--) if (!odd[i].ks.length) odd.splice(i, 1);
      // so does a subtotal of the same kind as the others, right under the run it adds up
      { const w1 = k => norm(rows[k].v.find(totalLabel) || '').split(' ')[0]; for (let i = odd.length - 1; i >= 0; i--) { const o = odd[i], z = o.ks[o.ks.length - 1], T = z + 1; if (T >= rows.length || kind[T] !== 'total' || rows[T].sh !== rows[z].sh || alt[z] || !o.ks.every(k => dates[k])) continue; if (near(add(o.ks.map(val)), val(T)) && w1(T) && rows.filter((r, k) => k < T && kind[k] === 'total' && r.sh === rows[T].sh && w1(k) === w1(T)).length >= 2) odd.splice(i, 1); } }
      // one question never covers two groups with no name in common
      for (let i = odd.length - 1; i >= 0; i--) { const o = odd[i], by = []; o.ks.forEach(k => { const x = part[k], l = by[by.length - 1]; const q = l && l.ks[l.ks.length - 1], cut = l && hasDates && noDay(k) !== noDay(q) && rows[k].r > rows[q].r + 1; if (l && !cut && (!x || !l.x || l.x === x || l.x.root === x.root)) { l.ks.push(k); l.x = l.x || x; } else by.push({ x: x, ks: [k] }); }); if (by.length > 1) odd.splice.apply(odd, [i, 1].concat(by.map((l, j) => ({ ks: l.ks, title: !j || (l.x && l.x.head) ? o.title : null, apart: true })))); }
      const oddSet = new Set([].concat.apply([], odd.map(o => o.ks))), main = dk.filter(k => !oddSet.has(k)).map(k => ({ r: rows[k], v: val(k) })), blocks = []; odd.forEach(o => { const p = blocks[blocks.length - 1], between = p ? main.length && dk.some(k => k > p.ks[p.ks.length - 1] && k < o.ks[0] && !oddSet.has(k)) : true; const xp = p && part[p.ks[0]], xo = part[o.ks[0]]; if (p && !between && (!xp || !xo || xp.root === xo.root) && noDay(p.ks[0]) === noDay(o.ks[0]) && !o.apart && !p.apart && rows[p.ks[0]].sh === rows[o.ks[0]].sh && (!o.title || o.title === p.title)) p.ks = p.ks.concat(o.ks); else blocks.push({ ks: o.ks.slice(), title: o.title, apart: o.apart }); });
      blocks.forEach(o => { if (!o.title) return; const end = o.ks[o.ks.length - 1]; for (let k = end + 1; k < rows.length && (sect[k] === o.title || !sect[k]) && rows[k].sh === rows[end].sh; k++) if (!oddSet.has(k)) sect[k] = null; });
      /* Rows that are not like the list they stand in: no reference where the others have one, or a reference of another make; a day out of order in a list that runs in order; words of moving stock or money in a name column; two cells blank that the others fill. */
      const hasOther = t => norm(t).split(' ').some(w => OTHERW.has(w)), unlike = (ks0, partOf) => {
        const payCol = memoCol(i => { const l = ks0.filter(k => filled(rows[k].v[i])); return has(cols[i].n, PAYHEAD) || (l.length > 0 && l.filter(k => norm(show(rows[k].v[i])).split(' ').every(q => PAYW.has(q))).length >= l.length * 0.8); });
        const dates1 = i => ks0.some(k => rows[k].v[i] instanceof Date) || cols[i].type === 'date', PHONE = W('phone|mobile|tel|telephone|whatsapp|contact|vat|tax|cr|iban|barcode|sku|هاتف|جوال|موبايل|واتساب|ضريبي|باركود|فون|موبائل');
        const why = {}, put = (k, w, word) => { if (!why[k]) why[k] = { w: w, word: word }; }, share = (l, f) => l.filter(f).length / Math.max(1, l.length);
        // an exact copy of another row of the list is the same kind of row; the finding about repeated rows speaks of it
        const face = k => own.map(i => show(rows[k].v[i])).join('|'), twin = k => { if (!faces) { faces = new Map(); ks0.forEach(z => { const f = face(z); faces.set(f, (faces.get(f) || 0) + 1); }); } return faces.get(face(k)) > 1; }; let faces = null;
        const lists = new Map(); ks0.forEach(k => { const t = partOf[k]; if (!lists.has(t)) lists.set(t, []); lists.get(t).push(k); });
        ks0.forEach(k => G.tables[rows[k].t] && G.tables[rows[k].t].spreadCols ? null : own.forEach(i => { const v = rows[k].v[i]; if (typeof v !== 'string' || !DIM[roles[i]] || roles[i] === 'status' || roles[i] === 'product' || roles[i] === 'category' || has(cols[i].n, NOTEHEAD) || payCol(i)) return; if (norm(v).split(' ').some(w => MOVEW.has(w))) put(k, 'move', tidy(v)); }));
        // the column of references: the invoice number, or any column that gives nearly every row a number of its own
        const digit = v => filled(v) && /\d/.test(DK.latinDigits(show(v))), refs = own.filter(i => { if (i === oi) return true; if (i === amt || i === di || ks0.length < 4 || MEASURE[roles[i]] || ['date', 'status', 'branch', 'person'].includes(roles[i]) || (['product', 'customer'].includes(roles[i]) && !has(cols[i].n, ID_WORD) && !has(cols[i].n, PHONE)) || dates1(i)) return false; const f = ks0.filter(k => filled(rows[k].v[i])); if (f.length < 3 || f.length < ks0.length * (has(cols[i].n, PHONE) || roles[i] === 'product' || roles[i] === 'customer' ? 0.9 : 0.75) || share(f, k => digit(rows[k].v[i]) && (typeof rows[k].v[i] !== 'number' || (Number.isInteger(rows[k].v[i]) && rows[k].v[i] > 0))) < 0.75) return false; const v = f.filter(k => digit(rows[k].v[i])).map(k => show(rows[k].v[i])); return new Set(v).size >= v.length * 0.95; });
        refs.forEach(i => { if (ks0.length < 4) return; const f = ks0.filter(k => digit(rows[k].v[i])); if (f.length < 3 || f.length < ks0.length * 0.75) return; ks0.forEach(k => { if (!digit(rows[k].v[i]) && rows[k].at[i] >= 0) put(k, 'noref'); }); const make = k => norm(DK.latinDigits(show(rows[k].v[i])).replace(/\d+/g, ' ')), t = new Map(); f.forEach(k => t.set(make(k), (t.get(make(k)) || 0) + 1)); const top = Array.from(t.entries()).sort((a, b) => b[1] - a[1])[0]; if (top[1] >= f.length * 0.75 && top[1] >= 3) f.forEach(k => { if (make(k) !== top[0]) put(k, 'ref', tidy(show(rows[k].v[i]))); }); });
        lists.forEach(l => {
          [l].forEach(q => { const d = q.filter(k => dates[k] && !noDay(k)); if (d.length < 7 || d.every(k => dates[k].getDate() === 1)) return; const up = keepsOrder(d.map(k => +dates[k])), dn = keepsOrder(d.map(k => -dates[k])), best = up.length >= dn.length ? up : dn, off = d.length - best.length; if (!off || off > (d.length < 9 ? 1 : d.length * 0.23)) return; const sg = best === up ? 1 : -1, t = d.map(k => sg * +dates[k]); d.forEach((k, j) => { if (best.sure[j] || twin(k)) return; put(k, 'back'); const foes = d.filter((z, h) => (h < j ? t[h] > t[j] : h > j && t[h] < t[j])); if (foes.length <= 2) foes.forEach(z => { if (!twin(z)) put(z, 'back'); }); }); // against one or two neighbours it is not clear which of them is out of place
          });
          if (l.length >= 8) { const full = own.filter(i => i !== amt && i !== oi && !has(cols[i].n, NOTEHEAD) && share(l, k => filled(rows[k].v[i])) >= 0.9); if (full.length >= 3) l.forEach(k => { if (full.filter(i => !filled(rows[k].v[i])).length >= 2) put(k, 'thin'); }); } });
        const out1 = []; ks0.forEach(k => { const w = why[k]; if (!w) return; const l = out1[out1.length - 1], name = k2 => rows[k2].v.filter((v, i) => typeof v === 'string' && DIM[roles[i]]).map(norm).join('|'); if (l && w.w !== 'back' && l.why === w.w && l.ks[l.ks.length - 1] === k - 1 && partOf[k] === partOf[k - 1] && name(k) === name(k - 1)) l.ks.push(k); else out1.push({ why: w.w, word: w.word, ks: [k] }); }); if (out1.length <= 12) return out1; const parts1 = Array.from(lists.keys()); const by = new Map(); out1.forEach(u => { const id = u.why + '|' + (u.word || '') + '|' + parts1.indexOf(partOf[u.ks[0]]); if (by.has(id)) by.get(id).ks = by.get(id).ks.concat(u.ks); else by.set(id, u); }); return Array.from(by.values()); };
      // a heading, a subtotal or another sheet between two rows makes them two groups, also when both headings read the same; so does a blank line below a heading, as nothing says that the heading still holds there
      for (let i = blocks.length - 1; i >= 0; i--) { const o = blocks[i], l = [[]], bare = []; o.ks.forEach((k, j) => { const q = o.ks[j - 1]; if (j) { let cut = rows[q].sh !== rows[k].sh; for (let z = q + 1; z < k && !cut; z++) cut = (kind[z] === 'section' && !soft[z]) || kind[z] === 'total' || kind[z] === 'header'; if (!cut && rows[k].r > rows[q].r + 1 && !(k > q + 1 && soft[k - 1]) && rows.some((r, z) => z < k && r.sh === rows[k].sh && kind[z] === 'section' && !soft[z])) { cut = true; bare[l.length] = 1; } if (cut) l.push([]); } l[l.length - 1].push(k); }); if (l.length > 1) blocks.splice.apply(blocks, [i, 1].concat(l.map((ks, j) => Object.assign({}, o, { ks: ks }, bare[j] ? { title: '' } : null)))); }
      // column names printed again below the rows of a heading start another table: the heading is not its own, so it is shown with no title
      const under = k => { for (let z = k - 1; z >= 0 && rows[z].sh === rows[k].sh; z--) { if (kind[z] === 'section' && !soft[z]) return true; if (kind[z] === 'header' && !(z && kind[z - 1] === 'section' && !soft[z - 1] && rows[z - 1].sh === rows[k].sh)) return false; } return true; }; blocks.forEach(o => { if (o.title && !under(o.ks[0])) o.title = ''; });
      // what the buyer said of an earlier file about the same names for the same reason («rent, with no invoice number»), or about a part with the same heading, holds again: it is said on the result, and one tap asks again.
      // The names are every word of the row, without its numbers and dates: a row that differs in any word is new, and is asked about. Month names are left out of a heading.
      const US = D('usual'), noNum = v => norm(DK.latinDigits(String(v)).replace(/\d+/g, ' ')).split(' ').filter(w => w && !monthNames[w]).join(' '), wordsOf = k => { const l = rows[k].v.map((v, i) => (typeof v === 'string' && filled(v) && i !== di && !cols[i].virtual ? noNum(v) : '')); return l.some((w, i) => w && ['product', 'customer', 'category', null].includes(roles[i])) ? l.filter(Boolean).join('|') : ''; };
      const keysOf = (ks, title, why) => { if (!why && noNum(title || '')) return ['part|' + noNum(title)]; if (!why) return []; const l = Array.from(new Set(ks.map(k => wordsOf(k)))); return l.every(Boolean) && l.length <= 40 ? l.map(w => why + '|' + w) : []; };
      const again = (uk, ks, title) => { if (!uk.length || US[uk[0]] === undefined || !uk.every(z => US[z] === US[uk[0]])) return undefined; before.push({ v: title && uk[0].slice(0, 5) === 'part|' ? title : Array.from(new Set(ks.map(k => { const i = rows[k].v.findIndex((v, j) => typeof v === 'string' && filled(v) && j !== di && noNum(v) && ['product', 'customer', 'category', null].includes(roles[j])); return i < 0 ? '' : tidy(rows[k].v[i]); }))).filter(Boolean).join('، '), keys: uk, a: US[uk[0]], rows: ks.length, sum: add(ks.map(val)) }); return US[uk[0]]; };
      if (main.length || blocks.length > 1) blocks.forEach(o => {
        const r0 = rows[o.ks[0]], r1 = rows[o.ks[o.ks.length - 1]], id = 'block:' + (r0.sh.file || '') + '|' + (r0.sh.name || '') + '|' + (r0.sh.side || '') + r0.r, w = o.title ? meaning(o.title) : null, bwhy = hasDates && o.ks.every(k => !dates[k]) ? 'nodate' : 'names', uk = keysOf(o.ks, o.title, o.title ? '' : bwhy); let a = D('block')[id];
        const items = o.ks.map(k => ({ labels: rows[k].v.filter((v, i) => i !== (alt[k] ? alt[k].i : amt) && filled(v) && !cols[i].virtual), v: val(k) }));
        const asSale = hasDates && o.ks.some(k => dates[k] && !noDay(k) && dates[k].getDate() > 1); // a row with a day of its own is no summary line
        if (!asSale && (summed(items, main, cols) || (shs.length > 1 && summed(items, main.filter(x => x.r.sh === r0.sh), cols)))) { o.ks.forEach(k => { kind[k] = 'summary'; }); return; }
        if (a === undefined) a = again(uk, o.ks, o.title); if (a === undefined) o.ks.forEach(k => { held[k] = 1; });
        if (a === undefined) asks.push({ id: id, kind: 'block', keys: uk, k0: o.ks[0], newNames: o.ks.every(k => lone[k]), title: o.title, word: w, rows: o.ks.length, from: r0.r, to: r1.r, noDate: hasDates && o.ks.every(k => !dates[k]), sum: add(o.ks.map(val)), items: o.ks.slice(0, 6).map(k => ({ what: labelOf(k), v: val(k) })), at: o.ks.map(at1), options: [{ v: 'out' }, { v: 'in' }] });
        else o.ks.forEach(k => { kind[k] = a === 'out' ? 'block' : 'data'; if (a === 'out') said[k] = o.title || null; else if (w) told[k] = 1; if (a !== 'out') loose1.indexOf(k) >= 0 && loose1.splice(loose1.indexOf(k), 1); });
      });
      { /* One screen before any figure. A file with more than one part (headings, sheets, a list apart) shows every part with its rows, its total and a sample row: only what the buyer ticks is counted, whatever the heading says.
           Rows that are not like the list they stand in go to the same screen. A single plain list with no such rows asks nothing. */
        const mine = {}; blocks.forEach(o => o.ks.forEach(k => { mine[k] = 1; })); const B = D('block'), live = k => dk0.has(k) && !mine[k] && kind[k] === 'data' && val(k) !== null, dk0 = new Set(dk);
        const idOf = (k, tag) => 'block:' + (rows[k].sh.file || '') + '|' + (rows[k].sh.name || '') + '|' + (rows[k].sh.side || '') + rows[k].r + (tag || ''), entry = (id, ks, title, x) => Object.assign({ n: id, v: title || '', w: 'block', from: rows[ks[0]].r, to: rows[ks[ks.length - 1]].r, k0: ks[0], items: ks.slice(0, 6).map(k => ({ what: labelOf(k), v: val(k) })), rows: ks.length, sum: add(ks.map(val)), at: ks.map(at1) }, x);
        const parts = []; let p = null, head = null; const per = new Map(); rows.forEach((r, k) => { if (!live(k) && !mine[k]) return; if (!per.has(r.sh.file)) per.set(r.sh.file, new Set()); per.get(r.sh.file).add(r.sh); }); // sheets of one file are parts of it; files opened together, and tables already ticked, are the buyer's own choice
        const many = f => dec.sheet === undefined && per.has(f) && per.get(f).size > 1;
        rows.forEach((r, k) => { if (!k || r.sh !== rows[k - 1].sh) { p = null; head = many(r.sh.file) ? { t: plainSheet(r.sh.name) ? '' : tidy(r.sh.name), sheet: tidy(r.sh.name), id: k + 1 } : null; } if (kind[k] === 'section' && !soft[k]) { p = null; head = { t: tidy(r.v.find(v => typeof v === 'string' && filled(v)) || ''), id: k + 1 }; return; } if (kind[k] === 'header' && head && k > head.id) { p = null; head = { t: '', id: head.id }; return; } if (!live(k)) return; const q = p && p.ks[p.ks.length - 1]; if (p && rows[k].r > rows[q].r + 1 && !(k > q + 1 && soft[k - 1])) { p = null; if (head) head = { t: '', id: head.id }; } /* a blank line parts two groups: nothing says that the heading still holds below it */ if (!p) { p = { ks: [], head: head }; parts.push(p); } p.ks.push(k); });
        const all1 = asks.filter(a => a.kind === 'block'), several = parts.length + blocks.length > 1 && (blocks.some(o => o.title) || parts.some((x, j) => x.head && (parts.length < 2 || parts.some(y => y !== x && rows[y.ks[0]].sh.file === rows[x.ks[0]].sh.file)))), list = all1.map(a => ({ n: a.id, v: a.title || '', w: 'block', from: a.from, to: a.to, k0: a.k0, items: a.items, rows: a.rows, sum: a.sum, at: a.at, keys: a.keys, why: a.noDate ? 'nodate' : a.newNames ? 'names' : 'shape' })), picked = [];
        const settle = (id, ks, title, x) => { let a = B[id]; const uk = keysOf(ks, title, x.row ? x.why : ''); if (a === undefined) a = again(uk, ks, title); x = Object.assign({ keys: uk }, x); if (a === undefined) { ks.forEach(k => { held[k] = 1; }); list.push(entry(id, ks, title, x)); } else if (a === 'out') ks.forEach(k => { kind[k] = 'block'; said[k] = (x.row ? '\u0001' : '') + (title || '') || null; }); else { ks.forEach(k => { toldPart[k] = 1; if (a === 'minus') minus1[k] = 1; }); picked.push({ v: title || '', from: rows[ks[0]].r, to: rows[ks[ks.length - 1]].r, rows: ks.length }); } };
        const partOf = {}; parts.forEach(x => x.ks.forEach(k => { partOf[k] = x; })); const headOf = x => (several && x && x.head ? x.head.t || x.head.sheet || '' : '');
        const unsure = unlike(dk.filter(live), partOf); if (several) parts.forEach(x => { const l = unsure.filter(u => partOf[u.ks[0]] === x); if (l.length && x.ks.every(k => l.some(u => u.ks.includes(k)))) { x.why = l[0].why; x.word = l[0].word; l.forEach(u => unsure.splice(unsure.indexOf(u), 1)); } }); // a part whose rows are all unlike the rest is one line on the screen
        unsure.forEach(u => { const id = idOf(u.ks[0], ':' + u.why); u.ks.forEach(k => { mine[k] = 1; }); settle(id, u.ks, headOf(partOf[u.ks[0]]), { why: u.why, word: u.word, row: true }); });
        if (several) parts.forEach(x => { const ks = x.ks.filter(k => !mine[k]); if (!ks.length) return; const t = headOf(x), w = t ? meaning(t) : null; settle(idOf(x.ks[0], ':part'), ks, t, { why: x.why || 'part', word: x.word, w: w === 'returns' ? 'return' : 'block' }); });
        if (picked.length) notes.push({ kind: 'picked', list: picked });
        if (list.length > 1 || (list.length === 1 && list[0].why !== 'names' && list[0].why !== 'shape' && list[0].why !== 'nodate')) { all1.forEach(a => asks.splice(asks.indexOf(a), 1)); const open = k => kind[k] === 'data' && !held[k], rest = dk.filter(open); list.sort((a, b) => a.k0 - b.k0); asks.push({ id: 'blocks', kind: 'blocks', several: several, known: { rows: rest.length, sum: add(rest.map(val)) }, words: list, options: [{ v: 'out' }, { v: 'in' }] }); }
      }
    }
    // blank cells that mean «same as above» (a name or date written once per block)
    [di, roles.indexOf('branch'), roles.indexOf('customer'), roles.indexOf('category'), roles.indexOf('product'), oi].filter((i, p, a) => i >= 0 && a.indexOf(i) === p).forEach(i => {
      const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data' && rows[k].at[i] >= 0), blank = ks.filter(k => !filled(rows[k].v[i])); if (blank.length < 2 || blank.length / ks.length < 0.3 || !filled(rows[ks[0]].v[i])) return;
      const K = cols[i].key, a = D('fill')[K]; if (a === undefined && blank.every(k => held[k])) return; if (a === undefined) { asks.push({ id: 'fill:' + K, kind: 'fill', column: cols[i].name, n: blank.length, row: rows[blank[0]].r, above: show(rows[ks[ks.indexOf(blank[0]) - 1]].v[i]), options: [{ v: true }, { v: false }] }); return; }
      if (a) { let last = null, ld = null; ks.forEach(k => { if (filled(rows[k].v[i])) { last = rows[k].v[i]; ld = dates[k]; } else { rows[k].v[i] = last; if (i === di) dates[k] = ld; } }); notes.push({ kind: 'filled', column: cols[i].name, n: blank.length }); }
    });

    /* ----- currency and cancelled / returned rows ----- */
    const curI = roles.indexOf('currency'), curs = {}, rowCur = rows.map((r, k) => { let c = null; if (kind[k] !== 'data') return null; if (curI >= 0 && filled(r.v[curI])) c = Read.currencyOf(r.v[curI]) || tidy(String(r.v[curI])).toUpperCase(); if (!c && amt >= 0) { const v = r.v[amt]; c = typeof v === 'string' ? Read.currencyOf(v) : r.sh.cur[(r.r - 1) + ':' + r.at[amt]] || null; } if (!c && r.sh.name && norm(r.sh.name).split(' ').length <= 2) c = Read.currencyOf(r.sh.name) || null; if (c) { const x = curs[c] = curs[c] || { n: 0, sum: 0 }; x.n++; x.sum += val(k) || 0; } return c; });
    const curKeys = Object.keys(curs).sort((a, b) => curs[b].n - curs[a].n), headCur = amt >= 0 ? Read.currencyOf(cols[amt].name) : null; let keepCur = null;
    if (curKeys.length > 1) { if (dec.currency && curs[dec.currency]) keepCur = dec.currency; else asks.push({ id: 'currency', kind: 'currency', options: curKeys.slice(0, 5).map(c => ({ v: c, rows: curs[c].n, sum: r2(curs[c].sum) })) }); }
    out.currency = keepCur || curKeys[0] || headCur || dec.showCurrency || 'SAR'; out.currencyFound = !!(curKeys[0] || headCur);
    /* a rate is only ever the buyer's own: rows in another currency are converted when a rate was typed for that currency, and left out otherwise */
    const rates = keepCur && dec.rates ? dec.rates : {}, rateOf = c => (c && c !== keepCur && rates[c] > 0 && isFinite(rates[c]) ? +rates[c] : null), used = {}; let noCur = 0;
    const outBy = {}, signBy = {}; Object.keys(minus1).forEach(k => { signBy[k] = -1; });
    /* A file, sheet or heading that calls itself a quotation, a target, a budget, a draft or a summary: its rows wait for the buyer too. */
    { const src = [], push = (scope, text, test) => { const w = meaning(text), nt = norm(text); if (!w) return; const x = src.find(y => y.w === w && y.n === nt); if (x) x.tests.push(test); else src.push({ scope: scope, text: tidy(String(text)), n: nt, w: w, tests: [test] }); };
      files.forEach(f => push('file', String(f || '').replace(/\.[a-z0-9]{2,5}$/i, ''), k => rows[k].sh.file === f)); G.tables.forEach((t, ti) => { push('sheet', t.sheet.name, k => rows[k].t === ti); if (G.tables.length > 1 && !meaning(t.sheet.name) && has(norm(t.sheet.name), W('working copy|copy|old|backup|archive|archived|test|temp|sample|do not use|نسخه|قديم|القديم|القديمه|قديمه|احتياطي|ارشيف|الارشيف|تجربه|مؤقت|موقت|عينه|پرانا|نقل|بیک اپ'))) src.push({ scope: 'sheet', text: tidy(t.sheet.name), n: norm(t.sheet.name), w: 'draft', tests: [k => rows[k].t === ti] }); if (t.sheet.title) push('title', t.sheet.title, k => rows[k].t === ti); t.titles.forEach(x => { const txt = z => tidy(z.c.filter(filled).map(show).join(' ')), own = t.sheet.rows.find(z => z.r < t.headRow && (txt(z) === tidy(x) || z.c.some(v => typeof v === 'string' && tidy(v) === tidy(x)))); if (own && t.sheet.rows.some(z => z.r >= own.r && z.r < t.headRow && z.c.some(isNumCell) && z.c.some(isText))) return; push('title', x, k => rows[k].t === ti); }); });
      new Set(sect.filter(Boolean)).forEach(z => push('section', z, k => sect[k] === z)); if (amt >= 0) push('column', cols[amt].name, () => true); cols.forEach((c, i) => { if (c.virtual || i === amt) return; const h = c.n.split(' ').length <= 4 && COLWORD.find(x => x[0] === 'purchase' ? c.type === 'text' && x[1].test(c.n) && new RegExp('^(' + x[1].source.slice(6, -6) + ')$').test(c.n) : has(c.n, x[1])); if (h && (h[0] !== 'purchase' || (!roles.includes('customer') && !(amt >= 0 && has(cols[amt].n, SALEWORD))))) src.push({ scope: 'column', text: c.name, n: c.n, w: h[0], tests: [k => filled(rows[k].v[i])] }); }); const done = new Set();
      src.forEach(x => { const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data' && val(k) !== null && !held[k] && !told[k] && !(toldPart[k] && (x.scope === 'section' || x.scope === 'sheet')) && x.tests.some(t => t(k))); if (!ks.length) return; const same = x.w + ks.length + ':' + ks[0]; if (done.has(same)) return; done.add(same); const id = 'meaning:' + x.w + ':' + norm(x.text), a = D('meaning')[id]; if (a === 'out') ks.forEach(k => { kind[k] = 'meaning'; said[k] = x.text; }); else if (a === 'minus') ks.forEach(k => { signBy[k] = -1; }); else if (a === undefined) { ks.forEach(k => { held[k] = 1; }); asks.push({ id: id, kind: 'meaning', scope: x.scope, text: x.text, word: x.w, rows: ks.length, all: ks.length === rows.filter((r, k) => kind[k] === 'data').length, sum: add(ks.map(val)), at: ks.map(at1), options: (x.w === 'returns' ? ['minus', 'out', 'in'] : ['in', 'out']).map(v => ({ v: v })) }); } });
    }
    /* Words about the state of a row. In a status, type or notes column every word must be known to mean a sale; one that is not is shown with its rows and amount.
       In other columns only a word that says «cancelled», «returned», «quotation» … is shown. */
    const nameCol = i => !cols[i].virtual && i !== amt && i !== di && cols[i].type === 'text' && !['status', 'currency', 'order', 'branch', 'person'].includes(roles[i]) && !has(cols[i].n, PAYHEAD) && !has(cols[i].n, PAYHEADN);
    const wd = D('words'); cols.forEach((c, i) => {
      if (c.virtual || i === amt) return;
      const tell = (l, all) => {
        l.forEach(x => { x.sum = add(x.ks.map(k => val(k) || 0)); }); l = l.filter(x => !(x.w === 'return' && x.sum <= 0)); if (!l.length) return; // already negative: it subtracts itself
        const plain = l.every(x => x.w === 'cancel' || x.w === 'return') && l.length <= 3, saved = wd[c.key] || {}, use = (x, a) => { x.ks.forEach(k => { if (a === 'out') { outBy[k] = { why: x.w, value: x.v, col: c.name }; } else if (a === 'minus') signBy[k] = -1; else if (a === 'in') why[k] = 1; }); notes.push({ kind: 'status', value: x.v, a: a, n: x.ks.length, sum: x.sum }); };
        if (plain) { l.forEach(x => { const id = 'status:' + c.key + ':' + x.n, a = D('status')[id] || saved[x.n], isC = x.w === 'cancel'; if (a) use(x, a); else asks.push({ id: id, kind: isC ? 'cancelled' : 'returned', column: c.name, value: x.v, rows: x.ks.length, sum: x.sum, at: x.ks.map(at1), options: (isC ? ['out', 'in'] : ['minus', 'out', 'in']).map(v => ({ v: v })) }); }); return; }
        const open = l.filter(x => { const a = saved[x.n] || D('status')['status:' + c.key + ':' + x.n]; if (a) use(x, a); return !a; }); if (!open.length) return;
        const rank = { cancel: 0, return: 1, quote: 2, draft: 2, unknown: 3 }; open.sort((a, b) => (rank[a.w] === undefined ? 2 : rank[a.w]) - (rank[b.w] === undefined ? 2 : rank[b.w]) || Math.abs(b.sum) - Math.abs(a.sum));
        const fine = all.filter(x => l.indexOf(x) < 0); asks.push({ id: 'words:' + c.key, kind: 'words', column: c.name, note: has(c.n, NOTEHEAD), words: open.map(x => ({ v: x.v, n: x.n, w: x.w, rows: x.ks.length, sum: x.sum, at: x.ks.map(at1) })), known: { rows: fine.reduce((a, x) => a + x.ks.length, 0), sum: add([].concat.apply([], fine.map(x => x.ks.map(k => val(k) || 0)))), words: fine.slice(0, 4).map(x => x.v) }, options: [{ v: 'out' }, { v: 'in' }] });
      };
      { // a column whose heading is the word itself: «Cancelled?» with yes, x or a date
        const hk = String(c.n || '').split(' ').length <= 3 && !MEASURE[roles[i]] ? (CANCEL.test(c.n) ? 'cancel' : RET.test(c.n) ? 'return' : null) : null;
        if (hk) {
          const cells = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k]), f = cells.filter(k => filled(rows[k].v[i])), num = f.every(k => isNumCell(rows[k].v[i])), yn = v => { const t = norm(show(v)) || tidy(show(v)).replace(/\uFE0F/g, ''); return FLAG_NO.has(t) ? 'no' : FLAG_YES.has(t) ? 'yes' : 'other'; }, kinds = new Set(f.map(k => yn(rows[k].v[i])));
          if (f.length && (!kinds.has('other') || (!num && f.length < cells.length * 0.5))) {
            const ks = f.filter(k => yn(rows[k].v[i]) !== 'no'); if (!ks.length) return; const v = c.name.replace(/[?؟]\s*$/, '') + ': ' + tidy(show(rows[ks[0]].v[i])), id = 'status:' + c.key + ':flag', a = D('status')[id], sum = add(ks.map(k => val(k) || 0));
            if (a) { ks.forEach(k => { if (a === 'out') outBy[k] = { why: hk, value: v, col: c.name }; else if (a === 'minus') signBy[k] = -1; else why[k] = 1; }); notes.push({ kind: 'status', value: v, a: a, n: ks.length, sum: sum }); }
            else asks.push({ id: id, kind: hk === 'cancel' ? 'cancelled' : 'returned', column: c.name, value: v, rows: ks.length, sum: sum, at: ks.map(at1), options: (hk === 'cancel' ? ['out', 'in'] : ['minus', 'out', 'in']).map(v => ({ v: v })) });
            return;
          }
        }
      }
      if (c.type === 'date' || (c.type === 'number' && roles[i] !== 'order' && !(!MEASURE[roles[i]] && has(c.n, STATEHEAD) && c.uniqN <= 6))) { // «To date» where a day should be
        if (c.type === 'date' && i === di) { // «Week 1» where a day should be, with the amount of the rows above or below it
          const lab = rows.map((r, k) => k).filter(k => { const v = rows[k].v[i]; return kind[k] === 'data' && !held[k] && val(k) !== null && !dates[k] && typeof v === 'string' && /\p{L}/u.test(v) && !norm(v).split(" ").some(w => monthNames[w]); });
          const isSum = (k, up) => { let t = 0, n = 0; for (let q = k + (up ? -1 : 1); q >= 0 && q < rows.length && rows[q].t === rows[k].t; q += up ? -1 : 1) { if (lab.indexOf(q) >= 0) { if (n && near(t, val(k))) return true; } else if (kind[q] === 'data') { t = add([t, val(q) || 0]); n++; } } return n > 0 && near(t, val(k)); };
          [true, false].some(up => { const hit = lab.filter(k => isSum(k, up)); if (lab.length >= 2 && hit.length === lab.length) { hit.forEach(k => { kind[k] = 'total'; }); return true; } return false; });
        }
        const named1 = opts.review !== false && nameCol(i); /* a deposit, a free meal: it stands first on the list of names, and is not asked twice */ const g = new Map(); rows.forEach((r, k) => { const v = r.v[i]; if (kind[k] !== 'data' || held[k] || typeof v !== 'string' || val(k) === null) return; const w = (z => (named1 && z !== 'return' && z !== 'cancel' ? null : z))(whole(v)) || (c.type === 'date' && i === di && !dates[k] && /\p{L}/u.test(v) && !norm(v).split(" ").some(w => monthNames[w]) && !PLACEHOLDER.test(tidy(v)) ? 'unknown' : null); if (w) { const n = norm(v); if (!g.has(n)) g.set(n, { v: tidy(v), n: n, w: w, ks: [] }); g.get(n).ks.push(k); } });
        if (g.size) { const l = Array.from(g.values()), S0 = new Set([].concat.apply([], l.map(x => x.ks))); tell(l, l.concat({ v: '', n: ' ', ks: rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k] && !S0.has(k)) })); } return;
      }
      if (c.uniqN === 2 && Array.from(c.uniq).every(v => /^[+\-–−]$/.test(tidy(show(v))))) { const neg = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k] && /^[-–−]$/.test(tidy(show(rows[k].v[i]))) && val(k) > 0), pos = rows.map((r, k) => k).filter(k => kind[k] === 'data' && tidy(show(rows[k].v[i])) === '+'); if (neg.length) { const x = { v: c.name + ' −', n: 'minus sign', w: 'return', ks: neg }; tell([x], [x, { v: '+', n: '+', ks: pos }]); } return; }
      const cond = !MEASURE[roles[i]] && (CANCEL.test(c.n) || RET.test(c.n)) && c.type === 'text' && c.uniqN <= 6, code = c.type === 'number' && !MEASURE[roles[i]] && has(c.n, STATEHEAD) && c.uniqN <= 6;
      if (has(c.n, POSHEAD) && !has(c.n, W('date|by|amount|تاريخ|مبلغ')) && c.uniqN <= 4) { // «Approved»: no
        const cells = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k] && filled(rows[k].v[i])), t = k => norm(show(rows[k].v[i])) || tidy(show(rows[k].v[i])).replace(/\uFE0F/g, ''), no = cells.filter(k => FLAG_NO.has(t(k)) || /^(not yet|pending|بعد|ليس بعد)$/.test(t(k)));
        if (no.length && cells.every(k => FLAG_NO.has(t(k)) || FLAG_YES.has(t(k)) || no.indexOf(k) >= 0)) { const v = c.name.replace(/[?؟]\s*$/, '') + ': ' + tidy(show(rows[no[0]].v[i])), yes = cells.filter(k => no.indexOf(k) < 0); const x = { v: v, n: norm(v), w: 'draft', ks: no }; tell([x], [x, { v: c.name, n: '\u0001', ks: yes }]); return; }
      }
      if (c.type !== 'text' && roles[i] !== 'order' && !code) return; const hn = c.n, few = c.name.indexOf(tx('col')) === 0 && /\d$/.test(c.name) && c.filled < rows.length * 0.5, note = has(hn, NOTEHEAD) || few, state = has(hn, STATEHEAD), type = !state && has(hn, TYPEHEAD) && !has(hn, W('product|item|payment|صنف|منتج|دفع|الدفع|سداد')), byRow = new Map();
      rows.forEach((r, k) => { if (kind[k] === 'data' && !held[k] && filled(r.v[i])) { const v = tidy(show(r.v[i])).replace(/\s+/g, ' '), n = norm(v) || v; if (!byRow.has(n)) byRow.set(n, { v: v, n: n, ks: [], w: null }); byRow.get(n).ks.push(k); } }); if (!byRow.size) return;
      { // a document number: its letters are the word, so «QT-104» and «QT-105» are one group
        const v = Array.from(byRow.values()), dig = v.filter(x => /\d/.test(x.n)); if (!state && !note && (roles[i] === 'order' || (dig.length >= 4 && dig.length / v.length > 0.7 && v.length / v.reduce((a, x) => a + x.ks.length, 0) > 0.6))) {
          const g = new Map(); v.forEach(x => { const p = norm(DK.latinDigits(x.v).replace(/[^\p{L}\s]+/gu, ' ')); if (!g.has(p)) g.set(p, { n: p, v: '', ks: [], ex: x.v }); const to = g.get(p).ks; for (const k of x.ks) to.push(k); });
          const gs = Array.from(g.values()), code = p => CODES.get(p) || CODES.get(p.split(' ')[0]) || null, kinds = p => { const w = wordKind(p); return code(p) || (w !== 'fine' && w !== 'unknown' ? w : whole(p)); }, other = gs.some(x => x.n && !kinds(x.n)), inv = gs.some(x => INVCODE.has(x.n) || INVCODE.has(x.n.split(' ')[0]) || /(invoice|فاتور|انوائس)/.test(x.n));
          const l = gs.filter(x => { x.w = x.n ? kinds(x.n) : null; return x.w && (x.w === 'quote' || x.w === 'return' || inv || (other && x.ks.length < v.reduce((a, y) => a + y.ks.length, 0) * 0.5)); }); l.forEach(x => { x.v = x.ex.replace(/\d[\d\-\/]*/g, '…'); x.ks.sort((a, b) => a - b); });
          if (opts.review !== false && nameCol(i)) for (let z = l.length - 1; z >= 0; z--) if (l[z].w === 'purchase' && !/\d/.test(l[z].ex)) l.splice(z, 1);
          if (l.length) tell(l, gs.map(x => Object.assign(x, { v: x.v || x.ex }))); return;
        }
      }
      byRow.forEach(x => { x.w = (cond || code) && /^\d+$/.test(x.n) ? 'unknown' : wordKind(x.v); });
      const all = Array.from(byRow.values()), odd = all.filter(x => x.w !== 'fine' && x.w !== 'unknown'), named = ['product', 'customer', 'person', 'branch', 'category', 'order'].indexOf(roles[i]) >= 0 && !state && !note && !type; let l;
      if (note || state || code || cond || (type && (has(hn, DOCHEAD) || odd.length || all.some(x => /^[a-z]{1,3}$/.test(x.n)) || (all.length <= 12 && all.some(x => x.w === 'fine')) || all.some(x => /(invoice|فاتور|انوائس|sale|مبيعات|بيع|فروخت)/.test(x.n)))) || (all.length > 1 && all.length <= 15 && all.some(x => SALEVAL.has(x.n)))) l = all.filter(x => x.w !== 'fine' && !SALEVAL.has(x.n));
      else if (named) { const cnt = all.reduce((a, x) => a + x.ks.length, 0); l = all.map(x => { const w = namedWord(x.v); return w ? Object.assign(x, { w: w }) : null; }).filter(x => x && x.ks.length / cnt < 0.5); const tag = l.filter(x => x.w !== 'cancel' && x.w !== 'return'); if (tag.reduce((a, x) => a + x.ks.length, 0) >= cnt * 0.5) l = l.filter(x => tag.indexOf(x) < 0); }
      else l = all.length > 15 ? odd.filter(x => x.w === 'cancel' || x.w === 'return') : odd;
      if (!l.length && !named && roles[i] !== 'dim' && all.length > 1 && all.length <= 8 && !has(hn, W('payment|method|channel|platform|source|plan|size|color|colour|shift|day|city|دفع|الدفع|طريقه|قناه|القناه|منصه|مصدر|مقاس|لون|ورديه|اليوم|ادائیگی'))) { const f = all.filter(x => x.w === 'fine' && !/^\d+$/.test(x.n)), u = all.filter(x => x.w === 'unknown'), z = a => a.reduce((t, x) => t + x.ks.length, 0); if (f.length && u.length && z(f) >= (z(f) + z(u)) * 0.6) l = u.slice(); }
      if (all.length <= 8) all.forEach(x => { if (l.indexOf(x) < 0 && x.w === 'unknown' && NOTDONE.test(x.n) && x.n.split(' ').length <= 5) l.push(x); }); // «لم يحضر», «not delivered»
      const cntAll = all.reduce((a, x) => a + x.ks.length, 0), pair = all.length <= 6 && PAIR.find(p => all.some(x => p[0].has(x.n)) && all.some(x => p[1].has(x.n)));
      if (pair) l = l.filter(x => !pair[0].has(x.n)); all.forEach(x => { if (l.indexOf(x) >= 0) return; const w = pair && pair[1].has(x.n) ? 'purchase' : whole(x.v); if (w && x.ks.length < cntAll) { x.w = w; l.push(x); } });
      const cat1 = !state && !type && !note && has(hn, CATHEAD) && !has(hn, Wn('product|item|payment|customer|age|size|صنف|الصنف|منتج|المنتج|عميل|العميل|العملاء|دفع|الدفع|السداد')), docs = all.length <= 12 && !note && !code && !cond && !pair && all.filter(x => DOCIN(x.v)).reduce((a, x) => a + x.ks.length, 0) >= cntAll * 0.5 && ['product', 'customer', 'person', 'branch', 'order'].indexOf(roles[i]) < 0;
      if (all.length > 1 && all.length <= 12 && !pair && !code && !cond && (state || type || cat1 || docs)) { let no = notIn(all, state);
        // a column that says «type» with no word we know: goods are goods, and every other value is the buyer's to answer
        if (type && all.every(x => x.w !== 'fine' && !DOCIN(x.v))) { const g = all.filter(x => goodsLike(x.v)); no = g.length && g.reduce((a, x) => a + x.ks.length, 0) >= cntAll * 0.5 ? all.filter(x => g.indexOf(x) < 0) : all.slice(); }
        (no || []).forEach(x => { if (l.indexOf(x) >= 0) return; if (x.w === 'fine') x.w = 'unknown'; l.push(x); }); }
      // on a column of names a cost, a deposit or a quotation stands first on the list of names: one screen, not two
      if (opts.review !== false && nameCol(i) && !pair && !state && !type && !docs && !code && !cond && (!note || has(hn, DESCH)) && !all.some(x => SALEVAL.has(x.n))) l = l.filter(x => x.w === 'cancel' || x.w === 'return' || (x.w === 'unknown' && !costWord(x.v)));
      tell(l, all);
    });
    if (qi >= 0 && amt >= 0) { // a quantity below zero beside an amount above it
      const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k] && !outBy[k] && !signBy[k] && nums[qi][k] < 0 && val(k) > 0), id = 'status:' + cols[qi].key + ':neg', a = D('status')[id], v = cols[qi].name + ' < 0';
      if (ks.length) { const sum = add(ks.map(val)); if (a) { ks.forEach(k => { if (a === 'out') outBy[k] = { why: 'return', value: v, col: cols[qi].name }; else if (a === 'minus') signBy[k] = -1; else why[k] = 1; }); notes.push({ kind: 'status', value: v, a: a, n: ks.length, sum: sum }); } else asks.push({ id: id, kind: 'returned', column: cols[qi].name, value: v, rows: ks.length, sum: sum, at: ks.map(at1), options: ['minus', 'out', 'in'].map(v => ({ v: v })) }); }
    }
    // returns in a column of their own beside the sales
    let retCol = -1; if (amt >= 0 && !has(cols[amt].n, W('net|after|صافي|بعد|خالص|نیٹ'))) {
      const i = cols.findIndex((c, i) => i !== amt && !c.virtual && c.type === 'number' && nums[i] && !MEASURE[roles[i]] && RET.test(c.n) && !has(c.n, W('qty|quantity|count|units|pcs|no|number|rate|عدد|كميه|الكميه|نسبه|رقم|تعداد|مقدار')) && rows.some((r, k) => kind[k] === 'data' && !held[k] && nums[i][k] > 0));
      if (i >= 0) { const ks = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k] && !outBy[k] && nums[i][k] > 0), id = 'status:' + cols[i].key + ':column', a = D('status')[id], sum = add(ks.map(k => nums[i][k])); if (a === 'minus') retCol = i; if (a) notes.push({ kind: 'status', value: cols[i].name, a: a, n: ks.length, sum: sum }); else if (ks.length) asks.push({ id: id, kind: 'returned', whole: true, column: cols[i].name, amount: cols[amt].name, value: cols[i].name, rows: ks.length, sum: sum, at: ks.map(at1), options: [{ v: 'minus' }, { v: 'out' }] }); }
    }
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
    const canon = {}, merged = [], offers = [], compared = [], alias = [], aliased = [];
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
        g.forEach(l => { if (l.length < 2) return; l.sort((a, b) => c2.get(b) - c2.get(a) || (a < b ? -1 : 1)); const bare = l.filter(v => !coreOf(v).kinds), pair = (a, b) => { const k = [a, b].sort().join('\u0001'); if (seenPair.has(k) || Names.arabic(a) !== Names.arabic(b)) return; seenPair.add(k); if (c2.get(a) > c2.get(b)) offer(b, a, { kindWord: true }); else offer(a, b, { kindWord: true }); }; l.forEach((v, x) => l.slice(x + 1).forEach(w => { if (nameKey(v) === nameKey(w)) return; const p = coreOf(v).kinds, q = coreOf(w).kinds; if (p === q || (!p || !q) && (bare[0] === v || bare[0] === w)) pair(w, v); })); });
        // one letter apart, one of them rare
        if (names.length <= 300) names.forEach(a => names.forEach(b => { if (a === b || c2.get(a) * 3 > c2.get(b) || a.length < 4 || /\d/.test(a + b) || coreOf(a).core === coreOf(b).core || !oneWordTypo(coreOf(a).plain, coreOf(b).plain)) return; offer(a, b, { typo: true }); }));
        compared.push({ column: cols[i].name, n: names.length, typo: names.length <= 300, scripts: names.some(v => /[\u0600-\u06FF]/.test(v)) && names.some(v => /[a-z]/i.test(v) && !/[\u0600-\u06FF]/.test(v)) });
      }
    });
    const rename = D('rename');
    const arith = { n: 0, ok: 0 }; if (amt >= 0 && qi >= 0 && pi >= 0) rows.forEach((r, k) => { if (kind[k] !== 'data') return; const a = nums[amt][k], q = nums[qi][k], p = nums[pi][k]; if (a === null || q === null || p === null) return; arith.n++; if (Math.abs(q * p - a) < 0.06) arith.ok++; });
    const arithOn = arith.n >= 3 && arith.ok / arith.n >= 0.7;
    const isBr = loose1.some(k => has(norm(show(rows[k].v.find(filled))), W('branch|store|فرع|معرض|برانچ'))), oneSect = sectN === 1 && isBr && !roles.includes('branch') && kind.findIndex(x => x === 'section') < kind.findIndex(x => x === 'data'), sectOn = (sectN >= 2 && sect.filter(Boolean).length >= 2) || (oneSect && sect.filter(Boolean).length >= 1); let sectCol = -1;
    if (sectOn) { sectCol = cols.length; cols = cols.concat([{ i: sectCol, name: tx('section'), key: 'section', virtual: true, type: 'text', samples: [], uniq: new Set(), uniqN: sectN, letter: '', head: {}, hits: {}, filled: 0 }]); roles = roles.concat([loose1.some(k => has(norm(show(rows[k].v.find(filled))), W('branch|store|فرع|معرض|برانچ'))) && !roles.includes('branch') ? 'branch' : 'dim']); dimIdx.push(sectCol); notes.push({ kind: 'sections', n: sectN }); }
    // an Arabic name and an English one that may be the same place, person or product: asked once, joined only on the buyer's word (names.js finds the pairs)
    dimIdx.forEach(i => {
      if (roles[i] === 'status') return; const has2 = new Set(); rows.forEach((r, k) => { if (kind[k] !== 'data') return; const v = i === sectCol ? sect[k] : filled(r.v[i]) ? show(r.v[i]).replace(/\s+/g, ' ') : null; if (v) has2.add(canon[i] && canon[i][v] || v); }); if (has2.size < 2 || (roles[i] === 'dim' && has2.size > 60)) return;
      const found = Names.pairs(Array.from(has2).map(v => { const c = coreOf(v); return { v: v, core: c.plain, kinds: c.kinds }; })); if (!found) { const c = compared.find(x => x.column === cols[i].name); if (c) c.tooMany = true; return; } found.forEach(p => {
        const id = cols[i].key + '≈' + nameKey(p[0]) + '>' + nameKey(p[1]), a = D('merge')[id], o = { id: id, col: i, column: cols[i].name, forms: [p[0], p[1]] }; if (a === false) return; if (a === undefined) return alias.push(o);
        const map = canon[i] = canon[i] || {}, to = a === 'en' ? p[1] : p[0], from = a === 'en' ? p[0] : p[1]; Object.keys(map).forEach(z => { if (map[z] === from) map[z] = to; }); map[from] = to; delete map[to]; aliased.push(Object.assign({ keep: to }, o));
      });
    });
    /* ----- what is about to be counted, by name: the buyer looks through it before any total -----
       A word that often names a cost, or few rows with a large amount, only moves a name to the top; it decides nothing. */
    const LB = D('labels'), lab = labelling(), labOut = {}; let farK = [];
    const rkOf = k => { const r = rows[k]; return (r.sh.file || '') + '|' + (r.sh.name || '') + '|' + (r.sh.side ? r.sh.side + '|' : '') + r.r + (r.x.spread ? '|' + r.at[amt] : ''); }, amtOf = k => (signBy[k] ? -Math.abs(val(k) || 0) : val(k) || 0);
    // a negative row is a return when something in it says so; the buyer says it once for the others
    const backWord = k => signBy[k] || rows[k].v.some(v => typeof v === 'string' && (RET.test(norm(v)) || /^(cn|crn|ret|rtn|rma)[ \d]/.test(norm(v))));
    const manyOf = Object.keys(LB).filter(q => q.slice(0, 5) === 'rows|').map(q => { const j = q.lastIndexOf('|'); return { n: q.slice(5, j), min: +q.slice(j + 1), a: LB[q], id: q }; });
    if (lab) rows.forEach((r, k) => { if (kind[k] !== 'data' || held[k] || outBy[k]) return; const l = lab.of(k), one = LB['row|' + rkOf(k)], some = manyOf.find(q => q.n === l.n && amtOf(k) >= q.min - 1e-9), a = one !== undefined ? one : some ? some.a : LB[l.n] === 'out' ? 'out' : LB.neg === 'out' && amtOf(k) < 0 && l.w !== 'cost' && !backWord(k) ? 'out' : null; if (a === 'out' || a === 'total') { labOut[k] = l; kind[k] = a === 'total' ? 'summary' : 'block'; said[k] = l.v; } });
    function labelling() {
      const LIM = 60, data = rows.map((r, k) => k).filter(k => kind[k] === 'data' && !held[k]), cand = cols.map((c, i) => i).filter(nameCol), key = v => nameKey(v) || norm(v), vals = i => data.map(k => rows[k].v[i]).filter(filled);
      if (!data.length) return null; const shown1 = (i, v) => { const x = show(v).replace(/\s+/g, ' '); return canon[i] && canon[i][x] || x; }, bare = v => key(v.replace(/[\d٠-٩]+/g, ' ')) || key(v);
      const rank = i => has(cols[i].n, DESCH) ? 0 : roles[i] === 'product' ? 1 : roles[i] === 'category' ? 2 : has(cols[i].n, NOTEHEAD) ? 4 : roles[i] === 'customer' ? 5 : 3, own = cand.filter(i => vals(i).length >= data.length * 0.6).sort((a, b) => rank(a) - rank(b) || a - b), names = own.filter(i => rank(i) < 5), use = names.length ? names : own;
      const size = (i, f) => { const z = new Set(); for (const v of vals(i)) { z.add(f(shown1(i, v))); if (z.size > 4000) break; } return z.size; }; let col = -1, f = key, n = 0; const hit = use.find(i => size(i, key) <= LIM); if (hit !== undefined) col = hit; else { const once = i => size(i, key) >= vals(i).length * 0.9, /* a number of its own on nearly every row is a reference, «Item 1» to «Item 70» sold again and again are names */ h2 = use.find(i => once(i) && size(i, bare) <= LIM); if (h2 !== undefined) { col = h2; f = bare; } }
      const mode = col >= 0 ? 'list' : use.length ? 'many' : 'none'; if (mode === 'many') { col = use[0]; n = size(col, key); }
      const memo1 = new Map(), word = (v, light) => { const id = (light ? '1' : '0') + v; if (!memo1.has(id)) memo1.set(id, costWord(v, light)); return memo1.get(id); };
      // a cost word in another column names the row better than its item does
      const other = cand.filter(i => i !== col), big = new Map(); other.forEach(i => { const c = new Map(); data.forEach(k => { const v = rows[k].v[i]; if (filled(v) && word(show(v), roles[i] === 'customer')) c.set(key(shown1(i, v)), (c.get(key(shown1(i, v))) || 0) + 1); }); c.forEach((m, z) => { if (m < Math.max(3, data.length * 0.2) || whole(z) || namedWord(z)) big.set(i + '|' + z, 1); }); });
      // a category that stands on a few rows among categories we know, or once among categories that come again, names its rows too
      const oddCat = new Set(); other.forEach(i => { if (!has(cols[i].n, CATHEAD) || cols[i].type !== 'text' || cols[i].uniqN > 15) return; const c = new Map(); data.forEach(k => { const v = rows[k].v[i]; if (!filled(v)) return; const z = key(shown1(i, v)); if (!c.has(z)) c.set(z, { v: shown1(i, v), n: 0 }); c.get(z).n++; }); const l = Array.from(c.entries()), good = l.filter(e => goodsLike(e[1].v) || DOCIN(e[1].v) || (wordKind(e[1].v) === 'fine' && !PAPER(e[1].v))), sum = a => a.reduce((t, e) => t + e[1].n, 0), bad = l.filter(e => good.indexOf(e) < 0); if (l.length < 2) return; if (sum(good) >= data.length * 0.5) bad.forEach(e => oddCat.add(i + '|' + e[0])); else { const again = l.filter(e => e[1].n > 2).map(e => e[1].n).sort((a, b) => a - b), rare = bad.filter(e => e[1].n <= 2); if (again.length >= 2 && again[again.length >> 1] >= 4 && rare.length <= 3) rare.forEach(e => oddCat.add(i + '|' + e[0])); } });
      const of = k => { const r = rows[k], v = col >= 0 && filled(r.v[col]) ? shown1(col, r.v[col]) : '', w = v && word(v, roles[col] === 'customer' && tailWeak(v)); if (!w) for (const i of other) if (filled(r.v[i]) && word(show(r.v[i]), roles[i] === 'customer') && big.has(i + '|' + key(shown1(i, r.v[i])))) { const z = shown1(i, r.v[i]); return { n: cols[i].key + '|' + key(z), v: z, w: word(z, roles[i] === 'customer') }; } if (!w && oddCat.size) for (const i of other) if (filled(r.v[i]) && oddCat.has(i + '|' + key(shown1(i, r.v[i])))) { const z = shown1(i, r.v[i]); return { n: cols[i].key + '|' + key(z), v: z, w: 'odd' }; } return { n: (col >= 0 ? cols[col].key : '') + '|' + (v ? f(v) : ''), v: v, w: w || null }; };
      return { mode: mode, col: col, name: col >= 0 ? cols[col].name : '', distinct: n, of: of };
    }
    let filledQP = 0, neg = 0, hiddenN = 0;
    rows.forEach((r, k) => {
      if (kind[k] !== 'data') return; const rk = (r.sh.file || '') + '|' + (r.sh.name || '') + '|' + (r.sh.side ? r.sh.side + '|' : '') + r.r + (r.x.spread ? '|' + r.at[amt] : '');
      if (r.broken) { left.broken.push(info(k)); return; }
      const rate = keepCur ? rateOf(rowCur[k]) : null; if (keepCur && rowCur[k] && rowCur[k] !== keepCur && !rate) { left.currency++; return; }
      if (outBy[k]) { left.cancelled++; (left.words = left.words || []).push(k); return; }
      const ac = alt[k] ? alt[k].i : amt; let a = alt[k] ? alt[k].v : amt >= 0 ? nums[amt][k] : null, computed = false; const ed = ac >= 0 ? edits[cellId(r, ac)] : undefined, q = qi >= 0 ? nums[qi][k] : null, p = pi >= 0 ? nums[pi][k] : null;
      if (useQP && q !== null && p !== null) { a = Math.round(q * p * 1e6) / 1e6; computed = true; }
      else if (a === null && amt >= 0 && arithOn && q !== null && p !== null && !filled(r.v[amt])) { a = r2(q * p); computed = true; filledQP++; }
      let edited = false; if (typeof ed === 'number') { a = ed; edited = true; }
      if (a === null) { left.noAmount.push(info(k)); return; }
      if (signBy[k]) a = -Math.abs(a);
      const d = dates[k], dims = {}; dimIdx.forEach(i => { let v = i === sectCol ? sect[k] : filled(r.v[i]) ? show(r.v[i]).replace(/\s+/g, ' ') : null; if (v !== null && canon[i] && canon[i][v]) v = canon[i][v]; if (v !== null && rename[cols[i].key + '|' + v]) v = rename[cols[i].key + '|' + v]; dims[i] = v === null || v === undefined ? '—' : DK.latinDigits(v); });
      const own = a, xr = rate || 1; if (rate) a = times(own, rate);
      const rec = { amt: a, qty: q === null ? 0 : q, price: p === null ? null : p * xr, cost: ci >= 0 && nums[ci][k] !== null && costMode ? (costMode === 'unit' && q !== null ? nums[ci][k] * q : nums[ci][k]) * xr : null, order: oi >= 0 && filled(r.v[oi]) ? show(r.v[oi]) : null, dims: dims, d: d, key: rk, computed: computed, edited: edited,
        src: { file: r.sh.file, sheet: r.sh.name, row: r.r, col: ac >= 0 ? r.at[ac] : -1, cell: ac >= 0 && r.at[ac] >= 0 ? colName(r.at[ac]) + r.r : '', raw: ac >= 0 ? show(r.v[ac]) : '', qp: computed ? [q, p] : null, k: k, id: ac >= 0 ? cellId(r, ac) : null } };
      if (rate) { rec.cur = rowCur[k]; rec.own = own; rec.rate = rate; if (rec.cost !== null) rec.ownCost = r2(rec.cost / rate); }
      if (d) { rec.ym = ymOf(d); rec.day = d.getDate(); rec.wd = d.getDay(); }
      if (skip[rk]) { rec.off = true; left.user.push(rec); return; }
      if (rate) { const w = used[rec.cur] = used[rec.cur] || { rate: rate, n: 0, sum: 0 }; w.n++; w.sum = r2(w.sum + own); } if (keepCur && !rowCur[k]) noCur++; if (a < 0) neg++; if (r.hidden) hiddenN++; recs.push(rec);
      if (retCol >= 0 && nums[retCol][k] > 0 && a > 0) recs.push(Object.assign({}, rec, { amt: -(rate ? times(nums[retCol][k], rate) : nums[retCol][k]), qty: 0, price: null, cost: null, ret: true, key: rk + '|ret', computed: false, edited: false, src: Object.assign({}, rec.src, { col: r.at[retCol], cell: r.at[retCol] >= 0 ? colName(r.at[retCol]) + r.r : '', raw: show(r.v[retCol]), qp: null, id: null }) }, rate ? { own: -nums[retCol][k] } : {}));
    });
    if (lab) {
      const g = new Map(), put = (l, k, a, st) => { if (!g.has(l.n)) g.set(l.n, { n: l.n, v: l.v, w: l.w, rows: 0, sum: 0, ks: [], amts: [], forms: new Map(), state: st }); const x = g.get(l.n); if (x.ks[x.ks.length - 1] !== k) { x.rows++; x.ks.push(k); x.amts.push(a); x.forms.set(l.v, (x.forms.get(l.v) || 0) + 1); } x.sum += a; };
      recs.forEach(x => { const l = lab.of(x.src.k); put(l, x.src.k, x.amt, LB[l.n] || null); }); Object.keys(labOut).forEach(k => put(labOut[k], +k, val(+k) || 0, 'out'));
      const all0 = Array.from(g.values()), sorted = [].concat.apply([], all0.filter(x => x.w !== 'cost').map(x => x.amts)).map(Math.abs).sort((a, b) => a - b), N = sorted.length, tags = all0.reduce((a, x) => a + (x.w === 'tag' ? x.rows : 0), 0); /* «(مثال)» after most of the names is how this file writes them */
      all0.forEach(x => { let m = 0; x.forms.forEach((c, v) => { if (c > m) { m = c; x.v = v; } }); const few = x.rows <= Math.max(2, Math.min(5, N * 0.01)); x.top = x.w === 'cost' || x.w === 'odd' || (x.w === 'tag' && tags < N * 0.5) || (x.w === 'maybe' && x.rows <= Math.max(2, N * 0.03) && (x.rows < 2 || lab.mode !== 'list' || Math.max.apply(null, x.amts.map(Math.abs)) < 3 * Math.min.apply(null, x.amts.map(Math.abs)))) ? 'word' : null; if (!x.top && few && N >= 8 && all0.length > 2) { const mine = x.amts.map(Math.abs), top1 = Math.min.apply(null, mine), rest = sorted.slice(); mine.forEach(v => rest.splice(rest.indexOf(v), 1)); const p95 = rest[Math.min(rest.length - 1, Math.floor(rest.length * 0.95))]; if (p95 > 0 && top1 >= 3 * p95 && Math.max.apply(null, mine) < 1.5 * top1) x.top = 'few'; /* rows of very different size under one name are asked about one by one */ } });
      // rows of their own: an amount far above the other sales, or above the other rows of its own name; and the negative rows nothing explains
      const recAt = new Map(recs.map(x => [x.src.k, x])), pool = []; all0.forEach(x => { if (!x.top) x.ks.forEach((k, j) => pool.push({ k: k, a: Math.abs(x.amts[j]), s: x.amts[j], x: x })); });
      const byQty = p => { const z = recAt.get(p.k); if (!z || !z.qty) return false; const u = p.x.ks.filter(k => k !== p.k).map(k => recAt.get(k)).filter(q => q && q.qty && q.amt > 0).map(q => q.amt / q.qty); if (u.length < 3) return false; const t = median(u) / (z.amt / z.qty); return t > 0.8 && t < 1.25; };
      // two, three or four times the one price of a name with a fixed price is a quantity, also when the file has no column for it
      const price = new Map(), fixed = x => { if (!price.has(x)) { const c = new Map(); x.amts.forEach(a => c.set(a, (c.get(a) || 0) + 1)); const m = Array.from(c.entries()).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]; let v = null; if (m && m[1] >= 2) { const lo = Math.min.apply(null, Array.from(c.keys()).filter(a => a > 0 && c.get(a) >= 2)); if (x.amts.filter(a => a > 0 && near(a / lo, Math.round(a / lo))).length >= x.amts.length * 0.8) v = lo; } price.set(x, v); } return price.get(x); }, byPrice = p => { const v = fixed(p.x); if (!v) return false; const q = p.s / v; return near(q, Math.round(q)) && q <= 4; };
      const same = new Map(); pool.forEach(p => same.set(p.a, (same.get(p.a) || 0) + 1)); const common = p => same.get(p.a) > 2; /* the same amount on several rows is a price of this shop */
      const ask2 = p => { if (!byQty(p) && !byPrice(p)) far.add(p); }, plainP = pool, far = new Set(), ord = plainP.slice().sort((a, b) => b.a - a.a), T = plainP.length, at95 = (l, n) => l[n + Math.max(0, l.length - n - 1 - Math.floor((l.length - n) * 0.95))].a;
      let heavy = null; if (T >= 8) for (let n = Math.max(2, Math.floor(T * 0.05)); n >= 1; n--) { if (n >= T) continue; const p = at95(ord, n); if (p > 0 && ord[n - 1].a >= 3 * p) { if (n > Math.max(2, Math.min(5, T * 0.01))) { heavy = ord.slice(0, n).filter(p => !byQty(p) && !byPrice(p)); /* the few that stand far above even these, and one far above the rest of a small name, are still asked about one by one */ for (let m = Math.min(n, 5); m >= 1; m--) if (m < T && ord[m].a > 0 && ord[m - 1].a >= 3 * ord[m].a) { ord.slice(0, m).forEach(ask2); break; } const of1 = new Map(); heavy.forEach(p => { if (!of1.has(p.x)) of1.set(p.x, []); of1.get(p.x).push(p); }); of1.forEach(l => { const own = plainP.filter(p => p.x === l[0].x).sort((a, b) => b.a - a.a); for (let m = Math.min(2, own.length - 1); m >= 1; m--) if (own[m - 1].a >= 3 * own[m].a) { own.slice(0, m).forEach(ask2); break; } }); } /* more than a few: by name, not one by one */ else for (let i = 0; i < n; i++) ask2(ord[i]); break; } }
      const midAll = T ? ord[Math.floor(T / 2)].a : 0; { const own = new Map(); plainP.forEach(p => { if (!own.has(p.x)) own.set(p.x, []); own.get(p.x).push(p); }); own.forEach(l => { if (l.length < 6) return; l.sort((a, b) => b.a - a.a); for (let n = 2; n >= 1; n--) if (l[n - 1].a >= 3 * l[n].a && l[n].a > 0 && l[n - 1].a >= midAll) { l.slice(0, n).filter(p => !common(p)).forEach(ask2); break; } }); }
      const inPool = new Set(pool), seq = pool.concat([]); all0.forEach(x => { if (x.top) x.ks.forEach((k, j) => seq.push({ k: k, a: Math.abs(x.amts[j]), s: x.amts[j], x: x })); }); seq.sort((a, b) => a.k - b.k); const sumOf = p => { const d = dates[p.k], o = seq.filter(q => q !== p && !far.has(q)), t = l => (l.length > 1 && near(add(l.map(q => q.s)), p.s) ? l.length : 0); let up = 0, c = 0; for (let i = seq.indexOf(p) - 1; i >= 0 && up < p.s + 0.01; i--) { if (far.has(seq[i])) break; up = r2(up + seq[i].s); c++; if (c > 1 && near(up, p.s)) return c; } return t(o) || (d ? t(o.filter(q => dates[q.k] && ymd(dates[q.k]) === ymd(d))) || t(o.filter(q => dates[q.k] && ymOf(dates[q.k]) === ymOf(d))) : 0) || t(o.filter(q => q.x === p.x)); };
      // a row as large as the largest that equals every row back to the start of the list, of its day, of its month or to the last such total is most likely a total, however ordinary its amount
      { const big = T >= 8 ? ord[Math.max(4, Math.floor(T * 0.2))].a : Infinity; let since = 0; seq.forEach((p, i) => { if (i < 2 || !inPool.has(p) || p.s < big || common(p) || rows[p.k].sh !== rows[seq[i - 1].k].sh) return; const adds = skipFar => { let up = 0, c = 0; for (let j = i - 1; j >= 0 && up < p.s + 0.01; j--) { if (rows[seq[j].k].sh !== rows[p.k].sh) break; if (skipFar && far.has(seq[j])) continue; up = r2(up + seq[j].s); c++; if (c < (byPrice(p) ? 6 : 3) || !near(up, p.s)) continue; const q = j > 0 ? seq[j - 1] : null, d1 = dates[seq[j].k], d0 = q && dates[q.k]; if (!q || j === since || (d1 && d0 && ymd(d1) !== ymd(d0) && (!seq[i + 1] || !dates[seq[i + 1].k] || ymd(dates[seq[i + 1].k]) !== ymd(d1)))) return true; } return false; }; if (adds(false) || adds(true)) { far.add(p); since = i + 1; } }); }
      // a name the buyer counted in an earlier month, on a row far above anything it had then: «delivery» charged to a customer and «delivery» paid to a driver have one name
      const SZ = D('size'); pool.forEach(p => { if (LB[p.x.n] === 'in' && SZ[p.x.n] > 0 && p.s > 3 * SZ[p.x.n] && !byQty(p)) { p.was = SZ[p.x.n]; far.add(p); } });
      const singles = [], take = (k, x) => { const j = x.ks.indexOf(k); if (j < 0) return; x.ks.splice(j, 1); x.sum -= x.amts[j]; x.amts.splice(j, 1); x.rows--; };
      const single = (id, top, ks, x, more) => singles.push(Object.assign({ n: id, v: x ? x.v : '', w: null, rows: ks.length, ks: ks, sum: r2(add(ks.map(k => (recAt.has(k) ? recAt.get(k).amt : amtOf(k))))), top: top, state: LB[id] || null }, more));
      // the buyer's earlier answer keeps a row on the list
      pool.forEach(p => { if (LB['row|' + rkOf(p.k)] !== undefined) far.add(p); }); all0.forEach(x => { if (x.top) x.ks.slice().forEach(k => { if (LB['row|' + rkOf(k)] !== undefined) { far.add({ k: k, a: 0, s: amtOf(k), x: x }); } }); });
      const farL = Array.from(far).filter(p => p.s > 0 || LB['row|' + rkOf(p.k)] !== undefined), negP = []; all0.forEach(x => { if (x.top && x.w !== 'cost') x.ks.forEach((k, j) => { if (x.amts[j] < 0 && LB['row|' + rkOf(k)] === undefined) negP.push({ k: k, a: -x.amts[j], s: x.amts[j], x: x }); }); }); const negL = pool.concat(negP).filter(p => p.s < 0 && !far.has(p) && !backWord(p.k)).concat(Array.from(far).filter(p => p.s < 0 && farL.indexOf(p) < 0 && !backWord(p.k))); farK = farL.map(p => p.k).filter(k => recAt.has(k));
      if (opts.review !== false) {
        farL.slice().sort((a, b) => a.k - b.k).forEach(p => { const n = sumOf(p), others = p.x.amts.filter((a, j) => p.x.ks[j] !== p.k && a > 0).sort((a, b) => a - b); single('row|' + rkOf(p.k), 'far', [p.k], p.x, { date: dates[p.k] ? ymd(dates[p.k]) : '', adds: n, nm: p.x.n, usual: p.was ? p.was : ord.length ? r2(others.length > 2 ? others[Math.floor(others.length / 2)] : midAll) : null }); });
        farL.forEach(p => take(p.k, p.x)); const lumps = new Map(); (heavy || []).forEach(p => { if (farL.indexOf(p) >= 0 || p.s < 0) return; if (!lumps.has(p.x)) lumps.set(p.x, []); lumps.get(p.x).push(p); }); lumps.forEach((l, x) => { if (l.length < x.rows) { single('rows|' + x.n + '|' + Math.min.apply(null, l.map(p => p.a)), 'far', l.map(p => p.k), x, { usual: r2(midAll) }); l.forEach(p => { farK.push(p.k); take(p.k, x); }); } });
        if (negL.length) { single('neg', 'neg', negL.map(p => p.k), null); negL.forEach(p => take(p.k, p.x)); }
      }
      const all = all0.filter(x => x.rows); all.forEach(x => { x.sum = r2(x.sum); });
      /* A name with no word of sale and no word of goods is not ticked by default when most names in the file have one: it is asked about, with one tap for all of them.
         When most names are like that (a list of customers) the question is asked once for the whole list, and only the names that come once among names that come again and again stand apart. */
      const plainN = all.filter(x => !x.top), labelCol = lab.col >= 0 && has(cols[lab.col].n, CATHEAD), knows = plainN.filter(x => goodsLike(x.v) || (labelCol && wordKind(x.v) === 'fine' && !PAPER(x.v))), lot = lab.mode === 'list' && plainN.length > 1 && (knows.length < plainN.length / 2 || roles[lab.col] === 'customer'); /* a word of goods in a customer's name says nothing about the other customers */ let who = [];
      const mids = plainN.map(x => x.rows).sort((a, b) => a - b)[plainN.length >> 1], weak = plainN.filter(x => x.w === 'maybe' && !(x.rows > 2 && x.rows >= mids && knows.indexOf(x) >= 0)), /* «تنظيف بشرة» sold every day */ weakOn = weak.length < plainN.length / 3 ? weak : [];
      if (lab.mode === 'list' && plainN.length > 1) { if (!lot) who = plainN.filter(x => knows.indexOf(x) < 0); else { const one = plainN.filter(x => x.rows === 1), many = plainN.filter(x => x.rows > 1).map(x => x.rows).sort((a, b) => a - b); if (one.length && one.length <= 3 && many.length >= 3 && many[Math.floor(many.length / 2)] >= 3) who = one.filter(x => knows.indexOf(x) < 0); const few1 = l => { if (l.length < plainN.length / 3) l.forEach(x => { if (who.indexOf(x) < 0) who.push(x); }); }; few1(plainN.filter(x => bareRef(x.v))); if (knows.length > 1 && roles[lab.col] !== 'customer') few1(plainN.filter(x => knows.indexOf(x) < 0 && has(norm(x.v), ORG))); /* a number among names, a company or a title among goods */ } weakOn.forEach(x => { if (who.indexOf(x) < 0) who.push(x); }); }
      /* Names that are not like the others of this list, by what the file itself shows and with no list of words: written in another shape, with a cell of its own or a blank one where the others are filled, or the same amount every month.
         They are put first, as a question with its reason; one tap answers for all of them. */
      if (lab.mode === 'list' && plainN.length > 3) {
        const cut = Math.min(4, plainN.length / 3), often = Math.max(4, plainN.reduce((t, x) => t + x.rows, 0) * 0.05), some = (l, why) => { l = l.filter(x => x.rows <= often); /* a name that comes again and again is a customer of this shop */ if (l.length && l.length <= cut) l.forEach(x => { x.why = x.why || why; if (who.indexOf(x) < 0) who.push(x); }); }, words1 = s => norm(s).split(' ').filter(Boolean), sh = x => { const w = words1(x.v), a = /[\u0600-\u06ff]/.test(x.v); return { n: Math.min(w.length, 3), ar: a, al: /\p{L}/u.test(x.v) }; }, maj = f => { const c = new Map(); plainN.forEach(x => { const v = f(x); c.set(v, (c.get(v) || 0) + 1); }); const t = Array.from(c.entries()).sort((a, b) => b[1] - a[1])[0]; return t[1] >= plainN.length * 0.75 ? t[0] : undefined; };
        if (roles[lab.col] === 'customer' || lot) { const n1 = maj(x => sh(x).n); if (n1 !== undefined) some(plainN.filter(x => sh(x).n !== n1), 'shape'); const org = x => goodsLike(x.v) || has(norm(x.v), ORG), o1 = maj(org); if (o1 !== undefined) some(plainN.filter(x => org(x) !== o1), o1 ? 'shape' : 'org'); } const a1 = maj(x => sh(x).ar); if (a1 !== undefined) some(plainN.filter(x => sh(x).al && sh(x).ar !== a1), 'shape');
        const rowsN = plainN.reduce((a, x) => a + x.rows, 0), small = x => x.rows <= Math.max(3, rowsN * 0.1);
        cols.forEach((c, i) => { if (i === lab.col || i === di || i === amt || c.virtual || i === oi) return; const full = x => x.ks.filter(k => filled(rows[k].v[i])).length, f = plainN.reduce((a, x) => a + full(x), 0); if (f < rowsN * 0.8) return; some(plainN.filter(x => small(x) && !full(x)), 'blank'); if (c.type !== 'text' || !(c.uniqN <= 12)) return; const by2 = new Map(); plainN.forEach(x => x.ks.forEach(k => { const v = rows[k].v[i]; if (!filled(v)) return; const z = nameKey(show(v)); if (!by2.has(z)) by2.set(z, new Set()); by2.get(z).add(x); })); if (by2.size < 2) return; const l = plainN.filter(x => small(x) && x.ks.every(k => filled(rows[k].v[i]) && by2.get(nameKey(show(rows[k].v[i]))).size === 1)); if (l.length && l.length <= cut) { l.forEach(x => { x.own = tidy(show(rows[x.ks[0]].v[i])); }); some(l, 'own'); } });
        const mo = x => new Set(x.ks.map(k => (dates[k] ? ymOf(dates[k]) : ''))); some(plainN.filter(x => x.rows >= 2 && small(x) && new Set(x.amts).size === 1 && mo(x).size === x.rows && !mo(x).has('')), 'monthly');
      } who.forEach(x => { x.top = 'who'; if (!x.why && x.rows === 1 && plainN.some(y => y.rows > 1)) x.why = 'once'; });
      const by = (a, b) => Math.abs(b.sum) - Math.abs(a.sum), rank1 = x => (x.top === 'far' ? 0 : x.top === 'neg' ? 2 : 1), top = singles.concat(all.filter(x => x.top && x.top !== 'who')).sort((a, b) => rank1(a) - rank1(b) || by(a, b)), rest = all.filter(x => !x.top).sort(by), list = (lab.mode === 'list' ? top.concat(who.sort(by), rest) : top).map(x => ({ n: x.n, v: x.v, rows: x.rows, sum: x.sum, top: x.top, state: x.state, at: x.ks.map(at1), what: x.v ? '' : labelOf(x.ks[0]), date: x.date, adds: x.adds, usual: x.usual, why: x.why, own: x.own, nm: x.nm || x.n, hi: x.ks.reduce((m, k) => (recAt.has(k) && recAt.get(k).amt > m ? recAt.get(k).amt : m), 0) }));
      out.labels = { mode: lab.mode, name: lab.name, distinct: lab.mode === 'list' ? all.length : lab.distinct, items: list, reviewed: lab.mode === 'list', lot: lot, names: all.length }; const open = list.filter(x => !x.state);
      if (opts.review !== false && open.length && (list.length > 1 || top.length)) asks.push({ id: 'labels', kind: 'labels', column: lab.name, mode: lab.mode, lot: lot, words: open, known: { n: list.length - open.length, rows: list.filter(x => x.state).reduce((a, x) => a + x.rows, 0), inRows: list.filter(x => x.state === 'in').reduce((a, x) => a + x.rows, 0), sum: r2(add(list.filter(x => x.state === 'in').map(x => x.sum))) }, options: [{ v: 'in' }, { v: 'out' }] });
    } else out.labels = null;
    // the trial shows the first rows only, but reads them with everything the whole file proves about its numbers and dates
    if (opts.limit && recs.length > opts.limit) { out.full = recs.length; recs.length = opts.limit; }
    function info(k) { const r = rows[k]; return { k: k, row: r.r, sheet: r.sh.name, file: r.sh.file, cell: amt >= 0 && r.at[amt] >= 0 ? colName(r.at[amt]) + r.r : '', raw: amt >= 0 ? show(r.v[amt]) : '', bad: amt >= 0 && r.v[amt] instanceof Unread ? r.v[amt].kind : null, what: textIdx.slice(0, 3).map(i => show(r.v[i])).filter(Boolean).join(' · '), date: dates[k] ? ymd(dates[k]) : '', id: amt >= 0 ? cellId(r, amt) : null }; }
    /** «Riyadh» and «Riyad», but not «Mall A» and «Mall B»: the one word that differs has four letters or more. */
    function oneWordTypo(a, b) { const x = a.split(' '), y = b.split(' '); if (x.length !== y.length) return false; const d = x.map((w, i) => i).filter(i => x[i] !== y[i]); return d.length === 1 && Math.min(x[d[0]].length, y[d[0]].length) >= 4 && oneApart(x[d[0]], y[d[0]]); }
    function oneApart(a, b) { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }
    // identical spellings: undo list for the page
    out.merged = merged; out.offers = offers;

    /* ----- what the buyer must see ----- */
    const F = (k, o) => { flags.push(Object.assign({ kind: k }, o)); return flags[flags.length - 1]; };
    const total = add(recs.map(x => x.amt));
    // printed totals against the rows above them
    let checkedTotals = 0; const okT = [], seenT = [], inTotal = new Set(); {
      const bySheet = {}, every = {}, own = z => (z.own === undefined ? z.amt : z.own); const pk = sh => sh.file + '|' + sh.name + '|' + (sh.part === undefined ? '' : sh.part); recs.forEach(x => { const s = pk(rows[x.src.k].sh); (bySheet[s] = bySheet[s] || []).push(x); });
      rows.forEach((r, k) => { if (kind[k] !== 'data' || r.broken) return; const v = val(k); if (v !== null) (every[pk(r.sh)] = every[pk(r.sh)] || []).push({ r: r.r, v: v, ym: dates[k] ? ymOf(dates[k]) : null }); });
      totalRows.concat(bare).sort((a, b) => a - b).forEach(k => {
        const r = rows[k], x = val(k) !== null ? val(k) : amt >= 0 ? nums[amt][k] : null, isBare = kind[k] === 'bare', label = isBare ? '' : show(r.v.find(totalLabel)); if (x === null || (SUMMARY.test(norm(label)) && !TOTAL.test(norm(label)))) { return; }
        const list = (bySheet[pk(r.sh)] || []).filter(z => z.src.row < r.r), prev = seenT.filter(t => t.sh === r.sh && t.r < r.r).map(t => t.r), from = prev.length ? Math.max.apply(null, prev) : 0;
        const all = add(list.map(own)), part = add(list.filter(z => z.src.row > from).map(own)), after = (bySheet[pk(r.sh)] || []).filter(z => z.src.row > r.r), aft = add(after.map(own));
        const named = dimIdx.some(i => { const nm = norm(label); return Array.from(new Set(recs.map(z => z.dims[i]))).some(v => v !== '—' && norm(v) && (' ' + nm + ' ').indexOf(' ' + norm(v) + ' ') >= 0 && near(add(recs.filter(z => z.dims[i] === v).map(own)), x)); });
        const ev = (every[pk(r.sh)] || []), lm = dRead(dateCell(label.replace(/^.*?(?=(19|20)\d{2}[-/])/, ''))), ymL = (DK.latinDigits(label).match(/(20\d{2})[-/.](\d{1,2})(?!\d)/) || []).slice(1), wantYm = ymL.length ? ymL[0] + '-' + ymL[1].padStart(2, '0') : lm.fixed && lm.monthOnly ? ymOf(lm.fixed) : null;
        const withOut = near(x, add(ev.filter(z => z.r < r.r).map(z => z.v))) || near(x, add(ev.filter(z => z.r < r.r && z.r > from).map(z => z.v))) || (wantYm && near(x, add(ev.filter(z => z.ym === wantYm).map(z => z.v))));
        const ok = withOut || near(x, all) || near(x, part) || named || (!list.length && near(x, aft)); checkedTotals++;
        { const L = list.filter(z => !z.ret), lo = L.filter(z => z.src.row > from), sumOf = l => add(l.map(z => (val(z.src.k)))); [lo, L].some(l => { if (l.length < 2 || !x || !(near(x, add(l.map(own))) || near(x, sumOf(l)))) return false; l.forEach(z => inTotal.add(z.src.k)); return true; }); } // the file itself counts these rows
        seenT.push({ sh: r.sh, r: r.r }); if (ok) okT.push({ sh: r.sh, r: r.r }); else if (isBare) left.bare.push(Object.assign(info(k), { v: x })); else if (list.length || after.length) { const exp = Math.abs(x - part) < Math.abs(x - all) ? part : all; F('TOTAL_MISMATCH', { sev: 'bad', label: label, printed: x, sum: exp, diff: r2(x - exp), row: r.r, sheet: r.sh.name, file: r.sh.file, cell: amt >= 0 && r.at[amt] >= 0 ? colName(r.at[amt]) + r.r : '', holes: left.noAmount.length + left.broken.length }); }
      });
    }
    if (left.bare.length) F('BARE_NUMBER', { sev: 'warn', list: left.bare });
    if (left.noAmount.length) F('NO_AMOUNT', { sev: 'bad', list: left.noAmount });
    if (left.broken.length) F('BROKEN_ROW', { sev: 'bad', list: left.broken });
    elsewhere.forEach(g => g.tables.forEach(t => { if (t.sheet.part !== undefined && t.body.length) F('SECOND_TABLE', { sev: 'info', row: t.headRow || t.body[0].r, n: t.body.length, names: t.names.filter(Boolean), why: g.why || null }); }));
    (out.foreign || []).forEach(f => F('SECOND_TABLE', { sev: 'info', row: f.row, n: f.n, names: f.names }));
    // rows with the same content twice (a row counter column does not count as content)
    const dupKey = new Map(), cmp = cols.filter(c => !c.counter && !(c.virtual && c.i !== sectCol)).map(c => c.i).filter(i => i !== sectCol);
    recs.forEach((x, i) => { const r = rows[x.src.k]; if (r.x.spread || x.ret) return; const s = cmp.map(j => { const v = r.v[j]; if (j === di && dates[x.src.k]) return ymd(dates[x.src.k]) + (typeof v === 'string' && /:/.test(v) ? v.slice(-8) : ''); if (nums[j]) return nums[j][x.src.k] === null ? show(v) : nums[j][x.src.k]; return nameKey(show(v)); }).join('¦'); if (!dupKey.has(s)) dupKey.set(s, []); dupKey.get(s).push(i); });
    const BOTH = D('both'), keyOf2 = g => g.map(i => recs[i].key).join('+'), inRun = new Set();
    const dups = Array.from(dupKey.values()).filter(g => g.length > 1 && !BOTH[keyOf2(g)]), extra = dups.reduce((s, g) => s + g.length - 1, 0);
    if (dups.length) F('DUPLICATE_ROW', { sev: extra / recs.length > 0.08 && oi < 0 ? 'info' : 'bad', groups: dups, n: extra, sum: add([].concat.apply([], dups.map(g => g.slice(1).map(i => recs[i].amt)))), usual: extra / recs.length > 0.08 && oi < 0 });
    // a whole run of rows that repeats an earlier run: the list was pasted twice
    { const first = new Map(); dups.forEach(g => g.slice(1).forEach(i => first.set(i, g[0]))); let run = []; const runs = [], end = () => { if (run.length >= 5) runs.push(run); run = []; };
      recs.forEach((x, i) => { const p = run.length ? run[run.length - 1] : null; if (!first.has(i)) { end(); return; } if (p !== null && (first.get(i) !== first.get(p) + 1 || recs[p].src.sheet !== x.src.sheet || recs[p].src.file !== x.src.file)) end(); run.push(i); }); end();
      runs.forEach(l => l.forEach(i => inRun.add(i))); runs.forEach(l => { const a = recs[l[0]], z = recs[l[l.length - 1]], fa = recs[first.get(l[0])], fz = recs[first.get(l[l.length - 1])], id = 'gap:paste:' + a.src.row; if (a.src.sheet !== fa.src.sheet || a.src.file !== fa.src.file || D('gap')[id] !== undefined) return; const s0 = add(l.map(i => recs[i].amt)); asks.push({ id: id, kind: 'gap', what: 'paste', from: a.src.row, to: z.src.row, from0: fa.src.row, to0: fz.src.row, sum: r2(add(recs.map(x => x.amt)) - s0), diff: s0, rows: l.length, keys: l.map(i => recs[i].key), at: l.map(i => at1(recs[i].src.k)), options: [{ v: 'out' }, { v: 'in' }] }); }); }
    /* ----- invoices that may be in the file twice: a question beside the total, never a verdict. The total counts both until the buyer says otherwise. ----- */
    { const list = [], used = new Set(), plain = i => { const x = recs[i], r = rows[x.src.k]; return x.amt > 0 && !r.x.spread && !x.ret && !inRun.has(i); }, ref = i => (oi >= 0 && filled(rows[recs[i].src.k].v[oi]) ? tidy(show(rows[recs[i].src.k].v[oi])) : ''), core = s => DK.latinDigits(s).toLowerCase().replace(/\d+/g, d => d.replace(/^0+(?=\d)/, '')).replace(/[^\p{L}\p{N}]+/gu, ''), cu = roles.indexOf('customer'), who = i => (cu >= 0 ? nameKey(show(rows[recs[i].src.k].v[cu])) : ''), day = i => (recs[i].d ? Math.round(+recs[i].d / 864e5) : null);
      const put2 = (why, g, x) => { const id = keyOf2(g); if (g.some(i => used.has(i))) return; g.forEach(i => used.add(i)); if (BOTH[id]) return; list.push(Object.assign({ id: id, why: why, rows: g, amt: recs[g[0]].amt, refs: Array.from(new Set(g.map(ref).filter(Boolean))), who: cu >= 0 ? tidy(show(rows[recs[g[0]].src.k].v[cu])) : '', skip: g.slice(1).map(i => recs[i].key) }, x)); };
      const all = recs.map((x, i) => i).filter(plain), byRef = new Map(); if (oi >= 0) all.forEach(i => { const c = core(ref(i)); if (!/\d/.test(c)) return; if (!byRef.has(c)) byRef.set(c, []); byRef.get(c).push(i); });
      const dupOf = new Map(); Array.from(dupKey.values()).filter(g => g.length > 1).forEach(g => g.forEach(i => dupOf.set(i, g))); const refs = Array.from(byRef.values()), lines = refs.filter(g => g.length > 1 && !g.every(i => dupOf.has(i))).length > Math.max(1, refs.length * 0.03); // an invoice here takes several rows, so a number seen twice says nothing by itself
      if (refs.length >= 5) refs.forEach(g => { if (g.length < 2) return;
        if (g.every(i => dupOf.has(i) && dupOf.get(i).every(j => g.includes(j)))) { const k = new Set(g.map(i => dupOf.get(i))); if (k.size === 1 && !lines) return put2('row', g); const l = Array.from(k), n = l[0].length; if (k.size > 1 && l.every(z => z.length === n)) { const a = l.map(z => z[0]); put2('all', a.concat.apply(a, l.map(z => z.slice(1))), { lines: l.length, amt: r2(add(a.map(i => recs[i].amt))), skip: [].concat.apply([], l.map(z => z.slice(1))).map(i => recs[i].key) }); } return; }
        if (lines) return; const m = new Map(); g.forEach(i => { const s = who(i) + '|' + recs[i].amt; if (!m.has(s)) m.set(s, []); m.get(s).push(i); }); m.forEach(z => { if (z.length > 1) put2('ref', z); }); });
      // «INV-102» and «INV-102 A»: the same number with a tail
      if (refs.length >= 5 && !lines) refs.forEach(g => { if (g.length !== 1) return; const i = g[0], s = DK.latinDigits(ref(i)), x = s.match(/^(.*\d)(?:[\s\-_/.(]*(?:copy|dup\w*|rev\w*|r|a|b|نسخ[ةه]|مكرر[ةه]?|نقل)|[\s\-_/.]+2|\s*\(\d\))\s*\)?$/i), o = x && byRef.get(core(x[1])); if (o && o.length === 1 && o[0] !== i && recs[o[0]].amt === recs[i].amt && who(o[0]) === who(i)) put2('ref', [Math.min(o[0], i), Math.max(o[0], i)]); });
      if (oi < 0 && dups.length && extra <= 3 && extra <= recs.length * 0.01) dups.forEach(g => { if (g.every(plain)) put2('row', g); });
      // one customer, one amount that nobody else has, a few days apart, under two numbers
      if (cu >= 0 && !lines && all.length >= 10) { const m = new Map(); all.forEach(i => { const a = recs[i].amt; if (!m.has(a)) m.set(a, []); m.get(a).push(i); }); const same = Array.from(m.values()).filter(g => g.length === 2 && who(g[0]) && who(g[0]) === who(g[1]) && !genericName(show(rows[recs[g[0]].src.k].v[cu])) && day(g[0]) !== null && day(g[1]) !== null && Math.abs(day(g[0]) - day(g[1])) <= 3 && dimIdx.every(j => j === cu || nameKey(show(rows[recs[g[0]].src.k].v[j])) === nameKey(show(rows[recs[g[1]].src.k].v[j])))); if (same.length <= 3 && m.size >= all.length * 0.6) /* where few prices make every amount, two alike say nothing */ same.forEach(g => put2('near', g, { days: Math.abs(day(g[0]) - day(g[1])) })); }
      list.sort((a, b) => b.amt - a.amt); out.twice = list; }
    // a printed total that is wrong by exactly the hidden rows, the repeated rows or the rows without a date says those rows are in doubt: the buyer decides before any total
    flags.filter(f => f.kind === 'TOTAL_MISMATCH').forEach(f => { const over = r2(f.sum - f.printed), set = { hidden: recs.filter(x => rows[x.src.k].hidden), repeat: [].concat.apply([], dups.map(g => g.slice(1).map(i => recs[i]))), undated: di >= 0 ? recs.filter(x => !x.d) : [], minus: recs.filter(x => x.amt < 0) }; Object.keys(set).some(k => { const l = set[k].filter(x => x.src.sheet === f.sheet && x.src.file === f.file && x.src.row < f.row); if (!l.length || k === 'minus' || !near(add(l.map(x => (x.own === undefined ? x.amt : x.own))), over)) return false; const id = 'gap:' + k + ':' + f.row; if (D('gap')[id] === undefined) asks.push({ id: id, kind: 'gap', what: k, label: f.label, printed: f.printed, sum: f.sum, diff: over, rows: l.length, keys: l.map(x => x.key), at: l.map(x => at1(x.src.k)), options: [{ v: 'out' }, { v: 'in' }] }); return true; }); });
    // amounts far from the usual, measured on ratios so that small and large sales are treated alike
    const pos = recs.map((x, i) => i).filter(i => recs[i].amt > 0);
    if (pos.length >= 5) {
      const lg = pos.map(i => Math.log10(recs[i].amt)), md = median(lg), mad = median(lg.map(v => Math.abs(v - md))) * 1.4826, lim = Math.min(Math.max(3.2 * mad, 0.9), 1.5), cap = Math.max(2, Math.floor(pos.length * 0.01)), ord = pos.map((i, j) => [lg[j], i]).sort((a, b) => a[0] - b[0]);
      const side = (arr, sgn) => { for (let n = Math.min(cap, arr.length - 3); n >= 1; n--) { const gap = Math.abs(arr[n][0] - arr[n - 1][0]); if (gap >= 0.6 && sgn * (arr[n - 1][0] - md) > lim) return arr.slice(0, n).filter(a => sgn * (a[0] - md) > lim).map(a => a[1]); } return []; };
      const low = side(ord, -1), high = side(ord.slice().reverse(), 1), usual = r2(Math.pow(10, md));
      const why = i => { if (qi < 0) return null; const same = recs.filter(z => z !== recs[i] && z.qty && z.amt > 0 && roles.includes('product') && z.dims[roles.indexOf('product')] === recs[i].dims[roles.indexOf('product')]).map(z => z.amt / z.qty); if (same.length < 3 || !recs[i].qty) return null; const u = median(same), ratio = u / (recs[i].amt / recs[i].qty); return ratio > 0.8 && ratio < 1.25 ? 'qty' : null; };
      const lowX = low.filter(i => why(i) !== 'qty'), highX = high.filter(i => why(i) !== 'qty');
      // rows asked about stay in the findings: as a question when nobody answered, as a plain note when the buyer said that they are sales
      const said1 = i => LB['row|' + recs[i].key] === 'in' || manyOf.some(q => q.a === 'in' && recs[i].amt >= q.min - 1e-9 && farK.indexOf(recs[i].src.k) >= 0); farK.forEach(k => { const i = recs.findIndex(x => x.src.k === k); if (i >= 0 && highX.indexOf(i) < 0) highX.push(i); }); const asked = highX.filter(said1); asked.forEach(i => highX.splice(highX.indexOf(i), 1));
      if (asked.length) F('OUTLIER_HIGH', { sev: 'info', said: true, rows: asked, usual: usual, times: asked.map(i => recs[i].amt / usual) });
      if (lowX.length) F('OUTLIER_LOW', { sev: 'bad', rows: lowX, usual: usual, times: lowX.map(i => usual / recs[i].amt) });
      if (highX.length) F('OUTLIER_HIGH', { sev: 'warn', rows: highX, usual: usual, times: highX.map(i => recs[i].amt / usual) });
      out.usual = usual;
      // the same product at ten or a hundred times its usual unit price
      const pc = roles.indexOf('product'); if (pc >= 0 && (qi >= 0 || pi >= 0)) { const by = {}; recs.forEach((x, i) => { const u = x.price !== null && x.price !== undefined ? x.price : x.qty ? x.amt / x.qty : null; if (u > 0) (by[x.dims[pc]] = by[x.dims[pc]] || []).push([i, u]); }); const bad = []; Object.keys(by).forEach(p => { const l = by[p]; if (l.length < 4) return; const m = median(l.map(z => z[1])); l.forEach(z => { const t = z[1] / m; if ((t >= 5 || t <= 0.2) && lowX.concat(highX).indexOf(z[0]) < 0) bad.push({ i: z[0], u: r2(z[1]), usual: r2(m), p: p }); }); }); if (bad.length && bad.length <= Math.max(3, recs.length * 0.03)) F('PRICE_JUMP', { sev: 'warn', rows: bad.map(b => b.i), list: bad }); }
    }
    if (arithOn && arith.ok < arith.n) { const bad = recs.map((x, i) => i).filter(i => !recs[i].computed && !recs[i].edited && recs[i].price !== null && qi >= 0 && nums[qi][recs[i].src.k] !== null && Math.abs(recs[i].qty * recs[i].price - Math.abs(recs[i].amt)) >= 0.06 * (recs[i].rate || 1) + (recs[i].rate ? 0.006 : 0) && Math.abs(recs[i].qty * recs[i].price - recs[i].amt) >= 0.06 * (recs[i].rate || 1) + (recs[i].rate ? 0.006 : 0)); if (bad.length) F('ARITHMETIC', { sev: 'warn', rows: bad, list: bad.map(i => ({ i: i, is: recs[i].amt, should: r2(recs[i].qty * recs[i].price) })) }); }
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
    const fut = line.filter(x => x.d - today > 2 * 864e5); const endM = new Date(today.getFullYear(), today.getMonth() + 1, 1), far = fut.filter(x => x.d >= endM && !inTotal.has(x.src.k)); if (far.length && far.length < line.length) { const id = 'gap:future:' + far.length + ':' + far[0].src.row; if (D('gap')[id] === undefined) asks.push({ id: id, kind: 'gap', what: 'future', first: far[0].d, sum: add(line.filter(x => far.indexOf(x) < 0).map(x => x.amt)), diff: add(far.map(x => x.amt)), rows: far.length, keys: far.map(x => x.key), at: far.map(x => at1(x.src.k)), options: [{ v: 'out' }, { v: 'in' }] }); }
    // one invoice on several rows, each repeating the invoice's whole amount
    const ord = roles.indexOf('order'); if (ord >= 0 && amt >= 0 && !recs.some(x => alt[x.src.k])) {
      const g = new Map(); recs.forEach(x => { const v = rows[x.src.k].v[ord]; if (x.ret || !filled(v)) return; const z = x.src.file + '|' + norm(show(v)); if (!g.has(z)) g.set(z, []); g.get(z).push(x); });
      const many = Array.from(g.values()).filter(l => l.length > 1), same = many.filter(l => l.every(x => x.amt > 0 && x.amt === l[0].amt)), body = x => rows[x.src.k].v.filter((v, i) => !cols[i].virtual && !cols[i].counter && i !== amt).map(show).join('¦');
      const vary = same.filter(l => new Set(l.map(body)).size === l.length); // the same row twice is a repeated row, not a second line of the invoice
      if (vary.length >= 2 && vary.length >= many.length * 0.8 && new Set(vary.map(l => l[0].amt)).size > 1) { const extra = [].concat.apply([], vary.map(l => l.slice(1))), id = 'gap:invoice:' + cols[amt].key; if (D('gap')[id] === undefined) asks.push({ id: id, kind: 'gap', what: 'invoice', column: cols[amt].name, order: cols[ord].name, example: show(rows[vary[0][0].src.k].v[ord]), times: vary[0].length, one: vary[0][0].amt, sum: r2(add(recs.map(x => x.amt)) - add(extra.map(x => x.amt))), diff: add(extra.map(x => x.amt)), rows: extra.length, keys: extra.map(x => x.key), at: extra.map(x => at1(x.src.k)), options: [{ v: 'out' }, { v: 'in' }] }); }
    }
    if (curKeys.length === 1 && !headCur && curKeys[0] !== 'SAR') { // a currency beside a few amounts and none beside the rest
      const m = recs.filter(x => rowCur[x.src.k] && !x.ret), rest = recs.filter(x => !rowCur[x.src.k]), id = 'gap:mark:' + curKeys[0]; if (m.length && rest.length > m.length && !(m.length === 1 && recs[0] === m[0]) && D('gap')[id] === undefined) asks.push({ id: id, kind: 'gap', what: 'mark', cur: curKeys[0], sum: add(rest.map(x => x.amt)), diff: add(m.map(x => x.amt)), others: rest.length, rows: m.length, keys: m.map(x => x.key), at: m.map(x => at1(x.src.k)), options: [{ v: 'in' }, { v: 'out' }] });
    }
    if (fut.length && fut.length < line.length) F('FUTURE', { sev: 'warn', rows: fut.map(x => recs.indexOf(x)) });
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
      // a number that stands anywhere in the file is not missing from it: a cancelled invoice, one with no amount, one the buyer took out, one past the trial's rows
      const there = new Set(); rows.forEach(r => { if (filled(r.v[oi])) { const m = show(r.v[oi]).match(/^(.*?)(\d{1,12})$/); if (m) there.add(m[1] + '|' + +m[2]); } });
      const gapsL = []; let run = 0; Object.keys(by).forEach(p => { const a = Array.from(by[p]).sort((x, y) => x - y); if (!a.length) return; const span = a[a.length - 1] - a[0] + 1;
        // cancelled invoices thin what is counted, not the run: with every number that stands in the file between the first and the last counted, at most one in ten may be absent, so numbers that simply jump stay unsaid
        let stand = 0; if (span <= 1e5) for (let v = a[0]; v <= a[a.length - 1]; v++) if (by[p].has(v) || there.has(p + '|' + v)) stand++;
        if (!(a.length >= 8 && span <= a.length * 1.25) && !(stand >= 8 && (span - stand) * 10 <= span)) return; run += a.length; const w = {}; Object.keys(seen).forEach(o => { if (o.indexOf(p) === 0) w[+o.slice(p.length)] = o; }); const pad = (w[a[0]] || '').length - p.length; for (let v = a[0]; v <= a[a.length - 1]; v++) if (!by[p].has(v) && !there.has(p + '|' + v)) gapsL.push(p + String(v).padStart(pad, '0')); });
      if (run) out.invoiceRun = run; if (gapsL.length) F('INVOICE_GAP', { sev: 'warn', list: gapsL });
      const cu = roles.indexOf('customer'), re = Object.keys(seen).filter(o => { const l = seen[o]; if (l.length < 2) return false; const ds = new Set(l.map(i => (recs[i].d ? +recs[i].d : 0))), cs = cu >= 0 ? new Set(l.map(i => recs[i].dims[cu])) : new Set([1]); return (ds.size > 1 || cs.size > 1) && l.every(i => recs[i].amt > 0); }); if (re.length && re.length <= Math.max(5, Object.keys(seen).length * 0.05)) F('INVOICE_REUSED', { sev: 'warn', list: re, rows: [].concat.apply([], re.map(o => seen[o])) });
    }
    { // one question for a column, with both names and what each sold
      const by = {}; alias.forEach(o => { const l = o.forms.map(n => recs.filter(x => x.dims[o.col] === DK.latinDigits(n))); if (l.some(x => !x.length)) return; (by[o.col] = by[o.col] || []).push({ n: o.id, v: o.forms.join(' / '), w: 'alias', forms: o.forms, each: l.map(x => add(x.map(r => r.amt))), rows: l[0].length + l[1].length, sum: add([].concat(l[0], l[1]).map(r => r.amt)), at: [].concat(l[0], l[1]).map(r => at1(r.src.k)) }); });
      Object.keys(by).forEach(i => { const w = by[i].sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum)); asks.push({ id: 'alias:' + cols[i].key, kind: 'alias', column: cols[i].name, role: roles[i], words: w, at: w.length === 1 ? w[0].at : undefined, sum: w.length === 1 ? w[0].sum : undefined, options: [{ v: 'ar' }, { v: 'en' }, { v: 'no' }] }); });
      if (aliased.length) notes.push({ kind: 'aliased', n: aliased.length, list: aliased });
    }
    if (offers.length) F('NAMES', { sev: 'warn', list: offers }); if (merged.length) notes.push({ kind: 'merged', n: merged.length, list: merged });
    if (hiddenN) F('HIDDEN', { sev: 'warn', n: hiddenN, rows: recs.map((x, i) => i).filter(i => rows[recs[i].src.k].hidden) });
    if (Object.keys(used).length) notes.push({ kind: 'converted', to: keepCur, used: used }); if (noCur) notes.push({ kind: 'noCurrency', n: noCur, cur: keepCur });
    if (left.currency) notes.push({ kind: 'currencyOut', n: left.currency, cur: keepCur });
    if (totalRows.length || bare.length - left.bare.length || G.tables.some(t => t.preTotals.length)) notes.push({ kind: 'totals', n: totalRows.length + bare.length - left.bare.length + G.tables.reduce((s, t) => s + t.preTotals.length, 0), ok: okT.length });
    const hn = kind.filter(x => x === 'header').length; if (hn) notes.push({ kind: 'headers', n: hn }); if (loose1.length && !sectOn) notes.push({ kind: 'texts', n: loose1.length, rows: loose1.slice(0, 5).map(k => rows[k].r) });
    if (filledQP) notes.push({ kind: 'filledQP', n: filledQP }); if (useQP) notes.push({ kind: 'qp' });
    const copies = kind.filter(x => x === 'copy').length; if (copies) notes.push({ kind: 'copyOut', n: copies });

    // what was checked, said plainly (instead of a blanket «your data is fine»)
    const C = (k, n, ok) => out.checks.push({ k: k, n: n, ok: ok }), bad = k => !flags.some(f => f.kind === k);
    C('rows', recs.length, true); if (checkedTotals) C('totals', checkedTotals, bad('TOTAL_MISMATCH')); C('dup', recs.length, bad('DUPLICATE_ROW')); if (pos.length >= 5 && !farK.length) C('odd', recs.length, bad('OUTLIER_LOW') && bad('OUTLIER_HIGH') && bad('PRICE_JUMP')); if (arithOn) C('arith', arith.n, bad('ARITHMETIC')); if (out.vatChecked) C('vat', out.vatChecked, bad('VAT')); if (line.length) C('months', new Set(line.map(x => x.ym)).size, !missing.length); if (oi >= 0 && out.invoiceRun) C('invoices', out.invoiceRun, bad('INVOICE_GAP') && bad('INVOICE_REUSED')); if (compared.length) { C('names', compared.reduce((t, x) => t + x.n, 0), !offers.length); out.checks[out.checks.length - 1].cols = compared; }

    const mapping = { roles: roles }; roles.forEach((r, i) => { if (SINGLE.indexOf(r) >= 0) mapping[r] = i; });
    const missingAmount = amt < 0 && !useQP && !asks.some(a => a.id === 'amount' || a.kind === 'spread');
    if (missingAmount) { out.error = 'noAmount'; out.cols = cols; out.roles = roles; out.mapping = mapping; out.signature = headKey; return out; }
    if (!recs.length && !asks.length) { out.error = left.noAmount.length ? 'noReadable' : 'noRows'; out.left = left; out.cols = cols; out.roles = roles; out.mapping = mapping; return out; }
    // how the numbers are written comes first: every other question shows amounts, and may not be needed once this one is answered
    { const first = asks.some(a => a.kind === 'number') ? ['number', 'date', 'flip', 'year', 'dateCol'] : null, later = !first && asks.some(a => a.kind === 'date') ? ['block', 'blocks', 'gap'] : !first && asks.some(a => a.kind === 'copy' || a.kind === 'sheet') ? ['blocks'] : null; if (asks.some(a => !a.soft && a.kind !== 'labels')) for (let i = asks.length - 1; i >= 0; i--) if (asks[i].kind === 'labels') asks.splice(i, 1); /* the names are looked through last, once it is settled which rows are read and how */ if (first || later) for (let i = asks.length - 1; i >= 0; i--) if (first ? first.indexOf(asks[i].kind) < 0 : later.indexOf(asks[i].kind) >= 0) asks.splice(i, 1); }
    out.arith = arith; out.okTotals = okT.length; out.ok = true; out.ready = !asks.some(a => !a.soft); out.recs = recs; out.cols = cols; out.roles = roles; out.mapping = mapping; out.total = total; out.left = left; out.rows = rows; out.kinds = kind; out.nums = nums; out.dates = dates; out.signature = headKey; out.header = cols.map(c => c.name); out.sheets = shs.map(s => ({ file: s.file, name: s.name })); out.many = books1 || shs.length > 1; out.costMode = costMode; out.readAs = { serial: serialN, text: textN };
    out.model = { recs: recs, mapping: mapping, cols: cols, header: out.header, hasDate: di >= 0 && line.length > 0, hasAmount: true, hasQty: qi >= 0, hasCost: ci >= 0 && !!costMode, dailyDates: daily, partial: partial, partialFirst: partialFirst, missing: missing, currency: out.currency, flags: flags, rates: used };
    /* ----- the account of the file: every line that is not blank is counted, or left out for a reason ----- */
    {
      const grp = new Map(), put = (g, k, info, r, sh, v, what, cell) => { const id = k + '|' + (info || ''); if (!grp.has(id)) grp.set(id, { k: k, info: info || null, n: 0, sum: 0, money: false, rows: [] }); const x = grp.get(id); x.n++; if (v !== null && v !== undefined) { x.sum += v; x.money = true; } if (x.rows.length < 300) x.rows.push({ row: r, sheet: sh.name, file: sh.file, side: sh.side || null, v: v === undefined ? null : v, what: what, cell: cell || '' }); }; let all = 0, inN = 0;
      const text = x => x.c.filter(filled).slice(0, 4).map(show).join(' · '), inG = new Map(G.tables.map((t, i) => [t.sheet, i])), byT = new Map(); elsewhere.forEach(g => g.tables.forEach(t => byT.set(t.sheet, { g: g, t: t })));
      const recK = new Set(recs.map(x => x.src.k)), userK = new Set(left.user.map(x => x.src.k)), noAmt = new Set(left.noAmount.map(x => x.k)), brk = new Set(left.broken.map(x => x.k)), bareL = new Set(left.bare.map(x => x.k)), at = new Map(); rows.forEach((r, k) => { let m = at.get(r.sh); if (!m) at.set(r.sh, m = new Map()); if (!m.has(r.r)) m.set(r.r, []); m.get(r.r).push(k); });
      const cat = k => { if (recK.has(k)) return ['in']; if (userK.has(k)) return ['user']; const z = kind[k]; if (z === 'header' || z === 'section' || z === 'note') return ['head']; if (z === 'total') return ['total']; if (z === 'bare') return bareL.has(k) ? ['bare'] : ['total']; if (z !== 'data') return [z, said[k]]; if (noAmt.has(k)) return ['noAmount']; if (brk.has(k)) return ['broken']; if (outBy[k]) return ['word', outBy[k].value]; if (keepCur && rowCur[k] && rowCur[k] !== keepCur) return ['currency', rowCur[k]]; return out.full ? ['trial'] : ['other']; };
      sheets.forEach(sh => sh.rows.forEach(x => {
        if (!x.c.some(filled)) return; all++; const m = at.get(sh), ks = m && m.get(x.r);
        if (ks) { const cs = ks.map(cat); if (cs.some(c => c[0] === 'in')) { inN++; return; } const c = cs[0], v = c[0] === 'head' || c[0] === 'total' ? null : add(ks.map(k => val(k) || 0)); put(null, c[0], c[1], x.r, sh, v, text(x), amt >= 0 && rows[ks[0]].at[amt] >= 0 ? colName(rows[ks[0]].at[amt]) + x.r : ''); return; }
        const e = byT.get(sh); if (e) { const j = e.t.body.findIndex(b => b.r === x.r), gi = j < 0 ? -1 : e.g.u.rows.findIndex(q => q.sh === sh && q.r === x.r); if (j < 0 || (e.g.u.rows[gi] && totalRow(e.g.u.rows[gi]) && e.g.cash >= 0)) { put(null, j < 0 ? 'head' : 'total', null, x.r, sh, null, text(x)); return; } const v = e.g.cash >= 0 && gi >= 0 ? cashNums(e.g)[gi] : null; put(null, 'table:' + (e.g.why || (e.g.cash < 0 ? 'noCash' : 'other')), sheetLabel(e.t), x.r, sh, v, text(x)); return; }
        const t = inG.has(sh) ? G.tables[inG.get(sh)] : null, nums1 = x.c.filter(isNumCell), tx1 = x.c.filter(isText);
        if (t && x.r < t.headRow && nums1.length && tx1.length && !tx1.some(v => has(norm(v), ID_WORD)) && !t.preTotals.some(q => q.r === x.r)) { const v = DK.num(nums1[nums1.length - 1]); if (v !== null && Math.abs(v) < 1e9 && !(Number.isInteger(v) && v > 2014 && v < 2036 && !tx1.some(q => /\d{4} ?[-\/.] ?\d/.test(DK.latinDigits(String(q)))) /* beside «2026-06» it is an amount, not a year */ && t.sheet.rows.filter(z => z.r < t.headRow && z.c.some(isNumCell) && z.c.some(isText)).length < 3)) { put(null, 'above', null, x.r, sh, v, text(x)); return; } }
        put(null, t && t.preTotals.some(q => q.r === x.r) ? 'total' : 'head', null, x.r, sh, null, text(x));
      }));
      const order = ['word', 'meaning', 'block', 'user', 'currency', 'noAmount', 'broken', 'bare', 'copy', 'above', 'summary', 'foreign', 'trial', 'total', 'head'], rank = k => { const i = order.indexOf(k.split(':')[0]); return i < 0 ? 9.5 : i; }; const gs = Array.from(grp.values()); gs.forEach(g => { g.sum = r2(g.sum); }); gs.sort((a, b) => (rank(a.k) > 10) - (rank(b.k) > 10) || Math.abs(b.sum) - Math.abs(a.sum) || rank(a.k) - rank(b.k)); out.ledger = { n: all, counted: { n: inN, sum: total }, groups: gs };
    }
    // how each column's first values were read, for the «how I read your file» card
    cols.forEach((c, i) => { c.role = roles[i]; c.read = []; if (c.virtual) return; const seen = {}; for (let k = 0; k < rows.length && c.read.length < 3; k++) { if (kind[k] !== 'data' || !filled(rows[k].v[i])) continue; const raw = show(rows[k].v[i]); if (seen[raw]) continue; seen[raw] = 1; c.read.push([raw, i === di ? (dates[k] ? ymd(dates[k]) : null) : MEASURE[roles[i]] && nums[i] ? nums[i][k] : raw]); } });
    return out;
  }
  return { GENERIC_CUSTOMER: GENERIC_CUSTOMER, regions: regions, wordKind: wordKind, meaning: meaning, times: times, understand: understand, ROLES: ROLES, numberHeader: numberHeader, wordHits: wordHits, colName: colName, add: add, median: median, near: near, nextYm: nextYm, daysIn: daysIn, ymOf: ymOf, monthNames: monthNames, hijri: hijri };
});
