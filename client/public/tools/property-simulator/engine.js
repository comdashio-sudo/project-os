/* Property Simulator engine: pure, no document. One home bought to rent, walked month by month, then sold at the end of the holding time.
   p = {price, down (0..1), buy (0..1 of price), extra (SAR at the purchase), rate (yearly, on the remaining balance), years, early (months of profit paid when the
   loan is cleared at the sale), rent (a month), every (months of rent each payment covers, in advance), wait (months before the first tenant, year 1 only), empty
   (months a year), upkeep (0..1 of rent collected), fees (a year, paid in its first month), rentUp, priceUp (yearly), hold (years), sell (0..1 of the sale price),
   worth0 (what the home is worth on the day of purchase, when that is not the price paid), alt (0..1 a year: what the same money would earn elsewhere, or null)}
   Yearly return: the rate at which the money put in, what each year leaves (counted at its end) and the sale come to nothing. No zakat, tax or inflation. */
(function (root) {
  'use strict';
  var MAXY = 30;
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
  /** The yearly rate behind an instalment a bank offers, or null when no rate from 0 to 100% gives it. */
  function rateOf(loan, pay, months) {
    if (!(loan > 0) || !(months > 0) || pay < loan / months - 0.005 || pay > pmt(loan, 1, months)) return null; if (pay <= loan / months) return 0;
    var lo = 0, hi = 1; for (var k = 0; k < 100; k++) { var mid = (lo + hi) / 2; if (pmt(loan, mid, months) < pay) lo = mid; else hi = mid; } return (lo + hi) / 2;
  }
  function run(p) {
    var own = p.price * p.down + p.price * p.buy + (p.extra || 0), loan = p.price * (1 - p.down), n = Math.round(p.years * 12), pay = pmt(loan, p.rate, n), bal = loan, flows = [-own], years = [], cum = -own;
    var got = 12 - p.empty, every = p.every || 1, wait = p.wait || 0, worth0 = p.worth0 || p.price, cash = 0, low = 0, lowAt = 0, months = [];
    for (var y = 1; y <= p.hold; y++) {
      var off = y === 1 ? wait : 0, let_ = Math.max(0, got - off), rent = p.rent * Math.pow(1 + p.rentUp, y - 1), collected = rent * let_, upkeep = collected * p.upkeep, paid = 0, interest = 0;
      for (var m = 1; m <= 12; m++) {
        var k = m - 1 - off, here = k < 0 ? 0 : Math.max(0, Math.min(1, let_ - k)), inn = k >= 0 && k < let_ && k % every === 0 ? rent * Math.min(every, let_ - k) : 0, x = 0;
        if (bal <= 0.005) bal = 0; else { var i = bal * p.rate / 12; x = Math.min(pay, bal + i); bal = bal + i - x; paid += x; interest += i; }
        var move = inn - rent * here * p.upkeep - (m === 1 ? p.fees : 0) - x; cash += move; if (cash < low - 1e-9) { low = cash; lowAt = (y - 1) * 12 + m; } months.push({ m: (y - 1) * 12 + m, rent: inn, upkeep: rent * here * p.upkeep, fees: m === 1 ? p.fees : 0, paid: x, move: move, cash: cash });
      }
      var net = collected - upkeep - p.fees - paid; cum += net;
      var worth = worth0 * Math.pow(1 + p.priceUp, y), stop = bal * p.rate / 12 * (p.early || 0), out = worth * (1 - p.sell) - bal - stop;
      years.push({ year: y, collected: collected, upkeep: upkeep, fees: p.fees, paid: paid, interest: interest, net: net, balance: bal, worth: worth, stop: stop, sale: out, gain: cum + out });
      flows.push(net);
    }
    var last = years[years.length - 1]; flows[flows.length - 1] += last.sale;
    var first = years[0], ahead = null; for (var q = 0; q < years.length; q++) if (years[q].gain >= 0) { ahead = years[q].year; break; }
    // an ordinary first year: every month the home is let, the wait for the first tenant aside
    var keep = got * (1 - p.upkeep), full = p.rent * got, up = full * p.upkeep, net1 = full - up - p.fees - first.paid, alt = p.alt || 0;
    var later = flows.slice(1).reduce(function (a, f, t) { return a + f * Math.pow(1 + alt, p.hold - t - 1); }, 0), there = own * Math.pow(1 + alt, p.hold);
    return { own: own, loan: loan, pay: pay, rate: p.rate, years: years, flows: flows, months: months, irr: irr(flows), monthly: net1 / 12, firstYear: first.net, gross: p.rent * 12 / p.price, yield: (full - up - p.fees) / (p.price * (1 + p.buy) + (p.extra || 0)),
      evenRent: keep > 0 ? (p.fees + first.paid) / keep : null, gain: last.gain, sale: last.sale, ahead: ahead, low: low, lowAt: lowAt, here: later, there: there, edge: later - there,
      month: { rent: p.rent, empty: -p.rent * p.empty / 12, upkeep: -up / 12, fees: -p.fees / 12, pay: -first.paid / 12, net: net1 / 12 } };
  }
  /** What the owner fears, each as a change to the same home. They can be put together. */
  var SHOCKS = {
    empty: function (p) { return { empty: Math.min(12, p.empty + 2) }; },
    rent: function (p) { return { rent: p.rent * 0.9 }; },
    rate: function (p) { return { rate: p.rate + 0.02 }; },
    flat: function (p) { return { priceUp: Math.min(0, p.priceUp) }; },
    fall: function (p) { return { priceUp: Math.pow(Math.pow(1 + p.priceUp, p.hold) * 0.85, 1 / p.hold) - 1 }; }
  };
  function apply(p, on) { return on.reduce(function (q, k) { return Object.assign({}, q, SHOCKS[k](q)); }, Object.assign({}, p)); }
  /** Which worries can happen to this home: with no loan the rate is nobody's worry. */
  function fears(p) { return Object.keys(SHOCKS).filter(function (k) { return k !== 'rate' || p.down < 1; }); }
  /** Each fear alone against the plan as it stands: the one that costs most first. */
  function rank(p) { var base = run(p); return fears(p).map(function (k) { var r = run(apply(p, [k])); return { id: k, monthly: r.monthly - base.monthly, gain: r.gain - base.gain, left: r.gain, irr: r.irr }; }).sort(function (a, b) { return a.gain - b.gain; }); }
  /** The most to pay for this home so that it still gives `want` a year, everything else as it is (null when no price does). */
  function maxPrice(p, want) {
    var f = function (x) { var r = run(Object.assign({}, p, { price: x })); return r.irr === null ? (r.gain > 0 ? 1 : -1) : r.irr - want; };
    var lo = p.price * 0.05, hi = p.price * 5; if (f(lo) < 0) return null; if (f(hi) > 0) return hi;
    for (var k = 0; k < 60; k++) { var mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; } return lo;
  }

  /* ---------- the verdict and how far each figure can go ---------- */
  /** no: the money does better elsewhere, or the home loses · tight: it wins, but takes from your pocket each month or one worry alone turns it into a loss · good */
  function judge(p) {
    var r = run(p), worst = rank(p)[0], c = [{ id: 'edge', ok: r.edge > 0 }, { id: 'gain', ok: r.gain > 0 }, { id: 'cover', ok: r.monthly >= 0 }, { id: 'worst', ok: worst.left > 0, fear: worst.id, left: worst.left }];
    return { verdict: !c[0].ok || !c[1].ok ? 'no' : c[2].ok && c[3].ok ? 'good' : 'tight', conds: c };
  }
  /** One figure moved alone, the rest as they are: the furthest it goes with the home still doing better than the other place. null: that figure alone is not enough. */
  function limits(p) {
    var w0 = p.worth0 || p.price, win = function (ch) { return run(Object.assign({}, p, { worth0: w0 }, ch)).edge >= 0; };
    /** from: a value that should win, to: one that should not; rounded to the winning side */
    function edge(from, to, step, key) {
      var t = function (v) { var c = {}; c[key] = v; return win(c); }; if (!t(from)) return null; if (t(to)) return Infinity; var good = from, bad = to;
      for (var k = 0; k < 60; k++) { var mid = (good + bad) / 2; if (t(mid)) good = mid; else bad = mid; }
      var up = from > to, v = (up ? Math.ceil(good / step - 1e-6) : Math.floor(good / step + 1e-6)) * step; v = Math.round(v * 1e6) / 1e6; if (!t(v)) v = Math.round((v + (up ? step : -step)) * 1e6) / 1e6; return t(v) ? v : null;
    }
    return { price: edge(Math.max(1000, w0 * 0.05), w0 * 5, 1000, 'price'), rent: edge(p.rent * 10, 0, 10, 'rent'), empty: edge(0, 12, 0.1, 'empty'), rate: p.down < 1 ? edge(0, 0.5, 0.0005, 'rate') : undefined, priceUp: edge(0.3, -0.3, 0.001, 'priceUp') };
  }

  /* ---------- a home as a person types it ---------- */
  var BOX = ['price', 'buy', 'extra', 'down', 'rate', 'pay', 'years', 'early', 'rent', 'wait', 'empty', 'upkeep', 'fees', 'rentUp', 'hold', 'priceUp', 'sell'];
  function given(v) { return typeof v === 'number' && isFinite(v); }
  function used(h, k) { return h.cash && ['down', 'rate', 'pay', 'years', 'early'].indexOf(k) >= 0 ? false : k === 'rate' ? h.rateKind !== 'pay' : k === 'pay' ? h.rateKind === 'pay' : true; }
  /** What no verdict can do without: an empty one is asked for, never taken for 0. */
  function missing(h) { return ['price', 'buy', 'down', 'rate', 'pay', 'years', 'rent', 'empty', 'upkeep', 'hold'].filter(function (k) { return used(h, k) && (!given(h[k]) || (k === 'price' || k === 'rent' || k === 'hold' || k === 'years') && !(h[k] > 0)); }); }
  /** The other boxes left empty: counted as 0, and said so by name. */
  function skipped(h) { return ['extra', 'early', 'wait', 'fees', 'rentUp', 'priceUp', 'sell'].filter(function (k) { return used(h, k) && !given(h[k]); }); }
  /** h (typed) and alt % → what run() takes, or {bad: why} when the figures cannot stand together. */
  function plan(h, alt) {
    var z = function (k) { return given(h[k]) ? h[k] : 0; }, price = h.price, down = h.cash ? 1 : h.downKind === 'sar' ? h.down / price : h.down / 100;
    if (down > 1 + 1e-9) return { bad: 'down' }; down = Math.min(1, down); var loan = price * (1 - down), rate = z('rate') / 100;
    if (!h.cash && down < 1 && h.rateKind === 'pay') { rate = rateOf(loan, h.pay, Math.round(h.years * 12)); if (rate === null) return { bad: h.pay < loan / Math.round(h.years * 12) ? 'payLow' : 'payHigh' }; }
    return { price: price, down: down, buy: z('buy') / 100, extra: z('extra'), rate: rate, years: h.cash ? 1 : h.years, early: down < 1 ? z('early') : 0, rent: h.rentKind === 'year' ? h.rent / 12 : h.rent, every: h.rentEvery || 1, wait: z('wait'), empty: z('empty'), upkeep: z('upkeep') / 100, fees: z('fees'), rentUp: z('rentUp') / 100, hold: h.hold, priceUp: z('priceUp') / 100, sell: z('sell') / 100, alt: given(alt) ? alt / 100 : null };
  }
  function blank() { return { kind: 'flat', name: '', cash: false, downKind: 'pct', rateKind: 'rate', rentKind: 'month', rentEvery: 1, price: '', buy: '', extra: '', down: '', rate: '', pay: '', years: '', early: '', rent: '', wait: '', empty: '', upkeep: '', fees: '', rentUp: '', hold: '', priceUp: '', sell: '' }; }
  /** «750 ألف», «1.2 مليون», «مليون و200 ألف», «نص مليون», «750k»; null when the words are not only that. */
  function scaled(s) {
    var t = String(s).trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' '), K = '(?:الف|الاف|ك|k|thousand)', N = '(\\d{1,4}(?:[.,]\\d{1,3})?)', f = function (x) { return Number(String(x).replace(',', '.')); }, m, r = function (x) { return Math.round(x * 100) / 100; };
    if (/^(?:نص|نصف) مليون$/.test(t)) return 500000; if (/^ربع مليون$/.test(t)) return 250000; if (/^(?:ثلاث|ثلاثه|3) ?(?:ارباع) مليون$/.test(t)) return 750000;
    if ((m = new RegExp('^' + N + ' ?' + K + '$').exec(t))) return r(f(m[1]) * 1e3);
    if ((m = new RegExp('^(?:' + N + ' ?)?(?:مليون|مليونين|million|mn|m)(?: و ?(نص|نصف|ربع)|(?: و ?| )' + N + ' ?' + K + '?)?$').exec(t))) {
      var a = m[1] ? f(m[1]) : /مليونين/.test(t) ? 2 : 1; if (!m[1] && !/مليون/.test(t)) return null; if (m[1] && /مليونين/.test(t)) return null;
      var b = m[2] ? (m[2] === 'ربع' ? 250000 : 500000) : m[3] ? f(m[3]) * 1e3 : 0; return b >= 1e6 ? null : r(a * 1e6 + b);
    }
    return null;
  }
  /** What an advertisement says of price, rent, kind and place: only figures that stand beside their word; the rest is handed back (left), never guessed. */
  function ad(text) {
    var t = String(text || '').slice(0, 6000).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[٬]/g, ',').replace(/٫/g, '.').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/ؤ/g, 'و').toLowerCase(), out = { left: [] }, m;
    var RENT = /(ايجار|موجر|موجره|دخل|مدخول|rent|rented|income|يوجر)/, BID = /(سوم|عرض عليه|عرض علينا|\bbid\b|\boffered\b)/, PRICE = /(سعر|مطلوب|المطلوب|للبيع|البيع|بيعها|بيعه|بمبلغ|الحد|price|asking|for sale|قيمه)/, SKIP = /(متر|م2|م²|مساحه|جوال|هاتف|واتس|ترخيص|رخصه|رقم|قسط|دفعه|مقدم|عموله|سعي|رسوم|خدمات|صيانه|اتحاد|تامين|تقييم|تثمين|بدلا من|(?:^|\s)كان|سابق|قبل الخصم|area|sqm|phone|licen|deposit|instal|down payment|fees|charge|maintenance|valuation|valued|\bwas\b)/, meter = [], area = [];
    var re = /(?:نص|نصف|ربع) مليون|(?:\d[\d.,]*\s?)?(?:مليونين|مليون)(?:\s?و\s?(?:نصف|نص|ربع|\d{1,3}(?:\s?(?:الف|ك))?))?|\d[\d.,]*\s?(?:الف|الاف|k|m|million|thousand)(?![a-z\u0621-\u064a])|\d[\d.,]*\d|\d/g, seen = [];
    while ((m = re.exec(t))) {
      var raw = m[0].replace(/[.,]+$/, ''), v = amount(raw), from = Math.max(t.lastIndexOf('\n', m.index - 1) + 1, m.index - 40), end = t.indexOf('\n', m.index); if (end < 0) end = t.length; var a = t.slice(from, m.index), b = t.slice(m.index + m[0].length, Math.min(end, m.index + m[0].length + 22));
      if (seen.length && seen[seen.length - 1].to > from) a = t.slice(seen[seen.length - 1].to, m.index).replace(/^\s?(متر( مربع)?|م2|م²|م(?=[\s،,.])|sqm|sq\.? ?m)/, ''); if (/^\s?(%|٪)/.test(b)) continue;
      if (v !== null && v < 1000 && /^\s?(سنوات|سنين|سنه|اعوام|عام|اشهر|شهور|شهر|دفعات|years?|months?|yrs?)/.test(b)) continue; seen.push({ to: m.index + m[0].length }); if (v >= 20 && v <= 20000 && !/(شارع|واجهه|عرض|street)[^\d]*$/.test(a) && (/^\s?(متر|م2|م²|م(?=[\s،,.]|$)|sqm|sq\.? ?m)/.test(b) || /(مساحه|area)[^\d]{0,14}$/.test(a)) && !/(سعر|قيمه) (ال)?متر/.test(a)) area.push(v); if (v === null || v < 1000 || /^(05|9665|5\d{8}$)/.test(raw)) continue;
      var last = function (q, s) { var i = -1, x, g = new RegExp(q.source, 'g'); while ((x = g.exec(s))) i = x.index; return i; }, r = last(RENT, a), p = last(PRICE, a), k = last(SKIP, a), bd = last(BID, a), after = b.split(/[،,.؛;|\-]|\sو/)[0], what = bd >= 0 && bd > r && bd > k && bd > p ? 'bid' : k > r && k > p ? 'skip' : r < 0 && p < 0 ? (RENT.test(after) ? 'rent' : /^\s?(متر|م2|م²|م\b|sqm)/.test(b) ? 'skip' : '') : r > p || r >= 0 && /بمبلغ/.test(a.slice(p, p + 7)) ? 'rent' : 'price';
      if (/^(19|20)\d\d$/.test(raw) && !/^\s?(ريال|ر\.?س|sar)/.test(b)) what = 'skip'; // a year
      if (/(سعر|قيمه) (ال)?متر/.test(a.split(/[،,.\n]/).pop()) || /^\s?(ريال |ر\.س |sar )?(لل|\/|per )\s?(متر|م2|م²|sqm|sq)/.test(b)) { meter.push(v); what = 'skip'; } else if (/^\s?(متر|م2|sqm)/.test(b)) what = 'skip'; var near = a.slice(-22) + ' ' + b, per = /(سنوي|سنه|السنه|year|annual|yearly)/.test(near) ? 'year' : /(شهري|شهر|month)/.test(near) ? 'month' : '';
      if (what === '' && per && !/(للبيع|سعر)/.test(near) && v < 400000) what = 'rent'; var was = seen[seen.length - 2]; if (what === '' && was && (was.what === 'price' || was.what === 'rent') && /^[^\d\n]{0,12}(?:\s(?:الي|حتي|لين|to|till)|[-–])\s*$/.test(a)) { what = was.what; per = per || was.per; } // «650 to 700»: two figures, so neither is chosen
      seen[seen.length - 1] = { to: m.index + m[0].length, v: v, what: what, per: per, raw: m[0].trim(), sure: /[^\d.,]/.test(raw) || v >= 100000 };
    }
    seen = seen.filter(function (x) { return x.what !== undefined && x.what !== 'skip'; }); var uniq = function (l) { return l.filter(function (x, i) { return l.findIndex(function (y) { return y.v === x.v && y.per === x.per; }) === i; }); };
    var P = uniq(seen.filter(function (x) { return x.what === 'price' && x.v >= 50000; })), R = uniq(seen.filter(function (x) { return x.what === 'rent'; })), U = uniq(seen.filter(function (x) { return x.what === '' && x.v >= 100000; }));
    var D = uniq(seen.filter(function (x) { return x.what === 'bid' && x.v >= 50000; })); if (D.length === 1 && P.length) out.bid = D[0].v; else D.forEach(function (x) { out.left.push(x.raw); });
    if (!P.length && !D.length && U.length === 1) P = U; if (P.length === 1) out.price = P[0].v; else P.forEach(function (x) { out.left.push(x.raw); });
    // only the price of a metre and one area are given: the price is their product, and it is said so
    area = area.filter(function (x, i) { return area.indexOf(x) === i; }); if (!P.length && !D.length && !out.left.length && meter.length === 1 && area.length === 1 && meter[0] >= 500) { out.price = Math.round(meter[0] * area[0]); out.by = [area[0], meter[0]]; }
    if (R.length === 1) {
      var x = R[0], ok = function (year) { return out.price && year / out.price >= 0.02 && year / out.price <= 0.16; }, per1 = x.per || (ok(x.v) !== ok(x.v * 12) ? ok(x.v) ? 'year' : 'month' : '');
      if (per1) { out.rent = x.v; out.rentKind = per1; } else out.left.push(x.raw);
    } else R.forEach(function (x) { out.left.push(x.raw); });
    var K = [['building', /(عماره|building)/], ['villa', /(فيلا|فله|تاون ?هاوس|بيت |villa|townhouse)/], ['shop', /(محل |محلات|معرض|مكتب |shop|office)/], ['floor', /(^|\s)(دور|floor for)/], ['flat', /(شقه|شقق|استوديو|apartment|flat|studio)/]].filter(function (x) { return x[1].test(t + ' '); }); if (K.length === 1) out.kind = K[0][0]; else if (K.length) { K.sort(function (a, b) { return t.search(a[1]) - t.search(b[1]); }); out.kind = K[0][0]; }
    m = /(?:^|\s)ب?حي\s+([\u0621-\u064a]+)/.exec(t); if (m) { var o = String(text).replace(/[\u064B-\u0652\u0640]/g, ''), y = /(?:^|\s)ب?حي\s+((?:(?:ظهرة|أم|ام|أبو|ابو|بني|الملك|الأمير|الامير|غرب|شرق)\s+)?[\u0621-\u064a]+)/.exec(o); out.place = 'حي ' + (y || m)[1]; }
    return out;
  }
  /** A figure as people type it, or null when it can be read two ways or not at all: never a guess (the same reader as Feasibility Builder). */
  function amount(text) {
    var s = String(text).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/٬/g, ',').replace(/٫/g, '.').replace(/ريال(اً|ات)?|ر\.\s?س\.?|SAR|SR|﷼|%|٪/gi, '').trim().replace(/[\u00A0\u202F]/g, ' ');
    var m, w = scaled(s); if (w !== null) return w; if (/^\d{1,9}$/.test(s)) return Number(s);
    if ((m = s.match(/^([1-9]\d{0,2}(?:([,. ])\d{3})(?:\2\d{3})*)(?:([.,])(\d{1,2}))?$/)) && m[2] !== m[3]) return Number(m[1].replace(/\D/g, '') + (m[4] ? '.' + m[4] : ''));
    if ((m = s.match(/^(\d{1,9})[.,](\d{1,2})$/))) return Number(m[1] + '.' + m[2]); return null;
  }
  function sample() {
    var c = { buy: 0.05, rate: 0.045, years: 20, empty: 1, upkeep: 0.08, rentUp: 0.02, priceUp: 0.02, hold: 10, sell: 0.025, alt: 0.04 };
    return { flat: Object.assign({}, c, { price: 640000, down: 0.3, rent: 3900, fees: 3000 }), floor: Object.assign({}, c, { price: 980000, down: 0.3, rent: 5000, fees: 1500 }) };
  }
  var api = { MAXY: MAXY, run: run, irr: irr, npv: npv, pmt: pmt, rateOf: rateOf, apply: apply, fears: fears, rank: rank, maxPrice: maxPrice, judge: judge, limits: limits, SHOCKS: Object.keys(SHOCKS), BOX: BOX, used: used, missing: missing, skipped: skipped, plan: plan, blank: blank, amount: amount, ad: ad, sample: sample };
  root.PropertyEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
