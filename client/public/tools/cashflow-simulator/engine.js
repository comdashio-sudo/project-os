/* Cashflow Simulator engine (DASHIO ready solutions).
   Pure calculation and analysis, no DOM. Works in Node (require) and in the browser (window.CashflowEngine).
   Everything is an approximation for planning: monthly buckets, 30-day months, VAT on an invoice basis. Not tax advice. */
(function (root, factory) {
  var DK = (typeof module !== 'undefined' && module.exports) ? require('../_kit/kit.js') : root.DK;
  var E = factory(DK);
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.CashflowEngine = E;
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var VAT = 0.15, BUCKETS = [0, 30, 60, 90], PRE = 7; // months of history kept for a running business (covers 90 days + 90 days late)
  var AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var EN_M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* Approximate first day of Ramadan (Umm al-Qura, may differ by a day). Used only to place the seasonal dip/peak. */
  var RAMADAN = { 2025: [3, 1], 2026: [2, 18], 2027: [2, 8], 2028: [1, 28], 2029: [1, 16], 2030: [1, 6] };

  function num(v, d) { return DK.num(v, d === undefined ? 0 : d); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fmt(n) { return DK.fmt(Math.round(n)); }
  // negative amounts are wrapped in a left-to-right isolate so the minus stays on the left inside Arabic text
  function money(n, lang) { var s = fmt(n); if (Math.round(n) < 0 && lang !== 'en') s = '\u2066' + s + '\u2069'; return lang === 'en' ? 'SAR\u00A0' + s : s + '\u00A0ر.س'; } // no line break inside an amount
  function moneyK(n, lang) { // short money for sentences: 84,000 → 84 ألف ر.س / SAR 84K
    var a = Math.abs(n);
    if (a < 10000) return money(n, lang);
    var v = a >= 1e6 ? DK.fmt(n / 1e6, a >= 1e7 ? 0 : 2) : DK.fmt(Math.round(n / 1000), 0);
    if (n < 0 && lang !== 'en') v = '\u2066' + v + '\u2069';
    return lang === 'en' ? 'SAR\u00A0' + v + (a >= 1e6 ? 'M' : 'K') : v + (a >= 1e6 ? '\u00A0مليون' : '\u00A0ألف') + '\u00A0ر.س';
  }

  /* ---------- calendar ---------- */
  function cal(start, i) { var t = start.y * 12 + (start.m - 1) + i; return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 }; }
  function monthLabel(start, i, lang, short) {
    var c = cal(start, i), n = (lang === 'en' ? EN_M : AR_M)[c.m - 1];
    return short ? n : n + ' ' + c.y;
  }
  /** Calendar months (1..12) touched by Ramadan and the Eid al-Fitr month, for a year. */
  function ramadanMonths(y) {
    var r = RAMADAN[y]; if (!r) return { ramadan: [], eid: null };
    var startM = r[0], startD = r[1], endM = startD > 2 ? (startM % 12) + 1 : startM; // ~29-30 days
    var eidM = startD + 29 > (startM === 2 ? 28 : 30) ? (startM % 12) + 1 : startM;
    var list = [startM]; if (endM !== startM) list.push(endM);
    return { ramadan: list, eid: eidM };
  }
  /** Ready-made seasonality curves (index per calendar month, 1 = a normal month), placed around Ramadan of the start year. */
  function seasonPreset(kind, year) {
    var s = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    if (kind === 'flat') return s;
    var rm = ramadanMonths(year);
    if (kind === 'services') { // technical/maintenance services: strong summer (AC season), quiet Ramadan
      s = [0.9, 0.95, 0.95, 1, 1.1, 1.3, 1.45, 1.4, 1.1, 1, 0.95, 0.9];
      rm.ramadan.forEach(function (m) { s[m - 1] = 0.78; });
      if (rm.eid) s[rm.eid - 1] = Math.min(s[rm.eid - 1], 0.8);
    } else if (kind === 'retail') { // shops: Ramadan and Eid peak, back to school, White Friday, slow summer
      s = [1, 1, 1, 0.95, 0.95, 0.85, 0.8, 1.1, 1.05, 0.95, 1.15, 1];
      rm.ramadan.forEach(function (m) { s[m - 1] = 1.3; });
      if (rm.eid) s[rm.eid - 1] = 1.45;
    }
    return s.map(function (v) { return Math.round(v * 100) / 100; });
  }

  /* ---------- the sample: a fictional technical-services company ---------- */
  function sample() {
    return {
      company: { ar: 'شركة نسق للخدمات الفنية (مثال)', en: 'Nasaq Technical Services (sample)' },
      start: { y: 2027, m: 1 }, horizon: 12, existing: true, vat: true,
      openingCash: 140000, minBalance: 60000,
      baseSales: 240000, season: seasonPreset('services', 2027),
      collect: [25, 35, 30, 10],            // % paid on invoice, after 30, 60, 90 days
      cogs: 55, supplierDays: 0,            // cost of sales % of sales; days you take to pay suppliers
      rent: 9000, rentFreq: 6, salaries: 68000, marketing: 4000, other: 9000,
      loans: [{ label: { ar: 'تمويل معدات', en: 'Equipment finance' }, monthly: 7500, from: 0, count: 18 }],
      oneoffs: [
        { label: { ar: 'تجديد رخص وإقامات', en: 'Licence and residency renewals' }, month: 2, amount: 24000, vatable: false },
        { label: { ar: 'سيارة خدمة جديدة (دفعة أولى)', en: 'New service van (down payment)' }, month: 5, amount: 85000, vatable: true }
      ],
      priceFactor: 1, collectShift: 0
    };
  }
  var PRESETS = {
    base: { sales: 0, delay: 0, costs: 0 },
    cautious: { sales: -10, delay: 15, costs: 5 },
    bad: { sales: -25, delay: 30, costs: 10 }
  };

  /* ---------- clean any input ---------- */
  function lbl(l) { return typeof l === 'string' ? { ar: l, en: l } : (l && (l.ar || l.en) ? { ar: l.ar || l.en, en: l.en || l.ar } : { ar: '', en: '' }); }
  function normalize(model) {
    var m = clone(model || {}), d = sample();
    var y = Math.round(num(m.start && m.start.y, d.start.y)), mo = Math.round(num(m.start && m.start.m, 1));
    m.start = { y: clamp(y, 2020, 2040), m: clamp(mo, 1, 12) };
    m.horizon = [12, 24, 36].indexOf(+m.horizon) >= 0 ? +m.horizon : 12;
    m.existing = m.existing !== false; m.vat = m.vat !== false;
    ['openingCash', 'minBalance', 'baseSales', 'rent', 'salaries', 'marketing', 'other'].forEach(function (k) { m[k] = num(m[k]); });
    m.baseSales = Math.max(0, m.baseSales); m.minBalance = Math.max(0, m.minBalance);
    ['rent', 'salaries', 'marketing', 'other'].forEach(function (k) { m[k] = Math.max(0, m[k]); });
    m.season = (Array.isArray(m.season) && m.season.length === 12 ? m.season : d.season).map(function (v) { return clamp(num(v, 1), 0, 5); });
    var c = (Array.isArray(m.collect) && m.collect.length === 4 ? m.collect : d.collect).map(function (v) { return Math.max(0, num(v)); });
    m.collect = c;
    m.cogs = clamp(num(m.cogs), 0, 300); m.supplierDays = clamp(num(m.supplierDays), 0, 180);
    m.rentFreq = [1, 3, 6, 12].indexOf(+m.rentFreq) >= 0 ? +m.rentFreq : 1;
    m.loans = (m.loans || []).map(function (l) { return { label: lbl(l.label), monthly: Math.max(0, num(l.monthly)), from: Math.max(0, Math.round(num(l.from))), count: Math.max(0, Math.round(num(l.count))) }; });
    m.oneoffs = (m.oneoffs || []).map(function (o) { return { label: lbl(o.label), month: Math.max(0, Math.round(num(o.month))), amount: Math.max(0, num(o.amount)), vatable: !!o.vatable }; });
    m.priceFactor = num(m.priceFactor, 1) > 0 ? num(m.priceFactor, 1) : 1;
    m.collectShift = num(m.collectShift);
    m.company = lbl(m.company || d.company);
    return m;
  }
  function normScen(s) { s = s || {}; return { sales: clamp(num(s.sales), -90, 200), delay: clamp(num(s.delay), 0, 180), costs: clamp(num(s.costs), -90, 200) }; }
  /** Collection shares (0..1). A total above 100% is scaled down; below 100% the rest is never collected (bad debt). */
  function shares(collect) {
    var tot = collect.reduce(function (a, b) { return a + b; }, 0);
    var k = tot > 100 ? 100 / tot : 1;
    return { p: collect.map(function (v) { return v * k / 100; }), total: tot, bad: Math.max(0, 1 - Math.min(tot, 100) / 100) };
  }
  /** Spreads an amount due `days` after month i across the months it lands in (30-day months). */
  function spread(i, days, amt, fn) {
    var mo = Math.max(0, days) / 30, lo = Math.floor(mo + 1e-9), fr = mo - lo;
    if (fr < 1e-9) fn(i + lo, amt); else { fn(i + lo, amt * (1 - fr)); fn(i + lo + 1, amt * fr); }
  }

  /* ---------- the model ---------- */
  function run(model, scenario) {
    var m = normalize(model), s = normScen(scenario), N = m.horizon, pre = m.existing ? PRE : 0;
    var g = m.vat ? 1 + VAT : 1, sh = shares(m.collect), costK = 1 + s.costs / 100, salesK = 1 + s.sales / 100;
    var rows = [], i, k;
    for (i = 0; i < N; i++) {
      var c = cal(m.start, i);
      rows.push({ i: i, y: c.y, m: c.m, label: null, sales: 0, cogs: 0, cashIn: 0, cogsPaid: 0, rent: 0, salaries: 0, marketing: 0, other: 0, loans: 0, oneoffs: 0, vat: 0, cashOut: 0, net: 0, open: 0, close: 0, ar: 0, vatMonth: false });
    }
    var arDiff = new Array(N + 1).fill(0), openAR = 0, uncollectedEnd = 0, lateCollect = s.delay + m.collectShift;
    var vatQ = {}; // quarter key → {out, inp, pay}
    function qOf(idx) { var c = cal(m.start, idx); return { key: c.y * 4 + Math.floor((c.m - 1) / 3), payIdx: idx + (3 - ((c.m - 1) % 3)) }; }
    function addVat(idx, out, inp) { if (!m.vat) return; var q = qOf(idx); if (!vatQ[q.key]) vatQ[q.key] = { out: 0, inp: 0, pay: q.payIdx }; vatQ[q.key].out += out; vatQ[q.key].inp += inp; }
    for (i = -pre; i < N; i++) {
      var cm = cal(m.start, i).m, vol = m.baseSales * m.season[cm - 1] * (i >= 0 ? salesK : 1);
      var sales = vol * (i >= 0 ? m.priceFactor : 1), cogs = vol * m.cogs / 100 * (i >= 0 ? costK : 1);
      if (i >= 0) { rows[i].sales = sales; rows[i].cogs = cogs; }
      // customers: each share lands `bucket + late` days after the invoice
      sh.p.forEach(function (p, b) {
        if (!p) return;
        spread(i, BUCKETS[b] + lateCollect, sales * g * p, function (t, amt) {
          if (t >= 0 && t < N) rows[t].cashIn += amt; else if (t >= N) uncollectedEnd += amt;
          // receivable outstanding from max(i,0) up to t-1 (in model months)
          var from = Math.max(i, 0), to = Math.min(t, N); // still owed at the end of months from..to-1
          if (i < 0 && t >= 0) openAR += amt;
          if (to > from) { arDiff[from] += amt; arDiff[to] -= amt; }
        });
      });
      // suppliers
      spread(i, m.supplierDays, cogs * g, function (t, amt) { if (t >= 0 && t < N) rows[t].cogsPaid += amt; });
      var mk = i >= 0 ? m.marketing * costK : m.marketing, rentAcc = i >= 0 ? m.rent * costK : m.rent;
      addVat(i, sales * VAT, (cogs + mk + rentAcc) * VAT);
    }
    for (k = 0; k < N; k++) { if (k) arDiff[k] += arDiff[k - 1]; rows[k].ar = arDiff[k]; }
    for (i = 0; i < N; i++) {
      var r = rows[i];
      if (i % m.rentFreq === 0) r.rent = m.rent * costK * Math.min(m.rentFreq, N - i) * g; // rent paid in advance for the period
      r.salaries = m.salaries * costK; r.marketing = m.marketing * costK * g; r.other = m.other * costK;
    }
    m.loans.forEach(function (l) { for (var j = l.from; j < l.from + l.count && j < N; j++) rows[j].loans += l.monthly; });
    m.oneoffs.forEach(function (o) {
      if (o.month >= N) return;
      rows[o.month].oneoffs += o.amount * (o.vatable ? g : 1);
      if (o.vatable) addVat(o.month, 0, o.amount * VAT);
    });
    // VAT: quarterly, paid the month after the quarter ends; a refund position is carried forward (approximate)
    var vatDueEnd = 0, carry = 0;
    Object.keys(vatQ).map(Number).sort(function (a, b) { return a - b; }).forEach(function (key) {
      var q = vatQ[key], net = q.out - q.inp + carry;
      if (q.pay < 0) { carry = 0; return; } // settled before the model starts
      if (net <= 0) { carry = net; return; }
      carry = 0;
      if (q.pay < N) { rows[q.pay].vat += net; rows[q.pay].vatMonth = true; } else vatDueEnd += net;
    });
    var cash = m.openingCash;
    rows.forEach(function (r) {
      r.cashOut = r.cogsPaid + r.rent + r.salaries + r.marketing + r.other + r.loans + r.oneoffs + r.vat;
      r.open = cash; r.net = r.cashIn - r.cashOut; cash += r.net; r.close = cash;
    });
    // summary figures
    var low = { value: Infinity, i: 0 }, high = { value: -Infinity, i: 0 }, neg = [], belowMin = [], fin = 0;
    rows.forEach(function (r) {
      if (r.close < low.value) low = { value: r.close, i: r.i };
      if (r.close > high.value) high = { value: r.close, i: r.i };
      if (r.close < 0) neg.push(r.i);
      if (r.close < m.minBalance) belowMin.push(r.i);
      fin = Math.max(fin, m.minBalance - r.close);
    });
    var sum = function (key) { return rows.reduce(function (a, r) { return a + r[key]; }, 0); };
    var fixedMonthly = (m.rent + m.salaries + m.marketing + m.other) * costK;
    var cogsRate = m.cogs / 100 * costK / m.priceFactor;
    var loanMonthly = N ? sum('loans') / N : 0;
    var totSales = sum('sales'), totCogs = sum('cogs');
    var peak = rows.reduce(function (a, r) { return r.sales > a.sales ? r : a; }, rows[0]);
    return {
      model: m, scenario: s, rows: rows, horizon: N,
      lowest: low, highest: high, negMonths: neg, firstNeg: neg.length ? neg[0] : -1, belowMin: belowMin, firstBelowMin: belowMin.length ? belowMin[0] : -1,
      runway: neg.length ? neg[0] : N, financeNeeded: Math.max(0, fin), financeToZero: Math.max(0, -low.value),
      endCash: cash, openingCash: m.openingCash, openAR: openAR, uncollectedEnd: uncollectedEnd, vatDueEnd: vatDueEnd,
      totals: { sales: totSales, cogs: totCogs, fixed: fixedMonthly * N, cashIn: sum('cashIn'), cashOut: sum('cashOut'), vat: sum('vat'), loans: sum('loans'), oneoffs: sum('oneoffs'),
        rent: sum('rent'), salaries: sum('salaries'), marketing: sum('marketing'), other: sum('other'), cogsPaid: sum('cogsPaid') },
      profit: totSales - totCogs - fixedMonthly * N,
      avgSales: N ? totSales / N : 0, peakSalesMonth: peak ? peak.i : 0,
      breakEven: cogsRate >= 1 ? { op: Infinity, cash: Infinity } : { op: fixedMonthly / (1 - cogsRate), cash: (fixedMonthly + loanMonthly) / (1 - cogsRate) },
      badDebtShare: shares(m.collect).bad, collectTotal: shares(m.collect).total,
      avgCollectDays: shares(m.collect).p.reduce(function (a, p, b) { return a + p * Math.max(0, BUCKETS[b] + lateCollect); }, 0) / Math.max(1e-9, shares(m.collect).p.reduce(function (a, p) { return a + p; }, 0))
    };
  }

  /* ---------- why cash runs short: the flows from the start to the low point ---------- */
  function reasons(res) {
    var k = res.lowest.i, rs = res.rows.slice(0, k + 1), m = res.model;
    var s = function (key) { return rs.reduce(function (a, r) { return a + r[key]; }, 0); };
    var costK = 1 + res.scenario.costs / 100, g = m.vat ? 1 + VAT : 1;
    var opProfit = s('sales') - s('cogs') - (m.rent + m.salaries + m.marketing + m.other) * costK * (k + 1);
    var rentAhead = s('rent') - m.rent * costK * g * (k + 1);
    var arUp = res.rows[k].ar - res.openAR;
    var list = [
      { key: 'ar', amount: arUp },
      { key: 'oneoffs', amount: s('oneoffs') },
      { key: 'loans', amount: s('loans') },
      { key: 'vat', amount: s('vat') },
      { key: 'rent', amount: rentAhead },
      { key: 'loss', amount: -opProfit }
    ].filter(function (x) { return x.amount > 500; }).sort(function (a, b) { return b.amount - a.amount; });
    return { month: k, items: list, arAtLow: res.rows[k].ar, opProfit: opProfit };
  }

  /* ---------- levers: each one is a real re-run of the model ---------- */
  function largestOneoff(m, before) {
    var best = -1; m.oneoffs.forEach(function (o, j) { if (o.month < m.horizon && (before === undefined || o.month <= before) && (best < 0 || o.amount * (o.vatable ? 1.15 : 1) > m.oneoffs[best].amount * (m.oneoffs[best].vatable ? 1.15 : 1))) best = j; });
    return best;
  }
  function leverList(model, scenario) {
    var m = normalize(model), base = run(m, scenario), out = [];
    function test(key, mod, extra) {
      var m2 = clone(m); mod(m2); var r = run(m2, scenario);
      out.push(Object.assign({ key: key, gain: r.lowest.value - base.lowest.value, finCut: base.financeNeeded - r.financeNeeded, endGain: r.endCash - base.endCash, newLowest: r.lowest.value, model: m2 }, extra || {}));
    }
    var sh = shares(m.collect);
    // credit customers pay 15 days sooner: half of each credit bucket moves one 30-day bucket earlier
    if (sh.p[1] + sh.p[2] + sh.p[3] > 0.001) test('collect15', function (x) { var c = x.collect; x.collect = [c[0] + c[1] / 2, c[1] / 2 + c[2] / 2, c[2] / 2 + c[3] / 2, c[3] / 2]; });
    if (sh.p[0] < 0.8) test('deposit', function (x) { // ask 20 points more up front, taken from the latest buckets first
      var c = x.collect.slice(), need = 20; for (var b = 3; b >= 1 && need > 0; b--) { var t = Math.min(c[b], need); c[b] -= t; need -= t; } c[0] += 20 - need; x.collect = c; });
    test('price5', function (x) { x.priceFactor = (x.priceFactor || 1) * 1.05; });
    if (m.cogs > 0 && m.supplierDays < 60) test('supplier30', function (x) { x.supplierDays = Math.min(180, x.supplierDays + 30); }, { to: m.supplierDays + 30 });
    if (m.rentFreq > 1 && m.rent > 0) test('rentMonthly', function (x) { x.rentFreq = 1; }, { from: m.rentFreq });
    if (m.marketing + m.other > 0) test('overheads15', function (x) { x.marketing *= 0.85; x.other *= 0.85; });
    var j = largestOneoff(m, base.lowest.i);
    if (j < 0) j = largestOneoff(m);
    if (j >= 0) { // the best later month for the biggest one-off purchase
      var o = m.oneoffs[j], best = null;
      for (var t = o.month + 1; t < m.horizon; t++) {
        var m2 = clone(m); m2.oneoffs[j].month = t; var r = run(m2, scenario), gain = r.lowest.value - base.lowest.value;
        if (!best || gain > best.gain + 1) best = { t: t, gain: gain };
      }
      if (best) test('delay', function (x) { x.oneoffs[j].month = best.t; }, { idx: j, from: o.month, to: best.t, label: o.label });
    }
    return out.filter(function (l) { return l.gain > 1 || l.finCut > 1; }).sort(function (a, b) { return (b.gain - a.gain) || (b.finCut - a.finCut); });
  }
  /** Applies several levers together (on top of each other) and returns the new lowest balance. */
  function combined(model, scenario, levers) {
    var m = normalize(model);
    levers.forEach(function (l) { var d = diff(normalize(model), l.model); Object.keys(d).forEach(function (k) { m[k] = d[k]; }); });
    return { model: m, result: run(m, scenario) };
  }
  function diff(a, b) { var d = {}; Object.keys(b).forEach(function (k) { if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) d[k] = b[k]; }); return d; }

  /* ---------- the DASHIO reading ---------- */
  var REASON = {
    ar: { ar: 'إضافية عالقة عند العملاء', oneoffs: 'مشتريات لمرة واحدة', loans: 'أقساط تمويل', vat: 'ضريبة قيمة مضافة مسددة', rent: 'إيجار مدفوع مقدماً', loss: 'خسارة تشغيلية في الأشهر الهادئة' },
    en: { ar: 'more tied up with customers', oneoffs: 'of one-off purchases', loans: 'of loan repayments', vat: 'of VAT paid', rent: 'of rent paid in advance', loss: 'of operating loss in quiet months' }
  };
  function leverText(l, res, lang) {
    var A = lang !== 'en', ml = function (i) { return monthLabel(res.model.start, i, lang, res.horizon <= 12); };
    switch (l.key) {
      case 'collect15': return A ? 'حصّل من عملاء الآجل أسرع بـ15 يوماً' : 'Get credit customers to pay 15 days sooner';
      case 'deposit': return A ? 'اطلب دفعة مقدمة 20% عند التعاقد' : 'Ask for a 20% advance on signing';
      case 'price5': return A ? 'ارفع السعر 5%' : 'Raise prices 5%';
      case 'supplier30': return A ? 'تفاوض على سداد الموردين بعد ' + l.to + ' يوماً' : 'Negotiate ' + l.to + '-day supplier terms';
      case 'rentMonthly': return A ? 'ادفع الإيجار شهرياً بدلاً من كل ' + l.from + ' أشهر' : 'Pay rent monthly instead of every ' + l.from + ' months';
      case 'overheads15': return A ? 'خفّض التسويق والمصاريف الأخرى 15%' : 'Cut marketing and other costs 15%';
      case 'delay': return A ? 'أجّل «' + l.label.ar + '» من ' + ml(l.from) + ' إلى ' + ml(l.to) : 'Move "' + l.label.en + '" from ' + ml(l.from) + ' to ' + ml(l.to);
    }
    return l.key;
  }
  function leverWhy(l, lang) {
    var A = lang !== 'en';
    switch (l.key) {
      case 'collect15': return A ? 'تذكير قبل الاستحقاق، فاتورة فور إنجاز العمل، ورابط دفع أو IBAN واضح.' : 'Reminders before the due date, invoice on completion, a clear IBAN or pay link.';
      case 'deposit': return A ? 'شائعة في عقود الصيانة والمقاولات، وتغطي تكلفة المواد قبل بدء العمل.' : 'Common in maintenance and contracting, and it covers materials before work starts.';
      case 'price5': return A ? 'بنفس الكمية والتكلفة، كل ريال إضافي يذهب للنقد مباشرة.' : 'Same volume and cost, so every extra riyal goes straight to cash.';
      case 'supplier30': return A ? 'اطلب حساباً آجلاً من المورد الرئيسي مقابل التزام بحجم شراء.' : 'Ask your main supplier for an account in return for a volume commitment.';
      case 'rentMonthly': return A ? 'المبلغ نفسه، لكنه لا يخرج دفعة واحدة. اسأل المؤجر عن السداد الشهري.' : 'Same rent, but not in one lump. Ask the landlord about monthly payments.';
      case 'overheads15': return A ? 'راجع الاشتراكات والإعلانات غير المجدية والمصاريف المتكررة.' : 'Review subscriptions, ads that do not pay back and recurring spend.';
      case 'delay': return A ? 'جرّبتُ كل الأشهر اللاحقة واخترتُ الشهر الذي يرفع أدنى رصيد أكثر.' : 'I tried every later month and picked the one that lifts the lowest balance most.';
    }
    return '';
  }
  function read(model, scenario, lang) {
    lang = lang === 'en' ? 'en' : 'ar';
    var A = lang === 'ar', res = run(model, scenario), m = res.model, N = res.horizon;
    var M = function (n) { return money(n, lang); }, K = function (n) { return moneyK(n, lang); }, ml = function (i) { return monthLabel(m.start, i, lang); };
    var why = reasons(res), levers = leverList(model, scenario), top = levers.slice(0, 3), ins = [];
    var low = res.lowest, short = low.value < 0, thin = !short && low.value < m.minBalance;
    var rtxt = why.items.slice(0, 3).map(function (x) { return K(x.amount) + ' ' + REASON[lang][x.key]; });
    var joinA = function (arr) { return A ? arr.join('، و') : (arr.length > 1 ? arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1] : arr.join('')); };
    var both = top.length ? combined(model, scenario, top) : null;
    var summary;
    if (N === 0) return { summary: '', insights: [], levers: [], result: res, reasons: why };
    if (short) {
      summary = A ? 'نقدك يكفي حتى ' + ml(Math.max(0, res.firstNeg - 1)) + ' ثم ينزل تحت الصفر، وأدنى نقطة ' + M(low.value) + ' في ' + ml(low.i) + '.' + (rtxt.length ? ' السبب الأكبر: ' + rtxt[0] + '.' : '') + (top[0] ? ' أقوى حل: ' + leverText(top[0], res, lang) + ' يرفع أدنى رصيد ' + K(top[0].gain) + '.' : '')
        : 'Your cash lasts until ' + ml(Math.max(0, res.firstNeg - 1)) + ', then goes below zero; the low point is ' + M(low.value) + ' in ' + ml(low.i) + '.' + (rtxt.length ? ' Biggest cause: ' + rtxt[0] + '.' : '') + (top[0] ? ' Strongest fix: ' + leverText(top[0], res, lang) + ', which lifts the low point by ' + K(top[0].gain) + '.' : '');
      if (res.firstNeg === 0) summary = A ? 'الرصيد ينزل تحت الصفر من الشهر الأول (' + ml(0) + ')، وأدنى نقطة ' + M(low.value) + ' في ' + ml(low.i) + '.' + (top[0] ? ' أقوى حل: ' + leverText(top[0], res, lang) + '.' : '')
        : 'Cash is below zero from the first month (' + ml(0) + '); the low point is ' + M(low.value) + ' in ' + ml(low.i) + '.' + (top[0] ? ' Strongest fix: ' + leverText(top[0], res, lang) + '.' : '');
    } else if (thin) {
      summary = A ? 'لن ينفد النقد، لكنه ينزل إلى ' + M(low.value) + ' في ' + ml(low.i) + '، أي تحت حد الأمان الذي حددته (' + M(m.minBalance) + ') بـ' + K(m.minBalance - low.value) + '.'
        : 'Cash never runs out, but it falls to ' + M(low.value) + ' in ' + ml(low.i) + ', ' + K(m.minBalance - low.value) + ' under your safety minimum of ' + M(m.minBalance) + '.';
    } else {
      summary = A ? 'نقدك يغطي ' + N + ' شهراً بأمان: أدنى رصيد ' + M(low.value) + ' في ' + ml(low.i) + '، ويصل في ' + ml(N - 1) + ' إلى ' + M(res.endCash) + '.'
        : 'Your cash covers all ' + N + ' months safely: the lowest balance is ' + M(low.value) + ' in ' + ml(low.i) + ', ending ' + ml(N - 1) + ' at ' + M(res.endCash) + '.';
    }

    // 1. the shortage (or the all-clear)
    if (short) ins.push({ tone: 'bad', key: 'short',
      title: A ? 'النقد ينفد في ' + ml(res.firstNeg) : 'Cash runs out in ' + ml(res.firstNeg),
      body: A ? res.negMonths.length + (res.negMonths.length > 2 && res.negMonths.length < 11 ? ' أشهر' : ' شهر') + ' بالسالب، وأدنى رصيد ' + M(low.value) + ' في ' + ml(low.i) + '. لتبقى فوق حد الأمان (' + M(m.minBalance) + ') تحتاج ' + M(res.financeNeeded) + '.'
        : res.negMonths.length + ' month' + (res.negMonths.length > 1 ? 's' : '') + ' below zero; the lowest balance is ' + M(low.value) + ' in ' + ml(low.i) + '. To stay above your minimum (' + M(m.minBalance) + ') you need ' + M(res.financeNeeded) + '.',
      action: A ? 'رتّب تسهيلاً أو تمويلاً قصير الأجل بقيمة ' + K(res.financeNeeded) + ' قبل ' + ml(Math.max(0, res.firstNeg - 1)) + '، أو طبّق الإجراءات أدناه.' : 'Arrange a short-term facility of ' + K(res.financeNeeded) + ' before ' + ml(Math.max(0, res.firstNeg - 1)) + ', or apply the actions below.' });
    else if (thin) ins.push({ tone: 'warn', key: 'thin',
      title: A ? 'الرصيد ينزل تحت حد الأمان في ' + ml(res.firstBelowMin) : 'Cash dips under your minimum in ' + ml(res.firstBelowMin),
      body: A ? res.belowMin.length + ' ' + (res.belowMin.length > 2 && res.belowMin.length < 11 ? 'أشهر' : 'شهر') + ' تحت ' + M(m.minBalance) + '، وأدنى رصيد ' + M(low.value) + ' في ' + ml(low.i) + '.' : res.belowMin.length + ' month' + (res.belowMin.length > 1 ? 's' : '') + ' under ' + M(m.minBalance) + '; the lowest is ' + M(low.value) + ' in ' + ml(low.i) + '.',
      action: A ? 'جهّز ' + K(res.financeNeeded) + ' احتياطياً أو طبّق أحد الإجراءات أدناه.' : 'Keep ' + K(res.financeNeeded) + ' in reserve or apply one of the actions below.' });
    else ins.push({ tone: 'good', key: 'safe',
      title: A ? 'النقد يكفي طوال ' + N + ' شهراً' : 'Cash lasts all ' + N + ' months',
      body: A ? 'أدنى رصيد ' + M(low.value) + ' في ' + ml(low.i) + '، أي أعلى من حد الأمان بـ' + K(low.value - m.minBalance) + '. أعلى رصيد ' + M(res.highest.value) + ' في ' + ml(res.highest.i) + '.'
        : 'The lowest balance is ' + M(low.value) + ' in ' + ml(low.i) + ', ' + K(low.value - m.minBalance) + ' above your minimum. The peak is ' + M(res.highest.value) + ' in ' + ml(res.highest.i) + '.',
      action: A ? 'جرّب السيناريو «سيئ» لترى هل يصمد هذا الهامش.' : 'Try the "bad" scenario to see whether this margin holds.' });

    // 2. why
    if ((short || thin) && why.items.length) {
      var peakNote = res.peakSalesMonth <= low.i && low.i - res.peakSalesMonth <= 3 && why.items[0].key === 'ar';
      ins.push({ tone: 'warn', key: 'why',
        title: A ? 'لماذا ينخفض الرصيد حتى ' + ml(low.i) + '؟' : 'Why cash falls until ' + ml(low.i),
        body: (A ? 'من بداية المدة حتى أدنى نقطة: ' : 'From the start to the low point: ') + joinA(rtxt) + '.' +
          (peakNote ? (A ? ' شهر الذروة (' + ml(res.peakSalesMonth) + ') يسبق أدنى رصيد: تدفع تكاليف الذروة الآن وتحصّل ثمنها بعد ' + Math.round(res.avgCollectDays) + ' يوماً في المتوسط.' : ' Your peak sales month (' + ml(res.peakSalesMonth) + ') comes right before the low point: you pay for the peak now and collect about ' + Math.round(res.avgCollectDays) + ' days later.') : ''),
        action: (function () {
          var c15 = levers.filter(function (l) { return l.key === 'collect15'; })[0];
          var a = A ? 'في ' + ml(low.i) + ' يكون عند عملائك ' + K(why.arAtLow) : 'In ' + ml(low.i) + ' your customers hold ' + K(why.arAtLow);
          return a + (c15 ? (A ? '؛ تحصيلها أسرع بـ15 يوماً فقط يحرر ' + K(c15.gain) + '.' : '; collecting just 15 days faster frees ' + K(c15.gain) + '.') : '.');
        })() });
      if (res.profit > 0) ins[ins.length - 1].body += A ? ' والمدة مربحة تشغيلياً بنحو ' + K(res.profit) + '، فالمشكلة في توقيت النقد لا في الربح.' : ' The period still makes about ' + K(res.profit) + ' operating profit, so the problem is cash timing, not profit.';
    }

    // 3. the three strongest levers, each a real re-run
    top.forEach(function (l, n) {
      ins.push({ tone: 'good', key: 'lever-' + l.key,
        title: (A ? (n + 1) + '. ' : (n + 1) + '. ') + leverText(l, res, lang) + (A ? ' ← +' : ' → +') + K(l.gain),
        body: (A ? 'أعدتُ تشغيل النموذج: أدنى رصيد يتحرك من ' + M(low.value) + ' إلى ' + M(l.newLowest) + (l.finCut > 1 ? '، والتمويل المطلوب يقل ' + K(l.finCut) : '') + '. '
          : 'Re-ran the model: the lowest balance moves from ' + M(low.value) + ' to ' + M(l.newLowest) + (l.finCut > 1 ? ', and the financing you need drops by ' + K(l.finCut) : '') + '. ') + leverWhy(l, lang) });
    });
    if (both && top.length > 1) {
      var bl = both.result.lowest.value;
      ins.push({ tone: bl < 0 ? 'warn' : 'info', key: 'combo',
        title: A ? 'الإجراءات الثلاثة معاً' : 'All three together',
        body: A ? 'أدنى رصيد يصبح ' + M(bl) + ' في ' + ml(both.result.lowest.i) + (bl < 0 ? '، ما زال بالسالب: ستحتاج تمويلاً بقيمة ' + K(both.result.financeToZero) + ' على الأقل.' : (bl < m.minBalance ? '، فوق الصفر لكن تحت حد الأمان.' : '، فوق حد الأمان طوال المدة.'))
          : 'The lowest balance becomes ' + M(bl) + ' in ' + ml(both.result.lowest.i) + (bl < 0 ? ', still below zero: you would still need at least ' + K(both.result.financeToZero) + '.' : (bl < m.minBalance ? ', above zero but under your minimum.' : ', above your minimum all the way.')),
        action: A ? 'اضغط «طبّق» بجانب كل إجراء في القائمة لترى أثره على الرسم.' : 'Press "Apply" next to each action to see it on the chart.' });
    }

    // 4. one more: bad debt, profit vs cash, or break-even
    var extra = [];
    if (res.collectTotal < 99.5) extra.push({ tone: 'bad', key: 'baddebt',
      title: A ? 'نمط التحصيل مجموعه ' + fmt(res.collectTotal) + '% فقط' : 'Your collection pattern adds up to ' + fmt(res.collectTotal) + '%',
      body: A ? 'اعتبرتُ ' + fmt(res.badDebtShare * 100) + '% من المبيعات لن تُحصَّل أبداً (ديون معدومة). إن لم يكن هذا قصدك فاجعل المجموع 100%.' : 'I treated ' + fmt(res.badDebtShare * 100) + '% of sales as never collected (bad debt). If that is not what you mean, make the total 100%.' });
    if (res.collectTotal > 100.5) extra.push({ tone: 'warn', key: 'over100',
      title: A ? 'نمط التحصيل مجموعه ' + fmt(res.collectTotal) + '%' : 'Your collection pattern adds up to ' + fmt(res.collectTotal) + '%',
      body: A ? 'وزّعتُ النسب بنفس تناسبها لتصبح 100%.' : 'I scaled the shares so they add up to 100%.' });
    if (!isFinite(res.breakEven.op)) extra.push({ tone: 'bad', key: 'nobe',
      title: A ? 'تكلفة المبيعات تساوي السعر أو أكثر' : 'Cost of sales is at or above price',
      body: A ? 'كل بيع يخسر قبل حتى الإيجار والرواتب، فلا يوجد مستوى مبيعات يغطي التكاليف.' : 'Every sale loses money before rent and salaries, so no sales level covers your costs.', action: A ? 'راجع التسعير أو تكلفة المواد أولاً.' : 'Fix pricing or material cost first.' });
    else if (res.profit > 0 && (short || thin)) extra.push({ tone: 'info', key: 'profitcash',
      title: A ? 'الربح ليس نقداً' : 'Profit is not cash',
      body: A ? 'المدة مربحة تشغيلياً بنحو ' + K(res.profit) + ' (قبل الأقساط والمشتريات)، لكن ' + (res.uncollectedEnd > 1000 ? K(res.uncollectedEnd) + ' تبقى عند العملاء في نهايتها، و' : '') + 'التوقيت هو ما يصنع العجز.'
        : 'The period makes about ' + K(res.profit) + ' operating profit (before loans and purchases), but ' + (res.uncollectedEnd > 1000 ? K(res.uncollectedEnd) + ' is still with customers at the end, and ' : '') + 'timing is what creates the gap.' });
    else if (res.profit <= 0) extra.push({ tone: 'bad', key: 'loss',
      title: A ? 'المشروع يخسر تشغيلياً ' + K(-res.profit) : 'The business loses ' + K(-res.profit) + ' on operations',
      body: A ? 'تحتاج مبيعات شهرية ' + M(res.breakEven.op) + ' لتغطية التكاليف، ومتوسطك ' + M(res.avgSales) + '.' : 'You need ' + M(res.breakEven.op) + ' a month in sales to cover costs; your average is ' + M(res.avgSales) + '.',
      action: A ? 'التحصيل وحده لن يكفي: السعر أو التكلفة يجب أن يتغيرا.' : 'Collection alone will not fix this: price or cost has to change.' });
    else extra.push({ tone: 'info', key: 'be',
      title: A ? 'نقطة التعادل ' + M(res.breakEven.cash) + ' شهرياً' : 'Break-even is ' + M(res.breakEven.cash) + ' a month',
      body: A ? 'مبيعات تغطي التكاليف الثابتة وأقساط التمويل. متوسطك ' + M(res.avgSales) + '، أي ' + (res.avgSales >= res.breakEven.cash ? 'أعلى بـ' : 'أقل بـ') + fmt(Math.abs(res.avgSales / res.breakEven.cash - 1) * 100) + '%.'
        : 'Sales that cover fixed costs and loan repayments. Your average is ' + M(res.avgSales) + ', ' + fmt(Math.abs(res.avgSales / res.breakEven.cash - 1) * 100) + '% ' + (res.avgSales >= res.breakEven.cash ? 'above' : 'below') + '.' });
    var head = ins.filter(function (x) { return x.key === 'short' || x.key === 'thin' || x.key === 'safe' || x.key === 'why'; });
    var crit = extra.filter(function (x) { return x.tone === 'bad' || x.tone === 'warn'; });
    var rest = ins.filter(function (x) { return head.indexOf(x) < 0; });
    var soft = extra.filter(function (x) { return crit.indexOf(x) < 0 && !(x.key === 'profitcash' && (short || thin) && res.profit > 0); });
    ins = head.concat(crit, rest, soft).slice(0, 6);
    return { summary: summary, insights: ins, levers: levers, result: res, reasons: why };
  }

  /** Rows for an Excel sheet (array of arrays). */
  function table(res, lang) {
    var A = lang !== 'en', h = A ? ['الشهر', 'المبيعات (قبل الضريبة)', 'المحصّل من العملاء', 'الموردون', 'الإيجار', 'الرواتب', 'التسويق', 'مصاريف أخرى', 'أقساط التمويل', 'مشتريات لمرة واحدة', 'ضريبة القيمة المضافة', 'إجمالي المدفوع', 'الصافي', 'الرصيد الختامي', 'عند العملاء']
      : ['Month', 'Sales (before VAT)', 'Collected', 'Suppliers', 'Rent', 'Salaries', 'Marketing', 'Other', 'Loan repayments', 'One-off purchases', 'VAT', 'Total paid out', 'Net', 'Closing cash', 'Owed by customers'];
    var out = [h];
    res.rows.forEach(function (r) { out.push([monthLabel(res.model.start, r.i, lang), r.sales, r.cashIn, r.cogsPaid, r.rent, r.salaries, r.marketing, r.other, r.loans, r.oneoffs, r.vat, r.cashOut, r.net, r.close, r.ar].map(function (v) { return typeof v === 'number' ? Math.round(v) : v; })); });
    return out;
  }

  return { VAT: VAT, PRESETS: PRESETS, sample: sample, normalize: normalize, run: run, reasons: reasons, levers: leverList, combined: combined, read: read, table: table,
    monthLabel: monthLabel, cal: cal, ramadanMonths: ramadanMonths, seasonPreset: seasonPreset, shares: shares, money: money, moneyK: moneyK, leverText: leverText };
});
