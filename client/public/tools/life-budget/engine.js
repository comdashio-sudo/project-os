/* Life Budget engine: pure, no document. One household, twelve months from `start` (1 to 12), month by month.
   b = {start, savings, income, fixed: [{id, amount}], spend: [{id, amount}], once: [{id, month, amount}], debts: [{id, balance, rate (yearly, on what is left), pay}]} */
(function (root) {
  'use strict';
  var sum = function (l, k) { return l.reduce(function (a, x) { return a + x[k || 'amount']; }, 0); };
  function step(debts, extra, order) { // one month's payments; what a finished debt frees goes to the next in `order`
    var paid = 0, interest = 0, pot = extra;
    debts.forEach(function (d) { if (d.balance <= 0) { pot += order ? d.pay : 0; return; } var i = d.balance * d.rate / 12, x = Math.min(d.pay, d.balance + i); d.balance = d.balance + i - x; if (d.balance < 0.005) d.balance = 0; if (order) pot += d.pay - x; paid += x; interest += i; });
    if (order && pot > 0) order(debts.filter(function (d) { return d.balance > 0; })).forEach(function (d) { if (pot <= 0) return; var x = Math.min(pot, d.balance); d.balance -= x; pot -= x; paid += x; if (d.balance < 0.005) d.balance = 0; });
    return { paid: paid, interest: interest };
  }
  var copy = function (l) { return l.map(function (d) { return Object.assign({}, d); }); };
  function run(b) {
    var fixed = sum(b.fixed), spend = sum(b.spend), once = sum(b.once), debts = copy(b.debts), bal = b.savings, months = [];
    for (var k = 0; k < 12; k++) {
      var m = (b.start - 1 + k) % 12 + 1, due = b.once.filter(function (o) { return o.month === m; }), p = step(debts, 0, null).paid;
      var net = b.income - fixed - spend - p - sum(due); bal += net;
      months.push({ month: m, net: net, balance: bal, debts: p, once: due });
    }
    var first = months[0].debts, low = months.reduce(function (a, x) { return x.balance < a.balance ? x : a; }), left = b.income - fixed - spend - first - once / 12;
    return { fixed: fixed, spend: spend, debt: first, once: once, aside: once / 12, left: left, daily: (spend + left) * 12 / 365, months: months, low: low, end: bal, bound: b.income > 0 ? (fixed + first) / b.income : null, cushion: b.savings / (fixed + spend + first) };
  }
  var ORDER = { avalanche: function (l) { return l.sort(function (a, b) { return b.rate - a.rate || a.balance - b.balance; }); }, snowball: function (l) { return l.sort(function (a, b) { return a.balance - b.balance || b.rate - a.rate; }); } };
  /** Months until every debt is gone and what they cost, putting `extra` a month on top; how = "as_is" | "avalanche" (dearest first) | "snowball" (smallest first). */
  function payoff(b, extra, how) {
    var debts = copy(b.debts), n = 0, interest = 0;
    while (debts.some(function (d) { return d.balance > 0; }) && n < 600) { interest += step(debts, extra, ORDER[how] || null).interest; n++; }
    return n >= 600 ? { months: null, interest: null } : { months: n, interest: interest };
  }
  /** The least to set aside each month, from now, so that no month ends under `floor`. */
  function need(b, floor) { var r = run(b), worst = 0; r.months.forEach(function (m, i) { worst = Math.max(worst, (floor - m.balance) / (i + 1)); }); return worst; }
  function change(b, on) {
    var q = { start: b.start, savings: b.savings, income: b.income, fixed: copy(b.fixed), spend: copy(b.spend), once: copy(b.once), debts: copy(b.debts) };
    on.forEach(function (k) {
      if (k === 'trip') q.once = q.once.filter(function (o) { return o.id !== 'trip'; });
      if (k === 'eat') q.spend.forEach(function (s) { if (s.id === 'eat') s.amount *= 0.7; });
      if (k === 'subs') q.fixed.forEach(function (s) { if (s.id === 'subs') s.amount /= 2; });
      if (k === 'car') q.once.push({ id: 'repair', month: (b.start + 1) % 12 + 1, amount: 2500 });
    });
    return q;
  }
  function sample() {
    return { start: 1, savings: 4000, income: 11500, fixed: [{ id: 'rent', amount: 2900 }, { id: 'bills', amount: 750 }, { id: 'school', amount: 900 }, { id: 'subs', amount: 280 }], spend: [{ id: 'food', amount: 2100 }, { id: 'fuel', amount: 650 }, { id: 'eat', amount: 1100 }, { id: 'other', amount: 700 }],
      once: [{ id: 'eid', month: 3, amount: 3500 }, { id: 'insure', month: 5, amount: 1900 }, { id: 'trip', month: 7, amount: 6500 }, { id: 'back', month: 8, amount: 2800 }], debts: [{ id: 'card', balance: 5200, rate: 0.24, pay: 400 }, { id: 'loan', balance: 26000, rate: 0.07, pay: 1250 }] };
  }
  var api = { run: run, payoff: payoff, need: need, change: change, sample: sample };
  root.BudgetEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
