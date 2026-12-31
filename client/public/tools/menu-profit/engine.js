/* DASHIO Menu Profit engine — recipe costing, channel profit, menu engineering, pricing and the DASHIO reading.
   Built on the shared Profit Lens unit-economics engine (../profit-lens/engine.js, window.DashioEngine), which it never
   changes: every dish × channel becomes one Profit Lens model; its unrounded profit (profitRaw) is used everywhere.

   Owner's rule (2026-12-23): «أي خطأ يحرق المتجر بالكامل». So the engine works in two steps:
   1. readMenu(state): every value the restaurant typed is read with the kit's shared reader (DK.readTyped) and nothing else.
      A value readable two ways (1.250 = 1.25 or 1,250) is an "ask"; an empty required value is "missing"; a negative price,
      a commission over 100%, a mismatched unit… is an "err"; an ingredient that costs 0 or a unit that looks 1000× off is a
      question the restaurant confirms. Each of these is an issue naming the dish, the ingredient or channel, and the field.
   2. analyse(read): full-precision maths on the numbers as understood. Nothing is rounded before it is multiplied or summed;
      only what is shown is rounded. A dish with an open issue shows no figure; while any issue is open the menu has no
      headline total, no "all is well" line and no actions (those lines are built through DK.allClear).

   State the page keeps (values as typed: strings, or numbers the tool wrote itself):
     dish:       {id, name, price (hall menu price incl. VAT where charged), qty (dishes sold a month, all channels),
                  packaging (per dish, on channels that pack), labour (optional per dish), chPrice {chId: price}, off {chId: true},
                  ingredients:[{id, name, packPrice, packSize, packUnit, qty, unit, waste}]}  units: kg g l ml pc
     channel:    {id, kind:'dine'|'own'|'app', name, commission %, fixedFee per order, promo % (discounts you fund), payment %,
                  delivery per order (own drivers), bag (packaging per order), packaging (bool: dishes are packed),
                  items (dishes per order), share (% of dishes sold through it), uplift (% above the hall price)}
     menu:       {vatRegistered, targetFc %, targetMargin %, channels, dishes, picks {path:{raw, style}}, oks {path: signature}}
   VAT 15%: prices and purchase costs are entered as paid. A registered restaurant reclaims input VAT on food, packaging,
   commissions and fees (Profit Lens rules). A channel's menu price from an uplift is rounded to the halala, because that is
   the price the guest pays and the price list carries. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('../_kit/kit.js'), require('../profit-lens/engine.js'));
  else root.MenuEngine = factory(root.DK, root.DashioEngine);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, PL) {
  'use strict';
  var VAT = 0.15;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nm(x, lang) { if (x === null || x === undefined) return ''; if (typeof x !== 'object') return String(x); return lang === 'ur' ? (x.ur || x.en || x.ar || '') : (x[lang] || x.ar || x.en || ''); } // Urdu falls back to English, never to Arabic
  // float noise off before rounding (2.8449999999 is 2.845); only for rounding steps the page states
  function clean12(x) { return +(+x).toPrecision(12); }
  function ceilTo(x, step) { step = step || 1; if (step < 1) { var inv = Math.round(1 / step); return Math.ceil(clean12(x * inv)) / inv; } return Math.ceil(clean12(x / step)) * step; }
  function halala(x) { var s = x < 0 ? -1 : 1; return s * Math.round(clean12(Math.abs(x) * 100)) / 100; }   // half away from zero, like the page's number format
  function fix9(x) { return Math.round(x * 1e9) / 1e9; }
  function blank(v) { return v === null || v === undefined || (typeof v === 'string' && v.trim() === ''); }

  /* ---------- reading what the restaurant typed (the kit's shared reader only) ---------- */
  var UNITS = { kg: { d: 'm', f: 1000 }, g: { d: 'm', f: 1 }, l: { d: 'v', f: 1000 }, ml: { d: 'v', f: 1 }, pc: { d: 'c', f: 1 } };
  var PCT_KINDS = { pct: 1, waste: 1, uplift: 1, target: 1 };
  var DISH_F = { price: 'money', qty: 'count', packaging: 'money', labour: 'money' };
  var ING_F = { packPrice: 'money', packSize: 'size', qty: 'use', waste: 'waste' };
  var CH_F = { commission: 'pct', fixedFee: 'money', promo: 'pct', payment: 'pct', delivery: 'money', bag: 'money', items: 'size', share: 'pct', uplift: 'uplift' };
  var MENU_F = { targetFc: 'target', targetMargin: 'target' };
  /** The fields a channel of this kind has (the others count as 0 and are not shown). */
  function chFields(c) {
    var f = ['payment', 'items', 'share'];
    if (c.kind === 'app') f = f.concat(['commission', 'fixedFee', 'promo']);
    if (c.kind === 'own') f.push('delivery');
    if (c.kind !== 'dine') f.push('uplift');
    if (c.packaging) f.push('bag');
    return f;
  }
  /** One value: {value} or {empty} or {ask:{dot,comma}} or {err}. kind: money, count, size, use, pct, waste, uplift, target.
      pick = {raw, style}: the restaurant's answer for exactly this text. */
  function readValue(raw, kind, pick) {
    var out = { raw: raw }, v;
    if (blank(raw)) { out.empty = true; return out; }
    if (typeof raw === 'number') { if (!isFinite(raw)) { out.err = 'nan'; return out; } v = raw; }   // a value the tool wrote itself
    else {
      var s = String(raw), st = pick && pick.raw === s ? pick.style : undefined;
      var r = DK.readTyped(s, { integer: kind === 'count', style: st });
      if (r.empty) { out.empty = true; return out; }
      if (r.text) { out.err = 'nan'; return out; }
      var pc = !!r.pct;
      if (pc && !PCT_KINDS[kind]) { out.err = 'pctMoney'; return out; }
      if (r.ambiguous) { out.ask = { dot: pc ? fix9(r.dot * 100) : r.dot, comma: pc ? fix9(r.comma * 100) : r.comma }; return out; }
      v = pc ? fix9(r.value * 100) : r.value;
      if (r.style) out.picked = r.style;
    }
    var e = null;
    if (kind === 'uplift') { if (v <= -100) e = 'upLow'; else if (v > 1000) e = 'upHigh'; }
    else if (v < 0) e = 'neg';
    else if (kind === 'count' && !Number.isInteger(v)) e = 'whole';
    else if (kind === 'size' && v === 0) e = 'zero';
    else if (kind === 'pct' && v > 100) e = 'over100';
    else if (kind === 'waste' && v >= 100) e = 'waste100';
    else if (kind === 'target' && (v <= 0 || v >= 100)) e = 'target';
    if (e) { out.err = e; out.value = v; return out; }
    out.value = v; return out;
  }
  function dkey(d, i) { return d && d.id ? d.id : '#' + i; }
  function gkey(g, j) { return g && g.id ? g.id : '#' + j; }
  function ingSig(g) { return [g.packPrice, g.packSize, g.packUnit, g.qty, g.unit].map(function (x) { return blank(x) ? '' : String(x); }).join('|'); }
  function ingEmpty(g) { return blank(nm(g.name, 'en')) && blank(nm(g.name, 'ar')) && blank(g.packPrice) && blank(g.packSize) && blank(g.qty); }

  /** Reads the whole menu. Returns {N (numbers as understood), fields {path: reading}, issues [..], ready {total, targets}, dishOk [..], chOk}. */
  function readMenu(S) {
    var picks = S.picks || {}, oks = S.oks || {}, issues = [], fields = {}, chs = S.channels || [];
    function rd(path, raw, kind) { var r = readValue(raw, kind, picks[path]); r.path = path; r.kind = kind; fields[path] = r; return r; }
    function check(r, ctx, required) {
      if (r.ask) { issues.push(Object.assign({ type: 'ask', path: r.path, raw: r.raw, ask: r.ask }, ctx)); return false; }
      if (r.err) { issues.push(Object.assign({ type: 'err', path: r.path, err: r.err, raw: r.raw }, ctx)); return false; }
      if (r.empty && required) { issues.push(Object.assign({ type: 'missing', path: r.path }, ctx)); return false; }
      return true;
    }
    var N = { vatRegistered: !!S.vatRegistered, channels: [], dishes: [] }, chOk = true;
    chs.forEach(function (c) {
      var n = { id: c.id, kind: c.kind, name: c.name, packaging: !!c.packaging }, has = chFields(c), key = 'c:' + c.id;
      Object.keys(CH_F).forEach(function (f) {
        if (has.indexOf(f) < 0) { n[f] = f === 'items' ? 1 : 0; return; }
        var r = rd(key + '.' + f, c[f], CH_F[f]), req = f === 'share' || (f === 'commission' && c.kind === 'app');
        if (!check(r, { ch: c.id, field: f }, req)) { chOk = false; n[f] = null; return; }
        if (r.empty) { r.zeroed = f !== 'items'; n[f] = f === 'items' ? null : 0; } else n[f] = r.value;
      });
      // dishes per order spreads a per-order cost; it is needed only when the channel has one
      var perOrder = (n.fixedFee || 0) + (n.delivery || 0) + (n.bag || 0) > 0;
      if (n.items === null) {
        var ri = fields[key + '.items'];
        if (ri && ri.empty) { if (perOrder) { issues.push({ type: 'missing', path: key + '.items', ch: c.id, field: 'items' }); chOk = false; } else { n.items = 1; ri.unused = true; } }
      }
      N.channels.push(n);
    });
    var shareSum = null;
    if (chOk && N.channels.length) {
      shareSum = N.channels.reduce(function (s, c) { return s + c.share; }, 0);
      if (Math.abs(shareSum - 100) > 1e-6) { issues.push({ type: 'shares', path: 'shares', sum: shareSum, scope: 'channels' }); chOk = false; }
    }
    if (!N.channels.length) { issues.push({ type: 'noChannels', path: 'channels' }); chOk = false; }
    var dishOk = [];
    (S.dishes || []).forEach(function (d, i) {
      var dk = dkey(d, i), ok = true, n = { i: i, id: d.id, name: d.name, chPrice: {}, off: {}, ingredients: [] };
      var off = d.off || {}, avail = N.channels.filter(function (c) { return !off[c.id]; });
      N.channels.forEach(function (c) { if (off[c.id]) n.off[c.id] = true; });
      var packs = avail.some(function (c) { return c.packaging; });
      Object.keys(DISH_F).forEach(function (f) {
        var r = rd(dk + '.' + f, d[f], DISH_F[f]), req = f === 'price' || f === 'qty' || (f === 'packaging' && packs);
        if (f === 'packaging' && !packs) { n[f] = 0; r.unused = true; return; }
        if (!check(r, { dish: i, field: f }, req)) { ok = false; n[f] = null; return; }
        if (r.empty) { r.zeroed = true; n[f] = 0; } else n[f] = r.value;
        if (f === 'price' && n.price === 0) { issues.push({ type: 'err', err: 'zeroPrice', path: dk + '.price', dish: i, field: 'price' }); ok = false; n.price = null; }
      });
      Object.keys(d.chPrice || {}).forEach(function (cid) {
        if (blank(d.chPrice[cid])) return;
        var r = rd(dk + '.cp.' + cid, d.chPrice[cid], 'money');
        if (!check(r, { dish: i, ch: cid, field: 'chPrice' }, false)) { ok = false; return; }
        if (r.value > 0) n.chPrice[cid] = r.value;
      });
      if (N.channels.length && !avail.length) { issues.push({ type: 'noChannel', path: dk + '.off', dish: i }); ok = false; }
      else if (chOk && avail.length && avail.reduce(function (s, c) { return s + c.share; }, 0) <= 0) { issues.push({ type: 'noShare', path: dk + '.off', dish: i }); ok = false; }
      var rows = 0;
      (d.ingredients || []).forEach(function (g, j) {
        if (ingEmpty(g)) return;
        rows++;
        var gk = dk + '.' + gkey(g, j), gn = { j: j, id: g.id, name: g.name, packUnit: g.packUnit, unit: g.unit }, gOk = true;
        Object.keys(ING_F).forEach(function (f) {
          var r = rd(gk + '.' + f, g[f], ING_F[f]);
          if (!check(r, { dish: i, ing: j, field: f }, f !== 'waste')) { gOk = false; gn[f] = null; return; }
          if (r.empty) { r.zeroed = true; gn[f] = 0; } else gn[f] = r.value;
        });
        var pu = UNITS[g.packUnit], uu = UNITS[g.unit];
        if (!pu || !uu) { issues.push({ type: 'err', err: 'unitBad', path: gk + '.unit', dish: i, ing: j, field: 'unit' }); gOk = false; }
        else if (pu.d !== uu.d) { issues.push({ type: 'unit', path: gk + '.unit', dish: i, ing: j, field: 'unit' }); gOk = false; }
        if (gOk) {
          gn.perBase = gn.packPrice / (gn.packSize * pu.f);                       // SAR per g, ml or piece
          gn.cost = gn.perBase * gn.qty * uu.f / (1 - gn.waste / 100);
          var sig = ingSig(g), useBase = gn.qty * uu.f, packBase = gn.packSize * pu.f;
          if ((gn.packPrice === 0 || gn.qty === 0) && oks[gk + '.zero'] !== sig) { issues.push({ type: 'zero', path: gk + '.zero', sig: sig, dish: i, ing: j, field: gn.packPrice === 0 ? 'packPrice' : 'qty' }); gOk = false; }
          var sus = null;
          if (pu.d !== 'c') {
            if ((g.packUnit === 'kg' || g.packUnit === 'l') && gn.packSize >= 100) sus = { why: 'packBig', fix: { k: 'packUnit', to: g.packUnit === 'kg' ? 'g' : 'ml' } };
            else if ((g.packUnit === 'g' || g.packUnit === 'ml') && gn.packSize > 0 && gn.packSize < 1) sus = { why: 'packSmall', fix: { k: 'packUnit', to: g.packUnit === 'g' ? 'kg' : 'l' } };
            else if (useBase > 10 * packBase) sus = { why: 'useBig', fix: g.unit === 'kg' || g.unit === 'l' ? { k: 'unit', to: g.unit === 'kg' ? 'g' : 'ml' } : null };
            else if ((g.unit === 'g' || g.unit === 'ml') && (g.packUnit === 'kg' || g.packUnit === 'l') && gn.qty > 0 && gn.qty < 1) sus = { why: 'useSmall', fix: { k: 'unit', to: g.unit === 'g' ? 'kg' : 'l' } };
          }
          if (!sus && n.price > 0 && gn.cost > n.price) sus = { why: 'costly', fix: null };
          if (sus && oks[gk + '.unitcheck'] !== sig) { issues.push({ type: 'suspect', path: gk + '.unitcheck', sig: sig, why: sus.why, fix: sus.fix, dish: i, ing: j, field: 'unit', cost: gn.cost }); gOk = false; }
        }
        gn.ok = gOk; if (!gOk) ok = false;
        n.ingredients.push(gn);
      });
      if (!rows) { issues.push({ type: 'noIng', path: dk + '.ings', dish: i }); ok = false; }
      n.ok = ok && chOk; dishOk.push(n.ok);
      N.dishes.push(n);
    });
    var tOk = true;
    Object.keys(MENU_F).forEach(function (f) {
      var r = rd('m.' + f, S[f], MENU_F[f]);
      if (!check(r, { field: f, scope: 'targets' }, true)) { tOk = false; N[f] = null; } else N[f] = r.value;
    });
    var menuIssues = issues.filter(function (x) { return x.scope !== 'targets'; });
    return { N: N, fields: fields, issues: issues, shareSum: shareSum, chOk: chOk, dishOk: dishOk,
      ready: { total: !menuIssues.length && N.dishes.length > 0 && N.channels.length > 0, targets: tOk, fc: N.targetFc !== null && N.targetFc !== undefined, margin: N.targetMargin !== null && N.targetMargin !== undefined } };
  }

  /* ---------- maths on the numbers as understood (full precision) ---------- */
  function ingredientCost(g) {   // numbers already read (tests and the page's own sample)
    var pu = UNITS[g.packUnit], uu = UNITS[g.unit];
    if (!pu || !uu || pu.d !== uu.d) return { cost: null, error: 'unit' };
    if (!(g.packSize > 0)) return { cost: null, error: 'size' };
    var perBase = g.packPrice / (g.packSize * pu.f);
    return { cost: perBase * g.qty * uu.f / (1 - (g.waste || 0) / 100), perBase: perBase, error: null };
  }
  function dishCost(n) {
    var lines = n.ingredients.map(function (g) { return { j: g.j, id: g.id, name: g.name, cost: g.ok ? g.cost : null, ok: g.ok, perBase: g.perBase }; });
    var all = lines.length > 0 && lines.every(function (l) { return l.ok; });
    var food = all ? lines.reduce(function (s, l) { return s + l.cost; }, 0) : null;
    lines.forEach(function (l) { l.share = food > 0 && l.cost !== null ? l.cost / food : null; });
    var sorted = lines.filter(function (l) { return l.cost !== null; }).sort(function (a, b) { return b.cost - a.cost; });
    return { food: food, lines: lines, top: all && sorted[0] && sorted[0].cost > 0 ? sorted[0] : null, fc: food !== null && n.price > 0 ? food / n.price : null };
  }
  /** Shares of one dish's monthly sales over the channels it is sold on. */
  function dishShares(N, n) {
    var av = N.channels.filter(function (c) { return !n.off[c.id]; }), tot = av.reduce(function (s, c) { return s + c.share; }, 0), m = {};
    N.channels.forEach(function (c) { m[c.id] = n.off[c.id] || !(tot > 0) ? 0 : c.share / tot; });
    return m;
  }
  /** The price of a dish on a channel: the dish's own price there, else the hall price + the channel's uplift, to the halala. */
  function channelPrice(n, c) {
    if (n.chPrice && n.chPrice[c.id] > 0) return n.chPrice[c.id];
    return c.uplift ? halala(n.price * (1 + c.uplift / 100)) : n.price;
  }
  function model(N, n, c, food, price) {
    var ipo = c.items > 0 ? c.items : 1;
    return {
      price: price !== undefined ? price : channelPrice(n, c), vatRate: VAT, vatRegistered: !!N.vatRegistered, returnsRate: 0, returnLoss: 0,
      costs: [
        { key: 'food', kind: 'fixed', value: food, vatable: true, isProduct: true },
        { key: 'packaging', kind: 'fixed', value: c.packaging ? n.packaging : 0, vatable: true },
        { key: 'bag', kind: 'fixed', value: c.packaging ? (c.bag || 0) / ipo : 0, vatable: true },
        { key: 'labour', kind: 'fixed', value: n.labour || 0, vatable: false },
        { key: 'commission', kind: 'percent', value: (c.commission || 0) / 100, base: 'gross', vatable: true },
        { key: 'appFee', kind: 'fixed', value: (c.fixedFee || 0) / ipo, vatable: true },
        { key: 'promo', kind: 'percent', value: (c.promo || 0) / 100, base: 'net', vatable: false },
        { key: 'payment', kind: 'percent', value: (c.payment || 0) / 100, base: 'gross', vatable: true },
        { key: 'delivery', kind: 'fixed', value: (c.delivery || 0) / ipo, vatable: false }
      ]
    };
  }
  function cellAt(N, n, c, food, price) {
    var m = model(N, n, c, food, price), r = PL.compute(m), parts = {};
    r.breakdown.forEach(function (b) { parts[b.key] = b.amount; });     // display only (Profit Lens rounds these lines)
    return { id: c.id, price: m.price, profit: r.profitRaw, margin: r.margin, parts: parts };
  }
  /** profit(price) on one channel is a straight line: {slope, at0} */
  function line(N, n, c, food) { var a = PL.compute(model(N, n, c, food, 0)).profitRaw, b = PL.compute(model(N, n, c, food, 100)).profitRaw; return { slope: (b - a) / 100, at0: a }; }
  /** Exact price that earns `profit` per dish on a channel (null when the percentage fees take the whole price). */
  function priceForProfitRaw(N, n, c, food, profit) { var L = line(N, n, c, food); if (L.slope <= 1e-12) return null; var p = (profit - L.at0) / L.slope; return p > 0 ? p : 0; }
  /** The lowest price, in halalas, that does not lose money. */
  function breakEven(N, n, c, food) { var p = priceForProfitRaw(N, n, c, food, 0); if (p === null) return null; var h = ceilTo(p, 0.01); return cellAt(N, n, c, food, h).profit < -1e-9 ? halala(h + 0.01) : h; }
  /** Exact price for a target margin (share of the price the guest pays). */
  function priceForMarginRaw(N, n, c, food, tPct) { return PL.priceFor(model(N, n, c, food), tPct / 100, true); }

  function analyseDish(N, n, ok) {
    var cost = dishCost(n), sh = dishShares(N, n), cells = null, monthly = null, revenue = null;
    if (ok) {
      monthly = 0; revenue = 0;
      cells = N.channels.map(function (c) {
        if (n.off[c.id]) return { id: c.id, off: true, qty: 0, monthly: 0, profit: null, price: null };
        var r = cellAt(N, n, c, cost.food);
        r.qty = n.qty * sh[c.id]; r.monthly = r.profit * r.qty; monthly += r.monthly; revenue += r.price * r.qty;
        return r;
      });
    }
    var k = N.vatRegistered ? 1 / (1 + VAT) : 1, dine = N.channels.filter(function (c) { return c.kind === 'dine'; })[0];
    var dc = cells && dine ? cells[N.channels.indexOf(dine)] : null;
    return { i: n.i, id: n.id, name: n.name, ok: ok, price: n.price, qty: n.qty, cost: cost, cells: cells, monthly: monthly, revenue: revenue, shares: sh,
      unitProfit: ok && n.qty > 0 ? monthly / n.qty : null, kitchenMargin: ok ? (n.price - cost.food) * k : null, dineProfit: dc && !dc.off ? dc.profit : null };
  }
  /** Everything the page shows. Totals, losses and engineering only when every input was read (R.ready.total). */
  function analyse(R) {
    var N = R.N, chs = N.channels, dine = chs.filter(function (c) { return c.kind === 'dine'; })[0] || null;
    var dishes = N.dishes.map(function (n, i) { return analyseDish(N, n, R.dishOk[i]); });
    var perCh = {}; chs.forEach(function (c) { perCh[c.id] = { monthly: 0, qty: 0, revenue: 0 }; });
    var losses = [];
    dishes.forEach(function (x) {
      if (!x.ok) return;
      x.cells.forEach(function (c, ci) {
        if (c.off) return;
        perCh[c.id].monthly += c.monthly; perCh[c.id].qty += c.qty; perCh[c.id].revenue += c.price * c.qty;
        if (c.profit < 0 && halala(c.profit) <= -0.01) losses.push({ dish: x.i, ch: c.id, kind: chs[ci].kind, perDish: c.profit, monthly: c.monthly, qty: c.qty });
      });
    });
    losses.sort(function (a, b) { return a.monthly - b.monthly || a.perDish - b.perDish; });
    var total = null, fcAvg = null;
    if (R.ready.total) {
      total = { monthly: 0, revenue: 0, food: 0, qty: 0 };
      var fw = 0, fs = 0;
      dishes.forEach(function (x) { total.monthly += x.monthly; total.revenue += x.revenue; total.food += x.cost.food * x.qty; total.qty += x.qty; if (x.cost.fc !== null) { fs += x.cost.fc * x.price * x.qty; fw += x.price * x.qty; } });
      fcAvg = fw > 0 ? fs / fw : null;
    }
    return { dishes: dishes, channels: chs, perCh: R.ready.total ? perCh : null, perChSoFar: perCh, total: total, fcAvg: fcAvg, losses: losses, dine: dine, ready: R.ready };
  }

  /* ---------- menu engineering (popularity × margin) ---------- */
  function engineering(A, measure) {
    if (!A.ready.total) return { points: [], popT: 0, marT: 0, ready: false };
    var list = A.dishes.filter(function (x) { return x.qty > 0; }), n = list.length, q = list.reduce(function (s, x) { return s + x.qty; }, 0);
    if (!n || !q) return { points: [], popT: 0, marT: 0, ready: true };
    var key = measure === 'kitchen' ? 'kitchenMargin' : 'unitProfit';
    var marT = list.reduce(function (s, x) { return s + x[key] * x.qty; }, 0) / q, popT = 0.7 / n;
    var points = list.map(function (x) {
      var mix = x.qty / q, m = x[key], hiP = mix >= popT, hiM = m >= marT;
      return { i: x.i, mix: mix, margin: m, cls: hiP ? (hiM ? 'star' : 'workhorse') : (hiM ? 'puzzle' : 'dead'), losing: x.cells.some(function (c) { return !c.off && c.profit < 0 && halala(c.profit) <= -0.01; }) };
    });
    return { points: points, popT: popT, marT: marT, ready: true };
  }

  /* ---------- the restaurant's state after a change (for actions, applied on the typed state) ---------- */
  function applyAction(S, a) {
    var m = clone(S), d = m.dishes[a.dish]; if (!d) return m;
    if (a.type === 'chPrice') { d.chPrice = d.chPrice || {}; d.chPrice[a.ch] = a.to; }
    else if (a.type === 'price') d.price = a.to;
    else if (a.type === 'ing') { var g = d.ingredients[a.ing]; if (g) g.packPrice = a.to; }
    return m;
  }
  /** Monthly profit of one dish after a change of its numbers (other dishes do not move: the gain is that dish's change). */
  function dishMonthlyWith(N, n, change) {
    var c = clone(n); change(c);
    if (change.ing !== undefined) { var g = c.ingredients.filter(function (x) { return x.j === change.ing; })[0]; if (g) g.cost = g.packPrice / (g.packSize * UNITS[g.packUnit].f) * g.qty * UNITS[g.unit].f / (1 - g.waste / 100); }
    return analyseDish(N, c, true).monthly;
  }
  function candidates(R, A) {
    if (!R.ready.total || !R.ready.targets) return [];
    var N = R.N, out = [], tFc = N.targetFc / 100, tm = N.targetMargin / 100;
    A.dishes.forEach(function (x) {
      var n = N.dishes[x.i]; if (!x.qty) return;
      // 1. a delivery channel below the target margin: the price for the target margin, at most +30% on today's price
      //    (app menus rarely carry more), never below break-even; the action states the margin it reaches
      A.channels.forEach(function (c, ci) {
        var cell = x.cells[ci]; if (c.kind === 'dine' || cell.off || cell.qty <= 0 || cell.margin >= tm) return;
        var want = priceForMarginRaw(N, n, c, x.cost.food, N.targetMargin), be = breakEven(N, n, c, x.cost.food); if (want === null || be === null) return;
        var to = Math.max(Math.min(ceilTo(want, 1), ceilTo(cell.price * 1.3, 1)), ceilTo(be, 1));
        if (!(to > cell.price)) return;
        var after = cellAt(N, n, c, x.cost.food, to);
        var a = { type: 'chPrice', dish: x.i, ch: c.id, from: cell.price, to: to, breakEven: be, losing: cell.profit < 0, perDish: cell.profit, marginAfter: after.margin, profitAfter: after.profit, full: to >= ceilTo(want, 1) };
        var f = function (m) { m.chPrice[c.id] = to; }; a.gain = dishMonthlyWith(N, n, f) - x.monthly;
        if (a.gain > 0.5) out.push(a);
      });
      // 2. hall price for the target food cost (at most +15%)
      if (x.cost.fc !== null && x.cost.fc > tFc + 0.03) {
        var to2 = Math.min(ceilTo(x.cost.food / tFc, 1), ceilTo(x.price * 1.15, 1));
        if (to2 > x.price) { var a2 = { type: 'price', dish: x.i, from: x.price, to: to2, fcAfter: x.cost.food / to2 }; a2.gain = dishMonthlyWith(N, n, function (m) { m.price = to2; }) - x.monthly; if (a2.gain > 0.5) out.push(a2); }
      }
      // 3. the ingredient that drives the cost, bought 10% cheaper
      if (x.cost.top && x.cost.top.share >= 0.3) {
        var g = n.ingredients.filter(function (y) { return y.j === x.cost.top.j; })[0], to3 = g.packPrice * 0.9;
        var ch3 = function (m) { m.ingredients.forEach(function (y) { if (y.j === g.j) y.packPrice = to3; }); }; ch3.ing = g.j;
        var a3 = { type: 'ing', dish: x.i, ing: g.j, factor: 0.9, from: g.packPrice, to: to3, share: x.cost.top.share, saving: x.cost.top.cost * 0.1 };
        a3.gain = dishMonthlyWith(N, n, ch3) - x.monthly; if (a3.gain > 0.5) out.push(a3);
      }
    });
    return out.sort(function (a, b) { return b.gain - a.gain; });
  }
  /** Best actions, one per dish, at most two of the same lever, and the monthly profit after all of them. */
  function topActions(S, R, A, k, cands) {
    k = k || 3;
    if (!R.ready.total || !R.ready.targets) return { actions: [], before: A.total ? A.total.monthly : null, after: null, gain: 0, menu: S };
    var picked = [], used = {}, types = {}, all = cands || candidates(R, A);
    all.forEach(function (a) { if (picked.length < k && !used[a.dish] && (types[a.type] || 0) < 2) { picked.push(a); used[a.dish] = 1; types[a.type] = (types[a.type] || 0) + 1; } });
    all.forEach(function (a) { if (picked.length < k && !used[a.dish]) { picked.push(a); used[a.dish] = 1; } });
    picked.sort(function (a, b) { return b.gain - a.gain; });
    var after = S; picked.forEach(function (a) { after = applyAction(after, a); });
    var gain = picked.reduce(function (s, a) { return s + a.gain; }, 0);       // one action per dish: the gains add up exactly
    return { actions: picked, before: A.total.monthly, after: A.total.monthly + gain, gain: gain, menu: after };
  }

  /* ---------- one channel's price level: the single calculation behind every statement about it ---------- */
  /** Prices of a channel raised x% from today's (a dish's own channel price × (1+x); the others: hall × the new uplift, to the halala). */
  function raisedUplift(c, x) { return fix9(((1 + (c.uplift || 0) / 100) * (1 + x / 100) - 1) * 100); }
  function raisedPrice(n, c, x) { if (n.chPrice && n.chPrice[c.id] > 0) return halala(n.chPrice[c.id] * (1 + x / 100)); var u = raisedUplift(c, x); return u ? halala(n.price * (1 + u / 100)) : n.price; }
  // profit per dish is a straight line in the price (Profit Lens model, no returns): each dish's line is computed once per channel
  function channelLines(N, A, c) {
    var ci = N.channels.indexOf(c), out = [];
    A.dishes.forEach(function (d) { var cell = d.cells[ci]; if (cell.off || !(cell.qty > 0)) return; var n = N.dishes[d.i]; out.push({ n: n, qty: cell.qty, L: line(N, n, c, d.cost.food) }); });
    return out;
  }
  function channelAt(N, A, c, x, lines) {
    var p = { monthly: 0, qty: 0, revenue: 0 };
    (lines || channelLines(N, A, c)).forEach(function (e) {
      var price = raisedPrice(e.n, c, x), profit = e.L.slope * price + e.L.at0;
      p.monthly += profit * e.qty; p.qty += e.qty; p.revenue += price * e.qty;
    });
    return p;
  }
  /** {now:{perDish, margin}, hall perDish, margin: smallest whole % raise from today's prices that reaches the target margin
      (0 = already there, null = no raise up to 300% does), hall: the same to earn per dish what the hall earns}. */
  function channelAdvice(R, A, chId) {
    if (!R.ready.total) return null;
    var N = R.N, c = N.channels.filter(function (x) { return x.id === chId; })[0]; if (!c || c.kind === 'dine') return null;
    var now = A.perCh[chId]; if (!(now.qty > 0)) return { ch: chId, sold: false };
    var hallP = A.dine && A.perCh[A.dine.id].qty > 0 ? A.perCh[A.dine.id].monthly / A.perCh[A.dine.id].qty : null;
    var tm = R.ready.targets ? N.targetMargin / 100 : null;
    var lines = channelLines(N, A, c), at = function (x) { return channelAt(N, A, c, x, lines); };
    function search(ok) { if (ok(at(0))) return 0; if (!ok(at(300))) return null; var lo = 0, hi = 300; while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (ok(at(mid))) hi = mid; else lo = mid; } return hi; }
    var adv = { ch: chId, sold: true, perDish: now.monthly / now.qty, margin: now.revenue > 0 ? now.monthly / now.revenue : null, hallPerDish: hallP, target: tm };
    adv.toMargin = tm === null ? undefined : search(function (p) { return p.monthly >= tm * p.revenue - 1e-9; });
    adv.toHall = hallP === null ? undefined : search(function (p) { return p.monthly / p.qty >= hallP - 1e-9; });
    adv.uplift = function (x) { return raisedUplift(c, x); };
    return adv;
  }
  /** Writes "raise channel chId x% from today's prices" into the typed state. */
  function applyRaise(S, chId, x) {
    var m = clone(S), c = m.channels.filter(function (y) { return y.id === chId; })[0]; if (!c) return m;
    var R = readMenu(S), cn = R.N.channels.filter(function (y) { return y.id === chId; })[0];
    m.dishes.forEach(function (d, i) { var n = R.N.dishes[i]; if (n && n.chPrice[chId] > 0) d.chPrice[chId] = halala(n.chPrice[chId] * (1 + x / 100)); });
    c.uplift = raisedUplift(cn, x);
    return m;
  }
  /** The price list per channel: [{dish, prices {chId: price|null (not sold there)}}]. */
  function priceList(R) {
    return R.N.dishes.map(function (n, i) { var p = {}; R.N.channels.forEach(function (c) { p[c.id] = n.off[c.id] || !R.dishOk[i] ? null : channelPrice(n, c); }); return { i: i, name: n.name, ok: R.dishOk[i], prices: p }; });
  }
  /** The same ingredient (same name, pack size and unit) bought at different prices in different dishes. */
  function priceBook(S) {
    var by = {};
    (S.dishes || []).forEach(function (d, i) {
      (d.ingredients || []).forEach(function (g, j) {
        if (ingEmpty(g)) return;
        var key = DK.nameKey(nm(g.name, 'en') || nm(g.name, 'ar')) + '|' + String(g.packSize) + '|' + g.packUnit;
        (by[key] = by[key] || { key: key, name: g.name, packSize: g.packSize, packUnit: g.packUnit, uses: [] }).uses.push({ dish: i, ing: j, packPrice: g.packPrice });
      });
    });
    return Object.keys(by).map(function (k) { var e = by[k]; e.prices = e.uses.map(function (u) { return String(u.packPrice); }).filter(function (v, x, a) { return a.indexOf(v) === x; }); return e; });
  }

  /* ---------- the DASHIO reading ---------- */
  // the kit's number format (en-US digits and groups, same rounding as DK.fmt), with the formatter kept instead of rebuilt per number
  var NF = {};
  function fmt(n, dec) { if (n === null || n === undefined || !isFinite(n)) return '—'; var d = dec === undefined ? (Math.abs(n) >= 1000 ? 0 : (Math.round(n) === n ? 0 : 2)) : dec; return (NF[d] || (NF[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(n); }
  /** Money as shown: rounded only here (to the halala, or to the riyal with dec 0). */
  function money(lang, n, dec) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    // a whole-riyal figure under half a riyal that is not zero shows its halalas, so a small loss or gain never reads as 0 (quality, 2026-12-25: «يخسر 0»)
    if (dec === 0 && Math.round(clean12(Math.abs(n))) === 0 && halala(n) !== 0) dec = undefined;
    var v = dec === 0 ? (n < 0 ? -1 : 1) * Math.round(clean12(Math.abs(n))) : halala(n), d = dec !== undefined ? dec : (Number.isInteger(v) ? 0 : 2), neg = v < 0, s = fmt(Math.abs(v), d);
    if (lang === 'ur') return iso((neg ? '−' : '') + 'SAR\u00A0' + s);
    return lang === 'en' ? (neg ? '−' : '') + 'SAR\u00A0' + s : (neg ? '\u2066−' + s + '\u2069' : s) + '\u00A0ر.س'; // no-break space keeps the currency with its number; the isolate keeps the minus left of the number in RTL
  }
  // Urdu writes amounts the way Gulf invoices do ("SAR 1,250"); a left-to-right isolate keeps "−SAR 2.84" and "+SAR 120" in order inside right-to-left text
  function iso(s) { return '\u2066' + s + '\u2069'; }
  function plus(lang, s) { return lang === 'ur' ? iso('+' + s) : '+' + s; }
  function pct(x, dec) { if (x === null || x === undefined || !isFinite(x)) return '—'; var v = clean12(x * 100), d = dec === undefined ? 0 : dec, s = fmt(Math.abs(v), d) + '%'; return Math.round(clean12(v * Math.pow(10, d))) < 0 ? '\u2066−' + s + '\u2069' : s; }
  /** A number as the restaurant would write it, with the decimals it has (up to 6): 1.25, 1,250, 12.5. */
  function plain(v) { if (v === null || v === undefined || !isFinite(v)) return '—'; var s = String(clean12(v)), d = s.indexOf('.') >= 0 ? Math.min(s.split('.')[1].length, 6) : 0; return fmt(v, d); }
  // Arabic counted nouns: 1 one, 2 dual, 3–10 plural, 11+ singular accusative
  function arCount(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : n <= 10 ? n + ' ' + few : n + ' ' + many; }
  function q(lang, s) { return lang === 'ar' ? '«' + s + '»' : '“' + s + '”'; }
  /* The period the sales were typed for (S.period: 'month', the default, or 'week'). Every total is the typed quantities times the
     profit per dish, so it covers the same period; with week sales the words say week (quality 2026-12-25: a week's total read «شهرياً»). */
  function weekly(lang, s) {
    if (typeof s !== 'string') return s;
    if (lang === 'en') return s.replace(/\ba month\b/g, 'a week').replace(/\bper month\b/g, 'per week').replace(/\beach month\b/g, 'each week').replace(/\bMonthly\b/g, 'Weekly').replace(/\bmonthly\b/g, 'weekly');
    if (lang === 'ur') return s.replace(/ماہانہ/g, 'ہفتہ وار');
    return s.replace(/شهرياً/g, 'أسبوعياً').replace(/الشهرية/g, 'الأسبوعية').replace(/الشهري/g, 'الأسبوعي').replace(/طبق\/شهر/g, 'طبق/أسبوع');
  }
  var NOT_PERIOD = { fcA: 1 }; // advice about checking supplier prices monthly stays monthly
  var WEEK_TXT = {};
  function txtFor(lang, S) {
    var T = TXT[lang] || TXT.ar, L = TXT[lang] ? lang : 'ar';
    if (!S || S.period !== 'week') return T;
    if (WEEK_TXT[L]) return WEEK_TXT[L];
    var wrap = function (o) {
      var w = {};
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        w[k] = NOT_PERIOD[k] ? v : typeof v === 'function' ? function () { return weekly(L, v.apply(null, arguments)); } : typeof v === 'string' ? weekly(L, v) : v && typeof v === 'object' ? wrap(v) : v;
      });
      return w;
    };
    return (WEEK_TXT[L] = wrap(T));
  }
  /** Where a menu's losses are: 'delivery' (own delivery or apps only), 'dine' (the dining room only) or 'both'. Every sentence and heading
      that names a channel for a loss reads it from here, so none can disagree with another (critic 2026-12-26). */
  function lossWhere(losses) {
    var ls = losses || [], dine = ls.filter(function (l) { return l.kind === 'dine'; }).length;
    return !ls.length || !dine ? 'delivery' : dine === ls.length ? 'dine' : 'both';
  }
  var TXT = {
    ar: {
      empty: 'اكتب اسم الطبق وسعره ومكوّناته، وستظهر القراءة هنا فوراً.',
      sum: function (monthly) { return 'المنيو يربح ' + monthly + ' شهرياً على الكميات المدخلة'; },
      sumLoss: function (n, m, w, c) { return '، و' + n + ' ' + (c === 1 ? 'يخسر' : c === 2 ? 'يخسران' : 'تخسر') + ' ' + (w === 'dine' ? 'في الصالة' : w === 'both' ? 'في الصالة وعلى التوصيل' : 'على قنوات التوصيل') + ' بمجموع ' + m + ' شهرياً'; },
      sumOk: function (inputs) { return DK.allClear(inputs, '، ولا يوجد طبق يخسر على أي قناة'); },
      sumGain: function (after, g) { return '. أفضل 3 خطوات ترفعه إلى ' + after + ' (+' + g + ').'; },
      dishes: function (n) { return arCount(n, 'طبق واحد', 'طبقان', 'أطباق', 'طبقاً'); },
      lossT: function (n, w) { var on = w === 'dine' ? 'في الصالة' : w === 'both' ? 'في الصالة وعلى التوصيل' : 'على قنوات التوصيل'; return n === 1 ? (w === 'dine' ? 'طبق يخسر في كل طلب في الصالة' : 'طبق يخسر في كل طلب على التوصيل') : arCount(n, '', 'حالتا خسارة', 'حالات خسارة', 'حالة خسارة') + ' ' + on; },
      lossB: function (items, rest) { return '• ' + items.join('.\n• ') + '.' + (rest ? '\n• و' + arCount(rest, 'حالة أخرى', 'حالتان أخريان', 'حالات أخرى', 'حالة أخرى') + '.' : ''); },
      lossI: function (dish, ch, per, mon) { return q('ar', dish) + ' يخسر ' + per + ' مع كل طبق على ' + q('ar', ch) + ' (' + mon + ' شهرياً)'; },
      lossA: function (dish, ch, from, to, gain, m) { return 'ارفع سعر ' + q('ar', dish) + ' على ' + q('ar', ch) + ' من ' + from + ' إلى ' + to + ' ⇠ +' + gain + ' شهرياً، وهامشه عندها ' + m + '.'; },
      soFar: function (n, all) { return 'من الأطباق المكتملة فقط (' + n + ' من ' + all + '):'; },
      okT: function (inputs) { return DK.allClear(inputs, 'لا يوجد طبق يخسر على أي قناة'); },
      okB: function (dish, ch, p) { return 'أضعف ربح عندك ' + p + ' للطبق في ' + q('ar', dish) + ' على ' + q('ar', ch) + '.'; },
      okA: 'راجع النسب كلما تغيّر عقد التطبيق أو أسعار المورد.',
      gapT: function (ch, g) { return 'الطبق على ' + q('ar', ch) + ' يربح أقل من الصالة بـ ' + g; },
      gapB: function (hall, app, ch, h) { return 'متوسط ربح الطبق في الصالة ' + hall + '، وعلى ' + q('ar', ch) + ' ' + app + ' بعد العمولة والخصم والتغليف' + (h === null ? '، ولا تكفي زيادة حتى 300% ليربح مثل الصالة.' : h > 0 ? '. ليربح الطبق عليه مثل الصالة تحتاج أسعاره زيادة ' + h + '% عن أسعاره اليوم.' : '.'); },
      gapA: function (u, ch, now, tm) { return u === null ? 'نسب ' + q('ar', ch) + ' لا تترك هامش ' + tm + ' بأي زيادة حتى 300%؛ راجع العقد أو أوقف الأطباق الخاسرة عليه.' : u === 0 ? 'هامش ' + q('ar', ch) + ' اليوم ' + now + '، وهو عند هدفك ' + tm + ' أو فوقه؛ أي زيادة في أسعاره اختيارك.' : 'ارفع أسعار ' + q('ar', ch) + ' ' + u + '% عن أسعاره اليوم ليصل هامشه من ' + now + ' إلى ' + tm + '.'; },
      drvT: function (ing, dish, s) { return q('ar', ing) + ' = ' + s + ' من تكلفة ' + q('ar', dish); },
      drvB: function (fc, food, price) { return 'تكلفة الطعام ' + food + ' من سعر ' + price + '، أي ' + fc + ' من السعر.'; },
      drvA: function (gain) { return 'خفّض سعر شرائه أو حصته 10% ⇠ ' + gain + ' شهرياً.'; },
      engT: function (puz, dead) { return (puz ? q('ar', puz) + ' لغز يستحق الإبراز' : '') + (puz && dead ? '، و' : '') + (dead ? q('ar', dead) + ' عبء على المنيو' : ''); },
      engB: function (puz, dead) {
        return (puz ? q('ar', puz.n) + ' يربح ' + puz.m + ' للطبق لكنه ' + puz.mix + ' فقط من المبيعات' : '') + (puz && dead ? '. ' : '') +
          (dead ? q('ar', dead.n) + ' قليل المبيعات (' + dead.mix + ') وربحه ' + dead.m + ' للطبق' : '') + '.';
      },
      engA: function (puz, dead) { return (puz ? 'ضع ' + q('ar', puz) + ' في أعلى المنيو أو في عرض مع طبق نجم' : '') + (puz && dead ? '، و' : '') + (dead ? 'أعد صياغة ' + q('ar', dead) + ' أو احذفه' : '') + '.'; },
      topT: function (g) { return 'أفضل 3 خطوات: +' + g + ' شهرياً'; },
      topB: function (lines) { return lines.join('\n'); },
      topA: 'اضغط «طبّق الخطوات» لترى المنيو بعدها، ويمكنك التراجع. (بافتراض ثبات الكميات)',
      act: {
        chPrice: function (a, dish, ch) { return 'سعر ' + q('ar', dish) + ' على ' + q('ar', ch) + ' ' + a.fromS + ' ⇠ ' + a.toS + ' (هامش ' + a.mS + ')'; },
        price: function (a, dish) { return 'سعر ' + q('ar', dish) + ' ' + a.fromS + ' ⇠ ' + a.toS + ' (تكلفة الطعام ' + a.fcS + ')'; },
        ing: function (a, dish, ing) { return q('ar', ing) + ' في ' + q('ar', dish) + ' أرخص 10%: العبوة ' + a.fromS + ' ⇠ ' + a.toS; }
      },
      fcT: function (fc) { return 'متوسط تكلفة الطعام ' + fc; },
      fcB: function (fc, t, n) { return 'المتوسط المرجّح بالمبيعات ' + fc + ' مقابل هدفك ' + t + '، و' + n + ' فوق الهدف بأكثر من 3 نقاط.'; },
      fcOk: function (fc, t, inputs) { return DK.allClear(inputs, 'المتوسط المرجّح بالمبيعات ' + fc + ' مقابل هدفك ' + t + '، وكل الأطباق ضمن 3 نقاط من الهدف.'); },
      fcA: function (dish, to, fc) { return dish ? 'ابدأ بـ ' + q('ar', dish) + ': سعر ' + to + ' يجعل تكلفته ' + fc + '.' : 'حافظ على الأوزان الحالية وراقب أسعار الموردين شهرياً.'; },
      driftT: function (ing) { return q('ar', ing) + ' بسعرين مختلفين في وصفاتك'; },
      driftB: function (list) { return list.join('\n'); },
      driftI: function (dish, price) { return '• في ' + q('ar', dish) + ': العبوة ' + price; },
      driftA: 'إن كان السعر الجديد هو الصحيح، حدّثه مرة واحدة في «أسعار الموردين» فيتغيّر في كل الأطباق.',
      tgtT: 'اكتب هدف تكلفة الطعام وهدف الهامش',
      tgtB: function (list) { return list.join('\n'); },
      tgtA: 'بعدها تظهر الأسعار المقترحة وأفضل 3 خطوات.', tgtMT: 'اكتب هدف الهامش لترى خطوات أكثر',
      tgtMA: 'هدف تكلفة الطعام يكفي لأسعار الصالة. هدف الهامش يضيف أسعار التطبيقات المقترحة وأفضل 3 خطوات.',
      gapsSum: function (n, first) { return 'لا أعطي ربح المنيو ولا حكماً عليه بعد: ' + arCount(n, 'بيان واحد يحتاج', 'بيانان يحتاجان', 'بيانات تحتاج', 'بياناً يحتاج') + ' إكمالاً أو تأكيداً، أولها ' + first + '.'; },
      gapsT: function (n) { return arCount(n, 'بيان واحد ناقص أو يحتاج تأكيداً', 'بيانان ناقصان أو يحتاجان تأكيداً', 'بيانات ناقصة أو تحتاج تأكيداً', 'بياناً ناقصاً أو يحتاج تأكيداً'); },
      gapsB: function (items, rest) { return '• ' + items.join('\n• ') + (rest ? '\n• و' + rest + ' غيرها.' : ''); },
      gapsA: 'لن يظهر مجموع الربح ولا الخطوات قبل إكمالها. كل بيان معلَّم في مكانه بالأحمر.',
      sep: ' › ', dishN: function (k) { return 'الطبق ' + k; }, ingN: function (k) { return 'المكوّن ' + k; }, chN: function (k) { return 'القناة ' + k; },
      F: { price: 'سعر الصالة', qty: 'المبيعات الشهرية', packaging: 'التغليف', labour: 'العمالة', packPrice: 'سعر العبوة', packSize: 'حجم العبوة', use: 'الكمية في الطبق', waste: 'الهدر', unit: 'الوحدة',
        commission: 'العمولة', fixedFee: 'الرسم الثابت', promo: 'الخصومات', payment: 'رسوم الدفع', delivery: 'التوصيل', bag: 'تغليف الطلب', items: 'أطباق في الطلب', share: 'الحصة من المبيعات', uplift: 'زيادة السعر', chPrice: 'السعر على القناة',
        targetFc: 'هدف تكلفة الطعام', targetMargin: 'هدف الهامش', channels: 'القنوات' },
      P: { missing: 'فارغ', ask: function (raw, a, b) { return '«' + raw + '» تُقرأ ' + a + ' أو ' + b + '، اختر ما تقصد'; }, unit: 'وحدة الاستخدام لا تتوافق مع وحدة العبوة',
        zero: 'تكلفته صفر، أكّد أنه بلا تكلفة', shares: function (s) { return 'حصص القنوات مجموعها ' + s + ' وليس 100%'; }, noIng: 'بلا مكوّنات', noChannel: 'غير معروض في أي قناة', noShare: 'قنواته كلها حصتها صفر', noChannels: 'لا توجد قنوات بيع',
        sus: { packBig: 'حجم عبوة كبير جداً لهذه الوحدة (فرق ×1000؟)', packSmall: 'حجم عبوة صغير جداً لهذه الوحدة (فرق ×1000؟)', useBig: 'الكمية في الطبق أكبر من 10 عبوات (فرق ×1000؟)', useSmall: 'أقل من 1 بهذه الوحدة (فرق ×1000؟)', costly: 'تكلفته في الطبق أعلى من سعر الطبق كله' } },
      E: { nan: 'ليس رقماً', neg: 'لا يقبل رقماً سالباً', pctMoney: 'مبلغ وليس نسبة، احذف %', whole: 'عدد الأطباق يكون عدداً صحيحاً', zero: 'لا يكون صفراً', over100: 'أكبر من 100%', waste100: 'الهدر أقل من 100%', upLow: 'لا ينقص السعر 100% أو أكثر', upHigh: 'أكبر من 1000%', target: 'بين 0 و100%', zeroPrice: 'السعر صفر', unitBad: 'وحدة غير معروفة' }
    },
    en: {
      empty: 'Type the dish, its price and its ingredients; the reading appears here at once.',
      sum: function (monthly) { return 'The menu makes ' + monthly + ' a month on the quantities entered'; },
      sumLoss: function (n, m, w) { return '; ' + n + ' lose money ' + (w === 'dine' ? 'in the dining room' : w === 'both' ? 'in the dining room and on delivery' : 'on delivery channels') + ', ' + m + ' a month in total'; },
      sumOk: function (inputs) { return DK.allClear(inputs, ', and no dish loses money on any channel'); },
      sumGain: function (after, g) { return '. The top 3 actions lift it to ' + after + ' (+' + g + ').'; },
      dishes: function (n) { return n === 1 ? 'one dish' : n + ' dishes'; },
      lossT: function (n, w) { return n === 1 ? (w === 'dine' ? 'One dish loses money on every dining-room order' : 'One dish loses money on every delivery order') : n + ' dish-and-channel pairs lose money ' + (w === 'dine' ? 'in the dining room' : w === 'both' ? 'in the dining room and on delivery' : 'on delivery'); },
      lossB: function (items, rest) { return '• ' + items.join('.\n• ') + '.' + (rest ? '\n• And ' + rest + ' more.' : ''); },
      lossI: function (dish, ch, per, mon) { return q('en', dish) + ' loses ' + per + ' per dish on ' + q('en', ch) + ' (' + mon + ' a month)'; },
      lossA: function (dish, ch, from, to, gain, m) { return 'Raise ' + q('en', dish) + ' on ' + q('en', ch) + ' from ' + from + ' to ' + to + ' → +' + gain + ' a month, a ' + m + ' margin there.'; },
      soFar: function (n, all) { return 'Among the complete dishes only (' + n + ' of ' + all + '):'; },
      okT: function (inputs) { return DK.allClear(inputs, 'No dish loses money on any channel'); },
      okB: function (dish, ch, p) { return 'Your thinnest profit is ' + p + ' per dish on ' + q('en', dish) + ' via ' + q('en', ch) + '.'; },
      okA: 'Recheck the rates whenever the app contract or supplier prices change.',
      gapT: function (ch, g) { return 'A dish on ' + q('en', ch) + ' earns ' + g + ' less than in the hall'; },
      gapB: function (hall, app, ch, h) { return 'Average profit per dish is ' + hall + ' in the hall and ' + app + ' on ' + q('en', ch) + ' after commission, discounts and packaging' + (h === null ? '; no raise up to 300% makes it earn what the hall earns.' : h > 0 ? '. Earning what the hall earns would take its prices ' + h + '% above today’s.' : '.'); },
      gapA: function (u, ch, now, tm) { return u === null ? q('en', ch) + '’s rates leave no ' + tm + ' margin at any raise up to 300%; renegotiate or pause the losing dishes there.' : u === 0 ? q('en', ch) + '’s margin is ' + now + ' today, at or above your ' + tm + ' target; raising its prices is your choice.' : 'Raise ' + q('en', ch) + '’s prices ' + u + '% above today’s to bring its margin from ' + now + ' to ' + tm + '.'; },
      drvT: function (ing, dish, s) { return q('en', ing) + ' is ' + s + ' of the cost of ' + q('en', dish); },
      drvB: function (fc, food, price) { return 'Food cost is ' + food + ' on a ' + price + ' price, ' + fc + ' of the price.'; },
      drvA: function (gain) { return 'Buy it or portion it 10% cheaper → ' + gain + ' a month.'; },
      engT: function (puz, dead) { return (puz ? q('en', puz) + ' is a puzzle worth pushing' : '') + (puz && dead ? '; ' : '') + (dead ? q('en', dead) + ' is dead weight' : ''); },
      engB: function (puz, dead) {
        return (puz ? q('en', puz.n) + ' earns ' + puz.m + ' per dish but is only ' + puz.mix + ' of sales' : '') + (puz && dead ? '. ' : '') +
          (dead ? q('en', dead.n) + ' sells little (' + dead.mix + ') and earns ' + dead.m + ' per dish' : '') + '.';
      },
      engA: function (puz, dead) { return (puz ? 'Move ' + q('en', puz) + ' to the top of the menu or bundle it with a star' : '') + (puz && dead ? '; ' : '') + (dead ? 'rework or drop ' + q('en', dead) : '') + '.'; },
      topT: function (g) { return 'Top 3 actions: +' + g + ' a month'; },
      topB: function (lines) { return lines.join('\n'); },
      topA: 'Press “Apply the actions” to see the menu after them; you can undo. (Assumes the same quantities.)',
      act: {
        chPrice: function (a, dish, ch) { return q('en', dish) + ' on ' + q('en', ch) + ' ' + a.fromS + ' → ' + a.toS + ' (' + a.mS + ' margin)'; },
        price: function (a, dish) { return q('en', dish) + ' price ' + a.fromS + ' → ' + a.toS + ' (food cost ' + a.fcS + ')'; },
        ing: function (a, dish, ing) { return q('en', ing) + ' in ' + q('en', dish) + ' 10% cheaper: pack ' + a.fromS + ' → ' + a.toS; }
      },
      fcT: function (fc) { return 'Average food cost ' + fc; },
      fcB: function (fc, t, n) { return 'Sales-weighted average ' + fc + ' against your ' + t + ' target; ' + n + ' sit more than 3 points above it.'; },
      fcOk: function (fc, t, inputs) { return DK.allClear(inputs, 'Sales-weighted average ' + fc + ' against your ' + t + ' target; every dish is within 3 points of it.'); },
      fcA: function (dish, to, fc) { return dish ? 'Start with ' + q('en', dish) + ': a ' + to + ' price brings it to ' + fc + '.' : 'Keep the current portions and check supplier prices monthly.'; },
      driftT: function (ing) { return q('en', ing) + ' has two different prices in your recipes'; },
      driftB: function (list) { return list.join('\n'); },
      driftI: function (dish, price) { return '• In ' + q('en', dish) + ': pack ' + price; },
      driftA: 'If the new price is right, update it once in “Supplier prices” and every dish changes.',
      tgtT: 'Type your target food cost and target margin',
      tgtB: function (list) { return list.join('\n'); },
      tgtA: 'Then the suggested prices and the top 3 actions appear.', tgtMT: 'Type your target margin to see more',
      tgtMA: 'Your food-cost target is enough for hall prices. A margin target adds suggested app prices and the top 3 actions.',
      gapsSum: function (n, first) { return 'No menu total or verdict yet: ' + (n === 1 ? 'one entry needs' : n + ' entries need') + ' filling in or confirming, starting with ' + first + '.'; },
      gapsT: function (n) { return n === 1 ? 'One entry is missing or needs confirming' : n + ' entries are missing or need confirming'; },
      gapsB: function (items, rest) { return '• ' + items.join('\n• ') + (rest ? '\n• And ' + rest + ' more.' : ''); },
      gapsA: 'The total profit and the actions appear once these are done. Each one is marked in red where it is.',
      sep: ' › ', dishN: function (k) { return 'Dish ' + k; }, ingN: function (k) { return 'Ingredient ' + k; }, chN: function (k) { return 'Channel ' + k; },
      F: { price: 'hall price', qty: 'monthly sales', packaging: 'packaging', labour: 'labour', packPrice: 'pack price', packSize: 'pack size', use: 'amount per dish', waste: 'waste', unit: 'unit',
        commission: 'commission', fixedFee: 'fixed fee', promo: 'discounts', payment: 'payment fee', delivery: 'delivery', bag: 'order packaging', items: 'dishes per order', share: 'share of sales', uplift: 'price uplift', chPrice: 'channel price',
        targetFc: 'target food cost', targetMargin: 'target margin', channels: 'channels' },
      P: { missing: 'empty', ask: function (raw, a, b) { return '“' + raw + '” reads as ' + a + ' or ' + b + '; pick the one you mean'; }, unit: 'the unit used does not match the pack unit',
        zero: 'costs zero; confirm it is free', shares: function (s) { return 'channel shares add up to ' + s + ', not 100%'; }, noIng: 'no ingredients', noChannel: 'not sold on any channel', noShare: 'its channels all have a zero share', noChannels: 'no sales channels',
        sus: { packBig: 'very large pack for this unit (1000× slip?)', packSmall: 'very small pack for this unit (1000× slip?)', useBig: 'more than 10 packs in one dish (1000× slip?)', useSmall: 'under 1 in this unit (1000× slip?)', costly: 'costs more than the whole dish’s price' } },
      E: { nan: 'not a number', neg: 'cannot be negative', pctMoney: 'an amount, not a percentage: remove %', whole: 'a count of dishes is a whole number', zero: 'cannot be zero', over100: 'over 100%', waste100: 'waste must be under 100%', upLow: 'a price cannot drop 100% or more', upHigh: 'over 1000%', target: 'between 0 and 100%', zeroPrice: 'the price is zero', unitBad: 'unknown unit' }
    },
    ur: {
      empty: 'ڈش کا نام، قیمت اور اجزاء لکھیں؛ تجزیہ فوراً یہاں نظر آئے گا۔',
      sum: function (monthly) { return 'درج مقداروں پر مینو کا ماہانہ منافع ' + monthly + ' ہے'; },
      sumLoss: function (n, m, w) { return '؛ ' + n + ' ' + (w === 'dine' ? 'ہال میں' : w === 'both' ? 'ہال اور ڈیلیوری پر' : 'ڈیلیوری چینلز پر') + ' نقصان دے رہی ہیں، کل ' + m + ' ماہانہ'; },
      sumOk: function (inputs) { return DK.allClear(inputs, '، اور کوئی ڈش کسی چینل پر نقصان میں نہیں'); },
      sumGain: function (after, g) { return '۔ بہترین 3 اقدامات اسے ' + after + ' تک لے جاتے ہیں (' + plus('ur', g) + ')۔'; },
      dishes: function (n) { return n === 1 ? 'ایک ڈش' : n + ' ڈشیں'; },
      lossT: function (n, w) { return n === 1 ? (w === 'dine' ? 'ایک ڈش ہال کے ہر آرڈر پر نقصان دیتی ہے' : 'ایک ڈش ہر ڈیلیوری آرڈر پر نقصان دیتی ہے') : (w === 'dine' ? 'ہال میں' : w === 'both' ? 'ہال اور ڈیلیوری پر' : 'ڈیلیوری پر') + ' ڈش اور چینل کے ' + n + ' جوڑے نقصان میں ہیں'; },
      lossB: function (items, rest) { return '• ' + items.join('۔\n• ') + '۔' + (rest ? '\n• اور ' + rest + ' مزید۔' : ''); },
      lossI: function (dish, ch, per, mon) { return q('ur', ch) + ' پر ' + q('ur', dish) + ' فی ڈش ' + per + ' کا نقصان دیتی ہے (' + mon + ' ماہانہ)'; },
      lossA: function (dish, ch, from, to, gain, m) { return q('ur', ch) + ' پر ' + q('ur', dish) + ' کی قیمت ' + from + ' سے بڑھا کر ' + to + ' کریں ⇠ ' + plus('ur', gain) + ' ماہانہ، وہاں مارجن ' + m + '۔'; },
      soFar: function (n, all) { return 'صرف مکمل ڈشوں میں سے (' + all + ' میں سے ' + n + '):'; },
      okT: function (inputs) { return DK.allClear(inputs, 'کوئی ڈش کسی چینل پر نقصان میں نہیں'); },
      okB: function (dish, ch, p) { return 'سب سے کم منافع ' + q('ur', ch) + ' پر ' + q('ur', dish) + ' کا ہے: ' + p + ' فی ڈش۔'; },
      okA: 'جب بھی ایپ کا معاہدہ یا سپلائر کی قیمتیں بدلیں، شرحیں دوبارہ چیک کریں۔',
      gapT: function (ch, g) { return q('ur', ch) + ' پر ایک ڈش ہال سے ' + g + ' کم کماتی ہے'; },
      gapB: function (hall, app, ch, h) { return 'فی ڈش اوسط منافع ہال میں ' + hall + ' ہے، اور ' + q('ur', ch) + ' پر کمیشن، ڈسکاؤنٹ اور پیکنگ کے بعد ' + app + (h === null ? '؛ 300% تک کا کوئی اضافہ اسے ہال جتنا نہیں کماتا۔' : h > 0 ? '۔ ہال جتنا کمانے کے لیے اس کی قیمتیں آج سے ' + h + '% زیادہ رکھنی ہوں گی۔' : '۔'); },
      gapA: function (u, ch, now, tm) { return u === null ? q('ur', ch) + ' کی شرحوں پر 300% تک کے کسی اضافے سے ' + tm + ' مارجن نہیں بنتا؛ معاہدے پر دوبارہ بات کریں یا وہاں نقصان والی ڈشیں روک دیں۔' : u === 0 ? q('ur', ch) + ' کا مارجن آج ' + now + ' ہے، جو آپ کے ' + tm + ' ہدف کے برابر یا اس سے اوپر ہے؛ قیمت بڑھانا آپ کی مرضی ہے۔' : q('ur', ch) + ' کی قیمتیں آج سے ' + u + '% بڑھائیں تاکہ اس کا مارجن ' + now + ' سے ' + tm + ' ہو جائے۔'; },
      drvT: function (ing, dish, s) { return q('ur', ing) + '، ' + q('ur', dish) + ' کی لاگت کا ' + s + ' ہے'; },
      drvB: function (fc, food, price) { return price + ' کی قیمت پر فوڈ کاسٹ ' + food + ' ہے، یعنی قیمت کا ' + fc + '۔'; },
      drvA: function (gain) { return 'اسے 10% سستا خریدیں یا مقدار 10% کم کریں ⇠ ' + gain + ' ماہانہ۔'; },
      engT: function (puz, dead) { return (puz ? q('ur', puz) + ' ایک پزل ہے جسے نمایاں کرنا چاہیے' : '') + (puz && dead ? '؛ ' : '') + (dead ? q('ur', dead) + ' مینو پر بوجھ ہے' : ''); },
      engB: function (puz, dead) {
        return (puz ? q('ur', puz.n) + ' فی ڈش ' + puz.m + ' کماتی ہے مگر فروخت میں اس کا حصہ صرف ' + puz.mix + ' ہے' : '') + (puz && dead ? '۔ ' : '') +
          (dead ? q('ur', dead.n) + ' کم بکتی ہے (' + dead.mix + ') اور فی ڈش ' + dead.m + ' کماتی ہے' : '') + '۔';
      },
      engA: function (puz, dead) { return (puz ? q('ur', puz) + ' کو مینو میں سب سے اوپر رکھیں یا کسی اسٹار ڈش کے ساتھ ڈیل بنائیں' : '') + (puz && dead ? '؛ ' : '') + (dead ? q('ur', dead) + ' کو نئے انداز سے پیش کریں یا ہٹا دیں' : '') + '۔'; },
      topT: function (g) { return 'بہترین 3 اقدامات: ' + plus('ur', g) + ' ماہانہ'; },
      topB: function (lines) { return lines.join('\n'); },
      topA: '“اقدامات لاگو کریں” دبائیں تاکہ ان کے بعد کا مینو دیکھیں؛ آپ واپس جا سکتے ہیں۔ (مقداریں وہی مان کر)',
      act: {
        chPrice: function (a, dish, ch) { return q('ur', ch) + ' پر ' + q('ur', dish) + ' ' + a.fromS + ' ⇠ ' + a.toS + ' (مارجن ' + a.mS + ')'; },
        price: function (a, dish) { return q('ur', dish) + ' کی قیمت ' + a.fromS + ' ⇠ ' + a.toS + ' (فوڈ کاسٹ ' + a.fcS + ')'; },
        ing: function (a, dish, ing) { return q('ur', dish) + ' میں ' + q('ur', ing) + ' 10% سستا: پیک ' + a.fromS + ' ⇠ ' + a.toS; }
      },
      fcT: function (fc) { return 'اوسط فوڈ کاسٹ ' + fc; },
      fcB: function (fc, t, n) { return 'فروخت کے حساب سے اوسط ' + fc + ' ہے جبکہ آپ کا ہدف ' + t + ' ہے؛ ' + n + ' ہدف سے 3 پوائنٹ سے زیادہ اوپر ہیں۔'; },
      fcOk: function (fc, t, inputs) { return DK.allClear(inputs, 'فروخت کے حساب سے اوسط ' + fc + ' ہے جبکہ آپ کا ہدف ' + t + ' ہے؛ ہر ڈش ہدف سے 3 پوائنٹ کے اندر ہے۔'); },
      fcA: function (dish, to, fc) { return dish ? q('ur', dish) + ' سے شروع کریں: ' + to + ' کی قیمت سے اس کی فوڈ کاسٹ ' + fc + ' ہو جاتی ہے۔' : 'موجودہ مقداریں برقرار رکھیں اور سپلائر کی قیمتیں ہر ماہ چیک کریں۔'; },
      driftT: function (ing) { return q('ur', ing) + ' کی آپ کی ترکیبوں میں دو مختلف قیمتیں ہیں'; },
      driftB: function (list) { return list.join('\n'); },
      driftI: function (dish, price) { return '• ' + q('ur', dish) + ' میں: پیک ' + price; },
      driftA: 'اگر نئی قیمت درست ہے تو “سپلائر کی قیمتیں” میں ایک بار بدلیں، ہر ڈش میں بدل جائے گی۔',
      tgtT: 'فوڈ کاسٹ اور مارجن کا ہدف لکھیں',
      tgtB: function (list) { return list.join('\n'); },
      tgtA: 'اس کے بعد تجویز کردہ قیمتیں اور بہترین 3 اقدامات نظر آئیں گے۔', tgtMT: 'مزید دیکھنے کے لیے مارجن کا ہدف لکھیں',
      tgtMA: 'ہال کی قیمتوں کے لیے فوڈ کاسٹ کا ہدف کافی ہے۔ مارجن کا ہدف تجویز کردہ ایپ قیمتیں اور بہترین 3 اقدامات جوڑتا ہے۔',
      gapsSum: function (n, first) { return 'ابھی مینو کا کل منافع یا فیصلہ نہیں: ' + (n === 1 ? 'ایک اندراج' : n + ' اندراجات') + ' مکمل یا تصدیق ہونا باقی ہے، پہلا ' + first + '۔'; },
      gapsT: function (n) { return n === 1 ? 'ایک اندراج خالی ہے یا تصدیق چاہتا ہے' : n + ' اندراجات خالی ہیں یا تصدیق چاہتے ہیں'; },
      gapsB: function (items, rest) { return '• ' + items.join('\n• ') + (rest ? '\n• اور ' + rest + ' مزید۔' : ''); },
      gapsA: 'یہ مکمل ہونے پر کل منافع اور اقدامات نظر آئیں گے۔ ہر ایک اپنی جگہ سرخ نشان سے دکھایا گیا ہے۔',
      sep: ' › ', dishN: function (k) { return 'ڈش ' + k; }, ingN: function (k) { return 'جزو ' + k; }, chN: function (k) { return 'چینل ' + k; },
      F: { price: 'ہال کی قیمت', qty: 'ماہانہ فروخت', packaging: 'پیکنگ', labour: 'مزدوری', packPrice: 'پیک کی قیمت', packSize: 'پیک کا سائز', use: 'ڈش میں مقدار', waste: 'ضیاع', unit: 'اکائی',
        commission: 'کمیشن', fixedFee: 'مقررہ فیس', promo: 'ڈسکاؤنٹ', payment: 'ادائیگی کی فیس', delivery: 'ڈیلیوری', bag: 'آرڈر کی پیکنگ', items: 'فی آرڈر ڈشیں', share: 'فروخت میں حصہ', uplift: 'قیمت میں اضافہ', chPrice: 'چینل کی قیمت',
        targetFc: 'فوڈ کاسٹ کا ہدف', targetMargin: 'مارجن کا ہدف', channels: 'چینلز' },
      P: { missing: 'خالی', ask: function (raw, a, b) { return '“' + raw + '” کو ' + a + ' یا ' + b + ' پڑھا جا سکتا ہے؛ اپنا مطلب چنیں'; }, unit: 'استعمال کی اکائی پیک کی اکائی سے میل نہیں کھاتی',
        zero: 'لاگت صفر ہے؛ تصدیق کریں کہ یہ مفت ہے', shares: function (s) { return 'چینلز کے حصوں کا مجموعہ ' + s + ' ہے، 100% نہیں'; }, noIng: 'کوئی جزو نہیں', noChannel: 'کسی چینل پر فروخت نہیں', noShare: 'اس کے تمام چینلز کا حصہ صفر ہے', noChannels: 'فروخت کا کوئی چینل نہیں',
        sus: { packBig: 'اس اکائی کے لیے بہت بڑا پیک (1000 گنا کی غلطی؟)', packSmall: 'اس اکائی کے لیے بہت چھوٹا پیک (1000 گنا کی غلطی؟)', useBig: 'ایک ڈش میں 10 سے زیادہ پیک (1000 گنا کی غلطی؟)', useSmall: 'اس اکائی میں 1 سے کم (1000 گنا کی غلطی؟)', costly: 'اس کی لاگت پوری ڈش کی قیمت سے زیادہ ہے' } },
      E: { nan: 'یہ عدد نہیں', neg: 'منفی نہیں ہو سکتا', pctMoney: 'یہ رقم ہے، فیصد نہیں: % ہٹائیں', whole: 'ڈشوں کی تعداد پورا عدد ہوتی ہے', zero: 'صفر نہیں ہو سکتا', over100: '100% سے زیادہ', waste100: 'ضیاع 100% سے کم ہو', upLow: 'قیمت 100% یا اس سے زیادہ کم نہیں ہو سکتی', upHigh: '1000% سے زیادہ', target: '0 اور 100% کے درمیان', zeroPrice: 'قیمت صفر ہے', unitBad: 'نامعلوم اکائی' }
    }
  };
  /** Who and what of one issue, in words: «Dish» › «Ingredient» › field: problem. */
  function issueText(S, it, lang) {
    var T = txtFor(lang, S), who = [], d = it.dish !== undefined ? S.dishes[it.dish] : null;
    if (d) who.push(q(lang, nm(d.name, lang) || T.dishN(it.dish + 1)));
    if (d && it.ing !== undefined) { var g = d.ingredients[it.ing]; who.push(q(lang, nm(g && g.name, lang) || T.ingN(it.ing + 1))); }
    if (it.ch !== undefined && !d) { var ci = (S.channels || []).map(function (c) { return c.id; }).indexOf(it.ch), c = S.channels[ci]; who.push(q(lang, nm(c && c.name, lang) || T.chN(ci + 1))); }
    if (it.ch !== undefined && d && it.field === 'chPrice') { var c2 = (S.channels || []).filter(function (c) { return c.id === it.ch; })[0]; who.push(q(lang, nm(c2 && c2.name, lang) || it.ch)); }
    var f = it.field === 'qty' && it.ing !== undefined ? 'use' : it.field;
    if (it.type === 'shares') who.push(T.F.channels);
    else if (f && it.type !== 'zero' && it.type !== 'suspect') who.push(T.F[f] || f);
    var what = it.type === 'missing' ? T.P.missing : it.type === 'ask' ? T.P.ask(String(it.raw).trim(), plain(it.ask.dot), plain(it.ask.comma)) : it.type === 'err' ? (T.E[it.err] || it.err) :
      it.type === 'shares' ? T.P.shares(fmt(clean12(it.sum), Number.isInteger(clean12(it.sum)) ? 0 : 2) + '%') : it.type === 'suspect' ? T.P.sus[it.why] : T.P[it.type] || it.type;
    return who.join(T.sep) + (who.length ? ': ' : '') + what;
  }
  function inputsOf(S, R, lang) {
    return R.issues.filter(function (x) { return x.scope !== 'targets'; }).map(function (x) { return { label: issueText(S, x, lang), read: false }; }).concat([{ label: 'menu', read: R.ready.total }]);
  }
  function describeAction(S, R, a, lang) {
    var T = txtFor(lang, S), d = S.dishes[a.dish], dish = nm(d.name, lang) || T.dishN(a.dish + 1), ch = a.ch ? (S.channels || []).filter(function (c) { return c.id === a.ch; })[0] : null;
    var b = { fromS: money(lang, a.from), toS: money(lang, a.to), mS: pct(a.marginAfter), fcS: pct(a.fcAfter) };
    if (a.type === 'chPrice') return T.act.chPrice(b, dish, nm(ch.name, lang));
    if (a.type === 'price') return T.act.price(b, dish);
    return T.act.ing(b, dish, nm(d.ingredients[a.ing].name, lang) || T.ingN(a.ing + 1));
  }
  /** Everything at once for the page: {R (reading), A (analysis), summary, insights, top, advice {chId}, eng}. */
  function evaluate(S, lang) {
    lang = lang === 'en' || lang === 'ur' ? lang : 'ar';
    var T = txtFor(lang, S), R = readMenu(S), A = analyse(R), ins = [], chs = R.N.channels;
    var out = { R: R, A: A, lang: lang, insights: ins, top: { actions: [], gain: 0, before: null, after: null, menu: S }, advice: {}, eng: engineering(A, 'true') };
    var chName = function (id) { var c = chs.filter(function (x) { return x.id === id; })[0]; return c ? nm(c.name, lang) : id; };
    var dName = function (i) { return nm(S.dishes[i].name, lang) || T.dishN(i + 1); };
    if (!(S.dishes || []).length || !chs.length) { out.summary = T.empty; return out; }
    var lossesBlock = function (list, prefix) {
      var items = list.slice(0, 3).map(function (l) { return T.lossI(dName(l.dish), chName(l.ch), money(lang, -l.perDish), money(lang, -l.monthly, 0)); });
      return (prefix ? prefix + '\n' : '') + T.lossB(items, list.length > 3 ? list.length - 3 : 0);
    };
    if (!R.ready.total) {
      var gaps = R.issues.filter(function (x) { return x.scope !== 'targets'; }), texts = gaps.map(function (x) { return issueText(S, x, lang); });
      out.summary = T.gapsSum(gaps.length || 1, texts[0] || T.P.noIng);
      ins.push({ key: 'gaps', tone: 'bad', title: T.gapsT(gaps.length), body: T.gapsB(texts.slice(0, 8), texts.length > 8 ? texts.length - 8 : 0), action: T.gapsA, issues: gaps });
      var okN = R.dishOk.filter(Boolean).length;
      if (R.chOk && A.losses.length) ins.push({ key: 'loss', tone: 'bad', title: T.lossT(A.losses.length, lossWhere(A.losses)), body: lossesBlock(A.losses, T.soFar(okN, R.N.dishes.length)), action: '' });
      return out;
    }
    var inputs = inputsOf(S, R, lang);
    var cand = R.ready.targets ? candidates(R, A) : [], top = topActions(S, R, A, 3, cand);
    out.top = top;
    chs.forEach(function (c) { if (c.kind !== 'dine') out.advice[c.id] = channelAdvice(R, A, c.id); });
    // 1. losses on channels
    if (A.losses.length) {
      var w = A.losses[0], fix = cand.filter(function (a) { return a.type === 'chPrice' && a.dish === w.dish && a.ch === w.ch; })[0];
      ins.push({ key: 'loss', tone: 'bad', title: T.lossT(A.losses.length, lossWhere(A.losses)), body: lossesBlock(A.losses), action: fix ? T.lossA(dName(w.dish), chName(w.ch), money(lang, fix.from), money(lang, fix.to), money(lang, fix.gain, 0), pct(fix.marginAfter)) : '', fix: fix || null });
    } else {
      var thin = null; A.dishes.forEach(function (x) { x.cells.forEach(function (c) { if (!c.off && c.qty > 0 && (!thin || c.profit < thin.p)) thin = { d: x.i, ch: c.id, p: c.profit }; }); });
      var okT = T.okT(inputs);
      if (thin && okT.ok) ins.push({ key: 'ok', tone: 'good', title: okT.text, body: T.okB(dName(thin.d), chName(thin.ch), money(lang, thin.p)), action: T.okA });
    }
    // 2. the delivery app with the biggest gap to the hall: one calculation (channelAdvice) behind both numbers
    if (A.dine && A.perCh[A.dine.id].qty > 0) {
      var hall = A.perCh[A.dine.id], hu = hall.monthly / hall.qty, worst = null;
      chs.forEach(function (c) { if (c.kind !== 'app') return; var p = A.perCh[c.id]; if (!(p.qty > 0)) return; var u = p.monthly / p.qty; if (!worst || u < worst.u) worst = { c: c, u: u }; });
      if (worst && hu - worst.u > 0.5) {
        var adv = out.advice[worst.c.id], cn = nm(worst.c.name, lang);
        ins.push({ key: 'gap', ch: worst.c.id, tone: 'warn', title: T.gapT(cn, money(lang, hu - worst.u)), body: T.gapB(money(lang, hu), money(lang, worst.u), cn, adv.toHall),
          action: adv.toMargin === undefined ? '' : T.gapA(adv.toMargin, cn, pct(adv.margin), pct(adv.target)), toMargin: adv.toMargin, toHall: adv.toHall });
      }
    }
    // 3. cost driver of the dish whose food cost costs the most money above target
    var tFc0 = R.ready.fc ? R.N.targetFc / 100 : null, stake = function (x) { return (x.cost.fc - (tFc0 || 0)) * x.price * x.qty; };
    var hi = A.dishes.filter(function (x) { return x.cost.fc !== null && x.cost.top && x.qty > 0; }).sort(function (a, b) { return stake(b) - stake(a) || b.cost.fc - a.cost.fc; })[0];
    if (hi) {
      var gi = R.N.dishes[hi.i].ingredients.filter(function (y) { return y.j === hi.cost.top.j; })[0], ch3 = function (m) { m.ingredients.forEach(function (y) { if (y.j === gi.j) y.packPrice = gi.packPrice * 0.9; }); }; ch3.ing = gi.j;
      var gain = dishMonthlyWith(R.N, R.N.dishes[hi.i], ch3) - hi.monthly;
      ins.push({ key: 'driver', tone: tFc0 !== null && hi.cost.fc > tFc0 + 0.03 ? 'warn' : 'info', title: T.drvT(nm(hi.cost.top.name, lang), dName(hi.i), pct(hi.cost.top.share)),
        body: T.drvB(pct(hi.cost.fc), money(lang, hi.cost.food), money(lang, hi.price)), action: T.drvA(money(lang, gain, 0)) });
    }
    // 4. menu engineering
    var E = out.eng, byM = function (a, b) { return b.margin - a.margin; };
    var puz = E.points.filter(function (p) { return p.cls === 'puzzle'; }).sort(byM)[0], dead = E.points.filter(function (p) { return p.cls === 'dead'; }).sort(function (a, b) { return a.margin - b.margin; })[0];
    if (puz || dead) {
      var pz = puz ? { n: dName(puz.i), m: money(lang, puz.margin), mix: pct(puz.mix) } : null, dd = dead ? { n: dName(dead.i), m: money(lang, dead.margin), mix: pct(dead.mix) } : null;
      ins.push({ key: 'eng', tone: 'info', title: T.engT(pz && pz.n, dd && dd.n), body: T.engB(pz, dd), action: T.engA(pz && pz.n, dd && dd.n) });
    }
    if (!R.ready.targets) {
      // v7.1: the food-cost target alone opens the hall prices; the margin target adds the app prices and the top 3 actions
      var fcOnly = R.ready.fc;
      ins.push({ key: 'targets', tone: fcOnly ? 'info' : 'bad', title: fcOnly ? T.tgtMT : T.tgtT, body: T.tgtB(R.issues.filter(function (x) { return x.scope === 'targets'; }).map(function (x) { return '• ' + issueText(S, x, lang); })), action: fcOnly ? T.tgtMA : T.tgtA });
    } else if (top.actions.length) {
      // 5. top actions
      ins.push({ key: 'top', tone: 'good', title: T.topT(money(lang, top.gain, 0)), body: T.topB(top.actions.map(function (a, k) { return (k + 1) + ') ' + describeAction(S, R, a, lang) + ' (' + plus(lang, money(lang, a.gain, 0)) + ')'; })), action: T.topA, actions: top.actions });
    }
    if (R.ready.fc) {
      // 6. average food cost
      if (A.fcAvg !== null) {
        var t = tFc0, over = A.dishes.filter(function (x) { return x.cost.fc !== null && x.cost.fc > t + 0.03; }).sort(function (a, b) { return b.cost.fc - a.cost.fc; });
        var first = over.filter(function (x) { return !hi || x.i !== hi.i; })[0] || over[0], to = first ? Math.min(ceilTo(first.cost.food / t, 1), ceilTo(first.price * 1.15, 1)) : null;
        var okFc = over.length ? null : T.fcOk(pct(A.fcAvg), pct(t), inputs);
        ins.push({ key: 'fc', tone: A.fcAvg > t + 0.03 ? 'warn' : 'good', title: T.fcT(pct(A.fcAvg)), body: over.length ? T.fcB(pct(A.fcAvg), pct(t), T.dishes(over.length)) : okFc.text,
          action: T.fcA(first ? dName(first.i) : null, first ? money(lang, to) : null, first ? pct(first.cost.food / to) : null) });
      }
    }
    // 7. the same ingredient at two prices
    var drift = priceBook(S).filter(function (e) { return e.prices.length > 1; })[0];
    if (drift) ins.push({ key: 'drift', tone: 'info', title: T.driftT(nm(drift.name, lang)), body: T.driftB(drift.uses.slice(0, 4).map(function (u) { var g = R.N.dishes[u.dish].ingredients.filter(function (y) { return y.j === u.ing; })[0]; return T.driftI(dName(u.dish), money(lang, g ? g.packPrice : null)); })), action: T.driftA });
    var lossM = A.losses.reduce(function (s, l) { return s + l.monthly; }, 0), lossDishes = {}; A.losses.forEach(function (l) { lossDishes[l.dish] = 1; });
    var nLoss = Object.keys(lossDishes).length, sOk = T.sumOk(inputs);
    out.summary = T.sum(money(lang, A.total.monthly, 0)) + (nLoss ? T.sumLoss(T.dishes(nLoss), money(lang, -lossM, 0), lossWhere(A.losses), nLoss) : sOk.ok ? sOk.text : '') +
      (top.gain > 0.5 ? T.sumGain(money(lang, top.after, 0), A.total.monthly > 0 ? pct(top.gain / A.total.monthly) : money(lang, top.gain, 0)) : (lang === 'ur' ? '۔' : '.'));
    out.insights = ins.slice(0, 6);
    return out;
  }
  /** Old name kept for callers: the reading as {summary, insights, A, top}. */
  function read(S, lang) { return evaluate(S, lang); }
  /* ---------- synthetic sample: «برجر وكافيه الورد», a fictional Riyadh burger & coffee place ---------- */
  function L3(ar, en) { return { ar: ar, en: en, ur: UR[en] || en }; }
  function ing(ar, en, packPrice, packSize, packUnit, qty, unit, waste) { return { name: L3(ar, en), packPrice: packPrice, packSize: packSize, packUnit: packUnit, qty: qty, unit: unit, waste: waste || 0 }; }
  // Urdu names of the sample, for an Urdu-speaking owner in Riyadh (English food words Urdu menus use, written in Urdu letters)
  var UR = {"Al Ward Burger & Café": "الورد برگر اینڈ کیفے", "Dine-in & takeaway": "ڈائن اِن اور ٹیک اوے", "Own delivery": "ریسٹورنٹ کی اپنی ڈیلیوری", "Delivery app (A)": "ڈیلیوری ایپ (A)", "Delivery app (B)": "ڈیلیوری ایپ (B)", "Al Ward classic burger": "الورد کلاسک برگر", "Double cheeseburger": "ڈبل چیز برگر", "Crispy chicken burger": "کرسپی چکن برگر", "Cheese fries": "چیز فرائز", "Halloumi sandwich": "حلومی سینڈوچ", "Chicken Caesar salad": "چکن سیزر سلاد", "Latte": "لاٹے", "Specialty V60 coffee": "اسپیشلٹی V60 کافی", "Honey cake slice": "شہد کیک کا ٹکڑا", "Mint lemonade": "پودینہ لیمونیڈ", "Ground beef": "بیف قیمہ", "Brioche bun": "بریوش برگر بن", "Cheddar slices": "چیڈر چیز سلائس", "Lettuce, tomato, onion": "سلاد پتہ، ٹماٹر، پیاز", "Al Ward sauce": "الورد ساس", "Frozen fries": "فروزن فرائز", "Caramelised onion": "کیریملائزڈ پیاز", "Chicken breast": "چکن بریسٹ", "Coating & spice mix": "کوٹنگ اور مصالحہ مکس", "Frying oil": "تلنے کا تیل", "Cheese sauce": "چیز ساس", "Halloumi": "حلومی چیز", "Tortilla wrap": "ٹورٹیلا ریپ", "Greens & mint": "سبز پتے اور پودینہ", "Zaatar dressing": "زعتر ڈریسنگ", "Romaine lettuce": "رومین لیٹس", "Caesar dressing": "سیزر ڈریسنگ", "Parmesan": "پرمیزان چیز", "Croutons": "کروٹونز", "Espresso beans": "ایسپریسو بینز", "Fresh milk": "تازہ دودھ", "Cup & lid": "کپ اور ڈھکن", "Specialty beans": "اسپیشلٹی کافی بینز", "Paper filter": "کاغذی فلٹر", "Whole honey cake (12 slices)": "پورا شہد کیک (12 ٹکڑے)", "Lemon juice": "لیموں کا رس", "Fresh mint": "تازہ پودینہ", "Sugar syrup": "چینی کا شربت", "Ice & cup": "برف اور کپ"};
  function sample() {
    return withIds({
      name: L3('برجر وكافيه الورد', 'Al Ward Burger & Café'), vatRegistered: true, targetFc: 30, targetMargin: 12,
      channels: [
        { id: 'dine', kind: 'dine', name: L3('الصالة والسفري', 'Dine-in & takeaway'), commission: 0, fixedFee: 0, promo: 0, payment: 1.2, delivery: 0, packaging: false, items: 2.5, share: 40, uplift: 0, bag: 0 },
        { id: 'own', kind: 'own', name: L3('توصيل المطعم', 'Own delivery'), commission: 0, fixedFee: 0, promo: 0, payment: 2, delivery: 9, packaging: true, items: 2.5, share: 8, uplift: 0, bag: 0 },
        { id: 'appA', kind: 'app', name: L3('تطبيق توصيل (أ)', 'Delivery app (A)'), commission: 25, fixedFee: 3, promo: 10, payment: 0, delivery: 0, packaging: true, items: 2, share: 34, uplift: 0, bag: 0 },
        { id: 'appB', kind: 'app', name: L3('تطبيق توصيل (ب)', 'Delivery app (B)'), commission: 18, fixedFee: 3, promo: 0, payment: 0, delivery: 0, packaging: true, items: 2.2, share: 18, uplift: 0, bag: 0 }
      ],
      dishes: [
        { name: L3('برجر الورد الكلاسيكي', 'Al Ward classic burger'), price: 29, qty: 900, packaging: 3.4, labour: 4, ingredients: [
          ing('لحم بقري مفروم', 'Ground beef', 150, 5, 'kg', 150, 'g', 4), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('جبنة شيدر شرائح', 'Cheddar slices', 78, 84, 'pc', 1, 'pc'), ing('خس وطماطم وبصل', 'Lettuce, tomato, onion', 9, 1, 'kg', 45, 'g', 18),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 30, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: L3('دبل تشيز برجر', 'Double cheeseburger'), price: 39, qty: 520, packaging: 3.6, labour: 4.5, ingredients: [
          ing('لحم بقري مفروم', 'Ground beef', 150, 5, 'kg', 280, 'g', 4), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('جبنة شيدر شرائح', 'Cheddar slices', 78, 84, 'pc', 2, 'pc'), ing('بصل مكرمل', 'Caramelised onion', 9, 1, 'kg', 40, 'g', 30),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 35, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: L3('برجر دجاج مقرمش', 'Crispy chicken burger'), price: 26, qty: 610, packaging: 3.4, labour: 3.5, ingredients: [
          ing('صدر دجاج', 'Chicken breast', 27, 1, 'kg', 170, 'g', 10), ing('خلطة تتبيل وبقسماط', 'Coating & spice mix', 19, 1, 'kg', 40, 'g'),
          ing('زيت قلي', 'Frying oil', 75, 18, 'l', 40, 'ml'), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 30, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: L3('بطاطس بالجبنة', 'Cheese fries'), price: 15, qty: 700, packaging: 1.1, labour: 1, ingredients: [
          ing('بطاطس مجمدة', 'Frozen fries', 34, 2.5, 'kg', 220, 'g', 6), ing('صوص جبنة', 'Cheese sauce', 36, 1, 'kg', 60, 'g'), ing('زيت قلي', 'Frying oil', 75, 18, 'l', 30, 'ml')] },
        { name: L3('ساندويتش حلومي', 'Halloumi sandwich'), price: 22, qty: 170, packaging: 1.6, labour: 2.5, ingredients: [
          ing('جبنة حلومي', 'Halloumi', 46, 1, 'kg', 120, 'g'), ing('خبز تورتيلا', 'Tortilla wrap', 16, 10, 'pc', 1, 'pc'),
          ing('خضار ونعناع', 'Greens & mint', 12, 1, 'kg', 50, 'g', 20), ing('صوص زعتر', 'Zaatar dressing', 22, 1, 'kg', 25, 'g')] },
        { name: L3('سلطة سيزر بالدجاج', 'Chicken Caesar salad'), price: 27, qty: 140, packaging: 1.8, labour: 2.5, ingredients: [
          ing('صدر دجاج', 'Chicken breast', 27, 1, 'kg', 120, 'g', 10), ing('خس روماني', 'Romaine lettuce', 14, 1, 'kg', 150, 'g', 25),
          ing('صوص سيزر', 'Caesar dressing', 38, 1, 'kg', 45, 'g'), ing('جبنة بارميزان', 'Parmesan', 120, 1, 'kg', 15, 'g'), ing('خبز محمص', 'Croutons', 18, 1, 'kg', 25, 'g')] },
        { name: L3('لاتيه', 'Latte'), price: 16, qty: 820, packaging: 0.9, labour: 1.5, ingredients: [
          ing('بن إسبريسو', 'Espresso beans', 125, 1, 'kg', 18, 'g'), ing('حليب طازج', 'Fresh milk', 7, 1, 'l', 220, 'ml', 5), ing('كوب وغطاء', 'Cup & lid', 45, 100, 'pc', 1, 'pc')] },
        { name: L3('قهوة V60 مختصة', 'Specialty V60 coffee'), price: 21, qty: 300, packaging: 0.9, labour: 2, ingredients: [
          ing('بن مختص', 'Specialty beans', 95, 0.25, 'kg', 18, 'g'), ing('فلتر ورقي', 'Paper filter', 30, 100, 'pc', 1, 'pc'), ing('كوب وغطاء', 'Cup & lid', 45, 100, 'pc', 1, 'pc')] },
        { name: L3('كيكة العسل', 'Honey cake slice'), price: 18, qty: 260, packaging: 1.2, labour: 1, ingredients: [
          ing('كيكة العسل كاملة (12 شريحة)', 'Whole honey cake (12 slices)', 54, 12, 'pc', 1, 'pc', 4)] },
        { name: L3('ليمون بالنعناع', 'Mint lemonade'), price: 14, qty: 340, packaging: 0.9, labour: 1, ingredients: [
          ing('عصير ليمون', 'Lemon juice', 14, 1, 'l', 60, 'ml'), ing('نعناع طازج', 'Fresh mint', 30, 1, 'kg', 8, 'g', 25),
          ing('شراب سكر', 'Sugar syrup', 12, 1, 'l', 40, 'ml'), ing('ثلج وكوب', 'Ice & cup', 40, 100, 'pc', 1, 'pc')] }
      ]
    });
  }
  var idn = 0;
  function newId(p) { idn++; return p + Date.now().toString(36) + idn.toString(36); }
  /** Gives every dish and ingredient a stable id (answers and confirmations are kept by id, not by position). */
  function withIds(m) {
    (m.dishes || []).forEach(function (d, i) { if (!d.id) d.id = 'd' + (i + 1); (d.ingredients || []).forEach(function (g, j) { if (!g.id) g.id = 'g' + (j + 1); }); });
    m.picks = m.picks || {}; m.oks = m.oks || {};
    return m;
  }
  function blankIng() { return { id: newId('g'), name: '', packPrice: '', packSize: '', packUnit: 'kg', qty: '', unit: 'g', waste: '' }; }
  /** A channel with every box empty (the restaurant types its own contract); kind dine, own or app. */
  function blankChannel(kind, name) {
    var nmx = name || (kind === 'dine' ? L3('الصالة والسفري', 'Dine-in & takeaway') : kind === 'own' ? L3('توصيل المطعم', 'Own delivery') : L3('تطبيق توصيل', 'Delivery app'));
    return { id: kind === 'dine' ? 'dine' : newId(kind), kind: kind, name: nmx, commission: '', fixedFee: '', promo: '', payment: '', delivery: '', bag: '', packaging: kind !== 'dine', items: '', share: '', uplift: '' };
  }
  /** «Start my own menu»: nothing from the sample. The hall only (it is all the sales until another channel is added, so its share
      is 100), one blank dish, not VAT-registered, no targets, no last-month prices. */
  function blankMenu(lang) {
    var hall = blankChannel('dine'); hall.share = 100;
    return withIds({ mode: 'own', name: '', vatRegistered: false, targetFc: '', targetMargin: '', channels: [hall], dishes: [blankDish(lang)] });
  }
  function blankDish(lang) { return { id: newId('d'), name: lang === 'en' ? 'My dish' : lang === 'ur' ? 'میری ڈش' : 'طبقي', price: '', qty: '', packaging: '', labour: '', chPrice: {}, off: {}, ingredients: [blankIng()] }; }

  /* ---------- a whole menu from a pasted recipe table or CSV (the kit's column reader, then the read check) ---------- */
  var COLS = {
    dish: ['dish', 'dish name', 'item', 'menu item', 'طبق', 'الطبق', 'اسم الطبق', 'الصنف', 'ڈش', 'ڈش کا نام'],
    price: ['price', 'hall price', 'selling price', 'menu price', 'سعر', 'السعر', 'سعر البيع', 'سعر الصالة', 'قیمت', 'ہال کی قیمت'],
    qty: ['monthly qty', 'sold per month', 'monthly sales', 'qty sold', 'sales', 'الكمية الشهرية', 'المبيعات الشهرية', 'المبيعات', 'مبيعات الشهر', 'ماہانہ فروخت'],
    packaging: ['packaging', 'التغليف', 'تغليف', 'پیکنگ'],
    labour: ['labour', 'labor', 'العمالة', 'عمالة', 'مزدوری'],
    ingredient: ['ingredient', 'المكون', 'المكوّن', 'مكون', 'مكوّن', 'جزو'],
    packPrice: ['pack price', 'purchase price', 'سعر العبوة', 'سعر الشراء', 'پیک کی قیمت'],
    packSize: ['pack size', 'حجم العبوة', 'حجمها', 'پیک کا سائز'],
    packUnit: ['pack unit', 'وحدة العبوة', 'پیک کی اکائی'],
    use: ['qty used', 'used per dish', 'amount per dish', 'amount', 'الكمية في الطبق', 'الكمية', 'ڈش میں مقدار', 'مقدار'],
    unit: ['unit', 'الوحدة', 'وحدتها', 'وحدة', 'اکائی'],
    waste: ['waste', 'waste %', 'الهدر', 'هدر', 'ضیاع']
  };
  var ORDER = ['dish', 'price', 'qty', 'packaging', 'ingredient', 'packPrice', 'packSize', 'packUnit', 'use', 'unit', 'waste'];
  var NUMCOL = { price: 'money', qty: 'count', packaging: 'money', labour: 'money', packPrice: 'money', packSize: 'size', use: 'use', waste: 'waste' };
  var UNIT_WORDS = { kg: ['kg', 'kgs', 'kilo', 'kilogram', 'كغ', 'كجم', 'كيلو', 'كيلوغرام', 'كيلوجرام', 'کلو'], g: ['g', 'gr', 'gram', 'grams', 'غ', 'غم', 'جم', 'جرام', 'غرام', 'گرام'],
    l: ['l', 'lt', 'ltr', 'liter', 'litre', 'لتر', 'ل', 'لیٹر'], ml: ['ml', 'مل', 'ملل', 'مليلتر', 'ملي', 'ملی لیٹر'], pc: ['pc', 'pcs', 'piece', 'pieces', 'each', 'ea', 'حبة', 'حبه', 'عدد', 'قطعة', 'قطعه', 'نفر', 'عدد'] };
  function unitOf(s) { var k = DK.nameKey(s); if (!k) return null; for (var u in UNIT_WORDS) if (UNIT_WORDS[u].some(function (w) { return DK.nameKey(w) === k; })) return u; return undefined; }
  function splitLine(l, delim) {
    var out = [], cur = '', inQ = false;
    for (var k = 0; k < l.length; k++) {
      var ch = l[k];
      if (inQ) { if (ch === '"') { if (l[k + 1] === '"') { cur += '"'; k++; } else inQ = false; } else cur += ch; }
      else if (ch === '"') inQ = true; else if (ch === delim) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out.map(function (c) { return c.trim(); });
  }
  function headerOf(cell) {
    var k = DK.nameKey(cell); if (!k) return null;
    var best = null;
    Object.keys(COLS).forEach(function (col) { COLS[col].forEach(function (syn) { var s = DK.nameKey(syn); if (s === k) best = { col: col, len: 1e9 }; }); });
    if (best) return best.col;
    Object.keys(COLS).forEach(function (col) { COLS[col].forEach(function (syn) { var s = DK.nameKey(syn); if (s.length > 2 && k.indexOf(s) >= 0 && (!best || s.length > best.len)) best = { col: col, len: s.length }; }); });
    return best ? best.col : null;
  }
  /** Reads a pasted table. picks {col: 'dot'|'comma'} answer the read check's questions. Returns {rows, header, asks, conflicts,
      problems, total (sum of pack prices), totalCol, dishes} — dishes only when nothing blocks. */
  function parseTable(text, picks) {
    picks = picks || {};
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
    var out = { rows: 0, header: {}, asks: [], conflicts: [], problems: [], total: null, dishes: null };
    if (!lines.length) { out.problems.push({ type: 'empty' }); return out; }
    var delim = lines.some(function (l) { return l.indexOf('\t') >= 0; }) ? '\t' : lines.some(function (l) { return l.indexOf(';') >= 0; }) ? ';' : ',';
    var rows = lines.map(function (l) { return splitLine(l, delim); });
    var first = rows[0].map(headerOf), named = first.filter(Boolean).length, map = {};
    first = first.map(function (c, k) { var key = DK.nameKey(rows[0][k]); if (key !== DK.nameKey('وحدتها') && key !== DK.nameKey('unit') && key !== DK.nameKey('اکائی')) return c; var prev = first.slice(0, k).filter(Boolean).pop(); return prev === 'packSize' ? 'packUnit' : 'unit'; });
    if (named >= 2) { first.forEach(function (c, k) { if (c && map[c] === undefined) map[c] = k; }); rows = rows.slice(1); out.hasHeader = true; }
    else ORDER.forEach(function (c, k) { map[c] = k; });
    out.header = map; out.delim = delim; out.skipped = []; out.filled = [];
    var TOTAL_ROW = /^(الاجمالي|اجمالي|الإجمالي|إجمالي|المجموع|مجموع|الاجمالي الكلي|المجموع الكلي|total|totals|grand total|sub ?total|subtotal|sum|کل|کل رقم|مجموعی|ٹوٹل)$/i;
    var cutNext = false;
    rows = rows.filter(function (r, k) { r.at = k + 1 + (out.hasHeader ? 1 : 0); var named = r.filter(function (c) { return /\p{L}/u.test(c); }); if (named.length === 1 && TOTAL_ROW.test(String(named[0]).trim().replace(/[:：]$/, ''))) { out.skipped.push({ row: k + 1 + (out.hasHeader ? 1 : 0), raw: named[0] }); cutNext = true; return false; } if (cutNext) { r.afterTotal = true; cutNext = false; } return true; });
    var rowOf = function (k) { return rows[k].at; }; // the row as it stands in the sheet, total rows counted
    var width = out.hasHeader ? first.length : ORDER.length;
    rows.forEach(function (r, k) { if (r.length > width) out.problems.push({ type: 'width', row: rowOf(k), cells: r.length, width: width, delim: delim }); });
    ['dish', 'ingredient'].forEach(function (c) { if (map[c] === undefined) out.problems.push({ type: 'noCol', col: c }); });
    out.rows = rows.length;
    if (out.problems.length) return out;
    var cell = function (r, c) { return map[c] === undefined ? '' : (r[map[c]] === undefined ? '' : r[map[c]]); };
    var numCols = Object.keys(NUMCOL).filter(function (c) { return map[c] !== undefined; });
    // only money and quantity cells may say how the file writes its numbers (coordinator 2026-12-25): a pack size, an amount per dish or a waste % never votes
    var fileStyle = DK.fileStyle(numCols.filter(function (c) { return NUMCOL[c] === 'money' || c === 'qty'; }).map(function (c) { return rows.map(function (r) { return cell(r, c); }); }));
    var vals = {};
    numCols.forEach(function (c) {
      var rc = DK.readColumn(rows.map(function (r) { return cell(r, c); }), { style: picks[c], fileStyle: fileStyle, integer: c === 'qty' });
      if (rc.conflict) out.conflicts.push({ col: c, a: rc.conflicts[0], b: rc.conflicts[1] });
      else if (rc.ambiguous) out.asks.push({ key: c, col: c, raw: rc.example.raw, dot: rc.example.dot, comma: rc.example.comma });
      vals[c] = rc.values;
      rows.forEach(function (r, k) {
        var raw = cell(r, c), rd = DK.readings(raw);
        if (rd.text && !rd.empty) out.problems.push({ type: 'text', row: rowOf(k), col: c, raw: raw });
        else if (rc.values[k] !== null && rc.values[k] < 0) out.problems.push({ type: 'neg', row: rowOf(k), col: c, raw: raw });
        else if (rd.pct && c !== 'waste') out.problems.push({ type: 'pct', row: rowOf(k), col: c, raw: raw });
      });
    });
    // a percent column (the waste %): «20%», «٢٠٪» and «20 %» are 20, as typed in the tool's own field; the shared reader gives them as the fraction 0.2.
    // A bare number under 1 (Excel keeps 20% as 0.2) is asked once for the column: 20% or 0.2% (critic and coordinator, 2026-12-26)
    numCols.forEach(function (c) {
      if (NUMCOL[c] !== 'waste') return;
      var pk = c + ':pct', bare = [];
      rows.forEach(function (r, k) {
        var raw = cell(r, c), v = vals[c][k]; if (v === null || v === undefined) return;
        if (DK.readings(raw).pct) vals[c][k] = fix9(v * 100); else if (v > 0 && v < 1) bare.push(k);
      });
      if (!bare.length) return;
      if (picks[pk] === 'frac') bare.forEach(function (k) { vals[c][k] = fix9(vals[c][k] * 100); });
      else if (picks[pk] !== 'pct') out.asks.push({ key: pk, col: c, kind: 'pctScale', raw: String(cell(rows[bare[0]], c)), frac: fix9(vals[c][bare[0]] * 100), pct: vals[c][bare[0]] });
    });
    if (vals.packPrice) out.total = vals.packPrice.reduce(function (s, v) { return s + (v || 0); }, 0);
    if (out.asks.length || out.conflicts.length || out.problems.length) return out;
    var dishes = [], byKey = {}, cur = null;
    rows.forEach(function (r, k) {
      var rowNo = rowOf(k), dn = cell(r, 'dish');
      if (r.afterTotal) cur = null; // a row with no dish under a total is more likely a stray line than part of the dish above it: asked, not filled
      if (dn) { var key = DK.nameKey(dn); cur = byKey[key]; if (!cur) { cur = byKey[key] = { id: newId('d'), name: dn, price: '', qty: '', packaging: '', labour: '', chPrice: {}, off: {}, ingredients: [] }; dishes.push(cur); } }
      if (!cur) { out.problems.push({ type: 'noDish', row: rowNo }); return; }
      // a menu sheet names the dish once (a merged cell, or blanks under it): the rows below belong to it, and the page says so before anything is imported
      if (!dn && r.some(function (c) { return c !== ''; })) { var fl = out.filled[out.filled.length - 1]; if (!fl || fl.dish !== cur.name) out.filled.push(fl = { dish: cur.name, rows: [] }); fl.rows.push(rowNo); }
      ['price', 'qty', 'packaging', 'labour'].forEach(function (f) {
        if (!vals[f]) return; var v = vals[f][k]; if (v === null) return;
        if (cur[f] === '') cur[f] = v; else if (cur[f] !== v) out.problems.push({ type: 'twice', row: rowNo, col: f, dish: cur.name, a: cur[f], b: v });
      });
      var gname = cell(r, 'ingredient'), anyNum = ['packPrice', 'packSize', 'use'].some(function (f) { return vals[f] && vals[f][k] !== null; });
      if (!gname && !anyNum) return;
      var pu = unitOf(cell(r, 'packUnit')), uu = unitOf(cell(r, 'unit'));
      if (pu === undefined || pu === null) out.problems.push({ type: 'unit', row: rowNo, col: 'packUnit', raw: cell(r, 'packUnit') });
      if (uu === undefined || uu === null) out.problems.push({ type: 'unit', row: rowNo, col: 'unit', raw: cell(r, 'unit') });
      var v = function (f) { return vals[f] && vals[f][k] !== null ? vals[f][k] : ''; };
      cur.ingredients.push({ id: newId('g'), name: gname, packPrice: v('packPrice'), packSize: v('packSize'), packUnit: pu || 'kg', qty: v('use'), unit: uu || 'g', waste: v('waste') });
    });
    if (!out.problems.length) out.dishes = dishes;
    return out;
  }
  function templateRows(lang) {
    var H = { ar: ['الطبق', 'سعر الصالة', 'المبيعات الشهرية', 'التغليف', 'المكوّن', 'سعر العبوة', 'حجم العبوة', 'وحدة العبوة', 'الكمية في الطبق', 'الوحدة', 'الهدر'],
      en: ['Dish', 'Hall price', 'Monthly sales', 'Packaging', 'Ingredient', 'Pack price', 'Pack size', 'Pack unit', 'Amount per dish', 'Unit', 'Waste'],
      ur: ['ڈش', 'ہال کی قیمت', 'ماہانہ فروخت', 'پیکنگ', 'جزو', 'پیک کی قیمت', 'پیک کا سائز', 'پیک کی اکائی', 'ڈش میں مقدار', 'اکائی', 'ضیاع'] };
    return [H[lang] || H.ar, ['Classic burger', '29', '900', '3.4', 'Ground beef', '150', '5', 'kg', '150', 'g', '4'], ['', '', '', '', 'Brioche bun', '21', '12', 'pc', '1', 'pc', '0']];
  }


  /* ---------- v6 (coordinator 2026-12-25, quality's café month): sales pasted, weeks into a month, dated supplier prices, what to change ---------- */
  /** A pasted sales list (Excel, a POS or an app report): one line per dish and its quantity. Each name is matched to a dish of the menu by its
      exact name or by a name the owner placed before (S.salesNames: nameKey → dish id); nothing else is matched by itself. Repeated names add
      up (a daily report). A quantity is read by the shared reader as a whole count; one that reads two ways is asked, never guessed.
      Returns {rows:[{raw, name, key, qty, ask, err, dish (id|null), how ('name'|'saved'|null)}], byDish {id: qty}, open (rows to place), asks}. */
  function salesRead(text, S) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
    var keyOf = {}; (S.dishes || []).forEach(function (d) { [nm(d.name, 'ar'), nm(d.name, 'en'), nm(d.name, 'ur')].forEach(function (x) { var k = DK.nameKey(x); if (k && keyOf[k] === undefined) keyOf[k] = d.id; }); });
    var saved = S.salesNames || {}, ids = {}; (S.dishes || []).forEach(function (d) { ids[d.id] = 1; });
    var rows = [], byDish = {};
    lines.forEach(function (raw) {
      var cells = raw.indexOf('\t') >= 0 ? raw.split('\t') : raw.indexOf(';') >= 0 ? raw.split(';') : raw.indexOf('|') >= 0 ? raw.split('|') : null, name = '', qt = '';
      if (cells) { cells = cells.map(function (c) { return c.trim(); }).filter(function (c) { return c !== ''; });
        var ni = -1, qi = -1; cells.forEach(function (c, k) { var r = DK.readTyped(c); if (r.text || r.empty) { if (ni < 0) ni = k; } else if (qi < 0 || ni >= 0) qi = k; });
        name = ni >= 0 ? cells[ni] : ''; qt = qi >= 0 ? cells[qi] : ''; }
      else { var m = DK.latinDigits(raw).match(/^(.*?\p{L}.*?)[\s:\-–=×x]*([\d.,٫٬]+)\s*(?:\p{L}{1,8})?\s*$/u); if (m) { name = m[1].trim(); qt = m[2]; } else name = raw.trim(); }
      var row = { raw: raw.trim(), name: name, key: DK.nameKey(name), qty: null, ask: null, err: null, dish: null, how: null };
      if (!row.key) { row.err = 'noName'; rows.push(row); return; }
      if (/^(total|المجموع|الإجمالي|الاجمالي|اجمالي|إجمالي|مجموع|کل|ٹوٹل|subtotal|grand total)$/.test(row.key)) { row.err = 'total'; rows.push(row); return; }
      var r = DK.readTyped(qt, { integer: true });
      if (r.empty || r.text) row.err = 'noQty'; else if (r.ambiguous) row.ask = { dot: r.dot, comma: r.comma, raw: r.raw };
      else if (r.value < 0 || !Number.isInteger(r.value)) row.err = 'badQty'; else row.qty = r.value;
      if (saved[row.key] === '-') row.how = 'notSaved';
      else if (saved[row.key] && ids[saved[row.key]]) { row.dish = saved[row.key]; row.how = 'saved'; }
      else if (keyOf[row.key] !== undefined) { row.dish = keyOf[row.key]; row.how = 'name'; }
      rows.push(row);
    });
    rows.forEach(function (r) { if (r.dish && r.qty !== null) byDish[r.dish] = (byDish[r.dish] || 0) + r.qty; });
    return { rows: rows, byDish: byDish, open: rows.filter(function (r) { return !r.err && !r.dish && r.how !== 'notSaved'; }).length, asks: rows.filter(function (r) { return r.ask; }).length };
  }
  /** Prices with a date (S.priceLog: [{key, price, was, from}]): the pack price of a book entry in effect on a day ('YYYY-MM-DD'). Before the
      first dated change the price is that change's «was»; with no dated change, today's price. */
  function priceOn(S, key, day, current) {
    var log = (S.priceLog || []).filter(function (e) { return e.key === key; }).sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
    if (!log.length) return null;
    if (current !== undefined && current !== null && day >= log[log.length - 1].from) return current; // from the last dated change on, today's price (a later plain edit counts)
    var p = log[0].was; log.forEach(function (e) { if (e.from <= day) p = e.price; });
    return p;
  }
  /** One saved week (S.weeks: [{id, start, qty {dishId: n}}]) priced as on its first day: the menu with that week's quantities and the supplier
      prices in effect then. Returns {start, end, ok, profit, revenue, perDish [{id, qty, profit}], prices [{key, name, price}], A}. */
  function periodEnd(p) { return p.end && p.end >= p.start ? p.end : addDays(p.start, 6); }
  function daysIn(a, b) { return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5) + 1; }
  /** v7: a saved period has the start and end the owner gave ({id, start, end, qty}); a v6 week without an end runs 7 days. Saved periods do not
      overlap: overlaps(S, start, end, exceptId) lists the days of each saved period that a new one would share. */
  function overlaps(S, start, end, exceptId) {
    return (S.weeks || []).filter(function (w) { return w.id !== exceptId; }).map(function (w) { var e = periodEnd(w), a = w.start > start ? w.start : start, b = e < end ? e : end; return a <= b ? { id: w.id, start: w.start, end: e, from: a, to: b } : null; }).filter(Boolean)
      .sort(function (x, y) { return x.from < y.from ? -1 : 1; });
  }
  /** What a saved period keeps (owner 2026-12-26: «ربح ديسمبر المحفوظ 70 ريالًا، يصبح 90 بمجرد تعديل سعر البيع لاحقًا»): the menu as it stood when the
      period was saved (dishes, recipes, prices, channels, VAT, dated supplier prices), without the saved periods themselves. A later edit of the
      menu never moves a saved period; a dated supplier price counts for the periods saved after it is entered. */
  function snapMenu(S) { var m = clone(S); delete m.weeks; delete m.menus; delete m.prevPrices; delete m.picks; delete m.oks; return m; }
  function heldMenu(wk) { return wk && wk.menu && typeof wk.menu === 'object' && Array.isArray(wk.menu.dishes) && Array.isArray(wk.menu.channels) ? wk.menu : null; }
  function weekResult(S0, wk) {
    var held = heldMenu(wk), S = held || S0;
    var m = clone(S); m.period = 'week';
    var book = priceBook(m), used = [];
    book.forEach(function (e) { var p = priceOn(S, e.key, wk.start, e.prices.length === 1 ? m.dishes[e.uses[0].dish].ingredients[e.uses[0].ing].packPrice : undefined); if (p === null || p === undefined) return; e.uses.forEach(function (u) { m.dishes[u.dish].ingredients[u.ing].packPrice = p; }); used.push({ key: e.key, name: e.name, price: p, packSize: e.packSize, packUnit: e.packUnit }); });
    m.dishes.forEach(function (d) { d.qty = wk.qty && wk.qty[d.id] !== undefined ? wk.qty[d.id] : 0; });
    var R = readMenu(m), A = analyse(R), end = periodEnd(wk);
    // a dated supplier price that changes inside the period: the whole period uses its first day's price; the page says so and names the day
    var inside = [];
    book.forEach(function (e) { (S.priceLog || []).forEach(function (l) { if (l.key === e.key && l.from > wk.start && l.from <= end) { var u = used.filter(function (x) { return x.key === e.key; })[0]; inside.push({ key: e.key, name: e.name, used: u ? u.price : null, price: l.price, from: l.from, packSize: e.packSize, packUnit: e.packUnit }); } }); });
    return { id: wk.id, start: wk.start, end: end, days: daysIn(wk.start, end), ok: !!R.ready.total, profit: A.total ? A.total.monthly : null, revenue: A.total ? A.total.revenue : null,
      perDish: A.dishes.map(function (x) { return { id: x.id, qty: x.qty, profit: x.monthly }; }), prices: used, inside: inside, A: A, held: !!held, saved: held ? wk.saved || null : null };
  }
  function addDays(day, n) { var t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) + n * 864e5, d = new Date(t); return d.toISOString().slice(0, 10); }
  /** A month ('YYYY-MM') from its saved weeks: each week belongs to the month it starts in and is priced on its own first day. The sum is exact;
      the page rounds once when it prints. Returns {month, weeks [weekResult], profit, revenue, ok, days (days the weeks cover), daysInMonth, gaps}. */
  function monthResult(S, ym) {
    var weeks = (S.weeks || []).filter(function (w) { return w.start.slice(0, 7) === ym; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }).map(function (w) { return weekResult(S, w); });
    // no route counts the same days twice: a month whose periods share a day with any other saved period has no total until one is deleted
    var overlap = [], all = S.weeks || [];
    all.forEach(function (w, i) { if (w.start.slice(0, 7) !== ym) return; overlaps({ weeks: all.filter(function (x, j) { return j !== i; }) }, w.start, periodEnd(w)).forEach(function (o) { overlap.push({ start: w.start, end: periodEnd(w), other: { start: o.start, end: o.end }, from: o.from, to: o.to }); }); });
    var dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(), ok = weeks.length > 0 && !overlap.length && weeks.every(function (w) { return w.ok; });
    var profit = ok ? weeks.reduce(function (s, w) { return s + w.profit; }, 0) : null, revenue = ok ? weeks.reduce(function (s, w) { return s + w.revenue; }, 0) : null;
    var gaps = []; for (var k = 1; k < weeks.length; k++) if (weeks[k].start !== addDays(weeks[k - 1].end, 1)) gaps.push({ after: weeks[k - 1].end, before: weeks[k].start });
    var last = ym + '-' + (dim < 10 ? '0' : '') + dim, days = 0, spill = [];
    weeks.forEach(function (w) { var e = w.end < last ? w.end : last; days += daysIn(w.start, e); if (w.end > last) spill.push({ start: w.start, end: w.end, out: daysIn(addDays(last, 1), w.end) }); });
    return { month: ym, weeks: weeks, profit: profit, revenue: revenue, ok: ok, days: days, daysInMonth: dim, gaps: gaps, spill: spill, overlap: overlap, legacy: weeks.filter(function (w) { return !w.held; }).length };
  }
  /** What to change, ranked by riyals in the period the quantities are typed for, at the same sales: the app price that ends each loss, the dish to
      take off an app, the ingredient whose rise costs most (against the last dated change or the price kept as last month's). Each move:
      {kind: 'endLoss'|'takeOff'|'rise', dish, ch, ing key, from, to, gain (exact), perDish, qty, note}. Nothing is promised: a higher price can lower
      sales, an order taken off an app can move to another channel or be lost; the gains are at today's quantities. */
  function moves(S) {
    var R = readMenu(S); if (!R.ready.total) return { ready: false, list: [] };
    var A = analyse(R), N = R.N, out = [];
    A.dishes.forEach(function (x) {
      var n = N.dishes[x.i]; if (!x.ok || !x.qty) return;
      x.cells.forEach(function (cell, ci) {
        var c = N.channels[ci]; if (cell.off || !(cell.qty > 0) || !(cell.profit < 0) || halala(cell.profit) > -0.01 || c.kind === 'dine') return;
        var be = breakEven(N, n, c, x.cost.food);
        if (be !== null) { var to = ceilTo(be, 1); if (halala(cellAt(N, n, c, x.cost.food, to).profit) < 0) to = ceilTo(be + 1, 1);
          var g = dishMonthlyWith(N, n, function (m) { m.chPrice[c.id] = to; }) - x.monthly;
          if (g > 0) out.push({ kind: 'endLoss', dish: x.i, ch: c.id, from: cell.price, to: to, gain: g, perDish: cell.profit, qty: cell.qty, profitAfter: cellAt(N, n, c, x.cost.food, to).profit }); }
        out.push({ kind: 'takeOff', dish: x.i, ch: c.id, gain: -cell.monthly, perDish: cell.profit, qty: cell.qty });
      });
    });
    // the ingredient rise that costs most: today's price against the last dated change's «was», or the price kept as last month's
    var book = priceBook(S), prev = S.prevPrices || {};
    book.forEach(function (e) {
      if (e.prices.length !== 1) return;
      var now = R.fields['d' + e.uses[0].dish + '.g' + e.uses[0].ing + '.packPrice'];
      var nowV = null; e.uses.forEach(function (u) { var f = R.N.dishes[u.dish] && R.N.dishes[u.dish].ingredients.filter(function (y) { return y.j === u.ing; })[0]; if (f) nowV = f.packPrice; });
      var log = (S.priceLog || []).filter(function (l) { return l.key === e.key; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
      var was = log.length ? log[log.length - 1].was : prev[e.key] ? prev[e.key].price : null, since = log.length ? log[log.length - 1].from : S.prevAt || null;
      if (nowV === null || was === null || !(nowV > was)) return;
      var cost = 0;
      A.dishes.forEach(function (x) {
        var n = N.dishes[x.i]; if (!x.ok || !x.qty) return;
        var js = e.uses.filter(function (u) { return u.dish === x.i; }).map(function (u) { return u.ing; }); if (!js.length) return;
        var ch = function (m) { m.ingredients.forEach(function (y) { if (js.indexOf(y.j) >= 0) y.packPrice = was; }); }; ch.ing = js[0];
        cost += dishMonthlyWith(N, n, function (m) { m.ingredients.forEach(function (y) { if (js.indexOf(y.j) >= 0) { y.packPrice = was; y.cost = y.packPrice / (y.packSize * UNITS[y.packUnit].f) * y.qty * UNITS[y.unit].f / (1 - y.waste / 100); } }); }) - x.monthly;
      });
      if (cost > 0) out.push({ kind: 'rise', key: e.key, name: e.name, from: was, to: nowV, since: since, gain: cost, dishes: e.uses.length, packSize: e.packSize, packUnit: e.packUnit });
    });
    // v7 (quality, café month): what the owner already typed costs or could earn, each in riyals at today's quantities
    var at = function (N2) { var t = 0; A.dishes.forEach(function (x) { if (x.ok && x.qty) t += analyseDish(N2, N2.dishes[x.i], true).monthly - x.monthly; }); return t; };
    N.channels.forEach(function (c, ci) {
      var sold = A.dishes.some(function (x) { return x.ok && x.qty && !x.cells[ci].off && x.cells[ci].qty > 0; }); if (!sold) return;
      var orders = 0; A.dishes.forEach(function (x) { if (x.ok && x.qty && !x.cells[ci].off) orders += x.cells[ci].qty / (c.items > 0 ? c.items : 1); });
      // 1. the discounts you fund on an app: the profit they take at today's sales
      if (c.kind === 'app' && c.promo > 0) { var N1 = clone(N); N1.channels[ci].promo = 0; var g1 = at(N1); if (g1 > 0) out.push({ kind: 'promo', ch: c.id, pct: c.promo, gain: g1, orders: orders }); }
      // 2. packaging on a channel that packs: what it costs, and what one riyal less per order is worth
      if (c.packaging) { var N2 = clone(N); N2.channels[ci].packaging = false; var g2 = at(N2), N3 = clone(N); N3.channels[ci].bag = (c.bag || 0) - 1; var r1 = at(N3);
        if (g2 > 0) out.push({ kind: 'pack', ch: c.id, gain: g2, perRiyal: r1, orders: orders }); }
      // 3. one rise across a whole app: the smallest whole percent that ends every loss on it, and what it adds
      if (c.kind !== 'dine') {
        var lose = A.losses.filter(function (l) { return l.ch === c.id; });
        if (lose.length >= 2) {
          var need = 0, ok3 = true;
          lose.forEach(function (l) { var x = A.dishes[l.dish], be = breakEven(N, N.dishes[x.i], c, x.cost.food); if (be === null) ok3 = false; else need = Math.max(need, be / x.cells[ci].price - 1); });
          if (ok3) {
            var p = Math.max(1, Math.ceil(need * 100 - 1e-9)), price = function (n) { return halala(channelPrice(n, c) * (1 + p / 100)); };
            var holds = function () { return lose.every(function (l) { var x = A.dishes[l.dish], n = N.dishes[x.i]; return halala(cellAt(N, n, c, x.cost.food, price(n)).profit) >= 0; }); };
            while (!holds() && p < 300) p++;
            if (holds()) { var g3 = 0; A.dishes.forEach(function (x) { var n = N.dishes[x.i]; if (!x.ok || !x.qty || x.cells[ci].off) return; var to = price(n); g3 += dishMonthlyWith(N, n, function (m) { m.chPrice[c.id] = to; }) - x.monthly; });
              if (g3 > 0) out.push({ kind: 'appRise', ch: c.id, pct: p, gain: g3, losses: lose.length }); }
          }
        }
      }
    });
    // 4. hall dishes above your target food cost: the hall price that brings each to the target (app prices stay as they are)
    var dine = N.channels.filter(function (c) { return c.kind === 'dine'; })[0];
    if (R.ready.fc && dine) {
      var tFc = N.targetFc / 100;
      A.dishes.forEach(function (x) {
        var n = N.dishes[x.i]; if (!x.ok || !x.qty || n.off[dine.id] || x.cost.fc === null || !(x.cost.fc > tFc + 1e-9)) return;
        var to = ceilTo(x.cost.food / tFc, 1); if (!(to > x.price)) return;
        var g4 = dishMonthlyWith(N, n, function (m) { N.channels.forEach(function (c2) { if (c2.kind !== 'dine' && !m.off[c2.id]) m.chPrice[c2.id] = channelPrice(n, c2); }); m.price = to; }) - x.monthly;
        if (g4 > 0) out.push({ kind: 'hallFc', dish: x.i, from: x.price, to: to, fc: x.cost.fc, fcAfter: x.cost.food / to, target: tFc, gain: g4 });
      });
    }
    out.sort(function (a, b) { return b.gain - a.gain; });
    // 5. the dishes that leave the most per plate (average over their channels), to push: listed after the riyal moves
    A.dishes.filter(function (x) { return x.ok && x.qty > 0 && x.unitProfit > 0; }).sort(function (a, b) { return b.unitProfit - a.unitProfit; }).slice(0, 3)
      .forEach(function (x) { out.push({ kind: 'push', dish: x.i, perDish: x.unitProfit, gain: 10 * x.unitProfit, push: true }); });
    return { ready: true, list: out, total: A.total.monthly };
  }
  return { lossWhere: lossWhere, snapMenu: snapMenu, heldMenu: heldMenu, salesRead: salesRead, priceOn: priceOn, weekResult: weekResult, periodResult: weekResult, overlaps: overlaps, periodEnd: periodEnd, daysIn: daysIn, monthResult: monthResult, moves: moves, addDays: addDays, sample: sample, blankDish: blankDish, blankChannel: blankChannel, blankMenu: blankMenu, blankIng: blankIng, withIds: withIds, VAT: VAT, UNITS: UNITS, name: nm, chFields: chFields,
    weekly: weekly, txtFor: txtFor, readValue: readValue, readMenu: readMenu, analyse: analyse, evaluate: evaluate, read: read, ingredientCost: ingredientCost, dishCost: dishCost, dishShares: dishShares,
    channelPrice: channelPrice, model: model, cellAt: cellAt, breakEven: breakEven, priceForMarginRaw: priceForMarginRaw, priceForProfitRaw: priceForProfitRaw,
    engineering: engineering, applyAction: applyAction, candidates: candidates, topActions: topActions, channelAdvice: channelAdvice, applyRaise: applyRaise,
    priceList: priceList, priceBook: priceBook, issueText: issueText, describeAction: describeAction, parseTable: parseTable, templateRows: templateRows, unitOf: unitOf,
    money: money, plus: plus, pct: pct, plain: plain, fmt: fmt, ceilTo: ceilTo, halala: halala, clean12: clean12, TXT: TXT };
});
