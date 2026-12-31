/* DASHIO Shop Stock & Profit engine — «مخزون ومبيعات وأرباح المحل».
   Pure calculation and reading of a shop's item list. No DOM, no network.
   Item: {id, sku, name, cat, supplier, cost, price, qty, sold30, sold90, lastSale:'YYYY-MM-DD'|null, lead, branch, file, row, salesIn, raw}
     name / cat may be a plain string or {ar, en, ur} (sample data stays bilingual until the user edits it).
     Numbers are numbers or null. null is a missing value and is never read as 0 (owner 2026-12-23: «أي خطأ يحرق المتجر بالكامل»).
     raw keeps the text a cell held when it could not be read as a number (shown back to the buyer with its row).
     salesIn: {s30, s90} — which sales columns the item's file has (a sample or typed item has both).
   Every number in a buyer's file is read by the kit's shared readers (DK.readColumn with DK.fileStyle, DK.readDateColumn,
   DK.readTyped for one typed cell). Any reassuring line is built through DK.allClear.
   Settings: {deadDays, safetyDays, cycleDays, budget, minMargin, overDays, defaultLead, supLead:{supplier: days}, trialRest}
   Works in Node (require) and in the browser (window.ShopStockEngine), like _kit/kit.js. */
(function (root, factory) {
  var DK = (typeof module !== 'undefined' && module.exports) ? require('../_kit/kit.js') : root.DK;
  var E = factory(DK);
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  root.ShopStockEngine = E;
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var DAY = 864e5;
  var DEFAULTS = { deadDays: 90, safetyDays: 5, cycleDays: 7, budget: 0, minMargin: 0.10, overDays: 90, defaultLead: 7 };
  var FIELDS = ['sku', 'name', 'cat', 'supplier', 'cost', 'price', 'qty', 'sold30', 'sold90', 'lastSale', 'lead'];
  var NUMF = ['cost', 'price', 'qty', 'sold30', 'sold90', 'lead'];

  /* ---------- small helpers ---------- */
  /** One value the buyer typed in a table cell, or a number the tool already holds. null when it is empty, text or open to two readings. */
  function val(v, integer) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (v === null || v === undefined) return null;
    var r = DK.readTyped(v, { integer: !!integer });
    return r.value === null || r.value === undefined || r.pct ? null : r.value; // «30%» is not an amount, a count or a number of days
  }
  var NA_MARK = /^\s*(?:n\s*\/\s*a|#n\/a|na|n\.a\.?|null|none|nil|-+|—+|–+|\?+|x|لا\s*يوجد|لايوجد|غير\s*متوفر|غير\s*متاح|غير\s*معروف|بدون|لا\s*شيء|نہیں|دستیاب\s*نہیں|معلوم\s*نہیں)\s*$/i;
  function isBlank(v) { return v === null || v === undefined || String(v).trim() === ''; }
  /** Urdu falls back to English, never to Arabic (sample names are {ar, en, ur} objects). */
  function lbl(v, lang) { if (v && typeof v === 'object') return v[lang] || (lang === 'ur' ? v.en || v.ar : lang === 'en' ? v.en || v.ar : v.ar || v.en) || ''; return v === null || v === undefined ? '' : String(v); }
  function LL(lang) { return lang === 'en' || lang === 'ur' ? lang : 'ar'; }
  /** A name inside a sentence, isolated so an Arabic name in English text (or the reverse) keeps its order. */
  function bi(v, lang) { return '\u2068' + lbl(v, lang) + '\u2069'; }
  /** Category key: the text exactly as written (trimmed). Spellings that look alike are joined only when the buyer accepts the merge. */
  function key(v) { var s = (v && typeof v === 'object') ? (v.ar || v.en || '') : String(v === null || v === undefined ? '' : v); s = s.trim(); return s || '—'; }
  // Arabic «1,250 ر.س»; English and Urdu «SAR 1,250» (the store's convention), always Latin digits
  function money(x, lang, dec) { if (x === null || x === undefined || !isFinite(x)) return '—'; var s = DK.fmt(Math.round(x * (dec ? 100 : 1)) / (dec ? 100 : 1), dec || 0); return lang === 'en' || lang === 'ur' ? 'SAR ' + s : s + ' ر.س'; }
  function price(x, lang) { if (x === null || x === undefined || !isFinite(x)) return '—'; var d = Math.round(x) === x ? 0 : 2; var s = DK.fmt(x, d); return lang === 'en' || lang === 'ur' ? 'SAR ' + s : s + ' ر.س'; }
  function pct(x) { return isFinite(x) ? DK.fmt(Math.round(x * 100)) + '%' : '—'; }
  function int(x) { return DK.fmt(Math.round(x)); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function noon(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }
  function dayOf(asOf) { if (!asOf) return noon(new Date()); if (asOf instanceof Date) return noon(asOf); var m = String(asOf).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : noon(new Date()); }
  function daysBetween(a, b) { return Math.round((noon(b) - noon(a)) / DAY); }
  function joinList(arr, lang) {
    if (arr.length <= 1) return arr.join('');
    if (lang === 'en') return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    if (lang === 'ur') return arr.slice(0, -1).join('، ') + ' اور ' + arr[arr.length - 1];
    return arr.slice(0, -1).join('، ') + ' و' + arr[arr.length - 1];
  }
  /** Rounds a clearance price to a price a shop would print: .50 under 20 SAR, whole riyals above. */
  function shelfPrice(p) { return p < 20 ? Math.floor(p * 2) / 2 : Math.floor(p); }
  /** Row numbers as a short list a person can check: 4–9, 12, 40. */
  function rowList(ns, L) {
    var sep = L === 'ar' || L === 'ur' ? '، ' : ', ';
    var a = ns.slice().sort(function (x, y) { return x - y; }).filter(function (n, i, s) { return i === 0 || s[i - 1] !== n; }), out = [], i = 0;
    while (i < a.length) { var j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j - i >= 2 ? a[i] + '–' + a[j] : (j > i ? a[i] + sep + a[j] : String(a[i]))); i = j + 1; }
    return out.join(sep);
  }
  /** Where an item came from: "12" or "branch · 12". */
  function srcOf(i) { return i && i.row ? (i.branch ? i.branch + ' · ' : '') + i.row : ''; }

  /* ---------- the item model ---------- */
  function cleanItem(raw, i) {
    var it = {
      id: raw.id || ('i' + (i + 1)), sku: raw.sku === null || raw.sku === undefined ? '' : String(raw.sku).trim(),
      name: raw.name && typeof raw.name === 'object' ? raw.name : String(raw.name === null || raw.name === undefined ? '' : raw.name),
      cat: raw.cat && typeof raw.cat === 'object' ? raw.cat : String(raw.cat === null || raw.cat === undefined ? '' : raw.cat).trim(),
      supplier: raw.supplier === null || raw.supplier === undefined ? '' : String(raw.supplier).trim(),
      branch: raw.branch || '', file: raw.file || '', row: raw.row || 0,
      lastSale: raw.lastSale || null, raw: {}, salesIn: raw.salesIn || { s30: true, s90: true },
      // the days each sales figure covers (30 and 90 unless the file says otherwise, e.g. November = 30 days, Sep–Nov = 91 days)
      win: raw.win || { s30: 30, s90: 90 },
      // months: sales from named calendar months. A zero then proves no sale only back to ageMin days (null: unknown),
      // and a sale this month proves the last sale was at most ageMax days ago
      salesAge: raw.salesAge || 'rolling', ageMin: raw.ageMin === undefined ? null : raw.ageMin, ageMax: raw.ageMax === undefined ? null : raw.ageMax,
      unitNote: raw.unitNote || null
    };
    NUMF.forEach(function (f) {
      var v = raw[f], x = val(v, f === 'sold30' || f === 'sold90' || f === 'lead');
      it[f] = x;
      if (x === null && !isBlank(v)) it.raw[f] = String(v);
      else if (raw.raw && raw.raw[f] !== undefined && x === null) it.raw[f] = raw.raw[f];
    });
    return it;
  }

  /** Full analysis of the item list. Returns {items, read, unread, totals, cats, abc, reorder, dead, pricing, excess, problems, cover}. */
  function analyze(list, settings, asOf, opts) {
    var light = !!(opts && opts.light);
    var s = {}; Object.keys(DEFAULTS).forEach(function (k) { s[k] = settings && settings[k] !== undefined && settings[k] !== null && settings[k] !== '' && isFinite(+settings[k]) ? +settings[k] : DEFAULTS[k]; });
    s.deadDays = Math.max(1, s.deadDays); s.safetyDays = Math.max(0, s.safetyDays); s.cycleDays = Math.max(0, s.cycleDays); s.budget = Math.max(0, s.budget); s.defaultLead = Math.max(1, s.defaultLead);
    s.supLead = (settings && settings.supLead) || {}; s.trialRest = Math.max(0, +(settings && settings.trialRest) || 0);
    var today = dayOf(asOf);
    var items = (list || []).map(function (raw, i) {
      var it = cleanItem(raw, i), why = [];
      // a missing or impossible quantity or sales figure is never read as zero: the item stays out of the plan, listed with its row
      if (it.qty === null) why.push(it.raw.qty !== undefined ? 'qtyText' : 'qtyEmpty');
      else if (it.qty < 0) why.push('qtyNeg');
      // v5.1 (quality 2026-12-27): one missing sales figure («N/A» in 30 days) no longer drops the item when the other window is read:
      // that item's rate comes from the other column alone, and it is listed with its row (fell90 / fell30). Never read as 0.
      var miss30 = it.salesIn.s30 && it.sold30 === null, miss90 = it.salesIn.s90 && it.sold90 === null;
      if (miss30 && !miss90 && it.salesIn.s90 && it.sold90 !== null && it.sold90 >= 0) { it.fell = { to: 's90', was: it.raw.sold30 !== undefined ? String(it.raw.sold30) : '' }; it.salesIn = { s30: false, s90: true }; }
      else if (miss90 && !miss30 && it.salesIn.s30 && it.sold30 !== null && it.sold30 >= 0) { it.fell = { to: 's30', was: it.raw.sold90 !== undefined ? String(it.raw.sold90) : '' }; it.salesIn = { s30: true, s90: false }; }
      if (it.salesIn.s30 && it.sold30 === null) why.push(it.raw.sold30 !== undefined ? 's30Text' : 's30Empty');
      if (it.salesIn.s90 && it.sold90 === null) why.push(it.raw.sold90 !== undefined ? 's90Text' : 's90Empty');
      if ((it.sold30 !== null && it.sold30 < 0) || (it.sold90 !== null && it.sold90 < 0)) why.push('salesNeg');
      else if (it.salesIn.s30 && it.salesIn.s90 && it.sold30 !== null && it.sold90 !== null && it.sold90 < it.sold30) why.push('salesOrder');
      it.unread = why.length ? why : null;
      if (it.cost !== null && it.cost <= 0) { it.costZero = true; it.cost = null; }
      if (it.price !== null && it.price <= 0) { it.priceZero = true; it.price = null; }
      if (it.unread) { it.status = 'unread'; it.stockCost = null; it.abc = null; it.orderQty = 0; it.orderCost = null; it.dead = false; it.clear = null; it.daily = null; it.cover = null; return it; }
      // lead time: the item's own, else the supplier's (remembered on this device), else the default
      if (it.lead === null || it.lead <= 0) { var sl = it.supplier && s.supLead[it.supplier]; it.leadAssumed = sl ? 'supplier' : 'default'; it.leadTyped = it.lead; it.lead = sl ? +sl : s.defaultLead; }
      // the read check needs only what was read, the stock value and the data problems: the plan's figures come after the yes
      if (light) { it.stockCost = it.cost !== null ? it.qty * it.cost : null; if (it.lastSale && daysBetween(dayOf(it.lastSale), today) < 0) it.future = true; return it; }
      it.salesKnown = !!(it.salesIn.s30 || it.salesIn.s90);
      var w30 = it.win.s30 || 30, w90 = it.win.s90 || 90;
      var d30 = it.salesIn.s30 ? it.sold30 / w30 : null, d90 = it.salesIn.s90 ? it.sold90 / w90 : null;
      it.daily = !it.salesKnown ? null : d30 !== null && d90 !== null ? 0.6 * d30 + 0.4 * d90 : (d30 !== null ? d30 : d90);
      it.trend = d30 !== null && d90 ? d30 / d90 : null;
      // days since the last sale (a date wins; without one, the sales columns give a lower bound)
      var ld = it.lastSale ? dayOf(it.lastSale) : null;
      it.daysSince = null; it.daysPlus = false;
      if (ld) { it.daysSince = daysBetween(ld, today); if (it.daysSince < 0) { it.future = true; it.daysSince = 0; } }
      else if (it.salesAge === 'months') { if (it.ageMin !== null) { it.daysSince = it.ageMin; it.daysPlus = true; } }
      else if (it.salesIn.s90 && it.sold90 === 0) { it.daysSince = w90 + 1; it.daysPlus = true; }
      else if (it.salesIn.s30 && it.sold30 === 0 && !it.salesIn.s90) { it.daysSince = w30 + 1; it.daysPlus = true; }
      else if (it.salesIn.s30 && it.sold30 === 0 && it.salesIn.s90 && it.sold90 > 0) { it.daysSince = w30 + 1; it.daysPlus = true; }
      // whether «dead or not» is known: the last sale lies between hi and lo days ago (a date gives both); open when the window
      // under the dead-stock age neither proves it dead nor proves a sale since
      var hi = null;
      if (ld) hi = it.daysSince;
      else if (it.salesAge === 'months') hi = it.ageMax;
      else if (it.salesIn.s30 && it.sold30 > 0) hi = w30 - 1; // a sale in the last 30 days: at most 29 days ago
      else if (it.salesIn.s90 && it.sold90 > 0) hi = w90 - 1;
      it.ageOpen = it.qty > 0 && !(it.daysSince !== null && it.daysSince >= s.deadDays) && !(hi !== null && hi < s.deadDays) && !(ld && it.daysSince !== null);
      // money (null when the cost or the price is missing)
      it.stockCost = it.cost !== null ? it.qty * it.cost : null; it.stockRetail = it.price !== null ? it.qty * it.price : null;
      it.unitMargin = it.cost !== null && it.price !== null ? it.price - it.cost : null; it.marginPct = it.unitMargin !== null ? it.unitMargin / it.price : null;
      var u90 = !it.salesKnown ? null : it.salesIn.s90 ? it.sold90 * 90 / w90 : it.sold30 * 90 / w30;
      it.units90 = u90; it.revenue90 = u90 !== null && it.price !== null ? u90 * it.price : null; it.profit90 = u90 !== null && it.unitMargin !== null ? u90 * it.unitMargin : null;
      it.gmroi = it.stockCost > 0 && it.profit90 !== null ? (it.profit90 * 365 / 90) / it.stockCost : null;
      // stock policy (only with sales read)
      it.dead = it.qty > 0 && it.daysSince !== null && it.daysSince >= s.deadDays;
      if (it.salesKnown) {
        it.cover = it.daily > 0 ? it.qty / it.daily : Infinity;
        it.safety = it.daily * s.safetyDays; it.rop = it.daily * it.lead + it.safety; it.target = it.daily * (it.lead + s.cycleDays + s.safetyDays);
        it.orderQty = it.daily > 0 && it.qty <= it.rop && !it.dead ? Math.max(1, Math.ceil(it.target - it.qty - 1e-9)) : 0;
        it.excessQty = !it.dead && it.daily > 0 ? Math.max(0, Math.floor(it.qty - it.daily * s.overDays)) : 0;
      } else { it.cover = null; it.rop = null; it.target = null; it.orderQty = 0; it.excessQty = 0; }
      it.orderCost = it.cost !== null ? it.orderQty * it.cost : null;
      it.excessCost = it.cost !== null ? it.excessQty * it.cost : null;
      if (it.dead) it.status = 'dead';
      else if (!it.salesKnown) it.status = 'unknown';
      else if (it.daily > 0 && it.qty <= 0) it.status = 'out';
      else if (it.daily > 0 && it.cover < it.lead) it.status = 'risk';
      else if (it.orderQty > 0) it.status = 'reorder';
      else if (it.excessQty > 0 && it.cover > s.overDays) it.status = 'slow';
      else if (it.daily === 0 && it.qty > 0) it.status = 'slow';
      else it.status = 'ok';
      // profit lost if it runs out before the next delivery arrives
      it.shortDays = it.status === 'out' ? it.lead : (it.status === 'risk' ? it.lead - it.cover : 0);
      it.lostProfit = it.unitMargin !== null ? Math.max(0, it.shortDays * it.daily * it.unitMargin) : 0;
      // what one week of delay adds to that: the empty days after a late order less the empty days that come even when it is ordered today
      it.lostNow = it.orderQty > 0 && it.unitMargin !== null ? Math.max(0, it.lead - it.cover) * it.daily * Math.max(0, it.unitMargin) : 0;
      it.lostWeek = it.orderQty > 0 && it.unitMargin !== null ? Math.max(0, it.lead + 7 - it.cover) * it.daily * Math.max(0, it.unitMargin) - it.lostNow : 0;
      // pricing problems (both the cost and the price read)
      it.belowCost = it.price !== null && it.cost !== null && it.price < it.cost;
      it.thin = !it.belowCost && it.marginPct !== null && it.marginPct < s.minMargin;
      // clearance offer for dead stock: deeper the longer it sleeps, never under a known cost. After 180 days a price under cost is
      // shown only as a second step, with what it loses (quality 2026-12-30)
      if (it.dead && it.price !== null) {
        var ds = it.daysSince, want = ds >= 180 ? 0.40 : ds >= 120 ? 0.30 : 0.20, np = shelfPrice(it.price * (1 - want)), full = np, two = null;
        if (it.belowCost) np = it.price;
        else if (it.cost !== null && np < it.cost) np = Math.min(it.price, Math.ceil(it.cost * 2 - 1e-9) / 2);
        if (ds >= 180 && it.cost !== null && !it.belowCost && full < it.cost) {
          var p2 = Math.max(full, Math.ceil(it.cost * 0.85 * 2 - 1e-9) / 2);
          if (p2 < it.cost && p2 < np * 0.95) two = { price: p2, unit: it.cost - p2, loss: (it.cost - p2) * it.qty, cashBack: p2 * it.qty };
        }
        if (!it.belowCost && np < it.price && 1 - np / it.price < 0.05) np = it.price; // a cut of a riyal or two sells nothing
        it.clear = { pct: 1 - np / it.price, price: np, cashBack: np * it.qty, tied: it.stockCost, underCost: it.belowCost, noRoom: !it.belowCost && np >= it.price, noCost: it.cost === null, two: two };
      } else it.clear = null;
      return it;
    });
    var read = items.filter(function (i) { return !i.unread; }), unread = items.filter(function (i) { return i.unread; });
    if (light) return lightResult(items, read, unread, s, today);

    // ABC by 90-day gross profit (items whose profit can be worked out)
    var ranked = read.filter(function (i) { return i.profit90 !== null && i.profit90 > 0; }).sort(function (a, b) { return b.profit90 - a.profit90 || a.row - b.row; });
    var totalProfit = ranked.reduce(function (a, i) { return a + i.profit90; }, 0), run = 0;
    read.forEach(function (i) { i.abc = i.profit90 === null ? null : 'C'; });
    ranked.forEach(function (i) { var before = run / (totalProfit || 1); run += i.profit90; i.abc = before < 0.8 ? 'A' : (before < 0.95 ? 'B' : 'C'); });
    var abc = ['A', 'B', 'C'].map(function (g) {
      var ii = read.filter(function (i) { return i.abc === g; });
      return { g: g, count: ii.length, profit: ii.reduce(function (a, i) { return a + Math.max(0, i.profit90 || 0); }, 0), stockCost: ii.reduce(function (a, i) { return a + (i.stockCost || 0); }, 0) };
    });

    // categories
    var cm = {};
    read.forEach(function (i) {
      var k = key(i.cat);
      if (!cm[k]) cm[k] = { key: k, label: i.cat, items: 0, stockCost: 0, stockRetail: 0, profit90: 0, revenue90: 0, deadCost: 0, open: 0 };
      var c = cm[k]; c.items++;
      if (i.stockCost === null || i.profit90 === null) c.open++;
      c.stockCost += i.stockCost || 0; c.stockRetail += i.stockRetail || 0; c.profit90 += i.profit90 || 0; c.revenue90 += i.revenue90 || 0; if (i.dead) c.deadCost += i.stockCost || 0;
    });
    // a category with an item whose cost or profit is unknown gets no GMROI (it would be worked out from part of it)
    var cats = Object.keys(cm).map(function (k) { var c = cm[k]; c.gmroi = c.stockCost > 0 && !c.open ? (c.profit90 * 365 / 90) / c.stockCost : null; c.margin = c.revenue90 > 0 && !c.open ? c.profit90 / c.revenue90 : null; return c; })
      .sort(function (a, b) { return (b.gmroi === null ? -1 : b.gmroi) - (a.gmroi === null ? -1 : a.gmroi) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0); });

    // this week's purchase list, most urgent first, funded within the budget
    var RANK = { out: 0, risk: 1, reorder: 2 }, AB = { A: 0, B: 1, C: 2 };
    var reorder = read.filter(function (i) { return i.orderQty > 0 && !i.dead; }).sort(function (a, b) {
      return (RANK[a.status] - RANK[b.status]) || ((AB[a.abc] === undefined ? 3 : AB[a.abc]) - (AB[b.abc] === undefined ? 3 : AB[b.abc])) || (a.cover - b.cover) || ((b.daily * (b.unitMargin || 0)) - (a.daily * (a.unitMargin || 0))) || (a.row - b.row);
    });
    var left = s.budget > 0 ? s.budget : Infinity;
    reorder.forEach(function (i) {
      if (i.cost === null) { i.fundQty = s.budget > 0 ? 0 : i.orderQty; i.fundCost = null; return; }
      if (left >= i.orderCost) { i.fundQty = i.orderQty; left -= i.orderCost; }
      else if (left >= i.cost) { i.fundQty = Math.floor(left / i.cost); left -= i.fundQty * i.cost; }
      else i.fundQty = 0;
      i.fundCost = i.fundQty * i.cost;
    });
    var dead = read.filter(function (i) { return i.dead; }).sort(function (a, b) { return (b.stockCost || 0) - (a.stockCost || 0) || a.row - b.row; });
    // a sleeping item is in the clearance list: raising its price there would contradict its markdown
    var pricing = read.filter(function (i) { return !i.dead && (i.belowCost || i.thin); }).sort(function (a, b) { return (a.belowCost === b.belowCost ? 0 : a.belowCost ? -1 : 1) || (a.marginPct - b.marginPct) || a.row - b.row; });
    pricing.forEach(function (i) { var m = Math.max(s.minMargin + 0.05, 0.15); i.fixPrice = Math.ceil(i.cost / (1 - m) * 2) / 2; i.fixGain = i.units90 !== null ? (i.fixPrice - i.price) * i.units90 : 0; });
    var over = read.filter(function (i) { return i.excessQty > 0; }).sort(function (a, b) { return (b.excessCost || 0) - (a.excessCost || 0) || a.row - b.row; });
    var excess = over.filter(function (i) { return i.excessCost !== null; }).sort(function (a, b) { return b.excessCost - a.excessCost || a.row - b.row; });

    var sum = function (arr, f) { return arr.reduce(function (a, i) { var v = f(i); return a + (v === null || v === undefined || !isFinite(v) ? 0 : v); }, 0); };
    var cnt = function (arr, f) { return arr.filter(f).length; };
    var totals = {
      count: read.length, unreadCount: unread.length, stockCost: sum(read, function (i) { return i.stockCost; }), stockRetail: sum(read, function (i) { return i.stockRetail; }),
      noCost: cnt(read, function (i) { return i.cost === null; }), noPrice: cnt(read, function (i) { return i.price === null; }),
      profit90: sum(read, function (i) { return i.profit90; }), revenue90: sum(read, function (i) { return i.revenue90; }),
      deadCost: sum(dead, function (i) { return i.stockCost; }), deadCount: dead.length,
      clearCash: sum(dead, function (i) { return i.clear ? i.clear.cashBack : 0; }),
      excessCost: sum(excess, function (i) { return i.excessCost; }),
      reorderCount: reorder.length, reorderCost: sum(reorder, function (i) { return i.orderCost; }), reorderNoCost: cnt(reorder, function (i) { return i.cost === null; }), fundedCost: sum(reorder, function (i) { return i.fundCost; }),
      riskCount: read.filter(function (i) { return i.status === 'risk' || i.status === 'out'; }).length,
      lostProfit: sum(read, function (i) { return i.lostProfit; }),
      belowCount: cnt(pricing, function (i) { return i.belowCost; }), thinCount: cnt(pricing, function (i) { return i.thin; }), fixGain: sum(pricing, function (i) { return Math.max(0, i.fixGain); }),
      lostWeek: sum(reorder, function (i) { return i.lostWeek; }), lostNow: sum(reorder, function (i) { return i.lostNow; }), lostOpen: cnt(reorder, function (i) { return i.unitMargin === null; })
    };
    totals.potential = totals.stockRetail - totals.stockCost;
    totals.slowCash = totals.deadCost + totals.excessCost;
    var whole = !totals.noCost && !totals.noPrice && read.every(function (i) { return i.salesKnown; });
    totals.gmroi = whole && totals.stockCost > 0 ? (totals.profit90 * 365 / 90) / totals.stockCost : null;
    totals.margin = whole && totals.revenue90 > 0 ? totals.profit90 / totals.revenue90 : null;
    var cogsDay = sum(read, function (i) { return i.units90 !== null && i.cost !== null ? i.units90 * i.cost : null; }) / 90;
    totals.turnDays = whole && cogsDay > 0 ? totals.stockCost / cogsDay : null;
    totals.byStatus = ['out', 'risk', 'reorder', 'ok', 'slow', 'dead', 'unknown'].map(function (st) { var ii = read.filter(function (i) { return i.status === st; }); return { status: st, count: ii.length, stockCost: sum(ii, function (i) { return i.stockCost; }) }; });

    // what every claim rests on (DK.allClear inputs are built from this)
    var cover = { unread: unread.length, noSales: cnt(read, function (i) { return !i.salesKnown; }), noAge: cnt(read, function (i) { return (!i.salesKnown && !i.lastSale) || i.ageOpen; }),
      noCost: totals.noCost, noPrice: totals.noPrice, rest: s.trialRest, empty: !items.length };

    // how fresh the file is: whole days with no sale at all between its newest sale and its date, and what the shop usually sells in them
    var newest = null; read.forEach(function (i) { if (i.lastSale && !i.future && (!newest || i.lastSale > newest)) newest = i.lastSale; });
    var fresh = null;
    if (newest) {
      var quiet = daysBetween(dayOf(newest), today) - 1, dayUnits = sum(read, function (i) { return i.daily; });
      fresh = { newest: String(newest).slice(0, 10), quiet: quiet, units: quiet > 0 ? dayUnits * quiet : 0 }; fresh.old = quiet >= 2 && fresh.units >= 5;
      // stocked items that used to sell and stopped: counted back from the file's newest sale, so an old file raises no false flag
      read.forEach(function (i) { if (i.dead || !(i.qty > 0) || !i.lastSale || i.future || !(i.daily > 0)) return; var q = daysBetween(dayOf(i.lastSale), dayOf(newest)); if (q >= 14 && q * i.daily >= 2 && !(i.sold30 > 0 && i.daysSince > i.win.s30)) { i.quietDays = daysBetween(dayOf(i.lastSale), today); i.quietUnits = i.quietDays * i.daily; } });
    }
    var toCount = read.filter(function (i) { return i.quietUnits > 0; }).sort(function (a, b) { return b.quietUnits * (b.price || 0) - a.quietUnits * (a.price || 0) || a.row - b.row; });
    // the whole shop against its own 90-day rate (only items with both windows read)
    var both = read.filter(function (i) { return i.salesIn.s30 && i.salesIn.s90; }), r30 = sum(both, function (i) { return i.sold30 / i.win.s30; }), r90 = sum(both, function (i) { return i.sold90 / i.win.s90; });
    totals.salesShift = r90 > 0 ? r30 / r90 - 1 : null;

    var P = problemsOf(items, read, unread, s);
    return { over: over, fresh: fresh, toCount: toCount, settings: s, asOf: iso(today), items: items, read: read, unread: unread, totals: totals, cats: cats, abc: abc, reorder: reorder, dead: dead, pricing: pricing, excess: excess, problems: P, cover: cover,
      branches: Array.from(new Set(items.map(function (i) { return i.branch; }).filter(Boolean))) };
  }

  function problemsOf(items, read, unread, s) {
    // data problems with the rows they are on (nothing is dropped without being listed)
    var P = [];
    function add(kind, arr, extra) { if (arr.length) P.push(Object.assign({ kind: kind, items: arr, rows: arr.map(function (i) { return i.row; }).filter(Boolean) }, extra || {})); }
    ['qtyText', 'qtyEmpty', 'qtyNeg', 's30Text', 's30Empty', 's90Text', 's90Empty', 'salesNeg', 'salesOrder'].forEach(function (w) { add(w, unread.filter(function (i) { return i.unread.indexOf(w) >= 0; })); });
    add('noCost', read.filter(function (i) { return i.cost === null; }));
    add('noPrice', read.filter(function (i) { return i.price === null; }));
    add('pctCell', items.filter(function (i) { return NUMF.some(function (f) { return i.raw[f] !== undefined && /[%٪]/.test(i.raw[f]); }); }));
    // a cost 20 times the price or more, both read: most often a cost in halalas read as riyals. A warning with the rows, never a silent fix
    add('cost100', read.filter(function (i) { return i.cost !== null && i.price !== null && i.cost > i.price * 20; }));
    add('future', read.filter(function (i) { return i.future; }));
    // a last sale older than a window that holds sales: the two can't both be right (the date is followed)
    add('saleClash', read.filter(function (i) { return i.lastSale && !i.future && i.salesAge === 'rolling' && ((i.salesIn.s30 && i.sold30 > 0 && i.daysSince > i.win.s30) || (i.salesIn.s90 && i.sold90 > 0 && i.daysSince > i.win.s90)); }));
    add('fell90', read.filter(function (i) { return i.fell && i.fell.to === 's90'; }));
    add('fell30', read.filter(function (i) { return i.fell && i.fell.to === 's30'; }));
    add('leadDefault', read.filter(function (i) { return i.leadAssumed === 'default'; }), { days: s.defaultLead });
    add('leadSupplier', read.filter(function (i) { return i.leadAssumed === 'supplier'; }));
    // the same code twice in one branch
    var byCode = {};
    items.forEach(function (i) { if (!i.sku) return; var k = (i.branch || '') + '\u0001' + i.sku; (byCode[k] = byCode[k] || []).push(i); });
    var dups = Object.keys(byCode).filter(function (k) { return byCode[k].length > 1; }).map(function (k) { return byCode[k]; });
    if (dups.length) P.push({ kind: 'dupCode', groups: dups.map(function (g) { return { code: g[0].sku, branch: g[0].branch, rows: g.map(function (i) { return i.row; }) }; }), items: [].concat.apply([], dups), rows: [].concat.apply([], dups.map(function (g) { return g.map(function (i) { return i.row; }); })) });
    // one code with different cost, price or name across branches
    var across = {};
    read.forEach(function (i) { if (!i.sku || !i.branch) return; (across[i.sku] = across[i.sku] || []).push(i); });
    var diff = Object.keys(across).filter(function (k) { var g = across[k]; if (new Set(g.map(function (i) { return i.branch; })).size < 2) return false; return new Set(g.map(function (i) { return i.cost; })).size > 1 || new Set(g.map(function (i) { return i.price; })).size > 1; });
    if (diff.length) P.push({ kind: 'branchDiff', groups: diff.map(function (k) { return { code: k, items: across[k] }; }), items: [].concat.apply([], diff.map(function (k) { return across[k]; })), rows: [] });
    return P;
  }
  /** What the read check needs before the plan: rows read, the stock value, every problem with its rows (the plan comes after the yes). */
  function lightResult(items, read, unread, s, today) {
    var R = { settings: s, asOf: iso(today), items: items, read: read, unread: unread, reorder: [], dead: [], pricing: [], excess: [], over: [], toCount: [], fresh: null, cats: [], abc: [], light: true,
      branches: Array.from(new Set(items.map(function (i) { return i.branch; }).filter(Boolean))) };
    var st = 0, nc = 0; read.forEach(function (i) { if (i.stockCost !== null) st += i.stockCost; else nc++; });
    R.totals = { count: read.length, unreadCount: unread.length, stockCost: st, noCost: nc };
    R.problems = problemsOf(items, read, unread, s);
    return R;
  }
  /* ---------- the DASHIO reading: plain sentences with the numbers ---------- */
  /* Arabic counted nouns: 1, 2, 3–10, 11+ take different forms. */
  function arN(n, f) { n = Math.round(n); return n === 1 ? f[0] : n === 2 ? f[1] : DK.fmt(n) + ' ' + (n >= 3 && n <= 10 ? f[2] : f[3]); }
  var AR = {
    itemsNom: ['صنف واحد', 'صنفان', 'أصناف', 'صنفاً'], itemsAcc: ['صنفاً واحداً', 'صنفين', 'أصناف', 'صنفاً'], itemsGen: ['صنف واحد', 'صنفين', 'أصناف', 'صنفاً'],
    daysAcc: ['يوماً واحداً', 'يومين', 'أيام', 'يوماً'], units: ['حبة واحدة', 'حبتين', 'حبات', 'حبة'],
    rows: ['صفاً واحداً', 'صفين', 'صفوف', 'صفاً'], notes: ['ملاحظة واحدة', 'ملاحظتان', 'ملاحظات', 'ملاحظة']
  };
  function enN(n, one, many) { n = Math.round(n); return DK.fmt(n) + ' ' + (n === 1 ? one : many); }
  function perMonth(i) { var m = i.daily * 30; if (m >= 10) return DK.fmt(Math.round(m)); m = Math.round(m * 10) / 10; return DK.fmt(m, Math.round(m) === m ? 0 : 1); }
  var TX = {
    ar: {
      empty: 'أضف أصنافك أو ارفع ملف الجرد لأقرأ مخزونك.',
      sum: function (t, s, dead, risk) {
        var a = 'مخزونك قيمته ' + money(t.stockCost, 'ar') + ' بالتكلفة' + (t.noCost ? ' (دون ' + arN(t.noCost, AR.itemsGen) + ' بلا تكلفة)' : '') + ' و' + money(t.stockRetail, 'ar') + ' بسعر البيع. ', miss = [];
        if (t.deadCount) a += 'منها ' + money(t.deadCost, 'ar') + ' (' + pct(t.deadCost / (t.stockCost || 1)) + ') نائمة في ' + arN(t.deadCount, AR.itemsGen) + ' ' + (t.deadCount === 1 ? 'لم يُبع' : 'لم تُبع') + ' منذ ' + int(s.deadDays) + ' يوماً أو أكثر. ';
        else if (dead.ok) a += dead.text + ' '; else miss = miss.concat(dead.missing);
        if (t.riskCount) a += arN(t.riskCount, AR.itemsNom) + ' ' + (t.riskCount === 1 ? 'سينفد قبل أن تصل طلبيته.' : t.riskCount === 2 ? 'سينفدان قبل أن تصل طلبيتهما.' : 'ستنفد قبل أن تصل طلبيتها.');
        else if (risk.ok) a += risk.text; else miss = miss.concat(risk.missing);
        if (miss.length) a += ' ' + TX.ar.notAll(miss.filter(function (m, k) { return miss.indexOf(m) === k; }));
        return a.trim();
      },
      sumDeadOk: function (inp, s) { return DK.allClear(inp, 'لا يوجد صنف راكد منذ ' + int(s.deadDays) + ' يوماً.'); },
      sumRiskOk: function (inp) { return DK.allClear(inp, 'لا يوجد صنف مهدد بالنفاد قبل وصول طلبيته.'); },
      notAll: function (list) { return 'لا أستطيع الحكم بعد: لم أقرأ ' + list.join('، ') + '.'; },
      noneRead: function (n) { return 'لم أستطع قراءة أي صنف: ' + arN(n, AR.rows) + ' فيها نص أو خانات فارغة أو قيم غير ممكنة. القائمة بأرقام الصفوف في «ما قرأته من ملفك».'; },
      inp: { unread: function (n) { return arN(n, AR.rows) + ' من ملفك فيها نص أو خانات فارغة أو قيم غير ممكنة'; }, sales: function (n) { return 'مبيعات ' + arN(n, AR.itemsGen); },
        age: function (n) { return 'تاريخ آخر بيع أو مبيعات ' + arN(n, AR.itemsGen); }, cost: function (n) { return 'تكلفة ' + arN(n, AR.itemsGen); }, price: function (n) { return 'سعر بيع ' + arN(n, AR.itemsGen); },
        rest: function (n) { return 'باقي الملف (' + arN(n, AR.itemsNom) + ' بعد حد التجربة)'; } },
      reT: function (n, c, open) { return 'اطلب هذا الأسبوع ' + arN(n, AR.itemsAcc) + ' بتكلفة ' + money(c, 'ar') + (open ? ' (دون الأصناف التي بلا تكلفة)' : ''); },
      reLine: function (i, L) { return bi(i.name, L) + ': ' + arN(i.orderQty, AR.units) + ' (' + (i.status === 'out' ? 'نفد من الرف' : 'المتوفر يكفي ' + coverTxt(i.cover, 'ar')) + '، والتوريد يحتاج ' + arN(i.lead, AR.daysAcc) + ')'; },
      reAct: function (x, t, s) {
        var a = x.week > 0 ? 'أرسل الطلبية اليوم: تأخيرها أسبوعاً يكلفك نحو ' + money(x.week, 'ar') + ' من الربح' + (x.open ? ' (دون الأصناف التي لا أعرف تكلفتها أو سعرها)' : '') + '.' : 'أرسل الطلبية خلال يومين لتبقى الكميات فوق مخزون الأمان.';
        if (x.shortN) a += ' ' + (x.shortN === 1 ? (x.n === 1 ? 'وسينقطع' : x.n === 2 ? 'وصنف منهما سينقطع' : 'وصنف منها سينقطع') : x.shortN === 2 ? (x.n === 2 ? 'وكلاهما سينقطع' : 'وصنفان منها سينقطعان') : arN(x.shortN, AR.itemsNom) + ' منها ستنقطع') + ' قبل الوصول حتى لو طلبت اليوم' + (x.now >= 10 ? '، ويضيع بذلك نحو ' + money(x.now, 'ar') + ' من الربح' : '') + '، ' + (x.shortN === 1 ? 'فاطلبه' : x.shortN === 2 ? 'فاطلبهما' : 'فاطلبها') + ' من أقرب مورد.';
        if (s.budget > 0 && t.fundedCost < t.reorderCost) a += ' ميزانيتك ' + money(s.budget, 'ar') + ' تغطي ' + money(t.fundedCost, 'ar') + ' من الطلبية كلها، ورتّبتها حسب الأولوية.';
        return a;
      },
      reOk: function (inp) { return DK.allClear(inp, 'لا يحتاج أي صنف إلى طلبية هذا الأسبوع'); },
      reOpen: 'الكمية المقترحة تُحسب من المبيعات والكمية المتوفرة لكل صنف، فلا أقول إن صنفاً لا يحتاج طلبية قبل أن أقرأهما. صحّح الصفوف المذكورة أو اربط عمود المبيعات.',
      reOkB: function (s) { return 'كل الأصناف التي تُباع فوق نقطة إعادة الطلب (مبيعات مدة التوريد + ' + arN(s.safetyDays, AR.daysAcc).replace('يوماً واحداً', 'يوم واحد') + ' أمان).'; },
      deadT: function (n, c) { return 'الراكد يحبس ' + money(c, 'ar') + ' في ' + arN(n, AR.itemsGen); },
      deadLine: function (i, L) { return bi(i.name, L) + ': ' + (i.daysPlus ? 'لا بيع منذ أكثر من ' + int(i.daysSince - 1) + ' يوماً' : 'لا بيع منذ ' + int(i.daysSince) + ' يوماً') + '، '; },
      clearTxt: function (c, i) {
        if (!c) return 'ولا سعر بيع له في الملف، فلا أقترح سعراً';
        var a = c.underCost ? 'وسعره ' + price(c.price, 'ar') + ' تحت تكلفته ' + price(i.cost, 'ar') + ' أصلاً: لا تخفّضه أكثر، بل اعرضه مع صنف رائج أو أعده إلى المورد'
          : c.noRoom ? 'وسعره ' + price(c.price, 'ar') + ' يكاد يساوي تكلفته، فلا مجال لتخفيضه دون خسارة'
          : 'خفّضه ' + pct(c.pct) + ' إلى ' + price(c.price, 'ar') + (c.noCost ? ' (تكلفته ليست في الملف، فتأكد أن هذا السعر فوقها)' : '');
        return a + (c.two ? '. إن لم يُبع بعد شهر: ' + price(c.two.price, 'ar') + ' تحت التكلفة، بخسارة ' + price(DK.r2(c.two.unit), 'ar') + ' في الحبة و' + money(c.two.loss, 'ar') + ' في الكمية كلها' : '');
      },
      note: { noPrice: 'لا سعر بيع له في الملف', under: 'سعره الآن تحت التكلفة: لا تخفّضه أكثر', noRoom: 'لا مجال للتخفيض دون خسارة', noCost: 'تكلفته ليست في الملف: تأكد أن السعر فوقها',
        two: function (t) { return 'إن لم يُبع بعد شهر: ' + price(t.price, 'ar') + ' بخسارة ' + money(t.loss, 'ar') + ' في الكمية كلها'; } },
      also: function (names, n) { return 'ومعها: ' + names + (n ? '، و' + arN(n, AR.itemsNom) + ' ' + (n === 1 ? 'آخر' : n === 2 ? 'آخران' : 'أخرى') + ' في القائمة' : '') + '.'; },
      shift: function (x) { return 'مبيعات المحل في آخر 30 يوماً أقل بـ' + pct(x) + ' من معدل آخر 90 يوماً، فلا تطلب أكثر من الكميات المقترحة.'; },
      oldT: function (d) { return 'ملفك قديم: لا بيع فيه في آخر ' + arN(d, AR.daysAcc); },
      oldB: function (a, b, n) { return 'آخر بيع في الملف يوم ' + a + '، وتاريخه ' + b + '. بمعدلك المعتاد تبيع في هذه المدة نحو ' + arN(n, AR.units) + ' لا يعرفها الملف، فالكميات على الرف قد تكون أقل مما كُتب.'; },
      oldA: 'صدّر ملفاً أحدث قبل أن ترسل الطلبية. إن كان المحل مغلقاً في هذه الأيام فالأرقام صحيحة.',
      cntT: function (n) { return 'عُدّ ' + arN(n, AR.itemsAcc) + ' على الرف: ' + (n === 1 ? 'كان يُباع ثم توقف' : n === 2 ? 'كانا يُباعان ثم توقفا' : 'كانت تُباع ثم توقفت'); },
      cntLine: function (i, L) { return bi(i.name, L) + ': الملف يقول إن عندك ' + int(i.qty) + '، وآخر بيع قبل ' + arN(i.quietDays, AR.daysAcc) + '، والمعتاد في هذه المدة نحو ' + arN(i.quietUnits, AR.units); },
      cntA: 'إن كان الرف فارغاً فصحّح الكمية في الجدول لتدخل الطلبية، وإن كان الصنف موجوداً فراجع مكانه وتاريخ صلاحيته.',
      deadAct: function (cash, re) { return (cash > 0 ? 'إن بيعت كلها بهذه الأسعار تسترد نحو ' + money(cash, 'ar') + ' نقداً' + (re > 0 ? (cash >= re ? '، وهذا يكفي لتمويل طلبية هذا الأسبوع كاملة.' : '، أي ' + pct(cash / re) + ' من طلبية هذا الأسبوع.') : '.') + ' ' : '') + 'راجع تاريخ الصلاحية أولاً، ثم ضعها عند الكاشير أو اعرضها مع الأصناف الأكثر بيعاً.'; },
      deadOk: function (inp, s) { return DK.allClear(inp, 'لا يوجد صنف راكد منذ ' + int(s.deadDays) + ' يوماً'); },
      deadOpen: 'الراكد يُعرف من تاريخ آخر بيع أو من المبيعات، وما لم أقرأه لم أحكم عليه.',
      deadOkB: 'كل صنف على الرف بِيع منه شيء خلال المدة. جرّب مدة أقصر لترى الأصناف التي بدأت تتباطأ.',
      catT: function (c, L) { return 'أعلى ربح لكل ريال في المخزون: قسم «' + bi(c.label, L) + '»'; },
      catB: function (best, worst, L) { return 'كل ريال في قسم «' + bi(best.label, L) + '» يدرّ ' + DK.fmt(best.gmroi, 1) + ' ريال ربحاً في السنة' + (worst && worst !== best ? (worst.gmroi < 0 ? '، بينما يخسر قسم «' : '، مقابل ' + DK.fmt(worst.gmroi, 1) + ' فقط في قسم «') + bi(worst.label, L) + '» (مخزونه ' + money(worst.stockCost, 'ar') + ')' : '') + '.'; },
      catA: function (best, worst, L, n) { return (worst && worst !== best ? (n ? 'اطلب من قسم «' + bi(worst.label, L) + '» ما في قائمة الطلب فقط' : 'لا تطلب المزيد لقسم «' + bi(worst.label, L) + '» حتى تنزل كمياته') + '، و' : '') + 'أبقِ الأصناف الرائجة في قسم «' + bi(best.label, L) + '» متوفرة دائماً.'; },
      prT: function (b, th) { var n = b + th; return 'سعر ' + arN(n, AR.itemsGen) + ' يحتاج تعديلاً' + (b ? (n === 1 ? ': يُباع بخسارة' : b === 1 ? '، أحدها يُباع بخسارة' : '، منها ' + int(b) + ' تُباع بخسارة') : ''); },
      prLine: function (i, L) { return bi(i.name, L) + ': تكلفته ' + price(i.cost, 'ar') + ' ويُباع بـ' + price(i.price, 'ar') + (i.belowCost ? ' (تخسر ' + price(Math.round((i.cost - i.price) * 100) / 100, 'ar') + ' في كل حبة)' : ' (هامش ' + pct(i.marginPct) + ' فقط)') + (i.orderQty > 0 ? '، وهو في قائمة الطلب: عدّل سعره قبل أن تعيد طلبه' : ''); },
      prAct: function (i, g, L) { return 'ارفع سعر ' + bi(i.name, L) + ' إلى ' + price(i.fixPrice, 'ar') + (g > 0 ? '؛ بنفس المبيعات تكسب ' + money(g, 'ar') + ' إضافية كل 3 شهور' : '') + '، أو فاوض المورد على التكلفة.'; },
      abcT: function (n, tot, sh) { return arN(n, AR.itemsNom) + ' من أصل ' + int(tot) + ' ' + (n === 1 ? 'يصنع ' : n === 2 ? 'يصنعان ' : 'تصنع ') + pct(sh) + ' من ربحك'; },
      abcB: function (names, low) { return 'أهمها: ' + names + '.' + (low ? ' ' + (low === 1 ? 'واحد منها' : int(low) + ' منها') + ' تحت نقطة إعادة الطلب الآن.' : ''); },
      abcA: 'هذه أصناف الفئة A: أعطها أفضل مكان على الرف، وراجع كمياتها كل أسبوع، ولا تتركها تنفد.',
      exT: function (c, open) { return 'كميات تزيد عن حاجة 3 شهور تحبس ' + money(c, 'ar') + (open ? ' (دون الأصناف التي بلا تكلفة)' : ''); },
      exLine: function (i, L) { return bi(i.name, L) + ': عندك ' + int(i.qty) + ' وتبيع نحو ' + perMonth(i) + ' في الشهر، فالزائد ' + int(i.excessQty) + (i.excessCost === null ? '' : ' بـ' + money(i.excessCost, 'ar')); },
      exA: 'لا تُعِد طلبها حتى تنزل كمياتها، واسأل المورد عن إرجاع الفائض أو استبداله.',
      upT: function (i, L) { return 'الطلب على ' + bi(i.name, L) + ' يرتفع'; },
      upB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'بعت ' + arN(i.sold30, AR.units) + ' في آخر ' + arN(i.win.s30, AR.daysAcc) + '، أي ' + pct(i.trend - 1) + ' فوق معدلك اليومي في آخر ' + arN(i.win.s90, AR.daysAcc) + '.'; return 'بعت ' + arN(i.sold30, AR.units) + ' في آخر 30 يوماً، أي ' + pct(i.trend - 1) + ' فوق متوسطك الشهري في آخر 3 شهور.'; },
      upIn: function (i) { return 'الكمية المقترحة في قائمة الطلب (' + int(i.orderQty) + ') تحسب هذا الارتفاع، فلا تزد عليها.'; },
      upOut: function (i) { return 'المتوفر يكفي ' + coverTxt(i.cover, 'ar') + '، فلا تطلبه الآن. اطلبه عندما تنزل كميته إلى ' + int(Math.ceil(i.rop)) + '.'; },
      downT: function (i, L) { return 'مبيعات ' + bi(i.name, L) + ' تتراجع'; },
      downB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'بعت ' + arN(i.sold30, AR.units) + ' فقط في آخر ' + arN(i.win.s30, AR.daysAcc) + '، من أصل ' + int(i.sold90) + ' خلال آخر ' + arN(i.win.s90, AR.daysAcc) + '.'; return 'بعت ' + arN(i.sold30, AR.units) + ' فقط في آخر 30 يوماً، من أصل ' + int(i.sold90) + ' خلال 3 شهور.'; },
      downIn: function (i) { return 'الكمية المقترحة في قائمة الطلب (' + int(i.orderQty) + ') تحسب هذا التراجع، فلا تزد عليها.'; },
      dataT: 'ملاحظات على بياناتك',
      data: function (R, L) { var ls = problemLines(R, null, 'ar'); return ls.slice(0, 3).map(function (x) { return x.text; }).join('؛ ') + (ls.length > 3 ? '؛ و' + arN(ls.length - 3, AR.notes) + ' ' + (ls.length - 3 === 1 ? 'أخرى' : 'أخرى') : '') + '. القائمة كاملة بأرقام الصفوف في «ما قرأته من ملفك».'; },
      dataA: 'صحّح هذه الخانات في الجدول لتصبح التوصيات أدق.'
    },
    en: {
      empty: 'Add your items or upload your stock file and I will read your stock.',
      sum: function (t, s, dead, risk) {
        var a = 'Your stock is worth ' + money(t.stockCost, 'en') + ' at cost' + (t.noCost ? ' (not counting ' + enN(t.noCost, 'item', 'items') + ' with no cost)' : '') + ' and ' + money(t.stockRetail, 'en') + ' at selling price. ', miss = [];
        if (t.deadCount) a += money(t.deadCost, 'en') + ' of it (' + pct(t.deadCost / (t.stockCost || 1)) + ') is asleep in ' + enN(t.deadCount, 'item', 'items') + ' with no sale in ' + int(s.deadDays) + ' days or more. ';
        else if (dead.ok) a += dead.text + ' '; else miss = miss.concat(dead.missing);
        if (t.riskCount) a += enN(t.riskCount, 'item', 'items') + ' will run out before the next delivery can arrive.';
        else if (risk.ok) a += risk.text; else miss = miss.concat(risk.missing);
        if (miss.length) a += ' ' + TX.en.notAll(miss.filter(function (m, k) { return miss.indexOf(m) === k; }));
        return a.trim();
      },
      sumDeadOk: function (inp, s) { return DK.allClear(inp, 'No item has gone ' + int(s.deadDays) + ' days without a sale.'); },
      sumRiskOk: function (inp) { return DK.allClear(inp, 'No item is set to run out before its delivery arrives.'); },
      notAll: function (list) { return 'I can’t say yet: I couldn’t read ' + list.join(', ') + '.'; },
      noneRead: function (n) { return 'I couldn’t read any item: ' + enN(n, 'row has', 'rows have') + ' text, empty cells or impossible values. The list with row numbers is under “What I read from your file”.'; },
      inp: { unread: function (n) { return enN(n, 'row', 'rows') + ' of your file with text, empty cells or impossible values'; }, sales: function (n) { return 'the sales of ' + enN(n, 'item', 'items'); },
        age: function (n) { return 'the last sale date or sales of ' + enN(n, 'item', 'items'); }, cost: function (n) { return 'the cost of ' + enN(n, 'item', 'items'); }, price: function (n) { return 'the selling price of ' + enN(n, 'item', 'items'); },
        rest: function (n) { return 'the rest of the file (' + enN(n, 'item', 'items') + ' past the trial limit)'; } },
      reT: function (n, c, open) { return 'Order ' + enN(n, 'item', 'items') + ' this week for ' + money(c, 'en') + (open ? ' (not counting items with no cost)' : ''); },
      reLine: function (i, L) { return bi(i.name, L) + ': ' + enN(i.orderQty, 'unit', 'units') + ' (' + (i.status === 'out' ? 'already out' : 'stock lasts ' + coverTxt(i.cover, 'en')) + ', delivery takes ' + enN(i.lead, 'day', 'days') + ')'; },
      reAct: function (x, t, s) {
        var a = x.week > 0 ? 'Send the order today: a week\'s delay costs you about ' + money(x.week, 'en') + ' in profit' + (x.open ? ' (not counting items whose cost or price I don’t know)' : '') + '.' : 'Place the order within two days to stay above safety stock.';
        if (x.shortN) a += ' ' + (x.n === 1 ? 'It' : enN(x.shortN, 'item', 'items')) + ' will run out before delivery even if you order today' + (x.now >= 10 ? ', which loses about ' + money(x.now, 'en') + ' in profit' : '') + ', so use your nearest supplier.';
        if (s.budget > 0 && t.fundedCost < t.reorderCost) a += ' Your budget of ' + money(s.budget, 'en') + ' covers ' + money(t.fundedCost, 'en') + ' of the full order, ranked by priority.';
        return a;
      },
      reOk: function (inp) { return DK.allClear(inp, 'Nothing needs ordering this week'); },
      reOpen: 'Order quantities come from each item’s sales and stock on hand, so I won’t say an item needs no order before I have read both. Fix the rows listed or map the sales column.',
      reOkB: function (s) { return 'Every item that sells is above its reorder point (sales during the lead time + ' + enN(s.safetyDays, 'safety day', 'safety days') + ').'; },
      deadT: function (n, c) { return 'Dead stock holds ' + money(c, 'en') + ' in ' + enN(n, 'item', 'items'); },
      deadLine: function (i, L) { return bi(i.name, L) + ': ' + (i.daysPlus ? 'no sale in over ' + int(i.daysSince - 1) + ' days' : 'no sale in ' + int(i.daysSince) + ' days') + ', '; },
      clearTxt: function (c, i) {
        if (!c) return 'and the file has no selling price for it, so I suggest none';
        var a = c.underCost ? 'and its price of ' + price(c.price, 'en') + ' is already under its cost of ' + price(i.cost, 'en') + ': don’t cut it further, bundle it with a best seller or return it to the supplier'
          : c.noRoom ? 'and its price of ' + price(c.price, 'en') + ' is almost its cost, so there is no room to cut without a loss'
          : 'cut ' + pct(c.pct) + ' to ' + price(c.price, 'en') + (c.noCost ? ' (its cost isn’t in the file, so check this price is above it)' : '');
        return a + (c.two ? '. If it hasn’t sold after a month: ' + price(c.two.price, 'en') + ', under cost, losing ' + price(DK.r2(c.two.unit), 'en') + ' a unit and ' + money(c.two.loss, 'en') + ' on all of it' : '');
      },
      note: { noPrice: 'No selling price in the file', under: 'Its price is already under cost: don’t cut it further', noRoom: 'No room to cut without a loss', noCost: 'Its cost isn’t in the file: check the price is above it',
        two: function (t) { return 'If unsold after a month: ' + price(t.price, 'en') + ', losing ' + money(t.loss, 'en') + ' on all of it'; } },
      also: function (names, n) { return 'Also: ' + names + (n ? ', and ' + enN(n, 'more item', 'more items') + ' in the list' : '') + '.'; },
      shift: function (x) { return 'The shop’s sales over the last 30 days are ' + pct(x) + ' below its 90-day rate, so don’t order more than the suggested quantities.'; },
      oldT: function (d) { return 'Your file is old: no sale in its last ' + enN(d, 'day', 'days'); },
      oldB: function (a, b, n) { return 'The newest sale in the file is ' + a + ' and the file is dated ' + b + '. At your usual rate you sell about ' + enN(n, 'unit', 'units') + ' in that time that the file doesn’t show, so the shelves may hold less than it says.'; },
      oldA: 'Export a newer file before you send the order. If the shop was closed on those days, the figures are right.',
      cntT: function (n) { return 'Count ' + enN(n, 'item', 'items') + ' on the shelf: ' + (n === 1 ? 'it was' : 'they were') + ' selling, then stopped'; },
      cntLine: function (i, L) { return bi(i.name, L) + ': the file says ' + int(i.qty) + ' on hand, the last sale was ' + enN(i.quietDays, 'day', 'days') + ' ago, and about ' + enN(i.quietUnits, 'unit', 'units') + ' usually sell in that time'; },
      cntA: 'If the shelf is empty, correct the quantity in the table so it joins the order. If the item is there, check where it sits and its expiry date.',
      deadAct: function (cash, re) { return (cash > 0 ? 'If all of it sells at these prices you get back about ' + money(cash, 'en') + ' in cash' + (re > 0 ? (cash >= re ? ', enough to pay for this week\'s whole order.' : ', ' + pct(cash / re) + ' of this week\'s order.') : '.') + ' ' : '') + 'Check expiry dates first, then put them by the till or bundle them with your best sellers.'; },
      deadOk: function (inp, s) { return DK.allClear(inp, 'No item has gone ' + int(s.deadDays) + ' days unsold'); },
      deadOpen: 'Dead stock is found from the last sale date or the sales; what I could not read, I have not judged.',
      deadOkB: 'Everything on the shelf sold at least once in that time. Try a shorter window to spot items that are slowing down.',
      catT: function (c, L) { return 'Most profit per riyal of stock: ' + bi(c.label, L); },
      catB: function (best, worst, L) { return 'Each riyal you keep in ' + bi(best.label, L) + ' earns ' + DK.fmt(best.gmroi, 1) + ' riyals of profit a year' + (worst && worst !== best ? (worst.gmroi < 0 ? ', while ' + bi(worst.label, L) + ' loses money (' : ', against only ' + DK.fmt(worst.gmroi, 1) + ' in ' + bi(worst.label, L) + ' (') + money(worst.stockCost, 'en') + ' on the shelf)' : '') + '.'; },
      catA: function (best, worst, L, n) { return worst && worst !== best ? (n ? 'From ' + bi(worst.label, L) + ', order only what is in the order list' : 'Order nothing more for ' + bi(worst.label, L) + ' until its stock comes down') + ', and always keep the best sellers of ' + bi(best.label, L) + ' in stock.' : 'Always keep the best sellers of ' + bi(best.label, L) + ' in stock.'; },
      prT: function (b, th) { var n = b + th; return enN(n, 'price needs', 'prices need') + ' fixing' + (b ? (n === 1 ? ': it sells at a loss' : ', ' + DK.fmt(b) + ' selling at a loss') : ''); },
      prLine: function (i, L) { return bi(i.name, L) + ': costs ' + price(i.cost, 'en') + ', sells at ' + price(i.price, 'en') + (i.belowCost ? ' (you lose ' + price(Math.round((i.cost - i.price) * 100) / 100, 'en') + ' a unit)' : ' (only ' + pct(i.marginPct) + ' margin)') + (i.orderQty > 0 ? '; it is in the order list, so fix its price before you reorder it' : ''); },
      prAct: function (i, g, L) { return 'Raise ' + bi(i.name, L) + ' to ' + price(i.fixPrice, 'en') + (g > 0 ? '; at the same volume that adds ' + money(g, 'en') + ' every 3 months' : '') + ', or renegotiate the cost with the supplier.'; },
      abcT: function (n, tot, sh) { return DK.fmt(n) + ' of your ' + DK.fmt(tot) + ' items make ' + pct(sh) + ' of your profit'; },
      abcB: function (names, low) { return 'The biggest: ' + names + '.' + (low ? ' ' + DK.fmt(low) + ' of them ' + (low === 1 ? 'is' : 'are') + ' below the reorder point right now.' : ''); },
      abcA: 'These are your A items: give them the best shelf space, check them every week and never let them run out.',
      exT: function (c, open) { return 'Stock beyond 3 months of sales holds ' + money(c, 'en') + (open ? ' (not counting items with no cost)' : ''); },
      exLine: function (i, L) { return bi(i.name, L) + ': ' + int(i.qty) + ' on hand, selling about ' + perMonth(i) + ' a month, so ' + int(i.excessQty) + ' too many' + (i.excessCost === null ? '' : ' (' + money(i.excessCost, 'en') + ')'); },
      exA: 'Skip these in the next orders until they come down, and ask the supplier about returns or swaps.',
      upT: function (i, L) { return 'Demand for ' + bi(i.name, L) + ' is rising'; },
      upB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'You sold ' + enN(i.sold30, 'unit', 'units') + ' in the last ' + enN(i.win.s30, 'day', 'days') + ', ' + pct(i.trend - 1) + ' above your daily rate over the last ' + enN(i.win.s90, 'day', 'days') + '.'; return 'You sold ' + enN(i.sold30, 'unit', 'units') + ' in the last 30 days, ' + pct(i.trend - 1) + ' above your monthly average for the last 3 months.'; },
      upIn: function (i) { return 'The suggested quantity in the order list (' + int(i.orderQty) + ') already counts this rise, so don’t add to it.'; },
      upOut: function (i) { return 'Stock lasts ' + coverTxt(i.cover, 'en') + ', so don’t order it now. Order it when the quantity comes down to ' + int(Math.ceil(i.rop)) + '.'; },
      downT: function (i, L) { return 'Sales of ' + bi(i.name, L) + ' are slipping'; },
      downB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'Only ' + enN(i.sold30, 'unit', 'units') + ' sold in the last ' + enN(i.win.s30, 'day', 'days') + ', out of ' + int(i.sold90) + ' over the last ' + enN(i.win.s90, 'day', 'days') + '.'; return 'Only ' + enN(i.sold30, 'unit', 'units') + ' sold in the last 30 days, out of ' + int(i.sold90) + ' over 3 months.'; },
      downIn: function (i) { return 'The suggested quantity in the order list (' + int(i.orderQty) + ') already counts this drop, so don’t add to it.'; },
      dataT: 'Notes on your data',
      data: function (R, L) { var ls = problemLines(R, null, 'en'); return ls.slice(0, 3).map(function (x) { return x.text; }).join('; ') + (ls.length > 3 ? '; and ' + enN(ls.length - 3, 'more note', 'more notes') : '') + '. The full list with row numbers is under “What I read from your file”.'; },
      dataA: 'Fix these cells in the table to sharpen the advice.'
    },
    ur: {
      empty: 'اپنے آئٹمز شامل کریں یا اسٹاک کی فائل اپ لوڈ کریں، تاکہ آپ کے اسٹاک کا تجزیہ ہو سکے۔',
      sum: function (t, s, dead, risk) {
        var a = 'آپ کے اسٹاک کی مالیت لاگت پر ' + money(t.stockCost, 'ur') + (t.noCost ? ' (لاگت کے بغیر ' + urN(t.noCost) + ' شامل نہیں)' : '') + ' اور قیمتِ فروخت پر ' + money(t.stockRetail, 'ur') + ' ہے۔ ', miss = [];
        if (t.deadCount) a += 'اس میں سے ' + money(t.deadCost, 'ur') + ' (' + upct(t.deadCost / (t.stockCost || 1)) + ') ایسے ' + urN(t.deadCount) + ' میں پھنسے ہیں جو ' + int(s.deadDays) + ' دن یا اس سے زیادہ عرصے سے ' + (t.deadCount === 1 ? 'نہیں بکا۔ ' : 'نہیں بکے۔ ');
        else if (dead.ok) a += dead.text + ' '; else miss = miss.concat(dead.missing);
        if (t.riskCount) a += urN(t.riskCount) + (t.riskCount === 1 ? ' اگلی ڈیلیوری پہنچنے سے پہلے ختم ہو جائے گا۔' : ' اگلی ڈیلیوری پہنچنے سے پہلے ختم ہو جائیں گے۔');
        else if (risk.ok) a += risk.text; else miss = miss.concat(risk.missing);
        if (miss.length) a += ' ' + TX.ur.notAll(miss.filter(function (m, k) { return miss.indexOf(m) === k; }));
        return a.trim();
      },
      sumDeadOk: function (inp, s) { return DK.allClear(inp, 'کوئی آئٹم ' + int(s.deadDays) + ' دن سے بغیر بکے نہیں پڑا۔'); },
      sumRiskOk: function (inp) { return DK.allClear(inp, 'کوئی آئٹم اپنی ڈیلیوری پہنچنے سے پہلے ختم نہیں ہو گا۔'); },
      notAll: function (list) { return 'ابھی فیصلہ نہیں کیا جا سکتا: ' + list.join('، ') + ' نہیں پڑھے جا سکے۔'; },
      noneRead: function (n) { return 'کوئی آئٹم نہیں پڑھا جا سکا: ' + urR(n) + ' میں متن، خالی خانے یا ناممکن قدریں ہیں۔ قطار نمبروں کے ساتھ فہرست «آپ کی فائل سے کیا پڑھا گیا» میں ہے۔'; },
      inp: { unread: function (n) { return 'آپ کی فائل کی ' + urR(n) + ' جن میں متن، خالی خانے یا ناممکن قدریں ہیں'; }, sales: function (n) { return urN(n) + ' کی فروخت'; },
        age: function (n) { return urN(n) + ' کی آخری فروخت کی تاریخ یا فروخت'; }, cost: function (n) { return urN(n) + ' کی لاگت'; }, price: function (n) { return urN(n) + ' کی قیمتِ فروخت'; },
        rest: function (n) { return 'فائل کا باقی حصہ (ٹرائل کی حد کے بعد ' + urN(n) + ')'; } },
      reT: function (n, c, open) { return 'اس ہفتے ' + urN(n) + ' منگوائیں، لاگت ' + money(c, 'ur') + (open ? ' (لاگت کے بغیر آئٹمز شامل نہیں)' : ''); },
      reLine: function (i, L) { return bi(i.name, L) + ': ' + urU(i.orderQty) + ' (' + (i.status === 'out' ? 'شیلف سے ختم ہو چکا' : 'موجودہ اسٹاک ' + coverTxt(i.cover, 'ur') + ' چلے گا') + '، ڈیلیوری میں ' + urD(i.lead) + ' لگتے ہیں)'; },
      reAct: function (x, t, s) {
        var a = x.week > 0 ? 'آرڈر آج ہی بھیجیں: ایک ہفتے کی دیر سے تقریباً ' + money(x.week, 'ur') + ' منافع کا نقصان ہو گا' + (x.open ? ' (وہ آئٹمز شامل نہیں جن کی لاگت یا قیمت معلوم نہیں)' : '') + '۔' : 'سیفٹی اسٹاک سے اوپر رہنے کے لیے دو دن کے اندر آرڈر دے دیں۔';
        if (x.shortN) a += ' ' + urN(x.shortN) + (x.shortN === 1 ? ' آج آرڈر دینے پر بھی ڈیلیوری سے پہلے ختم ہو جائے گا' : ' آج آرڈر دینے پر بھی ڈیلیوری سے پہلے ختم ہو جائیں گے') + (x.now >= 10 ? '، جس سے تقریباً ' + money(x.now, 'ur') + ' منافع جائے گا' : '') + '، اس لیے قریب ترین سپلائر سے منگوائیں۔';
        if (s.budget > 0 && t.fundedCost < t.reorderCost) a += ' آپ کا بجٹ ' + money(s.budget, 'ur') + ' پورے آرڈر میں سے ' + money(t.fundedCost, 'ur') + ' پورا کرتا ہے، اور آرڈر ترجیح کے حساب سے ترتیب دیا گیا ہے۔';
        return a;
      },
      reOk: function (inp) { return DK.allClear(inp, 'اس ہفتے کسی آئٹم کا آرڈر دینے کی ضرورت نہیں'); },
      reOpen: 'منگوانے کی مقدار ہر آئٹم کی فروخت اور موجودہ اسٹاک سے نکلتی ہے، اس لیے دونوں پڑھے بغیر یہ نہیں کہا جا سکتا کہ کسی آئٹم کا آرڈر نہیں چاہیے۔ بتائی گئی قطاریں درست کریں یا فروخت کا کالم جوڑیں۔',
      reOkB: function (s) { return 'بکنے والا ہر آئٹم اپنے ری آرڈر پوائنٹ سے اوپر ہے (ڈیلیوری کی مدت کی فروخت + ' + urD(s.safetyDays) + ' کا سیفٹی اسٹاک)۔'; },
      deadT: function (n, c) { return urN(n) + ' کے بے حرکت اسٹاک میں ' + money(c, 'ur') + ' پھنسے ہیں'; },
      deadLine: function (i, L) { return bi(i.name, L) + ': ' + (i.daysPlus ? int(i.daysSince - 1) + ' دن سے زیادہ عرصے سے کوئی فروخت نہیں' : int(i.daysSince) + ' دن سے کوئی فروخت نہیں') + '، '; },
      clearTxt: function (c, i) {
        if (!c) return 'اور فائل میں اس کی قیمتِ فروخت نہیں، اس لیے کوئی قیمت تجویز نہیں کی گئی';
        var a = c.underCost ? 'اور اس کی قیمت ' + price(c.price, 'ur') + ' پہلے ہی لاگت ' + price(i.cost, 'ur') + ' سے کم ہے: مزید رعایت نہ دیں، اسے زیادہ بکنے والے آئٹم کے ساتھ دیں یا سپلائر کو واپس کریں'
          : c.noRoom ? 'اور اس کی قیمت ' + price(c.price, 'ur') + ' تقریباً لاگت کے برابر ہے، اس لیے نقصان کے بغیر رعایت کی گنجائش نہیں'
          : upct(c.pct) + ' کم کر کے ' + price(c.price, 'ur') + ' پر لائیں' + (c.noCost ? ' (اس کی لاگت فائل میں نہیں، دیکھ لیں کہ یہ قیمت لاگت سے اوپر ہو)' : '');
        return a + (c.two ? '۔ اگر ایک مہینے میں نہ بکے: ' + price(c.two.price, 'ur') + '، جو لاگت سے کم ہے، ہر پیس پر ' + price(DK.r2(c.two.unit), 'ur') + ' اور پوری مقدار پر ' + money(c.two.loss, 'ur') + ' کا نقصان' : '');
      },
      note: { noPrice: 'فائل میں قیمتِ فروخت نہیں', under: 'قیمت پہلے ہی لاگت سے کم ہے: مزید رعایت نہ دیں', noRoom: 'نقصان کے بغیر رعایت کی گنجائش نہیں', noCost: 'لاگت فائل میں نہیں: دیکھ لیں کہ قیمت اس سے اوپر ہو',
        two: function (t) { return 'ایک مہینے میں نہ بکے تو ' + price(t.price, 'ur') + '، پوری مقدار پر ' + money(t.loss, 'ur') + ' کا نقصان'; } },
      also: function (names, n) { return 'ان کے ساتھ: ' + names + (n ? '، اور ' + urN(n) + ' مزید فہرست میں' : '') + '۔'; },
      shift: function (x) { return 'پچھلے 30 دنوں میں دکان کی فروخت 90 دن کی اوسط سے ' + upct(x) + ' کم ہے، اس لیے تجویز کردہ مقدار سے زیادہ نہ منگوائیں۔'; },
      oldT: function (d) { return 'آپ کی فائل پرانی ہے: اس کے آخری ' + urD(d) + ' میں کوئی فروخت نہیں'; },
      oldB: function (a, b, n) { return 'فائل میں آخری فروخت ' + a + ' کی ہے اور فائل کی تاریخ ' + b + ' ہے۔ آپ کی عام رفتار سے اس مدت میں تقریباً ' + urU(n) + ' بکتے ہیں جو فائل میں نہیں، اس لیے شیلف پر مقدار لکھی ہوئی سے کم ہو سکتی ہے۔'; },
      oldA: 'آرڈر بھیجنے سے پہلے نئی فائل نکالیں۔ اگر ان دنوں دکان بند تھی تو نمبر درست ہیں۔',
      cntT: function (n) { return 'شیلف پر ' + urN(n) + ' گنیں: ' + (n === 1 ? 'پہلے بک رہا تھا، پھر رک گیا' : 'پہلے بک رہے تھے، پھر رک گئے'); },
      cntLine: function (i, L) { return bi(i.name, L) + ': فائل کے مطابق ' + int(i.qty) + ' موجود، آخری فروخت ' + urD(i.quietDays) + ' پہلے، جبکہ اس مدت میں عموماً تقریباً ' + urU(i.quietUnits) + ' بکتے ہیں'; },
      cntA: 'اگر شیلف خالی ہے تو جدول میں مقدار درست کریں تاکہ یہ آرڈر میں آ جائے۔ اگر آئٹم موجود ہے تو اس کی جگہ اور میعاد کی تاریخ دیکھیں۔',
      deadAct: function (cash, re) { return (cash > 0 ? 'اگر سب ان قیمتوں پر بک جائیں تو تقریباً ' + money(cash, 'ur') + ' نقد واپس آئیں گے' + (re > 0 ? (cash >= re ? '، جو اس ہفتے کے پورے آرڈر کے لیے کافی ہے۔' : '، یعنی اس ہفتے کے آرڈر کا ' + upct(cash / re) + '۔') : '۔') + ' ' : '') + 'پہلے میعاد کی تاریخ دیکھیں، پھر انہیں کاؤنٹر کے پاس رکھیں یا سب سے زیادہ بکنے والے آئٹمز کے ساتھ آفر میں دیں۔'; },
      deadOk: function (inp, s) { return DK.allClear(inp, 'کوئی آئٹم ' + int(s.deadDays) + ' دن سے بغیر بکے نہیں پڑا'); },
      deadOpen: 'بے حرکت اسٹاک آخری فروخت کی تاریخ یا فروخت سے پہچانا جاتا ہے؛ جو نہیں پڑھا گیا اس پر فیصلہ نہیں کیا گیا۔',
      deadOkB: 'شیلف پر موجود ہر آئٹم اس مدت میں کم از کم ایک بار بکا ہے۔ جو آئٹمز سست ہونے لگے ہیں انہیں دیکھنے کے لیے کم مدت منتخب کریں۔',
      catT: function (c, L) { return 'اسٹاک کے ہر ریال پر سب سے زیادہ منافع: ' + bi(c.label, L); },
      catB: function (best, worst, L) { return bi(best.label, L) + ' میں لگا ہر ریال سال میں ' + DK.fmt(best.gmroi, 1) + ' ریال منافع دیتا ہے' + (worst && worst !== best ? '، جبکہ ' + bi(worst.label, L) + (worst.gmroi < 0 ? ' نقصان میں ہے (شیلف پر ' : ' میں صرف ' + DK.fmt(worst.gmroi, 1) + ' (شیلف پر ') + money(worst.stockCost, 'ur') + ' کا مال)' : '') + '۔'; },
      catA: function (best, worst, L, n) { return (worst && worst !== best ? bi(worst.label, L) + (n ? ' میں سے صرف وہی منگوائیں جو آرڈر کی فہرست میں ہے' : ' کے لیے مزید نہ منگوائیں جب تک اس کا اسٹاک کم نہ ہو') + '، اور ' : '') + bi(best.label, L) + ' کے زیادہ بکنے والے آئٹمز ہمیشہ موجود رکھیں۔'; },
      prT: function (b, th) { var n = b + th; return urN(n) + ' کی قیمت درست کرنے کی ضرورت ہے' + (b ? (n === 1 ? ': یہ نقصان پر بک رہا ہے' : '، جن میں سے ' + DK.fmt(b) + (b === 1 ? ' نقصان پر بک رہا ہے' : ' نقصان پر بک رہے ہیں')) : ''); },
      prLine: function (i, L) { return bi(i.name, L) + ': لاگت ' + price(i.cost, 'ur') + '، فروخت ' + price(i.price, 'ur') + (i.belowCost ? ' (ہر پیس پر ' + price(Math.round((i.cost - i.price) * 100) / 100, 'ur') + ' کا نقصان)' : ' (صرف ' + upct(i.marginPct) + ' مارجن)') + (i.orderQty > 0 ? '، یہ آرڈر کی فہرست میں ہے: دوبارہ منگوانے سے پہلے قیمت درست کریں' : ''); },
      prAct: function (i, g, L) { return bi(i.name, L) + ' کی قیمت ' + price(i.fixPrice, 'ur') + ' کر دیں' + (g > 0 ? '؛ اتنی ہی فروخت پر ہر 3 ماہ ' + money(g, 'ur') + ' زیادہ منافع ہو گا' : '') + '، یا سپلائر سے لاگت پر دوبارہ بات کریں۔'; },
      abcT: function (n, tot, sh) { return 'آپ کے ' + DK.fmt(tot) + ' آئٹمز میں سے ' + DK.fmt(n) + (n === 1 ? ' آئٹم ' : ' آئٹمز ') + upct(sh) + ' منافع ' + (n === 1 ? 'دیتا ہے' : 'دیتے ہیں'); },
      abcB: function (names, low) { return 'سب سے اہم: ' + names + '۔' + (low ? ' ان میں سے ' + DK.fmt(low) + ' ابھی ری آرڈر پوائنٹ سے نیچے ' + (low === 1 ? 'ہے' : 'ہیں') + '۔' : ''); },
      abcA: 'یہ آپ کے A آئٹمز ہیں: انہیں شیلف کی بہترین جگہ دیں، ہر ہفتے ان کی مقدار دیکھیں اور کبھی ختم نہ ہونے دیں۔',
      exT: function (c, open) { return '3 ماہ کی فروخت سے زیادہ اسٹاک میں ' + money(c, 'ur') + ' پھنسے ہیں' + (open ? ' (لاگت کے بغیر آئٹمز شامل نہیں)' : ''); },
      exLine: function (i, L) { return bi(i.name, L) + ': ' + int(i.qty) + ' موجود، مہینے میں تقریباً ' + perMonth(i) + ' بکتے ہیں، یعنی ' + int(i.excessQty) + ' زائد' + (i.excessCost === null ? '' : ' (' + money(i.excessCost, 'ur') + ')'); },
      exA: 'جب تک ان کی مقدار کم نہ ہو، اگلے آرڈرز میں انہیں نہ منگوائیں، اور سپلائر سے واپسی یا تبادلے کی بات کریں۔',
      upT: function (i, L) { return bi(i.name, L) + ' کی مانگ بڑھ رہی ہے'; },
      upB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'پچھلے ' + urD(i.win.s30) + ' میں ' + urU(i.sold30) + ' بکے، جو پچھلے ' + urD(i.win.s90) + ' کی یومیہ اوسط سے ' + upct(i.trend - 1) + ' زیادہ ہے۔'; return 'پچھلے 30 دنوں میں ' + urU(i.sold30) + ' بکے، جو پچھلے 3 ماہ کی ماہانہ اوسط سے ' + upct(i.trend - 1) + ' زیادہ ہے۔'; },
      upIn: function (i) { return 'آرڈر کی فہرست میں تجویز کردہ مقدار (' + int(i.orderQty) + ') میں یہ اضافہ شامل ہے، اس لیے مزید نہ بڑھائیں۔'; },
      upOut: function (i) { return 'موجودہ اسٹاک ' + coverTxt(i.cover, 'ur') + ' چلے گا، اس لیے ابھی نہ منگوائیں۔ جب مقدار ' + int(Math.ceil(i.rop)) + ' رہ جائے تب منگوائیں۔'; },
      downT: function (i, L) { return bi(i.name, L) + ' کی فروخت کم ہو رہی ہے'; },
      downB: function (i) { if (i.win && (i.win.s30 !== 30 || i.win.s90 !== 90)) return 'پچھلے ' + urD(i.win.s30) + ' میں صرف ' + urU(i.sold30) + ' بکے، جبکہ پچھلے ' + urD(i.win.s90) + ' میں ' + int(i.sold90) + ' بکے تھے۔'; return 'پچھلے 30 دنوں میں صرف ' + urU(i.sold30) + ' بکے، جبکہ 3 ماہ میں ' + int(i.sold90) + ' بکے تھے۔'; },
      downIn: function (i) { return 'آرڈر کی فہرست میں تجویز کردہ مقدار (' + int(i.orderQty) + ') میں یہ کمی شامل ہے، اس لیے مزید نہ بڑھائیں۔'; },
      dataT: 'آپ کے ڈیٹا کے بارے میں نوٹ',
      data: function (R, L) { var ls = problemLines(R, null, 'ur'); return ls.slice(0, 3).map(function (x) { return x.text; }).join('؛ ') + (ls.length > 3 ? '؛ اور ' + DK.fmt(ls.length - 3) + ' مزید نوٹ' : '') + '۔ قطار نمبروں کے ساتھ پوری فہرست «آپ کی فائل سے کیا پڑھا گیا» میں ہے۔'; },
      dataA: 'بہتر مشوروں کے لیے جدول میں یہ خانے درست کریں۔'
    }
  };
  /* Urdu counts: «1 آئٹم» / «5 آئٹمز», «1 پیس», «3 دن» (Latin digits as in the store). */
  function urN(n) { n = Math.round(n); return DK.fmt(n) + (n === 1 ? ' آئٹم' : ' آئٹمز'); }
  // a percentage after Urdu letters would show as «%31» (the digits take the Arabic-number class): keep it left-to-right
  function upct(x) { return '\u2066' + pct(x) + '\u2069'; }
  function urU(n) { return DK.fmt(Math.round(n)) + ' پیس'; }
  function urD(n) { return DK.fmt(Math.round(n)) + ' دن'; }
  function urR(n) { n = Math.round(n); return DK.fmt(n) + (n === 1 ? ' قطار' : ' قطاریں'); }
  function coverTxt(c, lang) {
    if (!isFinite(c)) return lang === 'en' ? 'indefinitely' : lang === 'ur' ? 'غیر معینہ مدت تک' : 'مدة مفتوحة';
    var d = Math.floor(c);
    if (c < 1) return lang === 'en' ? 'under a day' : lang === 'ur' ? 'ایک دن سے کم' : 'أقل من يوم';
    return lang === 'en' ? enN(d, 'day', 'days') : lang === 'ur' ? urD(d) : arN(d, AR.daysAcc);
  }

  /** Builds the reading {summary, insights[]} in the given language. Changes with every input. */
  /* ---------- every data problem, with the rows it is on (shown before the plan, in the read check) ---------- */
  var PT = {
    ar: { rows: function (n) { return n === 1 ? 'الصف ' : 'الصفوف '; },
      qtyText: 'نص في خانة الكمية — لم يُقرأ الصنف وبقي خارج الخطة', qtyEmpty: 'خانة الكمية فارغة — لم يُقرأ الصنف وبقي خارج الخطة', qtyNeg: 'كمية سالبة (رصيد غير ممكن) — لم يُحسب الصنف وبقي خارج الخطة',
      fell90: 'مبيعات 30 يوماً بلا رقم (مثل N/A) — حُسب معدل بيعه من مبيعات 90 يوماً وحدها', fell30: 'مبيعات 90 يوماً بلا رقم (مثل N/A) — حُسب معدل بيعه من مبيعات 30 يوماً وحدها',
      salesUnread: function (n) { return '«' + n.column + '» عنوانه مبيعات، لكن خاناته كلها بلا رقم (' + n.ex + ') في ' + n.rows + (n.rows === 1 ? ' صف' : ' صفوف') + ' — لا مبيعات تُقرأ منه، فلن أخطط للطلبيات منه'; },
      s30Text: 'نص في مبيعات 30 يوماً — لم يُقرأ الصنف وبقي خارج الخطة', s30Empty: 'مبيعات 30 يوماً فارغة — لم يُقرأ الصنف وبقي خارج الخطة',
      s90Text: 'نص في مبيعات 90 يوماً — لم يُقرأ الصنف وبقي خارج الخطة', s90Empty: 'مبيعات 90 يوماً فارغة — لم يُقرأ الصنف وبقي خارج الخطة',
      salesNeg: 'مبيعات سالبة — لم يُحسب الصنف وبقي خارج الخطة', salesOrder: 'مبيعات 90 يوماً أقل من مبيعات 30 يوماً (رقمان لا يجتمعان) — لم يُحسب الصنف وبقي خارج الخطة',
      noCost: 'بلا تكلفة أو تكلفته صفر — ليس في قيمة المخزون ولا في تكلفة الطلبية', noPrice: 'بلا سعر بيع أو سعره صفر — لا هامش ولا سعر تصفية له',
      future: 'تاريخ آخر بيع بعد اليوم — عددته اليوم', leadDefault: function (d) { return 'بلا مدة توريد — افترضت ' + arN(d, AR.daysAcc); }, leadSupplier: 'مدة التوريد من بيانات المورد المحفوظة في هذا الجهاز',
      dupCode: function (c, b) { return 'الكود «' + c + '» مكرر' + (b ? ' في ' + b : '') + ' — أبقيت الصفين، تأكد أنهما ليسا صنفاً واحداً مكرراً'; },
      branchDiff: function (c, v) { return 'الكود «' + c + '» بتكلفة أو سعر مختلف بين الفروع (' + v + ')'; },
      above: 'فوق صف العناوين (عنوان الملف) — لم يُقرأ', repeat: 'صف عناوين مكرر داخل البيانات — لم يُقرأ', total: 'صف إجمالي — لم يُحسب حتى لا يتكرر المجموع', noname: 'صف بلا اسم صنف — لم يُقرأ',
      futureDate: 'تاريخ آخر بيع بعد تاريخ الملف — لم يُحسب، والركود من المبيعات فقط', yyRead: function (x) { return '«' + x.column + '»: السنة بخانتين، فقرأت «' + x.raw + '» سنة ' + x.year + (x.hijri ? ' هـ' : ' م') + (x.by === 'memory' ? ' كما أجبت في ملف سابق بهذه الأعمدة' : ' كما أجبت'); },
      badDate: 'تاريخ آخر بيع غير مقروء — الركود من المبيعات فقط', hijriCell: 'تاريخ هجري — لم يُحسب', twinSame: function (c, a, b) { return 'العمود «' + c + '» مكرر (' + a + ' و' + b + ') بالقيم نفسها — قرأت واحداً'; },
      ex: function (v) { return ' (مثل «' + v + '»)'; },
      saleClash: 'تاريخ آخر بيع أقدم من مدة فيها مبيعات (رقمان لا يجتمعان): اعتمدت التاريخ، فراجعهما', pctCell: 'نسبة مئوية في خانة مبلغ أو كمية (مثل 30%): لم أحسبها رقماً', cost100: 'التكلفة أكثر من 20 ضعف سعر البيع — راجع وحدة التكلفة: هل هي بالهللة؟ (1,250 هللة = 12.50 ر.س). لم أغيّر الرقم',
      unitHalala: function (c, x) { return '«' + c + '» بالهللة: قسمت كل مبلغ على 100' + (x !== null ? ' (' + DK.fmt(x) + ' هللة = ' + DK.fmt(x / 100, 2) + ' ر.س)' : ''); },
      unitRiyalValues: function (c, x) { return '«' + c + '» لا يذكر العملة، لكن مبالغه فيها هللات بعد الفاصلة' + (x !== null ? ' (مثل ' + DK.fmt(x, 2) + ')' : '') + '، فهي بالريال'; },
      unitRiyalCells: function (c) { return '«' + c + '»: العملة مكتوبة في الخانات، فهي بالريال'; },
      unitRiyal: function (c) { return '«' + c + '» بالريال'; },
      unitWeek: function (c, x) { return '«' + c + '» بالأسابيع: ضربتها في 7' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + arN(x * 7, AR.daysAcc) + ')' : ''); },
      unitMonth: function (c, x) { return '«' + c + '» بالأشهر: الشهر 30 يوماً' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + arN(x * 30, AR.daysAcc) + ')' : ''); },
      unitDay: function (c) { return '«' + c + '» بالأيام'; },
      unitPeriod: function (c, d) { return '«' + c + '» = مبيعات آخر ' + arN(d, AR.daysAcc); },
      byBuyer: ' (جوابك)', byMemory: ' (جوابك السابق، محفوظ في هذا الجهاز)',
      byTitle: function (t) { return ' — من العنوان فوق الجدول' + (t ? ' «' + t + '»' : ''); }, yearTitle: function (y, t) { return 'الأعمدة بأسماء الأشهر مبيعات ' + y + ' كما يقول العنوان فوق الجدول «' + t + '». '; },
      unitDayValues: function (c, x) { return '«' + c + '» بلا وحدة، وفيه قيم حتى ' + DK.fmt(x) + '، فقرأته أياماً (إن كان بالأسابيع فغيّره بضغطة واحدة)'; },
      block: 'جدول آخر تحت قائمة الأصناف (مثل ملخص) — خارج القائمة، لم يُقرأ', hijriConv: function (n, raw, g) { return arN(n, ['تاريخ هجري واحد', 'تاريخان هجريان', 'تواريخ هجرية', 'تاريخاً هجرياً']) + ' في آخر بيع حُوّلت إلى الميلادي بتقويم أم القرى (مثل «' + raw + '» = ' + g + ')'; },
      salesMany: function (n) { return 'اخترت ' + arN(n, ['عموداً واحداً', 'عمودين', 'أعمدة', 'عموداً']) + ' للمبيعات؛ أستعمل اثنين فقط (أقصر فترة وأطولها)'; },
      monthsUsed: function (m) { return 'المبيعات بأشهر محددة: مبيعات الشهر الأخير = ' + MN.ar[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + arN(m.w30, AR.daysAcc) + ')' + (m.run > 1 ? '، ومبيعات آخر ' + (m.run === 3 ? 'ثلاثة أشهر' : 'شهرين') + ' = ' + MN.ar[+m.from.slice(5, 7) - 1] + '–' + MN.ar[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + arN(m.w90, AR.daysAcc) + ')' : '') + (m.by === 'buyer' ? ' (جوابك)' : '') + (m.cur ? '. «' + m.cur + '» شهر لم يكتمل: لم يدخل المعدل، واستعملته فقط لمعرفة آخر بيع' : '. الشهر الحالي ليس في ملفك، فلا أعرف من الأشهر وحدها منذ متى لم يُبع الصنف') + (m.left.length ? '. أعمدة لم أستعملها: «' + m.left.join('»، «') + '»' : ''); },
      monthsOff: function (n) { return 'لم أستعمل أعمدة المبيعات بأسماء الأشهر («' + n.columns.join('»، «') + '»)' + (n.stale ? ' لأن آخرها ليس آخر شهر مكتمل' : '') + ' — الخطة بلا مبيعات: لا طلبيات ولا معدل بيع'; },
      monthsIgnored: function (n) { return 'أعمدة بأسماء أشهر («' + n.columns.join('»، «') + '») لم أستعملها، فعندك مبيعات آخر 30 أو 90 يوماً'; },
      salesOneMonth: function (n) { return '«' + n.column + '» مبيعات شهر واحد بعينه أو سنة، لا آخر 30 أو 90 يوماً — لم أستعمله'; },
      monthTwice: function (n) { return 'الشهر نفسه في عمود آخر («' + n.column + '») — استعملت الأول'; } },
    en: { rows: function (n) { return n === 1 ? 'row ' : 'rows '; },
      qtyText: 'text in the quantity cell — item not read, kept out of the plan', qtyEmpty: 'empty quantity — item not read, kept out of the plan', qtyNeg: 'negative quantity (impossible stock) — item not worked out, kept out of the plan',
      fell90: '30-day sales have no number (like N/A) — its sales rate is from the 90-day sales alone', fell30: '90-day sales have no number (like N/A) — its sales rate is from the 30-day sales alone',
      salesUnread: function (n) { return '“' + n.column + '” is headed as sales, but every cell has no number (' + n.ex + ') in ' + n.rows + (n.rows === 1 ? ' row' : ' rows') + ' — no sales can be read from it, so no orders are planned from it'; },
      s30Text: 'text in 30-day sales — item not read, kept out of the plan', s30Empty: 'empty 30-day sales — item not read, kept out of the plan',
      s90Text: 'text in 90-day sales — item not read, kept out of the plan', s90Empty: 'empty 90-day sales — item not read, kept out of the plan',
      salesNeg: 'negative sales — item not worked out, kept out of the plan', salesOrder: '90-day sales lower than 30-day sales (the two can’t both be right) — item not worked out, kept out of the plan',
      noCost: 'no cost or a zero cost — not in the stock value or the order cost', noPrice: 'no selling price or a zero price — no margin or clearance price for it',
      future: 'last sale date after today — counted as today', leadDefault: function (d) { return 'no lead time — assumed ' + enN(d, 'day', 'days'); }, leadSupplier: 'lead time taken from the supplier kept on this device',
      dupCode: function (c, b) { return 'code “' + c + '” appears more than once' + (b ? ' in ' + b : '') + ' — both rows kept; check they are not one item entered twice'; },
      branchDiff: function (c, v) { return 'code “' + c + '” has a different cost or price between branches (' + v + ')'; },
      above: 'above the header row (the file’s title) — not read', repeat: 'a repeated header row inside the data — not read', total: 'a total row — not counted, so nothing is added twice', noname: 'a row with no item name — not read',
      futureDate: 'last sale date after the file’s date — not counted, dead stock judged from the sales only', yyRead: function (x) { return '“' + x.column + '”: two-digit years, so “' + x.raw + '” was read as the year ' + x.year + (x.hijri ? ' AH (Hijri)' : ' AD') + (x.by === 'memory' ? ', as you answered for an earlier file with these columns' : ', as you answered'); },
      badDate: 'last sale date not readable — dead stock judged from the sales only', hijriCell: 'Hijri date — not counted', twinSame: function (c, a, b) { return 'the column “' + c + '” appears twice (' + a + ' and ' + b + ') with the same values — read once'; },
      ex: function (v) { return ' (like “' + v + '”)'; },
      saleClash: 'The last sale date is older than a period that has sales (the two can’t both be right): I went by the date, so check them', pctCell: 'A percentage in an amount or quantity cell (such as 30%): not counted as a number', cost100: 'cost more than 20 times the selling price — check the cost’s unit: is it in halalas? (1,250 halalas = SAR 12.50). The figure is left as it is',
      unitHalala: function (c, x) { return '“' + c + '” is in halalas: every amount divided by 100' + (x !== null ? ' (' + DK.fmt(x) + ' halalas = SAR ' + DK.fmt(x / 100, 2) + ')' : ''); },
      unitRiyalValues: function (c, x) { return '“' + c + '” names no currency, but its amounts carry halalas after the point' + (x !== null ? ' (like ' + DK.fmt(x, 2) + ')' : '') + ', so they are riyals'; },
      unitRiyalCells: function (c) { return '“' + c + '”: the currency is written in the cells, so riyals'; },
      unitRiyal: function (c) { return '“' + c + '” is in riyals'; },
      unitWeek: function (c, x) { return '“' + c + '” is in weeks: multiplied by 7' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + enN(x * 7, 'day', 'days') + ')' : ''); },
      unitMonth: function (c, x) { return '“' + c + '” is in months: a month counted as 30 days' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + enN(x * 30, 'day', 'days') + ')' : ''); },
      unitDay: function (c) { return '“' + c + '” is in days'; },
      unitPeriod: function (c, d) { return '“' + c + '” = sales in the last ' + enN(d, 'day', 'days'); },
      byBuyer: ' (your answer)', byMemory: ' (your earlier answer, kept on this device)',
      byTitle: function (t) { return ' — from the title above the table' + (t ? ' “' + t + '”' : ''); }, yearTitle: function (y, t) { return 'The month columns are sales of ' + y + ', as the title above the table says (“' + t + '”). '; },
      unitDayValues: function (c, x) { return '“' + c + '” names no unit and has values up to ' + DK.fmt(x) + ', so read as days (one tap changes it to weeks)'; },
      block: 'another table under the item list (such as a summary) — outside the list, not read', hijriConv: function (n, raw, g) { return enN(n, 'Hijri last-sale date', 'Hijri last-sale dates') + ' converted to Gregorian with the Umm al-Qura calendar (like “' + raw + '” = ' + g + ')'; },
      salesMany: function (n) { return 'you chose ' + enN(n, 'column', 'columns') + ' as sales; two are used (the shortest and the longest period)'; },
      monthsUsed: function (m) { return 'Sales by named month: latest month = ' + MN.en[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + enN(m.w30, 'day', 'days') + ')' + (m.run > 1 ? ', last ' + (m.run === 3 ? 'three' : 'two') + ' months = ' + MN.en[+m.from.slice(5, 7) - 1] + '–' + MN.en[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + enN(m.w90, 'day', 'days') + ')' : '') + (m.by === 'buyer' ? ' (your answer)' : '') + (m.cur ? '. “' + m.cur + '” is a month not yet over: not in the rate, used only to tell when an item last sold' : '. This month is not in your file, so the months alone don’t tell how long an item has gone unsold') + (m.left.length ? '. Columns not used: “' + m.left.join('”, “') + '”' : ''); },
      monthsOff: function (n) { return 'Sales columns named after months (“' + n.columns.join('”, “') + '”) not used' + (n.stale ? ': the latest is not the last complete month' : '') + ' — the plan has no sales: no orders and no sales rate'; },
      monthsIgnored: function (n) { return 'Columns named after months (“' + n.columns.join('”, “') + '”) not used: your file has 30- or 90-day sales'; },
      salesOneMonth: function (n) { return '“' + n.column + '” is the sales of one named month or year, not the last 30 or 90 days — not used'; },
      monthTwice: function (n) { return 'the same month in another column (“' + n.column + '”) — the first one used'; } },
    ur: { rows: function (n) { return n === 1 ? 'قطار ' : 'قطاریں '; },
      qtyText: 'مقدار کے خانے میں متن — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے', qtyEmpty: 'مقدار خالی — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے', qtyNeg: 'منفی مقدار (ناممکن اسٹاک) — آئٹم کا حساب نہیں ہوا اور پلان سے باہر ہے',
      fell90: '30 دن کی فروخت میں نمبر نہیں (جیسے N/A) — فروخت کی رفتار صرف 90 دن کی فروخت سے', fell30: '90 دن کی فروخت میں نمبر نہیں (جیسے N/A) — فروخت کی رفتار صرف 30 دن کی فروخت سے',
      salesUnread: function (n) { return '«' + n.column + '» کا عنوان فروخت ہے، لیکن ' + n.rows + ' سطروں میں اس کے ہر خانے میں نمبر نہیں (' + n.ex + ') — اس سے فروخت نہیں پڑھی جا سکتی، اس لیے اس سے آرڈر کا پلان نہیں'; },
      s30Text: '30 دن کی فروخت میں متن — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے', s30Empty: '30 دن کی فروخت خالی — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے',
      s90Text: '90 دن کی فروخت میں متن — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے', s90Empty: '90 دن کی فروخت خالی — آئٹم نہیں پڑھا گیا اور پلان سے باہر ہے',
      salesNeg: 'منفی فروخت — آئٹم کا حساب نہیں ہوا اور پلان سے باہر ہے', salesOrder: '90 دن کی فروخت 30 دن سے کم (دونوں درست نہیں ہو سکتے) — آئٹم کا حساب نہیں ہوا اور پلان سے باہر ہے',
      noCost: 'لاگت درج نہیں یا صفر — اسٹاک کی مالیت اور آرڈر کی لاگت میں شامل نہیں', noPrice: 'قیمتِ فروخت درج نہیں یا صفر — اس کا مارجن اور کلیئرنس قیمت نہیں نکلی',
      future: 'آخری فروخت کی تاریخ آج کے بعد — آج شمار کی گئی', leadDefault: function (d) { return 'ڈیلیوری کی مدت درج نہیں — ' + urD(d) + ' فرض کیے گئے'; }, leadSupplier: 'ڈیلیوری کی مدت اس ڈیوائس پر محفوظ سپلائر سے لی گئی',
      dupCode: function (c, b) { return 'کوڈ «' + c + '» ایک سے زیادہ بار' + (b ? ' (' + b + ')' : '') + ' — دونوں قطاریں رکھی گئیں؛ دیکھ لیں کہ یہ ایک ہی آئٹم دو بار تو نہیں'; },
      branchDiff: function (c, v) { return 'کوڈ «' + c + '» کی لاگت یا قیمت برانچوں میں مختلف ہے (' + v + ')'; },
      above: 'عنوانات کی قطار سے اوپر (فائل کا عنوان) — نہیں پڑھی گئی', repeat: 'ڈیٹا کے اندر عنوانات کی دہرائی گئی قطار — نہیں پڑھی گئی', total: 'ٹوٹل کی قطار — شمار نہیں کی گئی تاکہ کچھ دو بار نہ جڑے', noname: 'آئٹم کے نام کے بغیر قطار — نہیں پڑھی گئی',
      futureDate: 'آخری فروخت کی تاریخ فائل کی تاریخ کے بعد ہے — شمار نہیں کی گئی، بے حرکت اسٹاک صرف فروخت سے دیکھا گیا', yyRead: function (x) { return '«' + x.column + '»: سال دو ہندسوں میں ہے، اس لیے «' + x.raw + '» کو سال ' + x.year + (x.hijri ? ' ہجری' : ' عیسوی') + ' پڑھا گیا' + (x.by === 'memory' ? '، جیسا آپ نے انہی کالموں والی پچھلی فائل کے لیے بتایا تھا' : '، جیسا آپ نے بتایا'); },
      badDate: 'آخری فروخت کی تاریخ نہیں پڑھی جا سکی — بے حرکت اسٹاک صرف فروخت سے دیکھا گیا', hijriCell: 'ہجری تاریخ — شمار نہیں کی گئی', twinSame: function (c, a, b) { return 'کالم «' + c + '» دو بار ہے (' + a + ' اور ' + b + ') اور قدریں ایک جیسی ہیں — ایک بار پڑھا گیا'; },
      ex: function (v) { return ' (جیسے «' + v + '»)'; },
      saleClash: 'آخری فروخت کی تاریخ ایسی مدت سے پرانی ہے جس میں فروخت موجود ہے (دونوں درست نہیں ہو سکتے): تاریخ کو مانا گیا، دونوں دیکھ لیں', pctCell: 'رقم یا مقدار کے خانے میں فیصد (جیسے 30%): اسے نمبر نہیں مانا گیا', cost100: 'لاگت قیمتِ فروخت کے 20 گنا سے زیادہ — لاگت کی اکائی دیکھ لیں: کیا یہ ہللہ میں ہے؟ (1,250 ہللہ = SAR 12.50)۔ رقم بدلی نہیں گئی',
      unitHalala: function (c, x) { return '«' + c + '» ہللہ میں ہے: ہر رقم 100 سے تقسیم کی گئی' + (x !== null ? ' (' + DK.fmt(x) + ' ہللہ = SAR ' + DK.fmt(x / 100, 2) + ')' : ''); },
      unitRiyalValues: function (c, x) { return '«' + c + '» میں کرنسی نہیں لکھی، لیکن رقموں میں اعشاریہ کے بعد ہللے ہیں' + (x !== null ? ' (جیسے ' + DK.fmt(x, 2) + ')' : '') + '، اس لیے یہ ریال ہیں'; },
      unitRiyalCells: function (c) { return '«' + c + '»: کرنسی خانوں میں لکھی ہے، اس لیے ریال'; },
      unitRiyal: function (c) { return '«' + c + '» ریال میں ہے'; },
      unitWeek: function (c, x) { return '«' + c + '» ہفتوں میں ہے: 7 سے ضرب دی گئی' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + urD(x * 7) + ')' : ''); },
      unitMonth: function (c, x) { return '«' + c + '» مہینوں میں ہے: ایک مہینہ 30 دن' + (x !== null ? ' (' + DK.fmt(x) + ' = ' + urD(x * 30) + ')' : ''); },
      unitDay: function (c) { return '«' + c + '» دنوں میں ہے'; },
      unitPeriod: function (c, d) { return '«' + c + '» = پچھلے ' + urD(d) + ' کی فروخت'; },
      byBuyer: ' (آپ کا جواب)', byMemory: ' (آپ کا پچھلا جواب، اس ڈیوائس پر محفوظ)',
      byTitle: function (t) { return ' — جدول کے اوپر عنوان سے' + (t ? ' «' + t + '»' : ''); }, yearTitle: function (y, t) { return 'مہینوں کے نام والے کالم ' + y + ' کی فروخت ہیں، جیسا کہ جدول کے اوپر عنوان «' + t + '» کہتا ہے۔ '; },
      unitDayValues: function (c, x) { return '«' + c + '» میں اکائی نہیں لکھی اور قدریں ' + DK.fmt(x) + ' تک ہیں، اس لیے دن مانے گئے (ایک ٹیپ سے ہفتے کریں)'; },
      block: 'آئٹمز کی فہرست کے نیچے ایک اور جدول (جیسے خلاصہ) — فہرست سے باہر، نہیں پڑھا گیا', hijriConv: function (n, raw, g) { return DK.fmt(n) + ' ہجری تاریخیں (آخری فروخت) ام القریٰ کیلنڈر سے عیسوی میں بدلی گئیں (جیسے «' + raw + '» = ' + g + ')'; },
      salesMany: function (n) { return 'آپ نے ' + DK.fmt(n) + ' کالم فروخت کے طور پر چنے؛ دو استعمال ہوئے (سب سے چھوٹی اور سب سے لمبی مدت)'; },
      monthsUsed: function (m) { return 'مخصوص مہینوں کی فروخت: آخری مہینہ = ' + MN.ur[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + urD(m.w30) + ')' + (m.run > 1 ? '، پچھلے ' + (m.run === 3 ? 'تین' : 'دو') + ' مہینے = ' + MN.ur[+m.from.slice(5, 7) - 1] + '–' + MN.ur[+m.to.slice(5, 7) - 1] + ' ' + m.to.slice(0, 4) + ' (' + urD(m.w90) + ')' : '') + (m.by === 'buyer' ? ' (آپ کا جواب)' : '') + (m.cur ? '۔ «' + m.cur + '» ابھی پورا نہیں ہوا: شرح میں شامل نہیں، صرف آخری فروخت جاننے کے لیے دیکھا گیا' : '۔ اس مہینے کی فروخت فائل میں نہیں، اس لیے صرف مہینوں سے معلوم نہیں ہوتا کہ آئٹم کب سے نہیں بکا') + (m.left.length ? '۔ جو کالم استعمال نہیں ہوئے: «' + m.left.join('»، «') + '»' : ''); },
      monthsOff: function (n) { return 'مہینوں کے نام والے فروخت کے کالم («' + n.columns.join('»، «') + '») استعمال نہیں ہوئے' + (n.stale ? ' کیونکہ ان میں آخری مکمل مہینہ نہیں' : '') + ' — پلان میں فروخت نہیں: نہ آرڈر، نہ فروخت کی شرح'; },
      monthsIgnored: function (n) { return 'مہینوں کے نام والے کالم («' + n.columns.join('»، «') + '») استعمال نہیں ہوئے: فائل میں 30 یا 90 دن کی فروخت موجود ہے'; },
      salesOneMonth: function (n) { return '«' + n.column + '» کسی ایک مخصوص مہینے یا سال کی فروخت ہے، پچھلے 30 یا 90 دن کی نہیں — استعمال نہیں ہوا'; },
      monthTwice: function (n) { return 'یہی مہینہ ایک اور کالم میں بھی ہے («' + n.column + '») — پہلا استعمال ہوا'; } }
  };
  var MN = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'] };
  /** The month a date names, in a language: «نوفمبر 2026», "Nov 2026". */
  function monthLabel(isoDate, lang) { return MN[LL(lang)][+String(isoDate).slice(5, 7) - 1] + ' ' + String(isoDate).slice(0, 4); }
  /** A day a date names: «3 نوفمبر 2026», "3 Nov 2026". */
  function dayLabel(isoDate, lang) { return (+String(isoDate).slice(8, 10)) + ' ' + monthLabel(isoDate, lang); }
  var BAD_KINDS = { qtyText: 1, qtyEmpty: 1, qtyNeg: 1, s30Text: 1, s30Empty: 1, s90Text: 1, s90Empty: 1, salesNeg: 1, salesOrder: 1 };
  var RAWF = { qtyText: 'qty', s30Text: 'sold30', s90Text: 'sold90', qtyNeg: 'qty', salesNeg: 'sold30' };
  /** Rows of a list, grouped by branch: "rows 4–9, 12" or "Olaya: 4–9; Naseem: 12". */
  function rowsText(items, L) {
    var P = PT[L], by = {}, order = [];
    items.forEach(function (i) { var b = i.branch || ''; if (!by[b]) { by[b] = []; order.push(b); } if (i.row || i.n) by[b].push(i.row || i.n); });
    var all = order.reduce(function (a, b) { return a + by[b].length; }, 0);
    if (!all) return '';
    if (order.length === 1 && !order[0]) return P.rows(all) + rowList(by[''], L);
    return P.rows(all) + order.map(function (b) { return (b ? b + ': ' : '') + rowList(by[b], L); }).join(L === 'en' ? '; ' : '؛ ');
  }
  /** Every problem as a line {tone, kind, count, text}. extra = the read's skipped rows and notes (combine), or null. */
  function problemLines(R, extra, lang) {
    var L = LL(lang), P = PT[L], out = [];
    (R.problems || []).forEach(function (p) {
      var t;
      if (p.kind === 'dupCode') { p.groups.forEach(function (g) { out.push({ tone: 'warn', kind: 'dupCode', count: g.rows.length, text: P.dupCode(g.code, g.branch) + ': ' + P.rows(g.rows.length) + rowList(g.rows, L) }); }); return; }
      if (p.kind === 'branchDiff') { p.groups.forEach(function (g) { out.push({ tone: 'warn', kind: 'branchDiff', count: g.items.length, text: P.branchDiff(g.code, g.items.map(function (i) { return i.branch + ': ' + (i.cost === null ? '—' : DK.fmt(i.cost, Math.round(i.cost) === i.cost ? 0 : 2)) + ' / ' + (i.price === null ? '—' : DK.fmt(i.price, Math.round(i.price) === i.price ? 0 : 2)); }).join(L === 'en' ? ', ' : '، ')) }); }); return; }
      if (p.kind === 'leadDefault') t = P.leadDefault(p.days); else t = P[p.kind];
      var f = RAWF[p.kind], ex = f ? (p.items.filter(function (i) { return i.raw && i.raw[f] !== undefined; })[0] || {}).raw : null;
      if (ex && ex[f] !== undefined) t += P.ex(String(ex[f]).slice(0, 24));
      if (p.kind === 'qtyNeg') { var neg = p.items[0]; if (neg && neg.qty !== null) t += P.ex(DK.fmt(neg.qty)); }
      var rt = rowsText(p.items, L);
      out.push({ tone: BAD_KINDS[p.kind] || p.kind === 'cost100' ? 'bad' : p.kind === 'leadSupplier' ? 'info' : 'warn', kind: p.kind, count: p.items.length, text: t + (rt ? ': ' + rt : '') });
    });
    if (extra) {
      ['above', 'repeat', 'total', 'noname', 'block'].forEach(function (k) {
        var s = (extra.skipped || []).filter(function (x) { return x.kind === k; }); if (!s.length) return;
        var ex2 = k === 'total' || k === 'noname' || k === 'block' ? (s.filter(function (x) { return x.text; })[0] || {}).text : null;
        out.push({ tone: k === 'noname' ? 'warn' : 'info', kind: k, count: s.length, text: P[k] + (ex2 ? P.ex(String(ex2).slice(0, 24)) : '') + ': ' + rowsText(s, L) });
      });
      ['badDate', 'hijriCell', 'futureDate'].forEach(function (k) {
        var s = (extra.notes || []).filter(function (x) { return x.kind === k; }); if (!s.length) return;
        out.push({ tone: 'warn', kind: k, count: s.length, text: P[k] + P.ex(String(s[0].text).slice(0, 24)) + ': ' + rowsText(s, L) });
      });
      (extra.notes || []).filter(function (x) { return x.kind === 'twinSame'; }).forEach(function (x) { out.push({ tone: 'info', kind: 'twinSame', count: 0, text: P.twinSame(x.column, x.a, x.b) }); });
      (extra.notes || []).filter(function (x) { return P[x.kind] && /^(monthsOff|monthsIgnored|salesOneMonth|monthTwice)$/.test(x.kind); }).forEach(function (x) { out.push({ tone: x.kind === 'monthsOff' ? 'warn' : 'info', kind: x.kind, count: 0, text: P[x.kind](x) }); });
      (extra.months || []).forEach(function (m) { out.push({ tone: 'info', kind: 'monthsUsed', count: 0, text: (m.by === 'title' ? P.yearTitle(m.to.slice(0, 4), m.title) : '') + P.monthsUsed(m) }); });
      (extra.notes || []).filter(function (x) { return x.kind === 'hijriConv'; }).forEach(function (x) { out.push({ tone: 'info', kind: 'hijriConv', count: x.count, text: P.hijriConv(x.count, x.raw, dayLabel(x.greg, L)) }); });
      (extra.notes || []).filter(function (x) { return x.kind === 'yyRead'; }).forEach(function (x) { out.push({ tone: 'info', kind: 'yyRead', count: 0, text: P.yyRead(x) }); });
      (extra.notes || []).filter(function (x) { return x.kind === 'salesUnread'; }).forEach(function (x) { out.push({ tone: 'warn', kind: 'salesUnread', count: x.rows, text: P.salesUnread(x) }); });
      (extra.notes || []).filter(function (x) { return x.kind === 'salesMany'; }).forEach(function (x) { out.push({ tone: 'warn', kind: 'salesMany', count: 0, text: P.salesMany(x.n) }); });
      // a lead time read as days from its values is said by the tool with its one-tap change (beside the plan), not here
      (extra.units || []).filter(function (u) { return !u.open && !u.toggle; }).forEach(function (u) { out.push({ tone: 'info', kind: 'unit', count: 0, text: unitLine(u, P) }); });
    }
    return out;
  }

  /** One line on how a column's unit or period was settled: from its heading, its cells, its values or the buyer. */
  function unitLine(u, P) {
    var t;
    if (u.kind === 'period') t = P.unitPeriod(u.column, u.days);
    else if (u.kind === 'money') t = u.unit === 'halala' ? P.unitHalala(u.column, u.ex) : u.by === 'values' ? P.unitRiyalValues(u.column, u.ex) : u.by === 'cells' ? P.unitRiyalCells(u.column) : P.unitRiyal(u.column);
    else t = u.unit === 'week' ? P.unitWeek(u.column, u.ex) : u.unit === 'month' ? P.unitMonth(u.column, u.ex) : u.by === 'values' ? P.unitDayValues(u.column, u.ex) : P.unitDay(u.column);
    return t + (u.by === 'buyer' ? P.byBuyer : u.by === 'memory' ? P.byMemory : u.by === 'title' ? P.byTitle(u.title) : '');
  }
  /* ---------- what a claim rests on: every reassuring line goes through DK.allClear ---------- */
  /** inputs for DK.allClear. need: {sales, age, cost, price}. Labels in the reading's language. */
  function claimInputs(R, lang, need) {
    var I = TX[LL(lang)].inp, c = R.cover, out = [];
    need = need || {};
    out.push({ label: I.unread(c.unread), read: c.unread === 0 });
    if (need.sales) out.push({ label: I.sales(c.noSales), read: c.noSales === 0 });
    if (need.age) out.push({ label: I.age(c.noAge), read: c.noAge === 0 });
    if (need.cost) out.push({ label: I.cost(c.noCost), read: c.noCost === 0 });
    if (need.price) out.push({ label: I.price(c.noPrice), read: c.noPrice === 0 });
    out.push({ label: I.rest(c.rest), read: !c.rest });
    return out;
  }
  var NEED = { reorder: { sales: true }, dead: { age: true }, risk: { sales: true }, price: { cost: true, price: true } };
  /** The text of a claim: the reassuring words when DK.allClear passed, else what was not read, in the reading's language. */
  function said(c, lang) { return c.ok ? c.text : TX[LL(lang)].notAll(c.missing); }

  /** Builds the reading {summary, insights[]} in the given language. Changes with every input. */
  function insights(R, lang) {
    var L = LL(lang), T = TX[L], t = R.totals, s = R.settings, out = [];
    if (!R.items.length) return { summary: T.empty, insights: [] };
    var dot = L === 'ur' ? '۔' : '.';
    if (!R.read.length) return { summary: T.noneRead(R.unread.length), insights: [{ k: 'data', w: 99, tone: 'bad', title: T.dataT, body: T.data(R, L), action: T.dataA }] };
    // every item is named: a full line for the first eight, the names of the rest after them
    function every(list, fn) {
      var rest = list.slice(8), nm = rest.slice(0, 30).map(function (i) { return bi(i.name, L); });
      return list.slice(0, 8).map(function (i) { return (list.length > 1 ? '• ' : '') + fn(i, L) + dot; }).join('\n') + (rest.length ? '\n' + T.also(nm.join(L === 'en' ? ', ' : '، '), rest.length - nm.length) : '');
    }
    var fold = [];
    // 0. an old file comes before any advice built on it
    if (R.fresh && R.fresh.old) out.push({ k: 'old', w: 110, tone: 'bad', title: T.oldT(R.fresh.quiet), body: T.oldB(dayLabel(R.fresh.newest, L), dayLabel(R.asOf, L), R.fresh.units), action: T.oldA });
    // 1. what to order this week: the whole list, not its first items
    if (R.reorder.length) {
      var x = { week: t.lostWeek, now: t.lostNow, open: t.lostOpen, shortN: R.reorder.filter(function (i) { return i.shortDays > 0; }).length, n: R.reorder.length };
      out.push({ k: 'reorder', w: t.riskCount ? 100 : 95, tone: t.riskCount ? 'bad' : 'warn', title: T.reT(R.reorder.length, t.reorderCost, t.reorderNoCost > 0), body: every(R.reorder, T.reLine), action: T.reAct(x, t, s) + (R.cover.unread || R.cover.noSales || R.cover.rest ? ' ' + said(DK.allClear(claimInputs(R, L, NEED.reorder), ''), L) : '') });
    } else {
      var ok = T.reOk(claimInputs(R, L, NEED.reorder));
      out.push({ k: 'reorder', w: ok.ok ? 94 : 98, tone: ok.ok ? 'good' : 'warn', title: said(ok, L), body: ok.ok ? T.reOkB(s) : T.reOpen });
    }
    // 2 to 4. the cash actions, the largest amount first
    var cash = [];
    if (R.dead.length) cash.push({ v: t.clearCash, k: 'dead', tone: t.deadCost / (t.stockCost || 1) > 0.1 ? 'bad' : 'warn', title: T.deadT(R.dead.length, t.deadCost), body: every(R.dead, function (i) { return T.deadLine(i, L) + T.clearTxt(i.clear, i); }), action: T.deadAct(t.clearCash, t.reorderCost) });
    if (R.pricing.length) { var p0 = R.pricing[0]; cash.push({ v: t.fixGain, k: 'pricing', tone: t.belowCount ? 'bad' : 'warn', title: T.prT(t.belowCount, t.thinCount), body: every(R.pricing, T.prLine), action: p0.fixPrice ? T.prAct(p0, p0.fixGain, L) : '' }); }
    if (R.over.length) cash.push({ v: t.excessCost, k: 'excess', tone: 'warn', title: T.exT(t.excessCost, R.over.length > R.excess.length), body: every(R.over, T.exLine), action: T.exA });
    cash.sort(function (a, b) { return b.v - a.v; }).forEach(function (c, i) { c.w = 90 - i; out.push(c); });
    if (!R.dead.length) {
      var okd = T.deadOk(claimInputs(R, L, NEED.dead), s);
      out.push({ k: 'dead', w: okd.ok ? 25 : 60, tone: okd.ok ? 'good' : 'warn', title: said(okd, L), body: okd.ok ? T.deadOkB : T.deadOpen });
    }
    // 5. items the file says are on the shelf that stopped selling: count them
    if (R.toCount.length) out.push({ k: 'count', w: 80, tone: 'warn', title: T.cntT(R.toCount.length), body: every(R.toCount, T.cntLine), action: T.cntA });
    // 6. demand shifts, never against the order list or the overstock
    var full = function (i) { return i.excessQty > 0 || i.cover > s.overDays; };
    var up = R.read.filter(function (i) { return i.trend !== null && i.trend >= 1.5 && i.sold30 >= 5 && !i.dead && !full(i); }).sort(function (a, b) { return b.trend * (b.unitMargin || 0) - a.trend * (a.unitMargin || 0) || a.row - b.row; })[0];
    if (up) out.push({ k: 'up', w: 48, tone: 'info', title: T.upT(up, L), body: T.upB(up), action: up.orderQty > 0 ? T.upIn(up) : T.upOut(up) });
    var down = R.read.filter(function (i) { return i.trend !== null && i.trend <= 0.4 && i.sold90 >= 10 && !i.dead && i.sold30 > 0; }).sort(function (a, b) { return (b.stockCost || 0) - (a.stockCost || 0) || a.row - b.row; })[0];
    if (down) out.push({ k: 'down', w: 46, tone: 'warn', title: T.downT(down, L), body: T.downB(down), action: down.orderQty > 0 ? T.downIn(down) : T.upOut(down) });
    // 7. data quality (each problem is listed with its rows in the read check)
    if (R.problems.length) out.push({ k: 'data', w: R.cover.unread || R.cover.noSales ? 97 : 40, tone: R.cover.unread ? 'bad' : 'info', title: T.dataT, body: T.data(R, L), action: T.dataA });
    // under «more»: profit per riyal of stock, and the few items that make most of the profit
    var cs = R.cats.filter(function (c) { return c.gmroi !== null && c.stockCost > 0; });
    if (cs.length >= 1) {
      var best = cs[0], worst = cs.length > 1 ? cs[cs.length - 1] : null, wn = worst ? R.reorder.filter(function (i) { return key(i.cat) === worst.key; }).length : 0;
      fold.push({ k: 'cat', tone: 'good', title: T.catT(best, L), body: T.catB(best, worst, L), action: T.catA(best, worst, L, wn) });
    }
    var A = R.read.filter(function (i) { return i.abc === 'A'; }).sort(function (a, b) { return b.profit90 - a.profit90; });
    if (A.length && R.read.length >= 5) {
      var share = A.reduce(function (a, i) { return a + i.profit90; }, 0) / (R.abc.reduce(function (a, g) { return a + g.profit; }, 0) || 1);
      var low = A.filter(function (i) { return i.orderQty > 0 || i.status === 'out'; }).length;
      fold.push({ k: 'abc', tone: 'info', title: T.abcT(A.length, R.read.filter(function (i) { return i.abc; }).length, share), body: T.abcB(joinList(A.map(function (i) { return bi(i.name, L); }), L), low), action: T.abcA });
    }
    out.sort(function (a, b) { return b.w - a.w; });
    var sumDead = t.deadCount ? null : T.sumDeadOk(claimInputs(R, L, NEED.dead), s), sumRisk = t.riskCount ? null : T.sumRiskOk(claimInputs(R, L, NEED.risk));
    return { summary: T.sum(t, s, sumDead, sumRisk) + (t.salesShift !== null && t.salesShift <= -0.2 ? ' ' + T.shift(-t.salesShift) : ''), insights: out.slice(0, 6), more: out.slice(6).concat(fold) };
  }

  /* ---------- reading the visitor's file ---------- */
  var SYN = {
    sku: ['sku', 'code', 'item code', 'product code', 'barcode', 'item no', 'item number', 'ref', 'كود', 'الكود', 'رمز', 'رمز الصنف', 'كود الصنف', 'رقم الصنف', 'باركود', 'الباركود', 'رقم المنتج', 'كود المنتج', 'الرقم المرجعي'],
    name: ['name', 'item', 'item name', 'product', 'product name', 'description', 'item description', 'اسم', 'الاسم', 'اسم الصنف', 'الصنف', 'المنتج', 'اسم المنتج', 'البيان', 'الوصف', 'الماده', 'اسم الماده', 'السلعه'],
    cat: ['category', 'dept', 'department', 'group', 'type', 'section', 'family', 'قسم', 'القسم', 'الفئه', 'التصنيف', 'المجموعه', 'النوع', 'فئه الصنف', 'تصنيف الصنف', 'الاقسام'],
    cost: ['cost', 'unit cost', 'purchase price', 'buy price', 'buying price', 'cost price', 'wholesale', 'wholesale price', 'التكلفه', 'تكلفه', 'سعر الشراء', 'سعر التكلفه', 'تكلفه الحبه', 'تكلفه الوحده', 'سعر الجمله', 'الشراء', 'كلفه', 'الكلفه', 'سعر المورد'],
    // short retail headers too («البيع» beside «الشراء», "RRP", "SP", "Sell"): quality 2026-12-24 found every row with «no price» under one
    price: ['price', 'selling price', 'sale price', 'sell price', 'retail', 'retail price', 'unit price', 'rrp', 'srp', 'msrp', 'rsp', 'sp', 's p', 'sell', 'selling', 'shelf price', 'price retail', 'retail sar',
      'سعر البيع', 'سعر التجزئه', 'سعر المستهلك', 'السعر', 'سعر الحبه', 'سعر الوحده', 'سعر البيع للعميل', 'سعر الرف', 'البيع', 'سعر بيع', 'التجزئه', 'سعر المفرد', 'المفرد', 'بيع التجزئه'],
    qty: ['qty', 'quantity', 'on hand', 'qty on hand', 'stock', 'in stock', 'stock on hand', 'balance', 'available', 'current stock', 'الكميه', 'كميه', 'الرصيد', 'الرصيد الحالي', 'المتوفر', 'الكميه المتوفره', 'المخزون', 'رصيد المستودع', 'العدد', 'الموجود', 'الكميه الحاليه', 'رصيد المخزون', 'الكميه بالمخزن'],
    sold30: ['sold 30', 'sold 30 days', 'sold 30d', 'sales 30 days', 'sales 30d', 'last 30 days', 'monthly sales', 'sold this month', 'sales last month', 'units sold month', 'مبيعات 30', 'مبيعات 30 يوم', 'مبيعات اخر شهر', 'مبيعات الشهر', 'المباع خلال 30 يوم', 'مبيعات اخر 30 يوم', 'بيع الشهر', 'المباع اخر شهر', 'مبيعات شهر'],
    sold90: ['sold 90', 'sold 90 days', 'sold 90d', 'sales 90 days', 'sales 90d', 'last 90 days', 'quarter sales', 'sales 3 months', 'sold 3 months', 'مبيعات 90', 'مبيعات 90 يوم', 'مبيعات 3 شهور', 'مبيعات ثلاث شهور', 'مبيعات 3 اشهر', 'مبيعات اخر 3 اشهر', 'مبيعات اخر 3 شهور', 'المباع خلال 90 يوم', 'مبيعات الربع', 'المباع اخر 3 شهور'],
    lastSale: ['last sale', 'last sold', 'last sale date', 'date of last sale', 'last sold date', 'last movement', 'اخر بيع', 'تاريخ اخر بيع', 'اخر عمليه بيع', 'تاريخ اخر حركه', 'اخر حركه', 'تاريخ اخر مبيع', 'اخر مبيع'],
    supplier: ['supplier', 'vendor', 'supplier name', 'vendor name', 'distributor', 'المورد', 'مورد', 'اسم المورد', 'الموزع', 'الشركه الموردة', 'المورّد'],
    lead: ['lead time', 'lead', 'lead days', 'lead time days', 'supplier lead time', 'delivery days', 'days to deliver', 'مده التوريد', 'ايام التوريد', 'مده الوصول', 'مده التوصيل', 'زمن التوريد', 'التوريد', 'مده توريد المورد', 'ايام الوصول']
  };
  // Urdu headers, as Urdu-speaking shopkeepers in the Gulf write them in Excel or POS exports
  var SYN_UR = {
    sku: ['کوڈ', 'آئٹم کوڈ', 'پروڈکٹ کوڈ', 'بارکوڈ', 'کوڈ نمبر', 'آئٹم نمبر'],
    name: ['آئٹم', 'آئٹم کا نام', 'نام', 'پروڈکٹ', 'پروڈکٹ کا نام', 'تفصیل', 'سامان', 'مال کا نام'],
    cat: ['کیٹیگری', 'قسم', 'گروپ', 'شعبہ', 'سیکشن', 'زمرہ'],
    cost: ['لاگت', 'قیمت خرید', 'خرید', 'خریداری کی قیمت', 'خرید کی قیمت', 'ہول سیل قیمت', 'فی پیس لاگت', 'لاگت قیمت'],
    price: ['قیمت', 'قیمت فروخت', 'فروخت کی قیمت', 'ریٹیل قیمت', 'پرچون قیمت', 'فی پیس قیمت', 'ریٹ', 'سیل پرائس'],
    qty: ['مقدار', 'موجودہ مقدار', 'اسٹاک', 'موجودہ اسٹاک', 'بیلنس', 'دستیاب', 'دستیاب مقدار', 'گودام اسٹاک', 'موجود'],
    sold30: ['پچھلے مہینے کی فروخت', 'ماہانہ فروخت', 'مہینے کی فروخت', '30 دن کی فروخت', 'پچھلے 30 دن کی فروخت', 'اس مہینے کی فروخت', 'فروخت 30 دن'],
    sold90: ['3 ماہ کی فروخت', 'تین ماہ کی فروخت', '3 مہینے کی فروخت', '90 دن کی فروخت', 'پچھلے 3 ماہ کی فروخت', 'سہ ماہی فروخت', 'فروخت 90 دن'],
    lastSale: ['آخری فروخت', 'آخری فروخت کی تاریخ', 'آخری بکری', 'آخری حرکت', 'آخری حرکت کی تاریخ'],
    supplier: ['سپلائر', 'سپلائر کا نام', 'ڈسٹری بیوٹر', 'وینڈر'],
    lead: ['ڈیلیوری کا وقت', 'ڈیلیوری کی مدت', 'ڈیلیوری کے دن', 'سپلائی کا وقت', 'ترسیل کی مدت', 'لیڈ ٹائم', 'سپلائر ڈیلیوری']
  };
  Object.keys(SYN_UR).forEach(function (f) { SYN[f] = SYN[f].concat(SYN_UR[f]); });
  function bigrams(s) { var t = ' ' + s + ' ', g = {}; for (var i = 0; i < t.length - 1; i++) g[t.substr(i, 2)] = (g[t.substr(i, 2)] || 0) + 1; return g; }
  var GRAMS = {};
  function gramsOf(s) { return GRAMS[s] || (GRAMS[s] = bigrams(s)); }
  function dice(a, b) { var ga = gramsOf(a), gb = gramsOf(b), inter = 0, ta = 0, tb = 0, k; for (k in ga) { ta += ga[k]; if (gb[k]) inter += Math.min(ga[k], gb[k]); } for (k in gb) tb += gb[k]; return ta + tb ? 2 * inter / (ta + tb) : 0; }
  function window_(nh) {
    if (/(^| )(90|3 ?(شهور|اشهر|months?|ماہ|مہینے)|ثلاث ?(شهور|اشهر)|تین (ماہ|مہینے)|ربع|سہ ماہی|quarter|quarterly)( |$)/.test(nh) || /90/.test(nh)) return 90;
    if (/(^| )(30|شهر|الشهر|month|monthly|مہینے|مہینہ|ماہ|ماہانہ)( |$)/.test(nh) || /30/.test(nh)) return 30;
    return 0;
  }
  var SCORES = {}, SYNN = {};
  function synN(f) { return SYNN[f] || (SYNN[f] = SYN[f].map(function (x) { return DK.norm(x); })); }
  function scoreHeader(h, field) { var k = h + '\u0001' + field; return SCORES[k] !== undefined ? SCORES[k] : (SCORES[k] = scoreHeader_(h, field)); }
  function scoreHeader_(h, field) {
    var nh = DK.norm(h); if (!nh) return 0;
    var best = 0;
    synN(field).forEach(function (ns) {
      var sc;
      if (!ns) return;
      if (nh === ns) sc = 1;
      else if ((' ' + nh + ' ').indexOf(' ' + ns + ' ') >= 0) sc = 0.8 + 0.15 * ns.length / nh.length;
      else sc = dice(nh, ns) * 0.9;
      if (sc > best) best = sc;
    });
    var w = window_(nh), saleWord = /(بيع|مبيع|مباع|sold|sale|sales|فروخت|بکری)/.test(nh);
    // «قیمت فروخت» (selling price) holds the Urdu word for sales: it is a price, not a sales count
    var urPrice = /(قیمت|لاگت|خرید)/.test(nh);
    if (field === 'sold30') best = urPrice ? best * 0.3 : w === 90 ? best * 0.3 : (w === 30 && saleWord ? Math.max(best, 0.9) : best);
    if (field === 'sold90') best = urPrice ? best * 0.3 : w === 30 ? best * 0.3 : (w === 90 && saleWord ? Math.max(best, 0.9) : best);
    if ((field === 'price' || field === 'cost') && /(مبيعات|مباع|sold|sales|فروخت)/.test(nh) && !/(سعر|price|تكلف|cost|قیمت|لاگت|پرائس)/.test(nh)) best *= 0.3;
    if (field === 'price' && /(شراء|تكلف|كلف|جمل|cost|purchase|buy|wholesale|مورد|خرید|لاگت|ہول سیل)/.test(nh)) best *= 0.3;
    if (field === 'cost' && /(بيع|تجزئ|مستهلك|retail|sell|sale|فروخت|ریٹیل|پرچون|سیل)/.test(nh)) best *= 0.3;
    if (field === 'lastSale' && !/(اخر|last|تاريخ|date|اخری|تاریخ)/.test(nh)) best *= 0.5;
    if (field === 'supplier' && /(lead|delivery|days|مده|ايام|توريد|مدت|دن)/.test(nh)) best *= 0.3;
    if (field === 'name' && /(كود|رمز|code|sku|رقم|barcode|باركود|کوڈ|نمبر)/.test(nh)) best *= 0.3;
    if (field === 'qty' && /(مبيعات|مباع|sold|sales|فروخت|بکری)/.test(nh)) best *= 0.3;
    return Math.min(1, best);
  }
  var NUMERIC = { cost: 1, price: 1, qty: 1, sold30: 1, sold90: 1, lead: 1 };
  /** Maps file columns to the fields this tool needs. sensed = DK.sense(rows). Returns {map:{field:colIndex|null}, conf:{field:0..1}, score}. */
  /** Maps file columns to the fields this tool needs. sensed = {cols:[{i, name, type, role, filled, unique}]} (from prepare or DK.sense).
      Returns {map:{field:colIndex|null}, conf:{field:0..1}, score}. */
  function mapColumns(sensed) {
    var cols = (sensed.cols || []).filter(function (c) { return !c.blank; }), cand = [];
    cols.forEach(function (c) {
      FIELDS.forEach(function (f) {
        var sc = scoreHeader(c.name, f);
        if (c.naAll && !NUMERIC[f]) sc = 0;   // a column of N/A marks only is never a name, a category or a supplier
        if (NUMERIC[f] && c.type !== 'number' && c.type !== 'percent' && c.filled > 0 && !(c.numShare >= 0.5)) sc *= 0.35;
        if (f === 'lastSale' && c.type !== 'date' && c.type !== 'number' && c.filled > 0) sc *= 0.5;
        if (sc >= 0.5) cand.push({ c: c.i, f: f, s: sc });
      });
    });
    cand.sort(function (a, b) { return b.s - a.s || a.c - b.c; });
    var map = {}, conf = {}, used = {};
    FIELDS.forEach(function (f) { map[f] = null; conf[f] = 0; });
    cand.forEach(function (x) { if (map[x.f] === null && !used[x.c]) { map[x.f] = x.c; conf[x.f] = x.s; used[x.c] = 1; } });
    // fall back on what the values themselves show, for text fields only (a number is never guessed into a field)
    function free(pred) { return cols.filter(function (c) { return !used[c.i] && pred(c); })[0]; }
    if (map.name === null) { var nc = free(function (c) { return c.role === 'product' || c.role === 'id' || c.type === 'text'; }); if (nc) { map.name = nc.i; conf.name = 0.4; used[nc.i] = 1; } }
    if (map.cat === null) { var cc = free(function (c) { return c.role === 'category' || (c.type === 'category' && c.unique > 1 && c.unique < Math.max(3, c.filled * 0.6)); }); if (cc) { map.cat = cc.i; conf.cat = 0.4; used[cc.i] = 1; } }
    if (map.lastSale === null) { var dc = free(function (c) { return c.type === 'date'; }); if (dc) { map.lastSale = dc.i; conf.lastSale = 0.4; used[dc.i] = 1; } }
    var score = FIELDS.reduce(function (a, f) { return a + conf[f]; }, 0);
    return { map: map, conf: conf, score: score };
  }
  var TOTAL_ROW = /^(total|totals|grand total|sub ?total|اجمالي|الاجمالي|اجمالي عام|الاجمالي العام|المجموع|مجموع|الجمله|کل|کل میزان|ٹوٹل|گرینڈ ٹوٹل|مجموعی|میزان)( |:|$)/;
  function letter(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function text(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function isNumberCell(v) { var r = DK.readings(v); return !r.text; }
  // a date always holds a digit (a day or a year): text without one is not read for month names, cell by cell, which is slow on long files
  function isDateCell(v) { if (typeof v === 'number') return false; var t = String(v), lt = DK.latinDigits(t);
    // a cell with no letter is a date only in a full day/month/year shape (1.234,56 is a number: no need to try month names on it)
    if (!/[A-Za-z\u0600-\u06FF]/.test(lt) && !/^\s*\d{1,4}\s*[-\/.]\s*\d{1,2}\s*[-\/.]\s*\d{1,4}/.test(lt)) return false;
    if (!/^\s*[\d٠-٩۰-۹]{1,4}\s*[-\/.]/.test(t)) { if (!/(^|[^\d٠-٩۰-۹])([12][\d٠-٩۰-۹]{3}|[١٢][٠-٩]{3}|[۱۲][۰-۹]{3})([^\d٠-٩۰-۹]|$)/.test(t)) return false; if (DK.unitOf(t, 'sales').period !== 'calendar' && !hijriParts(t)) return false; } var r = DK.dateReadings(v); return !r.text || !!hijriParts(t); } // a Hijri date is a date (converted when the column is read)

  /** Reads one file's sheets: picks the sheet with the item list, finds the header (also below a title, across merged cells and a
      second header line), names every column and keeps every body row with its row number as in the file.
      sheets: [{name, rows:[[...]] with blank rows kept, start: index of the first row (0-based), merges:[{s:{r,c},e:{r,c}}]}].
      Returns {file, sheet, header, cols, body:[{cells, n}], above:[n], map, conf, score, sig}. */
  function prepare(fileName, sheets) {
    var best = null;
    (sheets || []).forEach(function (sh) {
      var P = prepSheet(sh); if (!P || !P.body.length) return;
      var M = mapColumns(P);
      if (!best || M.score > best.M.score) best = { P: P, M: M };
    });
    if (!best) return null;
    var P = best.P; P.file = fileName; P.map = best.M.map; P.conf = best.M.conf; P.score = best.M.score;
    return P;
  }
  /** The item tables of one sheet: each starts at a heading row that names an item column and a stock column (and one more field),
      after a blank row or a title line, so two branches stacked in one sheet are two tables. A heading repeated straight under rows
      of items is a repeated heading, not a new table. The tool only suggests: the buyer picks which tables to read.
      Returns [{from, to, title, sub}] (sub: the sheet cut to that table, true row numbers kept). */
  function blocksOf(sh) {
    var start = sh.start || 0, R = sh.rows || [];
    function blank(r) { if (!r) return true; for (var q = 0; q < r.length; q++) if (!isBlank(r[q])) return false; return true; }
    function heading(r) { var n = {}, sc = 0; (r || []).forEach(function (c) { var b = bestField(c); if (b && b.s >= 0.75 && !n[b.f]) { n[b.f] = 1; sc++; } }); return sc >= 3 && (n.name || n.sku) && n.qty; }
    function titleLike(r) { if (!r) return false; var f = r.filter(function (c) { return !isBlank(c); }); return f.length >= 1 && f.length <= 2 && f.every(function (c) { return typeof c === 'string' && !isNumberCell(c) && !isDateCell(c); }); }
    var heads = [], dataSince = false;
    for (var k = 0; k < R.length; k++) {
      if (blank(R[k])) continue;
      if (heading(R[k])) {
        if (!heads.length) { heads.push(k); dataSince = false; continue; }
        var gap = blank(R[k - 1]) || (titleLike(R[k - 1]) && (k < 2 || blank(R[k - 2]) || titleLike(R[k - 2]) || dataSince));
        if (dataSince && gap) { heads.push(k); dataSince = false; }
        continue;
      }
      if (heads.length) dataSince = true;
    }
    if (heads.length < 2) return [{ from: 0, to: R.length - 1, title: '', sub: sh, one: true }];
    var out = [];
    heads.forEach(function (h, i) {
      // the title: the title lines straight above the heading (the first table also takes the rows above it as usual)
      var from = h, t = [];
      if (i === 0) from = 0;
      else { var q = h - 1; while (q >= 0 && q >= h - 2 && !blank(R[q]) && titleLike(R[q])) { t.unshift(R[q].filter(function (c) { return !isBlank(c); }).map(text).join(' ')); q--; } from = q + 1; }
      if (i === 0) for (var a = 0; a < h; a++) if (!blank(R[a])) t.push(R[a].filter(function (c) { return !isBlank(c); }).map(text).join(' '));
      out.push({ from: from, title: t.join(' · ').slice(0, 80) });
    });
    out.forEach(function (b, i) { b.to = i + 1 < out.length ? out[i + 1].from - 1 : R.length - 1; b.sub = { name: sh.name, rows: R.slice(b.from, b.to + 1), start: start + b.from, merges: sh.merges }; });
    return out;
  }
  /** Every item table of a workbook, prepared: [{id, sheet, title, first, last, headerRow, rows, P}]. The table v4 would have picked
      (prepare) is always among them, so a file read before is never lost. */
  function prepareAll(fileName, sheets) {
    var out = [];
    (sheets || []).forEach(function (sh) {
      blocksOf(sh).forEach(function (b) {
        var P = prepSheet(b.sub); if (!P || !P.body.length) return;
        var M = mapColumns(P); if (b.one && M.score < 1 && (sheets || []).length > 1) { /* a sheet with no table of items */ }
        P.file = fileName; P.map = M.map; P.conf = M.conf; P.score = M.score;
        var named = ['name', 'qty'].every(function (f) { return M.map[f] !== null && M.map[f] !== undefined; });
        out.push({ sheet: sh.name, title: b.title, first: (b.sub.start || 0) + 1, last: P.body.length ? P.body[P.body.length - 1].n : P.headerRow, headerRow: P.headerRow, rows: P.body.length, P: P, items: named, one: !!b.one });
      });
    });
    var best = prepare(fileName, sheets);
    // only tables of items count; a sheet without one (notes, a summary) is listed as left out
    var tables = out.filter(function (x) { return x.items; });
    if (best && !tables.some(function (x) { return x.sheet === best.sheet && x.headerRow === best.headerRow; })) {
      var same = out.filter(function (x) { return x.sheet === best.sheet && x.headerRow === best.headerRow; })[0];
      tables.unshift(same || { sheet: best.sheet, title: best.title, first: best.headerRow, last: best.body.length ? best.body[best.body.length - 1].n : best.headerRow, headerRow: best.headerRow, rows: best.body.length, P: best, items: true });
    }
    var others = out.filter(function (x) { return tables.indexOf(x) < 0; });
    tables.forEach(function (x, i) { x.id = i; });
    return { tables: tables, others: others.map(function (x) { return { sheet: x.sheet, title: x.title, first: x.first, last: x.last, rows: x.rows }; }) };
  }
  var BEST = {};
  /** The field a header cell names best, {f, s}, or null for a blank, a number or a long text (cached: a file's header repeats). */
  function bestField(c) {
    if (typeof c !== 'string' || isBlank(c) || c.length > 60 || (c.match(/[\d٠-٩۰-۹]/g) || []).length >= 4) return null; // a heading has words, not a code or a date
    if (BEST[c] !== undefined) return BEST[c];
    if (isNumberCell(c)) return (BEST[c] = null);
    var top = 0, tf = null; FIELDS.forEach(function (f) { var x = scoreHeader(c, f); if (x > top) { top = x; tf = f; } });
    return (BEST[c] = tf ? { f: tf, s: top } : null);
  }
  function prepSheet(sh) {
    var start = sh.start || 0, rows = [];
    (sh.rows || []).forEach(function (r, k) { if (!r) return; for (var q = 0; q < r.length; q++) if (r[q] !== null && r[q] !== undefined && r[q] !== '' && !isBlank(r[q])) { rows.push({ cells: r, n: start + k + 1 }); return; } });
    if (!rows.length) return null;
    // merged cells (xlsx): every cell of a merged range in the first rows takes the range's value, so a header spread over two columns names both
    var byN = {}; rows.forEach(function (r) { byN[r.n] = r; });
    (sh.merges || []).forEach(function (m) {
      if (m.s.r > start + 30) return;
      var top = byN[m.s.r + 1], v = top ? top.cells[m.s.c] : null; if (isBlank(v)) return;
      for (var r = m.s.r; r <= m.e.r; r++) { var row = byN[r + 1]; if (!row) continue; for (var c = m.s.c; c <= m.e.c; c++) if (isBlank(row.cells[c])) { row.cells[c] = v; row.merged = true; } }
    });
    // the header: the row among the first 15 that names the most fields; else the first row that is mostly words
    var hi = -1, bestS = 0;
    for (var k = 0; k < Math.min(rows.length, 15); k++) {
      var named = {}, sc = 0;
      rows[k].cells.forEach(function (c) { var b = bestField(c); if (b && b.s >= 0.75 && !named[b.f]) { named[b.f] = 1; sc++; } });
      if (sc > bestS) { bestS = sc; hi = k; }
      if (bestS >= 3 && k >= hi + 2) break; // the header is found: the rows below it are data
    }
    if (bestS < 2) {
      hi = 0;
      for (var q = 0; q < Math.min(rows.length, 15); q++) { var f = rows[q].cells.filter(function (c) { return !isBlank(c); }); var tx = f.filter(function (c) { return !isNumberCell(c) && !isDateCell(c); }); if (f.length >= 2 && tx.length / f.length >= 0.6) { hi = q; break; } }
    }
    // a header written over two rows with merged cells: the upper row is the header, the chosen one is its second line
    if (hi > 0 && (sh.merges || []).some(function (m) { return m.s.r + 1 === rows[hi - 1].n && m.e.r + 1 >= rows[hi].n; })) { hi--; rows[hi].merged = true; }
    var width = rows.reduce(function (a, r) { return Math.max(a, r.cells.length); }, 0);
    var top = rows[hi].cells, sub = null, subRow = rows[hi + 1];
    // a second header line: words only, under a header with gaps or merged cells (e.g. «المبيعات» over «30 يوم» and «90 يوم»)
    if (subRow) {
      var sf = subRow.cells.filter(function (c) { return !isBlank(c); });
      var gap = false; for (var g = 0; g < width; g++) if (!isBlank(subRow.cells[g]) && (isBlank(top[g]) || rows[hi].merged)) gap = true;
      if (sf.length && sf.every(function (c) { return !isNumberCell(c) && !isDateCell(c); }) && (gap || subRow.merged)) sub = subRow.cells;
    }
    var header = [], carry = '';
    for (var c = 0; c < width; c++) {
      var t0 = text(top[c]), s0 = sub ? text(sub[c]) : '';
      if (t0) carry = t0; else if (sub && s0 && carry && !rows[hi].merged) t0 = carry; // CSV has no merge record: an empty cell above a sub-header takes the label on its right-to-left start
      header.push(s0 && s0 !== t0 ? (t0 ? t0 + ' ' + s0 : s0) : t0);
    }
    var bodyFrom = hi + (sub ? 2 : 1), above = rows.slice(0, hi).map(function (r) { return r.n; });
    var body = rows.slice(bodyFrom).map(function (r) { return { cells: r.cells, n: r.n }; });
    var raw = { top: top.map(text), sub: sub ? sub.map(text) : null };
    var cols = header.map(function (name, ci) {
      var vals = [], set = {}, nN = 0, nD = 0;
      for (var k2 = 0; k2 < body.length && vals.length < 160; k2++) { var v = body[k2].cells[ci]; if (!isBlank(v)) vals.push(v); }
      // v5.1: missing-value marks («N/A», «-», «لا يوجد») don't decide a column's type: a sales column with some N/A is still a number column
      var nNA = 0; vals.forEach(function (v) { if (NA_MARK.test(String(v))) { nNA++; return; } set[String(v)] = 1; if (isDateCell(v)) nD++; else if (isNumberCell(v)) nN++; });
      var n = (vals.length - nNA) || 1, unique = Object.keys(set).length, type = 'text';
      if (nD / n >= 0.8) type = 'date'; else if (nN / n >= 0.8) type = 'number'; else if (unique <= Math.max(12, n * 0.5)) type = 'category';
      var role = DK.roleOf(name);
      if ((type === 'text' || type === 'category') && !role && unique === n && n > 5) role = 'id';
      return { i: ci, letter: letter(ci), name: name || '', type: type, role: role, filled: vals.length, unique: unique, numShare: nN / n, naAll: vals.length > 0 && nNA === vals.length, blank: !name && !vals.length };
    });
    // the same heading twice: kept apart, named with their column letters
    var seen = {};
    cols.forEach(function (c) { var k3 = DK.norm(c.name); if (!k3) return; (seen[k3] = seen[k3] || []).push(c.i); });
    cols.forEach(function (c) { var g = seen[DK.norm(c.name)]; c.twins = g && g.length > 1 ? g.filter(function (x) { return x !== c.i; }) : []; });
    var sig = header.map(function (h) { return DK.norm(h); }).join('|');
    // what the title rows above the header say (a report title, «مبيعات 2026», «آخر 30 يوماً وآخر 90 يوماً»): used only to settle
    // a sales period or a month's year that the title states, and always said in the read check
    var title = rows.slice(0, hi).map(function (r) { return r.cells.filter(function (c) { return !isBlank(c); }).map(text).join(' '); }).filter(Boolean).join(' · ');
    return { sheet: sh.name, header: header, raw: raw, cols: cols, body: body, above: above, headerRow: rows[hi].n, subRow: sub ? subRow.n : null, sig: sig, title: title, ctx: titleCtx(title) };
  }

  /* ---------- sales by calendar month ---------- */
  var SALE_WORD = /(بيع|مبيع|مباع|sold|sale|sales|فروخت|بکری|بكري)/i;
  // number columns that are plainly not sales (asked about only when nothing else could be)
  var NOT_SALES = /(vat|tax|ضريب|weight|وزن|\bkg\b|\bmin\b|\bmax\b|حد |reorder|اعاده الطلب|barcode|باركود|\bcode\b|كود|رمز|serial|phone|هاتف|جوال|%|نسبه|percent|discount|خصم|\byear\b|سنه|\bid\b|رقم|ٹیکس|وزن|بارکوڈ|کوڈ)/;
  function firstVal(c, P) { for (var k = 0; k < P.body.length && k < 40; k++) { var v = P.body[k].cells[c.i]; if (!isBlank(v)) return String(v).slice(0, 16); } return ''; }
  /** What a title above the table states: {text, sales (it names sales), year (the one year it names, or null), windows (rolling
      periods in days it names: «آخر 30 يوماً وآخر 90 يوماً», "last 30 and 90 days", "30/90 days")}. */
  /** v5.1: the file's report date written above the table («تاريخ التقرير 2026-12-20», "As of 20/12/2026", «حتى 20 ديسمبر 2026»):
      {iso, raw} only when one date reads one way (a day above 12, a four-digit year first, or a month name); two dates joined by
      «إلى/حتى/to/–» give the later. A d/m that could be m/d is not proposed. */
  var MON_N = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
  function titleDate(raw) {
    var t = DK.latinDigits(String(raw || '')), found = [], m, re1 = /(?:^|[^\d])(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/g, re2 = /(?:^|[^\d])(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?!\d)/g,
      re3 = /(?:^|[^\d])(\d{1,2})\s+([A-Za-z]{3,9}|[\u0600-\u06FF]{4,7})\s*,?\s*(\d{4})(?!\d)/g;
    var ok = function (y, mo, d) { return y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate(); };
    while ((m = re1.exec(t))) if (ok(+m[1], +m[2], +m[3])) found.push({ y: +m[1], mo: +m[2], d: +m[3], at: m.index, raw: m[0].replace(/^\D/, '') });
    while ((m = re2.exec(t))) { var a = +m[1], b = +m[2], y = +m[3]; if (a > 12 && ok(y, b, a)) found.push({ y: y, mo: b, d: a, at: m.index, raw: m[0].replace(/^\D/, ''), ord: 'dm' }); else if (b > 12 && ok(y, a, b)) found.push({ y: y, mo: a, d: b, at: m.index, raw: m[0].replace(/^\D/, ''), ord: 'md' }); else if (a === b && ok(y, a, a)) found.push({ y: y, mo: a, d: a, at: m.index, raw: m[0].replace(/^\D/, '') }); else if (ok(y, b, a)) found.push({ y: y, mo: b, d: a, at: m.index, raw: m[0].replace(/^\D/, ''), two: true, a: a, b: b }); }
    // a date that reads two ways takes the order another date in the same title settles («من 01/09/2026 إلى 30/11/2026»)
    var ords = {}; found.forEach(function (f) { if (f.ord) ords[f.ord] = 1; }); var ordK = Object.keys(ords);
    if (ordK.length === 1) found.forEach(function (f) { if (f.two) { if (ordK[0] === 'md') { f.mo = f.a; f.d = f.b; } f.two = false; } });
    while ((m = re3.exec(t))) { var mn = MON_N[m[2].toLowerCase()]; if (mn && ok(+m[3], mn, +m[1])) found.push({ y: +m[3], mo: mn, d: +m[1], at: m.index, raw: m[0].replace(/^\D/, '') }); }
    if (!found.length || found.some(function (f) { return f.two; })) return null;
    // v5.2 (quality): a date after «since / from / من / منذ / ابتداءً من / starting» is where a period starts, never the report date
    var START = /(?:since|from|starting(?:\s+on)?|beginning|effective|من|منذ|ابتداء(?:ً|ا)?\s+من|بدء(?:ً|ا)?\s+من|اعتبار(?:ً|ا)?\s+من|بداي[ةه]|سے|شروع)\s*(?:the\s+|تاريخ\s+|يوم\s+)?[:\-–]?\s*$/i;
    found.forEach(function (f) { f.start = START.test(t.slice(Math.max(0, f.at - 24), f.at + (/^\D/.test(t.slice(f.at, f.at + 1)) ? 1 : 0))); });
    var iso = function (f) { return f.y + '-' + (f.mo < 10 ? '0' : '') + f.mo + '-' + (f.d < 10 ? '0' : '') + f.d; };
    var uniq = {}; found.forEach(function (f) { uniq[iso(f)] = f; }); var ks = Object.keys(uniq).sort();
    if (ks.length === 1) return uniq[ks[0]].start ? null : { iso: ks[0], raw: uniq[ks[0]].raw.trim() };
    if (ks.length === 2) { var f0 = found.slice().sort(function (x, y) { return x.at - y.at; }), mid = t.slice(f0[0].at + f0[0].raw.length + 1, f0[1].at + 1);
      if (/(?:إلى|الى|حتى|لغاية|to|until|till|through|[-–—~])/i.test(mid)) return { iso: ks[1], raw: uniq[ks[1]].raw.trim() }; }
    return null;
  }
  function titleCtx(t) {
    var raw = DK.latinDigits(String(t || '')), ys = {};
    (raw.match(/(?:^|\D)(20\d{2})(?!\d)/g) || []).forEach(function (m) { ys[m.replace(/\D/g, '')] = 1; });
    var yl = Object.keys(ys);
    return { text: raw.slice(0, 90), sales: !!raw && (SALE_WORD.test(raw) || SALE_WORD.test(DK.norm(raw))), year: yl.length === 1 ? +yl[0] : null, windows: titleWindows(raw), date: titleDate(raw) };
  }
  /** Rolling periods a title names: numbers joined by «و», "and", "/" or "last", followed by a word for days. */
  function titleWindows(raw) {
    var s = String(raw || '').toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[()\[\]«»"“”:،,؛;.]/g, ' ');
    var tok = s.split(/[\s\/&+\-–—]+/).filter(Boolean), out = [], run = [];
    var CONN = /^(و|and|or|او|اور|آخر|اخر|وآخر|واخر|وال|last|past|the|پچھلے|خلال|for|over|عن|في|من|و?لمده)$/, DAYW = /^و?(يوم|يوما|ايام|أيام|days?|d|دن|دنوں)$/;
    tok.forEach(function (w) {
      var att = w.match(/^(\d{1,3})(يوم|يوما|ايام|أيام|days?|d)$/);
      if (att) { run.push(+att[1]); out = out.concat(run); run = []; }
      else if (/^\d{1,3}$/.test(w)) run.push(+w);
      else if (DAYW.test(w)) { out = out.concat(run); run = []; }
      else if (!CONN.test(w)) run = [];
    });
    return out.filter(function (d, i) { return d >= 1 && d <= 365 && out.indexOf(d) === i; }).sort(function (a, b) { return a - b; });
  }
  /** The month a heading names when the heading is a month and nothing else («سبتمبر», "Sep", "Sep 2026", "2026-09"), else null. */
  function bareMonth(raw) {
    var rest = raw.replace(/(?:^|\D)20\d{2}(?!\d)/g, ' ').replace(/[()\[\]«»"“”:،,؛;.\-–\/_]/g, ' ').replace(/(^|\s)(شهر|month|مہینہ|ماه)(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!rest || /\d/.test(rest) || rest.split(' ').length > 2) return null;
    var u = DK.unitOf(rest, 'sales');
    if (u.period !== 'calendar' || !u.month) return null;
    var key = rest.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    if (key !== u.month) return null;
    var d = DK.dateReadings('15 ' + u.month + ' 2001'); return d.fixed ? d.fixed.getMonth() + 1 : null;
  }
  /** {m, y|null} when a heading names one calendar month of sales («مبيعات يناير», "Mar sales", "Sales 2026-11", "مبيعات نوفمبر 2026"), else null.
      ctx (titleCtx of the rows above the header): under a title that names sales («مبيعات 2026», "Sales 2026"), a heading that is only a
      month («سبتمبر», "Sep") is a month of sales too, and a month without its own year takes the one year the title names. */
  function MO(m, y, t) { var o = { m: m, y: y }; if (t) o.title = true; return o; }
  function monthOf(name, ctx) {
    var raw = DK.latinDigits(String(name || '')), nh = DK.norm(name), byTitle = !!(ctx && ctx.sales);
    var worded = SALE_WORD.test(raw) || SALE_WORD.test(nh), bare = !worded && byTitle ? bareMonth(raw) : null;
    var iso0 = raw.match(/^\s*(20\d{2})\s*[-\/.]\s*(\d{1,2})\s*$/);
    if (!worded && !bare && !(byTitle && iso0)) return null;
    var iso = raw.match(/(?:^|\D)(20\d{2})\s*[-\/.]\s*(\d{1,2})(?!\d)/), mY = raw.match(/(?:^|\D)(\d{1,2})\s*[-\/.]\s*(20\d{2})(?!\d)/);
    if (iso && +iso[2] >= 1 && +iso[2] <= 12) return MO(+iso[2], +iso[1], !worded);
    if (mY && +mY[1] >= 1 && +mY[1] <= 12) return MO(+mY[1], +mY[2], !worded);
    var m = bare;
    if (!m) {
      if (!worded) return null;
      var u = DK.unitOf(name, 'sales'); if (u.period !== 'calendar' || !u.month) return null;
      var d = DK.dateReadings('15 ' + u.month + ' 2001'); if (!d.fixed) return null;
      m = d.fixed.getMonth() + 1;
    }
    var yy = raw.match(/(?:^|\D)(20\d{2})(?!\d)/);
    return MO(m, yy ? +yy[1] : byTitle && ctx.year ? ctx.year : null, !worded || (!yy && byTitle && !!ctx.year));
  }
  function mIdx(y, m) { return y * 12 + m - 1; }
  var PERIOD_OPTS = ['30', '60', '90', 'days', 'month'];
  /** The n complete months before today's month, newest first, as 'mYYYY-MM' (the buyer's pick for «one named month»). */
  function lastMonths(today, n) { var A = mIdx(today.getFullYear(), today.getMonth() + 1), o = []; for (var k = 1; k <= n; k++) { var B = A - k; o.push('m' + Math.floor(B / 12) + '-' + String(B % 12 + 1).padStart(2, '0')); } return o; }
  function mStart(A) { return new Date(Math.floor(A / 12), A % 12, 1, 12); }
  function mDays(A) { return new Date(Math.floor(A / 12), A % 12 + 1, 0, 12).getDate(); }
  /** How month columns may stand for the 30- and 90-day sales. They are used only when the latest complete month (the month before
      today's) is among them: then 30-day sales = that month (its own day count) and 90-day sales = it and the one or two complete
      months before it, joined without a gap (their day count, e.g. 91). With the year in every heading this is exact and only said;
      without it the reading is asked; months that end earlier are asked to be left out. Returns {use, run, w30, w90, read, cur, ...}. */
  function monthPlan(cols, today, tag, ans, out, many, ctxText) {
    var y0 = today.getFullYear(), m0 = today.getMonth() + 1, M0 = mIdx(y0, m0), L = M0 - 1, by = {}, assumed = false, key = tag + 'mo', a = ans.months && ans.months[key];
    cols.forEach(function (x) { var A = x.y !== null ? mIdx(x.y, x.m) : mIdx(x.m <= m0 ? y0 : y0 - 1, x.m); if (x.y === null) assumed = true; if (by[A] === undefined) by[A] = x; else out.notes.push({ kind: 'monthTwice', column: x.name }); x.A = A; });
    var latest = Math.max.apply(null, Object.keys(by).map(Number)), run = 0; while (run < 3 && by[L - run]) run++;
    var names = cols.map(function (x) { return x.name; }), P = { use: false, key: key, names: names, latest: latest, L: L, M0: M0, run: run, assumed: assumed };
    if (!run) {
      // the latest complete month is not in the file: these months can't stand for the last 30 or 90 days
      if (a === 'off') { out.notes.push({ kind: 'monthsOff', columns: names, latest: latest, stale: true }); return P; }
      out.asks.push({ kind: 'months', key: key, stale: true, column: names.join('، ') + many, names: names, latest: iso(mStart(latest)), L: iso(mStart(L)), options: ['mo-off'] });
      return P;
    }
    P.w30 = mDays(L); P.w90 = 0; for (var q = 0; q < run; q++) P.w90 += mDays(L - q);
    P.from = iso(mStart(L - run + 1)); P.to = iso(mStart(L)); P.cur = by[M0] ? by[M0] : null;
    if (assumed && a !== 'yes') {
      if (a === 'off') { out.notes.push({ kind: 'monthsOff', columns: names, latest: latest }); return P; }
      out.asks.push({ kind: 'months', key: key, stale: false, column: names.join('، ') + many, names: names, L: P.to, from: P.from, run: run, w30: P.w30, w90: P.w90, options: ['mo-yes', 'mo-off'] });
      return P;
    }
    P.use = true; P.read = [];
    for (var k = 0; k < run; k++) P.read.push({ A: L - k, ci: by[L - k].ci });
    if (P.cur) P.read.push({ A: M0, ci: P.cur.ci });
    var byT = cols.some(function (x) { return x.title; });
    out.months.push({ key: key, names: names, run: run, from: P.from, to: P.to, w30: P.w30, w90: P.w90, cur: P.cur ? P.cur.name : null, by: assumed || cols.some(function (x) { return x.buyer; }) ? 'buyer' : byT ? 'title' : 'header', title: byT ? ctxText : '',
      left: cols.filter(function (x) { return !P.read.some(function (r) { return r.ci === x.ci; }); }).map(function (x) { return x.name; }) });
    return P;
  }
  /** One item's sales from the month columns: 30-day = the latest complete month, 90-day = the run of complete months; the age of the
      last sale from the months: no sale in this month and the months before it proves an age only when this month is in the file. */
  function monthItem(it, MP, V, k, r, CI, today) {
    var L = MP.L, vL = V['m' + L][k];
    it.sold30 = vL; if (vL === null && !isBlank(r.cells[CI['m' + L]])) it.raw.sold30 = String(r.cells[CI['m' + L]]);
    if (MP.run >= 2) {
      var sum = 0;
      for (var q = 0; q < MP.run; q++) { var v = V['m' + (L - q)][k]; if (v === null) { sum = null; var c0 = r.cells[CI['m' + (L - q)]]; if (!isBlank(c0) && it.raw.sold90 === undefined) it.raw.sold90 = String(c0); } else if (sum !== null) sum += v; }
      it.sold90 = sum;
    } else it.sold90 = null;
    it.salesAge = 'months'; it.ageMin = null; it.ageMax = null;
    var seq = [];
    if (MP.cur) seq.push(MP.M0);
    for (var j = 0; j < MP.run; j++) seq.push(L - j);
    var vals = seq.map(function (A) { return V['m' + A][k]; });
    // the latest month with a sale: the last sale is at most that many days ago (from the month's first day)
    for (var x = 0; x < seq.length; x++) { if (vals[x] === null) break; if (vals[x] > 0) { it.ageMax = daysBetween(mStart(seq[x]), today); break; } }
    if (MP.cur) {
      var e = null; for (var z = 0; z < seq.length; z++) { if (vals[z] === null || vals[z] > 0) break; e = seq[z]; }
      if (e !== null) it.ageMin = daysBetween(mStart(e), today) + 1;
    }
  }
  function firstNum(vals) { for (var q = 0; q < vals.length; q++) if (vals[q] !== null && vals[q] !== undefined) return vals[q]; return null; }

  /* ---------- Hijri dates (Umm al-Qura), until the kit's date reader converts them itself ---------- */
  var HMONTHS = [['محرم', 'muharram'], ['صفر', 'safar'], ['ربيع الاول', 'ربيع اول', 'rabi al awwal', 'rabi i', 'rabi ul awwal'], ['ربيع الثاني', 'ربيع الاخر', 'ربيع ثاني', 'rabi al thani', 'rabi ii', 'rabi al akhir', 'rabi us sani'],
    ['جمادي الاولي', 'جمادي الاول', 'جمادى الأولى', 'jumada al ula', 'jumada i', 'jumada al awwal'], ['جمادي الاخره', 'جمادي الثانيه', 'جمادى الآخرة', 'جمادى الثانية', 'jumada al akhirah', 'jumada ii', 'jumada al thani'],
    ['رجب', 'rajab'], ['شعبان', 'shaban', 'shaaban'], ['رمضان', 'ramadan', 'ramazan'], ['شوال', 'shawwal'], ['ذو القعده', 'ذي القعده', 'ذو القعدة', 'ذي القعدة', 'dhu al qadah', 'dhul qadah', 'zul qadah', 'dhu al qidah'],
    ['ذو الحجه', 'ذي الحجه', 'ذو الحجة', 'ذي الحجة', 'dhu al hijjah', 'dhul hijjah', 'zul hijjah']];
  var HMN = {}; HMONTHS.forEach(function (forms, i) { forms.forEach(function (f) { HMN[DK.norm(f.replace(/[-']/g, ' '))] = i + 1; }); });
  var HFMT, HYEAR = {};
  function hijriFmt() {
    if (HFMT !== undefined) return HFMT;
    try { var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' }); HFMT = /umalqura/.test(f.resolvedOptions().calendar) ? f : null; } catch (e) { HFMT = null; }
    return HFMT;
  }
  /** One Hijri year as {m*100+d: Date}, from the platform's Umm al-Qura calendar (null when the platform has none). */
  function hijriYear(hy) {
    if (HYEAR[hy] !== undefined) return HYEAR[hy];
    var f = hijriFmt(); if (!f || hy < 1343 || hy > 1500) return (HYEAR[hy] = null);
    var gy = Math.floor(622.5 + (hy - 1) * 0.970229), map = {}, n = 0;
    for (var t = Date.UTC(gy - 1, 0, 1); t < Date.UTC(gy + 2, 0, 1); t += DAY) {
      var y = 0, m = 0, d = 0; f.formatToParts(new Date(t)).forEach(function (p) { if (p.type === 'year') y = +p.value; else if (p.type === 'month') m = +p.value; else if (p.type === 'day') d = +p.value; }); // numreader-ok: the calendar's own Latin digits
      if (y === hy) { var g = new Date(t); map[m * 100 + d] = new Date(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate(), 12); n++; }
    }
    return (HYEAR[hy] = n > 300 ? map : null);
  }
  /** A cell as a Hijri date's parts: {y, m, d} (year first or a month name), {y, a, b} (day and month in an order the column settles), or null. */
  function hijriParts(v) {
    if (typeof v !== 'string') return null;
    var s = DK.latinDigits(v).replace(/[\u200e\u200f\u061c]/g, '').replace(/\s*(هـ|ه|هجري|هجريه|هجرية|h|ah|a\.h)\.?\s*$/i, '').trim(), m;
    if ((m = s.match(/^(1[34]\d{2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{1,2})$/))) return { y: +m[1], m: +m[2], d: +m[3] };
    if ((m = s.match(/^(\d{1,2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(1[34]\d{2})$/))) return { y: +m[3], a: +m[1], b: +m[2] };
    if ((m = s.match(/^(\d{1,2})\s+(.+?)\s+(1[34]\d{2})$/))) { var mo = HMN[DK.norm(m[2].replace(/[-']/g, ' '))]; if (mo) return { y: +m[3], m: mo, d: +m[1] }; }
    return null;
  }
  /** A last-sale column's Hijri cells converted: {values:[Date|null], is:[bool], converted, left, ex:{raw, date}, ask:{raw, dmy, mdy}|null}. */
  function hijriColumn(cells, order) {
    var ps = cells.map(hijriParts), votes = { dmy: 0, mdy: 0 }, open = null;
    ps.forEach(function (p, k) { if (!p || p.m) return; if (p.a > 12 && p.b <= 12) votes.dmy++; else if (p.b > 12 && p.a <= 12) votes.mdy++; else if (p.a <= 12 && p.b <= 12 && p.a !== p.b && open === null) open = k; });
    var ord = order || (votes.dmy && !votes.mdy ? 'dmy' : votes.mdy && !votes.dmy ? 'mdy' : null);
    if (votes.dmy && votes.mdy && !order) ord = 'mix';
    function conv(p, o) { if (!p) return null; var m = p.m || (o === 'dmy' ? p.b : o === 'mdy' ? p.a : p.a === p.b ? p.a : null), d = p.m ? p.d : (o === 'dmy' ? p.a : o === 'mdy' ? p.b : p.a === p.b ? p.b : null); if (!m || !d) return null; var Y = hijriYear(p.y); return Y && Y[m * 100 + d] || null; }
    var out = { values: [], is: ps.map(function (p) { return !!p; }), converted: 0, left: 0, ex: null, ask: null };
    ps.forEach(function (p, k) { var d = ord === 'mix' ? null : conv(p, ord); out.values.push(d); if (d) { out.converted++; if (!out.ex) out.ex = { raw: String(cells[k]).trim(), date: d }; } else if (p) out.left++; });
    if (!ord && open !== null) { var a = conv(ps[open], 'dmy'), b = conv(ps[open], 'mdy'); if (a && b) out.ask = { raw: String(cells[open]).trim(), dmy: a, mdy: b }; }
    if (out.ask) { out.values = out.values.map(function (d, k) { return ps[k] && !ps[k].m && ps[k].a !== ps[k].b && ps[k].a <= 12 && ps[k].b <= 12 ? null : d; }); out.converted = out.values.filter(Boolean).length; out.left = 0; }
    return out;
  }

  /** Reads the mapped columns of one prepared file with the kit's shared readers. ans = {style:{key:'dot'|'comma'}, order:{key:'dmy'|'mdy'},
      scaleOff:{key:true}, manual:{field:true}}; opts = {asOf, branch, idx, memory:{sup:{code:name}}}.
      Returns {items, skipped:[{n, kind, text}], asks, conflicts, hijri, scales, blocks, notes}. Nothing here guesses: a value open to two
      readings is asked, a column mixing two styles is refused, text in a number cell stays text (a missing value, never 0). */
  function build(P, map, ans, opts) {
    ans = ans || {}; opts = opts || {};
    var today = dayOf(opts.asOf), fi = opts.idx || 0, tag = 'f' + fi + ':';
    var out = { items: [], skipped: [], asks: [], conflicts: [], hijri: [], scales: [], blocks: [], notes: [], units: [], months: [], periods: [] };
    function cell(r, f) { return map[f] === null || map[f] === undefined ? null : r.cells[map[f]]; }
    // 1. which body rows are items
    var top = P.raw.top.map(function (h) { return h.toLowerCase(); }), sub = P.raw.sub ? P.raw.sub.map(function (h) { return h.toLowerCase(); }) : null;
    var TOTAL_HINT = /total|اجمال|إجمال|الإجمالي|مجموع|جمل|کل|ٹوٹل|میزان/i;
    function isTotal(v) { return !!v && TOTAL_HINT.test(v) && TOTAL_ROW.test(DK.norm(v)); }
    var itemRows = [], block = null, prevN = P.subRow || P.headerRow, prevTotal = false;
    // words only, and none a missing-value mark (an item row of «N/A» after a blank row is still an item row)
    var NA = /^(n\/?a|-+|—|–|\?|غير متوفر|غير موجود|لا يوجد|nil|none|null|نہیں|دستیاب نہیں)$/i;
    function wordsOnly(r) { var f = r.cells.filter(function (v) { return !isBlank(v); }); return f.length && f.every(function (v) { return typeof v === 'string' && !NA.test(v.trim()) && !isNumberCell(v) && !isDateCell(v); }) ? f.length : 0; }
    P.body.forEach(function (r, j) {
      // a second table under the list (a summary by category, a signature block): from its header-like first row to the end of the
      // sheet, outside the list and said once. It starts after a blank row or a total row, with a row of words only
      if (block) { out.skipped.push({ n: r.n, kind: 'block' }); return; }
      var filled = 0, same = 0, gap = r.n - prevN > 1 || prevTotal;
      prevN = r.n; prevTotal = false;
      r.cells.forEach(function (v, c) { if (isBlank(v)) return; filled++; if (typeof v !== 'string') return; var nv = v.trim().toLowerCase(); if (nv && (nv === top[c] || (sub && nv === sub[c]))) same++; });
      if (filled >= 2 && same >= Math.max(2, filled * 0.5)) { out.skipped.push({ n: r.n, kind: 'repeat' }); return; }
      var w = gap && itemRows.length ? wordsOnly(r) : 0, nx = P.body[j + 1];
      if (w >= 2 || (w === 1 && nx && nx.n === r.n + 1 && wordsOnly(nx) >= 2)) {
        block = r.n; out.skipped.push({ n: r.n, kind: 'block', text: text(r.cells.filter(function (v) { return !isBlank(v); })[0]) }); return;
      }
      var nm = text(cell(r, 'name')), sk = text(cell(r, 'sku')), first = '';
      if (!nm) for (var c = 0; c < r.cells.length; c++) if (!isBlank(r.cells[c]) && !isNumberCell(r.cells[c])) { first = text(r.cells[c]); break; }
      if (isTotal(nm) || isTotal(sk) || (!nm && isTotal(first))) { out.skipped.push({ n: r.n, kind: 'total', text: nm || sk || first }); prevTotal = true; return; }
      if (!nm) { out.skipped.push({ n: r.n, kind: 'noname', text: first || sk }); return; }
      itemRows.push(r);
    });
    // 2. the same heading twice on a mapped field with different values: the buyer picks the column before any figure
    FIELDS.forEach(function (f) {
      var ci = map[f]; if (ci === null || ci === undefined || (ans.manual && ans.manual[f])) return;
      var col = P.cols[ci]; if (!col || !col.twins.length) return;
      col.twins.forEach(function (tw) {
        var differ = itemRows.some(function (r) { return text(r.cells[ci]) !== text(r.cells[tw]); });
        if (differ) out.blocks.push({ kind: 'twin', field: f, column: col.name, a: col.letter, b: P.cols[tw].letter, file: P.file });
        else out.notes.push({ kind: 'twinSame', column: col.name, a: col.letter, b: P.cols[tw].letter });
      });
    });
    // 3. sales columns: a figure enters the rate only for the period its heading states or the buyer confirms (DK.unitGate);
    //    a column named after a calendar month («مبيعات يناير», "Mar sales", "Sales 2026-11") is never a rolling 30/90-day window
    var U = ans.unit || {}, many = opts.many ? ' · ' + P.file : '';
    var eff = {}; FIELDS.forEach(function (f) { eff[f] = map[f]; });
    var monthCols = [], used = {};
    FIELDS.forEach(function (f) { if (map[f] !== null && map[f] !== undefined) used[map[f]] = f; });
    P.cols.forEach(function (c) {
      if (c.blank || (used[c.i] && used[c.i] !== 'sold30' && used[c.i] !== 'sold90')) return;
      var bm = /^m(\d{4})-(\d{2})$/.exec(U[tag + 'u' + c.i] || ''); // the buyer named the month this column covers
      if (bm) { monthCols.push({ ci: c.i, name: c.name, m: +bm[2], y: +bm[1], title: false, buyer: true }); return; }
      var mo = monthOf(c.name, P.ctx); if (mo) monthCols.push({ ci: c.i, name: c.name, m: mo.m, y: mo.y, title: mo.title });
    });
    var isMonth = {}; monthCols.forEach(function (x) { isMonth[x.ci] = 1; });
    var rolling = [], cand = [];
    P.cols.forEach(function (c) {
      if (c.blank || used[c.i] || isMonth[c.i] || !c.filled || c.numShare > 0) return;
      if (Math.max(scoreHeader(c.name, 'sold30'), scoreHeader(c.name, 'sold90')) < 0.5) return;
      var vals = itemRows.map(function (r) { return r.cells[c.i]; }).filter(function (v) { return !isBlank(v); });
      if (!vals.length || !vals.every(function (v) { return NA_MARK.test(String(v)); })) return;
      out.notes.push({ kind: 'salesUnread', column: c.name + many, rows: vals.length, ex: String(vals[0]).trim().slice(0, 12), file: P.file });
    });
    ['sold30', 'sold90'].forEach(function (f) {
      var ci = map[f]; if (ci === null || ci === undefined) return;
      eff[f] = null; if (isMonth[ci]) return;
      cand.push({ f: f, ci: ci, col: P.cols[ci], key: tag + 'u' + ci });
    });
    // number columns the mapping didn't use: when the file has no sales column, they are named to the buyer and asked about
    // (is it sales, and of which period?), never passed over with «your file has no sales columns»
    var headerSales = cand.length, spare = headerSales ? [] : P.cols.filter(function (c) {
      if (c.blank || used[c.i] || isMonth[c.i] || !(c.type === 'number' || c.numShare >= 0.5) || !c.filled) return false;
      var nh = DK.norm(c.name), b = bestField(c.name);
      if (b && b.s >= 0.75 && b.f !== 'sold30' && b.f !== 'sold90') return false;
      return !NOT_SALES.test(nh) && !NOT_SALES.test(String(c.name).toLowerCase());
    });
    var moOff = !monthCols.length || (ans.months && ans.months[tag + 'mo'] === 'off');
    if (moOff) spare.forEach(function (c) { var a = U[tag + 'u' + c.i]; if (/^\d{1,3}$/.test(a || '') || a === 'month') cand.push({ f: null, ci: c.i, col: c, key: tag + 'u' + c.i, picked: true }); });
    var stated = [], open = [];
    cand.forEach(function (c) {
      var a = U[c.key];
      if (/^\d{1,3}$/.test(a || '') && +a >= 1 && +a <= 366) { c.days = +a; c.by = ans.unitFrom && ans.unitFrom[c.key] || 'buyer'; return; }
      // «one named month»: which month is asked next, then the column is read as that month (the month rules decide)
      if (a === 'month') { c.ask = { kind: 'pickMonth', key: c.key, column: c.col.name, options: lastMonths(today, 12) }; c.pick = true; return; }
      var g = DK.unitGate(c.key, c.col.name, 'sales', U);
      if (g.ask) { c.ask = Object.assign({}, g.ask, { options: PERIOD_OPTS }); open.push(c); return; }
      if (g.period.period !== 'rolling' || !g.period.days) { c.month = true; return; }
      c.days = g.period.days; c.by = 'header'; stated.push(c.days);
    });
    // a period the title above the table states («آخر 30 يوماً وآخر 90 يوماً», "last 30 and 90 days"): taken from the title and said
    // in the read check. Only when the title names exactly as many periods as there are open columns, and no heading hints otherwise
    var TW = (P.ctx && P.ctx.windows) || [], tw = TW.filter(function (d) { return stated.indexOf(d) < 0; });
    if (open.length && tw.length) {
      var hint = function (c) { var w = window_(DK.norm(c.col.name)); return w && TW.indexOf(w) >= 0 ? w : 0; };
      var so = open.slice().sort(function (x, y) { return (x.f === 'sold30' ? 0 : 1) - (y.f === 'sold30' ? 0 : 1); }), pick = null;
      if (tw.length === so.length) { pick = tw.slice(); if (so.some(function (c, i) { var h = hint(c); return h && h !== pick[i]; })) pick = null; }
      else if (so.length === 1) { var h1 = hint(so[0]); if (h1 && tw.indexOf(h1) >= 0) pick = [h1]; }
      if (pick) so.forEach(function (c, i) { c.days = pick[i]; c.by = 'title'; c.ask = null; });
    }
    cand.forEach(function (c) {
      if (c.ask) { out.asks.push(Object.assign({}, c.ask, { column: c.col.name + many })); out.units.push({ key: c.key, column: c.col.name, kind: 'period', open: true }); return; }
      if (c.pick) return;
      if (c.month) { out.notes.push({ kind: 'salesOneMonth', column: c.col.name }); return; }
      rolling.push({ f: c.f, ci: c.ci, days: c.days, by: c.by, column: c.col.name, key: c.key });
    });
    rolling.sort(function (x, y) { return x.days - y.days; });
    var win = { s30: 30, s90: 90 };
    if (rolling.length > 2) { out.notes.push({ kind: 'salesMany', n: rolling.length }); rolling = [rolling[0], rolling[rolling.length - 1]]; }
    if (rolling.length === 2 && rolling[0].days === rolling[1].days) out.blocks.push({ kind: 'sameWin', column: rolling[0].column, other: rolling[1].column, days: rolling[0].days, file: P.file });
    else if (rolling.length === 2) { eff.sold30 = rolling[0].ci; win.s30 = rolling[0].days; eff.sold90 = rolling[1].ci; win.s90 = rolling[1].days; }
    else if (rolling.length === 1) { if (rolling[0].days <= 45) { eff.sold30 = rolling[0].ci; win.s30 = rolling[0].days; } else { eff.sold90 = rolling[0].ci; win.s90 = rolling[0].days; } }
    // every period is listed and shown again before the plan, with the day the sales end (the file's date), however it was settled
    rolling.forEach(function (r) { out.periods.push({ key: r.key, column: r.column, days: r.days, by: r.by, file: P.file, title: r.by === 'title' ? P.ctx.text : '' }); });
    rolling.forEach(function (r) { if (r.by !== 'header' || (r.days !== 30 && r.days !== 90)) out.units.push({ key: r.key, column: r.column, kind: 'period', days: r.days, by: r.by, title: r.by === 'title' ? P.ctx.text : '' }); });
    // months: used only when they are the latest complete months (exact day counts, said in the read check), else asked
    var MP = null;
    if (monthCols.length && rolling.length) out.notes.push({ kind: 'monthsIgnored', columns: monthCols.map(function (x) { return x.name; }) });
    else if (monthCols.length) MP = monthPlan(monthCols, today, tag, ans, out, many, P.ctx && P.ctx.text);
    // no sales at all, months settled: every spare number column is asked about (30 days, 90 days, one named month, not sales)
    var moOpen = out.asks.some(function (a) { return a.kind === 'months'; });
    if (!headerSales && !(MP && MP.use) && !moOpen) spare.forEach(function (c) {
      var k = tag + 'u' + c.i; if (U[k]) return;
      out.asks.push({ kind: 'salesCol', key: k, group: tag + 'sc', column: (c.name || c.letter) + many, letter: c.letter, ex: firstVal(c, P), options: ['30', '60', '90', 'days', 'month', 'none'] });
    });
    out.spare = spare.map(function (c) { return { key: tag + 'u' + c.i, column: c.name || c.letter }; });
    // number columns: one decision per column, from all its cells, then from the file
    var ENT = NUMF.filter(function (f) { return eff[f] !== null && eff[f] !== undefined; }).map(function (f) { return { f: f, ci: eff[f] }; });
    if (MP && MP.use) MP.read.forEach(function (x) { ENT.push({ f: 'm' + x.A, ci: x.ci }); });
    var numCols = ENT.map(function (x) { return x.f; }), CI = {}; ENT.forEach(function (x) { CI[x.f] = x.ci; });
    var colCells = {}; numCols.forEach(function (f) { colCells[f] = itemRows.map(function (r) { return r.cells[CI[f]]; }); });
    // each column decides for itself; only when one stays open does the rest of the file settle it (DK.fileStyle), before asking
    // a column's decision rests on which readings its values allow, not on how often each appears: the distinct values are read once
    var RC = {}, fs = null, UQ = {}, LEADV = null;
    numCols.forEach(function (f) {
      var seen = new Map(), list = [], pos = colCells[f].map(function (v) { var key = typeof v === 'number' ? 'n' + v : 's' + v; var at = seen.get(key); if (at === undefined) { at = list.length; seen.set(key, at); list.push(v); } return at; });
      UQ[f] = { list: list, pos: pos };
    });
    function readCol(f, opt) { var r = DK.readColumn(UQ[f].list, opt), v = r.values; r.values = UQ[f].pos.map(function (at) { return v[at]; }); return r; }
    numCols.forEach(function (f) { var k = tag + 'c' + CI[f]; RC[f] = readCol(f, { style: ans.style && ans.style[k] }); });
    if (numCols.some(function (f) { return RC[f].ambiguous; })) {
      // DK.fileStyle decides from the columns that settled themselves; one cell that settled each is enough (the others add no vote)
      fs = DK.fileStyle(numCols.filter(function (f) { return RC[f].decidedBy === 'column' && !RC[f].conflict; }).map(function (f) {
        var L0 = UQ[f].list; for (var q = 0; q < L0.length; q++) { var rr = DK.readings(L0[q]); if (!rr.text && (rr.dot === null) !== (rr.comma === null)) return [L0[q]]; } return L0;
      }));
      if (fs) numCols.forEach(function (f) { if (RC[f].ambiguous) RC[f] = readCol(f, { style: ans.style && ans.style[tag + 'c' + CI[f]], fileStyle: fs }); });
    }
    var V = {};
    numCols.forEach(function (f) {
      var ci = CI[f], k = tag + 'c' + ci, col = P.cols[ci];
      var rc = RC[f];
      if (rc.conflict) out.conflicts.push({ column: col.name + many, a: String(rc.conflicts[0]), b: String(rc.conflicts[1]) });
      else if (rc.ambiguous) out.asks.push({ key: k, column: col.name + many, raw: rc.example.raw, dot: rc.example.dot, comma: rc.example.comma });
      var factor = f === 'lead' ? 1 : DK.headerScale(col.name);
      if (factor > 1) out.scales.push({ key: k, column: col.name, factor: factor, on: !(ans.scaleOff && ans.scaleOff[k]) });
      var mul = factor > 1 && !(ans.scaleOff && ans.scaleOff[k]) ? factor : 1;
      // the unit: money in riyals or halalas, a lead time in days, weeks or months; a column whose unit the file doesn't state is asked
      // and stays out of every figure until the buyer answers
      if (f === 'cost' || f === 'price' || f === 'lead') {
        var kind = f === 'lead' ? 'duration' : 'money', uk = tag + 'u' + ci, ev = {}, by = U[uk] ? (ans.unitFrom && ans.unitFrom[uk] || 'buyer') : null;
        if (!U[uk] && !DK.unitOf(col.name, kind).stated && kind === 'money' && !rc.ambiguous && !rc.conflict) {
          // the file states it in its cells («SAR 12.50», «12,50 ر.س») or in its values (halalas are whole numbers: 12.75 is riyals)
          var cu = null; for (var q = 0; q < UQ[f].list.length && !cu; q++) { var cv = UQ[f].list[q]; if (typeof cv === 'string' && /[^\d\s.,'’٫٬\-−+()%٠-٩۰-۹]/.test(cv)) { /* only a cell with more than digits can name a currency */ var uo = DK.unitOf(cv, 'money'); if (uo.stated) cu = uo.unit; } }
          if (cu) { ev[uk] = cu; by = 'cells'; }
          else if (rc.values.some(function (v) { return v !== null && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 && Math.round(v * 100) % 100 !== 0; })) { ev[uk] = 'riyal'; by = 'values'; }
        }
        // a lead time whose heading names no unit: a value of 8 or more can't be weeks in a shop's lead time, so the column is days,
        // said beside the plan with a one-tap change to weeks; when every value is under 8 (3 may be 3 weeks) it is asked once
        if (!U[uk] && kind === 'duration' && !DK.unitOf(col.name, kind).stated && !rc.ambiguous && !rc.conflict && rc.values.some(function (v) { return v !== null && v >= 8; })) { ev[uk] = 'day'; by = 'values'; LEADV = uk; }
        var g = DK.unitGate(uk, col.name, kind, Object.assign(ev, U));
        if (g.ask) { out.asks.push(Object.assign({}, g.ask, { column: col.name + many })); out.units.push({ key: uk, column: col.name, kind: kind, open: true }); V[f] = rc.values.map(function () { return null; }); return; }
        if (!by) by = 'header';
        var exv = by === 'values' && kind === 'duration' ? Math.max.apply(null, rc.values.filter(function (v) { return v !== null; })) : by === 'values' ? rc.values.filter(function (v) { return v !== null && Math.round(v * 100) % 100 !== 0; })[0] : firstNum(rc.values);
        if (g.factor !== 1 || by !== 'header') out.units.push({ key: uk, column: col.name, kind: kind, unit: g.unit, factor: g.factor, by: by, ex: exv === undefined ? null : exv, sig: P.sig, toggle: LEADV === uk });
        mul *= g.factor;
      }
      V[f] = rc.values.map(function (v) { return v === null ? null : (mul !== 1 ? Math.round(v * mul * 1e6) / 1e6 : v); });
    });
    // 4. the last-sale column: dates read as a whole column; small whole numbers are «days since the last sale»
    var dates = null, dci = map.lastSale;
    if (dci !== null && dci !== undefined) {
      var dcells = itemRows.map(function (r) { return r.cells[dci]; }), k2 = tag + 'd' + dci, col2 = P.cols[dci];
      var nums = dcells.filter(function (v) { return !isBlank(v); }), dayCount = nums.filter(function (v) { var x = val(v, true); return x !== null && x >= 0 && x < 3650 && Number.isInteger(x) && !(typeof v === 'number' && v > 20000); }).length;
      var asDays = nums.length && dayCount / nums.length >= 0.8;
      // a two-digit year («11/07/48»): 1448 Hijri or 2048 Gregorian is the buyer's answer, never a guess; until then no date of the
      // column counts. The answer completes the year, then the Hijri or Gregorian rules read the column as usual
      var YY = /^\s*(\d{1,2})([\/\-.])(\d{1,2})\2(\d{2})\s*$/, yyKey = tag + 'y' + dci, yyA = U[yyKey], yyN = 0, yyEx = null, yyOpen = false;
      if (!asDays) dcells.forEach(function (v) { if (typeof v !== 'string') return; var m = YY.exec(DK.latinDigits(v)); if (m) { yyN++; if (!yyEx) yyEx = String(v).trim(); } });
      if (yyN && yyN >= nums.length * 0.5) {
        if (yyA === 'h' || yyA === 'g') {
          dcells = dcells.map(function (v) { if (typeof v !== 'string') return v; var m = YY.exec(DK.latinDigits(v)); return m ? m[1] + m[2] + m[3] + m[2] + (yyA === 'h' ? '14' : '20') + m[4] : v; });
          out.notes.push({ kind: 'yyRead', column: col2.name, raw: yyEx, year: (yyA === 'h' ? '14' : '20') + YY.exec(DK.latinDigits(yyEx))[4], hijri: yyA === 'h', by: ans.unitFrom && ans.unitFrom[yyKey] || 'buyer' });
        } else {
          var ym = YY.exec(DK.latinDigits(yyEx));
          out.asks.push({ kind: 'yy', key: yyKey, column: col2.name + (opts.many ? ' · ' + P.file : ''), raw: yyEx, h: '14' + ym[4], g: '20' + ym[4], ex: ym[1] + ym[2] + ym[3] + ym[2] });
          yyOpen = true;
        }
      }
      var dr = DK.readDateColumn(yyOpen ? dcells.map(function (v) { return typeof v === 'string' && YY.test(DK.latinDigits(v)) ? null : v; }) : dcells, { order: ans.order && ans.order[k2] });
      if (dr.conflict) {
        var ex = { dmy: null, mdy: null }; dcells.forEach(function (v) { var x = DK.dateReadings(v); if (x.only && !ex[x.only]) ex[x.only] = String(v); });
        out.conflicts.push({ column: col2.name + (opts.many ? ' · ' + P.file : ''), a: ex.dmy, b: ex.mdy });
      } else if (dr.ambiguous && !asDays) out.asks.push({ kind: 'date', key: k2, column: col2.name + (opts.many ? ' · ' + P.file : ''), raw: dr.example.raw, dmy: dr.example.dmy, mdy: dr.example.mdy });
      // Hijri dates (14xx): a full date is converted with the Umm al-Qura calendar and said in the read check; the day/month order
      // is settled by the column (a part above 12) or asked; what can't be converted stays out, said as not counted
      var HJ = !asDays && !yyOpen && (dr.hijri || dr.texts) ? hijriColumn(dcells, ans.order && ans.order[tag + 'h' + dci]) : null;
      if (HJ && HJ.ask) out.asks.push({ kind: 'date', key: tag + 'h' + dci, column: col2.name + (opts.many ? ' · ' + P.file : ''), raw: HJ.ask.raw, dmy: HJ.ask.dmy, mdy: HJ.ask.mdy });
      var hjLeft = HJ ? HJ.left : dr.hijri;
      if (hjLeft) out.hijri.push({ column: col2.name, count: hjLeft });
      if (HJ && HJ.converted) out.notes.push({ kind: 'hijriConv', column: col2.name, count: HJ.converted, raw: HJ.ex.raw, greg: iso(HJ.ex.date) });
      dates = dcells.map(function (v, k3) {
        if (isBlank(v)) return { v: null };
        if (yyOpen && typeof v === 'string' && YY.test(DK.latinDigits(v))) return { v: null, open: true };
        if (asDays) { var x = val(v, true); return x !== null && x >= 0 && x < 3650 ? { v: iso(new Date(today.getTime() - Math.round(x) * DAY)) } : { v: null, bad: String(v) }; }
        var d = dr.values[k3]; if (d) return { v: iso(d) };
        if (HJ && HJ.values[k3]) return { v: iso(HJ.values[k3]) };
        var hj = DK.dateReadings(v).hijri || (HJ && HJ.is[k3]);
        return { v: null, bad: String(v), hijri: !!hj, open: !!(dr.ambiguous || (HJ && HJ.ask && HJ.is[k3])) };
      });
    }
    // 5. the items, each with the row it came from
    var hasS30 = eff.sold30 !== null && eff.sold30 !== undefined, hasS90 = eff.sold90 !== null && eff.sold90 !== undefined;
    if (MP && MP.use) { hasS30 = true; hasS90 = MP.run >= 2; win = { s30: MP.w30, s90: MP.w90 }; }
    var sup = (opts.memory && opts.memory.sup) || {};
    itemRows.forEach(function (r, k) {
      var it = { id: 'f' + fi + 'r' + r.n, row: r.n, file: P.file, branch: opts.branch || '', sku: text(cell(r, 'sku')), name: text(cell(r, 'name')), cat: text(cell(r, 'cat')),
        supplier: text(cell(r, 'supplier')), salesIn: { s30: hasS30, s90: hasS90 }, win: { s30: win.s30, s90: win.s90 }, raw: {}, lastSale: null };
      if (!it.supplier && it.sku && sup[it.sku]) { it.supplier = sup[it.sku]; it.supFrom = 'memory'; }
      NUMF.forEach(function (f) {
        if (!V[f]) { it[f] = null; return; }
        var c0 = r.cells[CI[f]];
        it[f] = typeof c0 === 'string' && /[%٪]/.test(c0) ? null : V[f][k]; // «30%» in a cost or quantity column is not 0.3: left out, listed with its row
        if (it[f] === null && !isBlank(c0)) it.raw[f] = String(c0);
      });
      if (LEADV) { it.leadKey = LEADV; it.leadFile = it.lead; }
      if (MP && MP.use) monthItem(it, MP, V, k, r, CI, today);
      if (dates) {
        var d = dates[k];
        // a last sale after the file's date can't be: not counted, said with its row
        if (d.v && d.v > iso(today)) { out.notes.push({ kind: 'futureDate', n: r.n, text: String(r.cells[dci]) }); d = { v: null }; }
        it.lastSale = d.v; if (d.bad && !d.open) out.notes.push({ kind: d.hijri ? 'hijriCell' : 'badDate', n: r.n, text: d.bad });
      }
      out.items.push(it);
    });
    return out;
  }

  /** Several files (branches) into one read: items, every question, every refusal, the name merges on offer and the rows not read.
      preps: [{P, map, branch}]. */
  function combine(preps, ans, opts) {
    ans = ans || {}; opts = opts || {};
    var all = { items: [], skipped: [], asks: [], conflicts: [], hijri: [], scales: [], blocks: [], notes: [], merges: [], units: [], months: [], spare: [], periods: [] };
    preps.forEach(function (x, idx) {
      var b = build(x.P, x.map, ans, { asOf: opts.asOf, branch: preps.length > 1 && !opts.oneList ? x.branch : '', idx: idx, many: preps.length > 1, memory: opts.memory });
      ['items', 'asks', 'conflicts', 'hijri', 'scales', 'blocks', 'notes', 'units', 'months', 'spare', 'periods'].forEach(function (k) { all[k] = all[k].concat(b[k] || []); });
      all.skipped = all.skipped.concat(x.P.above.map(function (n) { return { n: n, kind: 'above', branch: preps.length > 1 && !opts.oneList ? x.branch : '' }; }), b.skipped.map(function (s) { s.branch = preps.length > 1 && !opts.oneList ? x.branch : ''; return s; }));
    });
    // spellings that look like one name: offered, applied only on the buyer's yes
    [['name', 'name'], ['cat', 'cat']].forEach(function (p) {
      // each spelling once (a category repeats on every row): the groups are the same, the counts are put back for «keep»
      var f = p[0], cnt = new Map(), ck = f + '|' + preps.map(function (x) { return x.map[f]; }).join(',') + '|' + all.items.length, hit = opts.cache && opts.cache[ck];
      if (hit) { if (hit.groups.length) { all.merges.push({ key: f, column: hit.column, groups: hit.groups, merged: !!(ans.merge && ans.merge[f]) }); if (ans.merge && ans.merge[f]) applyMerge(hit.groups, f); } return; }
      all.items.forEach(function (i) { var v = i[f]; if (v === null || v === undefined) return; var n = String(v).trim(); if (n) cnt.set(n, (cnt.get(n) || 0) + 1); });
      var groups = DK.nameGroups(Array.from(cnt.keys()));
      groups.forEach(function (g) { g.forms.forEach(function (fm) { fm.count = cnt.get(fm.name); }); g.forms.sort(function (a, b) { return b.count - a.count; }); g.keep = g.forms[0].name; });
      var colName = (preps[0].P.cols[preps[0].map[f]] || {}).name || f, merged = !!(ans.merge && ans.merge[f]);
      if (opts.cache) opts.cache[ck] = { column: colName, groups: groups }; // the same names on the next answer: grouped once per file and mapping
      if (!groups.length) return;
      all.merges.push({ key: f, column: colName, groups: groups, merged: merged });
      if (merged) applyMerge(groups, f);
    });
    function applyMerge(groups, f) { var to = {}; groups.forEach(function (g) { g.forms.forEach(function (fm) { to[fm.name] = g.keep; }); }); all.items.forEach(function (i) { var k = String(i[f]).trim(); if (to[k]) i[f] = to[k]; }); }
    all.sales = all.items.length ? all.items.every(function (i) { return i.salesIn.s30 || i.salesIn.s90; }) : preps.every(function (x) { return x.map.sold30 !== null || x.map.sold90 !== null; });
    return all;
  }

  /* ---------- the sample shop: «تموينات الوادي الأخضر» (fictional) ---------- */
  var C = {
    G: { ar: 'مواد غذائية', en: 'Groceries' }, D: { ar: 'مشروبات وسناكس', en: 'Drinks & snacks' }, C: { ar: 'منظفات', en: 'Cleaning' },
    P: { ar: 'عناية شخصية', en: 'Personal care' }, A: { ar: 'إكسسوارات الجوال', en: 'Phone accessories' }
  };
  C.G.ur = 'گروسری'; C.D.ur = 'مشروبات اور اسنیکس'; C.C.ur = 'صفائی کا سامان'; C.P.ur = 'ذاتی نگہداشت'; C.A.ur = 'موبائل ایکسیسریز';
  // Urdu names, same order as RAW (written for an Urdu-speaking shopkeeper in the Kingdom; sizes and brands stay in Latin)
  var UR = ['باسمتی چاول 10 کلو', 'سفید چینی 5 کلو', 'سورج مکھی کا تیل 1.5 لیٹر', 'لانگ لائف دودھ 1 لیٹر × 12', 'سکری کھجور 3 کلو', 'پاستا 400 گرام', 'سفید آٹا 2 کلو', 'لال مسور دال 1 کلو', 'ٹماٹر پیسٹ × 8 ڈبے',
    'پانی 330 ملی لیٹر × 40', 'انرجی ڈرنک 250 ملی لیٹر', 'اورنج جوس 1 لیٹر', 'فیملی سائز چپس', 'ملک چاکلیٹ 100 گرام', 'عربی قہوہ 500 گرام', 'کالی چائے 100 ٹی بیگ', 'سافٹ ڈرنک × 6 کین',
    'کپڑے دھونے کا پاؤڈر 6 کلو', 'برتن دھونے کا لیکوئڈ 1 لیٹر', 'ٹشو × 5 ڈبے', 'فرش کلینر 3 لیٹر', 'قالین شیمپو 5 لیٹر', 'کچرے کے بڑے تھیلے', 'ایئر فریشنر',
    'شیمپو 400 ملی لیٹر', 'ٹوتھ پیسٹ', 'مردانہ پرفیوم 100 ملی لیٹر', 'صابن کی ٹکیاں × 4', 'ڈیوڈرنٹ', 'موئسچرائزنگ کریم 200 ملی لیٹر', 'ریزر بلیڈ × 4',
    '20 واٹ فاسٹ چارجر', 'ٹائپ سی کیبل 1 میٹر', 'وائرلیس ایئربڈز', 'آئی فون 11 کور', 'ٹمپرڈ اسکرین پروٹیکٹر', 'پاور بینک 10,000 mAh', 'گاڑی کا موبائل ہولڈر', 'کار چارجر'];
  // sku, ar, en, cat, cost, price, qty, sold30, sold90, days since last sale, lead days
  var RAW = [
    ['G01', 'أرز بسمتي 10 كجم', 'Basmati rice 10 kg', 'G', 52, 64, 18, 114, 315, 0, 5],
    ['G02', 'سكر أبيض 5 كجم', 'White sugar 5 kg', 'G', 17, 21, 120, 90, 276, 1, 4],
    ['G03', 'زيت دوار الشمس 1.5 لتر', 'Sunflower oil 1.5 L', 'G', 13.5, 17, 27, 126, 360, 0, 4],
    ['G04', 'حليب طويل الأجل 1 لتر × 12', 'UHT milk 1 L × 12', 'G', 38, 46, 9, 75, 210, 0, 3],
    ['G05', 'تمر سكري 3 كجم', 'Sukkari dates 3 kg', 'G', 45, 65, 66, 18, 90, 4, 6],
    ['G06', 'معكرونة 400 جم', 'Pasta 400 g', 'G', 2.4, 3.5, 420, 180, 510, 0, 4],
    ['G07', 'طحين أبيض 2 كجم', 'White flour 2 kg', 'G', 6.5, 8, 90, 42, 135, 2, 4],
    ['G08', 'عدس أحمر 1 كجم', 'Red lentils 1 kg', 'G', 6, 9, 165, 9, 36, 9, 5],
    ['G09', 'معجون طماطم × 8 علب', 'Tomato paste × 8 cans', 'G', 11, 14.5, 54, 60, 174, 1, 4],
    ['D01', 'مياه 330 مل × 40', 'Water 330 ml × 40', 'D', 11, 15, 12, 192, 540, 0, 2],
    ['D02', 'مشروب طاقة 250 مل', 'Energy drink 250 ml', 'D', 4.6, 4.5, 288, 210, 630, 0, 5],
    ['D03', 'عصير برتقال 1 لتر', 'Orange juice 1 L', 'D', 5.2, 7, 72, 144, 390, 0, 3],
    ['D04', 'شيبس حجم عائلي', 'Family-size chips', 'D', 3.1, 5, 180, 225, 600, 0, 4],
    ['D05', 'شوكولاتة بالحليب 100 جم', 'Milk chocolate 100 g', 'D', 3.6, 6, 144, 27, 120, 3, 7],
    ['D06', 'قهوة عربية 500 جم', 'Arabic coffee 500 g', 'D', 24, 32, 18, 84, 156, 0, 6],
    ['D07', 'شاي أسود 100 كيس', 'Black tea 100 bags', 'D', 9, 13, 105, 54, 150, 2, 5],
    ['D08', 'مشروب غازي × 6 علب', 'Soft drink × 6 cans', 'D', 10.2, 11, 9, 165, 450, 0, 3],
    ['C01', 'مسحوق غسيل 6 كجم', 'Laundry powder 6 kg', 'C', 34, 42, 42, 36, 120, 3, 7],
    ['C02', 'سائل جلي 1 لتر', 'Dish soap 1 L', 'C', 5, 8, 78, 90, 255, 0, 5],
    ['C03', 'مناديل × 5 علب', 'Tissues × 5 boxes', 'C', 12, 15, 120, 96, 300, 0, 4],
    ['C04', 'منظف أرضيات 3 لتر', 'Floor cleaner 3 L', 'C', 11, 16, 90, 6, 27, 25, 6],
    ['C05', 'شامبو سجاد 5 لتر', 'Carpet shampoo 5 L', 'C', 38, 55, 32, 0, 0, 140, 10],
    ['C06', 'أكياس نفايات كبيرة', 'Large bin bags', 'C', 6, 9, 150, 66, 210, 1, 5],
    ['C07', 'معطر جو', 'Air freshener', 'C', 7, 12, 68, 0, 0, 104, 7],
    ['P01', 'شامبو 400 مل', 'Shampoo 400 ml', 'P', 14.5, 15.5, 84, 54, 156, 1, 5],
    ['P02', 'معجون أسنان', 'Toothpaste', 'P', 4.8, 7.5, 135, 78, 225, 0, 5],
    ['P03', 'عطر رجالي 100 مل', "Men's perfume 100 ml", 'P', 95, 160, 24, 0, 0, 128, 14],
    ['P04', 'صابون × 4 حبات', 'Soap bars × 4', 'P', 6, 9.5, 90, 57, 180, 2, 5],
    ['P05', 'مزيل عرق', 'Deodorant', 'P', 9, 14, 66, 33, 90, 3, 6],
    ['P06', 'كريم مرطب 200 مل', 'Moisturising cream 200 ml', 'P', 18, 29, 52, 0, 0, 210, 10],
    ['P07', 'شفرات حلاقة × 4', 'Razor blades × 4', 'P', 16, 24, 18, 63, 162, 0, 7],
    ['A01', 'شاحن سريع 20 واط', '20 W fast charger', 'A', 22, 59, 21, 102, 264, 0, 7],
    ['A02', 'كيبل Type-C متر', 'USB-C cable 1 m', 'A', 6, 25, 192, 120, 345, 0, 7],
    ['A03', 'سماعة لاسلكية', 'Wireless earbuds', 'A', 48, 99, 30, 45, 123, 2, 10],
    ['A04', 'جراب آيفون 11', 'iPhone 11 case', 'A', 9, 35, 140, 0, 0, 160, 14],
    ['A05', 'حامي شاشة زجاجي', 'Tempered screen protector', 'A', 2.5, 20, 450, 135, 390, 0, 10],
    ['A06', 'باور بانك 10000 مللي أمبير', '10,000 mAh power bank', 'A', 42, 85, 75, 0, 67, 37, 10],
    ['A07', 'حامل جوال للسيارة', 'Car phone holder', 'A', 15, 39, 60, 0, 0, 200, 14],
    ['A08', 'شاحن سيارة', 'Car charger', 'A', 14, 35, 54, 27, 90, 5, 10]
  ];
  // fictional suppliers of the sample shop, one per section (Latin names, the way trading names are printed on invoices)
  var SUP = { G: 'Al Wadi Foods', D: 'Gulf Drinks Co.', C: 'CleanPro Trading', P: 'CarePlus', A: 'Mobile Hub' };
  /** The fictional sample shop, with last-sale dates counted back from asOf so it always looks current. */
  function sample(asOf) {
    var today = asOf ? noon(asOf instanceof Date ? asOf : DK.toDate(asOf)) : noon(new Date());
    return RAW.map(function (r, i) {
      return { id: 's' + (i + 1), sku: r[0], name: { ar: r[1], en: r[2], ur: UR[i] }, cat: C[r[3]], supplier: SUP[r[3]], cost: r[4], price: r[5], qty: r[6], sold30: r[7], sold90: r[8], lastSale: iso(new Date(today.getTime() - r[9] * DAY)), lead: r[10] };
    });
  }

  /* ---------- exports (full version) ---------- */
  var ST = { ar: { out: 'نفد', risk: 'سينفد قبل التوريد', reorder: 'اطلب الآن', ok: 'كافٍ', slow: 'بطيء/فائض', dead: 'راكد', unknown: 'بلا مبيعات مقروءة', unread: 'غير مقروء' },
    en: { out: 'Out of stock', risk: 'Runs out before delivery', reorder: 'Reorder now', ok: 'Enough stock', slow: 'Slow / excess', dead: 'Dead', unknown: 'Sales not read', unread: 'Not read' },
    ur: { out: 'ختم', risk: 'ڈیلیوری سے پہلے ختم ہو جائے گا', reorder: 'ابھی منگوائیں', ok: 'کافی اسٹاک', slow: 'سست / زائد', dead: 'بے حرکت', unknown: 'فروخت نہیں پڑھی گئی', unread: 'نہیں پڑھا گیا' } };
  var SRC = { ar: 'المصدر (الفرع · الصف)', en: 'Source (branch · row)', ur: 'ماخذ (برانچ · قطار)' };
  /** Rows for the Excel export. kind: 'reorder' | 'dead' | 'all'. The last column of every sheet is the row it came from. */
  function exportRows(R, kind, lang) {
    var L = LL(lang), S = ST[L];
    var H = {
      reorder: { ar: ['الكود', 'الصنف', 'القسم', 'المورد', 'المتوفر', 'يكفي (يوم)', 'مدة التوريد', 'نقطة إعادة الطلب', 'الكمية المقترحة', 'التكلفة', 'المموّل من الميزانية', 'الحالة'],
        en: ['SKU', 'Item', 'Category', 'Supplier', 'On hand', 'Cover (days)', 'Lead time', 'Reorder point', 'Suggested qty', 'Cost', 'Funded qty', 'Status'],
        ur: ['کوڈ', 'آئٹم', 'کیٹیگری', 'سپلائر', 'موجود', 'کتنے دن چلے گا', 'ڈیلیوری کی مدت', 'ری آرڈر پوائنٹ', 'تجویز کردہ مقدار', 'لاگت', 'بجٹ میں شامل مقدار', 'حالت'] },
      dead: { ar: ['الكود', 'الصنف', 'القسم', 'الكمية', 'أيام بلا بيع', 'المال المحبوس (تكلفة)', 'السعر الحالي', 'التخفيض المقترح', 'سعر التصفية', 'النقد المسترد', 'ملاحظة'],
        en: ['SKU', 'Item', 'Category', 'Qty', 'Days unsold', 'Cash tied (cost)', 'Current price', 'Suggested markdown', 'Clearance price', 'Cash back', 'Note'],
        ur: ['کوڈ', 'آئٹم', 'کیٹیگری', 'مقدار', 'بغیر فروخت کے دن', 'پھنسی رقم (لاگت)', 'موجودہ قیمت', 'تجویز کردہ رعایت', 'کلیئرنس قیمت', 'واپس آنے والی نقدی', 'نوٹ'] },
      excess: { ar: ['الكود', 'الصنف', 'القسم', 'المتوفر', 'البيع اليومي', 'حاجة 90 يوماً', 'الفائض', 'المال في الفائض (تكلفة)'],
        en: ['SKU', 'Item', 'Category', 'On hand', 'Daily sales', '90-day need', 'Excess', 'Cash in the excess (cost)'],
        ur: ['کوڈ', 'آئٹم', 'کیٹیگری', 'موجود', 'روزانہ فروخت', '90 دن کی ضرورت', 'زائد', 'زائد میں رقم (لاگت)'] },
      all: { ar: ['الكود', 'الصنف', 'القسم', 'المورد', 'التكلفة', 'سعر البيع', 'الهامش', 'المتوفر', 'مبيعات 30 يوم', 'مبيعات 90 يوم', 'آخر بيع', 'مدة التوريد', 'البيع اليومي', 'يكفي (يوم)', 'نقطة إعادة الطلب', 'الكمية المقترحة', 'قيمة المخزون بالتكلفة', 'قيمة المخزون بسعر البيع', 'ربح 90 يوم', 'فئة ABC', 'الحالة'],
        en: ['SKU', 'Item', 'Category', 'Supplier', 'Cost', 'Price', 'Margin', 'On hand', 'Sold 30 days', 'Sold 90 days', 'Last sale', 'Lead time', 'Daily sales', 'Cover (days)', 'Reorder point', 'Suggested qty', 'Stock at cost', 'Stock at retail', '90-day profit', 'ABC', 'Status'],
        ur: ['کوڈ', 'آئٹم', 'کیٹیگری', 'سپلائر', 'لاگت', 'قیمتِ فروخت', 'مارجن', 'موجود', '30 دن کی فروخت', '90 دن کی فروخت', 'آخری فروخت', 'ڈیلیوری کی مدت', 'روزانہ فروخت', 'کتنے دن چلے گا', 'ری آرڈر پوائنٹ', 'تجویز کردہ مقدار', 'اسٹاک کی مالیت (لاگت)', 'اسٹاک کی مالیت (قیمتِ فروخت)', '90 دن کا منافع', 'ABC کلاس', 'حالت'] }
    };
    var r2 = function (x) { return x !== null && x !== undefined && isFinite(x) ? DK.r2(x) : ''; };
    var v = function (x) { return x === null || x === undefined ? '' : x; };
    if (kind === 'reorder') return [H.reorder[L].concat(SRC[L])]
      .concat(R.reorder.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.supplier, i.qty, r2(i.cover), i.lead, Math.ceil(i.rop), i.orderQty, r2(i.orderCost), i.fundQty, S[i.status], srcOf(i)]; }));
    if (kind === 'dead') return [H.dead[L].concat(SRC[L])]
      .concat(R.dead.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.qty, i.daysSince === null ? '' : i.daysSince, r2(i.stockCost), v(i.price), r2(i.clear ? i.clear.pct : null), i.clear ? i.clear.price : '', r2(i.clear ? i.clear.cashBack : null), clearNote(i, L), srcOf(i)]; }));
    if (kind === 'excess') return [H.excess[L].concat(SRC[L])]
      .concat(R.over.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.qty, r2(i.daily), i.qty - i.excessQty, i.excessQty, r2(i.excessCost), srcOf(i)]; }));
    return [H.all[L].concat(SRC[L])]
      .concat(R.items.map(function (i) { var u = !!i.unread; return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.supplier, v(i.cost !== null ? i.cost : i.raw.cost), v(i.price !== null ? i.price : i.raw.price), u || i.marginPct === null ? '' : r2(i.marginPct), v(i.qty !== null ? i.qty : i.raw.qty), v(i.sold30 !== null ? i.sold30 : i.raw.sold30), v(i.sold90 !== null ? i.sold90 : i.raw.sold90), i.lastSale || '', u ? v(i.lead) : i.lead, u ? '' : r2(i.daily), u || !isFinite(i.cover) ? '' : r2(i.cover), u ? '' : r2(i.rop), i.orderQty, r2(i.stockCost), u ? '' : r2(i.stockRetail), u ? '' : r2(i.profit90), i.abc || '', S[i.status], srcOf(i)]; }));
  }
  /** What the clearance price needs beside it: already under cost, no room, cost or price not read, or the second step and its loss. '' when nothing. */
  function clearNote(i, lang) {
    var c = i.clear, L = LL(lang), N = TX[L].note, out = [];
    if (!c) return N.noPrice;
    if (c.underCost) out.push(N.under); else if (c.noRoom) out.push(N.noRoom); else if (c.noCost) out.push(N.noCost);
    if (c.two) out.push(N.two(c.two));
    return out.join(L === 'ur' ? '۔ ' : '. ');
  }
  /** Purchase orders: this week's order list grouped by supplier, one line per item code (several branches side by side).
      Returns [{supplier, branches, lines:[{sku, name, byBranch:{b:qty}, qty, unitCost, value, rows}], value, noCost}]. */
  function purchaseOrders(R) {
    var by = {}, branches = R.branches.length > 1 ? R.branches : [''];
    R.reorder.forEach(function (i) {
      var q = i.fundQty === undefined ? i.orderQty : i.fundQty; if (!q) return;
      var s = i.supplier || '', g = by[s] = by[s] || { supplier: s, branches: branches, lines: {}, order: [], value: 0, noCost: 0 };
      var k = i.sku ? 'c:' + i.sku : 'n:' + DK.nameKey(lbl(i.name, 'ar') || lbl(i.name, 'en'));
      var ln = g.lines[k]; if (!ln) { ln = g.lines[k] = { sku: i.sku, name: i.name, byBranch: {}, qty: 0, costs: [], value: 0, noCost: false, rows: [] }; g.order.push(k); }
      ln.byBranch[i.branch || ''] = (ln.byBranch[i.branch || ''] || 0) + q; ln.qty += q; ln.rows.push(srcOf(i));
      if (i.cost === null) { ln.noCost = true; g.noCost++; } else { ln.costs.push(i.cost); ln.value += q * i.cost; g.value += q * i.cost; }
    });
    return Object.keys(by).map(function (s) {
      var g = by[s]; g.lines = g.order.map(function (k) { var ln = g.lines[k]; ln.unitCost = ln.costs.length && !ln.noCost && ln.costs.every(function (c) { return c === ln.costs[0]; }) ? ln.costs[0] : null; if (ln.noCost) ln.value = null; return ln; });
      delete g.order; return g;
    }).sort(function (a, b) { return (a.supplier ? 0 : 1) - (b.supplier ? 0 : 1) || b.value - a.value || (a.supplier < b.supplier ? -1 : 1); });
  }
  var POH = { ar: ['الكود', 'الصنف', 'الكمية', 'سعر الوحدة', 'القيمة', 'المصدر (الفرع · الصف)'], en: ['SKU', 'Item', 'Qty', 'Unit cost', 'Value', 'Source (branch · row)'], ur: ['کوڈ', 'آئٹم', 'مقدار', 'فی پیس لاگت', 'مالیت', 'ماخذ (برانچ · قطار)'] };
  var PON = { ar: { title: 'أمر شراء', none: 'بلا مورد', total: 'المجموع', date: 'التاريخ' }, en: { title: 'Purchase order', none: 'No supplier', total: 'Total', date: 'Date' }, ur: { title: 'پرچیز آرڈر', none: 'سپلائر کے بغیر', total: 'کل', date: 'تاریخ' } };
  /** One sheet per supplier: [{name, rows}] ready for DK.exportXlsx. */
  function poSheets(R, lang) {
    var L = LL(lang), N = PON[L], H = POH[L];
    return purchaseOrders(R).map(function (g) {
      var many = g.branches.length > 1 && g.branches[0] !== '';
      var head = [H[0], H[1]].concat(many ? g.branches.map(function (b) { return b; }) : []).concat([H[2], H[3], H[4], H[5]]);
      var rows = [[N.title + ' — ' + (g.supplier || N.none)], [N.date, R.asOf], [], head];
      g.lines.forEach(function (ln) { rows.push([ln.sku, lbl(ln.name, L)].concat(many ? g.branches.map(function (b) { return ln.byBranch[b] || 0; }) : []).concat([ln.qty, ln.unitCost === null ? '' : ln.unitCost, ln.value === null ? '' : Math.round(ln.value * 100) / 100, ln.rows.join('، ')])); });
      rows.push([N.total, ''].concat(many ? g.branches.map(function () { return ''; }) : []).concat([g.lines.reduce(function (a, l) { return a + l.qty; }, 0), '', Math.round(g.value * 100) / 100, '']));
      return { name: (N.title + ' ' + (g.supplier || N.none)).slice(0, 31).replace(/[\\\/?*\[\]:]/g, ' '), rows: rows };
    });
  }
  /** Excel sheet names for the export, per language. */
  var SHEETS = { ar: ['اطلب الآن', 'الراكد', 'كل الأصناف', 'الفائض'], en: ['Order now', 'Dead stock', 'All items', 'Overstock'], ur: ['ابھی منگوائیں', 'بے حرکت اسٹاک', 'تمام آئٹمز', 'زائد اسٹاک'] };
  function sheetNames(lang) { return SHEETS[LL(lang)]; }

  /** The week's plan as plain text, for copying into WhatsApp or a note (free in the trial). */
  function planText(R, lang) {
    var L = LL(lang), lines = [];
    var W = { ar: ['خطة المخزون لهذا الأسبوع — DASHIO', 'اطلب:', ' حبة', 'صرّف الراكد (راجع الصلاحية أولاً):', 'خصم ', 'صحّح السعر:', 'صف ', 'لا تطلب الآن (فائض):', 'عُدّها على الرف:'],
      en: ['This week\'s stock plan — DASHIO', 'Order:', ' units', 'Clear dead stock (check expiry first):', 'cut ', 'Fix the price:', 'row ', 'Don’t order now (overstock):', 'Count on the shelf:'],
      ur: ['اس ہفتے کا اسٹاک پلان — DASHIO', 'منگوائیں:', ' پیس', 'بے حرکت اسٹاک نکالیں (پہلے میعاد دیکھیں):', 'رعایت ', 'قیمت درست کریں:', 'قطار ', 'ابھی نہ منگوائیں (زائد):', 'شیلف پر گنیں:'] }[L];
    var at = function (i) { return i.row ? ' (' + W[6] + srcOf(i) + ')' : ''; }, T = TX[L];
    var part = function (head, list, fn) { if (!list.length) return; lines.push(''); lines.push(head); list.forEach(function (i) { lines.push('• ' + bi(i.name, L) + fn(i) + at(i)); }); };
    lines.push(W[0]);
    if (R.fresh && R.fresh.old) lines.push(T.oldT(R.fresh.quiet) + (L === 'ur' ? '۔ ' : '. ') + T.oldA);
    part(W[1], R.reorder, function (i) { return ' — ' + int(i.orderQty) + W[2]; });
    part(W[3], R.dead, function (i) { var c = i.clear, n = clearNote(i, L); return (c && c.pct > 0 ? ' — ' + W[4] + pct(c.pct) + ' → ' + price(c.price, L) : '') + (n ? ' — ' + n : ''); });
    part(W[5], R.pricing, function (i) { return ' — ' + price(i.price, L) + ' → ' + price(i.fixPrice, L); });
    part(W[7], R.over, function (i) { return ' — ' + int(i.excessQty) + W[2]; });
    part(W[8], R.toCount, function (i) { return ' — ' + int(i.qty) + W[2]; });
    return lines.join('\n');
  }

  function daysText(n, lang) { return lang === 'en' ? enN(n, 'day', 'days') : lang === 'ur' ? urD(n) : arN(n, ['يوم واحد', 'يومان', 'أيام', 'يوماً']); }
  return { daysText: daysText, DEFAULTS: DEFAULTS, FIELDS: FIELDS, NUMF: NUMF, analyze: analyze, insights: insights, claimInputs: claimInputs, NEED: NEED, said: said,
    mapColumns: mapColumns, scoreHeader: scoreHeader, prepare: prepare, prepareAll: prepareAll, blocksOf: blocksOf, lastMonths: lastMonths, build: build, combine: combine, sample: sample, exportRows: exportRows, sheetNames: sheetNames,
    purchaseOrders: purchaseOrders, poSheets: poSheets, monthLabel: monthLabel, monthOf: monthOf, titleCtx: titleCtx, hijriColumn: hijriColumn, problemLines: problemLines, rowsText: rowsText, planText: planText, clearNote: clearNote, label: lbl, catKey: key, coverText: coverTxt, iso: iso, rowList: rowList, srcOf: srcOf, letter: letter, statusText: function (s, l) { return ST[LL(l)][s]; } };
});
