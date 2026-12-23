/* Quote Builder engine — DASHIO ready solutions.
   Pure functions, no DOM: reads rough WhatsApp-style lines, computes the quote, writes the amount in words
   (Arabic tafqeet and English), and reviews the quote before it is sent.
   Node: const QE = require('./engine.js');  Browser: window.QuoteEngine (load after ../_kit/kit.js). */
(function (root, factory) {
  var DK = (typeof module !== 'undefined' && module.exports) ? require('../_kit/kit.js') : root.DK;
  var api = factory(DK);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QuoteEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';

  /* ================= helpers ================= */
  function r2(x) { x = +x || 0; return Math.round((x + (x >= 0 ? 1 : -1) * Number.EPSILON) * 100) / 100; }
  function num(v) { return DK.num(v, 0); }
  function fmt(n, d) { return DK.fmt(n, d); }
  function money(n, lang, d) { return lang === 'en' ? 'SAR ' + fmt(n, d) : fmt(n, d) + ' ر.س'; }
  function pct(x) { return isFinite(x) ? fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%' : '—'; }
  function L(lang, ar, en) { return lang === 'en' ? en : ar; }

  /* Length-preserving fold for matching (same index in folded and original text). */
  function fold(s) {
    return String(s).replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[A-Z]/g, function (c) { return c.toLowerCase(); });
  }

  /* ================= units ================= */
  var UNITS = {
    unit: { ar: 'وحدة', en: 'unit', syn: ['وحده', 'وحدات', 'unit', 'units'] },
    pc: { ar: 'حبة', en: 'pc', syn: ['حبه', 'حبات', 'قطعه', 'قطع', 'pcs', 'pc', 'piece', 'pieces', 'nos'] },
    m: { ar: 'م.ط', en: 'm', syn: ['متر طولي', 'م.ط', 'م ط', 'م', 'متر', 'امتار', 'مترات', 'meters', 'meter', 'metres', 'metre', 'lm', 'm'] },
    m2: { ar: 'م²', en: 'm²', syn: ['م²', 'm²', 'متر مربع', 'مترمربع', 'امتار مربعه', 'sqm', 'sq m', 'sq.m', 'square meters', 'square meter'] },
    m3: { ar: 'م³', en: 'm³', syn: ['م³', 'm³', 'متر مكعب', 'امتار مكعبه', 'cbm', 'cubic meters', 'cubic meter'] },
    kg: { ar: 'كجم', en: 'kg', syn: ['كيلوجرام', 'كيلو جرام', 'كجم', 'كغ', 'كيلو', 'kgs', 'kg', 'kilos', 'kilo'] },
    ton: { ar: 'طن', en: 'ton', syn: ['اطنان', 'طن', 'tonnes', 'tonne', 'tons', 'ton'] },
    l: { ar: 'لتر', en: 'L', syn: ['لترات', 'لتر', 'liters', 'liter', 'litres', 'litre', 'ltr'] },
    hour: { ar: 'ساعة', en: 'hour', syn: ['ساعات', 'ساعه', 'hours', 'hour', 'hrs', 'hr'] },
    day: { ar: 'يوم', en: 'day', syn: ['ايام', 'يوم', 'days', 'day'] },
    week: { ar: 'أسبوع', en: 'week', syn: ['اسابيع', 'اسبوع', 'weeks', 'week'] },
    month: { ar: 'شهر', en: 'month', syn: ['اشهر', 'شهور', 'شهر', 'months', 'month'] },
    visit: { ar: 'زيارة', en: 'visit', syn: ['زيارات', 'زياره', 'visits', 'visit'] },
    point: { ar: 'نقطة', en: 'point', syn: ['نقاط', 'نقطه', 'points', 'point'] },
    roll: { ar: 'لفة', en: 'roll', syn: ['لفات', 'لفه', 'rolls', 'roll'] },
    box: { ar: 'كرتون', en: 'box', syn: ['كراتين', 'كرتون', 'cartons', 'carton', 'boxes', 'box'] },
    bag: { ar: 'كيس', en: 'bag', syn: ['اكياس', 'كيس', 'sacks', 'sack', 'bags', 'bag'] },
    set: { ar: 'طقم', en: 'set', syn: ['اطقم', 'طقم', 'sets', 'set'] },
    trip: { ar: 'نقلة', en: 'trip', syn: ['نقلات', 'نقله', 'رحلات', 'رحله', 'trips', 'trip', 'loads', 'load'] },
    page: { ar: 'صفحة', en: 'page', syn: ['صفحات', 'صفحه', 'pages', 'page'] },
    word: { ar: 'كلمة', en: 'word', syn: ['كلمات', 'كلمه', 'words', 'word'] },
    service: { ar: 'خدمة', en: 'service', syn: ['خدمات', 'خدمه', 'services', 'service'] },
    project: { ar: 'مشروع', en: 'project', syn: ['مشاريع', 'مشروع', 'projects', 'project'] },
    lot: { ar: 'مقطوعية', en: 'lump sum', syn: ['مقطوعيه', 'مقطوع', 'lump sum', 'lumpsum', 'l.s', 'ls', 'lot'] }
  };
  var UNIT_KEYS = Object.keys(UNITS);
  function unitLabel(key, lang) { return UNITS[key] ? UNITS[key][lang === 'en' ? 'en' : 'ar'] : ''; }

  /* ---- phrase lists (folded spellings) ---- */
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  var BOUND = '(?=$|[\\s.,،؛:;)\\-/!?])';
  function startRe(list) { return new RegExp('^(?:' + list.slice().sort(function (a, b) { return b.length - a.length; }).map(esc).join('|') + ')' + BOUND); }
  function endRe(list) { return new RegExp('(?:^|[\\s(])(' + list.slice().sort(function (a, b) { return b.length - a.length; }).map(esc).join('|') + ')$'); }
  var unitList = []; UNIT_KEYS.forEach(function (k) { UNITS[k].syn.forEach(function (s) { unitList.push([fold(s), k]); }); });
  unitList.sort(function (a, b) { return b[0].length - a[0].length; });
  var UNIT_RE = new RegExp('^(?:' + unitList.map(function (u) { return '(' + esc(u[0]) + ')'; }).join('|') + ')' + BOUND);
  function matchUnit(a) { var m = a.match(UNIT_RE); if (!m) return null; for (var i = 1; i < m.length; i++) if (m[i] !== undefined) return { key: unitList[i - 1][1], len: m[0].length }; return null; }

  var CURRENCY = ['ريال سعودي', 'ريالات', 'ريال', 'ر.س', 'ر س', 'رس', 'sar', 'sr', 'riyals', 'riyal', 'rs', '﷼'];
  var CUR_START = startRe(CURRENCY), CUR_END = endRe(CURRENCY);
  var PRICE_BEFORE = ['بسعر الوحده', 'سعر الوحده', 'بسعر', 'سعر', 'السعر', 'بقيمه', 'قيمه', 'القيمه', 'بمبلغ', 'مبلغ', 'المبلغ', 'unit price', 'price', 'rate', 'at', 'for', '@', 'ب', 'بـ', 'على'];
  var EACH_BEFORE = ['الواحده', 'الواحد', 'للواحد', 'للواحده', 'للوحده', 'الوحده', 'للحبه', 'الحبه', 'each', 'per unit', 'ea'];
  var TOTAL_BEFORE = ['بالاجمالي', 'باجمالي', 'الاجمالي', 'اجمالي', 'المجموع', 'مجموع', 'in total', 'total price', 'total', 'lump sum', 'lumpsum', 'بمبلغ مقطوع', 'مقطوعيه', 'مقطوع'];
  var QTY_BEFORE = ['العدد', 'عدد', 'الكميه', 'كميه', 'quantity', 'qty'];
  var SPEC_BEFORE = ['مقاسات', 'مقاس', 'قياس', 'size', 'موديل', 'model', 'رقم', 'سنه', 'year', 'no.', '#'];
  var PRICE_RE = endRe(PRICE_BEFORE), EACH_RE = endRe(EACH_BEFORE), TOTALB_RE = endRe(TOTAL_BEFORE), QTYB_RE = endRe(QTY_BEFORE), SPECB_RE = endRe(SPEC_BEFORE);
  var PER_AFTER = [['للمتر المربع', 'm2'], ['للمتر المكعب', 'm3'], ['للمتر', 'm'], ['المتر', 'm'], ['للوحده', 'unit'], ['الوحده', 'unit'], ['للواحد', null], ['للواحده', null], ['الواحد', null], ['الواحده', null],
    ['للحبه', 'pc'], ['الحبه', 'pc'], ['للقطعه', 'pc'], ['للزياره', 'visit'], ['الزياره', 'visit'], ['للساعه', 'hour'], ['الساعه', 'hour'], ['لليوم', 'day'], ['للشهر', 'month'], ['شهريا', 'month'],
    ['للنقطه', 'point'], ['النقطه', 'point'], ['للطن', 'ton'], ['للكيلو', 'kg'], ['للنقله', 'trip'], ['للصفحه', 'page'], ['للكلمه', 'word'], ['للطقم', 'set'], ['للكرتون', 'box'], ['للكيس', 'bag'], ['للفه', 'roll'],
    ['per square meter', 'm2'], ['per sqm', 'm2'], ['per m²', 'm2'], ['per meter', 'm'], ['per m', 'm'], ['per unit', 'unit'], ['per piece', 'pc'], ['per pc', 'pc'], ['per hour', 'hour'], ['per hr', 'hour'], ['per day', 'day'],
    ['per visit', 'visit'], ['per month', 'month'], ['per point', 'point'], ['per page', 'page'], ['per word', 'word'], ['each', null], ['ea', null], ['apiece', null],
    ['/m²', 'm2'], ['/m', 'm'], ['/unit', 'unit'], ['/pc', 'pc'], ['/hr', 'hour'], ['/hour', 'hour'], ['/h', 'hour'], ['/day', 'day'], ['/month', 'month'], ['/visit', 'visit'], ['/point', 'point'], ['/kg', 'kg'], ['/ton', 'ton'], ['/page', 'page'], ['/word', 'word']];
  PER_AFTER.sort(function (a, b) { return b[0].length - a[0].length; });
  var PER_RE = new RegExp('^(?:' + PER_AFTER.map(function (p) { return '(' + esc(p[0]) + ')'; }).join('|') + ')' + BOUND);
  function matchPer(a) { var m = a.match(PER_RE); if (!m) return null; for (var i = 1; i < m.length; i++) if (m[i] !== undefined) return { unit: PER_AFTER[i - 1][1], len: m[0].length }; return null; }
  var TOTAL_AFTER_RE = startRe(['للكل', 'للجميع', 'اجمالي', 'الاجمالي', 'بالاجمالي', 'in total', 'total', 'for all', 'مقطوعيه', 'مقطوع', 'lump sum']);
  var SPEC_AFTER_RE = startRe(['حصان', 'hp', 'بوصه', 'انش', 'inches', 'inch', 'مم', 'ملم', 'ملي', 'mm', 'سم', 'cm', 'كيلو واط', 'kw', 'واط', 'watt', 'w', 'فولت', 'volt', 'v', 'امبير', 'amp', 'btu', 'وحده حراريه', 'ml', 'مل', 'gb', 'جيجا', 'tb', 'درجه', '%', '"', 'mp']);
  var MULT_RE = /^(k|الف|الاف|مليون|million|thousand)(?=$|[\s.,،;)\-/])/;
  var AC_RE = /(مكيف|مكيفات|سبليت|split|شباك|كاسيت|cassette|دولابي|مركزي|تكييف|تكيف|\bac\b|a\/c|chiller|تشيلر)/;
  var LOT_RE = /(مقطوعيه|مقطوع|lump ?sum|(^|\s)l\.?s(\s|$))/;
  var WORD_NUM = { 'واحد': 1, 'واحده': 1, 'اثنين': 2, 'اثنان': 2, 'ثنتين': 2, 'ثلاث': 3, 'ثلاثه': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'ثمان': 8, 'ثماني': 8, 'ثمانيه': 8, 'تسع': 9, 'تسعه': 9, 'عشره': 10,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12 };

  /* ================= smart entry: one line ================= */
  function clean(raw) {
    var s = String(raw === null || raw === undefined ? '' : raw);
    s = s.replace(/[\u064B-\u065F\u0670\u0640\u200C-\u200F\u202A-\u202E]/g, '');
    s = s.replace(/^\s*(?:[-–•▪◦·]+|\(?[0-9٠-٩]{1,2}\s*[).\-–](?=\s)|\(?[0-9٠-٩]{1,2}\s*[)\-–](?=\s*[^\d\s٠-٩]))\s*/, '');
    s = DK.latinDigits(s).replace(/٫/g, '.').replace(/٬/g, ',');
    s = s.replace(/[×✕✖*]/g, ' x ');
    s = s.replace(/(\d)\s*[xX](?=\s*\d)/g, '$1 x ').replace(/(\d)[xX](?=\s|$)/g, '$1 x').replace(/(^|\s)[xX](?=\s*\d)/g, '$1x ');
    s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
    s = s.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');
    s = s.replace(/(?<![A-Za-z\u0621-\u064A])([mM]|م)\s?(?:2|²|\^2)(?![\d.])/g, '$1²').replace(/(?<![A-Za-z\u0621-\u064A])([mM]|م)\s?(?:3|³|\^3)(?![\d.])/g, '$1³');
    s = s.replace(/(\d)(?=[^\d\s.,\-+)\]²³%"])/g, '$1 ');
    s = s.replace(/([^\d\s.,\-+(\[#])(?=\d)/g, '$1 ');
    s = s.replace(/\s+/g, ' ').trim();
    // number words that stand alone ("مكيف واحد", "three hours")
    s = s.split(' ').map(function (w, i, arr) { var k = fold(w); return Object.prototype.hasOwnProperty.call(WORD_NUM, k) && !(k === 'عشره' && i > 0 && /عشر/.test(fold(arr[i - 1]))) ? '⁅' + WORD_NUM[k] : w; }).join(' ');
    return s;
  }

  function parseLine(raw) {
    var o = clean(raw);
    var wordNums = {};
    o = o.replace(/⁅(\d+)/g, function (m, d, idx) { wordNums[idx] = true; return d + ' '.repeat(m.length - d.length); }).replace(/\s+$/, '');
    var f = fold(o), flags = [], nums = [], m, re = /\d+(?:\.\d+)?/g;
    while ((m = re.exec(f))) nums.push({ v: parseFloat(m[0]), s: m.index, e: m.index + m[0].length, p: 0, q: 0, kill: [[m.index, m.index + m[0].length]], word: !!wordNums[m.index] });
    var lot = LOT_RE.test(f);
    nums.forEach(function (n, i) {
      var after = f.slice(n.e), lead = after.length - after.replace(/^\s+/, '').length, a = after.slice(lead), pos = n.e + lead;
      function eat(len) { n.kill.push([pos, pos + len]); var rest = a.slice(len); var l2 = rest.length - rest.replace(/^\s+/, '').length; pos += len + l2; a = rest.slice(l2); }
      var mm = a.match(MULT_RE); if (mm) { n.v *= /مليون|million/.test(mm[1]) ? 1e6 : 1e3; eat(mm[0].length); }
      var before = f.slice(0, n.s).replace(/\s+$/, ''), b;
      if (SPEC_AFTER_RE.test(a) || SPECB_RE.test(before)) { n.spec = true; return; }
      if (/^x\s*\d/.test(a)) { n.pairNext = true; }
      var unitHere = matchUnit(a);
      if (unitHere && unitHere.key === 'ton' && AC_RE.test(before.split(' ').slice(-4).join(' '))) { n.spec = true; return; }
      if (CUR_START.test(a)) { n.p += 3; n.cur = true; eat(a.match(CUR_START)[0].length); }
      var per = matchPer(a);
      if (per) { n.p += 3; n.each = true; n.perUnit = per.unit; eat(per.len); }
      else if (TOTAL_AFTER_RE.test(a)) { n.p += 3; n.total = true; eat(a.match(TOTAL_AFTER_RE)[0].length); }
      else if (!n.cur && unitHere && !n.pairNext) { n.q += 3; n.unit = unitHere.key; n.unitKill = [pos, pos + unitHere.len]; eat(unitHere.len); if (/^x\s*\d/.test(a)) n.pairNext = true; }
      else if (!n.cur && /^x(\s|$)/.test(a) && !/^x\s*\d/.test(a)) { n.q += 4; n.xItem = true; eat(1); }
      else if (!n.cur && /^[a-z\u0621-\u064A]/.test(a) && Math.round(n.v) === n.v && n.v <= 100000) { n.q += 1; n.counted = true; }
      if (!a) n.p += 1;
      if ((b = before.match(EACH_RE))) { n.p += 3; n.each = true; n.kill.push([n.s - (f.slice(0, n.s).length - before.length) - b[1].length, n.s]); }
      else if ((b = before.match(TOTALB_RE))) { n.p += 3; n.total = true; n.kill.push([before.length - b[1].length, n.s]); }
      else if ((b = before.match(PRICE_RE))) { n.p += 3; n.kill.push([before.length - b[1].length, n.s]); }
      else if ((b = before.match(QTYB_RE))) { n.q += 3; n.kill.push([before.length - b[1].length, n.s]); }
      else if ((b = before.match(CUR_END))) { n.p += 3; n.kill.push([before.length - b[1].length, n.s]); }
      else if (/(^|\s)x$/.test(before) && !(i > 0 && /^\s*x\s*$/.test(f.slice(nums[i - 1].unitKill ? nums[i - 1].unitKill[1] : nums[i - 1].e, n.s)))) { n.q += 4; n.xItem = true; n.kill.push([before.length - 1, n.s]); }
      if (n.word) n.q += 2;
      if (n.v >= 100 && !n.unit && !n.counted) n.p += 0.5;
    });
    var cands = nums.filter(function (n) { return !n.spec; }), ambiguous = false;
    // "A x B" pairs: one side is the quantity, the other the price
    for (var i = 0; i < nums.length - 1; i++) {
      var A = nums[i], B = nums[i + 1];
      var gapFrom = A.unitKill ? A.unitKill[1] : A.e;
      if (!/^\s*x\s*$/.test(f.slice(gapFrom, B.s))) continue;
      var afterB = f.slice(B.e).replace(/^\s+/, '');
      if (A.spec || B.spec || SPEC_AFTER_RE.test(afterB)) { A.spec = B.spec = true; continue; }
      var xs = f.indexOf('x', gapFrom), kx = [xs, xs + 1];
      var qn, pn;
      if (A.unit && !B.unit) { qn = A; pn = B; }
      else if (B.unit && !A.unit) { qn = B; pn = A; }
      else if (A.p > B.p) { qn = B; pn = A; }
      else if (B.p > A.p) { qn = A; pn = B; }
      else { qn = A; pn = B; if (A.v > B.v * 5 && Math.round(B.v) === B.v && B.v <= 100) { qn = B; pn = A; } }
      if (!(A.unit || B.unit) && Math.max(A.p, B.p) < 3) ambiguous = true;
      qn.q += 4; pn.p += 4; pn.kill.push(kx);
    }
    cands = nums.filter(function (n) { return !n.spec; });
    var priceN = null, qtyN = null;
    var withP = cands.filter(function (n) { return n.p > 0; });
    if (withP.length) {
      priceN = withP.reduce(function (best, n) { return (n.p > best.p || (n.p === best.p && n.s > best.s)) && !(n.q >= 3 && n.p < 3) ? n : best; }, withP[0]);
      if (priceN.q >= 3 && priceN.p < 3) { var alt = withP.filter(function (n) { return n !== priceN && !(n.q >= 3 && n.p < 3); }); priceN = alt.length ? alt[alt.length - 1] : null; }
    }
    if (!priceN && cands.length >= 2) priceN = cands.slice().sort(function (a, b) { return a.q - b.q || b.s - a.s; })[0];
    else if (!priceN && cands.length === 1 && cands[0].q === 0) priceN = cands[0];
    var rest = cands.filter(function (n) { return n !== priceN; });
    if (rest.length) qtyN = rest.reduce(function (best, n) { return n.q > best.q ? n : best; }, rest[0]);
    var extras = rest.filter(function (n) { return n !== qtyN; });

    var qty = qtyN ? qtyN.v : 1, price = 0, unit = '', unitGuess = false;
    if (qtyN && qtyN.unit) unit = qtyN.unit;
    else if (priceN && priceN.perUnit) { unit = priceN.perUnit; }
    else if (!qtyN && (lot || (priceN && priceN.total))) unit = 'lot';
    else if (qtyN && qtyN.counted) { unit = 'unit'; unitGuess = true; }
    else if (qtyN) { unit = 'unit'; unitGuess = true; }
    else { unit = 'lot'; unitGuess = !lot; }
    if (priceN) {
      price = priceN.v;
      if (priceN.total && qty > 0 && qtyN) { price = r2(priceN.v / qty); flags.push('fromTotal'); }
    }
    // description: the original text without the numbers and words that were understood
    var kills = [];
    [priceN, qtyN].forEach(function (n) { if (n) kills = kills.concat(n.kill); });
    if (qtyN && qtyN.unitKill) kills.push(qtyN.unitKill);
    if (lot) { var lm = f.match(LOT_RE); if (lm) { var li = f.indexOf(lm[0]) + (lm[0].length - lm[0].replace(/^\s/, '').length); kills.push([li, li + lm[0].trim().length]); } }
    var keep = o.split('').map(function () { return true; });
    kills.forEach(function (k) { for (var j = Math.max(0, k[0]); j < Math.min(o.length, k[1]); j++) keep[j] = false; });
    var desc = o.split('').filter(function (c, j) { return keep[j]; }).join('');
    desc = tidy(desc);
    if (desc.length < 3 && qtyN && qtyN.unitKill) { // the unit word was the description ("3 نقاط")
      var keep2 = keep.slice(); for (var j2 = qtyN.unitKill[0]; j2 < qtyN.unitKill[1]; j2++) keep2[j2] = true;
      desc = tidy(o.split('').filter(function (c, j) { return keep2[j]; }).join(''));
    }
    // confidence
    var c = 1;
    if (!priceN) { c = 0.35; flags.push('noPrice'); }
    else if (priceN.p < 3) { c -= 0.18; flags.push('priceGuess'); }
    if (!qtyN) { if (unit !== 'lot' || unitGuess) { c -= 0.1; flags.push('qtyDefault'); } }
    else if (qtyN.q < 3) { c -= qtyN.counted ? 0.04 : 0.15; if (!qtyN.counted) flags.push('qtyGuess'); }
    if (unitGuess && qtyN) { c -= 0.04; flags.push('unitGuess'); }
    if (ambiguous) { c -= 0.22; flags.push('pairGuess'); }
    if (extras.length) { c -= 0.12 * extras.length; flags.push('extraNumbers'); }
    if (desc.replace(/[^\p{L}]/gu, '').length < 3) { c -= 0.3; flags.push('noDesc'); }
    c = Math.max(0.05, Math.min(1, c));
    if (/^[a-z]/.test(desc)) desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    return { desc: desc, qty: qty, unit: unit, price: price, conf: Math.round(c * 100) / 100, level: c >= 0.8 ? 'high' : c >= 0.55 ? 'mid' : 'low', flags: flags, raw: String(raw === null || raw === undefined ? '' : raw).trim() };
  }
  function tidy(s) {
    var t = s.replace(/(\d) x (?=\d)/g, '$1×').replace(/\s+/g, ' ').replace(/\s+([,.،:؛;)])/g, '$1').replace(/\(\s*\)/g, '').trim();
    for (var k = 0; k < 3; k++) {
      t = t.replace(/^[\s\-–—:،,.؛;@/x]+|[\s\-–—:،,.؛;@/(]+$/gi, '').trim();
      t = t.replace(/(?:^|\s)(?:و|ب|بـ|على|عدد|بسعر|سعر|at|for|@|x|and|of|ب سعر)$/i, '').trim();
      t = t.replace(/^(?:x|عدد)\s+/i, '').trim();
    }
    return t;
  }
  /** Splits pasted text into item lines and parses each. Lines with no number (greetings, headings) are listed as ignored. */
  function parseText(text) {
    var parts = [], ignored = [];
    String(text || '').split(/\r?\n|[;؛]|•/).forEach(function (ln) {
      var bits = ln.split(/،|,(?=\s*[^\d\s])/);
      var allNum = bits.length > 1 && bits.every(function (b) { return /[0-9٠-٩]/.test(b); });
      (allNum ? bits : [ln]).forEach(function (b) { if (b.trim()) parts.push(b.trim()); });
    });
    var items = [];
    parts.forEach(function (p) {
      var hasNum = /[0-9٠-٩]/.test(p) || clean(p).indexOf('⁅') >= 0;
      if (!hasNum || p.replace(/[^\p{L}]/gu, '').length < 2) { ignored.push(p); return; }
      items.push(parseLine(p));
    });
    return { items: items, ignored: ignored };
  }

  /* ================= amount in words ================= */
  var ONES_M = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
  var ONES_F = ['', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'];
  var TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  var HUND = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  function ar100(r, fem) {
    if (r <= 10) return (fem ? ONES_F : ONES_M)[r];
    if (r === 11) return fem ? 'إحدى عشرة' : 'أحد عشر';
    if (r === 12) return fem ? 'اثنتا عشرة' : 'اثنا عشر';
    if (r < 20) return (fem ? ONES_F : ONES_M)[r - 10] + ' ' + (fem ? 'عشرة' : 'عشر');
    var u = r % 10, t = Math.floor(r / 10);
    if (!u) return TENS[t];
    var uw = u === 1 ? (fem ? 'إحدى' : 'واحد') : u === 2 ? (fem ? 'اثنتان' : 'اثنان') : (fem ? ONES_F : ONES_M)[u];
    return uw + ' و' + TENS[t];
  }
  function ar1000(n, fem, construct) {
    var h = Math.floor(n / 100), r = n % 100, parts = [];
    if (h) parts.push(h === 2 && !r && construct ? 'مائتا' : HUND[h]);
    if (r) parts.push(ar100(r, fem));
    return parts.join(' و');
  }
  var SCALES = [
    { v: 1e9, one: 'مليار', two: 'ملياران', twoC: 'مليارا', pl: 'مليارات', acc: 'ملياراً' },
    { v: 1e6, one: 'مليون', two: 'مليونان', twoC: 'مليونا', pl: 'ملايين', acc: 'مليوناً' },
    { v: 1e3, one: 'ألف', two: 'ألفان', twoC: 'ألفا', pl: 'آلاف', acc: 'ألفاً' }];
  function arGroup(g, sc, construct) {
    if (g === 1) return sc.one;
    if (g === 2) return construct ? sc.twoC : sc.two;
    if (g <= 10) return ar100(g, false) + ' ' + sc.pl;
    var r = g % 100;
    if (r === 0) return ar1000(g, false, true) + ' ' + sc.one;
    if (r >= 3 && r <= 10) return ar1000(g, false) + ' ' + sc.pl;
    if (r >= 11) return ar1000(g, false) + ' ' + (construct ? sc.one : sc.acc);
    return ar1000(g, false) + ' ' + sc.one;
  }
  /** Arabic words for a whole number with a masculine counted noun; construct=true when a noun follows directly. */
  function arInt(n) {
    if (n === 0) return 'صفر';
    var parts = [], rest = n;
    SCALES.forEach(function (sc) {
      var g = Math.floor(rest / sc.v); rest = rest % sc.v;
      if (g) parts.push(arGroup(g, sc, rest === 0));
    });
    if (rest) parts.push(ar1000(rest, false, true));
    return parts.join(' و');
  }
  /** «فقط اثنا عشر ألفاً وثلاثمائة ريال سعودي لا غير». Returns null when the amount is too large (≥ 1 trillion) or not a number. */
  function tafqeet(amount, opts) {
    opts = opts || {};
    var a = +amount; if (!isFinite(a)) return null;
    var neg = a < 0; a = Math.abs(a);
    var whole = Math.floor(r2(a)), hal = Math.round((r2(a) - whole) * 100);
    if (hal === 100) { whole++; hal = 0; }
    if (whole >= 1e12) return null;
    var cur = opts.currency === false ? null : { one: 'ريال', two: 'ريالان', pl: 'ريالات', acc: 'ريالاً', adj1: 'سعودي', adj2: 'سعوديان', adjPl: 'سعودية', adjAcc: 'سعودياً' };
    var riyal = '';
    if (whole > 0 || !hal) {
      var r = whole % 100;
      if (whole === 0) riyal = 'صفر ' + (cur ? cur.one + ' ' + cur.adj1 : '');
      else if (whole === 1) riyal = cur ? cur.one + ' ' + cur.adj1 + ' واحد' : 'واحد';
      else if (whole === 2) riyal = cur ? cur.two + ' ' + cur.adj2 : 'اثنان';
      else {
        riyal = arInt(whole);
        if (cur) {
          if (r >= 3 && r <= 10) riyal += ' ' + cur.pl + ' ' + cur.adjPl;
          else if (r >= 11) riyal += ' ' + cur.acc + ' ' + cur.adjAcc;
          else riyal += ' ' + cur.one + ' ' + cur.adj1;
        }
      }
    }
    var halala = '';
    if (hal) {
      if (hal === 1) halala = 'هللة واحدة';
      else if (hal === 2) halala = 'هللتان';
      else if (hal <= 10) halala = ar100(hal, true) + ' هللات';
      else halala = ar100(hal, true) + ' هللة';
    }
    var body = [riyal.trim(), halala].filter(Boolean).join(' و');
    return (neg ? 'سالب ' : '') + (opts.bare ? body : 'فقط ' + body + ' لا غير');
  }
  var EN1 = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function en1000(n) {
    var h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(EN1[h] + ' hundred');
    if (r) out.push(r < 20 ? EN1[r] : EN10[Math.floor(r / 10)] + (r % 10 ? '-' + EN1[r % 10] : ''));
    return out.join(' ');
  }
  function enInt(n) {
    if (n === 0) return 'zero';
    var out = [], rest = n;
    [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']].forEach(function (s) { var g = Math.floor(rest / s[0]); rest %= s[0]; if (g) out.push(en1000(g) + ' ' + s[1]); });
    if (rest) out.push(en1000(rest));
    return out.join(' ');
  }
  /** "Twelve thousand three hundred Saudi riyals only" (+ "and twenty-five halalas"). */
  function wordsEn(amount) {
    var a = +amount; if (!isFinite(a)) return null;
    var neg = a < 0; a = Math.abs(a);
    var whole = Math.floor(r2(a)), hal = Math.round((r2(a) - whole) * 100);
    if (hal === 100) { whole++; hal = 0; }
    if (whole >= 1e12) return null;
    var parts = [];
    if (whole > 0 || !hal) parts.push(enInt(whole) + ' Saudi ' + (whole === 1 ? 'riyal' : 'riyals'));
    if (hal) parts.push(enInt(hal) + (hal === 1 ? ' halala' : ' halalas'));
    var s = (neg ? 'minus ' : '') + parts.join(' and ') + ' only';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /* ================= the quote ================= */
  var TERMS = {
    adv100: [{ ar: 'كاملة عند الاعتماد', en: 'In full on approval', pct: 100 }],
    '5050': [{ ar: 'مقدماً عند الاعتماد', en: 'Advance on approval', pct: 50 }, { ar: 'عند التسليم', en: 'On delivery', pct: 50 }],
    '304030': [{ ar: 'مقدماً عند الاعتماد', en: 'Advance on approval', pct: 30 }, { ar: 'عند توريد المواد', en: 'On material delivery', pct: 40 }, { ar: 'عند التسليم النهائي', en: 'On final handover', pct: 30 }]
  };
  function stagesOf(q) {
    var t = q.terms || {};
    if (t.preset && t.preset !== 'custom' && TERMS[t.preset]) return TERMS[t.preset].map(function (s) { return { label: s, pct: s.pct }; });
    return (t.custom || []).map(function (s) { return { label: s.label, pct: num(s.pct) }; });
  }
  function stageLabel(s, lang) { return typeof s.label === 'string' ? s.label : (s.label ? s.label[lang === 'en' ? 'en' : 'ar'] : ''); }

  function lineAmount(l) { return r2(Math.max(0, num(l.qty)) * Math.max(0, num(l.price))); }
  function totals(q) {
    var lines = (q.lines || []).map(function (l) {
      var qty = Math.max(0, num(l.qty)), price = Math.max(0, num(l.price)), cost = Math.max(0, num(l.cost));
      var amount = r2(qty * price), costAmt = r2(qty * cost);
      return { qty: qty, price: price, cost: cost, amount: amount, costAmt: costAmt, hasCost: cost > 0, profit: cost > 0 ? r2(amount - costAmt) : null, margin: cost > 0 && amount > 0 ? (amount - costAmt) / amount : null };
    });
    var sub = r2(lines.reduce(function (s, l) { return s + l.amount; }, 0));
    var d = q.discount || {}, dv = Math.max(0, num(d.value));
    var disc = d.type === 'pct' ? r2(sub * Math.min(dv, 100) / 100) : r2(Math.min(dv, sub));
    var net = r2(sub - disc), vat = q.vat === false ? 0 : r2(net * 0.15), total = r2(net + vat);
    var costed = lines.filter(function (l) { return l.hasCost; });
    var cost = r2(costed.reduce(function (s, l) { return s + l.costAmt; }, 0));
    var costedRevenue = r2(costed.reduce(function (s, l) { return s + l.amount; }, 0));
    var share = sub > 0 ? costedRevenue / sub : 0;           // how much of the quote has a cost entered
    var revForCost = r2(costedRevenue - disc * share);        // discount spread over costed lines
    var profit = costed.length ? r2(revForCost - cost) : null;
    var stages = stagesOf(q), pay = [], acc = 0;
    stages.forEach(function (s, i) {
      var amt = i === stages.length - 1 && Math.abs(stages.reduce(function (a, b) { return a + b.pct; }, 0) - 100) < 0.001 ? r2(total - acc) : r2(total * s.pct / 100);
      acc = r2(acc + amt); pay.push({ label: s.label, pct: s.pct, amount: amt });
    });
    return { lines: lines, sub: sub, disc: disc, net: net, vat: vat, total: total, cost: cost, hasCost: costed.length > 0, costShare: share, profit: profit, margin: profit !== null && revForCost > 0 ? profit / revForCost : null, pay: pay, paySum: r2(stages.reduce(function (a, b) { return a + b.pct; }, 0)) };
  }
  /** A friendlier round total: the largest step (1000…10) that a discount of at most 2.5% reaches. */
  function roundTarget(net) {
    if (!(net >= 100)) return null;
    var steps = [1000, 500, 100, 50, 10];
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i], tgt = Math.floor(net / s) * s, gap = r2(net - tgt);
      if (gap === 0) return null;
      if (tgt > 0 && gap <= net * 0.025 && s <= net / 5) return { target: tgt, cut: gap, step: s };
    }
    return null;
  }
  function addDays(iso, n) { var d = new Date((iso || '2026-12-22') + 'T12:00:00'); if (isNaN(d)) return null; d.setDate(d.getDate() + (num(n) || 0)); return d; }
  function fmtDate(d, lang) {
    if (!(d instanceof Date)) d = new Date(String(d) + 'T12:00:00');
    if (isNaN(d)) return '—';
    var ar = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    var en = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return lang === 'en' ? d.getDate() + ' ' + en[d.getMonth()] + ' ' + d.getFullYear() : d.getDate() + ' ' + ar[d.getMonth()] + ' ' + d.getFullYear();
  }
  var PERIOD_UNITS = { wday: { ar: ['يوم عمل', 'أيام عمل'], en: ['working day', 'working days'] }, day: { ar: ['يوم', 'أيام'], en: ['day', 'days'] }, week: { ar: ['أسبوع', 'أسابيع'], en: ['week', 'weeks'] }, month: { ar: ['شهر', 'أشهر'], en: ['month', 'months'] } };
  function periodText(p, lang) {
    p = p || {}; var n = num(p.n); if (!(n > 0)) return '';
    var u = PERIOD_UNITS[p.unit] || PERIOD_UNITS.wday, words = u[lang === 'en' ? 'en' : 'ar'];
    if (lang === 'en') return fmt(n) + ' ' + (n === 1 ? words[0] : words[1]);
    if (n === 1) return words[0] + ' واحد';
    if (n === 2) return { wday: 'يوما عمل', day: 'يومان', week: 'أسبوعان', month: 'شهران' }[p.unit] || 'يوما عمل';
    if (n >= 3 && n <= 10) return fmt(n) + ' ' + words[1];
    return fmt(n) + ' ' + ({ wday: 'يوم عمل', day: 'يوماً', week: 'أسبوعاً', month: 'شهراً' }[p.unit] || 'يوم عمل');
  }
  var START = { adv: { ar: 'من تاريخ استلام الدفعة المقدمة', en: 'from receipt of the advance payment' }, approve: { ar: 'من تاريخ اعتماد العرض', en: 'from approval of the quotation' }, site: { ar: 'من تاريخ استلام الموقع', en: 'from site handover' } };
  function subjectOf(q, lang) {
    if (q.subject && String(q.subject).trim()) return String(q.subject).trim();
    var first = (q.lines || []).filter(function (l) { return l.desc; })[0];
    return first ? first.desc : L(lang, 'عرض سعر', 'Quotation');
  }

  /* ================= review: «جاهزية العرض» ================= */
  function analyze(q, lang) {
    lang = lang === 'en' ? 'en' : 'ar';
    var T = totals(q), lines = q.lines || [], checks = [], M = function (n) { return money(n, lang, Number.isInteger(r2(n)) ? 0 : 2); };
    var nm = function (i) { var d = (lines[i] && lines[i].desc) || ''; d = d.length > 34 ? d.slice(0, 32) + '…' : d; return L(lang, 'البند ' + (i + 1), 'Line ' + (i + 1)) + (d ? L(lang, ' «' + d + '»', ' “' + d + '”') : ''); };
    function add(c) { checks.push(c); }
    var filled = lines.filter(function (l) { return (l.desc && String(l.desc).trim()) || num(l.price) || num(l.qty); });
    if (!filled.length) {
      return { totals: T, score: 0, tone: 'bad', status: L(lang, 'ابدأ بإضافة بند', 'Add a line to start'), checks: [{ id: 'lines', tone: 'bad', label: L(lang, 'لا توجد بنود في العرض', 'The quote has no lines'), fix: { field: 'smart' } }],
        summary: L(lang, 'العرض فارغ. الصق البنود كما تكتبها في الواتساب وسأحوّلها إلى جدول مسعّر.', 'The quote is empty. Paste your items the way you type them on WhatsApp and I will turn them into a priced table.'),
        insights: [{ tone: 'info', title: L(lang, 'ابدأ من الصندوق الذكي', 'Start from the smart box'), body: L(lang, 'اكتب مثلاً: تركيب 3 مكيفات بسعر 2400 للوحدة', 'Type for example: Paint 120 m2 @ 18'), action: L(lang, 'الصق البنود ثم اضغط «أضف إلى العرض»', 'Paste your items, then press "Add to quote"') }],
        cover: '', wordsAr: tafqeet(0), wordsEn: wordsEn(0), subject: subjectOf(q, lang) };
    }
    var penalty = 0;
    // 1. client
    if (!q.client || !String(q.client.name || '').trim()) { add({ id: 'client', tone: 'warn', label: L(lang, 'اسم العميل غير مكتوب', 'Client name is missing'), fix: { field: 'clientName' } }); penalty += 8; }
    else add({ id: 'client', tone: 'good', label: L(lang, 'العميل: ', 'Client: ') + q.client.name });
    // 2. every line priced and counted
    var unpriced = [], negative = [], noDesc = [];
    lines.forEach(function (l, i) {
      if (num(l.qty) < 0 || num(l.price) < 0 || num(l.cost) < 0) negative.push(i);
      if (!(num(l.price) > 0) || !(num(l.qty) > 0)) unpriced.push(i);
      if (String(l.desc || '').replace(/[^\p{L}]/gu, '').length < 3) noDesc.push(i);
    });
    if (negative.length) { add({ id: 'neg', tone: 'bad', label: L(lang, 'قيمة سالبة في ', 'Negative value in ') + nm(negative[0]), detail: L(lang, 'حُسبت صفراً. اكتب الخصم في خانة الخصم بدل سطر سالب.', 'Counted as zero. Put discounts in the discount box, not as a negative line.'), fix: { line: negative[0], field: 'price' } }); penalty += 10; }
    if (unpriced.length) { add({ id: 'price', tone: 'bad', label: unpriced.length === 1 ? nm(unpriced[0]) + L(lang, ' بلا سعر أو كمية', ' has no price or quantity') : L(lang, unpriced.length + ' بنود بلا سعر أو كمية', unpriced.length + ' lines have no price or quantity'), fix: { line: unpriced[0], field: num(lines[unpriced[0]].qty) > 0 ? 'price' : 'qty' } }); penalty += Math.min(30, 12 * unpriced.length); }
    else add({ id: 'price', tone: 'good', label: L(lang, 'كل البنود مسعّرة (' + lines.length + ')', 'Every line is priced (' + lines.length + ')') });
    if (noDesc.length) { add({ id: 'desc', tone: 'warn', label: nm(noDesc[0]) + L(lang, ': الوصف غير واضح', ': the description is unclear'), fix: { line: noDesc[0], field: 'desc' } }); penalty += 5; }
    // 3. units
    var noUnit = [], lotMany = [];
    lines.forEach(function (l, i) { if (!l.unit) noUnit.push(i); else if (l.unit === 'lot' && num(l.qty) > 1) lotMany.push(i); });
    if (noUnit.length) { add({ id: 'unit', tone: 'warn', label: L(lang, 'الوحدة غير محددة في ', 'No unit on ') + nm(noUnit[0]) + (noUnit.length > 1 ? L(lang, ' و' + (noUnit.length - 1) + ' غيره', ' and ' + (noUnit.length - 1) + ' more') : ''), detail: L(lang, 'العميل يقارن الأسعار بالوحدة: متر، حبة، زيارة…', 'Clients compare prices per unit: metre, piece, visit…'), fix: { line: noUnit[0], field: 'unit' } }); penalty += 5; }
    else if (lotMany.length) { add({ id: 'unit', tone: 'warn', label: nm(lotMany[0]) + L(lang, ': «مقطوعية» بكمية ' + fmt(num(lines[lotMany[0]].qty)), ': "lump sum" with quantity ' + fmt(num(lines[lotMany[0]].qty))), detail: L(lang, 'المقطوعية تعني مبلغاً واحداً للبند كله؛ اختر وحدة أوضح أو اجعل الكمية 1.', 'A lump sum is one price for the whole item; pick a clearer unit or set the quantity to 1.'), fix: { line: lotMany[0], field: 'unit' } }); penalty += 4; }
    else add({ id: 'unit', tone: 'good', label: L(lang, 'الوحدات واضحة', 'Units are clear') });
    // 4. validity
    var vd = num(q.validDays);
    if (!(vd > 0)) { add({ id: 'valid', tone: 'warn', label: L(lang, 'لا توجد مدة صلاحية للعرض', 'No validity period'), detail: L(lang, 'بدونها قد يعود العميل بعد شهرين ويطلب نفس السعر.', 'Without it a client can come back months later expecting the same price.'), fix: { field: 'validDays' } }); penalty += 10; }
    else if (vd > 60) { add({ id: 'valid', tone: 'warn', label: L(lang, 'صلاحية طويلة: ' + fmt(vd) + ' يوماً', 'Long validity: ' + fmt(vd) + ' days'), detail: L(lang, 'أسعار المواد تتغير؛ 15–30 يوماً أأمن لك.', 'Material prices move; 15–30 days is safer.'), fix: { field: 'validDays' } }); penalty += 3; }
    else add({ id: 'valid', tone: 'good', label: L(lang, 'ساري حتى ', 'Valid until ') + fmtDate(addDays(q.date, vd), lang) });
    // 5. payment terms
    var stages = stagesOf(q), sumPct = T.paySum;
    if (!stages.length) { add({ id: 'terms', tone: 'warn', label: L(lang, 'شروط الدفع غير محددة', 'Payment terms are missing'), fix: { field: 'terms' } }); penalty += 12; }
    else if (Math.abs(sumPct - 100) > 0.001) { add({ id: 'terms', tone: 'bad', label: L(lang, 'مجموع الدفعات ' + fmt(sumPct) + '% وليس 100%', 'Payments add up to ' + fmt(sumPct) + '%, not 100%'), fix: { field: 'terms' } }); penalty += 15; }
    else if (stages.some(function (s) { return !stageLabel(s, lang).trim(); })) { add({ id: 'terms', tone: 'warn', label: L(lang, 'دفعة بلا وصف لموعدها', 'A payment has no due point'), fix: { field: 'terms' } }); penalty += 4; }
    else add({ id: 'terms', tone: 'good', label: L(lang, 'شروط الدفع: ', 'Payment: ') + stages.map(function (s) { return fmt(s.pct) + '%'; }).join(' / ') });
    // 6. execution period
    if (!(num(q.period && q.period.n) > 0)) { add({ id: 'period', tone: 'warn', label: L(lang, 'مدة التنفيذ أو التوريد غير مكتوبة', 'No delivery or execution period'), detail: L(lang, 'أول سؤال سيسأله العميل: متى تنتهون؟', 'The first thing a client asks: when will it be done?'), fix: { field: 'periodN' } }); penalty += 10; }
    else add({ id: 'period', tone: 'good', label: L(lang, 'مدة التنفيذ: ', 'Delivery: ') + periodText(q.period, lang) });
    // 7. margins (only where internal cost is entered)
    var below = [], thin = [];
    T.lines.forEach(function (l, i) { if (l.hasCost && l.amount > 0) { if (l.price < l.cost) below.push(i); else if (l.margin < 0.1) thin.push(i); } });
    function target(i, m) { var c = T.lines[i].cost; var p = c / (1 - m); var st = p >= 1000 ? 50 : p >= 100 ? 5 : 1; return Math.ceil(p / st) * st; }
    if (below.length) { var b0 = below[0], lb = T.lines[b0]; add({ id: 'below', tone: 'bad', line: b0, label: nm(b0) + L(lang, ' تحت التكلفة', ' is below cost'), detail: L(lang, 'سعرك ' + M(lb.price) + ' والتكلفة ' + M(lb.cost) + ' للوحدة، فتخسر ' + M(lb.costAmt - lb.amount) + '.', 'Your price ' + M(lb.price) + ' vs cost ' + M(lb.cost) + ' per unit: you lose ' + M(lb.costAmt - lb.amount) + '.'), fix: { line: b0, field: 'price' }, suggest: target(b0, 0.2) }); penalty += Math.min(25, 15 * below.length); }
    if (thin.length) { var t0 = thin[0], lt = T.lines[t0]; add({ id: 'thin', tone: 'warn', line: t0, label: nm(t0) + L(lang, ': هامش ' + pct(lt.margin) + ' فقط', ': only ' + pct(lt.margin) + ' margin'), detail: L(lang, 'ربحك فيه ' + M(lt.profit) + ' من ' + M(lt.amount) + '.', 'You keep ' + M(lt.profit) + ' of ' + M(lt.amount) + '.'), fix: { line: t0, field: 'price' }, suggest: target(t0, 0.2) }); penalty += Math.min(12, 6 * thin.length); }
    if (T.hasCost) {
      if (T.margin !== null && T.margin < 0.1) { add({ id: 'margin', tone: 'bad', label: L(lang, 'هامش العرض كله ' + pct(T.margin), 'Overall margin is ' + pct(T.margin)), fix: { field: 'discount' } }); penalty += 12; }
      else if (T.margin !== null && T.margin < 0.18) { add({ id: 'margin', tone: 'warn', label: L(lang, 'هامش العرض ' + pct(T.margin) + ' (منخفض)', 'Overall margin ' + pct(T.margin) + ' (low)') }); penalty += 5; }
      else if (T.margin !== null) add({ id: 'margin', tone: 'good', label: L(lang, 'هامش العرض ' + pct(T.margin), 'Overall margin ' + pct(T.margin)) });
      if (T.disc > 0 && T.profit !== null && T.profit < 0 && T.profit + T.disc * T.costShare >= 0) { add({ id: 'discount', tone: 'bad', label: L(lang, 'الخصم يحوّل العرض إلى خسارة', 'The discount turns the quote into a loss'), fix: { field: 'discount' } }); penalty += 10; }
    }
    if (T.sub > 0 && T.disc / T.sub > 0.25) { add({ id: 'bigdisc', tone: 'warn', label: L(lang, 'خصم كبير: ' + pct(T.disc / T.sub), 'Large discount: ' + pct(T.disc / T.sub)), detail: L(lang, 'خصم بهذا الحجم يجعل العميل يشك في السعر الأصلي.', 'A discount this size makes clients doubt the original price.'), fix: { field: 'discount' } }); penalty += 4; }
    // 8. unusual prices: the same kind of work priced differently
    var pairs = [];
    for (var i = 0; i < lines.length; i++) for (var j = i + 1; j < lines.length; j++) {
      var a = lines[i], b = lines[j], pa = num(a.price), pb = num(b.price);
      if (!(pa > 0 && pb > 0) || a.unit !== b.unit || !a.desc || !b.desc) continue;
      var sim = DK.similar(a.desc, b.desc);
      if (sim >= 0.6) { var ratio = Math.max(pa, pb) / Math.min(pa, pb); if (ratio >= 1.4) pairs.push({ i: i, j: j, hi: pa > pb ? i : j, lo: pa > pb ? j : i, ratio: ratio }); }
    }
    if (pairs.length) {
      var pp = pairs.sort(function (x, y) { return y.ratio - x.ratio; })[0];
      add({ id: 'odd', tone: 'warn', line: pp.hi, label: L(lang, 'سعر غير معتاد في ', 'Unusual price on ') + nm(pp.hi),
        detail: L(lang, 'سعره ' + M(num(lines[pp.hi].price)) + ' لكل ' + unitLabel(lines[pp.hi].unit, lang) + '، مقابل ' + M(num(lines[pp.lo].price)) + ' في البند ' + (pp.lo + 1) + ' لعمل مشابه، أي أعلى بنسبة ' + pct(pp.ratio - 1) + '.',
          'Priced ' + M(num(lines[pp.hi].price)) + ' per ' + unitLabel(lines[pp.hi].unit, lang) + ' vs ' + M(num(lines[pp.lo].price)) + ' on line ' + (pp.lo + 1) + ' for similar work: ' + pct(pp.ratio - 1) + ' higher.'), fix: { line: pp.hi, field: 'price' }, pair: pp });
      penalty += 6;
    } else if (lines.length >= 2) add({ id: 'odd', tone: 'good', label: L(lang, 'الأسعار متسقة بين البنود المتشابهة', 'Similar lines are priced consistently') });
    // 9. low-confidence lines from smart entry that were not reviewed
    var unsure = []; lines.forEach(function (l, i) { if (l.level && l.level !== 'high') unsure.push(i); });
    if (unsure.length) { add({ id: 'review', tone: 'warn', label: L(lang, unsure.length + (unsure.length === 1 ? ' بند فهمته بثقة غير كاملة' : ' بنود فهمتها بثقة غير كاملة'), unsure.length + (unsure.length === 1 ? ' line read with less than full confidence' : ' lines read with less than full confidence')), detail: L(lang, 'راجع الكمية والسعر في المعلَّم بالأصفر.', 'Check quantity and price on the lines marked in amber.'), fix: { line: unsure[0], field: 'qty' } }); penalty += Math.min(9, 3 * unsure.length); }
    // 10. rounding
    var rt = roundTarget(T.net);
    if (rt && T.sub > 0) add({ id: 'round', tone: 'info', label: L(lang, 'اقتراح تقريب: ' + M(rt.target) + ' قبل الضريبة', 'Rounding idea: ' + M(rt.target) + ' before VAT'), detail: L(lang, 'خصم إضافي ' + M(rt.cut) + ' يجعل الرقم أسهل للعميل.', 'An extra ' + M(rt.cut) + ' discount gives the client a cleaner number.'), fix: { field: 'discount' }, round: rt });

    var score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
    var tone = score >= 85 ? 'good' : score >= 65 ? 'warn' : 'bad';
    var status = score >= 85 ? L(lang, 'جاهز للإرسال', 'Ready to send') : score >= 65 ? L(lang, 'قريب، راجع الملاحظات', 'Close: review the notes') : L(lang, 'يحتاج عملاً قبل الإرسال', 'Needs work before sending');

    /* ---- DASHIO reading: summary + 3–6 insights ---- */
    var ins = [], clientName = (q.client && q.client.name) || L(lang, 'العميل', 'the client');
    var below0 = checks.filter(function (c) { return c.id === 'below'; })[0];
    if (below0) ins.push({ tone: 'bad', title: below0.label, body: below0.detail, action: L(lang, 'ارفع سعر الوحدة إلى ' + M(below0.suggest) + ' (هامش 20%) أو احذف البند', 'Raise the unit price to ' + M(below0.suggest) + ' (20% margin) or drop the line') });
    var thin0 = checks.filter(function (c) { return c.id === 'thin'; })[0];
    if (thin0) ins.push({ tone: 'warn', title: thin0.label, body: thin0.detail + L(lang, ' أي تأخير أو مشوار إضافي يأكل الربح.', ' One delay or extra trip wipes it out.'), action: L(lang, 'سعر ' + M(thin0.suggest) + ' يعطيك هامش 20%', 'A price of ' + M(thin0.suggest) + ' gives you 20%') });
    var odd0 = checks.filter(function (c) { return c.id === 'odd' && c.tone === 'warn'; })[0];
    if (odd0) ins.push({ tone: 'warn', title: odd0.label, body: odd0.detail, action: L(lang, 'وحّد السعر أو اكتب في الوصف سبب الفرق', 'Align the price or explain the difference in the description') });
    var bad = checks.filter(function (c) { return (c.tone === 'bad' || c.tone === 'warn') && ['below', 'thin', 'odd', 'round', 'margin'].indexOf(c.id) < 0; });
    bad.slice(0, 2).forEach(function (c) { ins.push({ tone: c.tone, title: c.label, body: c.detail || '', action: fixWords(c, lang) }); });
    // cash flow: does the first payment cover what you spend upfront?
    if (T.hasCost && T.pay.length && T.paySum === 100 && T.costShare > 0.5) {
      var firstPct = T.pay[0].pct / 100, firstNet = r2(T.net * firstPct), gapCash = r2(T.cost - firstNet);
      if (gapCash > 0 && T.pay.length > 1) {
        var need = Math.min(100, Math.ceil((T.cost / (T.net || 1)) * 10) * 10);
        ins.push({ tone: 'warn', title: L(lang, 'ستموّل ' + M(gapCash) + ' من جيبك', 'You will fund ' + M(gapCash) + ' yourself'),
          body: L(lang, 'الدفعة الأولى ' + fmt(T.pay[0].pct) + '% تعطيك ' + M(firstNet) + ' قبل الضريبة، وتكلفة البنود ' + M(T.cost) + '. الفرق تدفعه أنت حتى الدفعة الثانية.', 'The first payment (' + fmt(T.pay[0].pct) + '%) brings ' + M(firstNet) + ' before VAT while the lines cost ' + M(T.cost) + '. You carry the gap until the second payment.'),
          action: need <= 60 ? L(lang, 'اطلب دفعة مقدمة ' + need + '% تغطي المواد', 'Ask for a ' + need + '% advance to cover materials') : L(lang, 'اطلب 50% مقدماً على الأقل؛ تكلفتك ' + pct(T.cost / (T.net || 1)) + ' من قيمة العرض', 'Ask for at least 50% upfront; your cost is ' + pct(T.cost / (T.net || 1)) + ' of the quote') });
      } else if (gapCash <= 0) ins.push({ tone: 'good', title: L(lang, 'الدفعة الأولى تغطي تكلفتك', 'The first payment covers your costs'), body: L(lang, 'تستلم ' + M(firstNet) + ' قبل أن تصرف ' + M(T.cost) + '، فلا تموّل المشروع من جيبك.', 'You receive ' + M(firstNet) + ' before you spend ' + M(T.cost) + ', so you never fund the job yourself.'), action: L(lang, 'حافظ على هذا الشرط عند التفاوض', 'Keep this term when negotiating') });
    }
    if (T.hasCost && T.profit !== null) {
      var mTone = T.margin >= 0.18 ? 'good' : T.margin >= 0.1 ? 'warn' : 'bad';
      ins.push({ tone: mTone, title: L(lang, 'ربحك المتوقع ' + M(T.profit) + ' (' + pct(T.margin) + ')', 'Expected profit ' + M(T.profit) + ' (' + pct(T.margin) + ')'),
        body: L(lang, 'من صافي ' + M(T.net) + ' قبل الضريبة وتكلفة ' + M(T.cost) + (T.costShare < 0.999 ? '، محسوباً على البنود التي أدخلت تكلفتها فقط' : '') + '. التكلفة لا تظهر للعميل.', 'From ' + M(T.net) + ' before VAT and ' + M(T.cost) + ' cost' + (T.costShare < 0.999 ? ', counting only lines with a cost entered' : '') + '. Costs never appear on the quote.'),
        action: mTone === 'good' ? L(lang, 'أقصى خصم إضافي يبقي هامشك فوق 15%: ' + M(maxDisc(T)), 'Most extra discount that keeps you above 15%: ' + M(maxDisc(T))) : L(lang, 'راجع البنود الأقل ربحاً قبل الإرسال', 'Review the least profitable lines before sending') });
    } else if (!T.hasCost) ins.push({ tone: 'info', title: L(lang, 'أضف تكلفتك الداخلية لترى ربحك', 'Add your internal cost to see your profit'), body: L(lang, 'خانة «تكلفتك» في كل بند للحساب فقط ولا تُطبع في العرض.', 'The "your cost" box on each line is for you only and is never printed.'), action: L(lang, 'اكتب تكلفة البنود الكبيرة على الأقل', 'Enter the cost of the larger lines at least') });
    var round0 = checks.filter(function (c) { return c.id === 'round'; })[0];
    if (round0 && ins.length < 6) ins.push({ tone: 'info', title: round0.label, body: L(lang, 'الصافي الآن ' + M(T.net) + '. خصم ' + M(round0.round.cut) + ' يجعله ' + M(round0.round.target) + ' والإجمالي بالضريبة ' + M(q.vat === false ? round0.round.target : r2(round0.round.target * 1.15)) + '.', 'Net is ' + M(T.net) + ' now. A ' + M(round0.round.cut) + ' discount makes it ' + M(round0.round.target) + ' and ' + M(q.vat === false ? round0.round.target : r2(round0.round.target * 1.15)) + ' with VAT.'), action: L(lang, 'اجعل الخصم ' + M(r2(T.disc + round0.round.cut)), 'Set the discount to ' + M(r2(T.disc + round0.round.cut))) });
    if (q.vat === false && ins.length < 6) ins.push({ tone: 'info', title: L(lang, 'الضريبة غير مضافة', 'VAT is not added'), body: L(lang, 'إن كانت منشأتك مسجلة في ضريبة القيمة المضافة فأضفها، وإلا اترك العرض كما هو.', 'If your business is VAT-registered, add it; otherwise leave the quote as is.'), action: L(lang, 'فعّل «ضريبة 15%» عند الحاجة', 'Turn on "VAT 15%" if it applies') });
    if (ins.length < 3) ins.push({ tone: 'good', title: L(lang, 'العرض مكتمل الأساسيات', 'The essentials are in place'), body: L(lang, 'شروط الدفع والمدة والصلاحية موجودة، وكل البنود مسعّرة.', 'Payment terms, period and validity are set, and every line is priced.'), action: L(lang, 'انسخ الرسالة المرافقة وأرسل العرض', 'Copy the cover message and send the quote') });
    var priority = { bad: 0, warn: 1, info: 2, good: 3 };
    ins = ins.slice(0, 6);
    ins.sort(function (x, y) { return priority[x.tone] - priority[y.tone]; });
    if (ins.length < 3) ins.push({ tone: 'info', title: L(lang, 'المبلغ بالحروف جاهز', 'Amount in words is ready'), body: tafqeet(T.total) || '', action: '' });

    var issues = checks.filter(function (c) { return c.tone === 'bad' || c.tone === 'warn'; });
    var vatTxt = q.vat === false ? '' : L(lang, ' شامل الضريبة', ' including VAT');
    var summary = L(lang,
      'عرض ' + (q.no || '') + ' المقدَّم إلى ' + clientName + ' بإجمالي ' + M(T.total) + vatTxt + (T.profit !== null ? '، وربحك المتوقع ' + M(T.profit) + ' (' + pct(T.margin) + ')' : '') + '. الجاهزية ' + score + ' من 100: ' + (issues.length ? (issues.length === 1 ? 'ملاحظة واحدة' : issues.length === 2 ? 'ملاحظتان' : issues.length + ' ملاحظات') + ' قبل الإرسال، أهمها: ' + issues.sort(function (x, y) { return priority[x.tone] - priority[y.tone]; })[0].label + '.' : 'جاهز للإرسال.'),
      'Quote ' + (q.no || '') + ' for ' + clientName + ': ' + M(T.total) + vatTxt + (T.profit !== null ? ', expected profit ' + M(T.profit) + ' (' + pct(T.margin) + ')' : '') + '. Readiness ' + score + '/100: ' + (issues.length ? issues.length + (issues.length === 1 ? ' note' : ' notes') + ' before sending, first: ' + issues.sort(function (x, y) { return priority[x.tone] - priority[y.tone]; })[0].label + '.' : 'ready to send.'));
    return { totals: T, score: score, tone: tone, status: status, checks: checks, summary: summary, insights: ins, cover: cover(q, T, lang), wordsAr: tafqeet(T.total), wordsEn: wordsEn(T.total), subject: subjectOf(q, lang) };
  }
  function maxDisc(T) { var room = (T.net * T.costShare) - T.cost / 0.85; return Math.max(0, Math.floor(room / 10) * 10); }
  function fixWords(c, lang) {
    var map = { client: ['اكتب اسم العميل', 'Enter the client name'], price: ['أكمل السعر والكمية', 'Fill in price and quantity'], neg: ['صحّح القيمة السالبة', 'Fix the negative value'], desc: ['اكتب وصفاً يفهمه العميل', 'Write a description the client understands'],
      unit: ['اختر الوحدة المناسبة', 'Pick the right unit'], valid: ['اجعل الصلاحية 14 أو 30 يوماً', 'Set validity to 14 or 30 days'], terms: ['اختر شروط الدفع', 'Choose payment terms'], period: ['اكتب مدة التنفيذ', 'Enter the delivery period'],
      review: ['راجع البنود المعلَّمة', 'Review the marked lines'], margin: ['راجع الخصم والتكاليف', 'Review discount and costs'], bigdisc: ['قلّل الخصم أو وضّح سببه', 'Lower the discount or explain it'], discount: ['قلّل الخصم', 'Lower the discount'] };
    var m = map[c.id]; return m ? m[lang === 'en' ? 1 : 0] : '';
  }
  /** Short polite cover message to send with the quote, in the quote's language. */
  function cover(q, T, lang) {
    var who = (q.client && (q.client.contact || q.client.name)) || '';
    var vd = num(q.validDays), until = vd > 0 ? fmtDate(addDays(q.date, vd), lang) : '';
    var per = periodText(q.period, lang), st = START[(q.period && q.period.start) || 'adv'] || START.adv;
    var subj = subjectOf(q, lang); if (lang === 'en' && /^[A-Z][a-z]/.test(subj)) subj = subj.charAt(0).toLowerCase() + subj.slice(1);
    var seller = (q.seller && q.seller.name) || '';
    var M = function (n) { return money(n, lang, Number.isInteger(r2(n)) ? 0 : 2); };
    if (lang === 'en') return ['Hello' + (who ? ' ' + who : '') + ',', 'Thank you for reaching out. Please find attached quotation ' + (q.no || '') + ' for ' + subj + ', totalling ' + M(T.total) + (q.vat === false ? '' : ' including VAT') + '.',
      (per ? 'Delivery takes ' + per + ' ' + st.en + (until ? ', and the quotation is valid until ' + until + '.' : '.') : (until ? 'The quotation is valid until ' + until + '.' : '')),
      'I am happy to answer any questions and look forward to your approval.', 'Kind regards,', seller].filter(Boolean).join('\n');
    return ['السلام عليكم' + (who ? ' ' + who : '') + '،', 'شكراً لتواصلكم معنا. مرفق لكم عرض السعر رقم ' + (q.no || '') + ' بخصوص ' + subj + '، بإجمالي ' + M(T.total) + (q.vat === false ? '' : ' شامل ضريبة القيمة المضافة') + '.',
      (per ? 'مدة التنفيذ ' + per + ' ' + st.ar + (until ? '، والعرض ساري حتى ' + until + '.' : '.') : (until ? 'العرض ساري حتى ' + until + '.' : '')),
      'يسعدنا الرد على أي استفسار، وبانتظار اعتمادكم.', 'مع التحية،', seller].filter(Boolean).join('\n');
  }

  return { parseLine: parseLine, parseText: parseText, clean: clean, tafqeet: tafqeet, wordsEn: wordsEn, arInt: arInt, totals: totals, lineAmount: lineAmount, analyze: analyze, roundTarget: roundTarget,
    UNITS: UNITS, UNIT_KEYS: UNIT_KEYS, unitLabel: unitLabel, TERMS: TERMS, stagesOf: stagesOf, stageLabel: stageLabel, periodText: periodText, START: START, addDays: addDays, fmtDate: fmtDate, money: money, subjectOf: subjectOf, r2: r2 };
});
