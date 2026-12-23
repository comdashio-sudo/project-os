/* DASHIO Shop Stock & Profit engine — «مخزون ومبيعات وأرباح المحل».
   Pure calculation and reading of a shop's item list. No DOM, no network.
   Item: {id, sku, name, cat, cost, price, qty, sold30, sold90, lastSale:'YYYY-MM-DD'|null, lead}
     name / cat may be a plain string or {ar, en} (sample data stays bilingual until the user edits it).
     sold30 / sold90: units sold in the last 30 / 90 days (null = not in the file).
   Settings: {deadDays, safetyDays, cycleDays, budget, minMargin, overDays}
   Works in Node (require) and in the browser (window.ShopStockEngine), like _kit/kit.js. */
(function (root, factory) {
  var DK = (typeof module !== 'undefined' && module.exports) ? require('../_kit/kit.js') : root.DK;
  var E = factory(DK);
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  root.ShopStockEngine = E;
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var DAY = 864e5;
  var DEFAULTS = { deadDays: 90, safetyDays: 5, cycleDays: 7, budget: 0, minMargin: 0.10, overDays: 90 };
  var FIELDS = ['sku', 'name', 'cat', 'cost', 'price', 'qty', 'sold30', 'sold90', 'lastSale', 'lead'];

  /* ---------- small helpers ---------- */
  function n0(v) { var x = DK.num(v, NaN); return isFinite(x) ? x : 0; }
  function nOrNull(v) { if (v === null || v === undefined || String(v).trim() === '') return null; var x = DK.num(v, NaN); return isFinite(x) ? x : null; }
  function lbl(v, lang) { if (v && typeof v === 'object') return v[lang] || v.ar || v.en || ''; return v === null || v === undefined ? '' : String(v); }
  /** A name inside a sentence, isolated so an Arabic name in English text (or the reverse) keeps its order. */
  function bi(v, lang) { return '\u2068' + lbl(v, lang) + '\u2069'; }
  function key(v) { var s = (v && typeof v === 'object') ? (v.ar || v.en || '') : String(v === null || v === undefined ? '' : v); s = s.trim(); return s ? DK.norm(s) : '—'; }
  function money(x, lang, dec) { var s = DK.fmt(Math.round(x * (dec ? 100 : 1)) / (dec ? 100 : 1), dec || 0); return lang === 'en' ? 'SAR ' + s : s + ' ر.س'; }
  function price(x, lang) { var d = Math.round(x) === x ? 0 : 2; var s = DK.fmt(x, d); return lang === 'en' ? 'SAR ' + s : s + ' ر.س'; }
  function pct(x) { return isFinite(x) ? DK.fmt(Math.round(x * 100)) + '%' : '—'; }
  function int(x) { return DK.fmt(Math.round(x)); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function noon(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }
  function daysBetween(a, b) { return Math.round((noon(b) - noon(a)) / DAY); }
  function joinList(arr, lang) {
    if (arr.length <= 1) return arr.join('');
    if (lang === 'en') return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    return arr.slice(0, -1).join('، ') + ' و' + arr[arr.length - 1];
  }
  /** Rounds a clearance price to a price a shop would print: .50 under 20 SAR, whole riyals above. */
  function shelfPrice(p) { return p < 20 ? Math.floor(p * 2) / 2 : Math.floor(p); }

  /* ---------- the item model ---------- */
  function cleanItem(raw, i) {
    var it = {
      id: raw.id || ('i' + (i + 1)), sku: raw.sku === null || raw.sku === undefined ? '' : String(raw.sku),
      name: raw.name && typeof raw.name === 'object' ? raw.name : String(raw.name === null || raw.name === undefined ? '' : raw.name),
      cat: raw.cat && typeof raw.cat === 'object' ? raw.cat : String(raw.cat === null || raw.cat === undefined ? '' : raw.cat),
      cost: n0(raw.cost), price: n0(raw.price), qty: n0(raw.qty),
      sold30: nOrNull(raw.sold30), sold90: nOrNull(raw.sold90),
      lastSale: raw.lastSale || null, lead: nOrNull(raw.lead)
    };
    return it;
  }

  /** Full analysis of the item list. Returns {items, totals, cats, abc, reorder, dead, pricing, insights inputs}. */
  function analyze(list, settings, asOf) {
    var s = {}; Object.keys(DEFAULTS).forEach(function (k) { s[k] = settings && settings[k] !== undefined && settings[k] !== null && settings[k] !== '' && isFinite(+settings[k]) ? +settings[k] : DEFAULTS[k]; });
    s.deadDays = Math.max(1, s.deadDays); s.safetyDays = Math.max(0, s.safetyDays); s.cycleDays = Math.max(0, s.cycleDays); s.budget = Math.max(0, s.budget);
    var today = asOf ? noon(asOf instanceof Date ? asOf : DK.toDate(asOf)) : noon(new Date());
    var flags = { sold90Fixed: 0, negQty: 0, noCost: 0, noPrice: 0, noSales: 0, noLead: 0, futureDate: 0 };
    var items = (list || []).map(function (raw, i) {
      var it = cleanItem(raw, i);
      if (it.qty < 0) { flags.negQty++; it.qtyNeg = it.qty; it.qty = 0; }
      if (it.sold30 !== null && it.sold30 < 0) it.sold30 = 0;
      if (it.sold90 !== null && it.sold90 < 0) it.sold90 = 0;
      if (it.sold30 !== null && it.sold90 !== null && it.sold90 < it.sold30) { flags.sold90Fixed++; it.sold90 = it.sold30; }
      if (it.cost <= 0) flags.noCost++;
      if (it.price <= 0) flags.noPrice++;
      if (it.sold30 === null && it.sold90 === null) flags.noSales++;
      if (it.lead === null || it.lead <= 0) { flags.noLead++; it.leadAssumed = true; it.lead = 7; }
      // sales velocity: recent month weighs more, the quarter keeps it steady
      var d30 = it.sold30 !== null ? it.sold30 / 30 : null, d90 = it.sold90 !== null ? it.sold90 / 90 : null;
      it.daily = d30 !== null && d90 !== null ? 0.6 * d30 + 0.4 * d90 : (d30 !== null ? d30 : (d90 !== null ? d90 : 0));
      it.trend = d30 !== null && d90 ? d30 / d90 : null;
      // days since the last sale (a date wins; without one, the sales columns give a lower bound)
      var ld = it.lastSale ? DK.toDate(it.lastSale) : null;
      it.daysSince = null; it.daysPlus = false;
      if (ld) { it.daysSince = daysBetween(ld, today); if (it.daysSince < 0) { flags.futureDate++; it.daysSince = 0; } }
      else if (it.sold30) it.daysSince = null;
      else if (it.sold90 === 0) { it.daysSince = 91; it.daysPlus = true; }
      else if (it.sold30 === 0) { it.daysSince = 31; it.daysPlus = true; }
      // money
      it.stockCost = it.qty * it.cost; it.stockRetail = it.qty * it.price;
      it.unitMargin = it.price - it.cost; it.marginPct = it.price > 0 ? it.unitMargin / it.price : null;
      var sold90 = it.sold90 !== null ? it.sold90 : (it.sold30 !== null ? it.sold30 * 3 : 0);
      it.units90 = sold90; it.revenue90 = sold90 * it.price; it.profit90 = sold90 * it.unitMargin;
      it.gmroi = it.stockCost > 0 ? (it.profit90 * 365 / 90) / it.stockCost : null;
      // stock policy
      it.cover = it.daily > 0 ? it.qty / it.daily : Infinity;
      it.safety = it.daily * s.safetyDays;
      it.rop = it.daily * it.lead + it.safety;
      it.target = it.daily * (it.lead + s.cycleDays + s.safetyDays);
      it.orderQty = it.daily > 0 && it.qty <= it.rop ? Math.max(1, Math.ceil(it.target - it.qty)) : 0;
      it.orderCost = it.orderQty * it.cost;
      it.dead = it.qty > 0 && it.daysSince !== null && it.daysSince >= s.deadDays;
      if (it.dead) { it.orderQty = 0; it.orderCost = 0; }
      it.excessQty = !it.dead && it.daily > 0 ? Math.max(0, Math.floor(it.qty - it.daily * s.overDays)) : 0;
      it.excessCost = it.excessQty * it.cost;
      if (it.daily > 0 && it.qty <= 0) it.status = 'out';
      else if (it.dead) it.status = 'dead';
      else if (it.daily > 0 && it.cover < it.lead) it.status = 'risk';
      else if (it.orderQty > 0) it.status = 'reorder';
      else if (it.excessQty > 0 && it.cover > s.overDays) it.status = 'slow';
      else if (it.daily === 0 && it.qty > 0) it.status = 'slow';
      else it.status = 'ok';
      // profit lost if it runs out before the next delivery arrives
      it.shortDays = it.status === 'out' ? it.lead : (it.status === 'risk' ? it.lead - it.cover : 0);
      it.lostProfit = Math.max(0, it.shortDays * it.daily * it.unitMargin);
      it.lostWeek = it.orderQty > 0 ? Math.max(0, it.lead + 7 - it.cover) * it.daily * Math.max(0, it.unitMargin) : 0;
      // pricing problems
      it.belowCost = it.price > 0 && it.cost > 0 && it.price < it.cost;
      it.thin = !it.belowCost && it.marginPct !== null && it.cost > 0 && it.marginPct < s.minMargin;
      // clearance offer for dead stock: deeper the longer it sleeps, never under cost until 180 days
      if (it.dead && it.price > 0) {
        var ds = it.daysSince;
        var want = ds >= 180 ? 0.40 : ds >= 120 ? 0.30 : 0.20;
        var floor = it.cost > 0 ? (ds >= 180 ? it.cost * 0.85 : it.cost) : 0;
        var np = shelfPrice(it.price * (1 - want));
        if (np < floor) np = Math.ceil(floor * 2) / 2;
        if (np > it.price) np = it.price;
        it.clear = { pct: it.price > 0 ? 1 - np / it.price : 0, price: np, cashBack: np * it.qty, tied: it.stockCost, underCost: np < it.cost };
      } else it.clear = null;
      return it;
    });

    // ABC by 90-day gross profit
    var ranked = items.filter(function (i) { return i.profit90 > 0; }).sort(function (a, b) { return b.profit90 - a.profit90; });
    var totalProfit = ranked.reduce(function (a, i) { return a + i.profit90; }, 0), run = 0;
    items.forEach(function (i) { i.abc = 'C'; });
    ranked.forEach(function (i) { var before = run / (totalProfit || 1); run += i.profit90; i.abc = before < 0.8 ? 'A' : (before < 0.95 ? 'B' : 'C'); });
    var abc = ['A', 'B', 'C'].map(function (g) {
      var ii = items.filter(function (i) { return i.abc === g; });
      return { g: g, count: ii.length, profit: ii.reduce(function (a, i) { return a + Math.max(0, i.profit90); }, 0), stockCost: ii.reduce(function (a, i) { return a + i.stockCost; }, 0) };
    });

    // categories
    var cm = {};
    items.forEach(function (i) {
      var k = key(i.cat);
      if (!cm[k]) cm[k] = { key: k, label: i.cat, items: 0, stockCost: 0, stockRetail: 0, profit90: 0, revenue90: 0, deadCost: 0 };
      var c = cm[k]; c.items++; c.stockCost += i.stockCost; c.stockRetail += i.stockRetail; c.profit90 += i.profit90; c.revenue90 += i.revenue90; if (i.dead) c.deadCost += i.stockCost;
    });
    var cats = Object.keys(cm).map(function (k) { var c = cm[k]; c.gmroi = c.stockCost > 0 ? (c.profit90 * 365 / 90) / c.stockCost : null; c.margin = c.revenue90 > 0 ? c.profit90 / c.revenue90 : null; return c; })
      .sort(function (a, b) { return (b.gmroi === null ? -1 : b.gmroi) - (a.gmroi === null ? -1 : a.gmroi); });

    // this week's purchase list, most urgent first, funded within the budget
    var RANK = { out: 0, risk: 1, reorder: 2 }, AB = { A: 0, B: 1, C: 2 };
    var reorder = items.filter(function (i) { return i.orderQty > 0 && !i.dead; }).sort(function (a, b) {
      return (RANK[a.status] - RANK[b.status]) || (AB[a.abc] - AB[b.abc]) || (a.cover - b.cover) || (b.daily * b.unitMargin - a.daily * a.unitMargin);
    });
    var left = s.budget > 0 ? s.budget : Infinity;
    reorder.forEach(function (i) {
      if (left >= i.orderCost) { i.fundQty = i.orderQty; left -= i.orderCost; }
      else if (i.cost > 0 && left >= i.cost) { i.fundQty = Math.floor(left / i.cost); left -= i.fundQty * i.cost; }
      else i.fundQty = i.cost > 0 ? 0 : i.orderQty;
      i.fundCost = i.fundQty * i.cost;
    });
    var dead = items.filter(function (i) { return i.dead; }).sort(function (a, b) { return b.stockCost - a.stockCost; });
    var pricing = items.filter(function (i) { return i.belowCost || i.thin; }).sort(function (a, b) { return (a.belowCost === b.belowCost ? 0 : a.belowCost ? -1 : 1) || (a.marginPct - b.marginPct); });
    pricing.forEach(function (i) { var m = Math.max(s.minMargin + 0.05, 0.15); i.fixPrice = i.cost > 0 ? Math.ceil(i.cost / (1 - m) * 2) / 2 : null; i.fixGain = i.fixPrice ? (i.fixPrice - i.price) * (i.units90) : 0; });
    var excess = items.filter(function (i) { return i.excessQty > 0; }).sort(function (a, b) { return b.excessCost - a.excessCost; });

    var sum = function (arr, f) { return arr.reduce(function (a, i) { return a + (f(i) || 0); }, 0); };
    var totals = {
      count: items.length, stockCost: sum(items, function (i) { return i.stockCost; }), stockRetail: sum(items, function (i) { return i.stockRetail; }),
      profit90: sum(items, function (i) { return i.profit90; }), revenue90: sum(items, function (i) { return i.revenue90; }),
      deadCost: sum(dead, function (i) { return i.stockCost; }), deadCount: dead.length,
      clearCash: sum(dead, function (i) { return i.clear ? i.clear.cashBack : 0; }),
      excessCost: sum(excess, function (i) { return i.excessCost; }),
      reorderCount: reorder.length, reorderCost: sum(reorder, function (i) { return i.orderCost; }), fundedCost: sum(reorder, function (i) { return i.fundCost; }),
      riskCount: items.filter(function (i) { return i.status === 'risk' || i.status === 'out'; }).length,
      lostProfit: sum(items, function (i) { return i.lostProfit; }),
      belowCount: items.filter(function (i) { return i.belowCost; }).length, thinCount: items.filter(function (i) { return i.thin; }).length
    };
    totals.potential = totals.stockRetail - totals.stockCost;
    totals.slowCash = totals.deadCost + totals.excessCost;
    totals.gmroi = totals.stockCost > 0 ? (totals.profit90 * 365 / 90) / totals.stockCost : null;
    totals.margin = totals.revenue90 > 0 ? totals.profit90 / totals.revenue90 : null;
    totals.turnDays = totals.profit90 >= 0 && totals.revenue90 > 0 ? totals.stockCost / (sum(items, function (i) { return i.units90 * i.cost; }) / 90 || 1) : null;
    totals.byStatus = ['out', 'risk', 'reorder', 'ok', 'slow', 'dead'].map(function (st) { var ii = items.filter(function (i) { return i.status === st; }); return { status: st, count: ii.length, stockCost: sum(ii, function (i) { return i.stockCost; }) }; });
    return { settings: s, asOf: iso(today), items: items, totals: totals, cats: cats, abc: abc, reorder: reorder, dead: dead, pricing: pricing, excess: excess, flags: flags };
  }

  /* ---------- the DASHIO reading: plain sentences with the numbers ---------- */
  /* Arabic counted nouns: 1, 2, 3–10, 11+ take different forms. */
  function arN(n, f) { n = Math.round(n); return n === 1 ? f[0] : n === 2 ? f[1] : DK.fmt(n) + ' ' + (n >= 3 && n <= 10 ? f[2] : f[3]); }
  var AR = {
    itemsNom: ['صنف واحد', 'صنفان', 'أصناف', 'صنفاً'], itemsAcc: ['صنفاً واحداً', 'صنفين', 'أصناف', 'صنفاً'], itemsGen: ['صنف واحد', 'صنفين', 'أصناف', 'صنفاً'],
    daysAcc: ['يوماً واحداً', 'يومين', 'أيام', 'يوماً'], units: ['حبة واحدة', 'حبتين', 'حبات', 'حبة']
  };
  function enN(n, one, many) { n = Math.round(n); return DK.fmt(n) + ' ' + (n === 1 ? one : many); }
  function perMonth(i) { var m = i.daily * 30; if (m >= 10) return DK.fmt(Math.round(m)); m = Math.round(m * 10) / 10; return DK.fmt(m, Math.round(m) === m ? 0 : 1); }
  var TX = {
    ar: {
      empty: 'أضف أصنافك أو ارفع ملف الجرد لأقرأ مخزونك.',
      sum: function (t, s) {
        var a = 'مخزونك قيمته ' + money(t.stockCost, 'ar') + ' بالتكلفة و' + money(t.stockRetail, 'ar') + ' بسعر البيع. ';
        if (t.deadCount) a += 'منها ' + money(t.deadCost, 'ar') + ' (' + pct(t.deadCost / (t.stockCost || 1)) + ') نائمة في ' + arN(t.deadCount, AR.itemsGen) + ' ' + (t.deadCount === 1 ? 'لم يُبع' : 'لم تُبع') + ' منذ ' + int(s.deadDays) + ' يوماً أو أكثر';
        else a += 'لا يوجد صنف راكد منذ ' + int(s.deadDays) + ' يوماً';
        if (t.riskCount) a += '، و' + arN(t.riskCount, AR.itemsNom) + ' ' + (t.riskCount === 1 ? 'سينفد قبل أن تصل طلبيته.' : t.riskCount === 2 ? 'سينفدان قبل أن تصل طلبيتهما.' : 'ستنفد قبل أن تصل طلبيتها.');
        else a += '، ولا يوجد صنف مهدد بالنفاد قبل وصول طلبيته.';
        return a;
      },
      reT: function (n, c) { return 'اطلب هذا الأسبوع ' + arN(n, AR.itemsAcc) + ' بتكلفة ' + money(c, 'ar'); },
      reLine: function (i, L) { return bi(i.name, L) + ': ' + arN(i.orderQty, AR.units) + ' (' + (i.status === 'out' ? 'نفد من الرف' : 'المتوفر يكفي ' + coverTxt(i.cover, 'ar')) + '، والتوريد يحتاج ' + arN(i.lead, AR.daysAcc) + ')'; },
      reAct: function (x, t, s) {
        var a = x.week > 0 ? 'أرسل الطلبية اليوم؛ لو أجّلتها أسبوعاً ستفرغ هذه الأصناف من الرف وتخسر نحو ' + money(x.week, 'ar') + ' من الربح.' : 'أرسل الطلبية خلال يومين لتبقى الكميات فوق مخزون الأمان.';
        if (x.shortN) a += ' ' + (x.shortN === 1 ? 'وصنف منها سينقطع' : arN(x.shortN, AR.itemsNom) + ' منها ستنقطع') + ' قبل الوصول حتى لو طلبت الآن، فاطلبها من أقرب مورد.';
        if (s.budget > 0 && t.fundedCost < t.reorderCost) a += ' ميزانيتك ' + money(s.budget, 'ar') + ' تغطي ' + money(t.fundedCost, 'ar') + ' من الطلبية كلها، ورتّبتها حسب الأولوية.';
        return a;
      },
      reOkT: 'لا يحتاج أي صنف إلى طلبية هذا الأسبوع',
      reOkB: function (s) { return 'كل الأصناف التي تُباع فوق نقطة إعادة الطلب (مبيعات مدة التوريد + ' + arN(s.safetyDays, AR.daysAcc).replace('يوماً واحداً', 'يوم واحد') + ' أمان).'; },
      deadT: function (n, c) { return 'الراكد يحبس ' + money(c, 'ar') + ' في ' + arN(n, AR.itemsGen); },
      deadLine: function (i, L) { return bi(i.name, L) + ': ' + (i.daysPlus ? 'لا بيع منذ أكثر من ' + int(i.daysSince - 1) + ' يوماً' : 'لا بيع منذ ' + int(i.daysSince) + ' يوماً') + '، خفّضه ' + pct(i.clear.pct) + ' إلى ' + price(i.clear.price, 'ar'); },
      more2: function (n) { return '؛ و' + arN(n, AR.itemsNom) + ' ' + (n === 1 ? 'آخر' : n === 2 ? 'آخران' : 'أخرى') + ' في قائمة «اطلب الآن».'; },
      more: function (n) { return '؛ و' + arN(n, AR.itemsNom) + ' ' + (n === 1 ? 'آخر' : n === 2 ? 'آخران' : 'أخرى') + ' في قائمة التصفية.'; },
      deadAct: function (cash, re) { return 'هذه التخفيضات تسترد نحو ' + money(cash, 'ar') + ' نقداً' + (re > 0 ? (cash >= re ? '، وهذا يكفي لتمويل طلبية هذا الأسبوع كاملة.' : '، أي ' + pct(cash / re) + ' من طلبية هذا الأسبوع.') : '.') + ' ضعها عند الكاشير أو اعرضها مع الأصناف الأكثر بيعاً.'; },
      deadOkT: function (s) { return 'لا يوجد صنف راكد منذ ' + int(s.deadDays) + ' يوماً'; },
      deadOkB: 'كل صنف على الرف بِيع منه شيء خلال المدة. جرّب مدة أقصر لترى الأصناف التي بدأت تتباطأ.',
      catT: function (c, L) { return 'أعلى ربح لكل ريال في المخزون: قسم «' + bi(c.label, L) + '»'; },
      catB: function (best, worst, L) { return 'كل ريال في قسم «' + bi(best.label, L) + '» يدرّ ' + DK.fmt(best.gmroi, 1) + ' ريال ربحاً في السنة' + (worst && worst !== best ? '، مقابل ' + DK.fmt(worst.gmroi, 1) + ' فقط في قسم «' + bi(worst.label, L) + '» (مخزونه ' + money(worst.stockCost, 'ar') + ')' : '') + '.'; },
      catA: function (best, worst, L) { return worst && worst !== best ? 'قلّل كميات قسم «' + bi(worst.label, L) + '» في الطلبية القادمة ووجّه الفرق إلى قسم «' + bi(best.label, L) + '».' : 'لا تترك قسم «' + bi(best.label, L) + '» ينقص أبداً.'; },
      prT: function (b, th) { var n = b + th; return 'سعر ' + arN(n, AR.itemsGen) + ' يحتاج تعديلاً' + (b ? (n === 1 ? ': يُباع بخسارة' : b === 1 ? '، أحدها يُباع بخسارة' : '، منها ' + int(b) + ' تُباع بخسارة') : ''); },
      prLine: function (i, L) { return bi(i.name, L) + ': تكلفته ' + price(i.cost, 'ar') + ' ويُباع بـ' + price(i.price, 'ar') + (i.belowCost ? ' (تخسر ' + price(Math.round((i.cost - i.price) * 100) / 100, 'ar') + ' في كل حبة)' : ' (هامش ' + pct(i.marginPct) + ' فقط)'); },
      prAct: function (i, g, L) { return 'ارفع سعر ' + bi(i.name, L) + ' إلى ' + price(i.fixPrice, 'ar') + (g > 0 ? '؛ بنفس المبيعات تكسب ' + money(g, 'ar') + ' إضافية كل 3 شهور' : '') + '، أو فاوض المورد على التكلفة.'; },
      abcT: function (n, tot, sh) { return arN(n, AR.itemsNom) + ' من أصل ' + int(tot) + ' ' + (n === 1 ? 'يصنع ' : n === 2 ? 'يصنعان ' : 'تصنع ') + pct(sh) + ' من ربحك'; },
      abcB: function (names, low) { return 'أهمها: ' + names + '.' + (low ? ' ' + (low === 1 ? 'واحد منها' : int(low) + ' منها') + ' تحت نقطة إعادة الطلب الآن.' : ''); },
      abcA: 'هذه أصناف الفئة A: أعطها أفضل مكان على الرف، وراجع كمياتها كل أسبوع، ولا تتركها تنفد.',
      exT: function (c) { return 'كميات تزيد عن حاجة 3 شهور تحبس ' + money(c, 'ar'); },
      exLine: function (i, L) { return bi(i.name, L) + ': عندك ' + int(i.qty) + ' وتبيع نحو ' + perMonth(i) + ' في الشهر'; },
      exA: 'لا تُعِد طلبها حتى تنزل كمياتها، واسأل المورد عن إرجاع الفائض أو استبداله.',
      upT: function (i, L) { return 'الطلب على ' + bi(i.name, L) + ' يرتفع'; },
      upB: function (i) { return 'بعت ' + arN(i.sold30, AR.units) + ' في آخر 30 يوماً، أي ' + pct(i.trend - 1) + ' فوق متوسطك الشهري في آخر 3 شهور.'; },
      upA: 'زِد كمية طلبيته القادمة ولا تكرر الكمية القديمة.',
      downT: function (i, L) { return 'مبيعات ' + bi(i.name, L) + ' تتراجع'; },
      downB: function (i) { return 'بعت ' + arN(i.sold30, AR.units) + ' فقط في آخر 30 يوماً، من أصل ' + int(i.sold90) + ' خلال 3 شهور.'; },
      downA: 'اطلب كمية أقل من المعتاد في المرة القادمة وراقبه أسبوعين.',
      dataT: 'ملاحظات على بياناتك',
      data: function (f) {
        var a = [];
        if (f.noSales) a.push('أصناف بلا أرقام مبيعات: ' + int(f.noSales) + '، فلا أستطيع حساب إعادة الطلب لها');
        if (f.sold90Fixed) a.push('أصناف مبيعات 90 يوماً فيها أقل من مبيعات 30 يوماً: ' + int(f.sold90Fixed) + '، فاعتبرتها مساوية');
        if (f.negQty) a.push('أصناف رصيدها سالب: ' + int(f.negQty) + '، فاعتبرته صفراً');
        if (f.noCost) a.push('أصناف بلا تكلفة: ' + int(f.noCost) + '، فربحها غير دقيق');
        if (f.noLead) a.push('أصناف بلا مدة توريد: ' + int(f.noLead) + '، فافترضت 7 أيام');
        return a.join('؛ ') + '.';
      },
      dataA: 'صحّح هذه الخانات في الجدول لتصبح التوصيات أدق.'
    },
    en: {
      empty: 'Add your items or upload your stock file and I will read your stock.',
      sum: function (t, s) {
        var a = 'Your stock is worth ' + money(t.stockCost, 'en') + ' at cost and ' + money(t.stockRetail, 'en') + ' at selling price. ';
        if (t.deadCount) a += money(t.deadCost, 'en') + ' of it (' + pct(t.deadCost / (t.stockCost || 1)) + ') is asleep in ' + enN(t.deadCount, 'item', 'items') + ' with no sale in ' + int(s.deadDays) + ' days or more';
        else a += 'No item has gone ' + int(s.deadDays) + ' days without a sale';
        if (t.riskCount) a += ', and ' + enN(t.riskCount, 'item', 'items') + (t.riskCount === 1 ? ' will' : ' will') + ' run out before the next delivery can arrive.';
        else a += ', and nothing is set to run out before its delivery arrives.';
        return a;
      },
      reT: function (n, c) { return 'Order ' + enN(n, 'item', 'items') + ' this week for ' + money(c, 'en'); },
      reLine: function (i, L) { return bi(i.name, L) + ': ' + enN(i.orderQty, 'unit', 'units') + ' (' + (i.status === 'out' ? 'already out' : 'stock lasts ' + coverTxt(i.cover, 'en')) + ', delivery takes ' + enN(i.lead, 'day', 'days') + ')'; },
      reAct: function (x, t, s) {
        var a = x.week > 0 ? 'Send the order today; wait a week and these shelves go empty, costing you about ' + money(x.week, 'en') + ' in profit.' : 'Place the order within two days to stay above safety stock.';
        if (x.shortN) a += ' ' + enN(x.shortN, 'item', 'items') + ' will run short before delivery even if you order now, so use your nearest supplier.';
        if (s.budget > 0 && t.fundedCost < t.reorderCost) a += ' Your budget of ' + money(s.budget, 'en') + ' covers ' + money(t.fundedCost, 'en') + ' of the full order, ranked by priority.';
        return a;
      },
      reOkT: 'Nothing needs ordering this week',
      reOkB: function (s) { return 'Every item that sells is above its reorder point (sales during the lead time + ' + enN(s.safetyDays, 'safety day', 'safety days') + ').'; },
      deadT: function (n, c) { return 'Dead stock holds ' + money(c, 'en') + ' in ' + enN(n, 'item', 'items'); },
      deadLine: function (i, L) { return bi(i.name, L) + ': ' + (i.daysPlus ? 'no sale in over ' + int(i.daysSince - 1) + ' days' : 'no sale in ' + int(i.daysSince) + ' days') + ', cut ' + pct(i.clear.pct) + ' to ' + price(i.clear.price, 'en'); },
      more: function (n) { return '; and ' + enN(n, 'more item', 'more items') + ' in the clearance list.'; },
      more2: function (n) { return '; and ' + enN(n, 'more item', 'more items') + ' in the Order now list.'; },
      deadAct: function (cash, re) { return 'These markdowns bring back about ' + money(cash, 'en') + ' in cash' + (re > 0 ? (cash >= re ? ', enough to pay for this week\'s whole order.' : ', ' + pct(cash / re) + ' of this week\'s order.') : '.') + ' Put them by the till or bundle them with your best sellers.'; },
      deadOkT: function (s) { return 'No item has gone ' + int(s.deadDays) + ' days unsold'; },
      deadOkB: 'Everything on the shelf sold at least once in that time. Try a shorter window to spot items that are slowing down.',
      catT: function (c, L) { return 'Most profit per riyal of stock: ' + bi(c.label, L); },
      catB: function (best, worst, L) { return 'Each riyal you keep in ' + bi(best.label, L) + ' earns ' + DK.fmt(best.gmroi, 1) + ' riyals of profit a year' + (worst && worst !== best ? ', against only ' + DK.fmt(worst.gmroi, 1) + ' in ' + bi(worst.label, L) + ' (' + money(worst.stockCost, 'en') + ' on the shelf)' : '') + '.'; },
      catA: function (best, worst, L) { return worst && worst !== best ? 'Buy less ' + bi(worst.label, L) + ' next order and move the difference into ' + bi(best.label, L) + '.' : 'Never let ' + bi(best.label, L) + ' run short.'; },
      prT: function (b, th) { var n = b + th; return enN(n, 'price needs', 'prices need') + ' fixing' + (b ? (n === 1 ? ': it sells at a loss' : ', ' + DK.fmt(b) + ' selling at a loss') : ''); },
      prLine: function (i, L) { return bi(i.name, L) + ': costs ' + price(i.cost, 'en') + ', sells at ' + price(i.price, 'en') + (i.belowCost ? ' (you lose ' + price(Math.round((i.cost - i.price) * 100) / 100, 'en') + ' a unit)' : ' (only ' + pct(i.marginPct) + ' margin)'); },
      prAct: function (i, g, L) { return 'Raise ' + bi(i.name, L) + ' to ' + price(i.fixPrice, 'en') + (g > 0 ? '; at the same volume that adds ' + money(g, 'en') + ' every 3 months' : '') + ', or renegotiate the cost with the supplier.'; },
      abcT: function (n, tot, sh) { return DK.fmt(n) + ' of your ' + DK.fmt(tot) + ' items make ' + pct(sh) + ' of your profit'; },
      abcB: function (names, low) { return 'The biggest: ' + names + '.' + (low ? ' ' + DK.fmt(low) + ' of them ' + (low === 1 ? 'is' : 'are') + ' below the reorder point right now.' : ''); },
      abcA: 'These are your A items: give them the best shelf space, check them every week and never let them run out.',
      exT: function (c) { return 'Stock beyond 3 months of sales holds ' + money(c, 'en'); },
      exLine: function (i, L) { return bi(i.name, L) + ': ' + int(i.qty) + ' on hand, selling about ' + perMonth(i) + ' a month'; },
      exA: 'Skip these in the next orders until they come down, and ask the supplier about returns or swaps.',
      upT: function (i, L) { return 'Demand for ' + bi(i.name, L) + ' is rising'; },
      upB: function (i) { return 'You sold ' + enN(i.sold30, 'unit', 'units') + ' in the last 30 days, ' + pct(i.trend - 1) + ' above your monthly average for the last 3 months.'; },
      upA: 'Order more of it next time instead of repeating the old quantity.',
      downT: function (i, L) { return 'Sales of ' + bi(i.name, L) + ' are slipping'; },
      downB: function (i) { return 'Only ' + enN(i.sold30, 'unit', 'units') + ' sold in the last 30 days, out of ' + int(i.sold90) + ' over 3 months.'; },
      downA: 'Order less than usual next time and watch it for two weeks.',
      dataT: 'Notes on your data',
      data: function (f) {
        var a = [];
        if (f.noSales) a.push(enN(f.noSales, 'item has', 'items have') + ' no sales figures, so I cannot plan their reorders');
        if (f.sold90Fixed) a.push(enN(f.sold90Fixed, 'item shows', 'items show') + ' fewer 90-day than 30-day sales; I treated them as equal');
        if (f.negQty) a.push(enN(f.negQty, 'item has', 'items have') + ' negative stock; I treated it as zero');
        if (f.noCost) a.push(enN(f.noCost, 'item has', 'items have') + ' no cost, so its profit is not exact');
        if (f.noLead) a.push(enN(f.noLead, 'item has', 'items have') + ' no lead time; I assumed 7 days');
        return a.join('; ') + '.';
      },
      dataA: 'Fix these cells in the table to sharpen the advice.'
    }
  };
  function coverTxt(c, lang) {
    if (!isFinite(c)) return lang === 'en' ? 'indefinitely' : 'مدة مفتوحة';
    var d = Math.floor(c);
    if (c < 1) return lang === 'en' ? 'under a day' : 'أقل من يوم';
    return lang === 'en' ? enN(d, 'day', 'days') : arN(d, AR.daysAcc);
  }

  /** Builds the reading {summary, insights[]} in the given language. Changes with every input. */
  function insights(R, lang) {
    var L = lang === 'en' ? 'en' : 'ar', T = TX[L], t = R.totals, s = R.settings, out = [];
    if (!R.items.length) return { summary: T.empty, insights: [] };
    var sep = L === 'en' ? '; ' : '؛ ';
    // 1. what to order this week
    if (R.reorder.length) {
      var top = R.reorder.slice(0, 5), x = { week: top.reduce(function (a, i) { return a + i.lostWeek; }, 0), shortN: top.filter(function (i) { return i.shortDays > 0; }).length };
      out.push({ k: 'reorder', w: t.riskCount ? 100 : 70, tone: t.riskCount ? 'bad' : 'warn', title: T.reT(top.length, top.reduce(function (a, i) { return a + i.orderCost; }, 0)), body: top.slice(0, 3).map(function (i) { return T.reLine(i, L); }).join(sep) + (top.length > 3 ? T.more2(top.length - 3) : '.'), action: T.reAct(x, t, s) });
    } else out.push({ k: 'reorder', w: 20, tone: 'good', title: T.reOkT, body: T.reOkB(s) });
    // 2. dead stock to clear
    if (R.dead.length) {
      var dd = R.dead.slice(0, 3), reCost = R.reorder.slice(0, 5).reduce(function (a, i) { return a + i.orderCost; }, 0);
      out.push({ k: 'dead', w: 90 + Math.min(9, t.deadCost / (t.stockCost || 1) * 30), tone: t.deadCost / (t.stockCost || 1) > 0.1 ? 'bad' : 'warn', title: T.deadT(R.dead.length, t.deadCost), body: dd.map(function (i) { return T.deadLine(i, L); }).join(sep) + (R.dead.length > 3 ? T.more(R.dead.length - 3) : '.'), action: T.deadAct(t.clearCash, reCost) });
    } else out.push({ k: 'dead', w: 25, tone: 'good', title: T.deadOkT(s), body: T.deadOkB });
    // 3. below cost / thin margin
    if (R.pricing.length) {
      var p0 = R.pricing[0];
      out.push({ k: 'pricing', w: t.belowCount ? 85 : 60, tone: t.belowCount ? 'bad' : 'warn', title: T.prT(t.belowCount, t.thinCount), body: R.pricing.slice(0, 3).map(function (i) { return T.prLine(i, L); }).join(sep) + '.', action: p0.fixPrice ? T.prAct(p0, p0.fixGain, L) : '' });
    }
    // 4. category earning most per riyal of stock
    var cs = R.cats.filter(function (c) { return c.gmroi !== null && c.stockCost > 0; });
    if (cs.length >= 1) {
      var best = cs[0], worst = cs.length > 1 ? cs[cs.length - 1] : null;
      out.push({ k: 'cat', w: 65, tone: 'good', title: T.catT(best, L), body: T.catB(best, worst, L), action: T.catA(best, worst, L) });
    }
    // 5. the few items that make most of the profit
    var A = R.items.filter(function (i) { return i.abc === 'A'; }).sort(function (a, b) { return b.profit90 - a.profit90; });
    if (A.length && R.items.length >= 5) {
      var share = A.reduce(function (a, i) { return a + i.profit90; }, 0) / (R.abc.reduce(function (a, g) { return a + g.profit; }, 0) || 1);
      var low = A.filter(function (i) { return i.orderQty > 0 || i.status === 'out'; }).length;
      var names = A.slice(0, 4).map(function (i) { return bi(i.name, L); });
      out.push({ k: 'abc', w: low ? 62 : 45, tone: 'info', title: T.abcT(A.length, R.items.length, share), body: T.abcB(joinList(names, L), low), action: T.abcA });
    }
    // 6. overstock on items that still sell
    if (R.excess.length && t.excessCost > 0) {
      out.push({ k: 'excess', w: 50 + Math.min(10, t.excessCost / (t.stockCost || 1) * 40), tone: 'warn', title: T.exT(t.excessCost), body: R.excess.slice(0, 3).map(function (i) { return T.exLine(i, L); }).join(sep) + '.', action: T.exA });
    }
    // 7. demand shifts
    var up = R.items.filter(function (i) { return i.trend !== null && i.trend >= 1.5 && i.sold30 >= 5 && !i.dead; }).sort(function (a, b) { return b.trend * b.unitMargin - a.trend * a.unitMargin; })[0];
    if (up) out.push({ k: 'up', w: 48, tone: 'info', title: T.upT(up, L), body: T.upB(up), action: T.upA });
    var down = R.items.filter(function (i) { return i.trend !== null && i.trend <= 0.4 && i.sold90 >= 10 && !i.dead && i.sold30 > 0; }).sort(function (a, b) { return b.stockCost - a.stockCost; })[0];
    if (down) out.push({ k: 'down', w: 46, tone: 'warn', title: T.downT(down, L), body: T.downB(down), action: T.downA });
    // 8. data quality
    var f = R.flags;
    if (f.noSales || f.sold90Fixed || f.negQty || f.noCost || f.noLead) out.push({ k: 'data', w: f.noSales ? 95 : 40, tone: 'info', title: T.dataT, body: T.data(f, L), action: T.dataA });
    out.sort(function (a, b) { return b.w - a.w; });
    return { summary: T.sum(t, s), insights: out.slice(0, 6) };
  }

  /* ---------- reading the visitor's file ---------- */
  var SYN = {
    sku: ['sku', 'code', 'item code', 'product code', 'barcode', 'item no', 'item number', 'ref', 'كود', 'الكود', 'رمز', 'رمز الصنف', 'كود الصنف', 'رقم الصنف', 'باركود', 'الباركود', 'رقم المنتج', 'كود المنتج', 'الرقم المرجعي'],
    name: ['name', 'item', 'item name', 'product', 'product name', 'description', 'item description', 'اسم', 'الاسم', 'اسم الصنف', 'الصنف', 'المنتج', 'اسم المنتج', 'البيان', 'الوصف', 'الماده', 'اسم الماده', 'السلعه'],
    cat: ['category', 'dept', 'department', 'group', 'type', 'section', 'family', 'قسم', 'القسم', 'الفئه', 'التصنيف', 'المجموعه', 'النوع', 'فئه الصنف', 'تصنيف الصنف', 'الاقسام'],
    cost: ['cost', 'unit cost', 'purchase price', 'buy price', 'buying price', 'cost price', 'wholesale', 'wholesale price', 'التكلفه', 'تكلفه', 'سعر الشراء', 'سعر التكلفه', 'تكلفه الحبه', 'تكلفه الوحده', 'سعر الجمله', 'الشراء', 'كلفه', 'الكلفه', 'سعر المورد'],
    price: ['price', 'selling price', 'sale price', 'sell price', 'retail', 'retail price', 'unit price', 'سعر البيع', 'سعر التجزئه', 'سعر المستهلك', 'السعر', 'سعر الحبه', 'سعر الوحده', 'سعر البيع للعميل', 'سعر الرف'],
    qty: ['qty', 'quantity', 'on hand', 'qty on hand', 'stock', 'in stock', 'stock on hand', 'balance', 'available', 'current stock', 'الكميه', 'كميه', 'الرصيد', 'الرصيد الحالي', 'المتوفر', 'الكميه المتوفره', 'المخزون', 'رصيد المستودع', 'العدد', 'الموجود', 'الكميه الحاليه', 'رصيد المخزون', 'الكميه بالمخزن'],
    sold30: ['sold 30', 'sold 30 days', 'sold 30d', 'sales 30 days', 'sales 30d', 'last 30 days', 'monthly sales', 'sold this month', 'sales last month', 'units sold month', 'مبيعات 30', 'مبيعات 30 يوم', 'مبيعات اخر شهر', 'مبيعات الشهر', 'المباع خلال 30 يوم', 'مبيعات اخر 30 يوم', 'بيع الشهر', 'المباع اخر شهر', 'مبيعات شهر'],
    sold90: ['sold 90', 'sold 90 days', 'sold 90d', 'sales 90 days', 'sales 90d', 'last 90 days', 'quarter sales', 'sales 3 months', 'sold 3 months', 'مبيعات 90', 'مبيعات 90 يوم', 'مبيعات 3 شهور', 'مبيعات ثلاث شهور', 'مبيعات 3 اشهر', 'مبيعات اخر 3 اشهر', 'مبيعات اخر 3 شهور', 'المباع خلال 90 يوم', 'مبيعات الربع', 'المباع اخر 3 شهور'],
    lastSale: ['last sale', 'last sold', 'last sale date', 'date of last sale', 'last sold date', 'last movement', 'اخر بيع', 'تاريخ اخر بيع', 'اخر عمليه بيع', 'تاريخ اخر حركه', 'اخر حركه', 'تاريخ اخر مبيع', 'اخر مبيع'],
    lead: ['lead time', 'lead', 'lead days', 'lead time days', 'supplier lead time', 'delivery days', 'days to deliver', 'مده التوريد', 'ايام التوريد', 'مده الوصول', 'مده التوصيل', 'زمن التوريد', 'التوريد', 'مده توريد المورد', 'ايام الوصول']
  };
  function bigrams(s) { var t = ' ' + s + ' ', g = {}; for (var i = 0; i < t.length - 1; i++) g[t.substr(i, 2)] = (g[t.substr(i, 2)] || 0) + 1; return g; }
  function dice(a, b) { var ga = bigrams(a), gb = bigrams(b), inter = 0, ta = 0, tb = 0, k; for (k in ga) { ta += ga[k]; if (gb[k]) inter += Math.min(ga[k], gb[k]); } for (k in gb) tb += gb[k]; return ta + tb ? 2 * inter / (ta + tb) : 0; }
  function window_(nh) {
    if (/(^| )(90|3 ?(شهور|اشهر|months?)|ثلاث ?(شهور|اشهر)|ربع|quarter|quarterly)( |$)/.test(nh) || /90/.test(nh)) return 90;
    if (/(^| )(30|شهر|الشهر|month|monthly)( |$)/.test(nh) || /30/.test(nh)) return 30;
    return 0;
  }
  function scoreHeader(h, field) {
    var nh = DK.norm(h); if (!nh) return 0;
    var best = 0;
    SYN[field].forEach(function (syn) {
      var ns = DK.norm(syn), sc;
      if (!ns) return;
      if (nh === ns) sc = 1;
      else if ((' ' + nh + ' ').indexOf(' ' + ns + ' ') >= 0) sc = 0.8 + 0.15 * ns.length / nh.length;
      else sc = dice(nh, ns) * 0.9;
      if (sc > best) best = sc;
    });
    var w = window_(nh), saleWord = /(بيع|مبيع|مباع|sold|sale|sales)/.test(nh);
    if (field === 'sold30') best = w === 90 ? best * 0.3 : (w === 30 && saleWord ? Math.max(best, 0.9) : best);
    if (field === 'sold90') best = w === 30 ? best * 0.3 : (w === 90 && saleWord ? Math.max(best, 0.9) : best);
    if ((field === 'price' || field === 'cost') && /(مبيعات|مباع|sold|sales)/.test(nh) && !/(سعر|price|تكلف|cost)/.test(nh)) best *= 0.3;
    if (field === 'price' && /(شراء|تكلف|كلف|جمل|cost|purchase|buy|wholesale|مورد)/.test(nh)) best *= 0.3;
    if (field === 'cost' && /(بيع|تجزئ|مستهلك|retail|sell|sale)/.test(nh)) best *= 0.3;
    if (field === 'lastSale' && !/(اخر|last|تاريخ|date)/.test(nh)) best *= 0.5;
    if (field === 'name' && /(كود|رمز|code|sku|رقم|barcode|باركود)/.test(nh)) best *= 0.3;
    if (field === 'qty' && /(مبيعات|مباع|sold|sales)/.test(nh)) best *= 0.3;
    return Math.min(1, best);
  }
  var NUMERIC = { cost: 1, price: 1, qty: 1, sold30: 1, sold90: 1, lead: 1 };
  /** Maps file columns to the fields this tool needs. sensed = DK.sense(rows). Returns {map:{field:colIndex|null}, conf:{field:0..1}, score}. */
  function mapColumns(sensed) {
    var cols = sensed.cols || [], cand = [];
    cols.forEach(function (c) {
      FIELDS.forEach(function (f) {
        var sc = scoreHeader(c.name, f);
        if (NUMERIC[f] && c.type !== 'number' && c.type !== 'percent' && c.filled > 0) sc *= 0.35;
        if (f === 'lastSale' && c.type !== 'date' && c.type !== 'number' && c.filled > 0) sc *= 0.5;
        if (sc >= 0.5) cand.push({ c: c.i, f: f, s: sc });
      });
    });
    cand.sort(function (a, b) { return b.s - a.s; });
    var map = {}, conf = {}, used = {};
    FIELDS.forEach(function (f) { map[f] = null; conf[f] = 0; });
    cand.forEach(function (x) { if (map[x.f] === null && !used[x.c]) { map[x.f] = x.c; conf[x.f] = x.s; used[x.c] = 1; } });
    // fall back on what the kit understood from the values themselves
    function free(pred) { return cols.filter(function (c) { return !used[c.i] && pred(c); })[0]; }
    if (map.name === null) { var nc = free(function (c) { return c.role === 'product' || c.role === 'id' || c.type === 'text'; }); if (nc) { map.name = nc.i; conf.name = 0.4; used[nc.i] = 1; } }
    if (map.cat === null) { var cc = free(function (c) { return c.role === 'category' || (c.type === 'category' && c.unique > 1 && c.unique < Math.max(3, c.filled * 0.6)); }); if (cc) { map.cat = cc.i; conf.cat = 0.4; used[cc.i] = 1; } }
    if (map.lastSale === null) { var dc = free(function (c) { return c.type === 'date'; }); if (dc) { map.lastSale = dc.i; conf.lastSale = 0.4; used[dc.i] = 1; } }
    var score = FIELDS.reduce(function (a, f) { return a + conf[f]; }, 0);
    return { map: map, conf: conf, score: score };
  }
  /** Turns file rows into items with a column map. Returns {items, skipped}. lastSale may be a date or "days since". */
  function fromRows(rows, map, asOf, limit) {
    var today = asOf ? noon(asOf instanceof Date ? asOf : DK.toDate(asOf)) : noon(new Date());
    var out = [], skipped = 0;
    function cell(r, f) { return map[f] === null || map[f] === undefined ? null : r[map[f]]; }
    (rows || []).forEach(function (r) {
      var name = cell(r, 'name'); name = name === null || name === undefined ? '' : String(name).trim();
      if (!name) { skipped++; return; }
      var ls = cell(r, 'lastSale'), lastSale = null;
      if (ls !== null && ls !== undefined && String(ls).trim() !== '') {
        var d = DK.toDate(ls);
        if (d) lastSale = iso(d);
        else { var nd = DK.num(ls, NaN); if (isFinite(nd) && nd >= 0 && nd < 3650) lastSale = iso(new Date(today.getTime() - Math.round(nd) * DAY)); }
      }
      out.push({ id: 'f' + (out.length + 1), sku: cell(r, 'sku') === null ? '' : String(cell(r, 'sku')).trim(), name: name, cat: cell(r, 'cat') === null ? '' : String(cell(r, 'cat')).trim(),
        cost: n0(cell(r, 'cost')), price: n0(cell(r, 'price')), qty: n0(cell(r, 'qty')), sold30: nOrNull(cell(r, 'sold30')), sold90: nOrNull(cell(r, 'sold90')), lastSale: lastSale, lead: nOrNull(cell(r, 'lead')) });
    });
    var total = out.length;
    if (limit && out.length > limit) out = out.slice(0, limit);
    return { items: out, skipped: skipped, total: total };
  }

  /* ---------- the sample shop: «تموينات الوادي الأخضر» (fictional) ---------- */
  var C = {
    G: { ar: 'مواد غذائية', en: 'Groceries' }, D: { ar: 'مشروبات وسناكس', en: 'Drinks & snacks' }, C: { ar: 'منظفات', en: 'Cleaning' },
    P: { ar: 'عناية شخصية', en: 'Personal care' }, A: { ar: 'إكسسوارات الجوال', en: 'Phone accessories' }
  };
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
    ['C07', 'معطر جو', 'Air freshener', 'C', 7, 12, 68, 0, 3, 104, 7],
    ['P01', 'شامبو 400 مل', 'Shampoo 400 ml', 'P', 14.5, 15.5, 84, 54, 156, 1, 5],
    ['P02', 'معجون أسنان', 'Toothpaste', 'P', 4.8, 7.5, 135, 78, 225, 0, 5],
    ['P03', 'عطر رجالي 100 مل', "Men's perfume 100 ml", 'P', 95, 160, 24, 0, 3, 128, 14],
    ['P04', 'صابون × 4 حبات', 'Soap bars × 4', 'P', 6, 9.5, 90, 57, 180, 2, 5],
    ['P05', 'مزيل عرق', 'Deodorant', 'P', 9, 14, 66, 33, 90, 3, 6],
    ['P06', 'كريم مرطب 200 مل', 'Moisturising cream 200 ml', 'P', 18, 29, 52, 0, 0, 210, 10],
    ['P07', 'شفرات حلاقة × 4', 'Razor blades × 4', 'P', 16, 24, 18, 63, 162, 0, 7],
    ['A01', 'شاحن سريع 20 واط', '20 W fast charger', 'A', 22, 59, 21, 102, 264, 0, 7],
    ['A02', 'كيبل Type-C متر', 'USB-C cable 1 m', 'A', 6, 25, 192, 120, 345, 0, 7],
    ['A03', 'سماعة لاسلكية', 'Wireless earbuds', 'A', 48, 99, 30, 45, 123, 2, 10],
    ['A04', 'جراب آيفون 11', 'iPhone 11 case', 'A', 9, 35, 140, 0, 6, 160, 14],
    ['A05', 'حامي شاشة زجاجي', 'Tempered screen protector', 'A', 2.5, 20, 450, 135, 390, 0, 10],
    ['A06', 'باور بانك 10000 مللي أمبير', '10,000 mAh power bank', 'A', 42, 85, 75, 9, 27, 37, 10],
    ['A07', 'حامل جوال للسيارة', 'Car phone holder', 'A', 15, 39, 60, 0, 0, 200, 14],
    ['A08', 'شاحن سيارة', 'Car charger', 'A', 14, 35, 54, 27, 90, 5, 10]
  ];
  /** The fictional sample shop, with last-sale dates counted back from asOf so it always looks current. */
  function sample(asOf) {
    var today = asOf ? noon(asOf instanceof Date ? asOf : DK.toDate(asOf)) : noon(new Date());
    return RAW.map(function (r, i) {
      return { id: 's' + (i + 1), sku: r[0], name: { ar: r[1], en: r[2] }, cat: C[r[3]], cost: r[4], price: r[5], qty: r[6], sold30: r[7], sold90: r[8], lastSale: iso(new Date(today.getTime() - r[9] * DAY)), lead: r[10] };
    });
  }

  /** Rows for the Excel export (full version). kind: 'reorder' | 'dead' | 'all'. */
  function exportRows(R, kind, lang) {
    var L = lang === 'en' ? 'en' : 'ar', ar = L === 'ar';
    var ST = ar ? { out: 'نفد', risk: 'سينفد قبل التوريد', reorder: 'اطلب الآن', ok: 'سليم', slow: 'بطيء/فائض', dead: 'راكد' } : { out: 'Out of stock', risk: 'Runs out before delivery', reorder: 'Reorder now', ok: 'Healthy', slow: 'Slow / excess', dead: 'Dead' };
    var r2 = function (x) { return isFinite(x) ? Math.round(x * 100) / 100 : ''; };
    if (kind === 'reorder') return [ar ? ['الكود', 'الصنف', 'القسم', 'المتوفر', 'يكفي (يوم)', 'مدة التوريد', 'نقطة إعادة الطلب', 'الكمية المقترحة', 'التكلفة', 'المموّل من الميزانية', 'الحالة'] : ['SKU', 'Item', 'Category', 'On hand', 'Cover (days)', 'Lead time', 'Reorder point', 'Suggested qty', 'Cost', 'Funded qty', 'Status']]
      .concat(R.reorder.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.qty, r2(i.cover), i.lead, Math.ceil(i.rop), i.orderQty, r2(i.orderCost), i.fundQty, ST[i.status]]; }));
    if (kind === 'dead') return [ar ? ['الكود', 'الصنف', 'القسم', 'الكمية', 'أيام بلا بيع', 'المال المحبوس (تكلفة)', 'السعر الحالي', 'التخفيض المقترح', 'سعر التصفية', 'النقد المسترد'] : ['SKU', 'Item', 'Category', 'Qty', 'Days unsold', 'Cash tied (cost)', 'Current price', 'Suggested markdown', 'Clearance price', 'Cash back']]
      .concat(R.dead.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.qty, i.daysSince === null ? '' : i.daysSince, r2(i.stockCost), i.price, r2(i.clear ? i.clear.pct : 0), i.clear ? i.clear.price : '', r2(i.clear ? i.clear.cashBack : 0)]; }));
    return [ar ? ['الكود', 'الصنف', 'القسم', 'التكلفة', 'سعر البيع', 'الهامش', 'المتوفر', 'مبيعات 30 يوم', 'مبيعات 90 يوم', 'آخر بيع', 'مدة التوريد', 'البيع اليومي', 'يكفي (يوم)', 'نقطة إعادة الطلب', 'الكمية المقترحة', 'قيمة المخزون بالتكلفة', 'قيمة المخزون بسعر البيع', 'ربح 90 يوم', 'فئة ABC', 'الحالة'] : ['SKU', 'Item', 'Category', 'Cost', 'Price', 'Margin', 'On hand', 'Sold 30 days', 'Sold 90 days', 'Last sale', 'Lead time', 'Daily sales', 'Cover (days)', 'Reorder point', 'Suggested qty', 'Stock at cost', 'Stock at retail', '90-day profit', 'ABC', 'Status']]
      .concat(R.items.map(function (i) { return [i.sku, lbl(i.name, L), lbl(i.cat, L), i.cost, i.price, i.marginPct === null ? '' : r2(i.marginPct), i.qty, i.sold30 === null ? '' : i.sold30, i.sold90 === null ? '' : i.sold90, i.lastSale || '', i.lead, r2(i.daily), isFinite(i.cover) ? r2(i.cover) : '', r2(i.rop), i.orderQty, r2(i.stockCost), r2(i.stockRetail), r2(i.profit90), i.abc, ST[i.status]]; }));
  }

  /** The week's plan as plain text, for copying into WhatsApp or a note (free in the trial). */
  function planText(R, lang) {
    var L = lang === 'en' ? 'en' : 'ar', ar = L === 'ar', lines = [];
    lines.push(ar ? 'خطة المخزون لهذا الأسبوع — DASHIO' : 'This week\'s stock plan — DASHIO');
    if (R.reorder.length) { lines.push(''); lines.push(ar ? 'اطلب:' : 'Order:'); R.reorder.slice(0, 10).forEach(function (i) { lines.push('• ' + bi(i.name, L) + ' — ' + int(i.orderQty) + (ar ? ' حبة' : ' units')); }); }
    if (R.dead.length) { lines.push(''); lines.push(ar ? 'صرّف الراكد:' : 'Clear dead stock:'); R.dead.slice(0, 10).forEach(function (i) { lines.push('• ' + bi(i.name, L) + ' — ' + (ar ? 'خصم ' : 'cut ') + pct(i.clear.pct) + ' → ' + price(i.clear.price, L)); }); }
    if (R.pricing.length) { lines.push(''); lines.push(ar ? 'صحّح السعر:' : 'Fix the price:'); R.pricing.slice(0, 10).forEach(function (i) { lines.push('• ' + bi(i.name, L) + ' — ' + price(i.price, L) + ' → ' + price(i.fixPrice, L)); }); }
    return lines.join('\n');
  }

  function daysText(n, lang) { return lang === 'en' ? enN(n, 'day', 'days') : arN(n, ['يوم واحد', 'يومان', 'أيام', 'يوماً']); }
  return { daysText: daysText, DEFAULTS: DEFAULTS, FIELDS: FIELDS, analyze: analyze, insights: insights, mapColumns: mapColumns, scoreHeader: scoreHeader, fromRows: fromRows, sample: sample, exportRows: exportRows, planText: planText, label: lbl, catKey: key, coverText: coverTxt, iso: iso };
});
