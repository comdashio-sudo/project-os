/* Profit Lens, the whole product list at once (31 Dec 2026): a sheet of products read into rows, and every row put through lens.js with the
   fees and costs of the page's own boxes. No page code. Numbers are read by the kit's shared column reader only.
   Rules: a missing cost is never taken as free: the product is named and left out of every total; a cost written as 0 is asked about; a column that
   is not used is named; a row that can't be read is named with its
   row number; a quantity column that may be stock, and a sales column that may be money, are asked about. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var DK = node ? require('./kit.js') : root.DK, PL = node ? require('./lens.js') : root.ProfitLens;
  var KIND = { price: 'money', sale: 'money', cost: 'money', orders: 'count', ship: 'money', pack: 'money', ads: 'money', ret: 'pct', comm: 'pct', disc: 'pct' };
  // [field, what its header says]. The first that fits a header wins, so the narrower ones stand first.
  var HEAD = [
    ['skip', /مخزون|متوفر|المتاح|stock|inventory|available|on hand|اسٹاک|باركود|barcode|وزن|weight|رابط|url|link|صوره|image|وصف|description|تاريخ|date|تصنيف|category|قسم|ماركه|brand/],
    ['status', /حاله|status|published|visibility|معروض|منشور|(^| )(is )?(active|live|listed)( |$)|حالت/], ['variant', /^(ال)?(خيار|خيارات|مقاس|لون|حجم)( (ال)?منتج)?$|variant|option|^(size|colou?r)$|ویرینٹ|سائز|رنگ/],
    ['comm', /عموله|commission|کمیشن/], ['ret', /مرتجع|ارجاع|استرجاع|return|refund|واپسی/],
    ['disc', /(نسبه|معدل) (ال)?(خصم|تخفيض)|discount (percent|rate)|percent (off|discount)/],
    ['list', /قبل (ال)?(خصم|تخفيض|عرض)|(سعر|السعر) (ال)?(اصلي|اساسي)|(original|regular|compare.at|list|before discount) ?(price)?|اصل قیمت/],
    ['sale', /(سعر|price).*(مخفض|تخفيض|خصم|(^| )(ال)?عرض( |$)|(^| )(ال)?عروض|discount|sale|offer|special|promo)|(discounted|sale|offer|special|promo\w*) price|رعایتی قیمت/],
    ['ship', /شحن|توصيل|shipping|delivery|شپنگ|ڈیلیوری/], ['pack', /تغليف|تعبئه|packag|packing|پیکنگ/], ['ads', /اعلان|تسويق|\bads?\b|advert|marketing|اشتہار/],
    ['cost', /تكلف|كلفه|سعر (ال)?شراء|سعر (ال)?جمله|سعر (ال)?مورد|cost|purchase price|buying price|wholesale|لاگت|خرید/],
    ['orders', /طلبات|عدد طلب|مباع|مبيعه|مرات (ال)?شراء|orders?\b|units? sold|sold|qty sold|آرڈر|ارڈر|فروخت شده/],
    ['sales?', /^(ال)?مبيعات( شهر| شهريه| الشهر)?$|^(monthly )?sales$|^(ماہانہ )?فروخت$/], ['qty?', /كميه|عدد|quantity|qty|تعداد/],
    ['price', /سعر|price|قیمت/], ['sku', /sku|رمز|كود|\bcode\b|کوڈ/], ['name', /اسم|منتج|صنف|بند|product|item|name|title|پروڈکٹ|نام/]
  ];
  // what stores write beside a product that no customer can buy now
  var OFF = /^(draft|hidden|archived|inactive|disabled|unpublished|not published|private|false|no|not live|offline|paused|unlisted|delisted|لا|مسوده|مخفي|مخفيه|موقوف|موقوفه|متوقف|متوقفه|معطل|معطله|غير (نشط|نشطه|مفعل|مفعله|منشور|منشوره|معروض|معروضه|متاح للبيع)|مورشف|مورشفه|ڈرافٹ|غیر فعال)$/;
  /* how a returns heading says a rate, and a cost heading says it stands before VAT */
  var RATE = /نسبه|معدل|بالمئه|بالمايه|rate|percent|pct|شرح|فیصد/, EXVAT = /(قبل|بدون|بلا|غير شامله?|دون|excl?\.?|excluding|before|without|net of|بغیر|علاوه)[^)]*(ضريبه|vat|tax|ٹیکس)/;
  /* money in another currency: [code, how it is written, riyals for one, given only where both are held to the dollar at a fixed rate] */
  var CURS = [
    ['QAR', /\bqar\b|ريال قطري/, 1.0302], ['OMR', /\bomr\b|ريال عماني/, 9.7529], ['BHD', /\bbhd\b|دينار بحريني/, 9.9734], ['KWD', /\bkwd\b|دينار كويتي/], ['USD', /\busd\b|\$|\bdollars?\b|دولار|ڈالر/, 3.75], ['AED', /\baed\b|\bdhs?\b|درهم|درہم/, 1.0211],
    ['EUR', /\beur\b|€|\beuros?\b|يورو|یورو/], ['GBP', /\bgbp\b|£|استرليني/], ['CNY', /\b(cny|rmb|yuan)\b|¥|يوان|یوآن/], ['EGP', /\begp\b|جنيه مصري/], ['TRY', /₺|ليره تركيه/], ['INR', /\binr\b|₹|روبيه هندي/], ['PKR', /\bpkr\b|روبيه باكستاني|پاکستانی روپ/]
  ], HOME = /\bsar\b|\bsr\b|ريال|ریال|ر\.? ?س|﷼/;
  function curOf(t) { var w = String(t || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\u064b-\u0652]/g, ''); for (var i = 0; i < CURS.length; i++) if (CURS[i][1].test(w)) return CURS[i]; return HOME.test(w) ? ['SAR', null, 1] : null; }
  /** How many months a heading says its count covers: «last 90 days» is 3, «أسبوعي» about a quarter; null when it says nothing. */
  function spanOf(h) {
    var w = ' ' + DK.norm(DK.latinDigits(String(h || ''))).replace(/[^0-9a-z\u0600-\u06ff]+/g, ' ') + ' ', m, day = function (n) { return n % 30 === 0 ? n / 30 : n >= 364 && n <= 366 ? 12 : n * 12 / 365; };
    if ((m = /(\d+) ?(?:days?|d|يوما?|ايام|دن) /.exec(w))) return +m[1] ? day(+m[1]) : null; if ((m = /(\d+) ?(?:weeks?|wk|w|اسبوعا?|اسابيع|ہفتے) /.exec(w))) return day(+m[1] * 7);
    if ((m = /(\d+) ?(?:months?|mo|m|شهرا?|اشهر|شهور|ماہ|مہینے) /.exec(w))) return +m[1] || null; if (/ (?:ال)?شهرين /.test(w)) return 2; if (/ (?:ال)?اسبوعين /.test(w)) return day(14);
    if (/ (?:quarter(?:ly)?|(?:ال)?ربع(?: سنوي\S*)?) /.test(w)) return 3; if (/ (?:year(?:ly)?|annual(?:ly)?|(?:ال|ب)?السنه|سنه|سنوي\S*|سالانہ) /.test(w)) return 12;
    if (/ (?:week(?:ly)?|(?:ال)?اسبوع\S*|ہفتہ\S*) /.test(w)) return day(7); if (/ (?:daily|per day|a day|يومي\S*|في اليوم|روزانہ) /.test(w)) return day(1); if (/ (?:month(?:ly)?|(?:ال)?شهر|شهري\S*|ماہانہ) /.test(w)) return 1; return null;
  }
  var ORDER = ['name', 'price', 'cost', 'orders'];
  var TOTAL = /^(ال)?(اجمالي|مجموع)( كلي| الكلي)?$|^(grand |sub ?)?totals?$|^sum$|^(کل|مجموعی|ٹوٹل)$/;
  function str(c) { return c === null || c === undefined ? '' : typeof c === 'number' ? String(+c.toPrecision(12)) : String(c).trim(); }
  function fieldOf(h) { var w = DK.norm(h).trim(); if (!w) return null; if (/[%٪]/.test(h) && /خصم|تخفيض|discount|رعایت/.test(w)) return 'disc'; for (var i = 0; i < HEAD.length; i++) if (HEAD[i][1].test(w)) return HEAD[i][0]; return null; }

  /** Splits pasted text into rows: tabs (a sheet), else semicolons, else commas; quoted cells kept whole. */
  function cells(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'), has = function (d) { return lines.some(function (l) { return l.indexOf(d) >= 0; }); };
    var d = has('\t') ? '\t' : has(';') ? ';' : has('|') ? '|' : ',';
    return lines.map(function (l) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch; }
      out.push(cur); return out;
    });
  }

  /** «0.40 للقرص» and a name with «24 قرص»: {one, n, pack}, or null when the name does not count that very thing. */
  function unitOf(t, name) {
    var m = /^\s*([\d.,٫]+)\s*(?:ر\.?\s?س\.?|ريال|sar|sr)?\s*(?:لل|\/|per\s+|each\s+|ل(?:كل\s+))\s*(\p{L}+)\s*$/iu.exec(DK.latinDigits(String(t || ''))); if (!m) return null;
    var one = +m[1].replace('٫', '.'), w = DK.norm(m[2]).replace(/^ال/, ''), nm = DK.norm(DK.latinDigits(name)), got = []; if (!(one > 0) || w.length < 2) return null;
    nm.replace(/(\d+)\s*(\p{L}+)/gu, function (_, n, u) { if (u.replace(/^ال/, '') === w || u === w + 's' || u + 's' === w) got.push(+n); return _; });
    return got.length === 1 && got[0] > 1 ? { one: one, n: got[0], pack: Math.round(one * got[0] * 100) / 100 } : null;
  }
  /** rows: arrays of cells. picks: answers {style, 'qty?': 'orders'|'stock', 'sales?': 'units'|'money', 'ret:pct', 'comm:pct': 'frac'|'pct'}.
      Returns {items, asks, map, heads, out (rows left out, with why), used}. asks not empty: nothing is worked out yet. */
  function read(rows, picks) {
    picks = picks || {};
    var res = { items: [], asks: [], map: {}, heads: {}, out: [], header: false }, map = res.map;
    var R = rows.map(function (r, i) { return { at: i + 1, c: r.map(function (c) { var t = str(c); return /^(?:[-–—]+|n\/?a|لا يوجد)$/i.test(t) ? '' : t; }) }; }).filter(function (r) { return r.c.some(function (c) { return c !== ''; }); });
    if (!R.length) return res;
    // the header is the first row, in the first ten, whose cells name at least two different columns and hold no number of their own
    var hi = -1, hf = null;
    R.slice(0, 10).some(function (r, i) { var f = r.c.map(fieldOf), n = f.filter(function (x, k) { return x && x !== 'skip' && f.indexOf(x) === k; }).length; if (n >= 2 && r.c.filter(function (c) { return !DK.readings(c).text; }).length === 0) { hi = i; hf = f; return true; } return false; });
    var HR = hi >= 0 ? R[hi].c : [];
    if (hi >= 0) { res.header = true; hf.forEach(function (f, k) { if (f && f !== 'skip' && map[f] === undefined) { map[f] = k; res.heads[f] = R[hi].c[k]; } }); R = R.slice(hi + 1); }
    else ORDER.forEach(function (f, k) { if (k < R[0].c.length) map[f] = k; });
    if (map.name === undefined && map.sku !== undefined) map.name = map.sku;
    // «السعر الأصلي» alone is the price; beside a price it is only what stood before the discount
    if (map.price === undefined && map.list !== undefined) { map.price = map.list; res.heads.price = res.heads.list; }
    // a quantity may be what was sold or what is on the shelf; «sales» may be pieces or riyals
    if (map.orders === undefined && map['sales?'] !== undefined) { if (!picks['sales?']) res.asks.push({ key: 'sales?', head: res.heads['sales?'] }); map.orders = map['sales?']; }
    else if (map.orders === undefined && map['qty?'] !== undefined) { if (!picks['qty?']) res.asks.push({ key: 'qty?', head: res.heads['qty?'] }); else if (picks['qty?'] === 'orders') map.orders = map['qty?']; }
    if (map.orders !== undefined && res.heads.orders === undefined) res.heads.orders = res.heads[map.orders === map['sales?'] ? 'sales?' : 'qty?'];
    if (map.price === undefined && map.sale !== undefined) { map.price = map.sale; res.heads.price = res.heads.sale; delete map.sale; }
    if (map.disc !== undefined && map.sale !== undefined) delete map.disc; // the price after it is written: the percent adds nothing
    if (hi >= 0) { var on = {}; Object.keys(map).forEach(function (f) { if (KIND[f] || f === 'name' || f === 'list' || f === 'status' || f === 'variant') on[map[f]] = 1; }); if (map['sales?'] !== undefined) on[map['sales?']] = 1; if (map['qty?'] !== undefined && !picks['qty?']) on[map['qty?']] = 1;
      if (map.sku !== undefined && map.variant === undefined && R.some(function (r) { return !r.c[map.name] && r.c[map.sku]; })) on[map.sku] = 1;
      res.unused = HR.filter(function (h, k) { return h && !on[k]; }); }
    var need = ['name', 'price', 'cost'].filter(function (f) { return map[f] === undefined; }); if (need.length) { res.need = need; return res; }
    R = R.filter(function (r) { var nm = r.c[map.name] || '', w = r.c.filter(function (c) { return /\p{L}/u.test(c); }); if (TOTAL.test(DK.norm(nm).trim()) || w.length === 1 && TOTAL.test(DK.norm(w[0]).trim())) { res.out.push({ row: r.at, why: 'total', name: nm || w[0] }); return false; } return true; });
    // «Cost (USD)» beside a price in riyals: each amount is turned into riyals before anything else is read
    var CU = {}; Object.keys(KIND).concat('list').forEach(function (f) {
      if (map[f] === undefined || (KIND[f] || 'money') !== 'money') return; var hc = curOf(res.heads[f]); CU[f] = R.map(function (q) { var t = q.c[map[f]] || '', c = t && curOf(t); if (c && c[0] !== 'SAR') q.c[map[f]] = t.replace(/[^\d.,٫٬٠-٩۰-۹()\-−–]/g, ''); return c || (t ? hc : null); });
    });
    var F = Object.keys(KIND).filter(function (f) { return map[f] !== undefined; }), col = function (f) { return R.map(function (r) { return r.c[map[f]] === undefined ? '' : r.c[map[f]]; }); };
    var money = F.filter(function (f) { return KIND[f] === 'money'; }), fs = DK.fileStyle(money.map(col)), V = {}, amb = null, clash = null, style = picks.style;
    // «1,250» beside whole prices: no price list prints three decimals after a comma, so the comma groups thousands. The dot («1.250») stays a question
    var mc = [].concat.apply([], money.map(col)).map(function (t) { return DK.latinDigits(t).replace(/٬/g, ',').replace(/٫/g, '.'); });
    if (!style && !fs && mc.some(function (t) { return /\d,\d{3}(?!\d)/.test(t); }) && !mc.some(function (t) { return /,\d{1,2}(?!\d)|\.\d{3}(?!\d)/.test(t); })) style = 'dot';
    F.forEach(function (f) {
      var rc = DK.readColumn(col(f), { style: style, fileStyle: fs, integer: f === 'orders' }); V[f] = rc.values;
      if (rc.conflict && !style) clash = clash || { key: 'style', head: res.heads[f] || f, raw: rc.conflicts[0], raw2: rc.conflicts[1] };
      else if (rc.ambiguous) amb = amb || { key: 'style', head: res.heads[f] || f, raw: rc.example.raw, dot: rc.example.dot, comma: rc.example.comma };
    });
    if (clash || amb) res.asks.push(clash || amb);
    ['ret', 'comm', 'disc'].forEach(function (f) {
      if (!V[f]) return; var raw = col(f), bare = [];
      raw.forEach(function (x, k) { var v = V[f][k]; if (v === null) return; if (DK.readings(x).pct) V[f][k] = Math.round(v * 1e11) / 1e9; else if (v > 0 && v < 1) bare.push(k); });
      if (!bare.length) return; var k0 = bare[0], pk = f + ':pct';
      if (picks[pk] === 'frac') bare.forEach(function (k) { V[f][k] = Math.round(V[f][k] * 1e11) / 1e9; }); else if (picks[pk] !== 'pct') res.asks.push({ key: pk, head: res.heads[f], raw: raw[k0], frac: Math.round(V[f][k0] * 1e11) / 1e9, pct: V[f][k0] });
    });
    // returns written as whole numbers beside what was sold are pieces or a percent: read wrong, 4 of 15 would count as 4%
    if (V.ret && V.orders && !/[%٪]/.test(res.heads.ret || '') && !RATE.test(DK.norm(res.heads.ret || '')) && !col('ret').some(function (x) { return DK.readings(x).pct; }) && V.ret.every(function (v) { return v === null || v === Math.floor(v); }) && V.ret.some(function (v) { return v > 0; })) {
      if (picks['ret?'] === 'count') { res.retCount = true; V.ret = V.ret.map(function (v, k) { var o = V.orders[k]; return v === null ? null : v === 0 ? 0 : o >= v && o > 0 ? v / o * 100 : 1e6; }); }
      else if (picks['ret?'] !== 'pct') { var kr = V.ret.findIndex(function (v) { return v > 0; }); res.asks.push({ key: 'ret?', head: res.heads.ret, raw: col('ret')[kr], name: map.name === undefined ? '' : R[kr].c[map.name] || '', of: V.orders[kr] }); }
    }
    // «0.40 للقرص» beside a name that says 24 قرص: the price of one, offered as the cost of the pack
    res.units = []; if (V.cost) col('cost').forEach(function (t, k) { var u = unitOf(t, R[k].c[map.name] || ''); if (!u) return; var p = picks['unit:' + R[k].at]; if (p === 'pack') { V.cost[k] = u.pack; R[k].c[map.cost] = String(u.pack); } else if (p === 'whole') { V.cost[k] = u.one; R[k].c[map.cost] = String(u.one); } else res.units.push({ key: 'unit:' + R[k].at, name: R[k].c[map.name], raw: t, one: u.one, n: u.n, pack: u.pack }); });
    res.fx = []; Object.keys(CU).forEach(function (f) {
      CU[f].forEach(function (c, k) { if (!c || c[0] === 'SAR') return; var x = res.fx.filter(function (y) { return y.cur === c[0]; })[0]; if (!x) { x = { cur: c[0], rate: +picks['fx:' + c[0]] > 0 ? +picks['fx:' + c[0]] : c[2] || null, given: !!c[2], f: [] }; res.fx.push(x); } if (x.f.indexOf(f) < 0) x.f.push(f); if (V[f] && V[f][k] !== null && x.rate) V[f][k] = Math.round(V[f][k] * x.rate * 1e8) / 1e8; });
    });
    res.fx.forEach(function (x) { if (!x.rate) res.asks.push({ key: 'fx:' + x.cur, cur: x.cur, f: x.f, input: true }); });
    if (map.orders !== undefined && map.orders !== map['qty?']) res.span = spanOf(res.heads.orders); else if (picks['qty?'] === 'orders') res.span = spanOf(res.heads['qty?']);
    if (map.cost !== undefined) res.exVat = EXVAT.test(DK.norm(res.heads.cost || ''));
    if (map.disc !== undefined && !picks.disc && V.disc.some(function (v) { return v > 0; })) { var kd = V.disc.findIndex(function (v) { return v > 0; }); res.asks.push({ key: 'disc', head: res.heads.price || '', raw: V.price[kd], pct: V.disc[kd] }); }
    if (res.asks.length) return res;
    res.zero = []; res.odd = []; res.off = []; var above = '';
    var asMoney = map.orders !== undefined && map.orders === map['sales?'] && picks['sales?'] === 'money';
    R.forEach(function (r, k) {
      var g = function (f) { return V[f] ? V[f][k] : null; }, name = r.c[map.name] || '', bad = null, it = { row: r.at, name: name };
      F.forEach(function (f) { var raw = r.c[map[f]] || '', d = DK.readings(raw); if (bad) return; if (d.text && !d.empty) bad = { why: 'text', f: f, raw: raw }; else if (g(f) !== null && g(f) < 0) bad = { why: 'neg', f: f, raw: raw }; else if (KIND[f] === 'pct' && g(f) > 100) bad = { why: 'pct', f: f, raw: raw }; else if (KIND[f] !== 'pct' && d.pct) bad = { why: 'text', f: f, raw: raw }; });
      if (!name && g('price') === null) return; // a stray note beside the table holds no product
      // a store writes the name once and leaves it empty beside the other sizes and colours
      var kind = map.variant !== undefined ? r.c[map.variant] || '' : ''; if (name) above = name; if (!name && kind && above) name = above;
      it.name = name ? name + (kind && DK.norm(kind) !== DK.norm(name) ? ' · ' + kind : '') : (map.sku !== undefined && r.c[map.sku]) || '#' + r.at;
      if (bad) { res.out.push({ row: r.at, why: bad.why, f: bad.f, raw: bad.raw, name: it.name }); return; }
      it.price = g('price'); it.list = null; if (g('sale') > 0 && (!it.price || g('sale') < it.price)) { it.list = it.price; it.price = g('sale'); } else if (g('sale') > it.price) res.odd.push({ name: it.name, price: it.price, sale: g('sale') });
      if (picks.disc === 'before' && g('disc') > 0 && g('disc') < 100 && it.price > 0) { it.list = it.price; it.price = Math.round(it.price * (100 - g('disc'))) / 100; }
      if (map.status !== undefined && OFF.test(DK.norm(r.c[map.status] || ''))) { res.off.push(it.name); if (picks.off !== 'count') return; }
      if (!(it.price > 0)) { res.out.push({ row: r.at, why: 'price', name: it.name }); return; }
      it.cost = g('cost') > 0 ? g('cost') : null; if (g('cost') === 0) { res.zero.push(it.name); if (picks.zero === 'free') it.cost = 0; } if (it.cost && res.fx.some(function (x) { return x.f.indexOf('cost') >= 0; }) && +picks.land > 0) it.cost += +picks.land; it.orders = g('orders'); if (asMoney && it.orders !== null) it.orders = it.orders / it.price;
      ['ship', 'pack', 'ads', 'ret', 'comm'].forEach(function (f) { if (g(f) !== null) it[f] = g(f); });
      res.items.push(it);
    });
    res.used = ['ship', 'pack', 'ads', 'ret', 'comm'].filter(function (f) { return V[f] !== undefined; });
    return res;
  }

  /** per: how many pieces an order holds on average. Shipping, packaging, ads, the fixed payment fee and the loss on a return are paid once an order, so
   *  each piece carries its share; a percent fee and a platform's minimum fee are paid on every piece. */
  function inputOf(it, base, per) {
    var I = {}; for (var k in base) I[k] = base[k];
    I.price = it.price; I.product = (it.cost || 0) * (base.costVat || 1); I.orders = it.orders || 0;
    ['ship', 'pack', 'ads', 'ret'].forEach(function (f) { if (it[f] !== undefined) I[f] = it[f]; });
    if (it.comm !== undefined) { I.comm = it.comm; I.custom = true; }
    if (base.feeInc) ['comm', 'pay', 'payFixed'].forEach(function (f) { I[f] = (+I[f] || 0) / (1 + PL.VAT); }); // rates that already hold their VAT
    if (per > 1) ['ship', 'pack', 'ads', 'payFixed', 'retLoss'].forEach(function (f) { I[f] = (+I[f] || 0) / per; }); return I;
  }
  /** Every product with the page's fees, worst month first, and what the whole list comes to. months: how many months the orders cover. */
  function run(items, base, months, per) {
    per = per > 1 ? per : 1;
    var div = months > 0 ? months : 1, rows = [], S = { month: 0, loss: 0, losers: 0, thin: 0, sales: 0, sold: 0, noCost: [], noOrders: [], fix: 0, reach: 0, regMonth: 0, regNoInv: 0, noInv: 0, orders: false }, t = (+base.target || 0) / 100;
    items.forEach(function (it) {
      var J = {}; for (var k in it) J[k] = it[k]; J.orders = it.orders === null || it.orders === undefined ? null : it.orders / div;
      if (J.orders !== null) { S.sales += J.price * J.orders; S.orders = true; }
      if (J.cost === null) { S.noCost.push(it.name); return; }
      var I = inputOf(J, base, per), r = PL.run(I), x = { it: J, name: it.name, price: J.price, list: J.list, cost: J.cost, orders: J.orders, perOrder: r.perOrder, margin: r.margin, month: J.orders === null ? null : r.perMonth, breakEven: r.breakEven, targetPrice: r.targetPrice, maxAds: r.maxAds * per };
      x.state = r.perOrder < -0.005 ? 'loss' : r.margin < t - 1e-9 ? 'thin' : 'ok';
      if (x.state === 'loss') S.losers++; if (x.state === 'thin') S.thin++;
      if (J.orders === null) S.noOrders.push(it.name);
      else {
        S.month += r.perMonth; S.sold += J.orders; if (x.state === 'loss') S.loss += r.perMonth;
        // prices are set in halalas, upward, so the raised price never falls short
        var up = function (p) { return p === null ? null : Math.ceil(p * 100 - 1e-6) / 100; }, be = up(r.breakEven), tp = up(r.targetPrice);
        if (x.state === 'loss' && be !== null) S.fix += (PL.profitAt(I, be) - r.perOrder) * J.orders;
        if (x.state !== 'ok' && tp !== null) S.reach += (PL.profitAt(I, tp) - r.perOrder) * J.orders;
        if (!base.reg) { var K = inputOf(J, base, per); K.reg = true; S.regMonth += PL.profitAt(K, J.price) * J.orders; K.product *= 1 + PL.VAT; S.regNoInv += PL.profitAt(K, J.price) * J.orders; }
        else { var N = inputOf(J, base, per); N.product *= 1 + PL.VAT; S.noInv += PL.profitAt(N, J.price) * J.orders; } // no tax invoice from the supplier: that VAT does not come back
      }
      rows.push(x);
    });
    rows.sort(function (a, b) { return (a.month === null) - (b.month === null) || (a.month === null ? a.perOrder - b.perOrder : a.month - b.month); });
    S.rows = rows; S.yearSales = S.sales * 12; S.vat = !base.reg && S.yearSales > PL.MANDATORY ? 'must' : !base.reg && S.yearSales > PL.VOLUNTARY ? 'may' : null;
    S.best = rows.length && rows[rows.length - 1].month > 0 ? rows.filter(function (x) { return x.month !== null; }).slice(-1)[0] : null;
    return S;
  }
  /** The same list, prices and orders on every platform preset: [{p, month}], best first. Only where orders are known and no column sets the rate. */
  function platforms(items, base, months, list, per) {
    if (items.some(function (i) { return i.comm !== undefined; })) return [];
    return list.filter(function (p) { return p.id !== 'own'; }).map(function (p) { var B = {}; for (var k in base) B[k] = base[k]; B.feeInc = false; B.preset = p; B.custom = false; B.comm = p.comm * 100; B.pay = p.pay * 100; B.payFixed = p.payFixed; return { p: p, month: run(items, B, months, per).month }; }).sort(function (a, b) { return b.month - a.month; });
  }
  var api = { read: read, cells: cells, run: run, platforms: platforms, fieldOf: fieldOf, spanOf: spanOf };
  if (node) module.exports = api; else root.ProfitList = api;
})(typeof window !== 'undefined' ? window : globalThis);
