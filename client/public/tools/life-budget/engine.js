/* Life Budget engine: pure, no document. One household, twelve months from `start` (1 to 12), month by month, in riyals and halalas.
   b = {start, savings, floor, income, plus: [{id, month, amount}], fixed: [{id, amount}], spend: [{id, amount}], once: [{id, month, amount}],
        debts: [{id, balance, rate (yearly, on what is left), pay}]}. `floor` is the least the household wants to be left with; `plus` is money that comes in one month only. */
(function (root) {
  'use strict';
  /** To the halala, half up, from the number's decimal form (as kit.js does): 4.995 is 5.00, never 4.99. */
  function r2(x) { var s = Math.abs(x).toPrecision(14); if (/e/.test(s)) return Math.round(x * 100) / 100; var p = s.split('.'), f = (p[1] || '') + '000', n = (Number(p[0] + f.slice(0, 2)) + (f.charAt(2) >= '5' ? 1 : 0)) / 100; return x < 0 ? -n || 0 : n; }
  var sum = function (l, k) { return r2((l || []).reduce(function (a, x) { return a + x[k || 'amount']; }, 0)); };
  function step(debts, extra, order) { // one month's payments; what a finished debt frees goes to the next in `order`
    var paid = 0, interest = 0, pot = extra, each = [];
    debts.forEach(function (d) { if (d.balance <= 0) { pot += order ? d.pay : 0; each.push({ id: d.id, start: 0, interest: 0, pay: 0, end: 0 }); return; } var a = d.balance, i = r2(a * d.rate / 12), x = Math.min(d.pay, r2(a + i)); d.balance = r2(a + i - x); if (order) pot += d.pay - x; paid += x; interest += i; each.push({ id: d.id, start: a, interest: i, pay: x, end: d.balance }); });
    if (order && pot > 0) order(debts.filter(function (d) { return d.balance > 0; })).forEach(function (d) { if (pot <= 0) return; var x = Math.min(r2(pot), d.balance); d.balance = r2(d.balance - x); pot = r2(pot - x); paid += x; });
    return { paid: r2(paid), interest: r2(interest), each: each };
  }
  var copy = function (l) { return (l || []).map(function (d) { return Object.assign({}, d); }); };
  function run(b) {
    var fixed = sum(b.fixed), spend = sum(b.spend), once = sum(b.once), plus = sum(b.plus), floor = b.floor || 0, debts = copy(b.debts), bal = b.savings, months = [], worst = -Infinity;
    for (var k = 0; k < 12; k++) {
      var m = (b.start - 1 + k) % 12 + 1, here = function (o) { return o.month === m; }, due = b.once.filter(here), more = (b.plus || []).filter(here), p = step(debts, 0, null);
      var net = r2(b.income + sum(more) - fixed - spend - p.paid - sum(due)); bal = r2(bal + net); worst = Math.max(worst, (floor - bal) / (k + 1));
      months.push({ month: m, net: net, balance: bal, debts: p.paid, each: p.each, once: due, plus: more });
    }
    var first = months[0].debts, low = months.reduce(function (a, x) { return x.balance < a.balance ? x : a; }), left = r2(b.income + plus / 12 - fixed - spend - first - once / 12);
    // `most`: the largest living cost a month with which no month ends under the floor (its timing counted, not only the year's total)
    return { fixed: fixed, spend: spend, debt: first, once: once, plus: plus, aside: once / 12, left: left, most: spend - worst, daily: (spend - worst) * 12 / 365, months: months, low: low, end: bal, bound: b.income > 0 ? (fixed + first) / b.income : null, cushion: fixed + spend + first > 0 ? b.savings / (fixed + spend + first) : null };
  }
  var ORDER = { avalanche: function (l) { return l.sort(function (a, b) { return b.rate - a.rate || a.balance - b.balance; }); }, snowball: function (l) { return l.sort(function (a, b) { return a.balance - b.balance || b.rate - a.rate; }); } };
  /** Months until every debt is gone and what they cost, putting `extra` a month on top; how = "as_is" | "avalanche" (dearest first) | "snowball" (smallest first). */
  function payoff(b, extra, how) {
    var debts = copy(b.debts), n = 0, interest = 0;
    while (debts.some(function (d) { return d.balance > 0; }) && n < 600) { interest = r2(interest + step(debts, extra, ORDER[how] || null).interest); n++; }
    return n >= 600 ? { months: null, interest: null } : { months: n, interest: interest };
  }
  /** The least to set aside each month, from now, so that no month ends under `floor`. */
  function need(b, floor) { var worst = 0; run(b).months.forEach(function (m, i) { worst = Math.max(worst, (floor - m.balance) / (i + 1)); }); return worst; }
  /** The same household `k` months later as the plan expects it: where the balance should be, and what each debt still owes. */
  function roll(b, k) { var r = run(b), debts = copy(b.debts); k = Math.min(12, k); if (k < 1) return Object.assign({}, b); debts.forEach(function (d, i) { d.balance = r.months[k - 1].each[i].end; }); return Object.assign({}, b, { start: (b.start - 1 + k) % 12 + 1, savings: r.months[k - 1].balance, debts: debts.filter(function (d) { return d.balance > 0; }) }); }
  /** One change or several: skip:ID (a yearly cost), cut:ID:SHARE (a monthly one), hit:AMOUNT (a sudden cost in the third month). */
  function change(b, on) {
    var q = Object.assign({}, b, { fixed: copy(b.fixed), spend: copy(b.spend), once: copy(b.once), plus: copy(b.plus), debts: copy(b.debts) });
    var NAMED = { trip: 'skip:trip', eat: 'cut:eat:0.3', subs: 'cut:subs:0.5', car: 'hit:2500' };
    on.forEach(function (name) {
      var k = (NAMED[name] || name).split(':');
      if (k[0] === 'skip') q.once = q.once.filter(function (o) { return o.id !== k[1]; });
      if (k[0] === 'cut') q.spend.concat(q.fixed).forEach(function (s) { if (s.id === k[1]) s.amount = r2(s.amount * (1 - k[2])); });
      if (k[0] === 'hit') q.once.push({ id: 'repair', month: (b.start + 1) % 12 + 1, amount: Number(k[1]) });
    });
    return q;
  }
  /** An amount as people type it, or null when it can be read two ways: 2,500 · ٢٬٥٠٠ · 2.500 · 2500.50 · 1.250,75. Three figures after one point are thousands: no riyal amount has three decimals. */
  function amount(text) {
    var s = String(text).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/٬/g, ',').replace(/٫/g, '.').replace(/ريال(اً|ات)?|ر\.\s?س\.?|SAR|SR|﷼|%|٪/gi, '').trim().replace(/[\u00A0\u202F]/g, ' ');
    var m;
    if (/^\d{1,9}$/.test(s)) return Number(s);
    if ((m = s.match(/^([1-9]\d{0,2}(?:([,. ])\d{3})(?:\2\d{3})*)(?:([.,])(\d{1,2}))?$/)) && m[2] !== m[3]) return Number(m[1].replace(/\D/g, '') + (m[4] ? '.' + m[4] : ''));
    if ((m = s.match(/^(\d{1,9})[.,](\d{1,2})$/))) return Number(m[1] + '.' + m[2]);
    return null;
  }
  function sample() {
    return { start: 1, savings: 4000, floor: 0, income: 11500, plus: [], fixed: [{ id: 'rent', amount: 2900 }, { id: 'bills', amount: 750 }, { id: 'school', amount: 900 }, { id: 'subs', amount: 280 }], spend: [{ id: 'food', amount: 2100 }, { id: 'fuel', amount: 650 }, { id: 'eat', amount: 1100 }, { id: 'other', amount: 700 }],
      once: [{ id: 'eid', month: 3, amount: 3500 }, { id: 'insure', month: 5, amount: 1900 }, { id: 'trip', month: 7, amount: 6500 }, { id: 'back', month: 8, amount: 2800 }], debts: [{ id: 'card', balance: 5200, rate: 0.24, pay: 400 }, { id: 'loan', balance: 26000, rate: 0.07, pay: 1250 }] };
  }
  var api = { run: run, payoff: payoff, need: need, roll: roll, change: change, amount: amount, r2: r2, sample: sample };
  root.BudgetEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
