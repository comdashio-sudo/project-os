/* DASHIO unit-economics engine. Shared by Profit Lens and Menu Profit.
   All money in SAR. Rates as fractions (0.15 = 15%).
   costs: [{key, kind:'fixed'|'percent', value, base:'gross'|'net', vatable:bool}]
     fixed   : value = amount per order, entered INCLUDING VAT when vatable
     percent : value = rate applied to the selling price (gross = incl. VAT, net = excl.)
               vatable percent fees get VAT added on top (e.g. platform commission + 15%).
   Returns model: a share r of orders comes back; the sale and percent fees are refunded,
   fixed costs except the product itself are lost, plus returnLoss per returned order. */
(function (root) {
  'use strict';
  // money to the halala, half up, from the number's decimal form (the kit's DK.r2 rule, inlined: this page loads no kit.js).
  // Math.round(x * 100) / 100 made 4.995 (stored as 4.99499…) into 4.99.
  function r2(x) {
    x = +x || 0; if (!isFinite(x) || x === 0) return x;
    var neg = x < 0, s = Math.abs(x).toPrecision(15);
    if (/e/.test(s)) return (neg ? -1 : 1) * Math.round(Math.abs(x) * 100) / 100;
    var p = s.split('.'), F = (p[1] || '') + '000', n = Number(p[0] + F.slice(0, 2)) + (F.charAt(2) >= '5' ? 1 : 0);
    return (neg ? -1 : 1) * n / 100;
  }

  // Linear model: profit(P) = A*P + B, where P = gross selling price.
  function coefficients(o) {
    var v = o.vatRate || 0, reg = !!o.vatRegistered;
    var netOfGross = reg ? 1 / (1 + v) : 1;        // revenue the seller keeps per 1 SAR of gross price
    var A = netOfGross, Bkeep = 0, lines = [];
    (o.costs || []).forEach(function (c) {
      var val = +c.value || 0, a = 0, b = 0;
      if (c.kind === 'percent') {
        var baseFactor = c.base === 'net' ? (reg ? 1 / (1 + v) : 1) : 1;
        var vatMul = c.vatable ? (reg ? 1 : 1 + v) : 1; // VAT on the fee is reclaimable only if registered
        a = -val * baseFactor * vatMul;
      } else {
        var unit = (c.vatable && reg) ? val / (1 + v) : val; // registered sellers reclaim input VAT
        b = -unit;
      }
      lines.push({ key: c.key, a: a, b: b, kind: c.kind, isProduct: !!c.isProduct });
      A += a; Bkeep += b;
    });
    return { A: A, Bkeep: Bkeep, lines: lines, netOfGross: netOfGross };
  }

  function compute(o) {
    var P = +o.price || 0, rr = Math.min(Math.max(+o.returnsRate || 0, 0), 0.95);
    var k = coefficients(o), v = o.vatRate || 0, reg = !!o.vatRegistered;
    var keptProfit = k.A * P + k.Bkeep;
    // cost of a returned order: fixed costs other than the product, plus extra loss
    var lostFixed = 0;
    k.lines.forEach(function (l) { if (l.kind === 'fixed' && !l.isProduct) lostFixed += -l.b; });
    var returnCost = lostFixed + (+o.returnLoss || 0);
    var profit = (1 - rr) * keptProfit - rr * returnCost;
    var net = P * k.netOfGross;
    // Where each SAR of the price goes, averaged over all orders placed.
    // Identity: price = vat + every cost line + returns + profit.
    var breakdown = [{ key: 'vat', amount: (1 - rr) * (P - net) }];
    k.lines.forEach(function (l) { breakdown.push({ key: l.key, amount: (1 - rr) * -(l.a * P + l.b) }); });
    breakdown.push({ key: 'returns', amount: rr * P + rr * returnCost });
    var keptRevenue = (1 - rr) * net;
    return {
      price: P, net: r2(net), vat: r2(reg ? P - net : 0),
      revenueAfterReturns: r2(keptRevenue),
      profit: r2(profit),
      margin: P > 0 ? profit / P : 0,              // share of the price the customer pays
      breakdown: breakdown.map(function (b) { return { key: b.key, amount: r2(b.amount) }; }),
      returnCost: r2(returnCost)
    };
  }

  // Gross price that gives profit = target share of the gross price (target 0 = break-even).
  function priceFor(o, target) {
    var rr = Math.min(Math.max(+o.returnsRate || 0, 0), 0.95), k = coefficients(o);
    var lostFixed = 0;
    k.lines.forEach(function (l) { if (l.kind === 'fixed' && !l.isProduct) lostFixed += -l.b; });
    var rc = lostFixed + (+o.returnLoss || 0);
    // (1-rr)(A P + B) - rr rc = t P  ->  P = ((1-rr)(-B) + rr rc) / ((1-rr)A - t)
    var den = (1 - rr) * k.A - (target || 0);
    if (den <= 0) return null; // percent fees eat the whole price: no price works
    var p = ((1 - rr) * -k.Bkeep + rr * rc) / den;
    return p > 0 ? r2(p) : 0;
  }

  // Most a seller can spend on ads per order before losing money (ads assumed fixed, no VAT reclaim modelled separately).
  function maxAdSpend(o, adKey) {
    var c2 = JSON.parse(JSON.stringify(o));
    var ad = (c2.costs || []).filter(function (c) { return c.key === adKey; })[0];
    if (!ad) return null;
    var before = ad.value; ad.value = 0;
    var p0 = compute(c2).profit, rr = Math.min(Math.max(+o.returnsRate || 0, 0), 0.95);
    var v = o.vatRate || 0, unit = (ad.vatable && o.vatRegistered) ? 1 / (1 + v) : 1;
    // each SAR of ads lowers profit by unit*(1-rr) + rr*unit (lost on returns too) = unit
    ad.value = before;
    return r2(Math.max(p0, 0) / unit);
  }


  // What-if: profit change when one input changes. mutate(copy) edits a deep copy.
  function whatIf(o, mutate) {
    var c = JSON.parse(JSON.stringify(o));
    mutate(c);
    return { profit: compute(c).profit, delta: r2(compute(c).profit - compute(o).profit), model: c };
  }

  // Rank levers by profit gained per order. levers: [{key, apply(copy)}]. Returns best first, gains > 0 only.
  function rankLevers(o, levers) {
    return levers.map(function (l) { var w = whatIf(o, l.apply); return { key: l.key, delta: w.delta, profit: w.profit }; })
      .filter(function (x) { return x.delta > 0.004; })
      .sort(function (a, b) { return b.delta - a.delta; });
  }

  // Apply several levers together (combined plan).
  function applyAll(o, levers) {
    var c = JSON.parse(JSON.stringify(o));
    levers.forEach(function (l) { l.apply(c); });
    return { profit: compute(c).profit, model: c };
  }

  // Biggest cost line (excluding VAT and profit) as a share of the price.
  function biggestLeak(o, exclude) {
    var r = compute(o), best = null, ex = ['vat'].concat(exclude || []);
    r.breakdown.forEach(function (b) { if (ex.indexOf(b.key) < 0 && (!best || b.amount > best.amount)) best = b; });
    return best ? { key: best.key, amount: best.amount, share: o.price > 0 ? best.amount / o.price : 0 } : null;
  }

  var api = { compute: compute, priceFor: priceFor, maxAdSpend: maxAdSpend, whatIf: whatIf, rankLevers: rankLevers, applyAll: applyAll, biggestLeak: biggestLeak, r2: r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashioEngine = api;
})(this);
