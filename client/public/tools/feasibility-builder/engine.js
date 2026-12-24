/* DASHIO Feasibility Study engine — startup budget, unit economics, 36-month cash flow, payback, sensitivity and the DASHIO reading.
   Pure: no DOM. Loads in Node (require) for tests and sets window.FeasEngine in the browser.
   Every number the user types is read with DK.num (Arabic-Indic digits, ٫, commas, "1,250 ر.س" are fine).

   State (S):
     name, city            text, or {ar,en} for the built-in samples
     activity              preset key ('carwash' | 'coffee' | 'abaya' | 'sweets' | 'office' | 'blank')
     unitName              {ar, arPl, en}  what one sale is called ("سيارة / سيارات / cars")
     items                 [{key?, label, amount, est}]  startup costs (equipment, fit-out, licences, deposit, initial stock, launch marketing, …)
     reserveMonths         working-capital reserve, in months of (monthly fixed costs + loan payment)
     fixed                 {rent, salaries, gosi (% employer share on salaries), utilities, subscriptions, maintenance, other}  SAR per month
     unit                  {ticket (average SAR per sale), varPct (% of the sale price spent per sale), perDay (sales per day at full volume), days (working days per month)}
     rampMonths            months to reach full volume: volume in month m = min(1, m / rampMonths) of full volume
     growth                annual volume growth %, applied from year 2: year y volume × (1 + growth)^(y−1)
     loan                  {amount, rate (annual %), years}  amortising loan, equal monthly payments from month 1
     est                   {path: true} numbers that are still DASHIO's estimate (cleared when the user types)

   Cash rules (all monthly, constant prices and costs; no inflation, no depreciation, no zakat or tax):
     revenue = sales × ticket; variable = revenue × varPct; gross = revenue − variable; operating = gross − fixed
     net cash flow = operating − loan payment (interest + principal)
     reserve = reserveMonths × (fixed + loan payment); startup total = Σ items + reserve
     owner's money = startup total − loan (0 if the loan covers everything); opening cash in the business = reserve (+ any loan above the total)
     owner position(m) = −owner's money + Σ net cash flow → payback = first month it reaches 0 (searched up to 120 months)
     cash balance(m) = opening cash + Σ net cash flow → the lowest point in 36 months shows whether the reserve is enough
   Verdict (see NOTES.md):
     not viable  if a sale does not cover its own variable cost, or at full volume the month does not cover fixed costs + loan payment, or payback is not reached within 36 months
     tight       otherwise, if payback is after month 24, or planned sales are less than 20% above the cash break-even, or the reserve runs out
     viable      otherwise */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('../_kit/kit.js'));
  else root.FeasEngine = factory(root.DK);
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var HORIZON = 36, LONG = 120;
  var FIXED_KEYS = ['rent', 'salaries', 'utilities', 'subscriptions', 'maintenance', 'other'];
  function N(v) { var x = DK.num(v, 0); return isFinite(x) ? x : 0; }
  function P(v) { return Math.max(0, N(v)); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function r2(x) { return Math.round((+x || 0) * 100) / 100; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nm(x, lang) { if (x === null || x === undefined) return ''; return typeof x === 'object' ? (x[lang] || x.ar || x.en || '') : String(x); }

  /** Equal monthly payment of an amortising loan. annualRate in %, months ≥ 1. */
  function pmt(amount, annualRate, months) {
    var L = P(amount), n = Math.max(1, Math.round(P(months))), r = clamp(P(annualRate), 0, 100) / 1200;
    if (!L) return 0;
    if (!r) return L / n;
    return L * r / (1 - Math.pow(1 + r, -n));
  }

  /* ---------- the model ---------- */
  function inputs(S) {
    var f = S.fixed || {}, u = S.unit || {}, l = S.loan || {};
    var sal = P(f.salaries), gosi = clamp(P(f.gosi), 0, 100) / 100;
    var lines = [
      { key: 'rent', value: P(f.rent) },
      { key: 'salaries', value: sal * (1 + gosi) },
      { key: 'utilities', value: P(f.utilities) },
      { key: 'subscriptions', value: P(f.subscriptions) },
      { key: 'maintenance', value: P(f.maintenance) },
      { key: 'other', value: P(f.other) }
    ];
    var fixed = lines.reduce(function (s, x) { return s + x.value; }, 0);
    var ticket = P(u.ticket), varPct = clamp(P(u.varPct), 0, 100) / 100, perDay = P(u.perDay), days = clamp(P(u.days), 0, 31);
    var loanAmt = P(l.amount), months = Math.max(1, Math.round(P(l.years) * 12)), rate = clamp(P(l.rate), 0, 100);
    return { lines: lines, fixed: fixed, salaries: sal, gosi: gosi, ticket: ticket, varPct: varPct, perDay: perDay, days: days, perMonth: perDay * days,
      contrib: ticket * (1 - varPct), ramp: clamp(Math.round(P(S.rampMonths)), 0, 60), growth: clamp(N(S.growth), -90, 500) / 100,
      loanAmt: loanAmt, loanMonths: months, rate: rate, payment: pmt(loanAmt, rate, months), reserveMonths: clamp(P(S.reserveMonths), 0, 36) };
  }
  function volumeFactor(m, ramp, growth) {
    var f = ramp > 0 ? Math.min(1, m / ramp) : 1;
    return f * Math.pow(1 + growth, Math.floor((m - 1) / 12));
  }

  /** Runs the whole study. Returns everything the screen, the reading, the Excel and the print need. */
  function compute(S) {
    var I = inputs(S);
    var items = (S.items || []).map(function (it, i) { return { i: i, key: it.key || null, label: it.label, amount: P(it.amount) }; });
    var itemsTotal = items.reduce(function (s, x) { return s + x.amount; }, 0);
    var reserve = I.reserveMonths * (I.fixed + I.payment);
    var total = itemsTotal + reserve;
    var owner = Math.max(0, total - I.loanAmt), loanOver = Math.max(0, I.loanAmt - total);
    var opening = reserve + loanOver;

    var full = { sales: I.perMonth, revenue: I.perMonth * I.ticket };
    full.variable = full.revenue * I.varPct; full.gross = full.revenue - full.variable; full.fixed = I.fixed;
    full.operating = full.gross - I.fixed; full.payment = I.payment; full.netCash = full.operating - I.payment;
    full.margin = full.revenue > 0 ? full.operating / full.revenue : null;

    var be = { perMonth: null, perDay: null, cashPerMonth: null, cashPerDay: null, safety: null };
    if (I.contrib > 0) {
      be.perMonth = I.fixed / I.contrib; be.cashPerMonth = (I.fixed + I.payment) / I.contrib;
      if (I.days > 0) { be.perDay = be.perMonth / I.days; be.cashPerDay = be.cashPerMonth / I.days; }
      be.safety = be.cashPerMonth > 0 ? I.perMonth / be.cashPerMonth - 1 : (I.perMonth > 0 ? Infinity : null);
    }

    var months = [], bal = I.loanAmt, cash = opening, pos = -owner, payback = owner > 0 ? null : 0;
    var opBE = null, cashPos = null, reserveOut = null, minCash = { value: opening, month: 0 };
    var r = I.rate / 1200;
    for (var m = 1; m <= LONG; m++) {
      var fct = volumeFactor(m, I.ramp, I.growth), sales = I.perMonth * fct, rev = sales * I.ticket, vc = rev * I.varPct, gross = rev - vc, op = gross - I.fixed;
      var interest = 0, principal = 0;
      if (bal > 1e-9 && m <= I.loanMonths) { interest = bal * r; principal = Math.min(bal, I.payment - interest); if (m === I.loanMonths) principal = bal; bal -= principal; }
      var net = op - interest, cf = op - interest - principal;
      cash += cf; pos += cf;
      if (opBE === null && op >= 0) opBE = m;
      if (cashPos === null && cf >= 0) cashPos = m;
      if (payback === null && pos >= -1e-6) payback = m;
      if (m <= HORIZON) {
        if (cash < minCash.value) minCash = { value: cash, month: m };
        if (reserveOut === null && cash < -1e-6) reserveOut = m;
        months.push({ m: m, factor: fct, sales: sales, revenue: rev, variable: vc, gross: gross, fixed: I.fixed, operating: op, interest: interest, principal: principal, net: net, cash: cf, balance: cash, position: pos, loanLeft: bal });
      }
    }
    function sum(list, k) { return list.reduce(function (s, x) { return s + x[k]; }, 0); }
    var KEYS = ['sales', 'revenue', 'variable', 'gross', 'fixed', 'operating', 'interest', 'principal', 'net', 'cash'];
    var years = [0, 1, 2].map(function (y) { var part = months.slice(y * 12, y * 12 + 12), o = { year: y + 1 }; KEYS.forEach(function (k) { o[k] = sum(part, k); }); o.endBalance = part[part.length - 1].balance; o.endPosition = part[part.length - 1].position; return o; });
    var totals = {}; KEYS.forEach(function (k) { totals[k] = sum(months, k); });
    totals.endBalance = months[HORIZON - 1].balance; totals.roi = owner > 0 ? totals.cash / owner : null;

    var R = { inputs: I, startup: { items: items, itemsTotal: itemsTotal, reserve: reserve, reserveMonths: I.reserveMonths, total: total, owner: owner, loan: I.loanAmt, loanOver: loanOver, opening: opening },
      fixed: { lines: I.lines, total: I.fixed }, full: full, be: be,
      loan: { amount: I.loanAmt, payment: I.payment, months: I.loanMonths, rate: I.rate, interest: I.loanAmt > 0 ? I.payment * I.loanMonths - I.loanAmt : 0 },
      months: months, years: years, totals: totals, payback: payback, opBreakEvenMonth: opBE, cashPositiveMonth: cashPos, reserveOutMonth: reserveOut,
      minCash: minCash, covered: minCash.value >= -1e-6, shortfall: Math.max(0, -minCash.value) };
    R.empty = itemsTotal <= 0 && I.fixed <= 0 && I.ticket <= 0 && I.perDay <= 0;
    var v = R.empty ? { verdict: 'empty', reasons: ['empty'] } : verdict(R); R.verdict = v.verdict; R.reasons = v.reasons;
    return R;
  }

  function verdict(R) {
    var reasons = [], I = R.inputs;
    if (I.contrib <= 0 || R.full.revenue <= 0) reasons.push('noMargin');
    if (R.full.netCash <= 0) reasons.push('noCover');
    if (R.payback === null || R.payback > 36) reasons.push('noPayback');
    if (reasons.length) return { verdict: 'no', reasons: reasons };
    if (R.payback > 24) reasons.push('slowPayback');
    if (R.be.safety !== null && R.be.safety < 0.2) reasons.push('thinSafety');
    if (!R.covered) reasons.push('reserve');
    return { verdict: reasons.length ? 'tight' : 'viable', reasons: reasons };
  }

  /* ---------- what-if ---------- */
  var SCEN = ['base', 'price', 'volume', 'fixed', 'worst'];
  function scenario(S, key) {
    var s = clone(S); s.unit = s.unit || {}; s.fixed = s.fixed || {};
    if (key === 'price' || key === 'worst') s.unit.ticket = P(s.unit.ticket) * 0.9;
    if (key === 'volume' || key === 'worst') s.unit.perDay = P(s.unit.perDay) * 0.8;
    if (key === 'fixed' || key === 'worst') FIXED_KEYS.forEach(function (k) { s.fixed[k] = P(s.fixed[k]) * 1.1; });
    return s;
  }
  /** Base, price −10%, volume −20%, fixed costs +10%, and all three together. */
  function sensitivity(S) {
    return SCEN.map(function (k) {
      var R = compute(scenario(S, k));
      return { key: k, operating: R.full.operating, netCash: R.full.netCash, beDay: R.be.cashPerDay, payback: R.payback, minCash: R.minCash.value, minMonth: R.minCash.month, cash3: R.totals.cash, verdict: R.verdict, total: R.startup.total };
    });
  }
  /** Same study with a change applied: {price: +0.1} raises the ticket 10%, {fixedCut: 1000} lowers rent by 1,000 a month… */
  function withChange(S, ch) {
    var s = clone(S); s.unit = s.unit || {}; s.fixed = s.fixed || {};
    if (ch.price) s.unit.ticket = P(s.unit.ticket) * (1 + ch.price);
    if (ch.reserveMonths !== undefined) s.reserveMonths = ch.reserveMonths;
    if (ch.years !== undefined) { s.loan = s.loan || {}; s.loan.years = ch.years; }
    return s;
  }

  /** How many of the numbers on screen are still DASHIO's estimates. */
  function estimates(S) {
    var paths = numericPaths(S), est = S.est || {}, n = 0;
    paths.forEach(function (p) { var m = /^items\.(\d+)\.amount$/.exec(p); if (m ? (S.items[+m[1]] && S.items[+m[1]].est) : est[p]) n++; });
    return { est: n, total: paths.length };
  }
  /** True when the number at this path is still DASHIO's estimate. */
  function isEst(S, path) { var m = /^items\.(\d+)\.amount$/.exec(path); return m ? !!(S.items && S.items[+m[1]] && S.items[+m[1]].est) : !!(S.est && S.est[path]); }
  function numericPaths(S) {
    var p = (S.items || []).map(function (_, i) { return 'items.' + i + '.amount'; });
    p.push('reserveMonths');
    ['rent', 'salaries', 'gosi', 'utilities', 'subscriptions', 'maintenance', 'other'].forEach(function (k) { p.push('fixed.' + k); });
    ['ticket', 'varPct', 'perDay', 'days'].forEach(function (k) { p.push('unit.' + k); });
    p.push('rampMonths', 'growth', 'loan.amount', 'loan.rate', 'loan.years');
    return p;
  }

  /* ---------- formatting (Latin digits, store convention) ---------- */
  function fmt(n, d) { return DK.fmt(n, d); }
  function money(lang, n, dec) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var a = Math.abs(n), d = dec !== undefined ? dec : (a < 100 && Math.abs(a - Math.round(a)) >= 0.005 ? 2 : 0), s = fmt(a, d), neg = n < 0 && a >= Math.pow(10, -d) / 2;
    return lang === 'en' ? (neg ? '−' : '') + 'SAR ' + s : (neg ? '\u2066−' + s + '\u2069' : s) + ' ر.س'; // isolate keeps the minus left of the number in RTL
  }
  function pct(x, dec) { return x === null || x === undefined || !isFinite(x) ? '—' : fmt(x * 100, dec === undefined ? 0 : dec) + '%'; }
  function count(lang, n, U) {
    var k = Math.round(n), s = fmt(n, Math.abs(n) < 10 && Math.round(n * 10) !== k * 10 ? 1 : 0);
    if (lang === 'en') return s + ' ' + (U && U.en || 'sales');
    // Arabic number agreement on whole numbers: 3–10 take the plural (5 سيارات), 11–99 the accusative singular (37 سيارة، 71 طلباً), the rest the singular
    var sg = U && U.ar || 'عملية بيع', pl = U && U.arPl || sg, acc = U && U.arAcc || sg, whole = Math.abs(n - k) < 0.05, r = k % 100;
    return s + ' ' + (!whole ? sg : (r >= 3 && r <= 10 ? pl : (r >= 11 ? acc : sg)));
  }
  function monthLabel(lang, m) { return lang === 'en' ? 'month ' + m : 'الشهر ' + m; }

  /* ---------- the DASHIO reading ---------- */
  var VERDICT = { ar: { viable: 'مجدٍ بهذه الأرقام', tight: 'ممكن لكن هامشه ضيّق', no: 'غير مجدٍ بهذه الأرقام', empty: 'بانتظار أرقامك' }, en: { viable: 'Viable on these numbers', tight: 'Possible, but tight', no: 'Not viable on these numbers', empty: 'Waiting for your numbers' } };
  var FIXED_NAME = { ar: { rent: 'الإيجار', salaries: 'الرواتب مع التأمينات', utilities: 'الكهرباء والماء', subscriptions: 'الاشتراكات والأنظمة', maintenance: 'الصيانة', other: 'مصاريف أخرى' },
    en: { rent: 'Rent', salaries: 'Salaries incl. GOSI', utilities: 'Electricity & water', subscriptions: 'Subscriptions & systems', maintenance: 'Maintenance', other: 'Other costs' } };
  var SCEN_NAME = { ar: { base: 'خطتك كما هي', price: 'السعر أقل 10%', volume: 'المبيعات أقل 20%', fixed: 'المصاريف الثابتة أعلى 10%', worst: 'الثلاثة معاً (الأسوأ)' },
    en: { base: 'Your plan as is', price: 'Price 10% lower', volume: 'Sales 20% lower', fixed: 'Fixed costs 10% higher', worst: 'All three together (worst case)' } };

  function read(S, lang, R0) {
    lang = lang === 'en' ? 'en' : 'ar';
    var R = R0 || compute(S), I = R.inputs, U = S.unitName, ar = lang === 'ar';
    var M = function (n) { return money(lang, n); }, C = function (n) { return count(lang, n, U); };
    var up = function (v) { return v >= 10 ? Math.ceil(v - 1e-9) : Math.ceil(v * 10 - 1e-9) / 10; }; // a break-even count is rounded up: 36.2 cars means you need 37
    var name = nm(S.name, lang) || (ar ? 'مشروعك' : 'Your business'), city = nm(S.city, lang);
    var ins = [];
    if (R.empty) {
      return ar ? { verdict: 'empty', summary: name + (city ? ' في ' + city : '') + ': اكتب تكاليف البدء ومصاريفك الشهرية وسعرك ومبيعاتك المتوقعة، وتظهر هنا قراءة كاملة: رأس المال، ونقطة التعادل، والاسترداد، وأصعب شهر نقدياً.', insights: [
        { tone: 'info', title: 'ابدأ بتكاليف البدء', body: 'المعدات والتجهيز والرخص والتأمين والبضاعة الأولى وتسويق الافتتاح.', action: 'اطلب عرض سعر مكتوباً لكل بند كبير.' },
        { tone: 'info', title: 'ثم المصاريف الشهرية', body: 'الإيجار والرواتب وحصة التأمينات والكهرباء والماء والاشتراكات.', action: 'اكتب الإيجار كما في العقد مقسوماً على 12 شهراً.' },
        { tone: 'info', title: 'ثم المبيعات والتمويل', body: 'متوسط سعر البيع، والتكلفة المتغيرة من كل بيع، والمبيعات اليومية المتوقعة، ومبلغ القرض إن وُجد.', action: 'ابدأ بتقدير متحفظ للمبيعات، وارفعه فقط بدليل.' }] }
        : { verdict: 'empty', summary: name + (city ? ' in ' + city : '') + ': type your startup costs, monthly costs, price and expected sales, and a full reading appears here: capital, break-even, payback and the hardest cash month.', insights: [
        { tone: 'info', title: 'Start with startup costs', body: 'Equipment, fit-out, licences, deposit, initial stock and launch marketing.', action: 'Get a written quote for every large line.' },
        { tone: 'info', title: 'Then monthly costs', body: 'Rent, salaries, the GOSI share, electricity and water, subscriptions.', action: 'Type the rent from the contract divided by 12 months.' },
        { tone: 'info', title: 'Then sales and funding', body: 'Average sale price, variable cost per sale, expected sales per day, and any loan.', action: 'Start with a cautious sales estimate and raise it only with evidence.' }] };
    }

    // 1. break-even against the plan
    if (I.contrib <= 0 || I.ticket <= 0) {
      ins.push(ar ? { tone: 'bad', title: 'كل عملية بيع لا تغطي تكلفتها', body: 'متوسط السعر ' + M(I.ticket) + ' والتكلفة المتغيرة ' + pct(I.varPct) + ' منه، فلا يبقى شيء يغطي الإيجار والرواتب مهما زادت المبيعات.', action: 'راجع السعر أو التكلفة المتغيرة لكل عملية قبل أي رقم آخر.' }
        : { tone: 'bad', title: 'No sale covers its own cost', body: 'The average price is ' + M(I.ticket) + ' and variable cost is ' + pct(I.varPct) + ' of it, so nothing is left for rent and salaries however much you sell.', action: 'Fix the price or the variable cost per sale before anything else.' });
    } else if (R.be.cashPerDay !== null) {
      var beD = up(R.be.cashPerDay), plan = I.perDay, withLoan = I.payment > 0;
      if (plan < R.be.cashPerDay - 1e-9) {
        var priceNeed = (I.fixed + I.payment) / (I.perMonth * (1 - I.varPct) || 1), cut = (I.fixed + I.payment) - I.perMonth * I.contrib;
        ins.push(ar ? { tone: 'bad', title: 'تتعادل عند ' + C(beD) + ' يومياً وخطتك ' + C(plan), body: 'يبقى لك ' + money(lang, I.contrib) + ' من كل عملية بعد التكلفة المتغيرة. المصاريف الثابتة ' + M(I.fixed) + (withLoan ? ' والقسط ' + M(I.payment) : '') + ' شهرياً تحتاج ' + C(up(R.be.cashPerMonth)) + ' في الشهر على ' + fmt(I.days) + ' يوم عمل.', action: 'ارفع متوسط السعر إلى ' + money(lang, priceNeed) + ' أو خفّض المصاريف الثابتة ' + M(cut) + ' شهرياً لتتعادل بخطتك الحالية.' }
          : { tone: 'bad', title: 'You break even at ' + C(beD) + ' a day but plan ' + C(plan), body: 'Each sale leaves ' + money(lang, I.contrib) + ' after variable cost. Fixed costs of ' + M(I.fixed) + (withLoan ? ' plus the loan payment of ' + M(I.payment) : '') + ' a month need ' + C(up(R.be.cashPerMonth)) + ' a month over ' + fmt(I.days) + ' working days.', action: 'Raise the average price to ' + money(lang, priceNeed) + ' or cut fixed costs by ' + M(cut) + ' a month to break even on your current plan.' });
      } else if (R.be.safety < 0.2) {
        ins.push(ar ? { tone: 'warn', title: 'هامش الأمان ' + pct(R.be.safety) + ' فقط', body: 'تتعادل عند ' + C(beD) + ' يومياً' + (withLoan ? ' مع القسط' : '') + ' وخطتك ' + C(plan) + '. يكفي أن تقل المبيعات ' + pct(R.be.safety) + ' لتبدأ الخسارة.', action: 'اختبر الطلب قبل الافتتاح بحجوزات مسبقة أو عقود مع شركات، أو خفّض المصاريف الثابتة.' }
          : { tone: 'warn', title: 'Safety margin of only ' + pct(R.be.safety), body: 'You break even at ' + C(beD) + ' a day' + (withLoan ? ' including the loan payment' : '') + ' and plan ' + C(plan) + '. Sales only ' + pct(R.be.safety) + ' lower and you start losing money.', action: 'Test demand before opening with pre-bookings or company contracts, or cut fixed costs.' });
      } else {
        ins.push(ar ? { tone: 'good', title: 'خطتك أعلى من نقطة التعادل بـ' + pct(R.be.safety), body: 'تتعادل عند ' + C(beD) + ' يومياً' + (withLoan ? ' مع القسط' : '') + ' وخطتك ' + C(plan) + '.', action: 'تأكد أن ' + C(plan) + ' يومياً رقم واقعي: عدّ الزبائن عند منافس قريب في ساعات مختلفة.' }
          : { tone: 'good', title: 'Your plan is ' + pct(R.be.safety) + ' above break-even', body: 'You break even at ' + C(beD) + ' a day' + (withLoan ? ' including the loan payment' : '') + ' and plan ' + C(plan) + '.', action: 'Check that ' + C(plan) + ' a day is realistic: count customers at a nearby competitor at different hours.' });
      }
    }

    // 2. cash: does the reserve carry the business to break-even?
    var mm = R.minCash.month;
    if (!R.covered) {
      var perM = I.fixed + I.payment, needM = perM > 0 ? Math.ceil(I.reserveMonths + R.shortfall / perM) : I.reserveMonths;
      var before = R.opBreakEvenMonth !== null && R.opBreakEvenMonth > R.reserveOutMonth;
      ins.push(ar ? { tone: 'bad', title: 'الاحتياطي ينفد في الشهر ' + R.reserveOutMonth + (before ? ' قبل التعادل في الشهر ' + R.opBreakEvenMonth : (R.opBreakEvenMonth === null ? ' والمشروع لا يتعادل' : '')), body: 'أدنى رصيد نقدي ' + M(R.minCash.value) + ' في الشهر ' + mm + '. تحتاج ' + M(R.shortfall) + ' إضافية فوق رأس المال الذي خططت له.', action: R.opBreakEvenMonth === null ? 'لا يكفي زيادة الاحتياطي: غيّر السعر أو التكاليف أولاً.' : 'ارفع الاحتياطي إلى ' + needM + ' أشهر، أو أضف ' + M(R.shortfall) + ' للتمويل قبل الافتتاح.' }
        : { tone: 'bad', title: 'The reserve runs out in month ' + R.reserveOutMonth + (before ? ', before break-even in month ' + R.opBreakEvenMonth : (R.opBreakEvenMonth === null ? ' and the business never breaks even' : '')), body: 'The lowest cash balance is ' + M(R.minCash.value) + ' in month ' + mm + '. You need ' + M(R.shortfall) + ' more than the capital you planned.', action: R.opBreakEvenMonth === null ? 'A bigger reserve is not enough: change the price or the costs first.' : 'Raise the reserve to ' + needM + ' months, or add ' + M(R.shortfall) + ' to your funding before opening.' });
    } else {
      ins.push(ar ? { tone: 'good', title: 'الاحتياطي يغطي أصعب شهر', body: 'أدنى رصيد نقدي ' + M(R.minCash.value) + (mm ? ' في الشهر ' + mm : ' يوم الافتتاح') + '، ويبقى فوق الصفر طوال 36 شهراً' + (R.opBreakEvenMonth ? '، والتعادل التشغيلي في الشهر ' + R.opBreakEvenMonth : '') + '.', action: 'لا تصرف الاحتياطي على التوسع قبل أن تثبت المبيعات ثلاثة أشهر متتالية.' }
        : { tone: 'good', title: 'The reserve covers the hardest month', body: 'The lowest cash balance is ' + M(R.minCash.value) + (mm ? ' in month ' + mm : ' on opening day') + ' and stays above zero for all 36 months' + (R.opBreakEvenMonth ? '; operating break-even comes in month ' + R.opBreakEvenMonth : '') + '.', action: 'Do not spend the reserve on expansion before sales hold for three months in a row.' });
    }

    // 3. payback
    var own = R.startup.owner;
    if (own > 0) {
      var alt = compute(withChange(S, { price: 0.1 })).payback;
      var altTxt = ar ? (alt !== null ? 'لو رفعت متوسط السعر 10% يصبح الاسترداد في الشهر ' + alt + '.' : '') : (alt !== null ? 'With a 10% higher average price, payback moves to month ' + alt + '.' : '');
      if (R.payback === null || R.payback > 36) {
        ins.push(ar ? { tone: 'bad', title: R.payback === null ? 'لا تسترد رأس مالك خلال 10 سنوات' : 'تسترد رأس مالك في الشهر ' + R.payback + '، أي بعد أكثر من 3 سنوات', body: 'دفعت من مالك الخاص ' + M(own) + '. صافي التدفق النقدي في 3 سنوات ' + M(R.totals.cash) + '.', action: altTxt || 'خفّض رأس المال المطلوب أو ارفع السعر، ثم أعد الحساب.' }
          : { tone: 'bad', title: R.payback === null ? 'You do not get your money back within 10 years' : 'Payback only in month ' + R.payback + ', more than 3 years away', body: 'You put in ' + M(own) + ' of your own money. Net cash flow over 3 years is ' + M(R.totals.cash) + '.', action: altTxt || 'Lower the capital you need or raise the price, then recalculate.' });
      } else {
        ins.push(ar ? { tone: R.payback > 24 ? 'warn' : 'good', title: 'تسترد رأس مالك (' + M(own) + ') في الشهر ' + R.payback, body: 'محسوب بعد تشغيل تدريجي ' + (I.ramp ? 'يصل للطاقة الكاملة في الشهر ' + I.ramp : 'بالطاقة الكاملة من أول شهر') + (I.payment > 0 ? ' وبعد خصم أقساط القرض' : '') + '. صافي التدفق النقدي في 3 سنوات ' + M(R.totals.cash) + '.', action: R.payback > 24 ? (altTxt || 'خفّض رأس المال المطلوب لتسرّع الاسترداد.') : 'اعرض هذا الرقم على جهة التمويل مع جدول التدفق الشهري.' }
          : { tone: R.payback > 24 ? 'warn' : 'good', title: 'You get your ' + M(own) + ' back in month ' + R.payback, body: 'Counted after a ramp-up ' + (I.ramp ? 'that reaches full volume in month ' + I.ramp : 'at full volume from month 1') + (I.payment > 0 ? ' and after loan payments' : '') + '. Net cash flow over 3 years is ' + M(R.totals.cash) + '.', action: R.payback > 24 ? (altTxt || 'Lower the capital you need to pay back faster.') : 'Show this to the funder together with the monthly cash-flow table.' });
      }
    }

    // 4. the biggest fixed cost
    var fl = R.fixed.lines.slice().sort(function (a, b) { return b.value - a.value; })[0];
    if (fl && fl.value > 0 && R.fixed.total > 0) {
      var share = fl.value / R.fixed.total, per1k = I.contrib > 0 && I.days > 0 ? 1000 / I.contrib / I.days : null;
      var fname = FIXED_NAME[lang][fl.key];
      if (share >= 0.35) {
        var act = fl.key === 'rent' ? (ar ? 'فاوض على الإيجار أو ابحث عن موقع أرخص: كل 1,000 ر.س أقل شهرياً تنزل نقطة التعادل ' + (per1k !== null ? C(per1k) : '') + ' يومياً.' : 'Negotiate the rent or find a cheaper site: every SAR 1,000 less a month lowers break-even by ' + (per1k !== null ? C(per1k) : '') + ' a day.')
          : fl.key === 'salaries' ? (ar ? 'ابدأ بفريق أصغر في الأشهر الأولى وزِد العدد مع المبيعات، أو اجعل جزءاً من الأجر عمولة.' : 'Start with a smaller team in the first months and hire as sales grow, or pay part of wages as commission.')
            : (ar ? 'اطلب عرضين آخرين لهذا البند قبل أن تعتمده.' : 'Get two more quotes for this line before you commit.');
        ins.push(ar ? { tone: 'warn', title: fname + ' ' + pct(share) + ' من مصاريفك الثابتة', body: fname + ' ' + M(fl.value) + ' من أصل ' + M(R.fixed.total) + ' شهرياً.', action: act }
          : { tone: 'warn', title: fname + ' is ' + pct(share) + ' of your fixed costs', body: fname + ' is ' + M(fl.value) + ' of ' + M(R.fixed.total) + ' a month.', action: act });
      } else {
        ins.push(ar ? { tone: 'info', title: 'أكبر مصروف ثابت: ' + fname + ' (' + pct(share) + ')', body: 'مصاريفك الثابتة ' + M(R.fixed.total) + ' شهرياً وموزعة بلا بند طاغٍ.', action: 'راجع كل بند بعرض سعر مكتوب.' }
          : { tone: 'info', title: 'Biggest fixed cost: ' + fname + ' (' + pct(share) + ')', body: 'Fixed costs are ' + M(R.fixed.total) + ' a month with no single dominant line.', action: 'Back every line with a written quote.' });
      }
    }

    // 5. the scenario that hurts most
    var sens = sensitivity(S), singles = sens.filter(function (x) { return x.key === 'price' || x.key === 'volume' || x.key === 'fixed'; });
    var worst = singles.slice().sort(function (a, b) { return a.netCash - b.netCash; })[0], base = sens[0];
    if (worst && I.contrib > 0) {
      var sname = SCEN_NAME[lang][worst.key];
      ins.push(ar ? { tone: worst.netCash < 0 ? 'bad' : 'warn', title: sname + ': أكثر ما يهدد المشروع', body: 'صافي التدفق الشهري عند اكتمال الطاقة ينزل من ' + M(base.netCash) + ' إلى ' + M(worst.netCash) + '. وفي أسوأ الحالات معاً يصبح ' + M(sens[4].netCash) + '.', action: worst.key === 'price' ? 'لا تبدأ بخصومات افتتاح طويلة، واجعل عروضك باقات ترفع متوسط الفاتورة.' : worst.key === 'volume' ? 'ابنِ خطتك على مبيعات أقل 20% وتأكد أن الاحتياطي يكفيها.' : 'ثبّت الإيجار والرواتب بعقود واضحة قبل الافتتاح.' }
        : { tone: worst.netCash < 0 ? 'bad' : 'warn', title: sname + ': the biggest threat', body: 'Monthly net cash flow at full volume drops from ' + M(base.netCash) + ' to ' + M(worst.netCash) + '. With all three together it becomes ' + M(sens[4].netCash) + '.', action: worst.key === 'price' ? 'Avoid long opening discounts; use bundles that raise the average ticket.' : worst.key === 'volume' ? 'Plan on 20% fewer sales and make sure the reserve covers it.' : 'Lock rent and salaries in clear contracts before opening.' });
    }

    // 6. how much of this is still our estimate
    var E = estimates(S);
    if (E.est > 0) ins.push(ar ? { tone: 'info', title: E.est + ' من ' + E.total + ' رقماً ما زالت تقديرية', body: 'الأرقام المعلّمة «تقديري» وضعناها مثالاً للتوضيح، وليست بيانات سوق.', action: 'استبدلها بعروض أسعار حقيقية قبل أن تقدّم الدراسة لأي جهة تمويل.' }
      : { tone: 'info', title: E.est + ' of ' + E.total + ' numbers are still estimates', body: 'Numbers marked "Estimate" are our illustration, not market data.', action: 'Replace them with real quotes before you show the study to any funder.' });
    else if (R.full.revenue > 0) ins.push(ar ? { tone: 'good', title: 'كل الأرقام أرقامك', body: 'لا يوجد رقم تقديري متبقٍ في الدراسة.', action: 'احتفظ بعروض الأسعار مع الدراسة لتثبت كل رقم.' }
      : { tone: 'good', title: 'Every number is yours', body: 'No estimate is left in the study.', action: 'Keep the quotes with the study to back every number.' });

    var order = { bad: 0, warn: 1, info: 2, good: 3 };
    ins = ins.map(function (x, k) { x.k = k; return x; }).sort(function (a, b) { return order[a.tone] - order[b.tone] || a.k - b.k; }).slice(0, 6).map(function (x) { delete x.k; return x; });
    while (ins.length < 3) ins.push(ar ? { tone: 'info', title: 'أكمل المدخلات', body: 'اكتب السعر والمبيعات والمصاريف لتظهر قراءة كاملة.' } : { tone: 'info', title: 'Complete the inputs', body: 'Type price, sales and costs for a full reading.' });

    var V = VERDICT[lang][R.verdict], pb = R.payback;
    var summary = ar
      ? name + (city ? ' في ' + city : '') + ': تحتاج ' + M(R.startup.total) + ' للبدء' + (R.startup.loan > 0 ? ' (' + M(R.startup.owner) + ' من رأس مالك والباقي قرض)' : '') + '، ويحقق عند اكتمال الطاقة ربحاً تشغيلياً ' + M(R.full.operating) + ' شهرياً' + (own > 0 ? (pb !== null ? '، وتسترد رأس مالك في الشهر ' + pb : '، ولا تسترد رأس مالك خلال 10 سنوات') : '') + '. الحكم: ' + V + '.'
      : name + (city ? ' in ' + city : '') + ': you need ' + M(R.startup.total) + ' to start' + (R.startup.loan > 0 ? ' (' + M(R.startup.owner) + ' of your own, the rest a loan)' : '') + ', it makes an operating profit of ' + M(R.full.operating) + ' a month at full volume' + (own > 0 ? (pb !== null ? ', and you get your money back in month ' + pb : ', and you do not get your money back within 10 years') : '') + '. Verdict: ' + V + '.';
    return { summary: summary, insights: ins, verdict: R.verdict };
  }

  /* ---------- presets: DASHIO's own rough illustration figures, every one marked as an estimate ---------- */
  function L(ar, en) { return { ar: ar, en: en }; }
  function item(key, ar, en, amount) { return { key: key, label: L(ar, en), amount: amount }; }
  var BASE_ITEMS = function (a) {
    return [item('equipment', 'المعدات والأجهزة', 'Equipment', a[0]), item('fitout', 'التجهيز والديكور', 'Fit-out', a[1]), item('licences', 'الرخص والتسجيل', 'Licences & registration', a[2]),
      item('deposit', 'تأمين ومقدّم الإيجار', 'Rent deposit & advance', a[3]), item('stock', 'البضاعة والمواد الأولية', 'Initial stock & materials', a[4]), item('marketing', 'تسويق الافتتاح', 'Launch marketing', a[5])];
  };
  var PRESETS = {
    carwash: { name: L('مغسلة سيارات المثال', 'Example Car Wash'), unitName: { ar: 'سيارة', arPl: 'سيارات', arAcc: 'سيارة', en: 'cars' },
      items: BASE_ITEMS([95000, 80000, 9000, 30000, 7000, 12000]), reserveMonths: 2,
      fixed: { rent: 15000, salaries: 13000, gosi: 9, utilities: 4500, subscriptions: 600, maintenance: 1500, other: 1000 },
      unit: { ticket: 45, varPct: 20, perDay: 45, days: 30 }, rampMonths: 7, growth: 8, loan: { amount: 120000, rate: 6, years: 4 } },
    coffee: { name: L('مقهى المثال', 'Example Coffee'), unitName: { ar: 'طلب', arPl: 'طلبات', arAcc: 'طلباً', en: 'orders' },
      items: BASE_ITEMS([110000, 140000, 10000, 24000, 15000, 18000]), reserveMonths: 3,
      fixed: { rent: 11000, salaries: 15000, gosi: 9, utilities: 3000, subscriptions: 1200, maintenance: 800, other: 1500 },
      unit: { ticket: 24, varPct: 33, perDay: 160, days: 30 }, rampMonths: 6, growth: 8, loan: { amount: 0, rate: 6, years: 3 } },
    abaya: { name: L('مشغل المثال للعبايات والخياطة', 'Example Abaya & Tailoring'), unitName: { ar: 'قطعة', arPl: 'قطع', arAcc: 'قطعة', en: 'pieces' },
      items: BASE_ITEMS([45000, 35000, 6000, 15000, 30000, 12000]), reserveMonths: 3,
      fixed: { rent: 5000, salaries: 10500, gosi: 9, utilities: 1200, subscriptions: 400, maintenance: 500, other: 800 },
      unit: { ticket: 320, varPct: 40, perDay: 5, days: 26 }, rampMonths: 5, growth: 10, loan: { amount: 0, rate: 6, years: 3 } },
    sweets: { name: L('مطبخ المثال للحلويات', 'Example Home Sweets'), unitName: { ar: 'طلب', arPl: 'طلبات', arAcc: 'طلباً', en: 'orders' },
      items: BASE_ITEMS([18000, 6000, 1500, 0, 4000, 5000]), reserveMonths: 3,
      fixed: { rent: 0, salaries: 3000, gosi: 0, utilities: 600, subscriptions: 300, maintenance: 200, other: 400 },
      unit: { ticket: 120, varPct: 45, perDay: 6, days: 26 }, rampMonths: 4, growth: 15, loan: { amount: 0, rate: 6, years: 3 } },
    office: { name: L('مكتب المثال للخدمات العامة', 'Example Services Office'), unitName: { ar: 'معاملة', arPl: 'معاملات', arAcc: 'معاملة', en: 'transactions' },
      items: BASE_ITEMS([25000, 30000, 5000, 12000, 2000, 8000]), reserveMonths: 3,
      fixed: { rent: 4000, salaries: 9000, gosi: 9, utilities: 800, subscriptions: 700, maintenance: 300, other: 600 },
      unit: { ticket: 150, varPct: 10, perDay: 8, days: 26 }, rampMonths: 6, growth: 10, loan: { amount: 0, rate: 6, years: 3 } }
  };
  var ACTIVITIES = ['carwash', 'coffee', 'abaya', 'sweets', 'office'];
  function markAll(S) { S.est = {}; numericPaths(S).forEach(function (p) { if (!/^items\./.test(p)) S.est[p] = true; }); return S; }
  /** A preset study, every number marked as an estimate. city: {ar,en} or text. */
  function preset(key, city) {
    var p = PRESETS[key] || PRESETS.carwash, S = clone(p);
    S.activity = PRESETS[key] ? key : 'carwash'; S.city = city || L('الرياض', 'Riyadh');
    S.items.forEach(function (it) { it.est = true; });
    return markAll(S);
  }
  /** The opening screen: «مغسلة سيارات المثال» in Riyadh. */
  function sample() { return preset('carwash'); }
  function blank(lang) {
    var S = { activity: 'blank', name: lang === 'en' ? 'My business' : 'مشروعي', city: L('الرياض', 'Riyadh'), unitName: { ar: 'عملية بيع', arPl: 'عمليات بيع', arAcc: 'عملية بيع', en: 'sales' },
      items: BASE_ITEMS(['', '', '', '', '', '']), reserveMonths: 3,
      fixed: { rent: '', salaries: '', gosi: '', utilities: '', subscriptions: '', maintenance: '', other: '' },
      unit: { ticket: '', varPct: '', perDay: '', days: 26 }, rampMonths: 6, growth: 0, loan: { amount: '', rate: '', years: 3 }, est: {} };
    return S;
  }

  function ceilCount(v) { return v === null || v === undefined || !isFinite(v) ? v : (v >= 10 ? Math.ceil(v - 1e-9) : Math.ceil(v * 10 - 1e-9) / 10); }
  return { ceilCount: ceilCount, sample: sample, preset: preset, blank: blank, PRESETS: PRESETS, ACTIVITIES: ACTIVITIES, SCENARIOS: SCEN, SCEN_NAME: SCEN_NAME, FIXED_NAME: FIXED_NAME, VERDICT: VERDICT, FIXED_KEYS: FIXED_KEYS,
    pmt: pmt, compute: compute, sensitivity: sensitivity, scenario: scenario, withChange: withChange, estimates: estimates, isEst: isEst, numericPaths: numericPaths, read: read,
    money: money, pct: pct, count: count, monthLabel: monthLabel, name: nm, num: N, HORIZON: HORIZON };
});
