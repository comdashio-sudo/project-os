/* Investment Risk Simulator, the open try-out: pure, no document. A small housing development, month by month, the same way as the product's own cash flow
   (shared/investCashflow.ts buildCashflow; shared/storeTryouts.test.ts holds the two together). Every figure shown comes from this one monthly walk: the
   break-even price and the most to pay for the land are solved on it, so putting them back in gives exactly zero, or exactly the margin.
   p = {built, sell (m² sold), price, cost (SAR per m²), soft (0..1 of construction), land, months, pre (months before building starts), debt (0..1 of every
   cost), rate (a year), fee (0..1 of the debt)}. Sales are collected on completion. */
(function (root) {
  'use strict';
  function bell(n) { var raw = [], sum = 0; for (var i = 0; i < n; i++) { raw.push(Math.sin(Math.PI * (i + 0.5) / n)); sum += raw[i]; } return raw.map(function (x) { return x / sum; }); }
  function at(rate, flows) { var a = 0; for (var t = flows.length - 1; t >= 0; t--) a = a / (1 + rate) + flows[t]; return a; }
  /** The yearly return on monthly flows, or null when there is none between losing 99% and gaining 1000% a year. */
  function irr(flows) {
    if (!flows.some(function (f) { return f < 0; }) || !flows.some(function (f) { return f > 0; })) return null;
    var lo = Math.pow(0.01, 1 / 12) - 1, hi = Math.pow(11, 1 / 12) - 1; if (at(lo, flows) < 0 || at(hi, flows) > 0) return null;
    for (var k = 0; k < 100; k++) { var mid = (lo + hi) / 2; if (at(mid, flows) > 0) lo = mid; else hi = mid; }
    return Math.pow(1 + (lo + hi) / 2, 12) - 1;
  }
  function run(p) {
    var T = Math.max(1, Math.round(p.months)), P = Math.min(Math.max(0, Math.round(p.pre)), T - 1), r = p.rate / 12;
    var revenue = p.sell * p.price, build = p.built * p.cost, soft = build * p.soft, total = p.land + build + soft, fee = p.fee * p.debt * total;
    var curve = bell(T - P), bal = 0, cum = 0, interest = 0, flows = [], line = [], most = 0, peakDebt = 0, back = null;
    for (var m = 0; m <= T; m++) {
      var costs = (m === 0 ? p.land : 0) + (m >= P && m < T ? build * curve[m - P] : 0) + (m < T ? soft / T : 0), due = bal * r;
      interest += due; bal += due + p.debt * costs; peakDebt = Math.max(peakDebt, bal);
      var own = -(costs * (1 - p.debt)) - (m === 0 ? fee : 0);
      if (m === T) { own += revenue - bal; bal = 0; }
      cum += own; flows.push(own); line.push(cum); most = Math.max(most, -cum); if (back === null && m === T && cum >= 0) back = m;
    }
    var profit = revenue - total - interest - fee;
    return { revenue: revenue, build: build, soft: soft, land: p.land, total: total, interest: interest, fee: fee, profit: profit, margin: profit / revenue, irr: irr(flows), own: most, debt: peakDebt, back: back, months: T, flows: flows, line: line };
  }
  /** Finds x in [lo, hi] where f crosses zero (f goes one way); null when it does not cross. */
  function solve(f, lo, hi) { var a = f(lo), b = f(hi); if (a === 0) return lo; if (a * b > 0) return null; for (var k = 0; k < 90; k++) { var mid = (lo + hi) / 2, c = f(mid); if ((c > 0) === (a > 0)) lo = mid; else hi = mid; } return (lo + hi) / 2; }
  var set = function (p, q) { return Object.assign({}, p, q); };
  function breakPrice(p) { return solve(function (x) { return run(set(p, { price: x })).profit; }, 0, p.price * 20); }
  function breakCost(p) { return solve(function (x) { return run(set(p, { cost: x })).profit; }, 0, p.cost * 20); }
  /** The most to pay for the land and still keep `margin` of the sales; null when free land would not reach it. */
  function maxLand(p, margin) { return solve(function (x) { var r = run(set(p, { land: x })); return r.profit - margin * r.revenue; }, 0, p.sell * p.price * 2); }
  /** What the visitor moves: price and cost (0..1), months late, finance points (0..1). */
  function move(p, s) { return set(p, { price: p.price * (1 + s.price), cost: p.cost * (1 + s.cost), months: p.months + s.late, rate: p.rate + s.rate }); }
  var PRICE = [-0.2, -0.1, 0, 0.1, 0.2], COST = [-0.1, 0, 0.1, 0.2];
  function grid(p, s) { return COST.map(function (c) { return PRICE.map(function (x) { var r = run(move(p, { price: x, cost: c, late: s.late, rate: s.rate })); return { price: x, cost: c, profit: r.profit, irr: r.irr }; }); }); }
  /** The same first reading as the product (dealVerdict): no = a loss, or less than the return wanted; review = it clears both but the hard case (price −10%,
      cost +10%, six months late) loses, or the price has less than 10% room; go = the rest. */
  function verdict(p, want) {
    var r = run(p), b = breakPrice(p), room = b === null ? null : 1 - b / p.price, hard = run(move(p, HARD));
    var why = r.profit < 0 ? ['loss'] : r.irr !== null && r.irr < want ? ['low'] : [], no = why.length > 0;
    if (!no) { if (hard.profit < 0) why.push('hard'); if (room === null || room < 0.1) why.push('thin'); }
    return { say: no ? 'no' : why.length ? 'review' : 'go', why: why, room: room, breakPrice: b, hard: hard.profit };
  }
  var HARD = { price: -0.1, cost: 0.1, late: 6, rate: 0 };
  function sample() { return { built: 10500, sell: 8900, price: 6000, cost: 2300, soft: 0.12, land: 16500000, months: 24, pre: 3, debt: 0.5, rate: 0.07, fee: 0.01 }; }
  var api = { run: run, irr: irr, breakPrice: breakPrice, breakCost: breakCost, maxLand: maxLand, move: move, grid: grid, verdict: verdict, PRICE: PRICE, COST: COST, HARD: HARD, sample: sample };
  root.InvestEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
