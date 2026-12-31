/* Profit Lens logic (no page code): from the seller's numbers to every figure, step and warning the page shows.
   Shared by index.html, build/verify.py (through node) and the tests. Numbers come in already read by the kit's shared
   reader (DK.readTyped); nothing here reads text.
   Inputs I = {price, product, orders, comm, pay, payFixed, ship, pack, ads, ret, retLoss, target, reg, preset, custom}
     price, product, ship, pack, ads, retLoss: SAR as the seller pays them (incl. VAT where charged)
     comm, pay, ret, target: percent numbers (15 = 15%); payFixed: SAR before VAT; orders: a month (an average may have a fraction)
     gone: a returned product can't be sold again, so its cost is lost; commLost: the share (0 to 1) of the commission kept on a return;
     reg: VAT-registered; preset: the platform row of platforms.js (or null); custom: the seller typed the commission over the preset's.
   Rules (the page states each one):
   - % fees are charged on the price the customer pays, VAT 15% is added on top (reclaimed when registered);
   - a platform with a minimum fee (noon, Amazon: 1 SAR per item before VAT) charges max(rate x price, minimum);
   - a tiered rate (Amazon beauty, grocery) follows the price, also for the price step and the break-even price, unless the seller typed the rate;
   - returns: the sale and the commission are refunded, the product goes back to stock; shipping, packaging, ads, the fixed
     payment fee and the extra loss are lost (the loss, like every amount, is typed with its VAT and reclaimed when registered).
   Full precision everywhere; the page rounds only what it shows. */
