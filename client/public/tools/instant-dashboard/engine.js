/* Instant Dashboard engine — turns any sales sheet (array of rows) into a clean dashboard model and a plain-language reading.
   Pure: no DOM, no network. Works in Node (require) and in the browser (window.InstantDashEngine, uses window.DK).
   Steps: prepare(aoa)  -> finds the header, cleans totals/empty/repeated-header rows, types every column, guesses its role
          build(prep, mapping) -> normalised records {d, ym, day, wd, amt, qty, order, dims}
          analyze(model, opts) -> KPIs, monthly series + forecast, rankings, concentration, outliers, summary + insights (ar/en)
          sample(lang) -> 18 months of a fictional coffee chain, about 600 rows */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../_kit/kit.js'));
  else root.InstantDashEngine = factory(root.DK);
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var num = DK.num, norm = DK.norm, toDate = DK.toDate, isNumeric = DK.isNumeric;

  /* ---------------- roles ---------------- */
  var ROLES = ['date', 'amount', 'qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person', 'dim', 'ignore'];
  var MEASURE = { amount: 1, qty: 1, price: 1, cost: 1 };
  var DIM = { product: 1, category: 1, branch: 1, customer: 1, person: 1, dim: 1 };
  var SINGLE = ['date', 'amount', 'qty', 'price', 'cost', 'order', 'product', 'category', 'branch', 'customer', 'person'];
  var WORDS = {
    date: ['date', 'day', 'month', 'period', 'time', 'order date', 'invoice date', 'تاريخ', 'التاريخ', 'يوم', 'شهر', 'الشهر', 'الفتره', 'تاريخ الفاتوره', 'تاريخ البيع', 'وقت'],
    amount: ['amount', 'total', 'sales', 'revenue', 'value', 'net', 'net sales', 'gross', 'line total', 'subtotal', 'مبلغ', 'المبلغ', 'اجمالي', 'الاجمالي', 'مبيعات', 'المبيعات', 'ايراد', 'ايرادات', 'الايرادات', 'قيمه', 'القيمه', 'صافي', 'قيمه البيع', 'اجمالي المبيعات', 'المجموع'],
    qty: ['qty', 'quantity', 'units', 'unit sold', 'units sold', 'pcs', 'pieces', 'count', 'كميه', 'الكميه', 'العدد', 'عدد', 'وحدات', 'حبه', 'عدد الوحدات', 'الكميه المباعه'],
    price: ['price', 'unit price', 'rate', 'unit cost price', 'سعر', 'السعر', 'سعر الوحده', 'سعر البيع', 'سعر الحبه'],
    cost: ['cost', 'cogs', 'unit cost', 'cost of goods', 'تكلفه', 'التكلفه', 'كلفه', 'تكلفه البضاعه'],
    order: ['invoice', 'invoice no', 'invoice number', 'order', 'order id', 'order no', 'order number', 'receipt', 'receipt no', 'bill', 'bill no', 'transaction', 'transaction id', 'ref', 'reference', 'رقم الفاتوره', 'الفاتوره', 'فاتوره', 'رقم الطلب', 'الطلب', 'طلب', 'ايصال', 'رقم الايصال', 'مرجع', 'رقم العمليه'],
    category: ['category', 'type', 'group', 'class', 'segment', 'department', 'family', 'فئه', 'الفئه', 'تصنيف', 'التصنيف', 'نوع', 'النوع', 'مجموعه', 'المجموعه', 'قسم', 'القسم', 'تصنيف الصنف'],
    person: ['salesperson', 'sales rep', 'rep', 'salesman', 'employee', 'agent', 'staff', 'cashier', 'seller', 'موظف', 'الموظف', 'مندوب', 'المندوب', 'البائع', 'بائع', 'الكاشير', 'كاشير', 'مندوب المبيعات'],
    customer: ['customer', 'client', 'buyer', 'account', 'customer name', 'client name', 'عميل', 'العميل', 'زبون', 'الزبون', 'المشتري', 'اسم العميل'],
    branch: ['branch', 'store', 'shop', 'outlet', 'location', 'region', 'city', 'channel', 'site', 'فرع', 'الفرع', 'منطقه', 'المنطقه', 'مدينه', 'المدينه', 'قناه', 'القناه', 'المتجر', 'المعرض', 'نقطه البيع'],
    product: ['product', 'item', 'sku', 'service', 'description', 'product name', 'item name', 'منتج', 'المنتج', 'صنف', 'الصنف', 'خدمه', 'الخدمه', 'البند', 'بند', 'الوصف', 'اسم المنتج', 'اسم الصنف', 'الماده']
  };
  var MEASURE_ORDER = ['price', 'qty', 'cost', 'amount'];
  var DIM_ORDER = ['category', 'person', 'customer', 'branch', 'product'];
  var NWORDS = {};
  Object.keys(WORDS).forEach(function (r) { NWORDS[r] = WORDS[r].map(norm).filter(Boolean); });
  /** Which roles the header text suggests, with the length of the best matching word. */
  function wordHits(name) {
    var n = ' ' + norm(name) + ' ', hits = {};
    Object.keys(NWORDS).forEach(function (r) {
      NWORDS[r].forEach(function (w) { if (n.indexOf(' ' + w + ' ') >= 0 && w.length > (hits[r] || 0)) hits[r] = w.length; });
    });
    return hits;
  }
  var TOTAL_RE = /^(total|totals|grand total|sub ?total|sum|اجمالي|الاجمالي|المجموع|مجموع|الكلي|الاجمالي العام|اجمالي عام)( |$)/;
  var GENERIC_CUSTOMER = /^(cash|cash customer|walk ?in|walkin|walk in customer|general|retail|guest|unknown|n a|na|none|عميل نقدي|نقدي|نقدا|كاش|عميل عام|زبون عام|عميل كاش|عملاء نقديين|افراد|غير محدد|عميل)$/;

  function filled(c) { return c !== null && c !== undefined && String(c).trim() !== ''; }
  function isTextCell(c) { return filled(c) && typeof c !== 'number' && !(c instanceof Date) && !isNumeric(c) && !toDate(c); }
  function hasIndic(c) { return typeof c === 'string' && /[٠-٩۰-۹]/.test(c); }

  /* ---------------- 1. prepare: understand the sheet ---------------- */
  /** aoa: array of arrays (first sheet). opts.limit: keep only the first N clean data rows (trial). */
  function prepare(aoa, opts) {
    opts = opts || {};
    var rows = (aoa || []).map(function (r) { return Array.isArray(r) ? r : []; });
    var nonEmpty = rows.filter(function (r) { return r.some(filled); });
    var rep = { totalRows: nonEmpty.length, headerRow: 0, skippedTotals: 0, skippedEmpty: 0, skippedHeaders: 0, indicDigits: 0, textDates: 0, serialDates: 0, textNumbers: 0, noDate: 0, noAmount: 0, computedAmount: false, truncated: false, limit: opts.limit || 0, dataRows: 0 };
    if (!nonEmpty.length) return { ok: false, error: 'empty', report: rep, header: [], rows: [], cols: [] };
    // header: the early row with the most text cells that look like column names
    var hi = -1, best = -1;
    for (var i = 0; i < Math.min(rows.length, 25); i++) {
      var r = rows[i], f = r.filter(filled).length, tx = r.filter(isTextCell).length;
      if (tx < 2 || tx / f < 0.5) continue;
      var hits = r.filter(function (c) { return isTextCell(c) && Object.keys(wordHits(c)).length; }).length;
      var next = rows.slice(i + 1, i + 4).filter(function (x) { return x.some(function (c) { return filled(c) && !isTextCell(c); }); }).length;
      var sc = hits * 3 + tx + (next ? 2 : 0);
      if (sc > best) { best = sc; hi = i; }
    }
    if (hi < 0) return { ok: false, error: 'noHeader', report: rep, header: [], rows: [], cols: [] };
    rep.headerRow = hi + 1; rep.titleRows = rows.slice(0, hi).filter(function (r) { return r.some(filled); }).length;
    var width = 0; rows.forEach(function (r) { if (r.length > width) width = r.length; });
    var headCells = []; for (var c = 0; c < width; c++) headCells.push(rows[hi][c]);
    // drop columns that are empty everywhere (common in exports)
    var keep = [];
    for (c = 0; c < width; c++) { if (filled(headCells[c]) || rows.slice(hi + 1).some(function (r) { return filled(r[c]); })) keep.push(c); }
    var headNorm = keep.map(function (k) { return norm(headCells[k]); }).join('|');
    var body = [];
    rows.slice(hi + 1).forEach(function (r0) {
      var r = keep.map(function (k) { return r0[k] === undefined ? null : r0[k]; });
      if (!r.some(filled)) { rep.skippedEmpty++; return; }
      if (r.map(norm).join('|') === headNorm) { rep.skippedHeaders++; return; }
      var texts = r.filter(isTextCell);
      if (texts.some(function (t) { return TOTAL_RE.test(norm(t)); }) && texts.length <= 2) { rep.skippedTotals++; return; }
      body.push(r);
    });
    var header = keep.map(function (k, j) { var h = headCells[k]; return filled(h) ? String(h).trim() : (opts.lang === 'en' ? 'Column ' : 'عمود ') + (j + 1); });
    if (opts.limit && body.length > opts.limit) { rep.truncated = true; rep.fullRows = body.length; body = body.slice(0, opts.limit); }
    rep.dataRows = body.length;
    var sensed = DK.sense([header].concat(body));
    var cols = header.map(function (name, ci) {
      var sc0 = sensed.cols[ci] || { type: 'text', unique: 0, filled: 0, sum: 0 };
      var vals = body.map(function (r) { return r[ci]; }).filter(filled);
      var nNum = vals.filter(function (v) { return typeof v === 'number' || isNumeric(v); }).length;
      var nDate = vals.filter(function (v) { return toDate(v) && !(typeof v === 'number'); }).length;
      var type = sc0.type, hits = wordHits(name);
      // kit sense counts any number 30000..60000 as an Excel date: undo that for money/qty columns
      if (type === 'date' && nNum === vals.length && !hits.date) {
        var anyMeasure = MEASURE_ORDER.some(function (m) { return hits[m]; });
        var nonInt = vals.some(function (v) { return Math.round(num(v)) !== num(v); });
        if (anyMeasure || nonInt || hits.order) type = 'number';
      }
      // a column named like a date whose cells are serials or date text is a date even if sense missed it
      if (type !== 'date' && hits.date && vals.length && vals.filter(function (v) { return toDate(v); }).length / vals.length >= 0.7) type = 'date';
      if (type === 'percent') type = 'number';
      var uniq = {}; vals.forEach(function (v) { uniq[String(v).trim()] = 1; });
      var samples = []; for (var k = 0; k < vals.length && samples.length < 3; k++) { var s = String(vals[k]).trim(); if (samples.indexOf(s) < 0) samples.push(s); }
      return { i: ci, name: name, type: type, hits: hits, unique: Object.keys(uniq).length, filled: vals.length, sum: type === 'number' ? vals.reduce(function (a, v) { return a + num(v); }, 0) : 0,
        intOnly: type === 'number' && vals.every(function (v) { return Math.round(num(v)) === num(v); }), samples: samples, nDateText: nDate };
    });
    var mapping = guessMapping(cols, body.length);
    return { ok: true, header: header, rows: body, cols: cols, mapping: mapping, report: rep };
  }

  function guessMapping(cols, n) {
    var m = {}; // role -> col index ; plus m.roles[colIndex] = role
    var roles = cols.map(function () { return null; });
    function compatible(role, c) {
      if (role === 'date') return c.type === 'date';
      if (MEASURE[role]) return c.type === 'number';
      if (role === 'order') return c.type !== 'date' && (c.type !== 'number' || c.intOnly);
      return c.type === 'text' || c.type === 'category' || (c.type === 'number' && c.intOnly && false);
    }
    cols.forEach(function (c, ci) {
      var h = c.hits, pick = null;
      if (c.type === 'date') pick = 'date';
      else if (c.type === 'number') {
        MEASURE_ORDER.forEach(function (r) { if (!pick && h[r]) pick = r; });
        if (!pick && h.order && c.intOnly) pick = 'order';
      } else {
        if (h.order && !DIM_ORDER.some(function (r) { return h[r] && h[r] > h.order; })) pick = 'order';
        DIM_ORDER.forEach(function (r) { if (!pick && h[r]) pick = r; });
      }
      if (pick && !compatible(pick, c)) pick = null;
      roles[ci] = pick;
    });
    // one column per single role: keep the best, demote the rest
    SINGLE.forEach(function (role) {
      var idx = []; roles.forEach(function (r, ci) { if (r === role) idx.push(ci); });
      if (idx.length < 2) return;
      var keepI = idx[0];
      if (role === 'amount') idx.forEach(function (ci) { if (cols[ci].sum > cols[keepI].sum) keepI = ci; });
      idx.forEach(function (ci) { if (ci !== keepI) roles[ci] = null; });
    });
    var has = function (r) { return roles.indexOf(r) >= 0; };
    // fill the gaps from the data itself
    if (!has('date')) { var dc = cols.filter(function (c) { return c.type === 'date' && roles[c.i] === null; })[0]; if (dc) roles[dc.i] = 'date'; }
    if (!has('amount') && !(has('qty') && has('price'))) {
      var cand = cols.filter(function (c) { return c.type === 'number' && roles[c.i] === null && !(c.intOnly && c.unique === c.filled && c.filled > 5); }).sort(function (a, b) { return b.sum - a.sum; })[0];
      if (cand) roles[cand.i] = 'amount';
    }
    if (!has('order')) { var oc = cols.filter(function (c) { return roles[c.i] === null && c.type !== 'date' && c.filled > 5 && c.unique / c.filled > 0.3 && c.samples.some(function (s) { return /\d/.test(s); }) && (c.type !== 'number' || c.intOnly); })[0]; if (oc && (oc.type !== 'number' || oc.unique / oc.filled > 0.6)) roles[oc.i] = 'order'; }
    cols.forEach(function (c, ci) {
      if (roles[ci]) return;
      if ((c.type === 'text' || c.type === 'category') && c.unique <= Math.max(40, n * 0.5) && c.unique > 1) roles[ci] = 'dim';
      else roles[ci] = 'ignore';
    });
    roles.forEach(function (r, ci) { if (SINGLE.indexOf(r) >= 0) m[r] = ci; });
    m.roles = roles;
    return m;
  }

  /** Changes one column's role, keeping one column per single role. Returns a new mapping. */
  function setRole(mapping, cols, colIdx, role) {
    var roles = mapping.roles.slice();
    if (SINGLE.indexOf(role) >= 0) roles.forEach(function (r, ci) { if (r === role && ci !== colIdx) roles[ci] = (cols[ci].type === 'text' || cols[ci].type === 'category') ? 'dim' : 'ignore'; });
    roles[colIdx] = role;
    var m = { roles: roles }; roles.forEach(function (r, ci) { if (SINGLE.indexOf(r) >= 0) m[r] = ci; });
    return m;
  }

  /* ---------------- 2. build normalised records ---------------- */
  function build(prep, mapping) {
    var m = mapping || prep.mapping, rep = prep.report, rows = prep.rows, cols = prep.cols;
    rep.noDate = 0; rep.noAmount = 0; rep.filledAmounts = 0; rep.indicDigits = 0; rep.textDates = 0; rep.serialDates = 0; rep.textNumbers = 0;
    var dimIdx = []; m.roles.forEach(function (r, ci) { if (DIM[r]) dimIdx.push(ci); });
    var useQP = m.amount === undefined && m.qty !== undefined && m.price !== undefined;
    rep.computedAmount = useQP;
    var hasAmount = m.amount !== undefined || useQP;
    var recs = [], anyDay = false;
    rows.forEach(function (r) {
      r.forEach(function (c, ci) { if (hasIndic(c) && m.roles[ci] !== 'ignore') rep.indicDigits++; });
      var d = null;
      if (m.date !== undefined) {
        var dv = r[m.date];
        d = toDate(dv);
        if (!d) { rep.noDate++; return; }
        if (typeof dv === 'number') rep.serialDates++; else if (!(dv instanceof Date)) rep.textDates++;
      }
      var amt = NaN, qty = m.qty !== undefined ? num(r[m.qty], NaN) : NaN, price = m.price !== undefined ? num(r[m.price], NaN) : NaN;
      if (m.amount !== undefined) {
        var av = r[m.amount]; amt = num(av, NaN);
        if (typeof av === 'string' && isFinite(amt)) rep.textNumbers++;
        if (!isFinite(amt) && isFinite(qty) && isFinite(price)) { amt = qty * price; rep.filledAmounts++; }
      } else if (useQP && isFinite(qty) && isFinite(price)) amt = qty * price;
      if (!hasAmount) amt = 1;
      if (!isFinite(amt)) { rep.noAmount++; return; }
      var cost = m.cost !== undefined ? num(r[m.cost], NaN) : NaN;
      var dims = {};
      dimIdx.forEach(function (ci) { var v = r[ci]; dims[ci] = filled(v) ? DK.latinDigits(String(v)).trim() : '—'; });
      var rec = { amt: amt, qty: isFinite(qty) ? qty : 0, cost: isFinite(cost) ? cost : null, order: m.order !== undefined && filled(r[m.order]) ? String(r[m.order]).trim() : null, dims: dims, d: d };
      if (d) { rec.ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); rec.day = d.getDate(); rec.wd = d.getDay(); if (rec.day !== 1) anyDay = true; }
      recs.push(rec);
    });
    return { recs: recs, mapping: m, cols: cols, header: prep.header, report: rep, hasDate: m.date !== undefined, hasAmount: hasAmount, hasQty: m.qty !== undefined, hasCost: m.cost !== undefined, dailyDates: anyDay };
  }

  /* ---------------- helpers ---------------- */
  var MON = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  var WD = { ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
  function monthLabel(ym, lang, short) { var p = ym.split('-'); return MON[lang][+p[1] - 1] + (short ? (lang === 'en' ? " '" + p[0].slice(2) : ' ' + p[0].slice(2)) : ' ' + p[0]); }
  function rangeLabel(yms, L) {
    if (!yms.length) return '';
    var a = yms[0].split('-'), b = yms[yms.length - 1].split('-');
    if (yms.length === 1) return MON[L][+a[1] - 1] + ' ' + a[0];
    if (a[0] === b[0]) return MON[L][+a[1] - 1] + ' – ' + MON[L][+b[1] - 1] + ' ' + a[0];
    return MON[L][+a[1] - 1] + ' ' + a[0] + ' – ' + MON[L][+b[1] - 1] + ' ' + b[0];
  }
  function nextYm(ym, k) { var p = ym.split('-'), y = +p[0], mo = +p[1] - 1 + (k === undefined ? 1 : k); y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + String(mo + 1).padStart(2, '0'); }
  function monthsBetween(a, b) { var out = [], x = a, guard = 0; while (x <= b && guard++ < 600) { out.push(x); x = nextYm(x); } return out; }
  function daysIn(ym) { var p = ym.split('-'); return new Date(+p[0], +p[1], 0).getDate(); }
  function money(n, lang) { var v = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100; return lang === 'en' ? 'SAR ' + DK.fmt(v) : DK.fmt(v) + ' ر.س'; }
  function moneyC(n, lang) { // compact money for sentences: 1.2 million / 84K
    var a = Math.abs(n);
    if (a >= 1e6) return lang === 'en' ? 'SAR ' + DK.fmt(n / 1e6, 2) + 'M' : DK.fmt(n / 1e6, 2) + ' مليون ر.س';
    return money(n, lang);
  }
  function pct(x, dec) { if (!isFinite(x)) return '—'; if (Math.abs(x) < 0.0005) return '0%'; var d = dec === undefined ? (Math.abs(x) < 0.1 ? 1 : 0) : dec; return DK.fmt(x * 100, d) + '%'; }
  var LRI = '\u2066', PDI = '\u2069'; // keep signs and % with their numbers inside Arabic text
  function spct(x) { if (!isFinite(x)) return '—'; return LRI + (x > 0 ? '+' : x < 0 ? '−' : '') + pct(Math.abs(x)) + PDI; }
  function sum(a, f) { var s = 0; for (var i = 0; i < a.length; i++) s += f ? f(a[i]) : a[i]; return s; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  function countOrders(recs) { var seen = {}, n = 0, any = false; recs.forEach(function (r) { if (r.order !== null) { any = true; if (!seen[r.order]) { seen[r.order] = 1; n++; } } else n++; }); return n; }
  function groupBy(recs, ci) { var m = {}; recs.forEach(function (r) { var k = r.dims[ci]; if (!m[k]) m[k] = { key: k, value: 0, count: 0 }; m[k].value += r.amt; m[k].count++; }); return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.value - a.value; }); }

  /** DK.outliers, plus a fallback when most values are identical (median absolute deviation 0). */
  function robustOut(ys, k) {
    var r = DK.outliers(ys, k); if (r.length || ys.length < 4) return r;
    var med = median(ys); if (!med) return [];
    var mad = median(ys.map(function (y) { return Math.abs(y - med); })); if (mad) return r;
    // most values are identical: anything 20% away from them is unusual
    return ys.map(function (y, i) { return Math.abs(y - med) > 0.2 * Math.abs(med) ? i : -1; }).filter(function (i) { return i >= 0; });
  }
  /* ---------------- 3. analyze ---------------- */
  /** model: output of build. opts: {lang, from, to, filters:{colIndex:value}} */
  function analyze(model, opts) {
    opts = opts || {}; var L = opts.lang === 'en' ? 'en' : 'ar', ar = L === 'ar';
    var m = model.mapping, filters = opts.filters || {};
    var fkeys = Object.keys(filters).filter(function (k) { return filters[k] !== null && filters[k] !== undefined && filters[k] !== ''; });
    var recsCat = model.recs.filter(function (r) { return fkeys.every(function (k) { return r.dims[k] === filters[k]; }); });
    var out = { lang: L, empty: false, hasDate: model.hasDate, hasAmount: model.hasAmount };
    // month universe from all records (so the range selects stay stable while filtering)
    var monthsAll = [];
    if (model.hasDate) {
      var ms = {}; model.recs.forEach(function (r) { ms[r.ym] = 1; });
      var keys = Object.keys(ms).sort();
      if (keys.length) monthsAll = monthsBetween(keys[0], keys[keys.length - 1]);
    }
    out.monthsAll = monthsAll;
    // partial last month: the data stops well before the month ends while other months run to their end
    var partial = null;
    if (model.hasDate && model.dailyDates && monthsAll.length >= 3) {
      var lastYm = monthsAll[monthsAll.length - 1], maxDay = {};
      model.recs.forEach(function (r) { if (!maxDay[r.ym] || r.day > maxDay[r.ym]) maxDay[r.ym] = r.day; });
      var others = monthsAll.slice(0, -1).filter(function (y) { return maxDay[y]; }).map(function (y) { return daysIn(y) - maxDay[y]; });
      if (maxDay[lastYm] && daysIn(lastYm) - maxDay[lastYm] >= 7 && median(others) <= 3) partial = { ym: lastYm, day: maxDay[lastYm], days: daysIn(lastYm) };
    }
    out.partial = partial;
    var from = opts.from && monthsAll.indexOf(opts.from) >= 0 ? opts.from : monthsAll[0];
    var to = opts.to && monthsAll.indexOf(opts.to) >= 0 ? opts.to : monthsAll[monthsAll.length - 1];
    if (from && to && from > to) { var tmp = from; from = to; to = tmp; }
    out.from = from; out.to = to;
    var range = model.hasDate && from ? monthsBetween(from, to) : [];
    var cur = model.hasDate && from ? recsCat.filter(function (r) { return r.ym >= from && r.ym <= to; }) : recsCat;
    out.rows = cur.length;
    if (!cur.length) { out.empty = true; out.summary = ar ? 'لا توجد مبيعات تطابق هذه التصفية. وسّع الفترة أو اختر «الكل».' : 'No sales match these filters. Widen the period or pick “All”.'; out.insights = []; return out; }

    // KPIs
    var total = sum(cur, function (r) { return r.amt; }), orders = countOrders(cur), units = sum(cur, function (r) { return r.qty; });
    var returns = sum(cur.filter(function (r) { return r.amt < 0; }), function (r) { return -r.amt; });
    var gross = sum(cur.filter(function (r) { return r.amt > 0; }), function (r) { return r.amt; });
    var costTot = model.hasCost ? sum(cur, function (r) { return r.cost === null ? 0 : (model.hasQty && r.qty ? r.cost * (Math.abs(r.cost * r.qty) <= Math.abs(r.amt) * 1.5 ? r.qty : 1) : r.cost); }) : null;
    out.kpi = { total: total, orders: orders, avg: orders ? total / orders : 0, units: units, returns: returns, returnShare: gross ? returns / gross : 0, cost: costTot, margin: costTot !== null && total ? (total - costTot) / total : null, ordersAreRows: m.order === undefined };

    // monthly series
    var byM = {}; range.forEach(function (y) { byM[y] = { ym: y, value: 0, orders: 0, recs: [] }; });
    cur.forEach(function (r) { if (byM[r.ym]) { byM[r.ym].value += r.amt; byM[r.ym].recs.push(r); } });
    var monthly = range.map(function (y) { var b = byM[y]; return { ym: y, value: b.value, orders: countOrders(b.recs), partial: !!(partial && partial.ym === y) }; });
    out.monthly = monthly.map(function (x) { return { ym: x.ym, value: x.value, orders: x.orders, partial: x.partial, label: monthLabel(x.ym, L, true) }; });
    var complete = monthly.filter(function (x) { return !x.partial; });
    out.complete = complete.length;

    // growth: same months last year when available (removes season), else previous equal period, else last k vs k before
    var growth = null;
    function windowSum(yms) { var set = {}; yms.forEach(function (y) { set[y] = 1; }); var rs = recsCat.filter(function (r) { return set[r.ym]; }); return { value: sum(rs, function (r) { return r.amt; }), orders: countOrders(rs), recs: rs, months: yms }; }
    if (model.hasDate && complete.length >= 2) {
      var cms = complete.map(function (x) { return x.ym; }), firstAll = monthsAll[0];
      var hasMonth = {}; recsCat.forEach(function (r) { hasMonth[r.ym] = 1; });
      var isFull = from === monthsAll[0] && to === monthsAll[monthsAll.length - 1];
      var k = Math.min(3, Math.floor(cms.length / 2)) || 1;
      var lastK = cms.slice(-k), yoy = lastK.map(function (y) { return nextYm(y, -12); });
      var curW, prevW, kind;
      if (!isFull && cms.length <= 12) {
        var prevMonths = cms.map(function (y) { return nextYm(y, -cms.length); });
        if (prevMonths.every(function (y) { return y >= firstAll && hasMonth[y]; })) { curW = windowSum(cms); prevW = windowSum(prevMonths); kind = 'prev'; }
      }
      if (!curW && yoy.every(function (y) { return hasMonth[y]; })) { curW = windowSum(lastK); prevW = windowSum(yoy); kind = 'yoy'; }
      if (!curW) { curW = windowSum(lastK); prevW = windowSum(cms.slice(-2 * k, -k)); kind = 'seq'; }
      if (prevW && prevW.value > 0) {
        growth = { kind: kind, k: kind === 'prev' ? cms.length : k, cur: curW.value, prev: prevW.value, g: curW.value / prevW.value - 1,
          curLabel: rangeLabel(curW.months, L), prevLabel: rangeLabel(prevW.months, L),
          ordersG: prevW.orders ? curW.orders / prevW.orders - 1 : null, avgG: prevW.orders && curW.orders ? (curW.value / curW.orders) / (prevW.value / prevW.orders) - 1 : null };
        // drivers: which member of each dimension moved the result
        growth.drivers = {};
        ['branch', 'product', 'category', 'customer', 'person'].forEach(function (role) {
          var ci = m[role]; if (ci === undefined) return;
          var a = {}, b = {};
          curW.recs.forEach(function (r) { a[r.dims[ci]] = (a[r.dims[ci]] || 0) + r.amt; });
          prevW.recs.forEach(function (r) { b[r.dims[ci]] = (b[r.dims[ci]] || 0) + r.amt; });
          var keysD = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (x) { keysD[x] = 1; });
          var list = Object.keys(keysD).map(function (x) { return { key: x, cur: a[x] || 0, prev: b[x] || 0, delta: (a[x] || 0) - (b[x] || 0), g: b[x] ? (a[x] || 0) / b[x] - 1 : null }; }).sort(function (p, q) { return q.delta - p.delta; });
          growth.drivers[role] = list;
        });
      }
    }
    out.growth = growth;

    // forecast for the month after the last complete month (linear trend, DK.trend)
    var fc = null;
    if (model.hasDate && complete.length >= 4) {
      var tail = complete.slice(-Math.min(12, complete.length)), ys = tail.map(function (x) { return x.value; });
      var tr = DK.trend(ys), n = ys.length, mx = (n - 1) / 2, my = sum(ys) / n, icpt = my - tr.slope * mx;
      var pred = icpt + tr.slope * n, resid = Math.sqrt(sum(ys.map(function (y, i) { var e = y - (icpt + tr.slope * i); return e * e; })) / Math.max(1, n - 2));
      var target = nextYm(complete[complete.length - 1].ym);
      fc = { ym: target, label: monthLabel(target, L), short: monthLabel(target, L, true), value: Math.max(0, pred), lo: Math.max(0, pred - resid), hi: pred + resid, slope: tr.slope, monthlyG: my ? tr.slope / my : 0, n: n };
      if (partial && partial.ym === target && byM[target] && partial.day >= 7) { fc.soFar = byM[target].value; fc.runRate = byM[target].value / partial.day * partial.days; fc.day = partial.day; }
    }
    out.forecast = fc;

    // rankings per dimension
    out.tops = {};
    ['product', 'branch', 'customer', 'category', 'person'].forEach(function (role) {
      var ci = m[role]; if (ci === undefined) return;
      var g = groupBy(cur, ci); out.tops[role] = { col: ci, name: model.header[ci], list: g.map(function (x) { return { key: x.key, value: x.value, count: x.count, share: total ? x.value / total : 0 }; }) };
    });
    // concentration on named customers (cash / walk-in rows are not one customer)
    var conc = null;
    if (m.customer !== undefined) {
      var named = out.tops.customer.list.filter(function (x) { return !GENERIC_CUSTOMER.test(norm(x.key)) && x.key !== '—'; });
      var generic = out.tops.customer.list.filter(function (x) { return GENERIC_CUSTOMER.test(norm(x.key)) || x.key === '—'; });
      if (named.length) conc = { top: named[0], top3: sum(named.slice(0, 3), function (x) { return x.share; }), named: named.length, genericShare: sum(generic, function (x) { return x.share; }), genericKeys: generic.map(function (x) { return x.key; }), list: named };
    }
    out.concentration = conc;

    // best / worst complete month, unusual months, unusual single sales
    if (complete.length >= 2) {
      var sorted = complete.slice().sort(function (a, b) { return b.value - a.value; });
      out.best = { ym: sorted[0].ym, label: monthLabel(sorted[0].ym, L), value: sorted[0].value };
      out.worst = { ym: sorted[sorted.length - 1].ym, label: monthLabel(sorted[sorted.length - 1].ym, L), value: sorted[sorted.length - 1].value };
      out.avgMonth = sum(complete, function (x) { return x.value; }) / complete.length;
    }
    out.outMonths = [];
    if (complete.length >= 6) {
      var vals = complete.map(function (x) { return x.value; }), med = median(vals);
      robustOut(vals, 2.5).forEach(function (i) { out.outMonths.push({ ym: complete[i].ym, label: monthLabel(complete[i].ym, L), value: vals[i], vsMedian: med ? vals[i] / med - 1 : 0 }); });
    }
    var amts = cur.map(function (r) { return r.amt; }), medAmt = median(amts.filter(function (a) { return a > 0; }));
    var oIdx = cur.length >= 20 ? DK.outliers(amts, 5) : [];
    out.outRows = oIdx.map(function (i) { return cur[i]; }).filter(function (r) { return r.amt > 0; }).sort(function (a, b) { return b.amt - a.amt; }).slice(0, 5).map(function (r) {
      var lab = []; ['customer', 'product', 'branch'].forEach(function (role) { if (m[role] !== undefined && r.dims[m[role]] && r.dims[m[role]] !== '—') lab.push(r.dims[m[role]]); });
      return { date: r.d ? r.d.getFullYear() + '-' + String(r.d.getMonth() + 1).padStart(2, '0') + '-' + String(r.d.getDate()).padStart(2, '0') : '', order: r.order, what: lab.join(' · '), amt: r.amt, times: medAmt ? r.amt / medAmt : 0 };
    });
    out.medianSale = medAmt;
    // weekday pattern (only when the file has real days)
    out.weekday = null;
    if (model.hasDate && model.dailyDates && cur.length >= 30) {
      var wd = [0, 0, 0, 0, 0, 0, 0], wdays = [{}, {}, {}, {}, {}, {}, {}];
      cur.forEach(function (r) { wd[r.wd] += r.amt; wdays[r.wd][r.ym + '-' + r.day] = 1; });
      var perDay = wd.map(function (v, i) { var c = Object.keys(wdays[i]).length; return c ? v / c : 0; });
      var avgDay = sum(perDay) / 7, order = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, as Saudi weeks run
      var top = perDay.indexOf(Math.max.apply(null, perDay)), low = perDay.indexOf(Math.min.apply(null, perDay.filter(function (x) { return x > 0; })));
      out.weekday = { order: order, labels: order.map(function (i) { return WD[L][i]; }), values: order.map(function (i) { return perDay[i]; }), top: top, low: low, topName: WD[L][top], lowName: WD[L][low], lift: avgDay ? perDay[top] / avgDay - 1 : 0, share: total ? wd[top] / total : 0 };
    }
    // donut: category shares (or products)
    var shareRole = out.tops.category ? 'category' : (out.tops.product ? 'product' : (out.tops.branch ? 'branch' : null));
    if (shareRole) {
      var lst = out.tops[shareRole].list, head = lst.slice(0, 5), rest = sum(lst.slice(5), function (x) { return x.value; });
      out.share = { role: shareRole, name: out.tops[shareRole].name, parts: head.map(function (x) { return { label: x.key, value: x.value }; }).concat(rest > 0 ? [{ label: ar ? 'أخرى' : 'Other', value: rest }] : []) };
    }
    reading(out, model, L);
    return out;
  }

  /* ---------------- 4. the reading: summary + insights ---------------- */
  function reading(o, model, L) {
    var ar = L === 'ar', k = o.kpi, ins = [], m = model.mapping;
    var M = function (n) { return money(n, L); }, MC = function (n) { return moneyC(n, L); };
    var period = o.hasDate && o.monthly.length ? rangeLabel(o.monthly.map(function (x) { return x.ym; }), L) : '';
    var ordWord = k.ordersAreRows ? (ar ? 'عملية بيع' : 'sales') : (ar ? 'فاتورة' : 'orders');
    var parts = [];
    if (ar) parts.push((period ? 'خلال ' + period + ' (' + o.monthly.length + ' ' + (o.monthly.length > 10 ? 'شهراً' : o.monthly.length > 2 ? 'أشهر' : 'شهر') + ') ' : '') + 'بلغت مبيعاتك ' + MC(k.total) + ' من ' + DK.fmt(k.orders) + ' ' + ordWord + '، بمتوسط ' + M(k.avg) + ' للعملية.');
    else parts.push((period ? 'From ' + period + ' (' + o.monthly.length + ' months) ' : '') + 'you sold ' + MC(k.total) + ' across ' + DK.fmt(k.orders) + ' ' + ordWord + ', an average of ' + M(k.avg) + ' each.');
    var g = o.growth, br = o.tops.branch, pr = o.tops.product;
    function cmpText(gr) {
      if (gr.kind === 'yoy') return ar ? (gr.k > 1 ? 'آخر ' + gr.k + ' أشهر' : 'آخر شهر') + ' (' + gr.curLabel + ') بنفس الفترة من العام الماضي' : 'the last ' + (gr.k > 1 ? gr.k + ' months' : 'month') + ' (' + gr.curLabel + ') with the same period last year';
      if (gr.kind === 'prev') return ar ? 'الفترة المختارة (' + gr.curLabel + ') بالفترة التي قبلها (' + gr.prevLabel + ')' : 'the selected period (' + gr.curLabel + ') with the one before it (' + gr.prevLabel + ')';
      return ar ? (gr.k > 1 ? 'آخر ' + gr.k + ' أشهر (' + gr.curLabel + ') بالـ' + gr.k + ' التي قبلها' : 'آخر شهر بالذي قبله') : 'the last ' + (gr.k > 1 ? gr.k + ' months (' + gr.curLabel + ') with the ' + gr.k + ' before' : 'month with the one before');
    }
    o.growthVs = g ? (g.kind === 'yoy' ? (ar ? 'مقابل نفس الفترة العام الماضي' : 'vs same period last year') : g.kind === 'prev' ? (ar ? 'مقابل الفترة السابقة' : 'vs previous period') : (ar ? 'آخر ' + g.k + ' مقابل ' + g.k + ' قبلها' : 'last ' + g.k + ' vs ' + g.k + ' before')) : '';
    // the growth figure always names the months it covers (owner's product check 2026-12-23: «3.4%» did not say it is the last 3 months only)
    function lastMonths(n) { return ar ? (n === 1 ? 'آخر شهر' : n === 2 ? 'آخر شهرين' : 'آخر ' + n + (n <= 10 ? ' أشهر' : ' شهراً')) : 'last ' + (n === 1 ? 'month' : n + ' months'); }
    o.growthLabel = g ? (g.kind === 'prev' ? g.curLabel + (ar ? ' مقابل ' : ' vs ') + g.prevLabel : lastMonths(g.k) + ' (' + g.curLabel + ') ' + (g.kind === 'yoy' ? (ar ? 'مقابل نفس الأشهر قبل عام' : 'vs the same months a year earlier') : (ar ? 'مقابل التي قبلها' : 'vs the ones before'))) : '';
    if (g) {
      var up = g.g >= 0, drv = null, drvRole = null, drag = null;
      ['branch', 'product', 'category', 'customer'].some(function (role) {
        var list = g.drivers[role]; if (!list || list.length < 2) return false;
        var change = g.cur - g.prev;
        var lead = up ? list[0] : list[list.length - 1];
        if (change && lead.delta / change > 0.35) { drv = lead; drvRole = role; drag = up ? list[list.length - 1] : list[0]; return true; }
        return false;
      });
      if (!drv && g.drivers.branch && g.drivers.branch.length > 1) { drvRole = 'branch'; drv = up ? g.drivers.branch[0] : g.drivers.branch[g.drivers.branch.length - 1]; drag = up ? g.drivers.branch[g.drivers.branch.length - 1] : g.drivers.branch[0]; }
      var roleName0 = function (role) { return ar ? { branch: 'فرع', product: 'منتج', category: 'فئة', customer: 'العميل' }[role] : { branch: 'branch', product: 'product', category: 'category', customer: 'customer' }[role]; };
      var roleName = function (role) { var w = roleName0(role); return drv && norm(drv.key).indexOf(norm(w)) === 0 ? '' : w; };
      var change = g.cur - g.prev, share = drv && change ? drv.delta / change : 0;
      var why = '';
      if (g.ordersG !== null && g.avgG !== null && isFinite(g.ordersG) && isFinite(g.avgG)) {
        var fromOrders = Math.abs(g.ordersG) >= Math.abs(g.avgG);
        why = ar ? (fromOrders ? ' والسبب الأكبر عدد العمليات (' + spct(g.ordersG) + ') أكثر من متوسط قيمتها (' + spct(g.avgG) + ').' : ' والسبب الأكبر متوسط قيمة العملية (' + spct(g.avgG) + ') أكثر من عددها (' + spct(g.ordersG) + ').')
          : (fromOrders ? ' Mostly from the number of sales (' + spct(g.ordersG) + ') rather than their average value (' + spct(g.avgG) + ').' : ' Mostly from the average sale value (' + spct(g.avgG) + ') rather than the number of sales (' + spct(g.ordersG) + ').');
      }
      var dAmt = LRI + (drv && drv.delta >= 0 ? '+' : '−') + PDI + (drv ? M(Math.abs(drv.delta)) : ''), net = LRI + (change >= 0 ? '+' : '−') + PDI + M(Math.abs(change));
      var cap = function (x) { return x.charAt(0).toUpperCase() + x.slice(1); };
      var drvTxt = !drv ? '' : share >= 0.95 ? (ar ? ' ' + (roleName(drvRole) ? roleName(drvRole) + ' ' : '') + '«' + drv.key + '» وحده ' + (up ? 'أضاف ' : 'خسر ') + dAmt + '، أي أكثر من صافي ' + (up ? 'الزيادة' : 'التراجع') + ' كله (' + net + ')، لأن غيره ' + (up ? 'تراجع' : 'تحسّن') + '.'
          : ' ' + (roleName(drvRole) ? cap(roleName(drvRole)) + ' ' : '') + '“' + drv.key + '” alone ' + (up ? 'added ' : 'lost ') + dAmt + ', more than the whole net ' + (up ? 'gain' : 'drop') + ' (' + net + '), because others went the other way.')
        : (ar ? ' ' + pct(share) + ' من ' + (up ? 'الزيادة' : 'التراجع') + ' مصدره ' + (roleName(drvRole) ? roleName(drvRole) + ' ' : '') + '«' + drv.key + '» (' + dAmt + ').'
          : ' ' + cap(pct(share)) + ' of the ' + (up ? 'increase' : 'drop') + ' came from ' + (roleName(drvRole) ? roleName(drvRole) + ' ' : '') + '“' + drv.key + '” (' + dAmt + ').');
      if (Math.abs(g.g) < 0.03) ins.push({ key: 'growth', tone: 'info', title: ar ? 'المبيعات مستقرة (' + spct(g.g) + ')' : 'Sales are flat (' + spct(g.g) + ')', body: (ar ? 'قارنت ' : 'I compared ') + cmpText(g) + ': ' + M(g.cur) + (ar ? ' مقابل ' : ' vs ') + M(g.prev) + '.' + why, action: ar ? 'الثبات فرصة لتجربة عرض واحد مدروس على أضعف منتج أو فرع وقياس أثره.' : 'Flat sales are a good moment to test one offer on the weakest product or branch and measure it.' });
      else ins.push({ key: 'growth', tone: up ? 'good' : 'bad', title: ar ? (up ? 'المبيعات تنمو ' : 'المبيعات تتراجع ') + spct(g.g) : (up ? 'Sales are growing ' : 'Sales are falling ') + spct(g.g),
        body: (ar ? 'قارنت ' : 'I compared ') + cmpText(g) + ': ' + M(g.cur) + (ar ? ' مقابل ' : ' vs ') + M(g.prev) + '.' + drvTxt + why,
        action: up ? (ar ? 'ادرس ما الذي تغيّر في ' + (drv ? '«' + drv.key + '»' : 'أفضل فرع') + ' وانقله إلى بقية الفروع.' : 'Find what changed in ' + (drv ? '“' + drv.key + '”' : 'the best branch') + ' and copy it elsewhere.')
          : (ar ? 'ابدأ بـ' + (drv ? '«' + drv.key + '»' : 'أكبر تراجع') + ': راجع الأسعار والمخزون والطاقم في فترة التراجع.' : 'Start with ' + (drv ? '“' + drv.key + '”' : 'the biggest drop') + ': check prices, stock and staffing over the drop.') });
      // a branch going the other way
      if (g.drivers.branch && g.drivers.branch.length > 1) {
        var lag = g.drivers.branch.filter(function (x) { return x.g !== null && x.prev > 0 && x.g < -0.05; }).sort(function (a, b) { return a.g - b.g; })[0];
        if (lag && up && (!drv || lag.key !== drv.key)) ins.push({ key: 'lag', tone: 'bad', title: ar ? (/^فرع/.test(lag.key) ? '' : 'فرع ') + '«' + lag.key + '» يسير عكس الاتجاه (' + spct(lag.g) + ')' : (/^branch/i.test(lag.key) ? '' : 'Branch ') + '“' + lag.key + '” is going the other way (' + spct(lag.g) + ')',
          body: ar ? 'بينما ينمو الإجمالي، انخفضت مبيعات هذا الفرع من ' + M(lag.prev) + ' إلى ' + M(lag.cur) + ' في نفس المقارنة.' : 'While the total grows, this branch fell from ' + M(lag.prev) + ' to ' + M(lag.cur) + ' over the same comparison.',
          action: ar ? 'قارن أسعاره وساعات عمله وطاقمه بالفرع الأفضل، وراجع المنافسين الجدد حوله.' : 'Compare its prices, hours and staff with the best branch, and check for new competitors nearby.' });
      }
    } else if (o.hasDate && o.complete < 2) {
      ins.push({ key: 'growth', tone: 'info', title: ar ? 'لا تكفي الأشهر لحساب النمو' : 'Not enough months to measure growth', body: ar ? 'الملف يغطي أقل من شهرين كاملين.' : 'The file covers less than two full months.', action: ar ? 'أضف أشهراً سابقة لترى الاتجاه والتوقع.' : 'Add earlier months to see the trend and forecast.' });
    }
    if (g) {
      var subj = g.kind === 'prev' ? (ar ? 'الفترة المختارة' : 'The selected period') : (ar ? (g.k > 1 ? 'آخر ' + g.k + ' أشهر' : 'آخر شهر') : (g.k > 1 ? 'The last ' + g.k + ' months' : 'The last month'));
      var vs = g.kind === 'yoy' ? (ar ? 'نفس الفترة من العام الماضي' : 'the same period last year') : (ar ? 'الفترة التي قبلها' : 'the period before');
      parts.push(ar ? subj + (Math.abs(g.g) < 0.03 ? ' قريبة من ' + vs + ' (' + spct(g.g) + ').' : (g.g > 0 ? ' أعلى بـ' : ' أقل بـ') + pct(Math.abs(g.g)) + ' من ' + vs + '.')
        : subj + (Math.abs(g.g) < 0.03 ? ' are close to ' + vs + ' (' + spct(g.g) + ').' : (g.g > 0 ? ' are ' + pct(Math.abs(g.g)) + ' above ' : ' are ' + pct(Math.abs(g.g)) + ' below ') + vs + '.'));
    }

    // who carries the result
    if (br && br.list.length > 1) {
      var b0 = br.list[0], bl = br.list[br.list.length - 1];
      ins.push({ key: 'carrier', tone: b0.share > 0.6 ? 'warn' : 'info', title: ar ? '«' + b0.key + '» يحمل ' + pct(b0.share) + ' من المبيعات' : '“' + b0.key + '” carries ' + pct(b0.share) + ' of sales',
        body: ar ? M(b0.value) + ' من أصل ' + M(k.total) + (pr && pr.list.length ? '، وأقوى منتج «' + pr.list[0].key + '» بحصة ' + pct(pr.list[0].share) : '') + '. أضعف ' + (br.list.length > 2 ? 'فرع' : 'الفرعين') + ' «' + bl.key + '» بحصة ' + pct(bl.share) + '.'
          : M(b0.value) + ' of ' + M(k.total) + (pr && pr.list.length ? '; the strongest product is “' + pr.list[0].key + '” at ' + pct(pr.list[0].share) : '') + '. The weakest is “' + bl.key + '” at ' + pct(bl.share) + '.',
        action: ar ? 'اجعل «' + bl.key + '» أول ما تراجعه: هل المشكلة في الموقع أم التشكيلة أم الأسعار؟' : 'Review “' + bl.key + '” first: is it location, range or price?' });
      parts.push(ar ? 'يقود النتيجة «' + b0.key + '» بحصة ' + pct(b0.share) + '.' : '“' + b0.key + '” leads with ' + pct(b0.share) + '.');
    } else if (pr && pr.list.length > 1) {
      var p0 = pr.list[0], top3 = sum(pr.list.slice(0, 3), function (x) { return x.share; });
      ins.push({ key: 'carrier', tone: top3 > 0.8 ? 'warn' : 'info', title: ar ? '«' + p0.key + '» أقوى منتج بحصة ' + pct(p0.share) : '“' + p0.key + '” is the top product with ' + pct(p0.share),
        body: ar ? 'أكبر 3 منتجات تصنع ' + pct(top3) + ' من المبيعات من أصل ' + pr.list.length + ' منتجاً.' : 'The top 3 products make ' + pct(top3) + ' of sales out of ' + pr.list.length + '.',
        action: ar ? 'تأكد ألا ينفد مخزون هذه المنتجات أبداً، وراجع المنتجات التي لا تبيع.' : 'Never let these run out of stock, and review the ones that do not sell.' });
      parts.push(ar ? 'أقوى منتج «' + p0.key + '» بحصة ' + pct(p0.share) + '.' : '“' + p0.key + '” is the top product at ' + pct(p0.share) + '.');
    }
    // concentration
    var c = o.concentration;
    if (c) {
      var risky = c.top.share >= 0.15 || c.top3 >= 0.45;
      var genTxt = c.genericKeys.length ? (ar ? ' (استبعدت «' + c.genericKeys[0] + '» لأنه ليس عميلاً واحداً، وحصته ' + pct(c.genericShare) + ')' : ' (I left out “' + c.genericKeys[0] + '” because it is not one customer; it is ' + pct(c.genericShare) + ')') : '';
      ins.push({ key: 'conc', tone: c.top.share >= 0.25 ? 'bad' : risky ? 'warn' : 'good', title: ar ? (risky ? 'عميل واحد = ' + pct(c.top.share) + ' من مبيعاتك' : 'لا يوجد اعتماد خطِر على عميل واحد') : (risky ? 'One customer = ' + pct(c.top.share) + ' of your sales' : 'No risky dependence on one customer'),
        body: ar ? 'مشتريات «' + c.top.key + '» بلغت ' + M(c.top.value) + '، وأكبر 3 عملاء معاً ' + pct(c.top3) + ' من المبيعات' + genTxt + '.' : '“' + c.top.key + '” bought ' + M(c.top.value) + ', and the top 3 customers together make ' + pct(c.top3) + ' of sales' + genTxt + '.',
        action: risky ? (ar ? 'ثبّت هذا العميل بعقد أو خصم سنوي، وابدأ بجلب عميلين بنفس الحجم لتقليل المخاطرة.' : 'Lock this customer in with a contract or yearly deal, and win two more of the same size to spread the risk.') : (ar ? 'حافظ على هذا التوزيع، وتابع حصة أكبر عميل كل شهر.' : 'Keep it spread out, and watch the top customer share monthly.') });
      if (risky) parts.push(ar ? 'انتبه: ' + pct(c.top.share) + ' من المبيعات تأتي من عميل واحد هو «' + c.top.key + '».' : 'Watch out: “' + c.top.key + '” alone is ' + pct(c.top.share) + ' of sales.');
    }
    // unusual months and best/worst gap
    if (o.outMonths.length) {
      var om = o.outMonths.slice().sort(function (a, b) { return Math.abs(b.vsMedian) - Math.abs(a.vsMedian); })[0];
      ins.push({ key: 'outm', tone: om.vsMedian > 0 ? 'info' : 'warn', title: ar ? om.label + ' شهر غير معتاد (' + spct(om.vsMedian) + ' عن المعتاد)' : om.label + ' was unusual (' + spct(om.vsMedian) + ' vs a typical month)',
        body: ar ? 'مبيعاته ' + M(om.value) + ' بينما الشهر المعتاد قرابة ' + M(om.value / (1 + om.vsMedian)) + '. ' + (o.best ? 'أفضل شهر ' + o.best.label + ' وأضعف شهر ' + o.worst.label + '.' : '') : 'It made ' + M(om.value) + ' while a typical month is about ' + M(om.value / (1 + om.vsMedian)) + '. ' + (o.best ? 'Best month: ' + o.best.label + '; weakest: ' + o.worst.label + '.' : ''),
        action: ar ? (om.vsMedian > 0 ? 'اعرف سبب هذه القفزة (موسم، عرض، طلب كبير) وخطّط لتكرارها.' : 'تحقق من سبب الهبوط: إغلاق، نقص مخزون، أو بيانات ناقصة في الملف.') : (om.vsMedian > 0 ? 'Find what drove the jump (season, offer, a big order) and plan to repeat it.' : 'Check the cause: closure, stock-out, or rows missing from the file.') });
    } else if (o.best && o.worst && o.worst.value > 0) {
      var gap = o.best.value / o.worst.value - 1;
      if (gap > 0.25) ins.push({ key: 'season', tone: 'info', title: ar ? 'الفرق بين أفضل وأضعف شهر ' + pct(gap) : pct(gap) + ' gap between the best and weakest month',
        body: ar ? 'أفضل شهر ' + o.best.label + ' (' + M(o.best.value) + ') وأضعف شهر ' + o.worst.label + ' (' + M(o.worst.value) + ').' : 'Best: ' + o.best.label + ' (' + M(o.best.value) + '); weakest: ' + o.worst.label + ' (' + M(o.worst.value) + ').',
        action: ar ? 'جهّز عرضاً ومخزوناً أقل قبل الشهر الضعيف، وطاقماً أكبر قبل الشهر القوي.' : 'Plan leaner stock and an offer before the weak month, and more staff before the strong one.' });
    }
    // single unusual sales
    if (o.outRows.length) {
      var r0 = o.outRows[0];
      ins.push({ key: 'outr', tone: 'info', title: ar ? o.outRows.length + (o.outRows.length > 2 ? ' عمليات' : ' عملية') + ' أكبر بكثير من المعتاد' : o.outRows.length + ' sale' + (o.outRows.length > 1 ? 's' : '') + ' far above normal',
        body: ar ? 'أكبرها ' + M(r0.amt) + (r0.what ? ' (' + r0.what + ')' : '') + (r0.date ? ' بتاريخ ' + r0.date : '') + '، أي ما يعادل ' + DK.fmt(r0.times, 0) + ' عملية معتادة (العملية المعتادة ' + M(o.medianSale) + ').' : 'The largest is ' + M(r0.amt) + (r0.what ? ' (' + r0.what + ')' : '') + (r0.date ? ' on ' + r0.date : '') + ', as much as ' + DK.fmt(r0.times, 0) + ' typical sales (a typical sale is ' + M(o.medianSale) + ').',
        action: ar ? 'تأكد أنها صحيحة وليست إدخالاً مكرراً، ثم احسب نتيجتك بدونها لترى الأداء الحقيقي.' : 'Confirm it is real and not a duplicate entry, then judge performance without it.' });
    }
    // returns
    if (k.returns > 0 && k.returnShare >= 0.02) ins.push({ key: 'ret', tone: k.returnShare >= 0.05 ? 'bad' : 'warn', title: ar ? 'المرتجعات ' + pct(k.returnShare) + ' من المبيعات' : 'Returns are ' + pct(k.returnShare) + ' of sales', body: ar ? 'قيمة المرتجعات ' + M(k.returns) + '، وهي مخصومة من الإجمالي.' : 'Returns total ' + M(k.returns) + ' and are netted from the total.', action: ar ? 'اعرف أكثر المنتجات إرجاعاً وسببه.' : 'Find which products come back most, and why.' });
    // margin
    if (k.margin !== null && isFinite(k.margin)) ins.push({ key: 'margin', tone: k.margin < 0.15 ? 'bad' : k.margin < 0.3 ? 'warn' : 'good', title: ar ? 'هامش الربح الإجمالي ' + pct(k.margin) : 'Gross margin ' + pct(k.margin), body: ar ? 'المبيعات ' + M(k.total) + ' والتكلفة ' + M(k.cost) + ' حسب عمود التكلفة في ملفك.' : 'Sales ' + M(k.total) + ', cost ' + M(k.cost) + ' from the cost column in your file.', action: ar ? 'راجع الأسعار أو التكلفة للمنتجات ذات الهامش الأقل.' : 'Revisit price or cost on the lowest-margin products.' });
    // weekday rhythm
    if (o.weekday && o.weekday.lift > 0.15) ins.push({ key: 'wd', tone: 'info', title: ar ? 'يوم ' + o.weekday.topName + ' أقوى أيامك (' + spct(o.weekday.lift) + ' عن المتوسط)' : o.weekday.topName + ' is your strongest day (' + spct(o.weekday.lift) + ' above average)', body: ar ? 'متوسط مبيعات يوم ' + o.weekday.topName + ' أعلى من بقية الأيام، وأضعف الأيام ' + o.weekday.lowName + '.' : 'An average ' + o.weekday.topName + ' sells more than other days; the weakest is ' + o.weekday.lowName + '.', action: ar ? 'ضع أفضل طاقمك ومخزونك يوم ' + o.weekday.topName + '، وجرّب عرضاً يوم ' + o.weekday.lowName + '.' : 'Put your best staff and stock on ' + o.weekday.topName + ', and test an offer on ' + o.weekday.lowName + '.' });
    // forecast and partial month
    var f = o.forecast;
    if (f) {
      var body = ar ? 'حسب اتجاه آخر ' + f.n + (f.n > 10 ? ' شهراً' : ' أشهر') + '، المتوقع لشهر ' + f.label + ' بين ' + M(f.lo) + ' و' + M(f.hi) + '.' : 'From the trend of the last ' + f.n + ' months, ' + f.label + ' should land between ' + M(f.lo) + ' and ' + M(f.hi) + '.';
      if (f.soFar !== undefined) body += ar ? ' حتى يوم ' + f.day + ' بعت ' + M(f.soFar) + '، وبنفس الوتيرة سينتهي الشهر عند قرابة ' + M(f.runRate) + '.' : ' By day ' + f.day + ' you have sold ' + M(f.soFar) + '; at this pace the month ends near ' + M(f.runRate) + '.';
      ins.push({ key: 'fc', tone: f.soFar !== undefined && f.runRate < f.lo ? 'warn' : 'info', title: ar ? 'توقع ' + f.label + ': قرابة ' + M(f.value) : f.label + ' forecast: about ' + M(f.value), body: body,
        action: ar ? 'التوقع اتجاه رياضي بسيط وليس وعداً؛ استخدمه لتجهيز المخزون والطاقم، وحدّثه كل شهر.' : 'It is a simple trend line, not a promise: use it to plan stock and staff, and refresh it monthly.' });
    }
    if (o.partial) ins.push({ key: 'partial', tone: 'info', title: ar ? monthLabel(o.partial.ym, L) + ' غير مكتمل في الملف' : monthLabel(o.partial.ym, L) + ' is incomplete in the file', body: (ar ? 'البيانات تتوقف عند يوم ' + o.partial.day + ' من ' + o.partial.days + (model.report.truncated ? ' بسبب حد صفوف التجربة' : '') + '، لذلك لم أحسبه في النمو ولا في أفضل وأضعف شهر.' : 'The data stops at day ' + o.partial.day + ' of ' + o.partial.days + (model.report.truncated ? ' because of the trial row limit' : '') + ', so I left it out of growth and best/worst month.'), action: ar ? 'لا تقارن هذا الشهر بغيره قبل اكتماله.' : 'Do not compare this month with others until it is complete.' });

    // pick 4-6 insights: most important first
    var prio = ['growth', 'lag', 'conc', 'carrier', 'fc', 'outm', 'season', 'ret', 'margin', 'outr', 'wd', 'partial'];
    if (o.forecast && o.forecast.soFar !== undefined) ins = ins.filter(function (x) { return x.key !== 'partial'; });
    ins.sort(function (a, b) { return prio.indexOf(a.key) - prio.indexOf(b.key); });
    var chosen = ins.slice(0, 6);
    // "what to check next": one line from what is missing or weakest
    var next = null;
    if (!model.hasDate) next = ar ? 'اختر عمود التاريخ في «فهمت ملفك هكذا» لترى الاتجاه الشهري والتوقع.' : 'Pick the date column under “How I read your file” to see the monthly trend and forecast.';
    else if (m.customer === undefined) next = ar ? 'لو أضفت عمود العميل سأكشف لك من يعتمد عليه نشاطك.' : 'Add a customer column and I will show who your business depends on.';
    else if (m.branch === undefined && m.product !== undefined) next = ar ? 'لو أضفت عمود الفرع أو القناة سأقارن بينها وأحدد من يقود النتيجة.' : 'Add a branch or channel column and I will compare them and show who leads.';
    if (next && chosen.length < 6) chosen.push({ key: 'next', tone: 'info', title: ar ? 'ماذا أراجع بعد ذلك؟' : 'What to check next', body: next });
    if (chosen.length < 3 && pr && pr.list.length) chosen.push({ key: 'prod', tone: 'info', title: ar ? 'أقوى منتج «' + pr.list[0].key + '»' : 'Top product “' + pr.list[0].key + '”', body: ar ? 'حصته ' + pct(pr.list[0].share) + ' بقيمة ' + M(pr.list[0].value) + '.' : 'It is ' + pct(pr.list[0].share) + ' of sales, ' + M(pr.list[0].value) + '.', action: ar ? 'احرص على توفره دائماً.' : 'Keep it always in stock.' });
    o.insights = chosen.map(function (x) { return { tone: x.tone, title: x.title, body: x.body, action: x.action, key: x.key }; });
    o.summary = parts.join(' ');
  }

  /* ---------------- 5. summaries for Excel export ---------------- */
  function exportSheets(o, L) {
    var ar = L === 'ar', s = [];
    var k = o.kpi;
    s.push({ name: ar ? 'المؤشرات' : 'KPIs', rows: [[ar ? 'المؤشر' : 'Metric', ar ? 'القيمة' : 'Value'], [ar ? 'إجمالي المبيعات' : 'Total sales', Math.round(k.total * 100) / 100], [ar ? 'عدد العمليات' : 'Orders', k.orders], [ar ? 'متوسط العملية' : 'Average order', Math.round(k.avg * 100) / 100], [ar ? 'الوحدات' : 'Units', k.units], [ar ? 'النمو' : 'Growth', o.growth ? Math.round(o.growth.g * 1000) / 10 + '%' : '—'], [ar ? 'أساس المقارنة' : 'Compared', o.growthLabel || '—']] });
    if (o.monthly && o.monthly.length) s.push({ name: ar ? 'شهري' : 'Monthly', rows: [[ar ? 'الشهر' : 'Month', ar ? 'المبيعات' : 'Sales', ar ? 'العمليات' : 'Orders', ar ? 'ملاحظة' : 'Note']].concat(o.monthly.map(function (x) { return [x.ym, Math.round(x.value * 100) / 100, x.orders, x.partial ? (ar ? 'غير مكتمل' : 'incomplete') : '']; })).concat(o.forecast ? [[o.forecast.ym, Math.round(o.forecast.value), '', ar ? 'توقع' : 'forecast']] : []) });
    Object.keys(o.tops).forEach(function (role) {
      var tp = o.tops[role];
      s.push({ name: String(tp.name).slice(0, 28), rows: [[tp.name, ar ? 'المبيعات' : 'Sales', ar ? 'الحصة' : 'Share', ar ? 'عدد الصفوف' : 'Rows']].concat(tp.list.map(function (x) { return [x.key, Math.round(x.value * 100) / 100, Math.round(x.share * 1000) / 10 + '%', x.count]; })) });
    });
    s.push({ name: ar ? 'قراءة DASHIO' : 'DASHIO reading', rows: [[o.summary]].concat(o.insights.map(function (i) { return [i.title, i.body || '', i.action || '']; })) });
    return s;
  }

  /* ---------------- 6. sample data: a fictional coffee chain ---------------- */
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var SAMPLE = {
    ar: { head: ['التاريخ', 'رقم الفاتورة', 'الفرع', 'المنتج', 'الفئة', 'العميل', 'المندوب', 'الكمية', 'سعر الوحدة', 'الإجمالي'],
      branches: ['الرياض – العليا', 'جدة – الروضة', 'الدمام – الشاطئ'], staff: [['سلطان', 'ريم'], ['فهد', 'هيا'], ['ماجد', 'لمى']],
      cats: ['مشروبات ساخنة', 'مشروبات باردة', 'حلويات ومخبوزات'],
      products: [['قهوة سعودية', 0, 12], ['لاتيه', 0, 17], ['سبانش لاتيه', 0, 19], ['V60 مقطّرة', 0, 21], ['آيس لاتيه', 1, 18], ['كولد برو', 1, 20], ['موهيتو ليمون', 1, 16], ['كيكة التمر', 2, 15], ['كرواسون زعتر', 2, 11]],
      cash: 'عميل نقدي', corp: ['شركة الأفق للتقنية', 'مكتب الريادة للمحاماة', 'مجموعة السدرة', 'أكاديمية نماء', 'فندق الواحة'] },
    en: { head: ['Date', 'Invoice No', 'Branch', 'Product', 'Category', 'Customer', 'Sales Rep', 'Qty', 'Unit Price', 'Total'],
      branches: ['Riyadh – Al Olaya', 'Jeddah – Al Rawdah', 'Dammam – Corniche'], staff: [['Sultan', 'Reem'], ['Fahad', 'Haya'], ['Majed', 'Lama']],
      cats: ['Hot drinks', 'Cold drinks', 'Bakery & sweets'],
      products: [['Saudi coffee', 0, 12], ['Latte', 0, 17], ['Spanish latte', 0, 19], ['V60 pour-over', 0, 21], ['Iced latte', 1, 18], ['Cold brew', 1, 20], ['Lemon mojito', 1, 16], ['Date cake', 2, 15], ['Zaatar croissant', 2, 11]],
      cash: 'Cash customer', corp: ['Al Ufuq Tech Co.', 'Al Riyada Law Office', 'Al Sidra Group', 'Namaa Academy', 'Al Waha Hotel'] }
  };
  /** Rows (array of arrays, header first) for 2025-07-01 .. 2026-12-18: a fictional 3-branch coffee chain, ~600 rows. */
  function sample(lang) {
    var S = SAMPLE[lang === 'en' ? 'en' : 'ar'], R = rng(20251), rows = [S.head.slice()], inv = 250100;
    var season = { 1: 1.14, 2: 1.04, 3: 0.95, 4: 1.0, 5: 0.96, 6: 0.9, 7: 0.84, 8: 0.82, 9: 1.03, 10: 1.0, 11: 1.06, 12: 1.12 };
    var base = [1150, 980, 900], wdF = [1.0, 0.92, 0.9, 0.95, 1.22, 1.3, 1.08]; // Sun..Sat: Thursday/Friday nights are busiest
    function dayF(d) {
      var t = d.getTime();
      var r0 = new Date(2026, 1, 18).getTime(), r1 = new Date(2026, 2, 19).getTime(), e1 = new Date(2026, 2, 23).getTime();
      if (t >= r0 && t <= r1) return 0.72;              // Ramadan 1447: days are quiet, nights only
      if (t > r1 && t <= e1) return 1.9;                 // Eid al-Fitr
      if (d.getMonth() === 8 && d.getDate() >= 21 && d.getDate() <= 24) return 1.35; // National Day
      return 1;
    }
    var start = new Date(2025, 6, 1), mi = 0;
    for (var y = 2025, mo = 6; y < 2027; mo++) {
      if (mo > 11) { mo = 0; y++; } if (y === 2027) break;
      var dim = new Date(y, mo + 1, 0).getDate(), lastDay = (y === 2026 && mo === 11) ? 18 : dim;
      for (var b = 0; b < 3; b++) {
        var trend = b === 0 ? 1 + 0.016 * mi : b === 1 ? 1 + 0.03 * mi : (mi <= 10 ? 1 + 0.012 * mi : (1 + 0.012 * 10) * Math.pow(0.94, mi - 10));
        var summer = (mo === 6 || mo === 7) && b === 1 ? 1.1 : 1; // Jeddah keeps its summer
        var nRows = lastDay < dim ? 6 : 11 + Math.floor(R() * 2);
        for (var j = 0; j < nRows; j++) {
          var day = Math.min(lastDay, 1 + Math.floor((j + R()) * lastDay / nRows)), d = new Date(y, mo, day, 12);
          var pi; var hot = mo >= 10 || mo <= 2, rr = R();
          var w = R();
          if (rr < (hot ? 0.7 : 0.5)) pi = w < 0.18 ? 0 : w < 0.42 ? 1 : w < 0.8 ? 2 : 3; else if (rr < 0.86) pi = w < 0.45 ? 4 : w < 0.75 ? 5 : 6; else pi = w < 0.55 ? 7 : 8;
          var P = S.products[pi], price = P[2];
          var corp = R() < 0.18, cust = S.cash;
          if (corp) { var cr = R(); cust = S.corp[cr < 0.55 ? 0 : cr < 0.72 ? 1 : cr < 0.86 ? 2 : cr < 0.95 ? 3 : 4]; }
          var val = base[b] * trend * season[mo + 1] * summer * dayF(d) * wdF[d.getDay()] * (0.82 + R() * 0.36) * (corp ? 1.9 : 1);
          var qty = Math.max(3, Math.round(val / price));
          rows.push([d.getFullYear() + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0'), 'INV-' + (inv++), S.branches[b], P[0], S.cats[P[1]], cust, S.staff[b][j % 2], qty, price, qty * price]);
        }
      }
      // one-off catering order for National Day 2025
      if (y === 2025 && mo === 8) rows.push(['2025-09-22', 'INV-' + (inv++), S.branches[0], S.products[1][0], S.cats[0], S.corp[4], S.staff[0][0], 1080, 17, 18360]);
      mi++;
    }
    var h = rows.shift();
    rows.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    return [h].concat(rows);
  }

  /** The same sample, exported the messy way real systems do: title rows, Excel serial dates mixed with Arabic-Indic text dates,
      amounts typed as text, month subtotals, a repeated header and a grand total. Cleaning it must give the same dashboard. */
  function messy(lang) {
    var en = lang === 'en', src = sample(lang), head = src[0], R = rng(9), ind = function (x) { return String(x).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
    var out = [[en ? 'Detailed sales report — Rukn Al Bun cafés' : 'تقرير المبيعات التفصيلي — مقاهي ركن البن'], [en ? 'Printed by the POS system' : 'مستخرج من نظام نقاط البيع', null, null, en ? 'Page 1' : 'صفحة ١'], [], head.slice()];
    var curM = null, mSum = 0, total = 0, n = 0;
    function sub() { out.push([en ? 'Subtotal ' + curM : 'إجمالي ' + ind(curM), null, null, null, null, null, null, null, null, Math.round(mSum)]); }
    src.slice(1).forEach(function (r) {
      var ym = r[0].slice(0, 7);
      if (curM && ym !== curM) { sub(); mSum = 0; if (++n === 9) { out.push([]); out.push(head.slice()); } }
      curM = ym;
      var p = r[0].split('-'), f = R(), d;
      if (f < 0.5) d = (Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(1899, 11, 30)) / 864e5;
      else if (f < 0.8) d = ind(p[2] + '/' + p[1] + '/' + p[0]); else d = r[0];
      var g = R(), amt = r[9], a = g < 0.2 ? ind(amt.toLocaleString('en-US')).replace(/,/g, '٬') : g < 0.3 ? amt.toLocaleString('en-US') + (en ? ' SAR' : ' ر.س') : g < 0.33 ? null : amt;
      out.push([d, r[1], r[2], r[3], r[4], g < 0.05 ? null : r[5], r[6], R() < 0.15 ? ind(r[7]) : r[7], r[8], a]);
      mSum += amt; total += amt;
    });
    sub(); out.push([]); out.push([en ? 'GRAND TOTAL' : 'الإجمالي العام', null, null, null, null, null, null, null, null, Math.round(total)]);
    return out;
  }

  return { messy: messy, rangeLabel: rangeLabel, ROLES: ROLES, prepare: prepare, guessMapping: guessMapping, setRole: setRole, build: build, analyze: analyze, exportSheets: exportSheets, sample: sample, monthLabel: monthLabel, nextYm: nextYm, money: money, spct: spct, pct: pct, GENERIC_CUSTOMER: GENERIC_CUSTOMER, wordHits: wordHits };
});
