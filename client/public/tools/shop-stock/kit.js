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
  // The shared number reader (_kit/numread.js) decides decimal and group signs; see DK.readColumn / DK.readTyped for the
  // column-wide decision and the buyer's answer when a value can be read two ways. DK.num stays for values the tool
  // itself wrote (examples, settings): an ambiguous text like 1,250 is read the Saudi way (1250) there, never for a buyer's file.
  /* DASHIO shared number reader (owner 2026-12-23: «أي خطأ يحرق المتجر بالكامل»; no wrong number may reach a buyer).
   One reader for every ready solution. It never guesses silently:
   - a typed or exported text number is read under both conventions, 1,234.56 ("dot") and 1.234,56 ("comma");
   - the convention of a column is decided from all its cells (a cell like 149,50 or 1.234,00 settles it), then from
     the rest of the file; a column that can still be read two ways is reported as ambiguous with one example and
     both readings, for the tool to ask the buyer; a column that mixes both conventions is reported as conflicting;
   - Arabic-Indic and Persian digits, ٫ ٬, spaces and apostrophes as group signs, currency signs and words,
     brackets or a trailing minus for negatives, and % are all handled; text that is not a number stays text.
   Loads in the browser (window.DKNum) and in Node (require). */
  var NR = (function () {
    var DIG = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
    function latin(s) { return String(s).replace(/[٠-٩۰-۹]/g, function (d) { return DIG[d]; }); }
    // currency signs and words seen on Saudi files, in Arabic, English and Urdu
    var CUR = /(ر\.?\s?س\.?|ريال(?:اً|ا)?(?:\s*سعودي)?|ریال|﷼|s\.?a\.?r\.?|sar|sr|riyals?|rls?|usd|us\$|\$|€|£|aed|د\.?\s?إ\.?|درهم|dhs?)/gi;
    var SPACE_IN_NUM = /(\d)[\s\u00a0\u202f\u2009']+(?=\d{3}(?!\d))/g;

    /** Cleans one value. Returns null when it holds no number at all, else {core, neg, pct, raw}. core keeps only digits . , and the
        unambiguous Arabic signs mapped to D (decimal ٫) and T (thousands ٬). */
    function clean(v) {
      if (v === null || v === undefined) return null;
      var raw = String(v);
      var s = latin(raw).replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').trim();
      if (!s) return null;
      if (/\d\s*[-−–\/:]\s*\d/.test(s) && !/^[-−–]?\s*[\d.,٫٬\s]+\s*[-−–]$/.test(s)) return null; // dates, times, phone numbers, ranges
      var pct = /[%٪]/.test(s);
      var neg = /^\(.*\)$/.test(s) || /^[-−–]/.test(s) || /[-−–]$/.test(s) || /^[^\d]*[-−–]\s*\d/.test(s);
      s = s.replace(CUR, ' ').replace(/[%٪()]/g, ' ').replace(/[-−–+]/g, ' ').trim();
      s = s.replace(SPACE_IN_NUM, '$1');
      s = s.replace(/٫/g, 'D').replace(/٬/g, 'T');
      s = s.replace(/\s+/g, '');
      if (!/^[\d.,DT]+$/.test(s) || !/\d/.test(s)) return null;
      if (/^[.,DT]|[.,DT]$/.test(s) && !/^[.,D]\d+$/.test(s)) return null; // "1,234," or ",5," are not numbers; ".5" is
      return { core: s, neg: neg, pct: pct, raw: raw };
    }
    var G3 = /^[1-9]\d{0,2}(?:X\d{3})+$/; // nobody groups thousands after a leading 0: 0,500 is never 500
    /** Reading of a cleaned core under one convention: dec is the decimal sign, grp the group sign. null when the text breaks it. */
    function under(core, dec, grp) {
      var s = core.replace(/T/g, grp).replace(/D/g, dec);
      if (s.split(dec).length > 2) return null;
      var parts = s.split(dec), ip = parts[0], fp = parts.length > 1 ? parts[1] : '';
      if (fp.indexOf(grp) >= 0) return null;
      if (ip.indexOf(grp) >= 0) { if (!G3.test(ip.split(grp).join('X'))) return null; ip = ip.split(grp).join(''); }
      if (ip === '' && fp === '') return null;
      var n = parseFloat((ip || '0') + (fp ? '.' + fp : ''));
      return isFinite(n) ? n : null;
    }
    function sign(n, c) { if (n === null) return null; var x = c.neg ? -n : n; return c.pct ? x / 100 : x; }
    /** Both readings of one value: {dot, comma, text, neg, pct, raw}. dot and comma are equal when the value is unambiguous;
        one of them is null when the value only fits the other convention; text is true when it is not a number. */
    function readings(v) {
      if (typeof v === 'number') return isFinite(v) ? { dot: v, comma: v, typed: true } : { text: true, raw: v };
      if (typeof v === 'boolean' || v instanceof Date) return { text: true, raw: v };
      var c = clean(v);
      if (!c) return { text: true, raw: v, empty: v === null || v === undefined || String(v).trim() === '' };
      var d = under(c.core, '.', ','), m = under(c.core, ',', '.');
      if (d === null && m === null) return { text: true, raw: v };
      return { dot: sign(d, c), comma: sign(m, c), neg: c.neg, pct: c.pct, raw: c.raw };
    }
    function isAmb(r) { return !r.text && r.dot !== null && r.comma !== null && r.dot !== r.comma; }
    /** Reads a whole column. opts.style ('dot'|'comma') is the buyer's or the file's answer; opts.integer says the column counts
        things (orders, units), so a reading with a fraction is impossible.
        Returns {values, style, decidedBy, ambiguous, conflict, example, conflicts, numbers, texts, empty, votes}. values holds a
        number or null per cell; when ambiguous is true no style was given and values are null for the ambiguous cells. */
    function readColumn(cells, opts) {
      opts = opts || {};
      var rs = cells.map(readings), votes = { dot: 0, comma: 0 }, ex = { dot: null, comma: null }, amb = null, texts = 0, empty = 0, nums = 0;
      rs.forEach(function (r, i) {
        if (r.text) { if (r.empty) empty++; else texts++; return; }
        nums++;
        if (opts.integer && isAmb(r)) { var di = Number.isInteger(r.dot), ci = Number.isInteger(r.comma); if (di && !ci) r.comma = null; else if (ci && !di) r.dot = null; }
        if (r.dot === null) { votes.comma++; if (!ex.comma) ex.comma = r.raw; }
        else if (r.comma === null) { votes.dot++; if (!ex.dot) ex.dot = r.raw; }
        else if (isAmb(r) && !amb) amb = { raw: r.raw, dot: r.dot, comma: r.comma, row: i };
      });
      var own = votes.dot && !votes.comma ? 'dot' : votes.comma && !votes.dot ? 'comma' : votes.dot && votes.comma ? 'conflict' : null;
      var style = opts.style || (own === 'conflict' ? null : own) || opts.fileStyle || null;
      var decidedBy = opts.style ? 'buyer' : own && own !== 'conflict' ? 'column' : opts.fileStyle ? 'file' : null;
      var values = rs.map(function (r) {
        if (r.text) return null;
        if (r.dot === null) return r.comma; if (r.comma === null) return r.dot;
        if (r.dot === r.comma) return r.dot;
        return style ? r[style] : null;
      });
      return {
        values: values, style: style, decidedBy: decidedBy, votes: votes, numbers: nums, texts: texts, empty: empty,
        ambiguous: !!amb && !style, example: amb, conflict: own === 'conflict', conflicts: own === 'conflict' ? [ex.dot, ex.comma] : [],
        unresolved: values.filter(function (v, i) { return v === null && !rs[i].text; }).length
      };
    }
    /** The convention a whole file shows: from all columns' votes. null when no column settles it or columns disagree. */
    function fileStyle(columns) {
      var d = 0, c = 0;
      columns.forEach(function (col) { var r = readColumn(col); if (!r.conflict) { if (r.votes.dot && !r.votes.comma) d++; if (r.votes.comma && !r.votes.dot) c++; } });
      return d && !c ? 'dot' : c && !d ? 'comma' : null;
    }
    /** One typed value (a form field). Returns {value, ambiguous, dot, comma, text, empty}. opts.style answers an ambiguity;
        opts.integer settles 1,250 orders as 1250. */
    function readTyped(v, opts) {
      opts = opts || {};
      var r = readings(v);
      if (r.text) return { value: null, text: !r.empty, empty: !!r.empty };
      if (opts.integer && isAmb(r)) { if (Number.isInteger(r.dot) && !Number.isInteger(r.comma)) r.comma = null; else if (Number.isInteger(r.comma) && !Number.isInteger(r.dot)) r.dot = null; }
      if (r.dot === null) return { value: r.comma, neg: r.neg, pct: r.pct };
      if (r.comma === null || r.dot === r.comma) return { value: r.dot, neg: r.neg, pct: r.pct };
      if (opts.style) return { value: r[opts.style], neg: r.neg, pct: r.pct, style: opts.style };
      return { value: null, ambiguous: true, dot: r.dot, comma: r.comma, raw: r.raw, neg: r.neg, pct: r.pct };
    }

    /* ---------- names: one key for spellings a buyer means as one ---------- */
    function nameKey(s) {
      return latin(String(s == null ? '' : s)).normalize('NFKC').toLowerCase()
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '')          // harakat, dagger alef, tatweel
        .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ی/g, 'ي').replace(/ك/g, 'ک').replace(/ک/g, 'ك').replace(/[ةۃ]/g, 'ه').replace(/ھ|ہ/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
        .replace(/[\s\u00a0_\-–—.,'"`«»“”()]+/g, ' ').trim();
    }
    /** Groups of different spellings that share one key: [{key, forms:[{name,count}], keep}] (keep = most used form). Only groups
        with two or more forms are returned: those are the ones to offer the buyer as one. */
    function nameGroups(values) {
      var by = {};
      values.forEach(function (v) {
        if (v === null || v === undefined || String(v).trim() === '') return;
        var k = nameKey(v), n = String(v).trim();
        if (!k) return;
        (by[k] = by[k] || {}); by[k][n] = (by[k][n] || 0) + 1;
      });
      return Object.keys(by).map(function (k) {
        var forms = Object.keys(by[k]).map(function (n) { return { name: n, count: by[k][n] }; }).sort(function (a, b) { return b.count - a.count; });
        return { key: k, forms: forms, keep: forms[0].name };
      }).filter(function (g) { return g.forms.length > 1; });
    }

    /* ---------- scale words in a header: thousands or millions ---------- */
    function headerScale(h) {
      var s = latin(String(h || '')).toLowerCase();
      if (/(بالملايين|بالمليون|مليون ريال|ملین|in millions|\(m\)|\bmn\b|sar\s*m\b|\(000,000\))/.test(s)) return 1e6;
      if (/(بالآلاف|بالالاف|بالألف|ألف ريال|الف ريال|آلاف الريالات|ہزار|in thousands|\(000\)|'000|\bk\b|sar\s*k\b|\(k\))/.test(s)) return 1e3;
      return 1;
    }
    return { latin: latin, readings: readings, readColumn: readColumn, fileStyle: fileStyle, readTyped: readTyped, nameKey: nameKey, nameGroups: nameGroups, headerScale: headerScale };

  })();
  root.DKNum = NR;
  function num(v, fallback) {
    var fb = fallback === undefined ? 0 : fallback;
    if (typeof v === 'number') return isFinite(v) ? v : fb;
    var r = NR.readTyped(v);
    if (r.value !== null && r.value !== undefined) return r.pct ? r.value * 100 : r.value;
    if (r.ambiguous) return r.pct ? r.dot * 100 : r.dot;
    return fb;
  }
  DK.num_reader = NR; DK.readColumn = NR.readColumn; DK.readTyped = NR.readTyped; DK.fileStyle = NR.fileStyle; DK.readings = NR.readings;
  DK.nameKey = NR.nameKey; DK.nameGroups = NR.nameGroups; DK.headerScale = NR.headerScale;
  /* ---------- one rounding rule for money in every tool: whole halalas, half up (away from zero), exact ----------
     (quality 2026-12-24: 33.30 × 15% = 4.995 came out 4.99, because 4.995 is stored as 4.99499…). A number is rounded from its
     decimal form (15 significant digits, which every amount a shop types or a tool sums has exactly), and VAT and percentages of an
     amount are worked out on whole halalas as integers. */
  function roundDec(x, d) {
    x = +x; if (!isFinite(x)) return x; d = d === undefined ? 2 : d;
    var neg = x < 0, a = Math.abs(x), p = Math.pow(10, d);
    if (a === 0) return 0;
    var s = a.toPrecision(15);
    if (/e/.test(s)) return (neg ? -1 : 1) * Math.round(a * p) / p;
    var parts = s.split('.'), I = parts[0], F = (parts[1] || '') + '0'.repeat(d + 1);
    var n = Number(I + F.slice(0, d)) + (F.charAt(d) >= '5' ? 1 : 0);
    var r = n / p; return neg && r !== 0 ? -r : r;
  }
  function r2(x) { return roundDec(+x || 0, 2); }
  /** round(h × num / den) for whole numbers, half away from zero, exact (BigInt when the product is too big for a double). */
  function mulDivH(h, num, den) {
    h = Math.round(h); num = Math.round(num); den = Math.round(den);
    if (!den) return NaN;
    var neg = (h < 0) !== (num < 0) !== (den < 0), P = Math.abs(h) * Math.abs(num), D = Math.abs(den), q;
    if (P < 4e15 && D < 4e15) q = Math.floor((2 * P + D) / (2 * D));
    else { var bP = BigInt(Math.abs(h)) * BigInt(Math.abs(num)), bD = BigInt(D); q = Number((2n * bP + bD) / (2n * bD)); }
    return neg && q !== 0 ? -q : q;
  }
  function rateInt(pct) { return Math.round((+pct) * 10000); } // a percentage with up to 4 decimals, as a whole number (15% → 150000)
  /** A riyal amount as whole halalas (half up, exact). */
  DK.toH = function (x) { return Math.round(roundDec(+x || 0, 2) * 100); };
  /** pct% of h halalas, in whole halalas (half up, exact): DK.pctH(3330, 15) = 500. */
  DK.pctH = function (h, pct) { return mulDivH(h, rateInt(pct), 1000000); };
  /** The net part of h halalas that include VAT at rate% (half up, exact): DK.netOfInclH(11500, 15) = 10000. */
  DK.netOfInclH = function (h, rate) { var R = rateInt(rate === undefined ? 15 : rate); return mulDivH(h, 1000000, 1000000 + R); };
  /** VAT (or any percentage) of a riyal amount, in riyals rounded to the halala: DK.pctOf(33.30, 15) = 5. */
  DK.pctOf = function (x, pct) { return DK.pctH(DK.toH(x), pct) / 100; };
  DK.roundDec = roundDec; DK.mulDivH = mulDivH;
  function fmt(n, dec) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var d = dec === undefined ? (Math.abs(n) >= 1000 ? 0 : (Math.round(n) === n ? 0 : 2)) : dec;
    return Number(roundDec(n, d)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function compact(n) {
    var a = Math.abs(n), L = DK.lang === 'en', U = DK.lang === 'ur';
    if (a >= 1e6) return fmt(n / 1e6, a >= 1e7 ? 0 : 1) + (L ? 'M' : U ? ' ملین' : ' مليون');
    if (a >= 1e4) return fmt(n / 1e3, 0) + (L ? 'K' : U ? ' ہزار' : ' ألف');
    return Math.round(n) === n ? fmt(n) : fmt(n, a < 10 ? 1 : 0);
  }
  // one currency form per language, always with Latin digits: "SAR 1,250" in English and Urdu (the form Urdu-speaking buyers in the Gulf read on invoices), "1,250 ر.س" in Arabic
  function money(n, dec) { return DK.lang === 'ar' ? fmt(n, dec) + ' ر.س' : 'SAR ' + fmt(n, dec); }
  function pct(x, dec) { return isFinite(x) ? fmt(x * 100, dec === undefined ? (Math.abs(x) < 0.1 ? 1 : 0) : dec) + '%' : '—'; }
  /** Arabic and Urdu are right to left; English is left to right. */
  DK.rtl = function (l) { return (l || DK.lang) !== 'en'; };
  /** A {ar, en, ur} text in the current language; Urdu falls back to English, never to Arabic. */
  DK.pick = function (o, l) { if (o === null || o === undefined || typeof o !== 'object') return o; l = l || DK.lang; return o[l] !== undefined ? o[l] : l === 'ur' && o.en !== undefined ? o.en : o.ar !== undefined ? o.ar : o.en; };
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
  /* ---------- the shared date reader: the day/month order is decided from the whole column, never cell by cell ---------- */
  var MONTH_WORDS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'إبريل': 4, 'مايو': 5, 'يونيو': 6, 'يونيه': 6, 'يوليو': 7, 'يوليه': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
    'كانون الثاني': 1, 'شباط': 2, 'آذار': 3, 'اذار': 3, 'نيسان': 4, 'أيار': 5, 'ايار': 5, 'حزيران': 6, 'تموز': 7, 'آب': 8, 'اب': 8, 'أيلول': 9, 'ايلول': 9, 'تشرين الأول': 10, 'تشرين الاول': 10, 'تشرين الثاني': 11, 'كانون الأول': 12, 'كانون الاول': 12,
    'جنوری': 1, 'فروری': 2, 'اپریل': 4, 'مئی': 5, 'جون': 6, 'جولائی': 7, 'اگست': 8, 'ستمبر': 9, 'اکتوبر': 10, 'نومبر': 11, 'دسمبر': 12 };
  function okDate(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || y < 1990 || y > 2100) return null; var x = new Date(y, mo - 1, d, 12); return x.getMonth() === mo - 1 && x.getDate() === d ? x : null; }
  /** All readings of one date cell: {fixed} when only one reading exists, {dmy, mdy} when the order is open, {hijri} for a
      Hijri year (14xx), {text} otherwise. */
  function dateReadings(v) {
    if (v instanceof Date) return isNaN(v) ? { text: true } : { fixed: v };
    if (typeof v === 'number') { if (v > 20000 && v < 80000) { var d0 = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return { fixed: new Date(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate(), 12), serial: true }; } return { text: true }; }
    var s = latinDigits(String(v == null ? '' : v)).replace(/[\u200e\u200f\u061c]/g, '').trim();
    if (!s || s.length > 40) return { text: true, empty: !s };
    s = s.replace(/\s+\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm|ص|م))?\s*$/i, '').trim(); // a time after the date
    var m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
    if (m) { if (+m[1] >= 1300 && +m[1] < 1600) return { hijri: true }; var f = okDate(+m[1], +m[2], +m[3]); return f ? { fixed: f } : { text: true }; }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
    if (m) {
      var y = +m[3]; if (y < 100) y += 2000; if (y >= 1300 && y < 1600) return { hijri: true };
      var dmy = okDate(y, +m[2], +m[1]), mdy = okDate(y, +m[1], +m[2]);
      if (dmy && mdy && dmy.getTime() !== mdy.getTime()) return { dmy: dmy, mdy: mdy, raw: s };
      if (dmy || mdy) return { fixed: dmy || mdy, only: dmy && !mdy ? 'dmy' : mdy && !dmy ? 'mdy' : null };
      return { text: true };
    }
    var n = s.toLowerCase().replace(/[,،]/g, ' ').replace(/\s+/g, ' '), mon = null, best = 0;
    Object.keys(MONTH_WORDS).forEach(function (k) { var re = new RegExp('(^|[\\s\\-/.])' + k + '($|[\\s\\-/.])'); if (k.length > best && re.test(n)) { mon = MONTH_WORDS[k]; best = k.length; } });
    if (mon) {
      var ys = n.match(/\b(\d{4})\b/) || n.match(/[\s\-/.](\d{2})$/); var yr = ys ? +ys[1] : null; if (yr !== null && yr < 100) yr += 2000;
      if (yr !== null && yr >= 1300 && yr < 1600) return { hijri: true };
      var ds = n.replace(ys ? ys[0] : '', ' ').match(/\b(\d{1,2})\b/); var day = ds ? +ds[1] : 1;
      if (yr) { var f2 = okDate(yr, mon, day); return f2 ? { fixed: f2, monthOnly: !ds } : { text: true }; }
    }
    return { text: true };
  }
  /** Reads a whole date column. opts.order ('dmy'|'mdy') is the buyer's answer. Returns {values, order, decidedBy, ambiguous,
      example:{raw, dmy, mdy}, hijri, texts, monthOnly}. With ambiguous true the open cells are null: ask the buyer. */
  function readDateColumn(cells, opts) {
    opts = opts || {};
    var rs = cells.map(dateReadings), votes = { dmy: 0, mdy: 0 }, ex = null, hijri = 0, texts = 0, monthOnly = 0;
    rs.forEach(function (r) { if (r.hijri) hijri++; else if (r.text) { if (!r.empty) texts++; } else if (r.only) votes[r.only]++; else if (r.dmy && !ex) ex = { raw: r.raw, dmy: r.dmy, mdy: r.mdy }; if (r.monthOnly) monthOnly++; });
    var own = votes.dmy && !votes.mdy ? 'dmy' : votes.mdy && !votes.dmy ? 'mdy' : null;
    var order = opts.order || own, conflict = !!(votes.dmy && votes.mdy);
    var values = rs.map(function (r) { return r.fixed || (r.dmy ? (order ? r[order] : null) : null); });
    return { values: values, order: order, decidedBy: opts.order ? 'buyer' : own ? 'column' : null, ambiguous: !!ex && !order, example: ex, conflict: conflict, hijri: hijri, texts: texts, monthOnly: monthOnly, votes: votes };
  }
  DK.dateReadings = dateReadings; DK.readDateColumn = readDateColumn;
  /* ---------- text encodings: a CSV saved by Arabic Windows Excel (Windows-1256) or as Unicode Text (UTF-16) ----------
     Decided from the bytes; when it can't be told for sure, the buyer is shown a sample line in each reading and asked. */
  function decodeAs(u8, enc) { try { return new TextDecoder(enc, enc === 'utf-8' ? { fatal: true } : undefined).decode(u8); } catch (e) { return null; } }
  function sampleOf(text) { var lines = String(text || '').split(/\r?\n/).filter(function (l) { return /\S/.test(l); }); return lines.slice(0, 2).join(' ⏎ ').slice(0, 140); }
  /** Returns {text, enc, sure, candidates:[{enc, text, sample}]}. sure is false only when two readings are both plausible. */
  DK.decodeText = function (u8) {
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    var one = function (enc, from) { var t0 = decodeAs(from ? u8.subarray(from) : u8, enc); return { text: t0, enc: enc, sure: true, candidates: [] }; };
    if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) return one('utf-8', 3);
    if (u8[0] === 0xFF && u8[1] === 0xFE) return one('utf-16le', 2);
    if (u8[0] === 0xFE && u8[1] === 0xFF) return one('utf-16be', 2);
    var n = Math.min(u8.length, 2000), zOdd = 0, zEven = 0; for (var i = 0; i < n; i++) if (u8[i] === 0) { if (i % 2) zOdd++; else zEven++; }
    if (n >= 8 && zOdd > n / 6 && zEven < n / 50) return one('utf-16le');
    if (n >= 8 && zEven > n / 6 && zOdd < n / 50) return one('utf-16be');
    var hi = 0; for (var j = 0; j < u8.length; j++) if (u8[j] > 127) hi++;
    if (!hi) return { text: decodeAs(u8, 'utf-8'), enc: 'utf-8', sure: true, candidates: [] };
    var utf = decodeAs(u8, 'utf-8');
    if (utf !== null) return { text: utf, enc: 'utf-8', sure: true, candidates: [] };   // strict UTF-8 with high bytes is never an accident
    var ar = decodeAs(u8, 'windows-1256'), la = decodeAs(u8, 'windows-1252');
    var arLetters = (ar && ar.match(/[\u0621-\u064A]/g) || []).length;
    var laLetters = (la && la.match(/[\u00C0-\u00FF]/g) || []).length;
    var cands = [{ enc: 'windows-1256', text: ar, sample: sampleOf(ar) }, { enc: 'windows-1252', text: la, sample: sampleOf(la) }];
    // Both code pages turn high bytes into letters, so the shape decides: Arabic words are runs of high bytes (3 or more in a row),
    // Western text has accented letters alone between ASCII letters. Sure only when the shape and the letters agree.
    var inRuns = 0, alone = 0;
    for (var k = 0; k < u8.length; k++) {
      if (u8[k] <= 127) continue;
      var a0 = k, b0 = k; while (a0 > 0 && u8[a0 - 1] > 127) a0--; while (b0 < u8.length - 1 && u8[b0 + 1] > 127) b0++;
      if (b0 - a0 + 1 >= 3) inRuns++; else if (b0 === a0) alone++;
    }
    if (arLetters >= hi * 0.9 && inRuns >= hi * 0.7) return { text: ar, enc: 'windows-1256', sure: true, candidates: cands };
    if (laLetters >= hi * 0.9 && alone >= hi * 0.7) return { text: la, enc: 'windows-1252', sure: true, candidates: cands };
    return { text: null, enc: null, sure: false, candidates: cands };
  };
  /* ---------- units and periods: a value enters a sum only when its unit and period are stated by the file or confirmed by the buyer ----------
     (quality 2026-12-24: a lead time in weeks was read as days, a cost in halalas as riyals, month-named sales columns as 30/90-day sales). */
  function hnorm(h) { return latinDigits(String(h == null ? '' : h)).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/(\d)[-–\/.](?=\d)/g, '$1~').replace(/[_\-–—/\\|]+/g, ' ').replace(/~/g, '-').replace(/\s+/g, ' ').trim(); }
  var MONTH_HEAD = new RegExp('(^|[^a-z\\u0600-\\u06ff])(' + Object.keys(MONTH_WORDS).map(function (k) { return hnorm(k); }).filter(function (k) { return k.length >= 3; }).sort(function (a, b) { return b.length - a.length; }).join('|') + ')([^a-z\\u0600-\\u06ff]|$)');
  /** What a heading says about its unit. kind: 'money' | 'duration' | 'sales'. Returns
      money:    {unit:'riyal'|'halala'|null, factor, stated}            (factor turns the value into riyals; null unit = not stated)
      duration: {unit:'day'|'week'|'month'|null, factor, stated}        (factor turns the value into days)
      sales:    {period:'rolling'|'calendar'|null, days, month, stated} (rolling: last N days; calendar: one named month or year, never a rolling window) */
  DK.unitOf = function (header, kind) {
    var h = hnorm(header);
    if (kind === 'money') {
      if (/(هلل|halala|hll\b)/.test(h)) return { unit: 'halala', factor: 0.01, stated: true };
      if (/(ريال|ر\s?س\b|ر\.س|\bsar\b|\bsr\b|riyal|﷼|ریال)/.test(h)) return { unit: 'riyal', factor: 1, stated: true };
      return { unit: null, factor: 1, stated: false };
    }
    if (kind === 'duration') {
      if (/(اسبوع|اسابيع|\bweeks?\b|\bwks?\b|ہفت)/.test(h)) return { unit: 'week', factor: 7, stated: true };
      if (/(شهر|اشهر|\bmonths?\b|\bmos?\b|مہین)/.test(h) && !/يوم|day/.test(h)) return { unit: 'month', factor: 30, stated: true };
      if (/(يوم|ايام|\bdays?\b|\bd\b|دن)/.test(h)) return { unit: 'day', factor: 1, stated: true };
      return { unit: null, factor: 1, stated: false };
    }
    if (kind === 'sales') {
      var mm = h.match(/(?:اخر|last|past|خلال|في)?\s*(\d{1,3})\s*(?:يوم|ايام|days?|d\b|دن)/);
      if (mm) return { period: 'rolling', days: +mm[1], month: null, stated: true };
      if (/(اسبوعي|weekly|\bwk\b|هفتہ وار)/.test(h)) return { period: 'rolling', days: 7, month: null, stated: true };
      var mo = h.match(MONTH_HEAD), ym = h.match(/\b(20\d{2})-(\d{1,2})\b/);
      if (mo || ym) return { period: 'calendar', days: null, month: ym ? ym[1] + '-' + ym[2] : mo[2], stated: true };
      if (/(سنوي|yearly|annual|\b20\d{2}\b)/.test(h)) return { period: 'calendar', days: 365, month: null, stated: true };
      if (/(شهري|monthly|بالشهر|per month|ماہانہ)/.test(h)) return { period: 'rolling', days: 30, month: null, stated: true };
      return { period: null, days: null, month: null, stated: false };
    }
    return { stated: false };
  };
  /** The values a sum may use: only those whose unit is stated or confirmed. answers: {columnKey: 'riyal'|'halala'|'day'|'week'|'month'}.
      Returns {factor, stated, ask:{key, column, kind, options}|null}. With ask set the column must not enter any sum yet. */
  DK.unitGate = function (key, header, kind, answers) {
    var u = DK.unitOf(header, kind), a = answers && answers[key];
    if (kind === 'sales') {
      if (u.stated) return { stated: true, period: u, ask: null };
      var an = answers && answers[key];
      if (/^\d{1,3}$/.test(an || '') && +an >= 1 && +an <= 366) return { stated: true, period: { period: 'rolling', days: +an, month: null, stated: true }, decidedBy: 'buyer', ask: null };
      if (an === 'month') return { stated: true, period: { period: 'calendar', days: null, month: null, stated: true }, decidedBy: 'buyer', ask: null };
      return { stated: false, period: u, ask: { kind: 'period', key: key, column: header, options: ['30', '90', 'month'] } };
    }
    if (u.stated) return { factor: u.factor, stated: true, unit: u.unit, ask: null };
    var F = { riyal: 1, halala: 0.01, day: 1, week: 7, month: 30 };
    if (a && F[a] !== undefined) return { factor: F[a], stated: true, unit: a, decidedBy: 'buyer', ask: null };
    return { factor: null, stated: false, unit: null, ask: { kind: kind === 'money' ? 'money' : 'duration', key: key, column: header, options: kind === 'money' ? ['riyal', 'halala'] : ['day', 'week', 'month'] } };
  };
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
    var ur = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
    var m = (d instanceof Date ? d : toDate(d)); if (!m) return '';
    return (DK.lang === 'en' ? en : DK.lang === 'ur' ? ur : ar)[m.getMonth()] + (short ? '' : ' ' + m.getFullYear());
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

  DK.langs = ['ar', 'en'];
  /** The language to open in: the link's ?lang= first (the store passes its language), then the store's own saved choice, then this tools' saved choice,
   *  else Arabic. A language the tool is not written in opens in English (an Urdu reader is never shown Arabic). */
  /** The one rule for every reassuring headline or total (owner 2026-12-23: a tool says all is well only after checking).
      inputs: [{label, read}] for everything the claim rests on. Returns {ok, text, missing}: text is okText only when every
      input was read; otherwise it names what is missing. Tools must build any "all clear" line through this. */
  DK.allClear = function (inputs, okText) {
    var missing = (inputs || []).filter(function (x) { return !x || !x.read; }).map(function (x) { return x && x.label; });
    return missing.length ? { ok: false, missing: missing, text: DK.t ? DK.t('notAllRead', missing) : 'Not read: ' + missing.join(', ') } : { ok: true, missing: [], text: okText };
  };
  DK.pickLang = function (fromLink, fromStore, fromTools, langs) {
    langs = langs || DK.langs;
    var want = [fromLink, fromStore, fromTools].filter(function (l) { return l === 'ar' || l === 'en' || l === 'ur'; })[0] || 'ar';
    return langs.indexOf(want) >= 0 ? want : (langs.indexOf('en') >= 0 ? 'en' : langs[0]);
  };
  // no page (Node, or a vm context in the store's tests): the pure helpers only
  if (!hasDoc) { DK.lang = 'ar'; root.DK = DK; if (typeof module !== 'undefined' && module.exports) module.exports = DK; return; }

  /* ---------- browser: language ---------- */
  var dict = { ar: {}, en: {}, ur: {} }, product = null;
  // The languages this tool is written in, from <html data-langs="ar en ur">; a tool without the attribute has Arabic and English.
  var LANGS = ((document.documentElement.getAttribute('data-langs') || 'ar en').split(/\s+/)).filter(function (l) { return l === 'ar' || l === 'en' || l === 'ur'; });
  DK.langs = LANGS;
  (function () {
    var a = null, b = null, c = null;
    try { a = new URLSearchParams(location.search).get('lang'); } catch (e) { }
    try { b = localStorage.getItem('project-os-language'); } catch (e) { }
    try { c = localStorage.getItem('dk-lang'); } catch (e) { }
    DK.lang = DK.pickLang(a, b, c);
  })();
  var BASE = {
    ar: { back: 'رجوع للمتجر', backShort: 'المتجر', lang: 'English', langAria: 'Switch to English', buy: 'النسخة الكاملة', trial: 'تجربة مجانية', ready: 'جاهز', dev: 'قيد التطوير',
      sample: 'بيانات تجريبية للتوضيح', gateTitle: 'هذه من مزايا النسخة الكاملة', gateLead: 'أنت الآن في التجربة المجانية. جرّب كل شيء على البيانات التجريبية، وعند الشراء تُفتح لك:',
      gatePay: 'السعر لمرة واحدة وطريقة الدفع في صفحة المنتج. بعد تأكيد الدفع سجّل الدخول بالبريد الذي اشتريت به، فتُفتح النسخة الكاملة هنا.', gateLeadOpen: 'الأداة اليوم على مثال جاهز. وفي النسخة الكاملة:', gatePayOpen: 'نراجع دقة الأداة على ملفات أكثر قبل أن نفتحها. اترك رقمك في صفحة المنتج ونخبرك.', gateGoOpen: 'اترك رقمك', gateGo: 'اطلب النسخة الكاملة', gateStay: 'أكمل التجربة',
      footA: 'من DASHIO · حلول رقمية جاهزة', footB: 'الحساب يجري في متصفحك ولا تُرسل بياناتك إلى أي جهة.', copied: 'نُسخ', copyFail: 'تعذّر النسخ، حدّد النص وانسخه يدوياً',
      thinking: 'يقرأ البيانات…', read: 'قراءة DASHIO', readSub: 'تحليل آلي داخل متصفحك', s1: 'قراءة', s2: 'فهم', s3: 'مقارنة', s4: 'توصية',
      fileBad: 'لم أستطع قراءة هذا الملف. جرّب Excel ‏(xlsx) أو CSV.', fileBig: 'الملف أكبر من 15 ميجابايت. احذف الأعمدة أو الأشهر التي لا تحتاجها، أو احفظه CSV، ثم ارفعه مرة أخرى.', ownLimit: function (n) { return 'التجربة تحلل أول ' + n + ' صفاً من ملفك. النسخة الكاملة تحلل الملف كله.'; },
      rcRead: function (rows, label, total) { return 'قرأت ' + rows + ' صفاً، ومجموع «' + label + '» ' + total + '. هل يطابق هذا ملفك؟'; },
      rcReadRows: function (rows) { return 'قرأت ' + rows + ' صفاً. هل يطابق هذا عدد صفوف ملفك؟'; },
      rcYes: 'نعم، يطابق', rcNo: 'لا يطابق', rcOk: 'أكّدتَ أن المجموع وعدد الصفوف يطابقان ملفك.',
      rcNoHelp: 'راجع فهم الأعمدة تحت: اختر العمود الصحيح للمبلغ، واحذف صفوف الإجمالي إن وُجدت. إن بقي الفرق فاستعمل قالبنا الجاهز ثم ارفعه مرة أخرى.',
      rcAsk: function (col, raw) { return 'الأرقام في «' + col + '» تُقرأ بطريقتين، مثل «' + raw + '». أيهما في ملفك؟'; },
      rcAskDate: function (col, raw) { return 'التواريخ في «' + col + '» تُقرأ بطريقتين، مثل «' + raw + '»: اليوم أولاً أم الشهر أولاً؟'; },
      rcHijri: function (col, n) { return 'في «' + col + '» ' + n + ' تاريخاً بالهجري لم أحسبها. حوّلها إلى ميلادي في ملفك أو استعمل قالبنا الجاهز.'; },
      notAllRead: function (list) { return 'لا أستطيع الحكم بعد: لم أقرأ ' + list.join('، ') + '. أكمل هذه البيانات أولاً.'; },
      rcAskUnit: function (col, kind) { return kind === 'money' ? 'لم يذكر الملف عملة «' + col + '». أهي بالريال أم بالهللة؟' : kind === 'duration' ? 'لم يذكر الملف وحدة «' + col + '». أهي بالأيام أم بالأسابيع أم بالأشهر؟' : 'لم يذكر الملف فترة «' + col + '». أهي مبيعات آخر 30 يوماً أم 60 أم 90، أم عدد أيام آخر، أم شهر واحد بعينه؟'; },
      rcUnit: { riyal: 'ريال', halala: 'هللة', day: 'أيام', week: 'أسابيع', month: 'أشهر', '30': 'آخر 30 يوماً', '60': 'آخر 60 يوماً', '90': 'آخر 90 يوماً', cal: 'شهر واحد بعينه', days: 'عدد أيام آخر', daysOk: 'تم', daysAria: 'عدد الأيام' },
      encTitle: 'أي سطر يظهر صحيحاً؟', encLead: 'لم أستطع أن أعرف بيقين كيف حُفظ هذا الملف. اختر السطر الذي تقرأ فيه كلماتك صحيحة:', encNone: 'إن لم يظهر أي منهما صحيحاً فاحفظ الملف من Excel بصيغة «CSV UTF-8» أو xlsx وارفعه مرة أخرى.', encCancelBtn: 'إلغاء', encCancel: 'لم يُقرأ الملف. احفظه بصيغة «CSV UTF-8» أو xlsx وارفعه مرة أخرى.',
      rcAskWait: 'لن أعرض أي نتيجة قبل أن تختار، حتى لا أحسب برقم خاطئ.',
      rcConflict: function (col, a, b) { return 'العمود «' + col + '» يخلط طريقتين للأرقام («' + a + '» و«' + b + '»)، فلا أستطيع قراءته بأمان. صحّحه في ملفك أو استعمل قالبنا الجاهز.'; },
      rcScale: function (col, x) { return 'عنوان «' + col + '» يقول إن المبالغ ' + (x >= 1e6 ? 'بالملايين' : 'بالآلاف') + '، فضربتها في ' + (x >= 1e6 ? 'مليون' : 'ألف') + '.'; },
      rcScaleUndo: 'لا، المبالغ كما هي',
      rcMerge: function (col, n) { return 'في «' + col + '» ' + n + ' أسماء مكتوبة بأكثر من شكل، مثل:'; }, rcMergeYes: 'اجمع كل اسم في واحد', rcMergeNo: 'اتركها منفصلة', rcMerged: 'جمعت الأسماء المتشابهة.',
      rcChecks: 'ما فحصته في ملفك:', rcNotChecked: 'ما لم أفحصه:', rcTemplate: 'قالبنا الجاهز (Excel)' },
    en: { lang: 'العربية', langAria: 'التبديل إلى العربية', buy: 'Full version', trial: 'Free trial', ready: 'Ready', dev: 'In development',
      sample: 'Sample data for illustration', gateTitle: 'This is part of the full version', gateLead: 'You are in the free trial. Try everything on the sample data; buying unlocks:',
      gatePay: 'The one-time price and how to pay are on the product page. Once the payment is confirmed, sign in with the e-mail you bought with and the full version opens here.', gateLeadOpen: 'Today the tool runs on a ready example. The full version has:', gatePayOpen: 'We are checking its accuracy on more files before we open it. Leave your number on the product page and we will tell you.', gateGoOpen: 'Leave your number', back: 'Back to the store', backShort: 'Store', gateGo: 'Ask for the full version', gateStay: 'Keep trying',
      footA: 'By DASHIO · ready digital solutions', footB: 'Everything is calculated in your browser; your data is not sent anywhere.', copied: 'Copied', copyFail: 'Copy failed. Select the text and copy it by hand',
      thinking: 'Reading the data…', read: 'DASHIO reading', readSub: 'Automatic analysis in your browser', s1: 'Read', s2: 'Understand', s3: 'Compare', s4: 'Recommend',
      fileBad: 'I could not read this file. Try Excel (xlsx) or CSV.', fileBig: 'The file is larger than 15 MB. Delete the columns or months you don’t need, or save it as CSV, then upload it again.', ownLimit: function (n) { return 'The trial analyses the first ' + n + ' rows of your file. The full version analyses all of it.'; },
      rcRead: function (rows, label, total) { return 'I read ' + rows + ' rows, and “' + label + '” adds up to ' + total + '. Does that match your file?'; },
      rcReadRows: function (rows) { return 'I read ' + rows + ' rows. Does that match the rows in your file?'; },
      rcYes: 'Yes, it matches', rcNo: 'It doesn’t match', rcOk: 'You confirmed the total and row count match your file.',
      rcNoHelp: 'Check how the columns were read below: pick the right amount column, and drop any total rows. If it still differs, use our ready template and upload it again.',
      rcAsk: function (col, raw) { return 'The numbers in “' + col + '” can be read two ways, like “' + raw + '”. Which does your file use?'; },
      rcAskDate: function (col, raw) { return 'The dates in “' + col + '” can be read two ways, like “' + raw + '”: day first or month first?'; },
      rcHijri: function (col, n) { return '“' + col + '” has ' + n + ' Hijri dates that I did not count. Convert them to Gregorian in your file or use our ready template.'; },
      notAllRead: function (list) { return 'I can’t say yet: I couldn’t read ' + list.join(', ') + '. Fill these in first.'; },
      rcAskUnit: function (col, kind) { return kind === 'money' ? 'The file doesn’t say the currency of “' + col + '”. Riyals or halalas?' : kind === 'duration' ? 'The file doesn’t say the unit of “' + col + '”. Days, weeks or months?' : 'The file doesn’t say the period of “' + col + '”. Sales in the last 30, 60 or 90 days, another number of days, or one named month?'; },
      rcUnit: { riyal: 'Riyals', halala: 'Halalas', day: 'Days', week: 'Weeks', month: 'Months', '30': 'Last 30 days', '60': 'Last 60 days', '90': 'Last 90 days', cal: 'One named month', days: 'Another number of days', daysOk: 'OK', daysAria: 'Number of days' },
      encTitle: 'Which line looks right?', encLead: 'I can’t tell for sure how this file was saved. Pick the line where your words read correctly:', encNone: 'If neither looks right, save the file from Excel as “CSV UTF-8” or xlsx and upload it again.', encCancelBtn: 'Cancel', encCancel: 'The file was not read. Save it as “CSV UTF-8” or xlsx and upload it again.',
      rcAskWait: 'I won’t show any result until you choose, so nothing is worked out from a wrong number.',
      rcConflict: function (col, a, b) { return 'The column “' + col + '” mixes two number styles (“' + a + '” and “' + b + '”), so I can’t read it safely. Fix it in your file or use our ready template.'; },
      rcScale: function (col, x) { return 'The heading “' + col + '” says the amounts are in ' + (x >= 1e6 ? 'millions' : 'thousands') + ', so I multiplied them by ' + (x >= 1e6 ? '1,000,000' : '1,000') + '.'; },
      rcScaleUndo: 'No, the amounts are as they are',
      rcMerge: function (col, n) { return 'In “' + col + '”, ' + n + ' names are written more than one way, like:'; }, rcMergeYes: 'Merge each into one', rcMergeNo: 'Keep them apart', rcMerged: 'Merged the similar names.',
      rcChecks: 'What I checked in your file:', rcNotChecked: 'What I didn’t check:', rcTemplate: 'Our ready template (Excel)' },
    ur: { lang: 'العربية', langAria: 'زبان', buy: 'مکمل ورژن', trial: 'مفت ٹرائل', ready: 'تیار', dev: 'زیر تعمیر',
      sample: 'وضاحت کے لیے فرضی ڈیٹا', gateTitle: 'یہ مکمل ورژن کا حصہ ہے', gateLead: 'آپ مفت ٹرائل میں ہیں۔ فرضی ڈیٹا پر سب کچھ آزمائیں؛ خریداری کے بعد یہ کھل جاتا ہے:',
      gatePay: 'ایک بار کی قیمت اور ادائیگی کا طریقہ پروڈکٹ کے صفحے پر ہے۔ ادائیگی کی تصدیق کے بعد اسی ای میل سے سائن اِن کریں جس سے خریدا، تو مکمل ورژن یہیں کھل جائے گا۔', gateGo: 'مکمل ورژن مانگیں', gateStay: 'ٹرائل جاری رکھیں',
      footA: 'DASHIO کی طرف سے · تیار ڈیجیٹل حل', footB: 'سارا حساب آپ کے براؤزر میں ہوتا ہے؛ آپ کا ڈیٹا کہیں نہیں بھیجا جاتا۔', copied: 'کاپی ہو گیا', copyFail: 'کاپی نہیں ہو سکا۔ متن منتخب کر کے خود کاپی کریں',
      thinking: 'ڈیٹا پڑھا جا رہا ہے…', read: 'DASHIO کا تجزیہ', readSub: 'آپ کے براؤزر میں خودکار تجزیہ', s1: 'پڑھنا', s2: 'سمجھنا', s3: 'موازنہ', s4: 'سفارش',
      fileBad: 'یہ فائل نہیں پڑھی جا سکی۔ Excel (xlsx) یا CSV آزمائیں۔', fileBig: 'فائل 15 MB سے بڑی ہے۔ غیر ضروری کالم یا مہینے حذف کریں، یا اسے CSV میں محفوظ کریں، پھر دوبارہ اپ لوڈ کریں۔', ownLimit: function (n) { return 'ٹرائل آپ کی فائل کی پہلی ' + n + ' قطاریں پڑھتا ہے۔ مکمل ورژن پوری فائل پڑھتا ہے۔'; },
      rcRead: function (rows, label, total) { return 'میں نے ' + rows + ' قطاریں پڑھیں، اور «' + label + '» کا کل ' + total + ' ہے۔ کیا یہ آپ کی فائل سے ملتا ہے؟'; },
      rcReadRows: function (rows) { return 'میں نے ' + rows + ' قطاریں پڑھیں۔ کیا یہ آپ کی فائل کی قطاروں سے ملتا ہے؟'; },
      rcYes: 'ہاں، ملتا ہے', rcNo: 'نہیں ملتا', rcOk: 'آپ نے تصدیق کی کہ کل رقم اور قطاریں آپ کی فائل سے ملتی ہیں۔',
      rcNoHelp: 'نیچے کالموں کی پہچان دیکھیں: رقم کا درست کالم چنیں اور ٹوٹل والی قطاریں ہٹا دیں۔ اگر فرق باقی رہے تو ہمارا تیار ٹیمپلیٹ استعمال کر کے دوبارہ اپ لوڈ کریں۔',
      rcAsk: function (col, raw) { return '«' + col + '» کے نمبر دو طرح پڑھے جا سکتے ہیں، جیسے «' + raw + '»۔ آپ کی فائل میں کون سا طریقہ ہے؟'; },
      rcAskDate: function (col, raw) { return '«' + col + '» کی تاریخیں دو طرح پڑھی جا سکتی ہیں، جیسے «' + raw + '»: پہلے دن یا پہلے مہینہ؟'; },
      rcHijri: function (col, n) { return '«' + col + '» میں ' + n + ' ہجری تاریخیں ہیں جو شمار نہیں کی گئیں۔ انہیں اپنی فائل میں عیسوی میں بدلیں یا ہمارا تیار ٹیمپلیٹ استعمال کریں۔'; },
      notAllRead: function (list) { return 'ابھی فیصلہ نہیں کیا جا سکتا: ' + list.join('، ') + ' نہیں پڑھے جا سکے۔ پہلے یہ مکمل کریں۔'; },
      rcAskUnit: function (col, kind) { return kind === 'money' ? 'فائل میں «' + col + '» کی کرنسی نہیں لکھی۔ ریال میں ہے یا ہللہ میں؟' : kind === 'duration' ? 'فائل میں «' + col + '» کی اکائی نہیں لکھی۔ دن، ہفتے یا مہینے؟' : 'فائل میں «' + col + '» کی مدت نہیں لکھی۔ پچھلے 30، 60 یا 90 دن، دنوں کی کوئی اور تعداد، یا کوئی ایک مہینہ؟'; },
      rcUnit: { riyal: 'ریال', halala: 'ہللہ', day: 'دن', week: 'ہفتے', month: 'مہینے', '30': 'پچھلے 30 دن', '60': 'پچھلے 60 دن', '90': 'پچھلے 90 دن', cal: 'ایک مخصوص مہینہ', days: 'دنوں کی کوئی اور تعداد', daysOk: 'ٹھیک', daysAria: 'دنوں کی تعداد' },
      encTitle: 'کون سی سطر درست دکھ رہی ہے؟', encLead: 'یقین سے معلوم نہیں ہو سکا کہ یہ فائل کیسے محفوظ کی گئی۔ وہ سطر چنیں جس میں آپ کے الفاظ درست پڑھے جا رہے ہیں:', encNone: 'اگر کوئی بھی درست نہ ہو تو فائل کو Excel سے «CSV UTF-8» یا xlsx میں محفوظ کر کے دوبارہ اپ لوڈ کریں۔', encCancelBtn: 'منسوخ', encCancel: 'فائل نہیں پڑھی گئی۔ اسے «CSV UTF-8» یا xlsx میں محفوظ کر کے دوبارہ اپ لوڈ کریں۔',
      rcAskWait: 'آپ کے انتخاب سے پہلے میں کوئی نتیجہ نہیں دکھاؤں گا، تاکہ غلط نمبر سے حساب نہ ہو۔',
      rcConflict: function (col, a, b) { return 'کالم «' + col + '» میں نمبر لکھنے کے دو طریقے ملے ہوئے ہیں («' + a + '» اور «' + b + '»)، اس لیے اسے محفوظ طریقے سے نہیں پڑھا جا سکتا۔ اپنی فائل میں درست کریں یا ہمارا تیار ٹیمپلیٹ استعمال کریں۔'; },
      rcScale: function (col, x) { return 'عنوان «' + col + '» کے مطابق رقمیں ' + (x >= 1e6 ? 'ملین' : 'ہزار') + ' میں ہیں، اس لیے انہیں ' + (x >= 1e6 ? '1,000,000' : '1,000') + ' سے ضرب دیا گیا۔'; },
      rcScaleUndo: 'نہیں، رقمیں جیسی ہیں ویسی ہیں',
      rcMerge: function (col, n) { return '«' + col + '» میں ' + n + ' نام ایک سے زیادہ طرح لکھے گئے ہیں، جیسے:'; }, rcMergeYes: 'ہر نام کو ایک کر دیں', rcMergeNo: 'الگ رہنے دیں', rcMerged: 'ملتے جلتے نام ایک کر دیے گئے۔',
      rcChecks: 'آپ کی فائل میں یہ جانچا گیا:', rcNotChecked: 'جو نہیں جانچا گیا:', rcTemplate: 'ہمارا تیار ٹیمپلیٹ (Excel)' }
  };
  var LANG_NAMES = { ar: 'العربية', en: 'English', ur: 'اردو' };
  function t(key) {
    var args = Array.prototype.slice.call(arguments, 1);
    // a word missing in Urdu falls back to English, never to Arabic
    var chain = DK.lang === 'ur' ? ['ur', 'en', 'ar'] : DK.lang === 'en' ? ['en', 'ar'] : ['ar', 'en'];
    var v = key;
    for (var i = 0; i < chain.length; i++) { var L = chain[i]; if (dict[L] && dict[L][key] !== undefined) { v = dict[L][key]; break; } if (BASE[L] && BASE[L][key] !== undefined) { v = BASE[L][key]; break; } }
    return typeof v === 'function' ? v.apply(null, args) : v;
  }
  DK.t = t;
  function applyLang() {
    var h = document.documentElement; h.lang = DK.lang; h.dir = DK.rtl() ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    document.querySelectorAll('[data-t-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-t-ph'))); });
    document.querySelectorAll('[data-t-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-t-aria'))); });
    document.querySelectorAll('[data-t-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-t-html')); }); // only for fixed strings written in the dictionaries
    if (product) document.title = DK.pick(product.name) + ' · DASHIO';
    var lb = document.getElementById('dk-lang'); if (lb && lb.tagName === 'SELECT') lb.value = DK.lang;
  }
  /** Switches the language; the choice is kept for the tools and for the store, so going back to the store keeps it. */
  DK.setLang = function (l) {
    l = DK.pickLang(l, null, null); DK.lang = l;
    try { localStorage.setItem('dk-lang', l); localStorage.setItem('project-os-language', l); } catch (e) { }
    try { var u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); history.replaceState(null, '', u.toString()); } } catch (e) { }
    applyLang(); document.dispatchEvent(new CustomEvent('dk:lang', { detail: l }));
  };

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
    var feats = (product.full && DK.pick(product.full)) || [];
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
      s.src = kitSrc ? new URL('../kit/vendor/xlsx.full.min.js', kitSrc).href : '../kit/vendor/xlsx.full.min.js';
      s.onload = function () { root.XLSX ? resolve(root.XLSX) : reject(new Error('xlsx')); };
      s.onerror = function () { xlsxLoading = null; reject(new Error('xlsx')); };
      root.document.head.appendChild(s);
    });
    return xlsxLoading;
  };
  if (root.document && root.addEventListener) root.addEventListener('load', function () { setTimeout(function () { (root.requestIdleCallback || function (f) { f(); })(function () { DK.needXlsx().catch(function () {}); }); }, 3000); });
  /** Reads an Excel or CSV file into {name, sheets:[{name, rows}]} using SheetJS (vendor/xlsx.full.min.js). */
  /** Reads an uploaded file into {name, encoding, sheets:[{name, rows, start, merges}]}. The only way a tool reads a file (guarded by
      no-private-reader.test.js). opts.keepRows keeps blank rows so row numbers match the buyer's file (start = first row's index, merges
      = merged cells); opts.fast skips Excel's display text (much faster on big sheets; values only). The store loads XLSX on first use (DK.needXlsx). */
  DK.readFile = function (file, opts) {
    if (file && file.size <= 15 * 1024 * 1024 && !root.XLSX && root.document) return DK.needXlsx().then(function () { return DK.readFile(file, opts); }, function () { throw new Error(t('fileBad')); });
    opts = opts || {};
    var fast = opts.fast ? { cellText: false, cellNF: false, cellHTML: false, dense: true } : {};
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('none'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error(t('fileBig')));
      if (!root.XLSX) return reject(new Error(t('fileBad')));
      var isText = /\.(csv|txt|tsv)$/i.test(file.name);
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error(t('fileBad'))); };
      fr.onload = function () {
        var finish = function (text, enc) {
          try {
            // raw: true keeps CSV cells as typed: SheetJS's own conversion read 12,50 as 1250 and 05/03/2026 month-first. The shared readers decide.
            var wb = isText ? root.XLSX.read(String(text).replace(/^\uFEFF/, ''), Object.assign({ type: 'string', raw: true, cellDates: false }, fast))
              : root.XLSX.read(new Uint8Array(fr.result), Object.assign({ type: 'array', cellDates: false }, fast));
            resolve({ name: file.name, encoding: enc || null, sheets: wb.SheetNames.map(function (n) {
              var ws = wb.Sheets[n], ref = ws['!ref'] ? root.XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0 } };
              return { name: n, rows: root.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: !!opts.keepRows }), start: ref.s.r, merges: ws['!merges'] || [] };
            }) });
          } catch (e) { reject(new Error(t('fileBad'))); }
        };
        if (!isText) return finish(null, null);
        // a text file is decoded from its bytes: UTF-8, UTF-16, or the Windows Arabic/Western code pages Excel still saves; asked when unsure
        var d = DK.decodeText(new Uint8Array(fr.result));
        if (d.sure) return finish(d.text, d.enc);
        DK.askEncoding(d.candidates).then(function (c) { finish(c.text, c.enc); }, function () { reject(new Error(t('encCancel'))); });
      };
      fr.readAsArrayBuffer(file);
    });
  };
  /** Asks the buyer which reading of a text file is right, showing a sample line of each. Resolves with the chosen candidate. */
  DK.askEncoding = function (cands) {
    return new Promise(function (resolve, reject) {
      var m = document.createElement('div'); m.className = 'dk-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = '<div class="box"><h2>' + DK.esc(t('encTitle')) + '</h2><p>' + DK.esc(t('encLead')) + '</p>' +
        cands.map(function (c, i) { return '<button type="button" class="dk-enc" data-i="' + i + '"><span data-raw dir="auto">' + DK.esc(c.sample || '—') + '</span></button>'; }).join('') +
        '<p class="note">' + DK.esc(t('encNone')) + '</p><div class="row"><button type="button" class="sm" data-x>' + DK.esc(t('encCancelBtn')) + '</button></div></div>';
      document.body.appendChild(m);
      var done = function (c) { m.remove(); c ? resolve(c) : reject(new Error('cancel')); };
      m.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-x')) done(null); else done(cands[+b.dataset.i]); });
      var first = m.querySelector('.dk-enc'); if (first) first.focus();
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
    sheets.forEach(function (s) { var ws = root.XLSX.utils.aoa_to_sheet(s.rows); if (DK.rtl()) ws['!views'] = [{ RTL: true }]; if (s.cols) ws['!cols'] = s.cols; root.XLSX.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31)); });
    if (DK.rtl()) wb.Workbook = { Views: [{ RTL: true }] };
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
      var rtl = DK.rtl(), n = labels.length;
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
      var rtl = DK.rtl(), bw = (W - padL - padR) / Math.max(n, 1);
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
  /** The read check, shown before any result (owner 2026-12-23: no silent guess). o = {
       rows, total (number|null), totalLabel, fmtTotal(fn),
       asks: [{key, column, raw, dot, comma}] or [{kind:'date', key, column, raw, dmy, mdy}]  readable two ways: no result until the buyer answers (onStyle gets 'dot'|'comma'|'dmy'|'mdy'),
       hijri: [{column, count}]                     Hijri dates not counted,
       asks of kind 'money'|'duration'|'period' come from DK.unitGate(...).ask (onStyle gets the option: riyal/halala, day/week/month, 30/90/month),
       conflicts: [{column, a, b}]                  a column mixing two styles: cannot be read safely,
       scales: [{key, column, factor, on}]          a heading that says thousands or millions,
       merges: [{column, groups:[{forms:[{name}]}], merged}]  spellings that look like one name,
       checks: [text], notChecked: [text], template: url, confirmed: bool,
       onStyle(key, 'dot'|'comma'), onScale(key, on), onMerge(column, yes), onConfirm(yes) }
     Returns true when the result may be shown (nothing left to ask and nothing unreadable). */
  /** A typed number of days (1–366) as an answer to «which period?»: a small field and its button; DK.daysValue reads it. */
  DK.daysField = function (key, label, ok, aria) {
    return '<span class="dk-days"><label><span>' + DK.esc(label) + '</span> <input type="text" inputmode="numeric" size="4" maxlength="3" data-rc-days="' + DK.esc(key) + '" aria-label="' + DK.esc(aria || label) + '"></label> <button type="button" class="sm" data-rc-daysok="' + DK.esc(key) + '">' + DK.esc(ok || 'OK') + '</button></span>';
  };
  /** The number in the days field next to that button, or null (and the field marked) when it is not a whole number from 1 to 366. */
  DK.daysValue = function (btn) {
    var box = btn.closest('.dk-days'), inp = box && box.querySelector('input'); if (!inp) return null;
    var r = DK.readTyped(inp.value, { integer: true }), n = r && r.value;
    if (typeof n !== 'number' || !isFinite(n) || n < 1 || n > 366 || Math.round(n) !== n) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); return null; }
    inp.removeAttribute('aria-invalid'); return n;
  };
  DK.readCheck = function (holder, o) {
    var F = o.fmtTotal || fmt, h = '', blocked = (o.asks && o.asks.length) || (o.conflicts && o.conflicts.length);
    (o.asks || []).forEach(function (a) {
      if (a.kind === 'money' || a.kind === 'duration' || a.kind === 'period') {
        var U = t('rcUnit');
        h += '<div class="dk-rc-ask" role="group"><p>' + DK.esc(t('rcAskUnit', a.column, a.kind)) + '</p><div class="row">' + (a.options || []).map(function (op) { var lab = U && U[op === 'month' && a.kind === 'period' ? 'cal' : op] || op; if (op === 'days') return DK.daysField(a.key, lab, U && U.daysOk, U && U.daysAria); return '<button type="button" class="sm" data-rc-style="' + DK.esc(op) + '" data-rc-key="' + DK.esc(a.key) + '">' + DK.esc(lab) + '</button>'; }).join('') + '</div></div>';
        return;
      }
      if (a.kind === 'date') {
        var dl = function (d) { return d.getDate() + ' ' + DK.monthName(d) + ' ' + d.getFullYear(); };
        h += '<div class="dk-rc-ask" role="group"><p>' + DK.esc(t('rcAskDate', a.column, a.raw)) + '</p><div class="row">' +
          '<button type="button" class="sm" data-rc-style="dmy" data-rc-key="' + DK.esc(a.key) + '">' + DK.esc(dl(a.dmy)) + '</button>' +
          '<button type="button" class="sm" data-rc-style="mdy" data-rc-key="' + DK.esc(a.key) + '">' + DK.esc(dl(a.mdy)) + '</button></div></div>';
        return;
      }
      h += '<div class="dk-rc-ask" role="group"><p>' + DK.esc(t('rcAsk', a.column, a.raw)) + '</p><div class="row">' +
        '<button type="button" class="sm" data-rc-style="dot" data-rc-key="' + DK.esc(a.key) + '">' + DK.esc(a.raw) + ' = ' + DK.esc(fmt(a.dot, Math.round(a.dot) === a.dot ? 0 : 2)) + '</button>' +
        '<button type="button" class="sm" data-rc-style="comma" data-rc-key="' + DK.esc(a.key) + '">' + DK.esc(a.raw) + ' = ' + DK.esc(fmt(a.comma, Math.round(a.comma) === a.comma ? 0 : (String(a.comma).split('.')[1] || '').length)) + '</button></div></div>';
    });
    if (o.asks && o.asks.length) h += '<p class="note">' + DK.esc(t('rcAskWait')) + '</p>';
    (o.hijri || []).forEach(function (x) { h += '<p class="dk-rc-bad" role="alert">' + DK.esc(t('rcHijri', x.column, fmt(x.count))) + (o.template ? ' <a href="' + DK.esc(o.template) + '" download>' + DK.esc(t('rcTemplate')) + '</a>' : '') + '</p>'; });
    (o.conflicts || []).forEach(function (c) { h += '<p class="dk-rc-bad" role="alert">' + DK.esc(t('rcConflict', c.column, c.a, c.b)) + (o.template ? ' <a href="' + DK.esc(o.template) + '" download>' + DK.esc(t('rcTemplate')) + '</a>' : '') + '</p>'; });
    if (!blocked) {
      h += '<div class="dk-rc-total"><p>' + DK.esc(o.total === null || o.total === undefined ? t('rcReadRows', fmt(o.rows)) : t('rcRead', fmt(o.rows), o.totalLabel, F(o.total))) + '</p>' +
        (o.confirmed ? '<p class="ok">' + DK.esc(t('rcOk')) + '</p>' : '<div class="row"><button type="button" class="sm" data-rc-confirm="1">' + DK.esc(t('rcYes')) + '</button><button type="button" class="sm" data-rc-confirm="0">' + DK.esc(t('rcNo')) + '</button></div>') +
        (o.confirmed === false ? '<p class="note">' + DK.esc(t('rcNoHelp')) + (o.template ? ' <a href="' + DK.esc(o.template) + '" download>' + DK.esc(t('rcTemplate')) + '</a>' : '') + '</p>' : '') + '</div>';
      (o.scales || []).forEach(function (s) { if (s.on) h += '<p class="note">' + DK.esc(t('rcScale', s.column, s.factor)) + ' <button type="button" class="sm" data-rc-scale="' + DK.esc(s.key) + '">' + DK.esc(t('rcScaleUndo')) + '</button></p>'; });
      (o.merges || []).forEach(function (m) {
        if (!m.groups || !m.groups.length) return;
        if (m.merged) { h += '<p class="note">' + DK.esc(t('rcMerged')) + '</p>'; return; }
        h += '<div class="dk-rc-merge"><p>' + DK.esc(t('rcMerge', m.column, m.groups.length)) + '</p><ul>' + m.groups.slice(0, 4).map(function (g) { return '<li data-raw>' + g.forms.map(function (f) { return '«' + DK.esc(f.name) + '»'; }).join(' · ') + '</li>'; }).join('') + '</ul><div class="row">' +
          '<button type="button" class="sm" data-rc-merge="1" data-rc-col="' + DK.esc(m.column) + '">' + DK.esc(t('rcMergeYes')) + '</button><button type="button" class="sm" data-rc-merge="0" data-rc-col="' + DK.esc(m.column) + '">' + DK.esc(t('rcMergeNo')) + '</button></div></div>';
      });
      if (o.checks && o.checks.length) h += '<details class="dk-rc-checks"><summary>' + DK.esc(t('rcChecks')) + '</summary><ul>' + o.checks.map(function (c) { return '<li>' + DK.esc(c) + '</li>'; }).join('') + '</ul>' +
        (o.notChecked && o.notChecked.length ? '<p>' + DK.esc(t('rcNotChecked')) + '</p><ul>' + o.notChecked.map(function (c) { return '<li>' + DK.esc(c) + '</li>'; }).join('') + '</ul>' : '') + '</details>';
    }
    holder.innerHTML = h; holder.hidden = !h; holder.classList.add('dk-rc');
    holder.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.rcStyle && o.onStyle) o.onStyle(b.dataset.rcKey, b.dataset.rcStyle);
      if (b.dataset.rcDaysok !== undefined && o.onStyle) { var n = DK.daysValue(b); if (n) o.onStyle(b.dataset.rcDaysok, String(n)); }
      else if (b.dataset.rcConfirm && o.onConfirm) o.onConfirm(b.dataset.rcConfirm === '1');
      else if (b.dataset.rcScale && o.onScale) o.onScale(b.dataset.rcScale, false);
      else if (b.dataset.rcMerge && o.onMerge) o.onMerge(b.dataset.rcCol, b.dataset.rcMerge === '1');
    };
    return !blocked;
  };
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
        '<select class="sm dk-langsel" id="dk-lang" aria-label="Language · اللغة · زبان">' + LANGS.map(function (l) { return '<option value="' + l + '">' + LANG_NAMES[l] + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="primary sm lock" id="dk-buy"></button></div>';
      var bk = top.querySelector('[data-dk-back]'); if (bk) bk.addEventListener('click', function () { try { sessionStorage.setItem('dashio.store.restore', '1'); } catch (e) { } });
      top.querySelector('#dk-lang').addEventListener('change', function (e) { DK.setLang(e.target.value); });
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
      if (q('[data-dk-name]')) q('[data-dk-name]').textContent = DK.pick(p.name);
      if (q('[data-dk-tag]')) q('[data-dk-tag]').textContent = p.tagline ? DK.pick(p.tagline) : 'DASHIO';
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
