/* DASHIO Menu Profit engine — recipe costing, channel profit, menu engineering, pricing and the DASHIO reading.
   Built on top of the shared Profit Lens unit-economics engine (../profit-lens/engine.js, window.DashioEngine),
   which it never changes: every dish × channel becomes one Profit Lens model and is priced by its compute().

   Units the user types, all read with DK.num (Arabic-Indic digits, ٫, commas are fine):
     dish:    {name, price (dine-in menu price the guest pays), qty (dishes sold per month, all channels),
               packaging (SAR per dish, only on channels that pack), labour (optional SAR per dish: wages/overhead share),
               chPrice {channelId: price} optional per-channel menu price, ingredients:[…]}
     ingredient: {name, packPrice (SAR you pay for one pack), packSize, packUnit, qty (used per dish), unit, waste (% lost in prep)}
               units: kg g l ml pc. Cost = packPrice / packSize × qty ÷ (1 − waste). Mismatched units (kg vs pc) cost 0 and are flagged.
     channel: {id, kind:'dine'|'own'|'app', name, commission %, fixedFee (SAR per order), promo (% discount you fund),
               payment (% card/gateway fee), delivery (SAR per order, own drivers), packaging (bool), items (dishes per order),
               share (% of dishes sold through it), uplift (% added to the dine-in price on this channel's menu)}
     menu:    {vatRegistered, targetFc %, targetMargin %, channels:[…], dishes:[…]}
   VAT 15%: prices and purchase costs are entered as paid (VAT included where charged). A registered restaurant reclaims
   input VAT on food, packaging, commissions and fees; an unregistered one pays it as cost (Profit Lens rules).
   Food-cost % = food cost ÷ menu price (the same ratio whether or not both are taken net of VAT). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('../_kit/kit.js'), require('../profit-lens/engine.js'));
  else root.MenuEngine = factory(root.DK, root.DashioEngine);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, PL) {
  'use strict';
  var VAT = 0.15;
  function N(v) { var x = DK.num(v, 0); return isFinite(x) ? x : 0; }
  function P(v) { return Math.max(0, N(v)); }                     // non-negative input
  function r2(x) { return Math.round((+x || 0) * 100) / 100; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nm(x, lang) { if (x === null || x === undefined) return ''; return typeof x === 'object' ? (x[lang] || x.ar || x.en || '') : String(x); }
  function ceilTo(x, step) { step = step || 1; return Math.ceil(x / step - 1e-9) * step; }

  /* ---------- recipe costing ---------- */
  var UNITS = { kg: { d: 'm', f: 1000 }, g: { d: 'm', f: 1 }, l: { d: 'v', f: 1000 }, ml: { d: 'v', f: 1 }, pc: { d: 'c', f: 1 } };
  function ingredientCost(ing) {
    var pu = UNITS[ing.packUnit] || UNITS.pc, uu = UNITS[ing.unit] || UNITS.pc;
    var size = P(ing.packSize), price = P(ing.packPrice), q = P(ing.qty), w = Math.min(P(ing.waste), 90) / 100;
    if (pu.d !== uu.d) return { cost: 0, unitCost: 0, error: 'unit' };
    if (!size) return { cost: 0, unitCost: 0, error: price ? 'size' : null };
    var perBase = price / (size * pu.f);                       // SAR per g / ml / piece
    return { cost: perBase * q * uu.f / (1 - w), unitCost: perBase * uu.f, error: null };
  }
  function dishCost(d) {
    var lines = (d.ingredients || []).map(function (ing, j) { var c = ingredientCost(ing); return { j: j, name: ing.name, cost: c.cost, error: c.error }; });
    var food = lines.reduce(function (s, l) { return s + l.cost; }, 0);
    lines.forEach(function (l) { l.share = food > 0 ? l.cost / food : 0; });
    var sorted = lines.slice().sort(function (a, b) { return b.cost - a.cost; });
    var price = P(d.price);
    return { food: food, lines: lines, top: sorted[0] && sorted[0].cost > 0 ? sorted[0] : null, fc: price > 0 ? food / price : null, errors: lines.filter(function (l) { return l.error; }).length };
  }

  /* ---------- channels ---------- */
  function shares(menu) {
    var ch = menu.channels || [], tot = ch.reduce(function (s, c) { return s + P(c.share); }, 0), m = {};
    ch.forEach(function (c) { m[c.id] = tot > 0 ? P(c.share) / tot : 1 / (ch.length || 1); });
    return m;
  }
  function channelPrice(d, ch) {
    var o = d.chPrice && d.chPrice[ch.id] !== undefined && d.chPrice[ch.id] !== null && d.chPrice[ch.id] !== '' ? P(d.chPrice[ch.id]) : null;
    return o !== null && o > 0 ? o : r2(P(d.price) * (1 + N(ch.uplift) / 100));
  }
  /** The Profit Lens model of one dish sold through one channel. */
  function model(menu, d, ch, priceOverride, foodOverride) {
    var ipo = Math.max(P(ch.items) || 1, 1), food = foodOverride !== undefined ? foodOverride : dishCost(d).food;
    return {
      price: priceOverride !== undefined ? priceOverride : channelPrice(d, ch), vatRate: VAT, vatRegistered: !!menu.vatRegistered, returnsRate: 0, returnLoss: 0,
      costs: [
        { key: 'food', kind: 'fixed', value: food, vatable: true, isProduct: true },
        { key: 'packaging', kind: 'fixed', value: ch.packaging ? P(d.packaging) : 0, vatable: true },
        { key: 'labour', kind: 'fixed', value: P(d.labour), vatable: false },
        { key: 'commission', kind: 'percent', value: Math.min(P(ch.commission), 100) / 100, base: 'gross', vatable: true },
        { key: 'appFee', kind: 'fixed', value: P(ch.fixedFee) / ipo, vatable: true },
        { key: 'promo', kind: 'percent', value: Math.min(P(ch.promo), 100) / 100, base: 'net', vatable: false },
        { key: 'payment', kind: 'percent', value: Math.min(P(ch.payment), 100) / 100, base: 'gross', vatable: true },
        { key: 'delivery', kind: 'fixed', value: P(ch.delivery) / ipo, vatable: false }
      ]
    };
  }
  function dishChannel(menu, d, ch) {
    var m = model(menu, d, ch), r = PL.compute(m);
    var parts = {}; r.breakdown.forEach(function (b) { parts[b.key] = b.amount; });
    return { id: ch.id, price: m.price, profit: r.profit, margin: r.margin, net: r.net, vat: r.vat, parts: parts };
  }
  // profit(P) is linear in the price: returns {slope, at0}
  function line(menu, d, ch) {
    var a = PL.compute(model(menu, d, ch, 0)).profit, b = PL.compute(model(menu, d, ch, 100)).profit;
    return { slope: (b - a) / 100, at0: a };
  }
  /** Menu price on a channel that earns `profit` SAR per dish (null when fees eat the whole price). */
  function priceForProfit(menu, d, ch, profit) {
    var L = line(menu, d, ch); if (L.slope <= 1e-9) return null;
    var p = (profit - L.at0) / L.slope; return p > 0 ? r2(p) : 0;
  }
  function priceForMargin(menu, d, ch, targetPct) { return PL.priceFor(model(menu, d, ch), N(targetPct) / 100); }
  function priceForFc(d, targetPct) { var t = N(targetPct) / 100, f = dishCost(d).food; return t > 0 && f > 0 ? r2(f / t) : null; }

  /* ---------- the whole menu ---------- */
  function analyse(menu) {
    var chs = menu.channels || [], sh = shares(menu), dine = chs.filter(function (c) { return c.kind === 'dine'; })[0] || chs[0];
    var tot = { monthly: 0, revenue: 0, food: 0, qty: 0 }, perCh = {};
    chs.forEach(function (c) { perCh[c.id] = { monthly: 0, qty: 0, revenue: 0 }; });
    var dishes = (menu.dishes || []).map(function (d, i) {
      var cost = dishCost(d), inc = !(P(d.price) > 0), q = inc ? 0 : P(d.qty), monthly = 0, rev = 0;
      var cells = chs.map(function (c) {
        var r = dishChannel(menu, d, c), qc = q * sh[c.id];
        r.qty = qc; r.monthly = r.profit * qc; monthly += r.monthly; rev += r.price * qc;
        perCh[c.id].monthly += r.monthly; perCh[c.id].qty += qc; perCh[c.id].revenue += r.price * qc;
        return r;
      });
      var unitProfit = q > 0 ? monthly / q : cells.reduce(function (s, c) { return s + c.profit * sh[c.id]; }, 0);
      var k = menu.vatRegistered ? 1 / (1 + VAT) : 1;
      tot.monthly += monthly; tot.revenue += rev; tot.food += cost.food * q; tot.qty += q;
      return { i: i, name: d.name, incomplete: inc, price: P(d.price), qty: q, cost: cost, cells: cells, monthly: monthly, revenue: rev, unitProfit: unitProfit,
        kitchenMargin: (P(d.price) - cost.food) * k, dineProfit: dine ? cells[chs.indexOf(dine)].profit : null };
    });
    var fcAvg = 0, fcW = 0;
    dishes.forEach(function (x) { if (x.cost.fc !== null) { fcAvg += x.cost.fc * x.price * x.qty; fcW += x.price * x.qty; } });
    var losses = [];
    dishes.forEach(function (x) { if (!x.incomplete) x.cells.forEach(function (c, ci) { if (c.profit < -0.004) losses.push({ dish: x.i, ch: chs[ci].id, kind: chs[ci].kind, perDish: c.profit, monthly: c.monthly, qty: c.qty }); }); });
    losses.sort(function (a, b) { return a.monthly - b.monthly || a.perDish - b.perDish; });
    return { dishes: dishes, channels: chs, shares: sh, perCh: perCh, total: tot, fcAvg: fcW > 0 ? fcAvg / fcW : null, losses: losses, dine: dine };
  }

  /* ---------- menu engineering (popularity × margin) ---------- */
  // classes: star (popular, high margin), workhorse (popular, low margin), puzzle (unpopular, high margin), dead (unpopular, low margin)
  function engineering(menu, measure, A) {
    A = A || analyse(menu);
    var list = A.dishes.filter(function (x) { return x.qty > 0 && !x.incomplete; }), n = list.length, q = list.reduce(function (s, x) { return s + x.qty; }, 0);
    if (!n || !q) return { points: [], popT: 0, marT: 0 };
    var key = measure === 'kitchen' ? 'kitchenMargin' : 'unitProfit';
    var marT = list.reduce(function (s, x) { return s + x[key] * x.qty; }, 0) / q, popT = 0.7 / n;
    var points = list.map(function (x) {
      var mix = x.qty / q, m = x[key], hiP = mix >= popT, hiM = m >= marT;
      return { i: x.i, mix: mix, margin: m, cls: hiP ? (hiM ? 'star' : 'workhorse') : (hiM ? 'puzzle' : 'dead'), losing: x.cells.some(function (c) { return c.profit < -0.004; }) };
    });
    return { points: points, popT: popT, marT: marT };
  }

  /* ---------- actions: concrete changes with their monthly effect ---------- */
  function applyAction(menu, a) {
    var m = clone(menu), d = m.dishes[a.dish]; if (!d) return m;
    if (a.type === 'chPrice') { d.chPrice = d.chPrice || {}; d.chPrice[a.ch] = a.to; }
    else if (a.type === 'price') d.price = a.to;
    else if (a.type === 'ing') { var g = d.ingredients[a.ing]; if (g) g.packPrice = r2(P(g.packPrice) * a.factor); }
    return m;
  }
  function candidates(menu, A) {
    A = A || analyse(menu);
    var out = [], base = A.total.monthly, tFc = N(menu.targetFc) || 30;
    function gainOf(a) { return analyse(applyAction(menu, a)).total.monthly - base; }
    A.dishes.forEach(function (x) {
      var d = menu.dishes[x.i]; if (!x.qty || x.incomplete) return;
      // 1. reprice on a delivery channel that loses money or earns below the target margin:
      //    the price for the target margin, capped at +30% (app menus rarely carry more), never below break-even
      A.channels.forEach(function (c, ci) {
        if (c.kind === 'dine') return;
        var cell = x.cells[ci], tm = (N(menu.targetMargin) || 15) / 100;
        if (cell.qty <= 0 || cell.margin >= tm - 0.005) return;
        var want = PL.priceFor(model(menu, d, c), tm), be = priceForProfit(menu, d, c, 0); if (want === null || be === null) return;
        var to = Math.max(Math.min(ceilTo(want, 1), ceilTo(cell.price * 1.3, 1)), ceilTo(be, 1));
        var a = { type: 'chPrice', dish: x.i, ch: c.id, from: cell.price, to: to, breakEven: ceilTo(be, 0.5), losing: cell.profit < -0.004, perDish: cell.profit };
        if (a.to <= a.from) return;
        a.gain = gainOf(a); if (a.gain > 0.5) out.push(a);
      });
      // 2. dine-in price for the target food cost (capped at +15%)
      if (x.cost.fc !== null && x.cost.fc > tFc / 100 + 0.03) {
        var want = x.cost.food / (tFc / 100), to = Math.min(ceilTo(want, 1), ceilTo(x.price * 1.15, 1));
        if (to > x.price) { var a2 = { type: 'price', dish: x.i, from: x.price, to: to, fcAfter: x.cost.food / to }; a2.gain = gainOf(a2); if (a2.gain > 0.5) out.push(a2); }
      }
      // 3. the ingredient that drives the cost: 10% cheaper (supplier price or portion)
      if (x.cost.top && x.cost.top.share >= 0.3) {
        var a3 = { type: 'ing', dish: x.i, ing: x.cost.top.j, factor: 0.9, share: x.cost.top.share, saving: x.cost.top.cost * 0.1 };
        a3.gain = gainOf(a3); if (a3.gain > 0.5) out.push(a3);
      }
    });
    return out.sort(function (a, b) { return b.gain - a.gain; });
  }
  /** Best actions, one per dish, with the combined monthly profit after all of them. */
  function topActions(menu, k, A) {
    A = A || analyse(menu);
    var picked = [], used = {};
    var all = candidates(menu, A), types = {};
    // first pass: different dishes and at most two of the same lever (app price, hall price, ingredient), so the plan is not three of the same move
    all.forEach(function (a) { if (picked.length < (k || 3) && !used[a.dish] && (types[a.type] || 0) < 2) { picked.push(a); used[a.dish] = 1; types[a.type] = (types[a.type] || 0) + 1; } });
    all.forEach(function (a) { if (picked.length < (k || 3) && !used[a.dish]) { picked.push(a); used[a.dish] = 1; } });
    picked.sort(function (a, b) { return b.gain - a.gain; });
    var after = menu; picked.forEach(function (a) { after = applyAction(after, a); });
    var afterTotal = picked.length ? analyse(after).total.monthly : A.total.monthly;
    return { actions: picked, before: A.total.monthly, after: afterTotal, gain: afterTotal - A.total.monthly, menu: after };
  }
  /** Extra % on a channel's menu (over the dine-in price, per-dish overrides ignored) so that its profit per dish equals the hall's
      (goal 'hall') or its profit reaches the target margin of its sales (goal 'margin'). null when no uplift up to 200% gets there. */
  function upliftTo(menu, chId, goal) {
    var m = clone(menu); m.dishes.forEach(function (d) { if (d.chPrice) delete d.chPrice[chId]; });
    var ch = m.channels.filter(function (c) { return c.id === chId; })[0], A0 = analyse(m);
    if (!ch || ch.kind === 'dine') return null;
    var hall = A0.dine ? A0.perCh[A0.dine.id] : null, tm = (N(menu.targetMargin) || 15) / 100;
    if (goal === 'hall' && !(hall && hall.qty > 0)) return null;
    function ok(u) {
      ch.uplift = u; var p = analyse(m).perCh[chId]; if (!(p.qty > 0)) return true;
      return goal === 'hall' ? p.monthly / p.qty >= hall.monthly / hall.qty - 1e-6 : p.monthly >= tm * p.revenue - 1e-6;
    }
    if (ok(0)) return 0;
    var lo = 0, hi = 200; if (!ok(hi)) return null;
    for (var it = 0; it < 40; it++) { var mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return Math.ceil(hi);
  }
  function upliftToMatch(menu, chId) { return upliftTo(menu, chId, 'hall'); }

  /* ---------- the DASHIO reading ---------- */
  function fmt(n, dec) { return DK.fmt(n, dec); }
  function money(lang, n, dec) { var d = dec === undefined ? (Math.abs(n) >= 100 || Math.abs(r2(n) - Math.round(n)) < 0.005 ? 0 : 2) : dec, s = fmt(Math.abs(n), d), neg = n < -0.004; return lang === 'en' ? (neg ? '−' : '') + 'SAR ' + s : (neg ? '\u2066−' + s + '\u2069' : s) + ' ر.س'; } // isolate keeps the minus on the left of the number in RTL
  function pct(x, dec) { return x === null || !isFinite(x) ? '—' : fmt(x * 100, dec === undefined ? 0 : dec) + '%'; }
  // Arabic counted nouns: 1 one, 2 dual, 3–10 plural, 11+ singular accusative
  function arCount(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : n <= 10 ? n + ' ' + few : n + ' ' + many; }
  function q(lang, s) { return lang === 'en' ? '“' + s + '”' : '«' + s + '»'; }
  var TXT = {
    ar: {
      empty: 'اكتب اسم الطبق وسعره ومكوّناته، وستظهر القراءة هنا فوراً.',
      sum: function (o) {
        return 'المنيو يربح ' + o.monthly + ' شهرياً على الكميات المدخلة' + (o.losses ? '، و' + o.losses + ' تخسر على قنوات التوصيل بمجموع ' + o.lossM + ' شهرياً' : '، ولا يوجد طبق يخسر على أي قناة') +
          (o.gain ? '. أفضل 3 خطوات ترفعه إلى ' + o.after + ' (+' + o.gainP + ').' : '.');
      },
      dishes: function (n) { return arCount(n, 'طبق واحد', 'طبقان', 'أطباق', 'طبقاً'); },
      lossT: function (n) { return n === 1 ? 'طبق يخسر في كل طلب على التوصيل' : arCount(n, '', 'حالتا خسارة', 'حالات خسارة', 'حالة خسارة') + ' على قنوات التوصيل'; },
      lossB: function (items, rest) { return '• ' + items.join('.\n• ') + '.' + (rest ? '\n• و' + arCount(rest, 'حالة أخرى', 'حالتان أخريان', 'حالات أخرى', 'حالة أخرى') + '.' : ''); },
      lossI: function (dish, ch, per, mon) { return q('ar', dish) + ' يخسر ' + per + ' مع كل طبق على ' + q('ar', ch) + ' (' + mon + ' شهرياً)'; },
      lossA: function (dish, ch, from, to, gain) { return 'ارفع سعر ' + q('ar', dish) + ' على ' + q('ar', ch) + ' من ' + from + ' إلى ' + to + ' ⇠ +' + gain + ' شهرياً.'; },
      okT: 'لا يوجد طبق يخسر على أي قناة',
      okB: function (dish, ch, p) { return 'أضعف ربح عندك ' + p + ' للطبق في ' + q('ar', dish) + ' على ' + q('ar', ch) + '.'; },
      okA: 'راجع النسب كلما تغيّر عقد التطبيق أو أسعار المورد.',
      gapT: function (ch, g) { return 'الطبق على ' + q('ar', ch) + ' يربح أقل من الصالة بـ ' + g; },
      gapB: function (hall, app, upH) { return 'متوسط ربح الطبق في الصالة ' + hall + '، وعلى التطبيق ' + app + ' بعد العمولة والخصم والتغليف' + (upH ? '. لتربح مثل الصالة تمامًا تحتاج أسعاراً أعلى بـ ' + upH + '%.' : '.'); },
      gapA: function (u, ch, tm) { return u === null ? 'نسب ' + q('ar', ch) + ' لا تترك ربحاً بأي سعر معقول؛ راجع العقد أو أوقف الأطباق الخاسرة عليه.' : 'اجعل منيو ' + q('ar', ch) + ' أعلى من الصالة بـ ' + u + '% ليصل هامشه إلى ' + tm + '.'; },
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
        chPrice: function (a, dish, ch) { return 'سعر ' + q('ar', dish) + ' على ' + q('ar', ch) + ' ' + a.fromS + ' ⇠ ' + a.toS; },
        price: function (a, dish) { return 'سعر ' + q('ar', dish) + ' ' + a.fromS + ' ⇠ ' + a.toS; },
        ing: function (a, dish, ing) { return q('ar', ing) + ' في ' + q('ar', dish) + ' أرخص 10%'; }
      },
      fcT: function (fc) { return 'متوسط تكلفة الطعام ' + fc; },
      fcB: function (fc, t, n) { return 'المتوسط المرجّح بالمبيعات ' + fc + ' مقابل هدفك ' + t + (n ? '، و' + n + ' فوق الهدف بأكثر من 3 نقاط.' : '، وكل الأطباق قريبة من الهدف.'); },
      fcA: function (dish, to, fc) { return dish ? 'ابدأ بـ ' + q('ar', dish) + ': سعر ' + to + ' يجعل تكلفته ' + fc + '.' : 'حافظ على الأوزان الحالية وراقب أسعار الموردين شهرياً.'; },
      errT: function (n) { return arCount(n, 'مكوّن واحد', 'مكوّنان', 'مكوّنات', 'مكوّناً') + ' بوحدة لا تتوافق مع وحدة الشراء'; },
      errB: 'مثل شراء بالكيلو واستخدام بالحبة؛ هذه المكوّنات محسوبة بصفر حتى تصحّح الوحدة.',
      errA: 'افتح الوصفة وصحّح الوحدة المعلّمة بالأحمر.'
    },
    en: {
      empty: 'Type the dish, its price and its ingredients; the reading appears here at once.',
      sum: function (o) {
        return 'The menu makes ' + o.monthly + ' a month on the quantities entered' + (o.losses ? '; ' + o.losses + ' lose money on delivery channels, ' + o.lossM + ' a month in total' : ', and no dish loses money on any channel') +
          (o.gain ? '. The top 3 actions lift it to ' + o.after + ' (+' + o.gainP + ').' : '.');
      },
      dishes: function (n) { return n === 1 ? 'one dish' : n + ' dishes'; },
      lossT: function (n) { return n === 1 ? 'One dish loses money on every delivery order' : n + ' dish-and-channel pairs lose money on delivery'; },
      lossB: function (items, rest) { return '• ' + items.join('.\n• ') + '.' + (rest ? '\n• And ' + rest + ' more.' : ''); },
      lossI: function (dish, ch, per, mon) { return q('en', dish) + ' loses ' + per + ' per dish on ' + q('en', ch) + ' (' + mon + ' a month)'; },
      lossA: function (dish, ch, from, to, gain) { return 'Raise ' + q('en', dish) + ' on ' + q('en', ch) + ' from ' + from + ' to ' + to + ' → +' + gain + ' a month.'; },
      okT: 'No dish loses money on any channel',
      okB: function (dish, ch, p) { return 'Your thinnest profit is ' + p + ' per dish on ' + q('en', dish) + ' via ' + q('en', ch) + '.'; },
      okA: 'Recheck the rates whenever the app contract or supplier prices change.',
      gapT: function (ch, g) { return 'A dish on ' + q('en', ch) + ' earns ' + g + ' less than in the hall'; },
      gapB: function (hall, app, upH) { return 'Average profit per dish is ' + hall + ' in the hall and ' + app + ' on the app after commission, discounts and packaging' + (upH ? '. Earning exactly what the hall earns would take prices ' + upH + '% higher.' : '.'); },
      gapA: function (u, ch, tm) { return u === null ? q('en', ch) + ' leaves no profit at any reasonable price; renegotiate or pause the losing dishes there.' : 'Price the ' + q('en', ch) + ' menu ' + u + '% above the hall to bring its margin to ' + tm + '.'; },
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
        chPrice: function (a, dish, ch) { return q('en', dish) + ' on ' + q('en', ch) + ' ' + a.fromS + ' → ' + a.toS; },
        price: function (a, dish) { return q('en', dish) + ' price ' + a.fromS + ' → ' + a.toS; },
        ing: function (a, dish, ing) { return q('en', ing) + ' in ' + q('en', dish) + ' 10% cheaper'; }
      },
      fcT: function (fc) { return 'Average food cost ' + fc; },
      fcB: function (fc, t, n) { return 'Sales-weighted average ' + fc + ' against your ' + t + ' target' + (n ? '; ' + n + ' sit more than 3 points above it.' : '; every dish is close to target.'); },
      fcA: function (dish, to, fc) { return dish ? 'Start with ' + q('en', dish) + ': a ' + to + ' price brings it to ' + fc + '.' : 'Keep the current portions and check supplier prices monthly.'; },
      errT: function (n) { return n === 1 ? 'One ingredient uses a unit that does not match its pack' : n + ' ingredients use a unit that does not match the pack'; },
      errB: 'Like buying by the kilo and using by the piece; they count as zero until the unit is fixed.',
      errA: 'Open the recipe and fix the unit marked in red.'
    }
  };
  function describeAction(menu, a, lang) {
    var T = TXT[lang] || TXT.ar, d = menu.dishes[a.dish], dish = nm(d.name, lang), ch = a.ch ? menu.channels.filter(function (c) { return c.id === a.ch; })[0] : null;
    var b = { fromS: money(lang, a.from || 0), toS: money(lang, a.to || 0) };
    if (a.type === 'chPrice') return T.act.chPrice(b, dish, nm(ch.name, lang));
    if (a.type === 'price') return T.act.price(b, dish);
    return T.act.ing(b, dish, nm(d.ingredients[a.ing].name, lang));
  }
  /** Summary sentence + insights for DK.analyst, in 'ar' or 'en'. */
  function read(menu, lang) {
    lang = lang === 'en' ? 'en' : 'ar';
    var T = TXT[lang], A = analyse(menu), ins = [];
    if (!A.dishes.some(function (x) { return !x.incomplete; }) || !A.channels.length) return { summary: T.empty, insights: [], A: A, top: { actions: [], gain: 0, before: 0, after: 0, menu: menu } };
    var chName = function (id) { var c = A.channels.filter(function (x) { return x.id === id; })[0]; return c ? nm(c.name, lang) : id; };
    var dName = function (i) { return nm(menu.dishes[i].name, lang); };
    var top = topActions(menu, 3, A), cand = candidates(menu, A);
    // unit errors first: they silently zero a cost
    var errs = A.dishes.reduce(function (s, x) { return s + x.cost.errors; }, 0);
    if (errs) ins.push({ tone: 'bad', title: T.errT(errs), body: T.errB, action: T.errA });
    // 1. losses on channels
    var delivLoss = A.losses;
    if (delivLoss.length) {
      var items = delivLoss.slice(0, 3).map(function (l) { return T.lossI(dName(l.dish), chName(l.ch), money(lang, -l.perDish), money(lang, -l.monthly, 0)); });
      var w = delivLoss[0], fix = cand.filter(function (a) { return a.type === 'chPrice' && a.dish === w.dish && a.ch === w.ch; })[0];
      ins.push({ tone: 'bad', title: T.lossT(delivLoss.length), body: T.lossB(items, delivLoss.length > 3 ? delivLoss.length - 3 : 0),
        action: fix ? T.lossA(dName(w.dish), chName(w.ch), money(lang, fix.from), money(lang, fix.to), money(lang, fix.gain, 0)) : '' });
    } else {
      var thin = null; A.dishes.forEach(function (x) { x.cells.forEach(function (c) { if (c.qty > 0 && (!thin || c.profit < thin.p)) thin = { d: x.i, ch: c.id, p: c.profit }; }); });
      if (thin) ins.push({ tone: 'good', title: T.okT, body: T.okB(dName(thin.d), chName(thin.ch), money(lang, thin.p)), action: T.okA });
    }
    // 2. the delivery app with the biggest gap to the hall
    if (A.dine) {
      var hall = A.perCh[A.dine.id], hu = hall.qty > 0 ? hall.monthly / hall.qty : null, worst = null;
      A.channels.forEach(function (c) { if (c.kind !== 'app') return; var p = A.perCh[c.id]; if (!(p.qty > 0)) return; var u = p.monthly / p.qty; if (hu !== null && (!worst || u < worst.u)) worst = { c: c, u: u }; });
      if (worst && hu !== null && hu - worst.u > 0.5) {
        var upM = upliftTo(menu, worst.c.id, 'margin'), upH = upliftTo(menu, worst.c.id, 'hall');
        ins.push({ tone: 'warn', title: T.gapT(nm(worst.c.name, lang), money(lang, hu - worst.u)), body: T.gapB(money(lang, hu), money(lang, worst.u), upH), action: T.gapA(upM, nm(worst.c.name, lang), pct((N(menu.targetMargin) || 15) / 100)), upliftCh: worst.c.id, uplift: upM });
      }
    }
    // 3. cost driver of the dish with the highest food cost
    // the dish whose food cost costs the most money above target (excess food-cost % × monthly sales), else the highest food cost %
    var tFc0 = (N(menu.targetFc) || 30) / 100, stake = function (x) { return (x.cost.fc - tFc0) * x.price * x.qty; };
    var hi = A.dishes.filter(function (x) { return x.cost.fc !== null && x.cost.top && x.qty > 0; }).sort(function (a, b) { return stake(b) - stake(a) || b.cost.fc - a.cost.fc; })[0];
    if (hi) {
      var g = cand.filter(function (a) { return a.type === 'ing' && a.dish === hi.i; })[0];
      var gain = g ? g.gain : analyse(applyAction(menu, { type: 'ing', dish: hi.i, ing: hi.cost.top.j, factor: 0.9 })).total.monthly - A.total.monthly;
      ins.push({ tone: hi.cost.fc > (N(menu.targetFc) || 30) / 100 + 0.03 ? 'warn' : 'info', title: T.drvT(nm(hi.cost.top.name, lang), dName(hi.i), pct(hi.cost.top.share)),
        body: T.drvB(pct(hi.cost.fc), money(lang, hi.cost.food), money(lang, hi.price)), action: T.drvA(money(lang, gain, 0)) });
    }
    // 4. menu engineering
    var E = engineering(menu, 'true', A), byMix = function (a, b) { return b.margin - a.margin; };
    var puz = E.points.filter(function (p) { return p.cls === 'puzzle'; }).sort(byMix)[0], dead = E.points.filter(function (p) { return p.cls === 'dead'; }).sort(function (a, b) { return a.margin - b.margin; })[0];
    if (puz || dead) {
      var pz = puz ? { n: dName(puz.i), m: money(lang, puz.margin), mix: pct(puz.mix) } : null, dd = dead ? { n: dName(dead.i), m: money(lang, dead.margin), mix: pct(dead.mix) } : null;
      ins.push({ tone: 'info', title: T.engT(pz && pz.n, dd && dd.n), body: T.engB(pz, dd), action: T.engA(pz && pz.n, dd && dd.n) });
    }
    // 5. top actions
    if (top.actions.length) {
      ins.push({ tone: 'good', title: T.topT(money(lang, top.gain, 0)), body: T.topB(top.actions.map(function (a, k) { return (k + 1) + ') ' + describeAction(menu, a, lang) + ' (+' + money(lang, a.gain, 0) + ')'; })), action: T.topA });
    }
    // 6. average food cost
    if (A.fcAvg !== null && ins.length < 6) {
      var t = (N(menu.targetFc) || 30) / 100, over = A.dishes.filter(function (x) { return x.cost.fc !== null && x.cost.fc > t + 0.03; }).sort(function (a, b) { return b.cost.fc - a.cost.fc; });
      var first = over.filter(function (x) { return !hi || x.i !== hi.i; })[0] || over[0], to = first ? Math.min(ceilTo(first.cost.food / t, 1), ceilTo(first.price * 1.15, 1)) : null;
      ins.push({ tone: A.fcAvg > t + 0.03 ? 'warn' : 'good', title: T.fcT(pct(A.fcAvg)), body: T.fcB(pct(A.fcAvg), pct(t), over.length ? T.dishes(over.length) : 0),
        action: T.fcA(first ? dName(first.i) : null, first ? money(lang, to) : null, first ? pct(first.cost.food / to) : null) });
    }
    var lossM = delivLoss.reduce(function (s, l) { return s + l.monthly; }, 0), lossDishes = {}; delivLoss.forEach(function (l) { lossDishes[l.dish] = 1; });
    var nLoss = Object.keys(lossDishes).length;
    var summary = T.sum({ monthly: money(lang, A.total.monthly, 0), losses: nLoss ? T.dishes(nLoss) : 0, lossM: money(lang, -lossM, 0),
      gain: top.gain > 0.5, after: money(lang, top.after, 0), gainP: A.total.monthly > 0 ? pct(top.gain / A.total.monthly) : money(lang, top.gain, 0) });
    return { summary: summary, insights: ins.slice(0, 6), A: A, top: top };
  }

  /* ---------- synthetic sample: «برجر وكافيه الورد», a fictional Riyadh burger & coffee place ---------- */
  function ing(ar, en, packPrice, packSize, packUnit, qty, unit, waste) { return { name: { ar: ar, en: en }, packPrice: packPrice, packSize: packSize, packUnit: packUnit, qty: qty, unit: unit, waste: waste || 0 }; }
  function sample() {
    return {
      name: { ar: 'برجر وكافيه الورد', en: 'Al Ward Burger & Café' }, vatRegistered: true, targetFc: 30, targetMargin: 12,
      channels: [
        { id: 'dine', kind: 'dine', name: { ar: 'الصالة والسفري', en: 'Dine-in & takeaway' }, commission: 0, fixedFee: 0, promo: 0, payment: 1.2, delivery: 0, packaging: false, items: 2.5, share: 40, uplift: 0 },
        { id: 'own', kind: 'own', name: { ar: 'توصيل المطعم', en: 'Own delivery' }, commission: 0, fixedFee: 0, promo: 0, payment: 2, delivery: 9, packaging: true, items: 2.5, share: 8, uplift: 0 },
        { id: 'appA', kind: 'app', name: { ar: 'تطبيق توصيل (أ)', en: 'Delivery app (A)' }, commission: 25, fixedFee: 3, promo: 10, payment: 0, delivery: 0, packaging: true, items: 2, share: 34, uplift: 0 },
        { id: 'appB', kind: 'app', name: { ar: 'تطبيق توصيل (ب)', en: 'Delivery app (B)' }, commission: 18, fixedFee: 3, promo: 0, payment: 0, delivery: 0, packaging: true, items: 2.2, share: 18, uplift: 0 }
      ],
      dishes: [
        { name: { ar: 'برجر الورد الكلاسيكي', en: 'Al Ward classic burger' }, price: 29, qty: 900, packaging: 3.4, labour: 4, ingredients: [
          ing('لحم بقري مفروم', 'Ground beef', 150, 5, 'kg', 150, 'g', 4), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('جبنة شيدر شرائح', 'Cheddar slices', 78, 84, 'pc', 1, 'pc'), ing('خس وطماطم وبصل', 'Lettuce, tomato, onion', 9, 1, 'kg', 45, 'g', 18),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 30, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: { ar: 'دبل تشيز برجر', en: 'Double cheeseburger' }, price: 39, qty: 520, packaging: 3.6, labour: 4.5, ingredients: [
          ing('لحم بقري مفروم', 'Ground beef', 150, 5, 'kg', 280, 'g', 4), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('جبنة شيدر شرائح', 'Cheddar slices', 78, 84, 'pc', 2, 'pc'), ing('بصل مكرمل', 'Caramelised onion', 9, 1, 'kg', 40, 'g', 30),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 35, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: { ar: 'برجر دجاج مقرمش', en: 'Crispy chicken burger' }, price: 26, qty: 610, packaging: 3.4, labour: 3.5, ingredients: [
          ing('صدر دجاج', 'Chicken breast', 27, 1, 'kg', 170, 'g', 10), ing('خلطة تتبيل وبقسماط', 'Coating & spice mix', 19, 1, 'kg', 40, 'g'),
          ing('زيت قلي', 'Frying oil', 75, 18, 'l', 40, 'ml'), ing('خبز برجر بريوش', 'Brioche bun', 21, 12, 'pc', 1, 'pc'),
          ing('صوص الورد', 'Al Ward sauce', 24, 1, 'kg', 30, 'g'), ing('بطاطس مجمدة', 'Frozen fries', 32, 2.5, 'kg', 130, 'g', 6)] },
        { name: { ar: 'بطاطس بالجبنة', en: 'Cheese fries' }, price: 15, qty: 700, packaging: 1.1, labour: 1, ingredients: [
          ing('بطاطس مجمدة', 'Frozen fries', 34, 2.5, 'kg', 220, 'g', 6), ing('صوص جبنة', 'Cheese sauce', 36, 1, 'kg', 60, 'g'), ing('زيت قلي', 'Frying oil', 75, 18, 'l', 30, 'ml')] },
        { name: { ar: 'ساندويتش حلومي', en: 'Halloumi sandwich' }, price: 22, qty: 170, packaging: 1.6, labour: 2.5, ingredients: [
          ing('جبنة حلومي', 'Halloumi', 46, 1, 'kg', 120, 'g'), ing('خبز تورتيلا', 'Tortilla wrap', 16, 10, 'pc', 1, 'pc'),
          ing('خضار ونعناع', 'Greens & mint', 12, 1, 'kg', 50, 'g', 20), ing('صوص زعتر', 'Zaatar dressing', 22, 1, 'kg', 25, 'g')] },
        { name: { ar: 'سلطة سيزر بالدجاج', en: 'Chicken Caesar salad' }, price: 27, qty: 140, packaging: 1.8, labour: 2.5, ingredients: [
          ing('صدر دجاج', 'Chicken breast', 27, 1, 'kg', 120, 'g', 10), ing('خس روماني', 'Romaine lettuce', 14, 1, 'kg', 150, 'g', 25),
          ing('صوص سيزر', 'Caesar dressing', 38, 1, 'kg', 45, 'g'), ing('جبنة بارميزان', 'Parmesan', 120, 1, 'kg', 15, 'g'), ing('خبز محمص', 'Croutons', 18, 1, 'kg', 25, 'g')] },
        { name: { ar: 'لاتيه', en: 'Latte' }, price: 16, qty: 820, packaging: 0.9, labour: 1.5, ingredients: [
          ing('بن إسبريسو', 'Espresso beans', 125, 1, 'kg', 18, 'g'), ing('حليب طازج', 'Fresh milk', 7, 1, 'l', 220, 'ml', 5), ing('كوب وغطاء', 'Cup & lid', 45, 100, 'pc', 1, 'pc')] },
        { name: { ar: 'قهوة V60 مختصة', en: 'Specialty V60 coffee' }, price: 21, qty: 300, packaging: 0.9, labour: 2, ingredients: [
          ing('بن مختص', 'Specialty beans', 95, 0.25, 'kg', 18, 'g'), ing('فلتر ورقي', 'Paper filter', 30, 100, 'pc', 1, 'pc'), ing('كوب وغطاء', 'Cup & lid', 45, 100, 'pc', 1, 'pc')] },
        { name: { ar: 'كيكة العسل', en: 'Honey cake slice' }, price: 18, qty: 260, packaging: 1.2, labour: 1, ingredients: [
          ing('كيكة العسل كاملة (12 شريحة)', 'Whole honey cake (12 slices)', 54, 12, 'pc', 1, 'pc', 4)] },
        { name: { ar: 'ليمون بالنعناع', en: 'Mint lemonade' }, price: 14, qty: 340, packaging: 0.9, labour: 1, ingredients: [
          ing('عصير ليمون', 'Lemon juice', 14, 1, 'l', 60, 'ml'), ing('نعناع طازج', 'Fresh mint', 30, 1, 'kg', 8, 'g', 25),
          ing('شراب سكر', 'Sugar syrup', 12, 1, 'l', 40, 'ml'), ing('ثلج وكوب', 'Ice & cup', 40, 100, 'pc', 1, 'pc')] }
      ]
    };
  }
  function blankDish(lang) { return { name: lang === 'en' ? 'My dish' : 'طبقي', price: '', qty: '', packaging: '', labour: '', ingredients: [{ name: '', packPrice: '', packSize: '', packUnit: 'kg', qty: '', unit: 'g', waste: '' }] }; }

  return { sample: sample, blankDish: blankDish, VAT: VAT, UNITS: UNITS, num: N, name: nm, ingredientCost: ingredientCost, dishCost: dishCost, shares: shares, channelPrice: channelPrice, model: model,
    dishChannel: dishChannel, priceForProfit: priceForProfit, priceForMargin: priceForMargin, priceForFc: priceForFc, analyse: analyse, engineering: engineering,
    applyAction: applyAction, candidates: candidates, topActions: topActions, upliftToMatch: upliftToMatch, upliftTo: upliftTo, describeAction: describeAction, read: read, money: money, pct: pct, ceilTo: ceilTo };
});
