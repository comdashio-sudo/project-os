/* DASHIO ready-solutions kit. One script shared by every ready solution.
   Pure helpers (numbers, text matching, data sensing) also load in Node for tests:
     const DK = require('../_kit/kit.js');
   Browser-only helpers (language, header, charts, lock, files) need a document.
   Nothing here sends data anywhere: every calculation runs in the visitor's browser. */
(function (root) {
  'use strict';
  var DK = {};
  var hasDoc = typeof document !== 'undefined';
  var STORE_URL = 'https://dashio.tasleemsa.com/products';
  // Served by the DASHIO store itself (/tools/<slug>/): links stay on the same site and the purchase is read from the store's own server.
  var IN_STORE = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && /^\/tools\//.test(location.pathname);
  if (IN_STORE) STORE_URL = '/products';

  /* ---------- numbers ---------- */
  var DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
  function latinDigits(s) { return String(s).replace(/[٠-٩۰-۹]/g, function (d) { return DIGITS[d]; }); }
  /** Reads a number the way people type it: Arabic-Indic digits, ٫ or , as separators, currency words, %, (negatives). */
  function num(v, fallback) {
    if (typeof v === 'number') return isFinite(v) ? v : (fallback === undefined ? 0 : fallback);
    if (v === null || v === undefined) return fallback === undefined ? 0 : fallback;
    var s = latinDigits(v).trim();
    if (!s) return fallback === undefined ? 0 : fallback;
    var neg = /^\(.*\)$/.test(s) || /^-|^−|-$/.test(s);
    s = s.replace(/٬/g, ',').replace(/٫/g, '.').replace(/[^\d.,]/g, '');
    if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) s = s.replace(/,/g, '');
    else if (/,\d{1,2}$/.test(s) && s.split(',').length === 2) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    var n = parseFloat(s);
    if (!isFinite(n)) return fallback === undefined ? 0 : fallback;
    return neg ? -n : n;
  }
  // money to the halala, half up, from the number's decimal form. Math.round(x * 100) / 100 made 4.995 (stored as 4.99499…) into 4.99.
  function r2(x) {
    x = +x || 0; if (!isFinite(x) || x === 0) return x;
    var neg = x < 0, s = Math.abs(x).toPrecision(15);
    if (/e/.test(s)) return (neg ? -1 : 1) * Math.round(Math.abs(x) * 100) / 100;
    var p = s.split('.'), F = (p[1] || '') + '000', n = Number(p[0] + F.slice(0, 2)) + (F.charAt(2) >= '5' ? 1 : 0);
    return (neg ? -1 : 1) * n / 100;
  }
  function fmt(n, dec) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var d = dec === undefined ? (Math.abs(n) >= 1000 ? 0 : (Math.round(n) === n ? 0 : 2)) : dec;
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function compact(n) {
    var a = Math.abs(n), L = DK.lang === 'en';
    if (a >= 1e6) return fmt(n / 1e6, a >= 1e7 ? 0 : 1) + (L ? 'M' : ' مليون');
    if (a >= 1e4) return fmt(n / 1e3, 0) + (L ? 'K' : ' ألف');
    return Math.round(n) === n ? fmt(n) : fmt(n, a < 10 ? 1 : 0);
  }
  function money(n, dec) { return DK.lang === 'en' ? 'SAR ' + fmt(n, dec) : fmt(n, dec) + ' ر.س'; }
  function pct(x, dec) { return isFinite(x) ? fmt(x * 100, dec === undefined ? (Math.abs(x) < 0.1 ? 1 : 0) : dec) + '%' : '—'; }
  DK.num = num; DK.r2 = r2; DK.fmt = fmt; DK.money = money; DK.pct = pct; DK.compact = compact; DK.latinDigits = latinDigits;

  /* ---------- Arabic-aware text matching ---------- */
  /** Folds Arabic spelling variants so "الأرز" ≈ "ارز" and "شاي أخضر" ≈ "شاى اخضر". */
  function norm(s) {
    return latinDigits(String(s || '')).toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')       // harakat and tatweel
      .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(^|\s)ال(?=\p{L}{2,})/gu, '$1')
      .replace(/\s+/g, ' ').trim();
  }
  function grams(s) { var t = ' ' + norm(s) + ' ', g = {}; for (var i = 0; i < t.length - 1; i++) g[t.substr(i, 2)] = (g[t.substr(i, 2)] || 0) + 1; return g; }
  /** Similarity 0..1 between two labels (bigram Dice on folded text, plus a bonus for shared numbers like sizes). */
  function similar(a, b) {
    var na = norm(a), nb = norm(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    var ga = grams(a), gb = grams(b), inter = 0, ta = 0, tb = 0, k;
    for (k in ga) { ta += ga[k]; if (gb[k]) inter += Math.min(ga[k], gb[k]); }
    for (k in gb) tb += gb[k];
    var dice = 2 * inter / (ta + tb);
    var numsA = (na.match(/\d+(\.\d+)?/g) || []).join(','), numsB = (nb.match(/\d+(\.\d+)?/g) || []).join(',');
    if (numsA && numsB && numsA !== numsB) dice *= 0.7; // "pipe 20mm" is not "pipe 25mm"
    if (na.indexOf(nb) >= 0 || nb.indexOf(na) >= 0) dice = Math.max(dice, 0.82);
    return Math.min(1, dice);
  }
  DK.norm = norm; DK.similar = similar;

  /* ---------- data sensing: understand any table ---------- */
  var ROLE_WORDS = {
    date: ['date', 'day', 'month', 'time', 'period', 'تاريخ', 'التاريخ', 'يوم', 'شهر', 'الشهر', 'الفتره', 'وقت'],
    amount: ['amount', 'total', 'sales', 'revenue', 'value', 'net', 'مبلغ', 'المبلغ', 'اجمالي', 'الاجمالي', 'مبيعات', 'المبيعات', 'ايراد', 'الايرادات', 'قيمه', 'القيمه', 'صافي'],
    cost: ['cost', 'expense', 'cogs', 'تكلفه', 'التكلفه', 'مصروف', 'المصروفات', 'كلفه'],
    qty: ['qty', 'quantity', 'units', 'count', 'pcs', 'كميه', 'الكميه', 'عدد', 'العدد', 'وحدات', 'حبه'],
    price: ['price', 'unit price', 'rate', 'سعر', 'السعر', 'سعر الوحده', 'فئه'],
    product: ['product', 'item', 'sku', 'service', 'description', 'منتج', 'المنتج', 'صنف', 'الصنف', 'خدمه', 'البند', 'بند', 'الوصف', 'اسم المنتج'],
    category: ['category', 'type', 'group', 'class', 'segment', 'فئه', 'الفئه', 'تصنيف', 'التصنيف', 'نوع', 'النوع', 'مجموعه', 'قسم', 'القسم'],
    customer: ['customer', 'client', 'buyer', 'account', 'عميل', 'العميل', 'زبون', 'الزبون', 'المشتري'],
    branch: ['branch', 'store', 'location', 'region', 'city', 'channel', 'فرع', 'الفرع', 'منطقه', 'المنطقه', 'مدينه', 'المدينه', 'قناه', 'المتجر'],
    person: ['employee', 'salesperson', 'rep', 'agent', 'staff', 'موظف', 'الموظف', 'مندوب', 'المندوب', 'البائع'],
    status: ['status', 'state', 'حاله', 'الحاله', 'وضع']
  };
  function roleOf(name) {
    var n = ' ' + norm(name) + ' ', best = null, bestLen = 0;
    Object.keys(ROLE_WORDS).forEach(function (role) {
      ROLE_WORDS[role].forEach(function (w) {
        var nw = norm(w);
        if (nw && (n.indexOf(' ' + nw + ' ') >= 0 || n.trim() === nw) && nw.length > bestLen) { best = role; bestLen = nw.length; }
      });
    });
    return best;
  }
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'اغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
  /** Reads a date from a cell: Excel serial, ISO, d/m/y, or "Mar 2026" / "مارس 2026". Returns a Date at local noon, or null. */
  function toDate(v) {
    if (v instanceof Date) return isNaN(v) ? null : v;
    if (typeof v === 'number') {
      if (v > 20000 && v < 80000) { var d0 = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return new Date(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate(), 12); }
      return null;
    }
    var s = latinDigits(String(v || '')).trim();
    if (!s || s.length > 30) return null;
    var m = s.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?/);
    if (m) return mk(+m[1], +m[2], m[3] ? +m[3] : 1);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
    if (m) { var y = +m[3]; if (y < 100) y += 2000; var a = +m[1], b = +m[2]; return a > 12 ? mk(y, b, a) : (b > 12 ? mk(y, a, b) : mk(y, b, a)); }
    var n = norm(s), mon = null, yr = null;
    Object.keys(MONTHS).forEach(function (k) { if (n.indexOf(norm(k)) >= 0) mon = MONTHS[k]; });
    var ym = n.match(/\b(20\d{2}|19\d{2})\b/); if (ym) yr = +ym[1];
    if (mon && yr) return mk(yr, mon, 1);
    return null;
    function mk(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null; return new Date(y, mo - 1, d, 12); }
  }
  DK.toDate = toDate;
  function isNumeric(v) { if (typeof v === 'number') return isFinite(v); var s = latinDigits(String(v || '')).trim(); return /^[-−(]?\s*(SAR|ر\.?س|\$|SR)?\s*[\d,٬.٫]+\s*(SAR|ر\.?س|ريال|%|SR)?\s*\)?-?$/i.test(s) && /\d/.test(s); }

  /** Finds the header row, names and types every column, and guesses what each column means (date, amount, product…).
      rows: array of arrays (first sheet as read). Returns {header, rows, cols:[{i,name,type,role,unique,filled,sum,min,max}]} */
  function sense(rows) {
    rows = (rows || []).filter(function (r) { return r && r.some(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }); });
    if (!rows.length) return { header: [], rows: [], cols: [] };
    var hi = 0;
    for (var i = 0; i < Math.min(rows.length, 8); i++) {
      var texts = rows[i].filter(function (c) { return c !== null && c !== undefined && String(c).trim() !== '' && !isNumeric(c) && !toDate(c); }).length;
      var filled = rows[i].filter(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }).length;
      if (filled >= 2 && texts / filled >= 0.6) { hi = i; break; }
    }
    var width = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var header = []; for (var c = 0; c < width; c++) { var h = rows[hi][c]; header.push(h === null || h === undefined || String(h).trim() === '' ? (DK.lang === 'en' ? 'Column ' : 'عمود ') + (c + 1) : String(h).trim()); }
    var body = rows.slice(hi + 1).filter(function (r) { var t = norm(r.join(' ')); return !/^(total|grand total|الاجمالي|اجمالي|المجموع)( |$)/.test(t); });
    var cols = header.map(function (name, ci) {
      var vals = body.map(function (r) { return r[ci]; }).filter(function (v) { return v !== null && v !== undefined && String(v).trim() !== ''; });
      var nN = 0, nD = 0, nP = 0, set = {}, sum = 0, min = Infinity, max = -Infinity;
      vals.forEach(function (v) {
        set[String(v)] = 1;
        if (toDate(v) && !(typeof v === 'number' && !/date|تاريخ|يوم|شهر/i.test(norm(name)) && !(v > 30000 && v < 60000))) nD++;
        else if (isNumeric(v)) { nN++; var x = num(v); sum += x; if (x < min) min = x; if (x > max) max = x; if (/%/.test(String(v))) nP++; }
      });
      var n = vals.length || 1, unique = Object.keys(set).length, role = roleOf(name), type = 'text';
      if (nD / n >= 0.8) type = 'date';
      else if (nN / n >= 0.8) type = nP / n > 0.5 ? 'percent' : 'number';
      else if (unique <= Math.max(12, n * 0.5)) type = 'category';
      if (type === 'number' && (role === 'date')) role = null;
      if (type === 'date') role = 'date';
      if (type !== 'number' && (role === 'amount' || role === 'cost' || role === 'qty' || role === 'price')) role = type === 'category' ? null : role;
      if ((type === 'text' || type === 'category') && !role && unique === n && n > 5) role = 'id';
      return { i: ci, name: name, type: type, role: role, unique: unique, filled: vals.length, sum: sum, min: isFinite(min) ? min : 0, max: isFinite(max) ? max : 0 };
    });
    // the main money column: an "amount" role, else the numeric column with the largest total
    var nums = cols.filter(function (c) { return c.type === 'number'; });
    if (!cols.some(function (c) { return c.role === 'amount'; }) && nums.length) {
      var cand = nums.filter(function (c) { return !c.role || c.role === 'price'; }).sort(function (a, b) { return b.sum - a.sum; })[0];
      if (cand && cand.role !== 'price') cand.role = 'amount';
    }
    return { header: header, rows: body, cols: cols };
  }
  DK.sense = sense; DK.roleOf = roleOf; DK.isNumeric = isNumeric;
  /** Groups rows by a column and sums another. Returns [{key,value,count}] sorted by value, largest first. */
  DK.groupSum = function (rows, keyIdx, valIdx) {
    var m = {};
    rows.forEach(function (r) { var k = String(r[keyIdx] === undefined || r[keyIdx] === null || r[keyIdx] === '' ? '—' : r[keyIdx]).trim(); if (!m[k]) m[k] = { key: k, value: 0, count: 0 }; m[k].value += valIdx === null || valIdx === undefined ? 1 : num(r[valIdx]); m[k].count++; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.value - a.value; });
  };
  /** Monthly series from a date column and a value column: [{key:'2026-03', date, value}] in time order. */
  DK.byMonth = function (rows, dateIdx, valIdx) {
    var m = {};
    rows.forEach(function (r) { var d = toDate(r[dateIdx]); if (!d) return; var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); if (!m[k]) m[k] = { key: k, date: new Date(d.getFullYear(), d.getMonth(), 1, 12), value: 0, count: 0 }; m[k].value += valIdx === null || valIdx === undefined ? 1 : num(r[valIdx]); m[k].count++; });
    return Object.keys(m).sort().map(function (k) { return m[k]; });
  };
  DK.monthName = function (d, short) {
    var ar = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    var en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m = (d instanceof Date ? d : toDate(d)); if (!m) return '';
    return (DK.lang === 'en' ? en : ar)[m.getMonth()] + (short ? '' : ' ' + m.getFullYear());
  };
  /** Least-squares trend of a series of numbers: {slope, growth (last vs first fitted, as a share)}. */
  DK.trend = function (ys) {
    var n = ys.length; if (n < 2) return { slope: 0, growth: 0 };
    var sx = 0, sy = 0, sxy = 0, sxx = 0;
    ys.forEach(function (y, x) { sx += x; sy += y; sxy += x * y; sxx += x * x; });
    var slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), icpt = (sy - slope * sx) / n;
    var first = icpt, last = icpt + slope * (n - 1);
    return { slope: slope, growth: first ? (last - first) / Math.abs(first) : 0 };
  };
  /** Values far from the rest (robust z-score on median absolute deviation). Returns indexes. */
  DK.outliers = function (ys, k) {
    var s = ys.slice().sort(function (a, b) { return a - b; }), med = s[Math.floor(s.length / 2)];
    var dev = ys.map(function (y) { return Math.abs(y - med); }).sort(function (a, b) { return a - b; }), mad = dev[Math.floor(dev.length / 2)] || 0;
    if (!mad) return [];
    return ys.map(function (y, i) { return Math.abs(y - med) / (1.4826 * mad) > (k || 3.5) ? i : -1; }).filter(function (i) { return i >= 0; });
  };

  if (typeof module !== 'undefined' && module.exports && !hasDoc) { DK.lang = 'ar'; module.exports = DK; return; }

  /* ---------- browser: language ---------- */
  var dict = { ar: {}, en: {} }, product = null;
  DK.lang = 'ar';
  try { var saved = localStorage.getItem('dk-lang'); if (saved === 'en' || saved === 'ar') DK.lang = saved; } catch (e) { }
  try { var q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ar') DK.lang = q; } catch (e) { }
  var BASE = {
    ar: { back: 'رجوع للمتجر', backShort: 'المتجر', lang: 'English', langAria: 'Switch to English', buy: 'النسخة الكاملة', trial: 'تجربة مجانية', ready: 'جاهز', dev: 'قيد التطوير',
      sample: 'بيانات تجريبية للتوضيح', gateTitle: 'هذه من مزايا النسخة الكاملة', gateLead: 'أنت الآن في التجربة المجانية. جرّب كل شيء على البيانات التجريبية، وعند الشراء تُفتح لك:',
      gatePay: 'السعر لمرة واحدة وطريقة الدفع في صفحة المنتج. بعد تأكيد الدفع سجّل الدخول بالبريد الذي اشتريت به، فتُفتح النسخة الكاملة هنا.', gateGo: 'اطلب النسخة الكاملة', gateLeadOpen: 'الأداة اليوم على مثال جاهز. وفي النسخة الكاملة:', gatePayOpen: 'نراجع دقة الأداة على ملفات أكثر قبل أن نفتحها. اترك رقمك في صفحة المنتج ونخبرك.', gateGoOpen: 'اترك رقمك', gateStay: 'أكمل التجربة',
      footA: 'من DASHIO · حلول رقمية جاهزة', footB: 'الحساب يجري في متصفحك ولا تُرسل بياناتك إلى أي جهة.', copied: 'نُسخ', copyFail: 'تعذّر النسخ، حدّد النص وانسخه يدوياً',
      thinking: 'يقرأ البيانات…', read: 'قراءة DASHIO', readSub: 'تحليل آلي داخل متصفحك', s1: 'قراءة', s2: 'فهم', s3: 'مقارنة', s4: 'توصية',
      fileBad: 'لم أستطع قراءة هذا الملف. جرّب Excel ‏(xlsx) أو CSV.', fileBig: 'الملف أكبر من 15 ميجابايت.', ownLimit: function (n) { return 'التجربة تحلل أول ' + n + ' صفاً من ملفك. النسخة الكاملة تحلل الملف كله.'; } },
    en: { back: 'Back to the store', backShort: 'Store', lang: 'العربية', langAria: 'التبديل إلى العربية', buy: 'Full version', trial: 'Free trial', ready: 'Ready', dev: 'In development',
      sample: 'Sample data for illustration', gateTitle: 'This is part of the full version', gateLead: 'You are in the free trial. Try everything on the sample data; buying unlocks:',
      gatePay: 'The one-time price and how to pay are on the product page. Once the payment is confirmed, sign in with the e-mail you bought with and the full version opens here.', gateGo: 'Ask for the full version', gateLeadOpen: 'Today the tool runs on a ready example. The full version has:', gatePayOpen: 'We are checking its accuracy on more files before we open it. Leave your number on the product page and we will tell you.', gateGoOpen: 'Leave your number', gateStay: 'Keep trying',
      footA: 'By DASHIO · ready digital solutions', footB: 'Everything is calculated in your browser; your data is not sent anywhere.', copied: 'Copied', copyFail: 'Copy failed. Select the text and copy it by hand',
      thinking: 'Reading the data…', read: 'DASHIO reading', readSub: 'Automatic analysis in your browser', s1: 'Read', s2: 'Understand', s3: 'Compare', s4: 'Recommend',
      fileBad: 'I could not read this file. Try Excel (xlsx) or CSV.', fileBig: 'The file is larger than 15 MB.', ownLimit: function (n) { return 'The trial analyses the first ' + n + ' rows of your file. The full version analyses all of it.'; } }
  };
  function t(key) {
    var args = Array.prototype.slice.call(arguments, 1);
    var v = (dict[DK.lang] && dict[DK.lang][key]) !== undefined ? dict[DK.lang][key] : (BASE[DK.lang][key] !== undefined ? BASE[DK.lang][key] : (dict.ar[key] !== undefined ? dict.ar[key] : key));
    return typeof v === 'function' ? v.apply(null, args) : v;
  }
  DK.t = t;
  function applyLang() {
    var h = document.documentElement; h.lang = DK.lang; h.dir = DK.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    document.querySelectorAll('[data-t-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-t-ph'))); });
    document.querySelectorAll('[data-t-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-t-aria'))); });
    document.querySelectorAll('[data-t-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-t-html')); }); // only for fixed strings written in the dictionaries
    if (product) document.title = product.name[DK.lang] + ' · DASHIO';
    var lb = document.getElementById('dk-lang'); if (lb) { lb.textContent = t('lang'); lb.setAttribute('aria-label', t('langAria')); }
  }
  DK.setLang = function (l) { DK.lang = l; try { localStorage.setItem('dk-lang', l); } catch (e) { } applyLang(); document.dispatchEvent(new CustomEvent('dk:lang', { detail: l })); };

  /* ---------- browser: DOM helpers ---------- */
  DK.esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  DK.$ = function (s, r) { return (r || document).querySelector(s); };
  DK.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var toastTimer;
  DK.toast = function (msg) {
    var el = document.getElementById('dk-toast'); if (!el) return;
    el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  };
  DK.copy = function (text) {
    function ok() { DK.toast(t('copied')); }
    function fallback() { try { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var done = document.execCommand('copy'); ta.remove(); done ? ok() : DK.toast(t('copyFail')); } catch (e) { DK.toast(t('copyFail')); } }
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback(); } catch (e) { fallback(); }
  };
  DK.save = function (key, val) { try { localStorage.setItem('dk-' + product.slug + '-' + key, JSON.stringify(val)); } catch (e) { } };
  DK.load = function (key, def) { try { var v = localStorage.getItem('dk-' + product.slug + '-' + key); return v ? JSON.parse(v) : def; } catch (e) { return def; } };

  /* ---------- browser: the full-version lock ---------- */
  /** True when this visitor bought the product. The store sets window.DASHIO_ENTITLEMENT = {slug:true} after the server confirms payment.
      There is no client-side bypass: a preview build is always the trial. */
  DK.entitled = function () { try { return !!(root.DASHIO_ENTITLEMENT && root.DASHIO_ENTITLEMENT[product.slug] === true); } catch (e) { return false; } };
  /** Call before a full-version action. Returns true to go ahead, or shows the purchase sheet and returns false. */
  DK.gate = function (featureKey) {
    if (DK.entitled()) { tellFirstUse(); return true; }
    var m = document.getElementById('dk-modal'); if (!m) return false;
    var shut = document.documentElement.getAttribute('data-own') === 'closed' || Boolean(product.notSold); // closed to the buyer's own data, or open for a trial only: nothing to buy today
    var feats = (product.full && product.full[DK.lang]) || [];
    m.querySelector('h2').textContent = t('gateTitle');
    m.querySelector('[data-lead]').textContent = (featureKey ? t(featureKey) + ' · ' : '') + (product.notSold ? product.notSold.lead[DK.lang] : t(shut ? 'gateLeadOpen' : 'gateLead'));
    m.querySelector('ul').innerHTML = feats.map(function (f) { return '<li>' + DK.esc(f) + '</li>'; }).join('');
    m.querySelector('.pay').textContent = product.notSold ? product.notSold.pay[DK.lang] : t(shut ? 'gatePayOpen' : 'gatePay');
    var go = m.querySelector('[data-go]'); go.textContent = t(shut ? 'gateGoOpen' : 'gateGo'); go.href = IN_STORE ? STORE_URL + '/' + encodeURIComponent(product.slug) + (shut ? '#lead' : '#buy') : STORE_URL + '?interest=' + encodeURIComponent(product.slug);
    if (IN_STORE) go.removeAttribute('target');
    m.querySelector('[data-stay]').textContent = t('gateStay');
    m.hidden = false; lastFocus = document.activeElement; m.querySelector('[data-stay]').focus();
    return false;
  };
  /** The full version's first action on this page tells the store's server once (productTrials.usedFullVersion): the store's refund rule is 7 days only
      if nothing was used. Fire and forget: it never waits, and a failure changes nothing for the buyer. */
  var toldFirstUse = false;
  function tellFirstUse() {
    if (toldFirstUse || !IN_STORE) return; toldFirstUse = true;
    try {
      var code = product.code || product.slug.toUpperCase().replace(/-/g, '_');
      fetch('/api/trpc/productTrials.usedFullVersion', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ json: { product: code } }) }).catch(function () { });
    } catch (e) { }
  }
  var lastFocus = null;
  function closeModal() { var m = document.getElementById('dk-modal'); if (m && !m.hidden) { m.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); } }

  /* ---------- browser: files ---------- */
  // SheetJS (vendor/xlsx.full.min.js, 860 KB) is asked for only when a file is read or written, or once the page has been idle for a few seconds, never
  // before the page is drawn (owner 2026-12-23, «in the blink of an eye»: loaded in the head it held the page's first paint and its main thread).
  var kitSrc = root.document && root.document.currentScript ? root.document.currentScript.src : '';
  var xlsxLoading = null;
  DK.needXlsx = function () {
    if (root.XLSX) return Promise.resolve(root.XLSX);
    if (!xlsxLoading) xlsxLoading = new Promise(function (resolve, reject) {
      var s = root.document.createElement('script');
      s.src = kitSrc ? new URL('vendor/xlsx.full.min.js', kitSrc).href : '../kit/vendor/xlsx.full.min.js';
      s.onload = function () { root.XLSX ? resolve(root.XLSX) : reject(new Error('xlsx')); };
      s.onerror = function () { xlsxLoading = null; reject(new Error('xlsx')); };
      root.document.head.appendChild(s);
    });
    return xlsxLoading;
  };
  if (root.document && root.addEventListener) root.addEventListener('load', function () { setTimeout(function () { (root.requestIdleCallback || function (f) { f(); })(function () { DK.needXlsx().catch(function () {}); }); }, 3000); });
  /** Reads an Excel or CSV file into {name, sheets:[{name, rows}]} using SheetJS (vendor/xlsx.full.min.js). */
  DK.readFile = function (file) {
    if (file && file.size <= 15 * 1024 * 1024 && !root.XLSX && root.document) return DK.needXlsx().then(function () { return DK.readFile(file); }, function () { throw new Error(t('fileBad')); });
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('none'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error(t('fileBig')));
      if (!root.XLSX) return reject(new Error(t('fileBad')));
      var isText = /\.(csv|txt|tsv)$/i.test(file.name);
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error(t('fileBad'))); };
      fr.onload = function () {
        try {
          var wb = isText ? root.XLSX.read(String(fr.result).replace(/^\uFEFF/, ''), { type: 'string', raw: false, cellDates: false })
            : root.XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: false });
          resolve({ name: file.name, sheets: wb.SheetNames.map(function (n) { return { name: n, rows: root.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: false }) }; }) });
        } catch (e) { reject(new Error(t('fileBad'))); }
      };
      isText ? fr.readAsText(file, 'utf-8') : fr.readAsArrayBuffer(file);
    });
  };
  /** Wires a .drop element (with an <input type=file> inside) to a handler(file). */
  DK.dropzone = function (el, onFile) {
    var input = el.querySelector('input[type=file]');
    el.addEventListener('click', function (e) { if (e.target !== input) input.click(); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { if (input.files[0]) onFile(input.files[0]); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.remove('over'); }); });
    el.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) onFile(f); });
  };
  /** Full version only: saves sheets as an .xlsx file. sheets: [{name, rows: array of arrays, cols: widths when given}] */
  DK.exportXlsx = function (filename, sheets) {
    if (!root.XLSX && root.document) return DK.needXlsx().then(function () { DK.exportXlsx(filename, sheets); });
    var wb = root.XLSX.utils.book_new(), EXP = root.DASHIO_EXPERIMENTAL;
    if (EXP) { root.XLSX.utils.book_append_sheet(wb, root.XLSX.utils.aoa_to_sheet([[EXP.ar], [EXP.en]]), 'تجريبي'); filename = 'EXPERIMENTAL-' + filename; }
    sheets.forEach(function (s) { var ws = root.XLSX.utils.aoa_to_sheet(s.rows); if (DK.lang === 'ar') ws['!views'] = [{ RTL: true }]; if (s.cols) ws['!cols'] = s.cols; root.XLSX.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31)); });
    if (DK.lang === 'ar') wb.Workbook = { Views: [{ RTL: true }] };
    root.XLSX.writeFile(wb, filename);
  };
  DK.downloadBlob = function (filename, blob) {
    // the tools hand over documents written as a page (.doc): the notice is its first line (server/experimentalExport.ts does the same for the server's files)
    var EXP = root.DASHIO_EXPERIMENTAL;
    if (EXP && !/^EXPERIMENTAL-/.test(filename)) { blob.text().then(function (text) { var line = '<p style="color:#B45309;font-size:16pt;font-weight:bold">' + EXP.ar + ' | ' + EXP.en + '</p>'; DK.downloadBlob('EXPERIMENTAL-' + filename, new Blob(['\ufeff', /<body[^>]*>/i.test(text) ? text.replace(/<body[^>]*>/i, function (tag) { return tag + line; }) : line + text], { type: blob.type })); }); return; }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };

  /* ---------- browser: charts (inline SVG, drawn at the element's width) ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function observe(holder, draw) { draw(); if (root.ResizeObserver) { if (holder._dkRo) holder._dkRo.disconnect(); var w0 = holder.clientWidth; var ro = new ResizeObserver(function () { if (Math.abs(holder.clientWidth - w0) > 4) { w0 = holder.clientWidth; draw(); } }); ro.observe(holder); holder._dkRo = ro; } }
  /** Line (or area) chart. series: [{label, values:[number]}], labels: [string]. Optional second dashed series (e.g. forecast). */
  DK.lineChart = function (holder, labels, series, opts) {
    opts = opts || {};
    observe(holder, function () {
      holder.innerHTML = '';
      var W = Math.max(holder.clientWidth || 600, 260), H = opts.height || 220, padL = 54, padR = 12, padT = 12, padB = 28;
      var all = []; series.forEach(function (s) { s.values.forEach(function (v) { if (v !== null && isFinite(v)) all.push(v); }); });
      var mn = Math.min(0, Math.min.apply(null, all.concat([0]))), mx = niceMax(Math.max.apply(null, all.concat([1])));
      if (mn < 0) mn = -niceMax(-mn);
      var rtl = DK.lang === 'ar', n = labels.length;
      function X(i) { var x = padL + (n <= 1 ? 0 : i * (W - padL - padR) / (n - 1)); return rtl ? W - x : x; }
      function Y(v) { return padT + (mx - v) * (H - padT - padB) / ((mx - mn) || 1); }
      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'chart', role: 'img', 'aria-label': opts.aria || '' });
      var defs = svgEl('defs', {}), g = svgEl('linearGradient', { id: 'dkfade', x1: 0, y1: 0, x2: 0, y2: 1 });
      g.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#2ED3C6', 'stop-opacity': '.35' })); g.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#2ED3C6', 'stop-opacity': '0' }));
      defs.appendChild(g); svg.appendChild(defs);
      for (var k = 0; k <= 4; k++) {
        var v = mn + (mx - mn) * k / 4, y = Y(v);
        svg.appendChild(svgEl('line', { x1: rtl ? padR : padL, x2: rtl ? W - padL : W - padR, y1: y, y2: y, class: v === 0 ? 'zero' : 'grid' }));
        var tx = svgEl('text', { x: rtl ? W - 6 : 6, y: y + 4, 'text-anchor': rtl ? 'end' : 'start' }); tx.textContent = compact(v); svg.appendChild(tx);
      }
      var step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - padL) / 70))));
      labels.forEach(function (l, i) { if (i % step && i !== n - 1) return; var tx = svgEl('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }); tx.textContent = l; svg.appendChild(tx); });
      series.forEach(function (s, si) {
        var pts = s.values.map(function (v, i) { return v === null || !isFinite(v) ? null : [X(i), Y(v)]; });
        var d = '', started = false; pts.forEach(function (p) { if (!p) { started = false; return; } d += (started ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); started = true; });
        if (si === 0 && opts.area !== false) { var first = pts.filter(Boolean)[0], last = pts.filter(Boolean).slice(-1)[0]; if (first) svg.appendChild(svgEl('path', { d: d + 'L' + last[0] + ' ' + Y(Math.max(mn, 0)) + 'L' + first[0] + ' ' + Y(Math.max(mn, 0)) + 'Z', class: 'area' })); }
        svg.appendChild(svgEl('path', { d: d, class: s.dashed ? 'ln2' : 'ln', style: s.color ? 'stroke:' + s.color : '' }));
        if (opts.dots !== false) pts.forEach(function (p, i) { if (p && (i === pts.length - 1 || (opts.mark && opts.mark.indexOf(i) >= 0))) svg.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: opts.mark && opts.mark.indexOf(i) >= 0 ? 5 : 3.5, fill: opts.mark && opts.mark.indexOf(i) >= 0 ? '#FF7A7A' : (s.color || '#2ED3C6') })); });
      });
      holder.appendChild(svg);
    });
  };
  /** Horizontal bar list as HTML rows (wraps text, works in RTL). items: [{label, value, tone:'on'|'bad'|''}] */
  DK.barList = function (ul, items, fmtFn) {
    var mx = Math.max.apply(null, items.map(function (i) { return Math.abs(i.value); }).concat([1]));
    ul.classList.add('bars');
    ul.innerHTML = items.map(function (i) {
      return '<li class="' + (i.tone || '') + '"><span>' + DK.esc(i.label) + '</span><span class="t"><i style="width:' + (Math.abs(i.value) / mx * 100).toFixed(1) + '%"></i></span><span class="v">' + DK.esc((fmtFn || fmt)(i.value)) + '</span></li>';
    }).join('');
  };
  /** Vertical bar chart for a short series (months, categories). */
  DK.barChart = function (holder, labels, values, opts) {
    opts = opts || {};
    observe(holder, function () {
      holder.innerHTML = '';
      var W = Math.max(holder.clientWidth || 600, 260), H = opts.height || 220, padL = 54, padR = 10, padT = 12, padB = 28, n = values.length;
      var mx = niceMax(Math.max.apply(null, values.map(Math.abs).concat([1]))), mn = Math.min.apply(null, values.concat([0])) < 0 ? -mx : 0;
      var rtl = DK.lang === 'ar', bw = (W - padL - padR) / Math.max(n, 1);
      function Y(v) { return padT + (mx - v) * (H - padT - padB) / ((mx - mn) || 1); }
      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'chart', role: 'img', 'aria-label': opts.aria || '' });
      for (var k = 0; k <= 4; k++) { var v = mn + (mx - mn) * k / 4, y = Y(v); svg.appendChild(svgEl('line', { x1: rtl ? padR : padL, x2: rtl ? W - padL : W - padR, y1: y, y2: y, class: v === 0 ? 'zero' : 'grid' })); var tx = svgEl('text', { x: rtl ? W - 6 : 6, y: y + 4, 'text-anchor': rtl ? 'end' : 'start' }); tx.textContent = compact(v); svg.appendChild(tx); }
      var step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - padL) / 64))));
      values.forEach(function (v, i) {
        var x0 = padL + i * bw + bw * 0.18, x = rtl ? W - x0 - bw * 0.64 : x0, y = Y(Math.max(v, 0)), h = Math.abs(Y(v) - Y(0));
        var tone = opts.tones ? opts.tones[i] : (v < 0 ? 'bad' : (opts.highlight === i ? 'on' : ''));
        svg.appendChild(svgEl('rect', { x: x, y: v < 0 ? Y(0) : y, width: bw * 0.64, height: Math.max(h, 1), rx: 4, class: 'bar ' + (tone || '') }));
        if (i % step === 0 || i === n - 1) { var tx = svgEl('text', { x: x + bw * 0.32, y: H - 8, 'text-anchor': 'middle' }); tx.textContent = labels[i]; svg.appendChild(tx); }
      });
      holder.appendChild(svg);
    });
  };
  /** Donut of shares. parts: [{label, value, color}] */
  DK.donut = function (holder, parts, centerText) {
    var tot = parts.reduce(function (s, p) { return s + Math.max(p.value, 0); }, 0) || 1, R = 70, r = 46, cx = 80, cy = 80, a0 = -Math.PI / 2;
    var svg = svgEl('svg', { viewBox: '0 0 160 160', width: 160, height: 160, class: 'chart', role: 'img' });
    parts.forEach(function (p) {
      var a1 = a0 + 2 * Math.PI * Math.max(p.value, 0) / tot; if (a1 - a0 >= 2 * Math.PI - 1e-6) a1 = a0 + 2 * Math.PI - 1e-4;
      var large = a1 - a0 > Math.PI ? 1 : 0, pt = function (rad, a) { return (cx + rad * Math.cos(a)).toFixed(2) + ' ' + (cy + rad * Math.sin(a)).toFixed(2); };
      svg.appendChild(svgEl('path', { d: 'M' + pt(R, a0) + 'A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + pt(R, a1) + 'L' + pt(r, a1) + 'A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + pt(r, a0) + 'Z', fill: p.color }));
      a0 = a1;
    });
    if (centerText) { var tx = svgEl('text', { x: cx, y: cy + 6, 'text-anchor': 'middle', class: 'lbl', style: 'font-size:18px;font-weight:700' }); tx.textContent = centerText; svg.appendChild(tx); }
    holder.innerHTML = ''; holder.appendChild(svg);
  };
  DK.PALETTE = ['#2ED3C6', '#7FB2FF', '#FFC857', '#4E7BA6', '#B8E986', '#FF9F7A', '#9DB3C8', '#5AE0A8'];

  /* ---------- browser: the smart reading panel ---------- */
  /** Renders the analysis: summary sentence + insights [{tone:'good'|'warn'|'bad'|'info', title, body, action}].
      Shows the read → understand → compare → recommend steps briefly so the visitor sees the work being done. */
  DK.analyst = function (holder, result, opts) {
    opts = opts || {};
    var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var instant = reduce || opts.instant || holder._dkShown;
    holder.classList.add('dk-ai');
    holder.innerHTML = '<div class="dk-ai-h"><span class="orb" aria-hidden="true"></span><h2>' + DK.esc(opts.title || t('read')) + '</h2><small>' + DK.esc(t('readSub')) + '</small></div>' +
      '<ul class="dk-steps" aria-hidden="true">' + ['s1', 's2', 's3', 's4'].map(function (s) { return '<li>' + DK.esc(t(s)) + '</li>'; }).join('') + '</ul>' +
      '<p class="dk-summary" aria-live="polite"></p><ul class="dk-ins"></ul>';
    var steps = holder.querySelectorAll('.dk-steps li'), sum = holder.querySelector('.dk-summary'), list = holder.querySelector('.dk-ins');
    function paint() {
      steps.forEach(function (s) { s.classList.add('done'); });
      holder.classList.remove('thinking');
      sum.textContent = result.summary || '';
      list.innerHTML = (result.insights || []).map(function (i, k) {
        return '<li class="' + DK.esc(i.tone || 'info') + '" style="animation-delay:' + (instant ? 0 : k * 90) + 'ms"><span class="dot" aria-hidden="true"></span><b>' + DK.esc(i.title) + '</b>' +
          (i.body ? '<p>' + DK.esc(i.body) + '</p>' : '') + (i.action ? '<span class="act">' + DK.esc(i.action) + '</span>' : '') + '</li>';
      }).join('');
    }
    if (instant) { paint(); return; }
    holder.classList.add('thinking'); sum.textContent = t('thinking');
    var k = 0; var iv = setInterval(function () { if (k < steps.length) steps[k++].classList.add('done'); else { clearInterval(iv); paint(); holder._dkShown = true; } }, 260);
  };

  /* ---------- browser: page frame ---------- */
  var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#123A63"/><path d="M19 15h11a17 17 0 0 1 0 34H19z" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><rect x="35" y="37" width="15" height="6" rx="3" fill="#2ED3C6"/></svg>';
  /** Sets up a product page. p = {slug, name:{ar,en}, tagline:{ar,en}, status:'trial'|'ready'|'dev', full:{ar:[…],en:[…]}}, d = {ar:{…}, en:{…}} */
  DK.init = function (p, d) {
    product = p; dict = d || dict;
    var top = document.getElementById('dk-top');
    if (top) {
      top.className = 'dk-top';
      // owner 2026-12-23 («لم اعرف كيف اعود للقائمة»): one plain way back to the store, which reopens the list where the buyer left it (storeNav.ts)
      top.innerHTML = '<div class="wrap"><a class="dk-back" href="' + STORE_URL + '" data-dk-back><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="dk-back-long" data-t="back"></span><span class="dk-back-short" data-t="backShort"></span></a><a class="dk-brand" href="' + STORE_URL + '">' + LOGO + '<span><span data-dk-name></span><small data-dk-tag></small></span></a>' +
        '<span class="dk-status" data-s="' + DK.esc(p.status || 'trial') + '" data-dk-status></span>' +
        '<button type="button" class="sm" id="dk-lang"></button>' +
        '<button type="button" class="primary sm lock" id="dk-buy"></button></div>';
      top.querySelector('[data-dk-back]').addEventListener('click', function () { try { sessionStorage.setItem('dashio.store.restore', '1'); } catch (e) { } });
      top.querySelector('#dk-lang').addEventListener('click', function () { DK.setLang(DK.lang === 'ar' ? 'en' : 'ar'); });
      top.querySelector('#dk-buy').addEventListener('click', function () { DK.gate(); });
    }
    var foot = document.getElementById('dk-foot');
    if (foot) { foot.className = 'dk-foot'; foot.innerHTML = '<div class="wrap"><span data-dk-foota></span><span data-dk-footb></span></div>'; }
    if (!document.getElementById('dk-modal')) {
      var m = document.createElement('div'); m.id = 'dk-modal'; m.className = 'dk-modal'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = '<div class="box"><h2></h2><p data-lead class="sub"></p><ul></ul><p class="pay"></p><div class="row"><a class="btn primary" data-go target="_blank" rel="noopener"></a><button type="button" data-stay></button></div></div>';
      m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-stay')) closeModal(); });
      document.body.appendChild(m);
      var ts = document.createElement('div'); ts.id = 'dk-toast'; ts.className = 'dk-toast'; ts.hidden = true; ts.setAttribute('role', 'status'); document.body.appendChild(ts);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    }
    function frame() {
      var q = function (s) { return document.querySelector(s); };
      if (q('[data-dk-name]')) q('[data-dk-name]').textContent = p.name[DK.lang];
      if (q('[data-dk-tag]')) q('[data-dk-tag]').textContent = p.tagline ? p.tagline[DK.lang] : 'DASHIO';
      if (q('[data-dk-status]')) q('[data-dk-status]').textContent = DK.entitled() ? t('ready') : t(p.status === 'dev' ? 'dev' : 'trial');
      if (q('#dk-buy')) { q('#dk-buy').textContent = t('buy'); q('#dk-buy').hidden = DK.entitled(); }
      if (q('[data-dk-foota]')) q('[data-dk-foota]').textContent = t('footA');
      if (q('[data-dk-footb]')) q('[data-dk-footb]').textContent = t('footB');
      DK.$$('[data-sample]').forEach(function (el) { el.textContent = t('sample'); el.classList.add('sample'); });
    }
    document.addEventListener('dk:lang', frame);
    document.addEventListener('dk:entitled', frame);
    applyLang(); frame();
    if (IN_STORE) checkPurchase(p);
  };
  /** In the store: asks the store's server whether the signed-in visitor bought this tool (productTrials.access, state "paid").
      Only the server's answer unlocks; a visitor who is not signed in, or any error, stays on the trial. */
  function checkPurchase(p) {
    var code = p.code || p.slug.toUpperCase().replace(/-/g, '_');
    var url = '/api/trpc/productTrials.access?input=' + encodeURIComponent(JSON.stringify({ json: { product: code } }));
    var get = function (u) { return fetch(u, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }); };
    try {
      // auth.me answers a visitor too (null), so a signed-out visitor never sends the access question and sees no refused request
      get('/api/trpc/auth.me').then(function (me) { return me && me.result && me.result.data && me.result.data.json ? get(url) : null; }).then(function (b) {
        var state = b && b.result && b.result.data && b.result.data.json && b.result.data.json.state;
        if (state === 'paid') { root.DASHIO_ENTITLEMENT = root.DASHIO_ENTITLEMENT || {}; root.DASHIO_ENTITLEMENT[p.slug] = true; document.dispatchEvent(new CustomEvent('dk:entitled')); }
      }).catch(function () { });
    } catch (e) { }
  }

  // the page is shown once every script has written it (DOMContentLoaded comes after the last one ran); see html.dk-boot in kit.css
  if (typeof document !== 'undefined') {
    var shown = function () { document.documentElement.classList.remove('dk-boot'); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', shown); else shown();
  }

  root.DK = DK;
  if (typeof module !== 'undefined' && module.exports) module.exports = DK;
})(typeof window !== 'undefined' ? window : globalThis);

/* Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): while a tool's page says <html data-own="closed">, a buyer cannot run their own file through it, nor type
   their own numbers or text: the ready example stays, marked as one, with the line (shared/storeCatalog.ts OWN_FILE_CLOSED_LINE) and a link to leave a
   number. The example's own views (a filter, a language, a chart's choices) still work. It lives in the files the tool cannot run without (here, and in
   tools/kit/own-lock.js for Profit Lens), so it cannot be skipped while the tool runs. */
var DashioOwnLock = function () {
  var LINE = { ar: 'نراجع دقة الأداة على ملفات أكثر، ونفتح التجربة على ملفك قريباً. اترك رقمك ونخبرك.', en: 'We are checking the tool\'s accuracy on more files, and will open the trial on your own file soon. Leave your number and we will tell you.', ur: 'ہم ٹول کی درستگی مزید فائلوں پر جانچ رہے ہیں، اور جلد آپ کی اپنی فائل پر ٹرائل کھولیں گے۔ اپنا نمبر چھوڑیں، ہم آپ کو بتائیں گے۔' };

  // the switch is in the tool's own page (<html data-own="closed">), written closed and opened only by the build from shared/storeCatalog.ts
  // OWN_FILE_CLOSED (scripts/build-vercel.mjs): a page that is not rewritten, or a script that fails, leaves the tool closed
  if (!document.documentElement || typeof document.documentElement.getAttribute !== 'function' || document.documentElement.getAttribute('data-own') !== 'closed') return;
  var slug = (location.pathname.match(/\/tools\/([a-z0-9-]+)\//) || [])[1] || '';
  // Owner, 2026-12-24 («اجعله يعمل عندما اسحب الكود انا»): the store owner's own account opens a closed tool with a code of his, to judge it on his own files. The
  // server says so (productTrials.access: experimental); this tab then keeps the answer and asks again on every load. The words below stay on the screen, on
  // paper and in every file.
  var KEY = 'dashio-own-preview:' + slug, OWNER = false;
  try { OWNER = sessionStorage.getItem(KEY) === '1'; } catch (e) { }
  function answer(yes) { if (yes === OWNER) return; try { if (yes) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); if ((sessionStorage.getItem(KEY) === '1') === yes) location.reload(); } catch (e) { } }
  if (slug && /^https?:$/.test(location.protocol) && typeof fetch === 'function') {
    var get = function (u) { return fetch(u, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) { return b && b.result && b.result.data && b.result.data.json; }); };
    get('/api/trpc/auth.me').then(function (me) { return me && me.role === 'admin' ? get('/api/trpc/productTrials.access?input=' + encodeURIComponent(JSON.stringify({ json: { product: slug.toUpperCase().replace(/-/g, '_') } }))) : null; })
      .then(function (access) { answer(!!(access && access.experimental === true)); }).catch(function () { answer(false); });
  }
  if (OWNER) {
    var W = { ar: 'تجريبي، لم يجتز فحص الدقة', en: 'EXPERIMENTAL: not yet passed its accuracy check', ur: 'تجرباتی، درستگی کی جانچ پاس نہیں ہوئی' };
    window.DASHIO_EXPERIMENTAL = W;
    var bar = function () {
      var line = document.createElement('div'); line.setAttribute('role', 'note'); line.id = 'dashio-experimental'; line.setAttribute('data-experimental', '');
      line.style.cssText = 'position:sticky;top:0;z-index:9999;padding:8px 14px;background:#3A2D12;color:#FFDDA6;text-align:center;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact';
      document.body.insertBefore(line, document.body.firstChild);
      var say = function () { var l = document.documentElement.lang; line.textContent = W[l] || W.ar; };
      say(); new MutationObserver(say).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      // on paper a fixed line is drawn on every page (the id twice: menu-profit hides everything but its sheet by an id of its own)
      var css = document.createElement('style'); css.textContent = '@media print{#dashio-experimental#dashio-experimental{position:fixed!important;top:0;left:0;right:0;display:block!important}body{padding-top:44px!important}} .dk-top{top:' + line.offsetHeight + 'px}'; document.head.appendChild(css);
    };
    if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
    return;
  }
  var cfg = { line: LINE };
  var LEAVE = { ar: 'اترك رقمك', en: 'Leave your number', ur: 'اپنا نمبر چھوڑیں' };
  var EXAMPLE = { ar: 'هذا مثال جاهز على بيانات اصطناعية.', en: 'This is a ready example on made-up data.', ur: 'یہ فرضی ڈیٹا پر تیار مثال ہے۔' };
  // one line on a newer try-out (tools/kit/tryout.css), so the tool itself is what a phone shows first
  var SHORT = { ar: 'مثال جاهز ببيانات اصطناعية', en: 'Example, made-up data', ur: 'فرضی ڈیٹا پر تیار مثال' };
  var TYPED = /^(text|number|range|search|tel|email|url|date|month|)$/;
  function lang() { var l = document.documentElement.lang; return l === 'en' || l === 'ur' ? l : 'ar'; }
  // what carries the buyer's own data: a file, a typed figure or text; never a button, a choice list or a box
  function lock(root) {
    Array.prototype.forEach.call(root.querySelectorAll('input, textarea, [contenteditable="true"]'), function (el) {
      if (el.closest && el.closest('[data-own-file-note]')) return;
      if (el.tagName === 'INPUT' && el.type === 'file') { el.disabled = true; var zone = el.closest('.drop, label, [role=button]'); if (zone) zone.hidden = true; return; }
      if (el.tagName === 'TEXTAREA' || el.isContentEditable || TYPED.test(el.getAttribute('type') || '')) { if (el.isContentEditable) el.setAttribute('contenteditable', 'false'); else el.readOnly = true; el.setAttribute('aria-readonly', 'true'); el.setAttribute('data-own-file', 'locked'); }
    });
  }
  function close() {
    document.documentElement.setAttribute('data-own-file', 'closed');
    lock(document);
    new MutationObserver(function () { lock(document); }).observe(document.body, { childList: true, subtree: true });
    var note = document.createElement('div');
    note.className = 'own-file-closed'; note.setAttribute('role', 'note'); note.setAttribute('data-own-file-note', '');
    note.style.cssText = 'margin:12px auto;max-width:1100px;padding:12px 14px;border:1px solid rgba(46,211,198,.55);border-radius:12px;background:rgba(46,211,198,.10);line-height:1.7';
    var after = document.querySelector('.hero, header, h1');
    if (after && after.parentNode) after.parentNode.insertBefore(note, after.nextSibling); else document.body.insertBefore(note, document.body.firstChild);
    function draw() {
      var l = lang();
      note.textContent = '';
      var short = document.documentElement.hasAttribute('data-family');
      var b = document.createElement('strong'); b.textContent = short ? SHORT[l] : EXAMPLE[l] + ' '; note.appendChild(b);
      note.appendChild(document.createTextNode(short ? ' · ' : cfg.line[l] + ' '));
      var a = document.createElement('a'); a.href = '/products/' + slug + '#lead'; a.textContent = LEAVE[l]; a.setAttribute('data-cta', 'own-file-lead'); a.style.fontWeight = '700'; a.style.textDecoration = 'underline'; note.appendChild(a);
    }
    draw();
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', close); else close();
};
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', DashioOwnLock); else DashioOwnLock(); }
