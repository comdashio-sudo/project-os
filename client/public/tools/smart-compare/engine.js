/* Smart Compare engine — reads supplier quotes, lines up the same item across suppliers,
   normalises units and VAT, and works out the best way to buy.
   Pure functions: runs in Node for tests (require) and in the browser (window.SmartCompareEngine).
   Nothing here talks to a network. All money is SAR; VAT rate is a fraction (0.15). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../_kit/kit.js'));
  else root.SmartCompareEngine = factory(root.DK);
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var VAT = 0.15;

  /* ------------------------------------------------------------------ words */
  // Canonical tokens: English and Arabic spellings of the same thing fold to one word.
  var SYN = {};
  function syn(canon, list) { list.split('|').forEach(function (w) { SYN[w] = canon; }); SYN[canon] = canon; }
  // units and measures
  syn('كجم', 'kg|kgs|kilo|kilos|كغ|كلغ|كيلو|كيلوغرام|كيلوجرام|كجم');
  syn('جم', 'g|gr|gm|gram|grams|غم|غرام|جرام|جم');
  syn('لتر', 'ltr|liter|litre|liters|litres|لتر|لترات|ليتر');
  syn('مل', 'ml|ملل|مللتر|ملي');
  syn('متر', 'meter|metre|meters|metres|mtr|متر|امتار');
  syn('مم', 'mm|ملم|مليمتر|ملي متر');
  syn('سم', 'cm|سنتي|سنتيمتر|سنتم');
  syn('بوصه', 'inch|inches|in|انش|انشات|بوصات');
  syn('واط', 'w|watt|watts|وات');
  syn('طن', 'ton|tons|tonne|tonnes|اطنان');
  syn('مترمربع', 'sqm|m²|مربع');
  syn('مترمكعب', 'cbm|m³|مكعب');
  // containers / selling units (ignored when matching names, used for unit maths)
  syn('كيس', 'bag|bags|sack|sacks|اكياس|شوال');
  syn('كرتون', 'carton|cartons|ctn|ctns|كراتين|كرتونه');
  syn('علبه', 'box|boxes|can|cans|tin|tins|علب');
  syn('باكيت', 'pack|packs|packet|packets|pkt|بكت|باكت|باكو|ربطه');
  syn('سطل', 'pail|pails|bucket|buckets|جالون|جالونات|سطول|جردل|gallon');
  syn('لفه', 'roll|rolls|coil|coils|رول|رولات|لفائف|لفات');
  syn('لوح', 'sheet|sheets|panel|panels|الواح');
  syn('حبه', 'pc|pcs|piece|pieces|each|ea|unit|units|nos|no|قطعه|قطع|حبات|حبه|عدد');
  syn('درزن', 'dozen|dz|doz|دسته|درزينه');
  syn('صندوق', 'crate|crates|case|cases|صناديق|كفر');
  syn('طقم', 'set|sets|اطقم');
  syn('برميل', 'drum|drums|barrel|barrels|براميل');
  syn('صحن', 'tray|trays|صحون');
  // building and fit-out
  syn('اسمنت', 'cement|اسمنت|اسمنتي|اسمنتيه|concrete|خرساني|خرسانه');
  syn('مقاوم', 'resistant|src|srb|مقاومه');
  syn('رمل', 'sand|رمال');
  syn('مغسول', 'washed|مغسوله');
  syn('ناعم', 'fine|ناعمه');
  syn('حديد', 'rebar|rebars|steel|iron|حديد');
  syn('تسليح', 'reinforcement|reinforcing|تسليح');
  syn('بلوك', 'block|blocks|بلك|بلوكه|بلوكات|طوب|بلوك');
  syn('بلاط', 'tile|tiles|بلاطه|tiling');
  syn('بورسلين', 'porcelain|بورسلان|بورسلين');
  syn('سيراميك', 'ceramic|ceramics|سراميك');
  syn('لاصق', 'adhesive|adhesives|glue|غراء|لاصق|لاصقه');
  syn('دهان', 'paint|paints|بويه|بويا|صبغ|دهانات');
  syn('داخلي', 'interior|internal|indoor|داخلي');
  syn('خارجي', 'exterior|external|outdoor|خارجي');
  syn('ابيض', 'white|بيضاء|بيضا|بيضه|ابيض');
  syn('احمر', 'red|حمراء|حمرا');
  syn('اصفر', 'yellow|صفراء');
  syn('اخضر', 'green|خضراء');
  syn('اسود', 'black|سوداء');
  syn('معجون', 'putty|paste|معجون');
  syn('جدار', 'wall|walls|جدران|حوائط|حائط');
  syn('سلك', 'wire|wires|cable|cables|اسلاك|كيبل|كابل|كابلات|كيبلات');
  syn('كهرباء', 'electric|electrical|كهربا|كهربائي|كهربائيه');
  syn('مفتاح', 'switch|switches|مفاتيح');
  syn('اناره', 'light|lighting|lights|ضوء|انوار');
  syn('مفرد', 'single|1gang|مفرده');
  syn('ماسوره', 'pipe|pipes|مواسير|انبوب|انابيب|بايب|ماسوره');
  syn('عزل', 'insulation|عازل|عزل');
  syn('عزل مائي', 'waterproofing|waterproof');
  syn('مائي', 'water|مائي|مائيه|ماء|مويه');
  syn('غشاء', 'membrane|membranes|غشاء');
  syn('جبس', 'gypsum|جبسن|جبسوم|جبس');
  syn('بورد', 'board|boards|بورد');
  syn('led', 'ليد');
  syn('كشاف', 'downlight|downlights|spot|spotlight|spotlights|سبوت|سبوتات|كشافات|سبوت لايت');
  syn('سقف', 'ceiling|سقفي|سقفيه|سقف');
  syn('سيليكون', 'silicone|silicon|سليكون|سيليكون');
  syn('شفاف', 'clear|transparent|شفافه');
  // restaurant supplies
  syn('ارز', 'rice|رز|ارز');
  syn('بسمتي', 'basmati|بسمتى');
  syn('زيت', 'oil|زيوت');
  syn('قلي', 'frying|fry|للقلي');
  syn('دوار', 'sunflower');
  syn('دجاج', 'chicken|فراخ|دجاج');
  syn('مجمد', 'frozen|مثلج|مجمده');
  syn('صدور', 'breast|breasts|صدر');
  syn('طماطم', 'tomato|tomatoes|بندوره|طماطم');
  syn('بصل', 'onion|onions');
  syn('بطاطس', 'potato|potatoes|بطاطا|fries|بطاطس');
  syn('جبن', 'cheese|جبنه|اجبان');
  syn('موزاريلا', 'mozzarella|موتزاريلا|موزريلا|موزاريلا');
  syn('دقيق', 'flour|طحين|دقيق');
  syn('سكر', 'sugar');
  syn('كوب', 'cup|cups|اكواب|كاسات|كاس');
  syn('ورق', 'paper|ورقي|ورقيه|كرتوني');
  syn('مناديل', 'napkin|napkins|tissue|tissues|منديل|مناديل');
  syn('قفاز', 'glove|gloves|قفازات|جوانتي|جوانتيات');
  syn('نايلون', 'nitrile|vinyl|نيتريل|فينيل');
  syn('سفري', 'takeaway|takeout|سفري');
  syn('علب_طعام', 'container|containers');
  syn('صلصه', 'sauce|كاتشب|ketchup');
  syn('حليب', 'milk|لبن');
  syn('بيض', 'eggs|egg|بيض');
  // filler words that do not identify an item
  var STOP = {}, STOP_SRC =   ('of|the|and|for|with|x|نوع|مقاس|size|type|grade|class|درجه|اولى|اول|first|1st|ممتاز|ممتازه|premium|quality|جوده|عاليه|high|' +
    'و|من|في|مع|على|ل|حجم|وزن|طول|عرض|model|brand|ماركه|اصلي|original|new|جديد|std|standard|قياسي|طازج|طازجه|fresh');
  var CONTAINERS = { 'كيس': 1, 'كرتون': 1, 'علبه': 1, 'باكيت': 1, 'سطل': 1, 'لفه': 1, 'لوح': 1, 'حبه': 1, 'درزن': 1, 'صندوق': 1, 'طقم': 1, 'برميل': 1, 'صحن': 1 };
  var MEASURE = { 'كجم': ['kg', 1], 'جم': ['kg', 0.001], 'طن': ['kg', 1000], 'لتر': ['l', 1], 'مل': ['l', 0.001], 'متر': ['m', 1], 'مترمربع': ['m2', 1], 'مترمكعب': ['m3', 1] };
  var SIZE_UNITS = { 'مم': 1, 'سم': 1, 'بوصه': 1, 'واط': 1, 'ملمربع': 1, 'سممربع': 1 };
  // what each unit measures: a spec number only matches the same number in the same dimension (4 mm, a length, is never 4 mm², an area)
  var DIM = { 'مم': 'len', 'سم': 'len', 'بوصه': 'len', 'متر': 'len', 'ملمربع': 'area', 'سممربع': 'area', 'مترمربع': 'area', 'مترمكعب': 'vol', 'لتر': 'vol', 'مل': 'vol', 'كجم': 'mass', 'جم': 'mass', 'طن': 'mass', 'واط': 'power' };
  var AFTER_NUM = { 'م': 'متر', 'm': 'متر', 'ل': 'لتر', 'l': 'لتر', 't': 'طن', 'ط': 'طن', 'ك': 'كجم', 'غ': 'جم', 'ج': 'جم', 'g': 'جم', 'w': 'واط', 'و': 'واط' };

  function prep(s) {
    s = DK.latinDigits(String(s === null || s === undefined ? '' : s)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '');
    s = s.replace(/بي\s*في\s*سي|بى\s*فى\s*سى/g, ' pvc ').replace(/سبوت\s*لايت/g, ' سبوت ').replace(/دوار\s*(ال)?شمس/g, ' دوار ');
    s = s.replace(/(\d)\s*[×xX*]\s*(\d)/g, '$1 x $2');
    s = s.replace(/(\d)\s*(?:"|''|”|″)/g, '$1 بوصه ');
    // mm² and cm² (cable sections, areas): "4mm2", "4 mm²", "4 مم2", "4 ملم مربع", "4 sq mm"; a bare "مربع"/"square" after a metre word is m²
    s = s.replace(/(\d)\s*(?:mm|مم|ملم|مليمتر|ملي\s*متر)(?:2(?![\d.])|\s*²|\s+مربع|\s+sq(?:uare)?\b)/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:sq\.?\s*mm|square\s*(?:mm|millimet(?:er|re)s?))\b/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:cm|سم|سنتيمتر|سنتي\s*متر)(?:2(?![\d.])|\s*²|\s+مربع)/giu, '$1 سممربع ')
      .replace(/(^|[^\p{L}])(?:متر|م|m)\s+(?:مربع|square)(?!\p{L})/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(?:متر|م|m)\s+(?:مكعب|cubic)(?!\p{L})/giu, '$1 مترمكعب ')
      .replace(/\b(?:square|sq\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمربع ').replace(/\b(?:cubic|cu\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمكعب ');
    s = s.replace(/(^|[^\p{L}])(m|م|متر)\s?(2|²)(?![\d.])/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(m|م|متر)\s?(3|³)(?![\d.])/giu, '$1 مترمكعب ');
    s = s.replace(/(\p{L})(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2');
    return s;
  }
  function stopInit() { if (STOP._ok) return; STOP_SRC.split('|').forEach(function (w) { STOP[w] = 1; STOP[DK.norm(w)] = 1; STOP[stem(DK.norm(w))] = 1; }); STOP._ok = 1; }
  function stem(w) {
    if (/^\d/.test(w)) return w;
    if (w.length > 4 && /يه$/.test(w)) return w.slice(0, -1);
    if (w.length > 4 && /ات$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /ه$/.test(w) && !/^[a-z]/.test(w)) return w.slice(0, -1);
    return w;
  }
  /** Splits a label into canonical tokens: [{t:'اسمنت'}, {n:50, u:'كجم'}…] */
  function tokens(s) {
    var raw = prep(s).split(/[^\p{L}\p{N}.]+/u), out = [];
    raw.forEach(function (t) {
      if (!t) return;
      if (/^\d+(\.\d+)?$/.test(t)) { out.push({ n: parseFloat(t) }); return; }
      t = t.replace(/\./g, ''); if (!t) return;
      DK.norm(t).split(' ').forEach(function (w) { if (w) out.push({ w: w }); });
    });
    // canonical words, with context: a letter right after a number is a unit ("18 ل" = 18 litres)
    for (var i = 0; i < out.length; i++) {
      var tk = out[i]; if (tk.n !== undefined) continue;
      var prevNum = i > 0 && out[i - 1].n !== undefined;
      var w = tk.w, c = SYN[w];
      if (!c && prevNum && AFTER_NUM[w]) c = AFTER_NUM[w];
      if (!c) { var st = stem(w); c = SYN[st] || (st.length > 1 ? st : null); }
      tk.t = c || w;
      if (prevNum && (MEASURE[tk.t] || SIZE_UNITS[tk.t])) out[i - 1].u = tk.t;
    }
    // a synonym may stand for two words ("waterproofing" = "عزل مائي")
    var res = [];
    out.forEach(function (x) { if (x.t && x.t.indexOf(' ') > 0) x.t.split(' ').forEach(function (p) { res.push({ w: x.w, t: p }); }); else res.push(x); });
    return res;
  }
  /** Features used for matching: identifying words and spec numbers. Pack counts are not specs. */
  function features(name) {
    stopInit();
    var tk = tokens(name), words = [], nums = [];
    tk.forEach(function (x, i) {
      if (x.n !== undefined) {
        var next = tk[i + 1], prev = tk[i - 1];
        var isPack = (next && next.t === 'حبه') || (prev && CONTAINERS[prev.t] && prev.t !== 'لفه' && !(next && (MEASURE[next.t] || SIZE_UNITS[next.t])));
        if (!isPack) nums.push({ n: x.n, d: x.u ? DIM[x.u] || '' : '' });
        return;
      }
      var t = x.t;
      if (STOP[t] || CONTAINERS[t] || MEASURE[t] || SIZE_UNITS[t] || t === 'x' || t.length < 2 && !/[a-z0-9]/.test(t)) return;
      words.push(t);
    });
    return { words: words, nums: nums };
  }
  /** How likely two labels name the same item, 0..1 (Arabic-aware, bilingual, size-strict). */
  function matchScore(a, b) {
    if (!a || !b) return 0;
    var A = features(a), B = features(b);
    var base;
    if (!A.words.length || !B.words.length) base = DK.similar(a, b) * 0.8;
    else {
      var used = {}, m = 0;
      A.words.forEach(function (w) {
        var best = 0, bi = -1;
        B.words.forEach(function (v, j) { if (used[j]) return; var s = w === v ? 1 : DK.similar(w, v); if (s > best) { best = s; bi = j; } });
        if (best >= 0.72) { used[bi] = 1; m += best; }
      });
      var wd = 2 * m / (A.words.length + B.words.length);
      base = Math.max(wd, 0.85 * DK.similar(a, b));
      // the item's head word (first noun, either word order) carries more weight than the qualifiers
      var hA = A.words.slice(0, 2), hB = B.words.slice(0, 2);
      if (A.words[0] === B.words[0] || hB.indexOf(A.words[0]) >= 0 && hA.indexOf(B.words[0]) >= 0) base = Math.max(base, 0.45 + 0.55 * wd);
    }
    var f = 1;
    if (A.nums.length && B.nums.length) {
      var bl = B.nums.slice(), inter = 0;
      // same value AND same dimension; a number with no unit may stand for either ("12" beside "12 mm"), never a length for an area
      A.nums.forEach(function (a) { var k = -1; bl.some(function (b, j) { if (b.n === a.n && (a.d === b.d || !a.d || !b.d)) { k = j; return true; } return false; }); if (k >= 0) { inter++; bl.splice(k, 1); } });
      var ns = 2 * inter / (A.nums.length + B.nums.length);
      f = ns === 1 ? 1.06 : ns === 0 ? 0.3 : 0.62 + 0.38 * ns;
    } else if (A.nums.length || B.nums.length) f = 0.93;
    return Math.max(0, Math.min(1, base * f));
  }

  /* -------------------------------------------------------- unit arithmetic */
  /** What one selling unit of this offer contains: {pc, kg, l, m, m2, m3} (any subset) and whether it was stated. */
  function contents(item) {
    var tk = tokens((item.name || '') + ' ' + (item.unit || '')), uTk = tokens(item.unit || '');
    var meas = {}, count = null, container = null;
    tk.forEach(function (x, i) {
      if (x.n !== undefined) {
        var next = tk[i + 1], prev = tk[i - 1];
        var nextMeas = next && (MEASURE[next.t] || SIZE_UNITS[next.t]);
        if (next && next.t === 'حبه' && x.n > 1) count = x.n;
        else if (prev && CONTAINERS[prev.t] && prev.t !== 'حبه' && prev.t !== 'لفه' && x.n > 1 && !nextMeas) count = x.n;
        else if (next && CONTAINERS[next.t] && next.t !== 'حبه' && prev && CONTAINERS[prev.t] && x.n > 1) count = x.n;
        else if (prev && prev.w === 'of' && x.n > 1 && !nextMeas) count = x.n;
        if (next && MEASURE[next.t] && next.t !== 'طن') { var ms = MEASURE[next.t]; if (!meas[ms[0]]) meas[ms[0]] = x.n * ms[1]; }
      } else if (x.t === 'درزن') count = 12;
      else if (CONTAINERS[x.t] && x.t !== 'حبه') container = container || x.t;
    });
    // the selling unit itself ("طن", "kg", "m", "كرتون"…)
    var su = null;
    uTk.forEach(function (x) { if (su || x.n !== undefined) return; var t = x.t; if (!MEASURE[t] && !CONTAINERS[t] && AFTER_NUM[x.w]) t = AFTER_NUM[x.w]; if (MEASURE[t] || CONTAINERS[t]) su = t; });
    if (su && MEASURE[su]) { var m0 = MEASURE[su], o = {}; o[m0[0]] = m0[1]; return { c: o, explicit: true, container: su }; }
    var c = {};
    if (su === 'درزن') count = 12;
    // a pack of N: the measures written on the name belong to each piece inside it
    Object.keys(meas).forEach(function (k) { c[k] = meas[k] * (count || 1); });
    if (count) c.pc = count;
    else if (su === 'حبه' || su === 'لوح') c.pc = 1;
    var explicit = !!count || su === 'حبه' || su === 'لوح' || Object.keys(meas).length > 0;
    if (!c.pc && !Object.keys(c).length) c.pc = 1;
    else if (!c.pc && (su === 'حبه' || !su && !container)) c.pc = 1;
    return { c: c, explicit: explicit, container: su || container };
  }

  /* ---------------------------------------------------------------- parsing */
  var CUR = /^(ر\.?\s?س\.?|ريال|ريالات|رس|sar|sr|s\.r|riyal|riyals)$/i;
  var SEP = /^[×xX*@=:\-–—/]+$/;
  var TOTAL_RE = /^(الاجمالي|اجمالي|المجموع|مجموع|الاجمالي الكلي|المجموع الكلي|total|grand total|sub ?total|subtotal|الصافي|صافي|المبلغ الاجمالي|ضريبه|الضريبه|vat|tax|خصم|discount)(?=\s|$)/;
  function isNumTok(t) { return /^\(?-?\d[\d,]*(\.\d+)?\)?$/.test(t) && !/^\d{1,3}(,\d{3})*,\d{1,2}$/.test(t); }
  function isUnitTok(t) { var n = DK.norm(DK.latinDigits(t)); var c = SYN[n] || AFTER_NUM[n] || SYN[stem(n)]; return !!(c && (CONTAINERS[c] || MEASURE[c])) || /^(m2|m3|م2|م3|مترمربع|مترمكعب)$/i.test(t); }
  var TIME_D = /(يوم|ايام|day|days|اسبوع|اسابيع|week|weeks|ساعه|ساعات|hour|hours|شهر|اشهر|month|months)/;
  function readMeta(line, meta) {
    var s = DK.norm(prep(line)), raw = DK.latinDigits(line), n = (raw.match(/\d+(\.\d+)?/) || [])[0], v = n ? parseFloat(n) : null;
    var hit = false, en = function (re) { return re.test(' ' + s + ' '); };
    var vatWord = /(ضريب|vat\b|tax\b)/.test(s);
    if (vatWord) {
      if (/(غير شامل|لا تشمل|لا يشمل|بدون|قبل|excl|exclusive|excluding|without|not incl|before|plus|subject to|تضاف|يضاف|اضافه|extra)/.test(s)) { meta.vatIncluded = false; hit = true; }
      else if (/(شامل|يشمل|تشمل|متضمن|بما فيها|incl|inclusive|including|included|with)/.test(s)) { meta.vatIncluded = true; hit = true; }
      else if (s.split(' ').length <= 6) hit = true;
    }
    var unitM = s.match(TIME_D), mult = function (dflt) { var u = unitM ? unitM[1] : ''; return /اسبوع|اسابيع|week/.test(u) ? 7 : /ساع|hour/.test(u) ? 1 / 24 : /شهر|اشهر|month/.test(u) ? 30 : dflt; };
    if (/(توصيل|تسليم|توريد|delivery|lead ?time|shipping|يسلم|نوصل|مده التنفيذ)/.test(s)) {
      if (v !== null && unitM) { meta.deliveryDays = Math.max(0, Math.round(v * mult(1) * 10) / 10); hit = true; }
      else if (/(يومين|two days)/.test(s)) { meta.deliveryDays = 2; hit = true; }
      else if (/(فوري|نفس يوم|في يوم|immediate|same day|today|فورا)/.test(s)) { meta.deliveryDays = 0; hit = true; }
    }
    if (/(دفع|سداد|payment|credit|اجل|تسهيلات|terms|الدفع)/.test(s)) {
      if (v !== null && unitM) { meta.paymentDays = Math.round(v * mult(1)); hit = true; }
      else if (/(نقد|كاش|cash|مقدم|advance|upfront|عند استلام|on delivery|cod)/.test(s)) { meta.paymentDays = 0; hit = true; }
    }
    if (/(ضمان|كفاله|warranty|guarantee)/.test(s) && v !== null && /(شهر|اشهر|month|سنه|سنوات|سنتين|عام|اعوام|year|years|يوم|ايام|day)/.test(s)) {
      meta.warrantyMonths = /(سن|عام|اعوام|year)/.test(s) ? v * 12 : /(يوم|ايام|day)/.test(s) ? Math.round(v / 30 * 10) / 10 : v; hit = true;
    } else if (/(ضمان|كفاله|warranty|guarantee)/.test(s) && /(سنتين|سنتان|عامين|عامان)/.test(s)) { meta.warrantyMonths = 24; hit = true; }
    else if (/(ضمان|كفاله|warranty|guarantee)/.test(s) && /(سنه|عام|year)/.test(s)) { meta.warrantyMonths = 12; hit = true; }
    if (/(صلاحيه عرض|عرض ساري|عرض سعر|عرض اسعار|رقم عرض|سلام عليكم|محترمين|تحيه)/.test(s) || en(/[\s](valid|validity|quotation|quote no|date|supplier|customer|project|dear|regards)[\s:]/)) hit = true;
    return hit;
  }
  /** One free-text line → item or null. Accepts "name qty price", "name qty unit × price", "name | qty | price | total". */
  function parseLine(line) {
    var s = DK.latinDigits(line).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '').replace(/[،؛]/g, ' ').trim();
    s = s.replace(/^\s*(\d{1,3}\s*[.)\-]\s+|[-•*▪●]\s*)/, '');
    s = s.replace(/(\d)\s*(ر\.?\s?س\.?|ريال|sar|sr)(?=\s|$|[^\p{L}])/giu, '$1 ').replace(/,(?!\d{3}(\D|$))/g, ' ').replace(/(\d)\s*[×xX*@]\s*(\d[\d,.]*)\s*$/, '$1 × $2');
    var toks = s.split(/[\s\t|;]+/).filter(Boolean);
    if (!toks.length) return null;
    var nums = [], unitIdx = -1, i = toks.length - 1;
    for (; i >= 0; i--) {
      var t = toks[i].replace(/^\(|\)$/g, '');
      if (CUR.test(t) || SEP.test(t)) continue;
      if (isNumTok(t) && nums.length < 3) {
        // "4 بوصة" "12 مم": a number followed by a size word belongs to the name
        var nx = toks[i + 1] ? DK.norm(toks[i + 1]) : '';
        if (nums.length === 0 && i < toks.length - 1 && (SIZE_UNITS[SYN[nx] || nx])) break;
        nums.unshift({ v: DK.num(t), i: i }); continue;
      }
      if (nums.length && nums.length < 3 && unitIdx < 0 && isUnitTok(t) && i > 0 && isNumTok(toks[i - 1])) { unitIdx = i; continue; }
      break;
    }
    if (!nums.length) return null;
    var qty = 1, price, total = null, cut;
    if (nums.length === 3) {
      var a = nums[0].v, b = nums[1].v, c = nums[2].v;
      if (Math.abs(a * b - c) <= Math.max(0.02 * c, 0.05)) { qty = a; price = b; total = c; cut = nums[0].i; }
      else nums = nums.slice(1);
    }
    if (price === undefined && nums.length === 2) {
      var x = nums[0].v, y = nums[1].v;
      // "price qty" written the other way round: a decimal first and a whole number second
      if (x % 1 !== 0 && y % 1 === 0 && y > x) { qty = y; price = x; } else { qty = x; price = y; }
      cut = nums[0].i;
    }
    if (price === undefined) { price = nums[nums.length - 1].v; cut = nums[nums.length - 1].i; qty = 1; }
    var unit = unitIdx > cut ? toks[unitIdx] : '';
    var nameT = toks.slice(0, cut).filter(function (t) { return !CUR.test(t); });
    while (nameT.length && SEP.test(nameT[nameT.length - 1])) nameT.pop();
    if (!unit && nameT.length > 1 && isUnitTok(nameT[nameT.length - 1]) && !isNumTok(nameT[nameT.length - 2])) unit = nameT.pop();
    var name = nameT.join(' ').replace(/[\s:|\-–—]+$/, '').replace(/^[\s:|\-–—]+/, '').trim();
    if (!name || !/\p{L}/u.test(name) || !(price > 0)) return null;
    if (TOTAL_RE.test(DK.norm(name))) return null;
    if (qty <= 0) qty = 1;
    return { name: name, unit: unit, qty: qty, price: price, total: total !== null ? total : qty * price };
  }
  var META_HEAD = /^(توصيل|التوصيل|تسليم|التسليم|توريد|التوريد|مده التوريد|delivery|lead time|دفع|الدفع|سداد|طريقه الدفع|شروط الدفع|payment|terms|ضمان|الضمان|warranty|ضريبه|الضريبه|vat|tax|صلاحيه|valid)(?=\s|$)/;
  var UNIT_HEAD = ['unit', 'uom', 'وحده', 'وحده القياس', 'الوحده', 'القياس', 'units of measure'];
  function parseRows(rows) {
    var meta = {}, items = [], skipped = [], body = [];
    (rows || []).forEach(function (r) {
      if (!r) return;
      var cells = r.map(function (c) { return c === null || c === undefined ? '' : String(c).trim(); });
      var filled = cells.filter(Boolean);
      if (!filled.length) return;
      var joined = filled.join(' ');
      var firstText = filled.filter(function (c) { return !DK.isNumeric(c); })[0] || '';
      if (filled.length === 1 || (filled.length === 2 && !filled.some(function (c) { return DK.isNumeric(c); })) || META_HEAD.test(DK.norm(firstText))) { readMeta(joined, meta); return; }
      body.push(r);
    });
    if (!body.length) return { items: items, meta: meta, skipped: skipped, format: 'table' };
    var first = body[0].filter(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; });
    var headerless = first.some(function (c) { return DK.isNumeric(c); });
    var map = null;
    if (!headerless) {
      var sn = DK.sense(body), col = function (role) { var c = sn.cols.filter(function (x) { return x.role === role; })[0]; return c ? c.i : -1; };
      var unitCol = -1; sn.header.forEach(function (h, i) { if (UNIT_HEAD.indexOf(DK.norm(h)) >= 0) unitCol = i; });
      var pc = col('product'); if (pc < 0) { var tx = sn.cols.filter(function (c) { return (c.type === 'text' || c.type === 'category' || c.role === 'id') && c.i !== unitCol; })[0]; if (tx) pc = tx.i; }
      map = { name: pc, unit: unitCol, qty: col('qty'), price: col('price'), total: col('amount') };
      if (map.name < 0 || (map.price < 0 && map.total < 0)) map = null;
      else body = sn.rows;
    }
    body.forEach(function (r) {
      var it = null;
      if (map) {
        var name = String(r[map.name] === null || r[map.name] === undefined ? '' : r[map.name]).trim();
        var qty = map.qty >= 0 ? DK.num(r[map.qty], 0) : 0, price = map.price >= 0 ? DK.num(r[map.price], 0) : 0, total = map.total >= 0 ? DK.num(r[map.total], 0) : 0;
        if (!price && total && qty) price = total / qty;
        if (price && !qty) qty = total && price ? Math.round(total / price * 1000) / 1000 : 1;
        if (name && /\p{L}/u.test(name) && price > 0 && !TOTAL_RE.test(DK.norm(name))) it = { name: name, unit: map.unit >= 0 && r[map.unit] ? String(r[map.unit]).trim() : '', qty: qty || 1, price: price, total: total || (qty || 1) * price };
      } else it = parseLine(r.map(function (c) { return c === null || c === undefined ? '' : String(c); }).join(' | '));
      if (it) items.push(it); else skipped.push(r.join(' '));
    });
    return { items: items, meta: meta, skipped: skipped, format: 'table' };
  }
  function parseText(text) {
    var meta = {}, items = [], skipped = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var it = parseLine(line);
      var isMeta = readMeta(line, meta);
      if (it && !isMeta) items.push(it);
      else if (!isMeta && /\p{L}/u.test(line) && /\d/.test(line)) skipped.push(line.trim());
    });
    return { items: items, meta: meta, skipped: skipped, format: 'text' };
  }
  /** Reads a quote: pasted text, pasted Excel cells (tab separated), or rows from a file. */
  function parseQuote(input) {
    if (Array.isArray(input)) return parseRows(input);
    var lines = String(input || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    var tabbed = lines.filter(function (l) { return l.indexOf('\t') >= 0; }).length;
    if (tabbed >= 2 && tabbed >= lines.length * 0.5) {
      var r = parseRows(lines.map(function (l) { return l.split('\t'); })); r.format = 'cells'; return r;
    }
    return parseText(input);
  }

  /* -------------------------------------------------------------- alignment */
  /** Lines up the same item across suppliers. suppliers: [{items:[{name}]}]. Returns groups [{members:{s:i}, conf:{s:score}}]. */
  function align(suppliers, threshold) {
    var T = threshold === undefined ? 0.5 : threshold, groups = [];
    suppliers.forEach(function (sup, s) {
      var items = sup.items || [], pairs = [];
      items.forEach(function (it, i) {
        groups.forEach(function (g, gi) {
          var best = 0;
          Object.keys(g.members).forEach(function (ms) { var other = suppliers[ms].items[g.members[ms]]; var sc = matchScore(it.name, other.name); if (sc > best) best = sc; });
          if (best >= T) pairs.push({ i: i, gi: gi, sc: best });
        });
      });
      pairs.sort(function (a, b) { return b.sc - a.sc; });
      var takenI = {}, takenG = {};
      pairs.forEach(function (p) {
        if (takenI[p.i] || takenG[p.gi] || groups[p.gi].members[s] !== undefined) return;
        takenI[p.i] = 1; takenG[p.gi] = 1; groups[p.gi].members[s] = p.i; groups[p.gi].conf[s] = p.sc;
      });
      items.forEach(function (it, i) { if (!takenI[i]) { var g = { members: {}, conf: {} }; g.members[s] = i; g.conf[s] = 1; groups.push(g); } });
    });
    groups = tidy(groups);
    return groups;
  }
  function cloneGroups(groups) { return groups.map(function (g) { return { members: Object.assign({}, g.members), conf: Object.assign({}, g.conf), manual: g.manual }; }); }
  function tidy(groups) {
    var out = groups.filter(function (g) { return Object.keys(g.members).length; });
    out.forEach(function (g) { var ks = Object.keys(g.members); g.conf.min = Math.min.apply(null, ks.map(function (k) { return g.conf[k] === undefined ? 1 : g.conf[k]; })); });
    return out;
  }
  /** User re-link: put item `itemIdx` of supplier `s` into group `gi` (or remove the supplier from that group when itemIdx is null). */
  function relink(groups, gi, s, itemIdx) {
    var gs = cloneGroups(groups), g = gs[gi]; if (!g) return gs;
    var prev = g.members[s];
    if (itemIdx === null || itemIdx === undefined || itemIdx === '') {
      if (prev !== undefined) { delete g.members[s]; delete g.conf[s]; var ng = { members: {}, conf: {}, manual: true }; ng.members[s] = prev; ng.conf[s] = 1; gs.push(ng); }
    } else {
      itemIdx = +itemIdx;
      gs.forEach(function (o, oi) { if (oi !== gi && o.members[s] === itemIdx) { delete o.members[s]; delete o.conf[s]; } });
      g.members[s] = itemIdx; g.conf[s] = 1; g.manual = true;
      if (prev !== undefined && prev !== itemIdx) { var ng2 = { members: {}, conf: {}, manual: true }; ng2.members[s] = prev; ng2.conf[s] = 1; gs.push(ng2); }
    }
    return tidy(gs);
  }
  /** User split: every supplier in group gi gets its own line. */
  function split(groups, gi) {
    var gs = cloneGroups(groups), g = gs[gi]; if (!g) return gs;
    var ks = Object.keys(g.members);
    ks.slice(1).forEach(function (k) { var ng = { members: {}, conf: {}, manual: true }; ng.members[k] = g.members[k]; ng.conf[k] = 1; delete g.members[k]; delete g.conf[k]; gs.push(ng); });
    g.manual = true;
    return tidy(gs);
  }

  /* ------------------------------------------------------------- comparison */
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  var DIM_ORDER = ['kg', 'l', 'm', 'm2', 'm3', 'pc'];
  /** Builds the comparison. suppliers: [{name, items, meta:{vatIncluded, deliveryDays, paymentDays, warrantyMonths}}], groups from align().
      opts: {vat:0.15, overhead: extra cost per added supplier, weights:{price,delivery,payment,warranty}, cheapBelow:0.6, highAbove:1.25} */
  function compare(suppliers, groups, opts) {
    opts = opts || {};
    var vat = opts.vat === undefined ? VAT : opts.vat, overhead = Math.max(0, +opts.overhead || 0);
    var W = Object.assign({ price: 50, delivery: 20, payment: 15, warranty: 15 }, opts.weights || {});
    var cheapK = opts.cheapBelow || 0.6, highK = opts.highAbove || 1.25, S = suppliers.length;
    var lines = groups.map(function (g, gi) {
      var offers = [], ks = Object.keys(g.members).map(Number).sort(function (a, b) { return a - b; });
      ks.forEach(function (s) {
        var it = suppliers[s].items[g.members[s]]; if (!it) return;
        var inc = !!(suppliers[s].meta && suppliers[s].meta.vatIncluded);
        offers.push({ s: s, item: it, cont: contents(it), priceEx: inc ? it.price / (1 + vat) : it.price, conf: g.conf[s] === undefined ? 1 : g.conf[s] });
      });
      // choose the comparison dimension: the one most stated offers share (weights before pieces)
      var stated = offers.filter(function (o) { return o.cont.explicit; });
      var dim = null, bestN = 0;
      DIM_ORDER.forEach(function (d) { var n = stated.filter(function (o) { return o.cont.c[d]; }).length; if (n > bestN) { bestN = n; dim = d; } });
      var ref = offers[0], refF = 1;
      if (dim) {
        var fs = {}; stated.forEach(function (o) { if (o.cont.c[dim]) fs[o.cont.c[dim]] = (fs[o.cont.c[dim]] || 0) + 1; });
        // the most common unit wins; on a tie, the unit of the first quote
        var first = stated.filter(function (o) { return o.cont.c[dim]; })[0].cont.c[dim];
        refF = +Object.keys(fs).sort(function (x, y) { return fs[y] - fs[x] || (+y === first) - (+x === first); })[0];
        ref = stated.filter(function (o) { return o.cont.c[dim] === refF; })[0];
      }
      offers.forEach(function (o) {
        o.status = 'same'; o.perRef = o.priceEx; o.qtyRef = o.item.qty;
        if (!dim) return;
        if (o.cont.c[dim] && (o.cont.explicit || dim !== 'pc')) {
          var f = o.cont.c[dim] / refF;
          o.perRef = o.priceEx / f; o.qtyRef = o.item.qty * f;
          if (Math.abs(f - 1) > 1e-9) o.status = 'converted';
        } else if (o.cont.explicit) o.status = 'unclear'; // says what it is, but not in a unit the others use (kg vs pieces)
        else o.status = 'pending';
      });
      // offers that did not say what their unit holds: compare the price with the stated ones
      var known = offers.filter(function (o) { return o.status === 'same' || o.status === 'converted'; });
      var kMed = median(known.map(function (o) { return o.perRef; }));
      var mults = { 1: 1 };
      if (dim === 'pc') stated.forEach(function (o) { var k = o.cont.c.pc / refF; if (k > 1) mults[k] = 1; else if (k < 1) mults[1 / k] = 1; if (o.cont.c.pc > 1) mults[o.cont.c.pc] = 1; });
      if (ref && ref.cont.c.pc > 1) mults[ref.cont.c.pc] = 1;
      offers.forEach(function (o) {
        if (o.status !== 'pending') return;
        if (!kMed) { o.status = 'same'; return; }
        var r = o.priceEx / kMed, best = null;
        // which reading of "one unit" makes this price sit with the others? (per piece, per pack of N, or the same pack)
        Object.keys(mults).map(Number).forEach(function (k) { [k, 1 / k].forEach(function (f) { var d = Math.abs(Math.log(r / f)); if (r / f >= 0.62 && r / f <= 1.6 && (!best || d < best.d)) best = { f: f, d: d }; }); });
        if (!best) { o.status = 'unclear'; return; }
        o.perRef = o.priceEx / best.f; o.qtyRef = o.item.qty * best.f;
        o.status = Math.abs(best.f - 1) < 1e-9 ? 'assumed' : 'assumedPack'; o.packF = best.f;
      });
      var refQty = Math.max.apply(null, offers.filter(function (o) { return o.status !== 'unclear'; }).map(function (o) { return o.qtyRef; }).concat([0]));
      var qtyDiff = offers.some(function (o) { return o.status !== 'unclear' && refQty && Math.abs(o.qtyRef - refQty) / refQty > 0.05; });
      offers.forEach(function (o) { o.cost = o.perRef * refQty; });
      var usable = offers.filter(function (o) { return o.status !== 'unclear'; });
      var med = median(usable.map(function (o) { return o.perRef; }));
      var min = usable.length ? Math.min.apply(null, usable.map(function (o) { return o.perRef; })) : 0;
      var max = usable.length ? Math.max.apply(null, usable.map(function (o) { return o.perRef; })) : 0;
      var cheapest = usable.filter(function (o) { return o.perRef === min; })[0] || null;
      offers.forEach(function (o) {
        o.flags = [];
        if (o.status === 'unclear') o.flags.push('unit');
        if (usable.length >= 2 && o.status !== 'unclear') {
          var others = usable.filter(function (x) { return x !== o; }).map(function (x) { return x.perRef; }), om = median(others);
          if (om && o.perRef < cheapK * om) o.flags.push('cheap');
          if (usable.length >= 3 && med && o.perRef > highK * med) o.flags.push('high');
          if (usable.length === 2 && om && o.perRef > 1.4 * om) o.flags.push('high');
        }
        o.cheapest = cheapest === o && usable.length > 1;
        if (o.conf < 0.62) o.flags.push('conf');
      });
      var label = (ref && ref.item.name) || (offers[0] && offers[0].item.name) || '';
      return { gi: gi, label: label, refUnit: ref ? (ref.item.unit || '') : '', refName: ref ? ref.item.name : '', refQty: refQty, qtyDiff: qtyDiff, dim: dim, offers: offers, bySup: offerMap(offers, S), min: min, max: max, median: med, cheapest: cheapest ? cheapest.s : null, conf: g.conf.min === undefined ? 1 : g.conf.min, manual: !!g.manual };
    });
    function offerMap(offers, n) { var m = []; for (var i = 0; i < n; i++) m.push(null); offers.forEach(function (o) { m[o.s] = o; }); return m; }
    var priced = lines.filter(function (l) { return l.offers.some(function (o) { return o.status !== 'unclear'; }); });
    // per supplier
    var sup = suppliers.map(function (sp, s) {
      var covered = 0, totalEx = 0, missing = [], adj = 0, quoted = 0, quotedEx = 0, unclear = 0;
      priced.forEach(function (l) {
        var o = l.bySup[s];
        if (o && o.status !== 'unclear') { covered++; totalEx += o.cost; adj += o.cost; }
        else {
          if (o) unclear++;
          missing.push(l.gi);
          var alt = l.offers.filter(function (x) { return x.status !== 'unclear'; }).map(function (x) { return x.cost; });
          adj += alt.length ? Math.max.apply(null, alt) : 0; // a missing line is priced at the dearest other offer for fair scoring
        }
      });
      (sp.items || []).forEach(function (it) { quoted += it.total || it.qty * it.price; });
      quotedEx = sp.meta && sp.meta.vatIncluded ? quoted / (1 + vat) : quoted;
      return { s: s, name: sp.name, covered: covered, lines: priced.length, complete: covered === priced.length && priced.length > 0, missing: missing, unclear: unclear,
        totalEx: totalEx, vat: totalEx * vat, totalInc: totalEx * (1 + vat), adj: adj, quoted: quoted, quotedEx: quotedEx, vatIncluded: !!(sp.meta && sp.meta.vatIncluded),
        deliveryDays: num0(sp.meta && sp.meta.deliveryDays), paymentDays: num0(sp.meta && sp.meta.paymentDays), warrantyMonths: num0(sp.meta && sp.meta.warrantyMonths) };
    });
    function num0(v) { return v === null || v === undefined || v === '' || !isFinite(+v) ? null : Math.max(0, +v); }
    // best single supplier: complete offers first, then the most lines covered, then the lowest cost
    var single = null;
    var complete = sup.filter(function (x) { return x.complete; }).sort(function (a, b) { return a.totalEx - b.totalEx; });
    if (complete.length) single = complete[0];
    else if (sup.length) single = sup.slice().sort(function (a, b) { return b.covered - a.covered || a.adj - b.adj; })[0];
    var dearestComplete = complete.length ? complete[complete.length - 1] : null;
    // cheapest per line, every supplier allowed
    var splitPlan = planFor(allIdx(S));
    // the best practical plan: try every set of suppliers, counting the extra cost of each added supplier
    var practical = null, combos = subsets(S, S <= 12 ? S : 3);
    combos.forEach(function (set) {
      var p = planFor(set); if (!p.feasible) return;
      var cost = p.totalEx + overhead * Math.max(0, p.used.length - 1);
      if (!practical || cost < practical.cost - 0.005 || (Math.abs(cost - practical.cost) < 0.005 && p.used.length < practical.used.length)) { practical = p; practical.cost = cost; }
    });
    function allIdx(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
    function subsets(n, maxK) { var out = []; for (var mask = 1; mask < (1 << n); mask++) { var set = []; for (var i = 0; i < n; i++) if (mask & (1 << i)) set.push(i); if (set.length <= maxK) out.push(set); } return out; }
    function planFor(set) {
      var total = 0, pick = [], used = {}, feasible = true;
      priced.forEach(function (l) {
        var best = null; l.offers.forEach(function (o) { if (o.status === 'unclear' || set.indexOf(o.s) < 0) return; if (!best || o.cost < best.cost - 1e-9) best = o; });
        if (!best) { feasible = false; pick.push({ gi: l.gi, s: null }); return; }
        total += best.cost; used[best.s] = (used[best.s] || 0) + best.cost; pick.push({ gi: l.gi, s: best.s, cost: best.cost });
      });
      var u = Object.keys(used).map(Number).sort(function (a, b) { return used[b] - used[a]; });
      return { set: set, feasible: feasible, totalEx: total, used: u, share: used, pick: pick };
    }
    // money compared on the same lines as the single supplier
    function savingVs(p) { if (!single || !p) return { amount: 0, pct: 0 }; var base = single.complete ? single.totalEx : null; if (base === null) { base = 0; p.pick.forEach(function (k) { var l = linesById(k.gi); var o = l.bySup[single.s]; base += o && o.status !== 'unclear' ? o.cost : (k.cost || 0); }); } return { amount: base - p.totalEx, pct: base ? (base - p.totalEx) / base : 0, base: base }; }
    function linesById(gi) { return lines[gi]; }
    // savings: before VAT for the maths, and as paid (VAT added, the handling cost of extra suppliers taken off)
    if (splitPlan) { var sv = savingVs(splitPlan); splitPlan.saving = sv.amount; splitPlan.savingPct = sv.pct; splitPlan.savingInc = sv.amount * (1 + vat); splitPlan.totalInc = splitPlan.totalEx * (1 + vat); }
    if (practical) {
      var sv2 = savingVs(practical), oh = overhead * Math.max(0, practical.used.length - 1);
      practical.overheadTotal = oh; practical.saving = sv2.amount - oh; practical.savingPct = sv2.base ? practical.saving / sv2.base : 0;
      practical.totalInc = practical.totalEx * (1 + vat) + oh; practical.savingInc = sv2.amount * (1 + vat) - oh;
    }
    // weighted score
    var minAdj = Math.min.apply(null, sup.map(function (x) { return x.adj || Infinity; }));
    var dd = sup.map(function (x) { return x.deliveryDays; }).filter(function (v) { return v !== null; });
    var pd = sup.map(function (x) { return x.paymentDays; }).filter(function (v) { return v !== null; });
    var wm = sup.map(function (x) { return x.warrantyMonths; }).filter(function (v) { return v !== null; });
    var minD = dd.length ? Math.min.apply(null, dd) : null, maxP = pd.length ? Math.max.apply(null, pd) : null, maxW = wm.length ? Math.max.apply(null, wm) : null;
    sup.forEach(function (x) {
      var sc = {
        price: x.adj ? minAdj / x.adj : 0,
        delivery: x.deliveryDays === null || minD === null ? 0.5 : (Math.max(minD, 1)) / Math.max(x.deliveryDays, 1),
        payment: x.paymentDays === null || !maxP ? (maxP === 0 ? 1 : 0.5) : x.paymentDays / maxP,
        warranty: x.warrantyMonths === null || !maxW ? (maxW === 0 ? 1 : 0.5) : x.warrantyMonths / maxW
      };
      var tw = 0, acc = 0; Object.keys(sc).forEach(function (k) { var w = Math.max(0, +W[k] || 0); tw += w; acc += w * sc[k]; });
      x.parts = sc; x.score = tw ? Math.round(acc / tw * 100) : 0;
    });
    var ranked = sup.slice().sort(function (a, b) { return b.score - a.score || a.adj - b.adj; });
    return { vat: vat, overhead: overhead, weights: W, lines: lines, priced: priced, sup: sup, single: single, dearestComplete: dearestComplete, split: splitPlan, practical: practical, ranked: ranked, S: S };
  }

  /* ----------------------------------------------------- negotiation points */
  /** Lines where supplier s is dearer than the best offer: what to ask for and how much it saves. */
  function negotiation(res, s) {
    var out = [];
    res.priced.forEach(function (l) {
      var o = l.bySup[s]; if (!o || o.status === 'unclear') return;
      var best = l.offers.filter(function (x) { return x.status !== 'unclear' && x.s !== s && !(x.flags.indexOf('cheap') >= 0); }).sort(function (a, b) { return a.perRef - b.perRef; })[0];
      if (!best || best.perRef >= o.perRef * 0.97) return;
      var target = best.perRef, gap = (o.perRef - target) * l.refQty;
      out.push({ gi: l.gi, label: l.label, unit: l.refUnit, qty: l.refQty, now: o.perRef, target: target, by: best.s, gap: gap, pct: (o.perRef - target) / o.perRef, dearest: l.offers.filter(function (x) { return x.status !== 'unclear'; }).every(function (x) { return x.perRef <= o.perRef + 1e-9; }) });
    });
    return out.sort(function (a, b) { return b.gap - a.gap; });
  }

  /* -------------------------------------------------------- DASHIO reading */
  // Arabic counted nouns: 1 بنداً واحداً, 2 بندين, 3-10 بنود, 11+ بنداً
  function arN(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? n + ' ' + few : n + ' ' + many); }
  function enN(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  var TX = {
    ar: {
      lines: function (n) { return arN(n, 'بند واحد', 'بندان', 'بنود', 'بنداً'); },
      linesAcc: function (n) { return arN(n, 'بنداً واحداً', 'بندين', 'بنود', 'بنداً'); },
      sups: function (n) { return n === 2 ? 'موردَين' : n + ' موردين'; },
      buyAll: function (n, tot, vs, gap, pct) { return 'اشترِ الطلب كاملاً من «' + n + '» بـ ' + tot + ' شامل الضريبة' + (vs ? '، وتوفر ' + gap + ' (' + pct + ') مقارنة بـ«' + vs + '»' : '') + '.'; },
      splitAdd: function (names, amt) { return ' وإن قسّمت الطلب بين ' + names + ' توفر ' + amt + ' إضافية حتى بعد احتساب تكلفة المورد الإضافي.'; },
      noneComplete: function (n, cov, lines) { return 'لا يوجد مورد سعّر كل البنود؛ أقربهم «' + n + '» (' + cov + ' من ' + lines + ')، لذا الأفضل أن تقسم الطلب.'; },
      noneSplit: function (names, tot) { return ' التقسيم بين ' + names + ' يغطي كل البنود بـ ' + tot + ' قبل الضريبة.'; },
      empty: 'ألصق عروض الموردين أو ارفعها لتبدأ المقارنة.', one: 'أضف عرض مورد ثانٍ على الأقل لتظهر المقارنة.',
      tSingle: function (n) { return 'أفضل مورد واحد: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'إجماليه ' + tot + ' قبل الضريبة لكل البنود' + (nxt ? '، وأقرب منافس له «' + nxt + '» أغلى بـ ' + gap : '') + '.'; },
      aSingle: 'مناسب إذا أردت فاتورة واحدة ومتابعة أقل.',
      tSplit: function (k) { return 'التقسيم الذكي على ' + TX.ar.sups(k) + ' يوفر أكثر'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'يوفر ' + amt + ' شامل الضريبة (' + pct + ') مقارنة بالشراء من «' + base + '» وحده، بعد خصم ' + oh + ' تكلفة التعامل مع مورد إضافي.' + (risk ? ' منها ' + risk + ' من سعر منخفض يحتاج تأكيداً.' : ''); },
      aSplit: function (n, k, lines, rest) { return 'انقل ' + TX.ar.linesAcc(k) + ' إلى «' + n + '»: ' + lines + (rest ? '، والباقي من «' + rest + '»' : '') + '.'; },
      tSplitNo: 'تقسيم الطلب لا يستحق العناء هنا',
      bSplitNo: function (amt, oh) { return 'أرخص سعر لكل بند يوفر ' + amt + ' فقط، بينما يكلفك التعامل مع مورد إضافي ' + oh + '.'; },
      aSplitNo: 'اشترِ من مورد واحد، وضع جهدك في التفاوض معه.',
      tNeg: function (n) { return 'فاوض «' + n + '» على هذه البنود'; },
      bNeg: function (items, tot) { return items + '. لو طابق أفضل سعر لديك توفر ' + tot + ' قبل الضريبة.'; },
      aNeg: 'انسخ نقاط التفاوض الجاهزة من تبويب «التفاوض».',
      tMiss: function (n, k) { return '«' + n + '» لم يسعّر ' + TX.ar.linesAcc(k); },
      bMiss: function (list) { return 'الناقص: ' + list + '. عرضه يبدو أرخص لأنه أقصر.'; },
      aMiss: 'اطلب منه تسعير الناقص قبل أن تقارن إجماليه بالآخرين.',
      tCheap: function (item, n) { return 'سعر «' + item + '» عند «' + n + '» منخفض بشكل لافت'; },
      bCheap: function (p, med, pct) { return p + ' مقابل ' + med + ' عند البقية (أقل بـ ' + pct + ').'; },
      aCheap: 'تأكد من الماركة والمواصفة والكمية قبل الاعتماد عليه.',
      tHigh: function (k) { return k === 1 ? 'بند واحد سعره أعلى من السوق بكثير' : TX.ar.lines(k) + ' أسعارها أعلى من السوق بكثير'; },
      bHigh: function (list) { return list + '.'; },
      aHigh: 'لا تقبل هذه الأسعار؛ اطلب تعديلها أو اشترِ هذه البنود من غيره.',
      tVat: 'انتبه: العروض مكتوبة على أساسين مختلفين للضريبة',
      bVat: function (n, before, after) { return 'عرض «' + n + '» مكتوب شاملاً الضريبة (' + before + ') فيبدو الأغلى، لكنه ' + after + ' قبل الضريبة على نفس أساس البقية.'; },
      bVat2: function (n, before, after) { return 'عرض «' + n + '» مكتوب شاملاً الضريبة (' + before + ')، وعلى نفس أساس البقية يصبح ' + after + ' قبل الضريبة.'; },
      aVat: 'وحّدتُ كل العروض قبل الضريبة. تأكد من مفتاح «شامل الضريبة» لكل مورد.',
      tUnit: function (k) { return k === 1 ? 'بند واحد وحدته غير واضحة' : TX.ar.lines(k) + ' وحداتها غير واضحة'; },
      bUnit: function (list) { return list + '. لم أستطع تحويله لوحدة مشتركة فأبعدته عن الإجماليات.'; },
      aUnit: 'اسأل المورد: السعر لكل حبة أم لكل كرتون؟ ثم صحّح السطر.',
      tConv: function (k) { return 'وحّدتُ الوحدات في ' + TX.ar.lines(k); },
      bConv: function (list) { return list + '.'; },
      aConv: 'راجع التحويل في تبويب «المقارنة» إن كان لديك شك.',
      tScore: function (n, sc) { return 'بأوزانك الحالية الأعلى تقييماً «' + n + '» (' + sc + '/100)'; },
      bScore: function (why) { return 'لأنه ' + why + '، رغم أنه ليس الأرخص.'; },
      aScore: 'إن كان السعر أهم لك فارفع وزنه في قسم «القرار».',
      why: { delivery: function (d) { return 'يسلّم خلال ' + d + ' أيام'; }, payment: function (d) { return 'يمهلك ' + d + ' يوماً للدفع'; }, warranty: function (m) { return 'ضمانه ' + m + ' شهراً'; }, price: 'سعره الأقل' },
      tConf: function (k) { return k === 1 ? 'ربط واحد يحتاج نظرة منك' : arN(k, '', 'ربطان يحتاجان', 'روابط تحتاج', 'رابطاً تحتاج') + ' نظرة منك'; },
      bConf: function (list) { return list + '.'; },
      aConf: 'افتح «مراجعة الربط» وصحّح إن كان الربط خاطئاً.',
      and: ' و', sep: '، ', from: ' ← ', q: function (x) { return '«' + x + '»'; }, at: ' عند '
    },
    en: {
      lines: function (n) { return enN(n, 'line', 'lines'); }, linesAcc: function (n) { return enN(n, 'line', 'lines'); },
      sups: function (n) { return n + ' suppliers'; },
      buyAll: function (n, tot, vs, gap, pct) { return 'Buy the whole order from ' + n + ' for ' + tot + ' incl. VAT' + (vs ? ', saving ' + gap + ' (' + pct + ') against ' + vs : '') + '.'; },
      splitAdd: function (names, amt) { return ' Splitting it between ' + names + ' saves another ' + amt + ', even after the cost of a second supplier.'; },
      noneComplete: function (n, cov, lines) { return 'No supplier priced every line; the closest is ' + n + ' (' + cov + ' of ' + lines + '), so splitting the order is the better route.'; },
      noneSplit: function (names, tot) { return ' Splitting between ' + names + ' covers every line for ' + tot + ' before VAT.'; },
      empty: 'Paste or upload supplier quotes to start the comparison.', one: 'Add at least a second supplier quote to compare.',
      tSingle: function (n) { return 'Best single supplier: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'Total ' + tot + ' before VAT for every line' + (nxt ? '; the closest rival, ' + nxt + ', costs ' + gap + ' more' : '') + '.'; },
      aSingle: 'Good if you want one invoice and less follow-up.',
      tSplit: function (k) { return 'A smart split across ' + k + ' suppliers saves more'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'Saves ' + amt + ' incl. VAT (' + pct + ') against buying everything from ' + base + ', after ' + oh + ' for handling an extra supplier.' + (risk ? ' ' + risk + ' of it rests on a low price that needs checking.' : ''); },
      aSplit: function (n, k, lines, rest) { return 'Move ' + enN(k, 'line', 'lines') + ' to ' + n + ': ' + lines + (rest ? '; keep the rest with ' + rest : '') + '.'; },
      tSplitNo: 'Splitting the order is not worth it here',
      bSplitNo: function (amt, oh) { return 'The cheapest price per line saves only ' + amt + ', while handling an extra supplier costs ' + oh + '.'; },
      aSplitNo: 'Buy from one supplier and put the effort into negotiating.',
      tNeg: function (n) { return 'Negotiate these lines with ' + n; },
      bNeg: function (items, tot) { return items + '. Matching your best offer saves ' + tot + ' before VAT.'; },
      aNeg: 'Copy the ready talking points from the Negotiate tab.',
      tMiss: function (n, k) { return n + ' did not price ' + enN(k, 'line', 'lines'); },
      bMiss: function (list) { return 'Missing: ' + list + '. The quote looks cheaper because it is shorter.'; },
      aMiss: 'Ask them to price the missing lines before comparing totals.',
      tCheap: function (item, n) { return n + ' prices "' + item + '" suspiciously low'; },
      bCheap: function (p, med, pct) { return p + ' against ' + med + ' elsewhere (' + pct + ' lower).'; },
      aCheap: 'Check brand, specification and quantity before relying on it.',
      tHigh: function (k) { return enN(k, 'line is', 'lines are') + ' priced far above the market'; },
      bHigh: function (list) { return list + '.'; },
      aHigh: 'Do not accept these; ask for a revision or buy them elsewhere.',
      tVat: 'Careful: the quotes use different VAT bases',
      bVat: function (n, before, after) { return n + ' wrote its prices including VAT (' + before + '), so it looks the dearest; on the same basis as the others it is ' + after + ' before VAT.'; },
      bVat2: function (n, before, after) { return n + ' wrote its prices including VAT (' + before + '); on the same basis as the others it is ' + after + ' before VAT.'; },
      aVat: 'Every quote is compared before VAT. Check the "includes VAT" switch for each supplier.',
      tUnit: function (k) { return enN(k, 'line has', 'lines have') + ' an unclear unit'; },
      bUnit: function (list) { return list + '. I could not convert it to a shared unit, so it is left out of the totals.'; },
      aUnit: 'Ask the supplier: is the price per piece or per carton? Then fix the line.',
      tConv: function (k) { return 'Units normalised on ' + enN(k, 'line', 'lines'); },
      bConv: function (list) { return list + '.'; },
      aConv: 'Check the conversion in the Compare tab if in doubt.',
      tScore: function (n, sc) { return 'With your weights, ' + n + ' scores highest (' + sc + '/100)'; },
      bScore: function (why) { return 'Because it ' + why + ', although it is not the cheapest.'; },
      aScore: 'If price matters more, raise its weight in the Decision section.',
      why: { delivery: function (d) { return 'delivers in ' + d + ' days'; }, payment: function (d) { return 'gives ' + d + ' days to pay'; }, warranty: function (m) { return 'has a ' + m + '-month warranty'; }, price: 'has the lowest price' },
      tConf: function (k) { return enN(k, 'match needs', 'matches need') + ' your eye'; },
      bConf: function (list) { return list + '.'; },
      aConf: 'Open Review matches and fix any wrong link.',
      and: ' and ', sep: ', ', from: ' → ', q: function (x) { return '"' + x + '"'; }, at: ' at '
    }
  };
  function fmtN(n, d) { return DK.fmt(n, d === undefined ? (Math.abs(n) >= 100 ? 0 : (Math.round(n * 100) % 100 ? 2 : 0)) : d); }
  function money(n, lang, d) { return lang === 'en' ? 'SAR ' + fmtN(n, d) : fmtN(n, d) + ' ر.س'; }
  function pct(x) { return DK.fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%'; }
  function short(s, n) { s = String(s || ''); n = n || 34; return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function listJoin(arr, L) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(L.sep) + L.and + arr[arr.length - 1]; }
  /** The reading: a plain-words summary and up to 6 insights, most useful first. */
  function insights(res, lang) {
    lang = lang === 'en' ? 'en' : 'ar'; var L = TX[lang], m = function (n, d) { return money(n, lang, d); };
    var nameOf = function (s) { return res.sup[s].name; }, qn = function (s) { return lang === 'en' ? nameOf(s) : '«' + nameOf(s) + '»'; };
    if (!res.priced.length) return { summary: L.empty, insights: [] };
    if (res.sup.filter(function (x) { return x.covered > 0; }).length < 2) return { summary: L.one, insights: [] };
    var slots = {}, sum = '';
    var single = res.single, complete = res.sup.filter(function (x) { return x.complete; }).sort(function (a, b) { return a.totalEx - b.totalEx; });
    var second = single && single.complete && complete.length > 1 ? complete[1] : null;
    var p = res.practical, useSplit = p && p.used.length > 1 && p.saving >= Math.max(100, 0.01 * ((single && single.totalEx) || 0));
    if (single && single.complete) {
      var dear = res.dearestComplete && res.dearestComplete.s !== single.s ? res.dearestComplete : null;
      sum = L.buyAll(single.name, m(single.totalInc), dear ? dear.name : '', dear ? m(dear.totalInc - single.totalInc) : '', dear ? pct((dear.totalEx - single.totalEx) / dear.totalEx) : '');
      if (useSplit) sum += L.splitAdd(listJoin(p.used.map(qn), L), m(p.savingInc));
      slots.single = { tone: 'good', title: L.tSingle(single.name), body: L.bSingle(m(single.totalEx), second ? second.name : '', second ? m(second.totalEx - single.totalEx) : ''), action: L.aSingle };
    } else if (single) {
      sum = L.noneComplete(single.name, single.covered, single.lines);
      if (p) sum += L.noneSplit(listJoin(p.used.map(qn), L), m(p.totalEx));
    }
    if (useSplit) {
      var baseS = single && single.complete ? single.s : p.used[0];
      var moved = p.pick.filter(function (k) { return k.s !== null && k.s !== baseS; });
      var to = moved.length ? moved[0].s : p.used[1];
      var movedTo = moved.filter(function (k) { return k.s === to; });
      var labels = movedTo.slice(0, 3).map(function (k) { return short(res.lines[k.gi].label, 26); });
      var risk = 0;
      p.pick.forEach(function (k) { if (k.s === null) return; var o = res.lines[k.gi].bySup[k.s]; if (o && o.flags.indexOf('cheap') >= 0) { var alt = res.lines[k.gi].offers.filter(function (x) { return x !== o && x.status !== 'unclear'; }).map(function (x) { return x.cost; }); if (alt.length) risk += Math.min.apply(null, alt) - o.cost; } });
      slots.split = { tone: 'good', title: L.tSplit(p.used.length), body: L.bSplit(m(p.savingInc), pct(p.savingPct), nameOf(baseS), m(p.overheadTotal), risk > 0.5 ? m(Math.min(risk, p.saving)) : ''),
        action: L.aSplit(nameOf(to), movedTo.length, labels.join(L.sep) + (movedTo.length > 3 ? '…' : ''), p.used.indexOf(baseS) >= 0 && baseS !== to ? nameOf(baseS) : '') };
    } else if (res.split && res.split.used.length > 1 && single && single.complete && res.overhead > 0) {
      slots.split = { tone: 'info', title: L.tSplitNo, body: L.bSplitNo(m(Math.max(0, res.split.saving)), m(res.overhead * (res.split.used.length - 1))), action: L.aSplitNo };
    }
    // negotiation with the supplier we recommend
    var target = single ? single.s : null;
    if (target !== null) {
      var neg = negotiation(res, target).slice(0, 3);
      if (neg.length) {
        var tot = neg.reduce(function (a, n) { return a + n.gap; }, 0);
        var items = neg.map(function (n) { return L.q(short(n.label, 24)) + ' ' + m(n.now) + L.from + m(n.target); }).join(L.sep);
        slots.neg = { tone: 'info', title: L.tNeg(nameOf(target)), body: L.bNeg(items, m(tot)), action: L.aNeg };
      }
    }
    // VAT written on different bases
    var withData = res.sup.filter(function (x) { return x.covered; }), vatSup = withData.filter(function (x) { return x.vatIncluded; });
    if (vatSup.length && vatSup.length < withData.length) {
      var v = vatSup.slice().sort(function (a, b) { return a.totalEx - b.totalEx; })[0];
      // as written, without fixing VAT: would this supplier look dearer than someone it actually beats?
      var looksDear = withData.some(function (x) { return x.s !== v.s && !x.vatIncluded && x.totalEx > v.totalEx && x.totalEx < v.totalEx * (1 + res.vat); });
      slots.vat = { tone: looksDear ? 'warn' : 'info', title: L.tVat, body: (looksDear ? L.bVat : L.bVat2)(v.name, m(v.totalEx * (1 + res.vat)), m(v.totalEx)), action: L.aVat, strong: looksDear };
    }
    // missing lines
    var miss = res.sup.filter(function (x) { return x.missing.length - x.unclear > 0 && x.covered > 0; }).sort(function (a, b) { return b.missing.length - a.missing.length; })[0];
    if (miss) {
      var mlist = miss.missing.filter(function (gi) { return !res.lines[gi].bySup[miss.s]; });
      if (mlist.length) slots.miss = { tone: 'bad', title: L.tMiss(miss.name, mlist.length), body: L.bMiss(mlist.slice(0, 3).map(function (gi) { return short(res.lines[gi].label, 34); }).join(L.sep) + (mlist.length > 3 ? '…' : '')), action: L.aMiss };
    }
    // too cheap to trust
    var cheap = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.flags.indexOf('cheap') >= 0) { var om = median(l.offers.filter(function (x) { return x !== o && x.status !== 'unclear'; }).map(function (x) { return x.perRef; })); cheap.push({ l: l, o: o, om: om, gap: (om - o.perRef) / om }); } }); });
    cheap.sort(function (a, b) { return b.gap - a.gap; });
    if (cheap.length) { var c = cheap[0]; slots.cheap = { tone: 'warn', title: L.tCheap(short(c.l.label, 28), nameOf(c.o.s)), body: L.bCheap(m(c.o.perRef), m(c.om), pct(c.gap)), action: L.aCheap }; }
    // far above the market
    var high = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.flags.indexOf('high') >= 0) high.push({ l: l, o: o, x: o.perRef / l.median }); }); });
    high.sort(function (a, b) { return b.x - a.x; });
    if (high.length) slots.high = { tone: 'warn', title: L.tHigh(high.length), body: L.bHigh(high.slice(0, 2).map(function (h) { return L.q(short(h.l.label, 22)) + L.at + nameOf(h.o.s) + ' +' + pct(h.x - 1); }).join(L.sep)), action: L.aHigh };
    // units
    var unclear = [], conv = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.status === 'unclear') unclear.push({ l: l, o: o }); if (o.status === 'converted' || o.status === 'assumedPack') conv.push({ l: l, o: o }); }); });
    if (unclear.length) slots.unit = { tone: 'warn', title: L.tUnit(unclear.length), body: L.bUnit(unclear.slice(0, 3).map(function (u) { return L.q(short(u.l.label, 24)) + L.at + nameOf(u.o.s); }).join(L.sep)), action: L.aUnit };
    if (conv.length) slots.conv = { tone: 'info', title: L.tConv(conv.length), body: L.bConv(conv.slice(0, 2).map(function (u) { return convText(u, lang); }).join(L.sep)), action: L.aConv };
    // the weighted score disagrees with the cheapest
    var top = res.ranked[0];
    if (top && single && top.s !== single.s && top.covered) {
      var why = ['delivery', 'payment', 'warranty'].filter(function (k) { return top.parts[k] >= 0.99 && (res.weights[k] || 0) > 0; }).map(function (k) { return k === 'delivery' ? L.why.delivery(fmtN(top.deliveryDays, 0)) : k === 'payment' ? L.why.payment(fmtN(top.paymentDays, 0)) : L.why.warranty(fmtN(top.warrantyMonths, 0)); });
      if (why.length) slots.score = { tone: 'info', title: L.tScore(top.name, top.score), body: L.bScore(listJoin(why, L)), action: L.aScore };
    }
    var low = res.lines.filter(function (l) { return !l.manual && l.offers.length > 1 && l.conf < 0.62; });
    if (low.length) slots.conf = { tone: 'warn', title: L.tConf(low.length), body: L.bConf(low.slice(0, 3).map(function (l) { return l.offers.map(function (o) { return short(o.item.name, 20); }).join(' = '); }).join(L.sep)), action: L.aConf };
    // most useful first: the decision, what to negotiate, then risks, then the nice-to-know
    var order = ['single', 'split', 'neg', slots.vat && slots.vat.strong ? 'vat' : '', 'miss', 'cheap', 'unit', 'conf', 'high', 'vat', 'score', 'conv'];
    var out = [], seen = {};
    order.forEach(function (k) { if (k && slots[k] && !seen[k]) { seen[k] = 1; out.push(slots[k]); } });
    var dd = function (t) { return t ? String(t).replace(/\.\./g, '.').replace(/\.\s*\./g, '.') : t; };
    return { summary: dd(sum), insights: out.slice(0, 6).map(function (i) { return { tone: i.tone, title: dd(i.title), body: dd(i.body), action: dd(i.action) }; }) };
  }
  function convText(u, lang) {
    var o = u.o, l = u.l, it = o.item;
    var from = (it.unit || (lang === 'en' ? 'unit' : 'وحدة')), to = l.refUnit || (lang === 'en' ? 'unit' : 'وحدة');
    return lang === 'en' ? '"' + short(it.name, 22) + '" (' + from + ' → ' + to + ')' : '«' + short(it.name, 22) + '» (' + from + ' ← ' + to + ')';
  }
  /** Plain-text talking points the buyer can send to supplier s. */
  function negotiationText(res, s, lang) {
    lang = lang === 'en' ? 'en' : 'ar';
    var list = negotiation(res, s), m = function (n) { return money(n, lang); }, name = res.sup[s].name;
    if (!list.length) return lang === 'en' ? 'Your prices are already the best on every line we compared. Thank you.' : 'أسعاركم هي الأفضل في كل البنود التي قارنّاها. شكراً لكم.';
    var lines = list.slice(0, 6).map(function (n, i) { return (i + 1) + '. ' + n.label + ': ' + m(n.now) + (lang === 'en' ? ' → we have ' : ' ← لدينا عرض بـ ') + m(n.target) + (lang === 'en' ? ' per ' : ' لكل ') + (n.unit || (lang === 'en' ? 'unit' : 'وحدة')); });
    var tot = list.slice(0, 6).reduce(function (a, n) { return a + n.gap; }, 0);
    if (lang === 'en') return 'Hello ' + name + ',\nThank you for your quotation. We received lower offers on these lines:\n' + lines.join('\n') + '\nIf you can match them (about ' + m(tot) + ' before VAT on this order), we would like to place the full order with you.';
    return 'السلام عليكم ' + name + '،\nشكراً على عرضكم. وصلتنا أسعار أقل في هذه البنود:\n' + lines.join('\n') + '\nإذا طابقتم هذه الأسعار (نحو ' + m(tot) + ' قبل الضريبة على هذا الطلب) نعتمد الطلب كاملاً لديكم.';
  }
  /** A short recommendation memo (array of lines) for print/export. */
  function memo(res, lang) {
    lang = lang === 'en' ? 'en' : 'ar'; var r = insights(res, lang), m = function (n) { return money(n, lang); }, out = [];
    out.push(r.summary);
    res.sup.forEach(function (x) { out.push((lang === 'en' ? '• ' + x.name + ': ' + m(x.totalEx) + ' before VAT, ' + x.covered + '/' + x.lines + ' lines, score ' + x.score : '• ' + x.name + ': ' + m(x.totalEx) + ' قبل الضريبة، ' + x.covered + ' من ' + x.lines + ' بنود، التقييم ' + x.score)); });
    r.insights.forEach(function (i) { out.push('— ' + i.title + ': ' + (i.body || '') + (i.action ? ' ' + i.action : '')); });
    return out;
  }

  /* ---------------------------------------------------------- sample quotes */
  // Fictional suppliers. Each writes its quote its own way, as real quotes arrive: different spellings,
  // units (ton vs kg, carton vs piece), VAT bases and languages. The English page gets the same quotes
  // with the first two suppliers writing in English and the third in Arabic.
  var SAMPLES = {
    build: {
      title: { ar: 'تشطيب محل تجاري', en: 'Shop fit-out' }, overhead: 250,
      suppliers: [
        { name: { ar: 'مؤسسة الركن المتين', en: 'Al-Rukn Al-Mateen Est.' }, mode: 'text', text: {
          ar: ['عرض سعر رقم 2611 — مؤسسة الركن المتين',
            'أسمنت مقاوم 50 كجم  120 كيس × 21',
            'رمل ناعم مغسول  15 م3 × 95',
            'حديد تسليح 12 مم  2 طن × 3,150',
            'بلوك أسمنتي 20 سم  1500 حبة × 3.40',
            'بلاط بورسلين 60×60  180 م2 × 66',
            'لاصق بلاط 20 كجم  60 كيس × 24',
            'دهان داخلي أبيض 18 لتر  25 سطل × 98',
            'معجون جدران 25 كجم  30 كيس × 31',
            'سلك كهرباء 4 مم لفة 100 م  12 لفة × 279',
            'مفتاح إنارة مفرد (كرتون 12 حبة)  8 كرتون × 168',
            'ماسورة PVC 4 بوصة 6 م  40 حبة × 49',
            'لفائف عزل مائي 4 مم  20 لفة × 78',
            'ألواح جبس بورد 12.5 مم  120 لوح × 25.50',
            'كشاف LED سقف 18 واط  60 حبة × 44',
            'سيليكون شفاف (كرتون 24 حبة)  2 كرتون × 216',
            'التوريد خلال 7 أيام عمل', 'الدفع: آجل 30 يوم', 'ضمان 12 شهر على الأدوات الكهربائية', 'الأسعار غير شاملة ضريبة القيمة المضافة'],
          en: ['Quotation No. 2611 — Al-Rukn Al-Mateen Est.',
            'Resistant cement 50 kg  120 bag × 21',
            'Washed fine sand  15 m3 × 95',
            'Rebar 12 mm  2 ton × 3,150',
            'Concrete block 20 cm  1500 pcs × 3.40',
            'Porcelain tile 60×60  180 m2 × 66',
            'Tile adhesive 20 kg  60 bag × 24',
            'Interior white paint 18 L  25 pail × 98',
            'Wall putty 25 kg  30 bag × 31',
            'Electric wire 4 mm roll 100 m  12 roll × 279',
            'Single light switch (carton of 12 pcs)  8 carton × 168',
            'PVC pipe 4 inch 6 m  40 pcs × 49',
            'Waterproofing rolls 4 mm  20 roll × 78',
            'Gypsum board 12.5 mm  120 sheet × 25.50',
            'LED ceiling downlight 18 W  60 pcs × 44',
            'Clear silicone (carton of 24 pcs)  2 carton × 216',
            'Delivery within 7 working days', 'Payment: 30 days credit', 'Warranty 12 months on electrical items', 'Prices exclude VAT'] } },
        { name: { ar: 'مستودعات الريم', en: 'Al-Reem Depots' }, mode: 'cells', text: {
          ar: ['البند\tالوحدة\tالكمية\tسعر الوحدة\tالإجمالي',
            'اسمنت مقاوم كيس50كغ\tكيس\t120\t21.85\t2622',
            'رمل ناعم\tم3\t15\t103.50\t1552.5',
            'حديد 12مم\tكجم\t2000\t3.68\t7360',
            'بلك اسمنتي 20سم\tحبة\t1500\t3.34\t5010',
            'بورسلين 60*60 درجة أولى\tم2\t180\t63.25\t11385',
            'لاصق سيراميك وبورسلين 20كغ\tكيس\t60\t25.30\t1518',
            'بوية داخلية بيضاء 18ل\tسطل\t25\t126.50\t3162.5',
            'معجون جدران 25كغ\tكيس\t30\t36.80\t1104',
            'اسلاك كهرباء 4مم (100 متر)\tلفة\t12\t287.50\t3450',
            'مفاتيح انارة مفرد\tحبة\t96\t17.25\t1656',
            'مواسير بي في سي 4 انش 6م\tحبة\t40\t48.30\t1932',
            'عزل مائي رول 4مم\tرول\t20\t115\t2300',
            'جبسن بورد 12.5مم\tلوح\t120\t24.15\t2898',
            'سبوت ليد سقفي 18w\tحبة\t60\t40.25\t2415',
            'سليكون شفاف\tحبة\t48\t10.35\t496.8',
            'الأسعار شاملة ضريبة القيمة المضافة 15%', 'التسليم خلال 3 أيام', 'الدفع نقداً عند الاستلام', 'ضمان 6 أشهر'],
          en: ['Item\tUnit\tQty\tUnit price\tTotal',
            'Cement resistant bag50kg\tbag\t120\t21.85\t2622',
            'Fine sand\tm3\t15\t103.50\t1552.5',
            'Steel rebar 12mm\tkg\t2000\t3.68\t7360',
            'Cement block 20cm\tpc\t1500\t3.34\t5010',
            'Porcelain 60*60 first grade\tm2\t180\t63.25\t11385',
            'Tile adhesive ceramic/porcelain 20kg\tbag\t60\t25.30\t1518',
            'Paint interior white 18ltr\tpail\t25\t126.50\t3162.5',
            'Putty for walls 25kg\tbag\t30\t36.80\t1104',
            'Electrical cables 4mm (100 meter)\troll\t12\t287.50\t3450',
            'Light switches single\tpc\t96\t17.25\t1656',
            'PVC pipes 4in 6m\tpc\t40\t48.30\t1932',
            'Waterproof membrane roll 4mm\troll\t20\t115\t2300',
            'Gypsum boards 12.5mm\tsheet\t120\t24.15\t2898',
            'LED spot light ceiling 18w\tpc\t60\t40.25\t2415',
            'Silicon clear\tpc\t48\t10.35\t496.8',
            'Prices include 15% VAT', 'Delivery in 3 days', 'Payment cash on delivery', 'Warranty 6 months'] } },
        { name: { ar: 'تجارة الأفق', en: 'Al-Ufuq Trading' }, mode: 'text', text: {
          ar: ['Al-Ufuq Trading — Quotation',
            'Resistant cement 50kg bag, 120, 20.25',
            'رمل مغسول ناعم - 15 م3 - 88',
            'Rebar 12mm, 2 ton, 2,870',
            'Concrete block 20cm, 1500 pcs, 3.25',
            'Porcelain tile 60x60, 180 m2, 52',
            'Tile adhesive 20kg, 60 bag, 26.50',
            'Interior paint white 18L, 25 pail, 49',
            'Wall putty 25kg, 30 bag, 29',
            'Electric wire 4mm, 1200 m, 2.55',
            'Single light switch, 96 pcs, 13.50',
            'PVC pipe 4" 6m, 40 pcs, 44',
            'Waterproofing membrane 4mm, 20 roll, 72',
            'Gypsum board 12.5mm, 120 sheet, 22.50',
            'Clear silicone, 2 carton, 199',
            'Delivery: 10 days', 'Payment: 60 days credit', 'Warranty: 2 years', 'Prices exclude VAT'],
          en: ['عرض أسعار — تجارة الأفق',
            'أسمنت مقاوم كيس 50 كجم - 120 كيس - 20.25',
            'رمل مغسول ناعم - 15 م3 - 88',
            'حديد تسليح 12مم - 2 طن - 2,870',
            'بلوك اسمنتي 20 سم - 1500 حبة - 3.25',
            'بورسلين 60×60 - 180 م2 - 52',
            'لاصق بلاط 20 كجم - 60 كيس - 26.50',
            'دهان داخلي أبيض 18 لتر - 25 سطل - 49',
            'معجون جدران 25 كجم - 30 كيس - 29',
            'سلك كهرباء 4 مم - 1200 متر - 2.55',
            'مفتاح إنارة مفرد - 96 حبة - 13.50',
            'ماسورة PVC 4 بوصة 6 م - 40 حبة - 44',
            'عزل مائي لفات 4 مم - 20 لفة - 72',
            'جبس بورد 12.5 مم - 120 لوح - 22.50',
            'سيليكون شفاف - 2 كرتون - 199',
            'مدة التوريد 10 أيام', 'الدفع آجل 60 يوماً', 'الضمان سنتان', 'الأسعار غير شاملة الضريبة'] } }
      ]
    },
    food: {
      title: { ar: 'مشتريات مطعم أسبوعية', en: 'Weekly restaurant supplies' }, overhead: 40,
      suppliers: [
        { name: { ar: 'مؤسسة الوفرة الغذائية', en: 'Al-Wafra Foods Est.' }, mode: 'text', text: {
          ar: ['أرز بسمتي 40 كجم  6 كيس × 299', 'زيت قلي دوار الشمس 18 لتر  8 سطل × 124', 'صدور دجاج مجمد 10 كجم  12 كرتون × 176',
            'طماطم طازجة صندوق 6 كجم  20 صندوق × 21', 'بصل أحمر 10 كجم  10 كيس × 19', 'بطاطس مقلية مجمدة 2.5 كجم  40 كيس × 23',
            'جبنة موزاريلا 2 كجم  15 حبة × 59', 'دقيق أبيض 45 كجم  3 كيس × 92', 'أكواب ورقية 8 أونص (كرتون 1000 حبة)  4 كرتون × 158',
            'مناديل طاولة (كرتون 24 باكيت)  5 كرتون × 96', 'قفازات نيتريل (علبة 100 حبة)  20 علبة × 24', 'معجون طماطم 800 جم (كرتون 12 علبة)  6 كرتون × 66',
            'التوصيل خلال يومين', 'الدفع آجل 15 يوم', 'الأسعار غير شاملة الضريبة'],
          en: ['Basmati rice 40 kg  6 bag × 299', 'Sunflower frying oil 18 L  8 pail × 124', 'Frozen chicken breast 10 kg  12 carton × 176',
            'Fresh tomato crate 6 kg  20 crate × 21', 'Red onion 10 kg  10 bag × 19', 'Frozen fries 2.5 kg  40 bag × 23',
            'Mozzarella cheese 2 kg  15 pcs × 59', 'White flour 45 kg  3 bag × 92', 'Paper cups 8 oz (carton of 1000 pcs)  4 carton × 158',
            'Table napkins (carton of 24 packs)  5 carton × 96', 'Nitrile gloves (box of 100 pcs)  20 box × 24', 'Tomato paste 800 g (carton of 12 cans)  6 carton × 66',
            'Delivery within 2 days', 'Payment: 15 days credit', 'Prices exclude VAT'] } },
        { name: { ar: 'أسواق المذاق للجملة', en: 'Al-Mazaq Wholesale' }, mode: 'cells', text: {
          ar: ['الصنف\tالوحدة\tالكمية\tالسعر\tالإجمالي', 'رز بسمتي كيس 40كغ\tكيس\t6\t316.25\t1897.5', 'زيت دوار الشمس للقلي 18ل\tجالون\t8\t126.50\t1012',
            'صدر دجاج مثلج 10كغ\tكرتون\t12\t178.25\t2139', 'طماطم 6كغ\tصندوق\t20\t26.45\t529', 'بصل احمر 10كغ\tكيس\t10\t20.70\t207',
            'بطاطس اصابع مجمدة 2.5كغ\tكيس\t40\t24.15\t966', 'موزاريلا 2كغ\tحبة\t15\t66.70\t1000.5', 'دقيق 45كغ\tكيس\t3\t101.20\t303.6',
            'كاسات ورق 8oz\tحبة\t4000\t0.16\t640', 'مناديل\tباكيت\t120\t4.60\t552', 'جوانتي نيتريل 100حبة\tعلبة\t20\t25.30\t506', 'معجون طماطم 800جم\tعلبة\t72\t6.90\t496.8',
            'الأسعار شاملة الضريبة', 'التوصيل في نفس اليوم', 'الدفع نقداً'],
          en: ['Item\tUnit\tQty\tPrice\tTotal', 'Rice basmati bag 40kg\tbag\t6\t316.25\t1897.5', 'Oil sunflower for frying 18ltr\tgallon\t8\t126.50\t1012',
            'Chicken breast frozen 10kg\tcarton\t12\t178.25\t2139', 'Tomatoes 6kg\tcrate\t20\t26.45\t529', 'Onion red 10kg\tbag\t10\t20.70\t207',
            'Potato fries frozen 2.5kg\tbag\t40\t24.15\t966', 'Mozzarella 2kg\tpc\t15\t66.70\t1000.5', 'Flour 45kg\tbag\t3\t101.20\t303.6',
            'Paper cup 8oz\tpc\t4000\t0.16\t640', 'Napkins\tpack\t120\t4.60\t552', 'Gloves nitrile 100pcs\tbox\t20\t25.30\t506', 'Tomato paste 800g\tcan\t72\t6.90\t496.8',
            'Prices include VAT', 'Delivery same day', 'Payment cash'] } },
        { name: { ar: 'مخازن السنبلة', en: 'Al-Sunbula Stores' }, mode: 'text', text: {
          ar: ['Basmati rice 40kg, 6 bag, 268', 'Sunflower frying oil 18L, 8 pail, 109', 'Frozen chicken breast 10kg, 12 carton, 149',
            'Tomato 6kg, 20 crate, 17', 'Red onion 10kg, 10 bag, 18', 'Frozen fries 2.5kg, 40 bag, 25', 'Mozzarella cheese 2kg, 15 pcs, 49',
            'Paper cup 8oz (carton 1000 pcs), 4 carton, 152', 'Nitrile gloves (box 100 pcs), 20 box, 21',
            'Delivery: 3 days', 'Payment: 30 days', 'Prices excl. VAT'],
          en: ['أرز بسمتي 40 كجم - 6 كيس - 268', 'زيت قلي 18 لتر دوار الشمس - 8 سطل - 109', 'صدور دجاج مجمدة 10 كجم - 12 كرتون - 149',
            'طماطم 6 كجم - 20 صندوق - 17', 'بصل أحمر 10 كجم - 10 كيس - 18', 'بطاطس مجمدة 2.5 كجم - 40 كيس - 25', 'جبنة موزاريلا 2 كجم - 15 حبة - 49',
            'أكواب ورق 8 أونص (كرتون 1000 حبة) - 4 كرتون - 152', 'قفازات نيتريل (علبة 100 حبة) - 20 علبة - 21',
            'التوصيل خلال 3 أيام', 'الدفع آجل 30 يوماً', 'الأسعار غير شاملة الضريبة'] } }
      ]
    }
  };
  /** Builds supplier objects from a sample in the given language. */
  function sample(key, lang) {
    var sm = SAMPLES[key] || SAMPLES.build, L = lang === 'en' ? 'en' : 'ar';
    return sm.suppliers.map(function (sp) { var text = sp.text[L].join('\n'), q = parseQuote(text); return { name: sp.name[L], mode: sp.mode, text: text, items: q.items, meta: Object.assign({ vatIncluded: false }, q.meta), skipped: q.skipped }; });
  }

  return { VAT: VAT, tokens: tokens, features: features, matchScore: matchScore, contents: contents, parseLine: parseLine, parseText: parseText, parseRows: parseRows, parseQuote: parseQuote,
    align: align, relink: relink, split: split, compare: compare, negotiation: negotiation, negotiationText: negotiationText, insights: insights, memo: memo, money: money, median: median,
    SAMPLES: SAMPLES, sample: sample };
});
