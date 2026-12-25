/* Property Simulator engine: pure, no document. One home bought to rent, walked month by month, then sold at the end of the holding time.
   p = {price, down (0..1), buy (0..1 of price), rate (yearly, on the remaining balance), years, rent (a month), empty (months a year), upkeep (0..1 of rent
   collected), fees (a year), rentUp, priceUp (yearly), hold (years), sell (0..1 of the sale price)} */
(function (root) {
  'use strict';
  function pmt(loan, rate, months) { if (loan <= 0 || months <= 0) return 0; var i = rate / 12; return i === 0 ? loan / months : loan * i / (1 - Math.pow(1 + i, -months)); }
  function npv(rate, flows) { return flows.reduce(function (a, f, t) { return a + f / Math.pow(1 + rate, t); }, 0); }
  /** The yearly return that brings the flows to zero, or null when there is none (never a gain, or never an outlay). */
  function irr(flows) {
    if (!flows.some(function (f) { return f < 0; }) || !flows.some(function (f) { return f > 0; })) return null;
    var lo = -0.99, hi = 1; while (npv(hi, flows) > 0 && hi < 1e4) hi *= 2;
    if (npv(lo, flows) < 0) return null;
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (npv(mid, flows) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function run(p) {
    var own = p.price * p.down + p.price * p.buy, loan = p.price * (1 - p.down), n = Math.round(p.years * 12), pay = pmt(loan, p.rate, n), bal = loan, flows = [-own], years = [], cum = -own;
    var got = 12 - p.empty;
    for (var y = 1; y <= p.hold; y++) {
      var rent = p.rent * Math.pow(1 + p.rentUp, y - 1), collected = rent * got, upkeep = collected * p.upkeep, paid = 0, interest = 0;
      for (var m = 1; m <= 12; m++) { if (bal <= 0.005) { bal = 0; break; } var i = bal * p.rate / 12, x = Math.min(pay, bal + i); bal = bal + i - x; paid += x; interest += i; }
      var net = collected - upkeep - p.fees - paid; cum += net;
      var worth = p.price * Math.pow(1 + p.priceUp, y), out = worth * (1 - p.sell) - bal;
      years.push({ year: y, collected: collected, upkeep: upkeep, fees: p.fees, paid: paid, interest: interest, net: net, balance: bal, worth: worth, sale: out, gain: cum + out });
      flows.push(net);
    }
    var last = years[years.length - 1]; flows[flows.length - 1] += last.sale;
    var first = years[0], ahead = null; for (var k = 0; k < years.length; k++) if (years[k].gain >= 0) { ahead = years[k].year; break; }
    var keep = got * (1 - p.upkeep);
    return { own: own, loan: loan, pay: pay, years: years, flows: flows, irr: irr(flows), monthly: first.net / 12, gross: p.rent * 12 / p.price, yield: (first.collected - first.upkeep - first.fees) / (p.price * (1 + p.buy)),
      evenRent: keep > 0 ? (p.fees + first.paid) / keep : null, gain: last.gain, sale: last.sale, ahead: ahead,
      month: { rent: p.rent, empty: -p.rent * p.empty / 12, upkeep: -first.upkeep / 12, fees: -p.fees / 12, pay: -first.paid / 12, net: first.net / 12 } };
  }
  /** What the owner fears, each as a change to the same home. They can be put together. */
  var SHOCKS = {
    empty: function (p) { return { empty: Math.min(12, p.empty + 2) }; },
    rent: function (p) { return { rent: p.rent * 0.9 }; },
    rate: function (p) { return { rate: p.rate + 0.02 }; },
    flat: function () { return { priceUp: 0 }; },
    fall: function (p) { return { priceUp: Math.pow(Math.pow(1 + p.priceUp, p.hold) * 0.85, 1 / p.hold) - 1 }; }
  };
  function apply(p, on) { return on.reduce(function (q, k) { return Object.assign({}, q, SHOCKS[k](q)); }, Object.assign({}, p)); }
  /** Each fear alone against the plan as it stands: the one that costs most first. */
  function rank(p) { var base = run(p); return Object.keys(SHOCKS).map(function (k) { var r = run(apply(p, [k])); return { id: k, monthly: r.monthly - base.monthly, gain: r.gain - base.gain, irr: r.irr }; }).sort(function (a, b) { return a.gain - b.gain; }); }
  /** The most to pay for this home so that it still gives `want` a year, everything else as it is (null when no price does). */
  function maxPrice(p, want) {
    var f = function (x) { var r = run(Object.assign({}, p, { price: x })); return r.irr === null ? (r.gain > 0 ? 1 : -1) : r.irr - want; };
    var lo = p.price * 0.05, hi = p.price * 5; if (f(lo) < 0) return null; if (f(hi) > 0) return hi;
    for (var k = 0; k < 60; k++) { var mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; } return lo;
  }
  function sample() {
    var c = { buy: 0.05, rate: 0.045, years: 20, empty: 1, upkeep: 0.08, rentUp: 0.02, priceUp: 0.02, hold: 10, sell: 0.025 };
    return { flat: Object.assign({}, c, { price: 640000, down: 0.3, rent: 3900, fees: 3000 }), floor: Object.assign({}, c, { price: 980000, down: 0.3, rent: 5000, fees: 1500 }) };
  }
  var api = { run: run, irr: irr, npv: npv, pmt: pmt, apply: apply, rank: rank, maxPrice: maxPrice, SHOCKS: Object.keys(SHOCKS), sample: sample };
  root.PropertyEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