(function (root) {
  'use strict';
  var E = root.DashioEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var V = 0.15, MANDATORY = 375000, VOLUNTARY = 187500;

  function tiered(I) { var p = I.preset; return !!(p && p.id !== 'own' && p.tier && !I.custom); }
  function minFee(I) { var p = I.preset; return p && p.id !== 'own' && p.minFee ? +p.minFee : 0; }
  /** A preset's own rate at price P (its tier when it has one). */
  function presetRate(p, P) { return p.tier && P <= p.tier.upTo ? p.tier.low : p.comm; }
  /** Commission rate (fraction) at price P. */
  function rateAt(I, P) { var p = I.preset; if (tiered(I)) return presetRate(p, P); return (+I.comm || 0) / 100; }
  /** How the commission is charged at price P: {rate, min} (min = the minimum fee applies). */
  function structureAt(I, P) { var r = rateAt(I, P), m = minFee(I); return { rate: r, min: m > 0 && r * P < m }; }

  /** The engine's model at price P (default I.price), optionally with a forced commission structure. */
  function model(I, P, st) {
    if (P === undefined || P === null) P = +I.price || 0;
    st = st || structureAt(I, P);
    var kept = Math.min(Math.max(+I.commLost || 0, 0), 1); // the share of its commission the platform keeps on a returned order
    var comm = st.min ? { key: 'commission', kind: 'fixed', value: minFee(I) * (1 + V), vatable: true, refunded: 1 - kept }
      : { key: 'commission', kind: 'percent', value: st.rate, base: 'gross', vatable: true, keptOnReturn: kept };
    return {
      price: P, vatRate: V, vatRegistered: !!I.reg, returnsRate: (+I.ret || 0) / 100, returnLoss: ((+I.retLoss || 0) + (I.gone ? +I.product || 0 : 0)) / (I.reg ? 1 + V : 1),
      costs: [
        { key: 'product', kind: 'fixed', value: +I.product || 0, vatable: true, isProduct: true },
        { key: 'shipping', kind: 'fixed', value: +I.ship || 0, vatable: true },
        { key: 'packaging', kind: 'fixed', value: +I.pack || 0, vatable: true },
        comm,
        { key: 'payment', kind: 'percent', value: (+I.pay || 0) / 100, base: 'gross', vatable: true, keptOnReturn: !!I.payLost },
        { key: 'payFixed', kind: 'fixed', value: (+I.payFixed || 0) * (1 + V), vatable: true },
        { key: 'ads', kind: 'fixed', value: +I.ads || 0, vatable: true }
      ]
    };
  }
  function profitAt(I, P, st) { return E.compute(model(I, P, st)).profitRaw; }
  function same(a, b) { return a.rate === b.rate && a.min === b.min; }

  /** Lowest gross price P with profit(P) - t*P >= X (t: margin as a fraction, X: SAR per order). Exact: profit is linear in P for one
      commission structure, so each structure is solved on its own and kept only if the price it gives is charged that way.
      Returns {price|null, band} where band = {from, to} is a range above the price that loses again (a higher tier). */
  function solve(I, t, X) {
    t = t || 0; X = X || 0;
    var sts = [], m = minFee(I), p = I.preset;
    var rates = tiered(I) ? [p.tier.low, p.comm] : [rateAt(I, 0)];
    rates.forEach(function (r) { sts.push({ rate: r, min: false }); if (m > 0) sts.push({ rate: r, min: true }); });
    var cands = [];
    sts.forEach(function (st) {
      var f0 = profitAt(I, 0, st) - X, f1 = profitAt(I, 1, st) - t - X, slope = f1 - f0;
      if (!(slope > 1e-12)) return;
      var x = Math.max(0, -f0 / slope);
      if (same(structureAt(I, x), st)) cands.push({ p: x, st: st });
    });
    cands.sort(function (a, b) { return a.p - b.p; });
    var best = cands.length ? cands[0].p : null, band = null;
    if (best !== null && tiered(I) && best <= p.tier.upTo) {
      var a = p.tier.upTo + 0.01;
      if (profitAt(I, a) - t * a - X < 0) {
        var hi = cands.filter(function (c) { return c.p > p.tier.upTo; })[0];
        band = { from: p.tier.upTo, to: hi ? hi.p : null };
      }
    }
    return { price: best, band: band };
  }

  /** Every figure the page shows, unrounded. */
  function run(I) {
    var m = model(I), r = E.compute(m), orders = +I.orders || 0, P = +I.price || 0;
    var be = solve(I, 0, 0), tp = solve(I, (+I.target || 0) / 100, 0);
    var noAds = JSON.parse(JSON.stringify(I)); noAds.ads = 0;
    var unit = I.reg ? 1 / (1 + V) : 1, maxAds = Math.max(profitAt(noAds, P), 0) / unit;
    var lv = rank(I, r.profitRaw);
    var top = lv.slice(0, 3), plan = r.profitRaw;
    if (top.length) { var J = clone(I); top.forEach(function (l) { J = l.apply(J); }); plan = profitAt(J); }
    return {
      model: m, r: r, perOrder: r.profitRaw, perMonth: r.profitRaw * orders, margin: P > 0 ? r.profitRaw / P : 0,
      breakEven: be.price, band: be.band, targetPrice: tp.price, maxAds: maxAds, levers: lv, top: top,
      planPerOrder: plan, planPerMonth: plan * orders, planYearGain: (plan - r.profitRaw) * orders * 12,
      structure: structureAt(I, P), warnings: warnings(I, r, be)
    };
  }
  function clone(I) { var J = {}; for (var k in I) J[k] = I[k]; return J; }

  /** The steps a seller can take, each with what changes (from, to), its gain per order (exact) and per month. Best first. */
  var STEPS = [
    { key: 'supplier', field: 'product', f: 0.95, kind: 'money' },
    { key: 'price', field: 'price', f: 1.05, kind: 'money' },
    { key: 'ads', field: 'ads', f: 0.8, kind: 'money' },
    { key: 'courier', field: 'ship', f: 0.9, kind: 'money' },
    { key: 'returns', field: 'ret', f: 0.75, kind: 'pct' },
    { key: 'packaging', field: 'pack', f: 0.9, kind: 'money' }
  ];
  function steps(I) {
    return STEPS.filter(function (s) { return (+I[s.field] || 0) > 0; }).map(function (s) {
      var from = +I[s.field];
      // a price is set in halalas, so the new price is rounded to the halala before anything is worked out with it
      var to = s.key === 'price' ? Math.round(from * s.f * 100) / 100 : from * s.f;
      return { key: s.key, field: s.field, kind: s.kind, from: from, to: to, apply: function (J) { var K = clone(J); K[s.field] = to; return K; } };
    });
  }
  function rank(I, now) {
    var orders = +I.orders || 0;
    return steps(I).map(function (s) {
      var after = profitAt(s.apply(I)), d = after - now;
      s.after = after; s.gain = d; s.gainMonth = d * orders;
      if (s.key === 'price') {
        // orders a month at which the higher price earns exactly what today's orders earn; below it the rise stops paying
        s.ordersFloor = now > 0 && after > 0 && orders > 0 ? orders * now / after : null;
        s.alwaysHelps = !(now > 0);
        s.newStructure = structureAt(I, s.to);
      }
      return s;
    }).filter(function (s) { return s.gain >= 0.005; })
      .sort(function (a, b) { return b.gain - a.gain || STEPS.map(function (x) { return x.key; }).indexOf(a.key) - STEPS.map(function (x) { return x.key; }).indexOf(b.key); });
  }

  function warnings(I, r, be) {
    var W = [], P = +I.price || 0, orders = +I.orders || 0, yearly = P * orders * 12;
    if (!I.reg && yearly > MANDATORY) {
      var R = clone(I); R.reg = true;
      // the price that keeps today's profit once registered; when there is no profit today, the price that stops the loss
      var pr = profitAt(R), keepFor = r.profitRaw > 0 ? 'profit' : 'breakEven', keep = solve(R, 0, keepFor === 'profit' ? r.profitRaw : 0).price;
      W.push({ key: 'vatMust', level: 'bad', yearly: yearly, regPerOrder: pr, regPerMonth: pr * orders, keepPrice: keep, keepFor: keepFor });
    } else if (!I.reg && yearly > VOLUNTARY) W.push({ key: 'vatMay', level: 'info', yearly: yearly });
    if (be.price === null) W.push({ key: 'noPrice', level: 'bad' });
    else if (P < be.price - 1e-9) W.push({ key: 'belowBE', level: 'bad', be: be.price, gap: be.price - P });
    if (be.band) W.push({ key: 'band', level: 'warn', from: be.band.from, to: be.band.to });
    var st = structureAt(I, P);
    if (st.min) W.push({ key: 'minFee', level: 'info', fee: minFee(I), pctFee: st.rate * P, rate: st.rate });
    if ((+I.product || 0) > P) W.push({ key: 'costAbove', level: 'warn', product: +I.product });
    var other = (+I.ship || 0) + (+I.pack || 0) + (+I.ads || 0) + (+I.payFixed || 0) * (1 + V) + (st.min ? minFee(I) : st.rate * P) * (1 + V) + (+I.pay || 0) / 100 * P * (1 + V);
    if (other > P) W.push({ key: 'feesAbove', level: 'warn', other: other });
    if ((+I.ads || 0) > P) W.push({ key: 'adsAbove', level: 'warn' });
    if ((+I.ret || 0) >= 100) W.push({ key: 'ret100', level: 'bad' });
    else if ((+I.ret || 0) > 30) W.push({ key: 'retHigh', level: 'warn', ret: +I.ret });
    if (orders % 1 !== 0) W.push({ key: 'ordersAvg', level: 'info', orders: orders });
    return W;
  }

  var api = { presetRate: presetRate, model: model, run: run, solve: solve, steps: steps, rank: rank, rateAt: rateAt, structureAt: structureAt, profitAt: profitAt, minFee: minFee, VAT: V, MANDATORY: MANDATORY, VOLUNTARY: VOLUNTARY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ProfitLens = api;
})(typeof window !== 'undefined' ? window : globalThis);
