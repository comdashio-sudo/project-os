/* Smart Compare engine — reads supplier quotes, lines up the same item across suppliers,
   normalises units and VAT, and works out the best way to buy.
   Pure functions: runs in Node for tests (require) and in the browser (window.SmartCompareEngine).
   Nothing here talks to a network. All money is SAR; VAT rate is a fraction (0.15). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kit.js'));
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
  syn('اونص', 'oz|ounce|ounces');
  // Urdu spellings (2026-12-23): registered in folded form, the way tokens() reads them (ئ and آ fold in DK.norm)
  function synU(canon, list) { list.split('|').forEach(function (w) { SYN[DK.norm(w)] = canon; }); }
  synU('كجم', 'کلو|کلوگرام|کلوز'); synU('جم', 'گرام|گرامز'); synU('لتر', 'لیٹر|لیٹرز'); synU('مل', 'ملیلیٹر');
  synU('متر', 'میٹر|میٹرز'); synU('مم', 'ملیمیٹر'); synU('سم', 'سینٹیمیٹر'); synU('بوصه', 'انچ|انچز'); synU('واط', 'واٹ|واٹس'); synU('طن', 'ٹن|ٹنز');
  synU('كيس', 'بوری|بوریاں|تھیلا|تھیلے'); synU('كرتون', 'کارٹن|کارٹنز|کارٹون'); synU('علبه', 'ڈبہ|ڈبے|ڈبا|ڈبی|کین|کینز');
  synU('باكيت', 'پیکٹ|پیکٹس|پیک|پیکس'); synU('سطل', 'بالٹی|بالٹیاں|گیلن'); synU('لفه', 'رول|رولز|کوائل'); synU('لوح', 'شیٹ|شیٹس|پینل|پینلز|تختہ');
  synU('حبه', 'پیس|پیسز|نگ|دانہ|دانے|یونٹ'); synU('درزن', 'درجن'); synU('صندوق', 'کریٹ|کریٹس|پیٹی|پیٹیاں'); synU('طقم', 'سیٹ|سیٹس'); synU('برميل', 'ڈرم|ڈرمز'); synU('صحن', 'ٹرے');
  synU('اسمنت', 'سیمنٹ|کنکریٹ'); synU('مقاوم', 'مزاحم|مزاحمتی|ریزسٹنٹ'); synU('رمل', 'ریت'); synU('مغسول', 'دھلی|دھلا|دھلائی'); synU('ناعم', 'باریک|فائن');
  synU('حديد', 'سریا|سریہ|اسٹیل|لوہا|لوہے'); synU('تسليح', 'ریبار'); synU('بلوك', 'بلاک|بلاکس|اینٹ|اینٹیں'); synU('بلاط', 'ٹائل|ٹائلز|ٹائلیں|ٹائلنگ');
  synU('بورسلين', 'پورسلین|پورسلن'); synU('سيراميك', 'سیرامک|سیرامکس'); synU('لاصق', 'گوند|ایڈہیسو|ایڈہیسیو'); synU('دهان', 'پینٹ|پینٹس|ایملشن');
  synU('داخلي', 'اندرونی|انٹیریئر'); synU('خارجي', 'بیرونی|ایکسٹیریئر'); synU('ابيض', 'سفید'); synU('احمر', 'لال|سرخ'); synU('اصفر', 'پیلا|زرد'); synU('اخضر', 'سبز|ہرا'); synU('اسود', 'کالا|سیاہ');
  synU('معجون', 'پٹی|پیسٹ'); synU('جدار', 'دیوار|دیواریں|وال'); synU('سلك', 'تار|تاریں|کیبل|کیبلز|وائر|وائرنگ'); synU('كهرباء', 'بجلی|الیکٹرک|الیکٹریکل');
  synU('مفتاح', 'سوئچ|سوئچز'); synU('اناره', 'لائٹ|لائٹس|روشنی'); synU('مفرد', 'سنگل'); synU('ماسوره', 'پائپ|پائپس'); synU('عزل', 'انسولیشن|پروفنگ|پروف'); synU('مائي', 'واٹر|پانی');
  synU('غشاء', 'ممبرین|جھلی'); synU('جبس', 'جپسم|جپسن'); synU('بورد', 'بورڈ|بورڈز'); synU('كشاف', 'اسپاٹ|سپاٹ|ڈاؤنلائٹ'); synU('سقف', 'چھت|سیلنگ'); synU('سيليكون', 'سلیکون|سیلیکون');
  synU('شفاف', 'ٹرانسپیرنٹ|کلیئر');
  synU('ارز', 'چاول'); synU('بسمتي', 'باسمتی|بسمتی'); synU('زيت', 'تیل|آئل'); synU('قلي', 'فرائنگ|تلنے'); synU('دجاج', 'چکن|مرغی|مرغ'); synU('مجمد', 'فروزن|منجمد');
  synU('صدور', 'بریسٹ|سینہ|سینے'); synU('طماطم', 'ٹماٹر|ٹماٹو'); synU('بصل', 'پیاز'); synU('بطاطس', 'آلو|فرائز|فرائیز'); synU('جبن', 'پنیر|چیز'); synU('موزاريلا', 'موزریلا|موزاریلا');
  synU('دقيق', 'آٹا|میدہ|فلور'); synU('سكر', 'چینی|شکر'); synU('كوب', 'کپ|کپس|گلاس'); synU('ورق', 'کاغذ|کاغذی|پیپر'); synU('مناديل', 'نیپکن|نیپکنز|ٹشو|ٹشوز');
  synU('قفاز', 'دستانے|دستانہ|گلوز'); synU('نايلون', 'نائٹرائل|نائٹریل|وینائل'); synU('علب_طعام', 'کنٹینر|کنٹینرز'); synU('صلصه', 'ساس|کیچپ|چٹنی'); synU('حليب', 'دودھ'); synU('بيض', 'انڈے|انڈا|انڈہ');
  synU('اونص', 'اونس');
  // filler words that do not identify an item
  var STOP = {}, STOP_SRC =   ('of|the|and|for|with|x|نوع|مقاس|size|type|grade|class|درجه|اولى|اول|first|1st|ممتاز|ممتازه|premium|quality|جوده|عاليه|high|' +
    'و|من|في|مع|على|ل|حجم|وزن|طول|عرض|model|brand|ماركه|اصلي|original|new|جديد|std|standard|قياسي|طازج|طازجه|fresh|' +
    'کا|کی|کے|اور|میں|سے|پر|والا|والی|والے|قسم|سائز|معیاری|اعلیٰ|اعلی|درجہ|تازہ|نیا|نئی|نئے|اصلی|برانڈ|ماڈل|فی|برائے|لیے|کیلئے|پہلا|اول|ہوئی|ہوا|ہوئے');
  var CONTAINERS = { 'كيس': 1, 'كرتون': 1, 'علبه': 1, 'باكيت': 1, 'سطل': 1, 'لفه': 1, 'لوح': 1, 'حبه': 1, 'درزن': 1, 'صندوق': 1, 'طقم': 1, 'برميل': 1, 'صحن': 1 };
  var MEASURE = { 'كجم': ['kg', 1], 'جم': ['kg', 0.001], 'طن': ['kg', 1000], 'لتر': ['l', 1], 'مل': ['l', 0.001], 'متر': ['m', 1], 'مترمربع': ['m2', 1], 'مترمكعب': ['m3', 1] };
  var SIZE_UNITS = { 'مم': 1, 'سم': 1, 'بوصه': 1, 'واط': 1, 'ملمربع': 1, 'سممربع': 1 };
  // what each unit measures: a spec number only matches the same number in the same dimension (4 mm, a length, is never 4 mm², an area)
  var DIM = { 'مم': 'len', 'سم': 'len', 'بوصه': 'len', 'متر': 'len', 'ملمربع': 'area', 'سممربع': 'area', 'مترمربع': 'area', 'مترمكعب': 'vol', 'لتر': 'vol', 'مل': 'vol', 'كجم': 'mass', 'جم': 'mass', 'طن': 'mass', 'واط': 'power' };
  var AFTER_NUM = { 'م': 'متر', 'm': 'متر', 'ل': 'لتر', 'l': 'لتر', 't': 'طن', 'ط': 'طن', 'ك': 'كجم', 'غ': 'جم', 'ج': 'جم', 'g': 'جم', 'w': 'واط', 'و': 'واط' };

  function prep(s) {
    s = DK.latinDigits(String(s === null || s === undefined ? '' : s)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '').replace(/\u2060/g, ' '); // numreader-ok: item names only, for matching sizes in names; never an amount
    s = s.replace(/بي\s*في\s*سي|بى\s*فى\s*سى/g, ' pvc ').replace(/سبوت\s*لايت/g, ' سبوت ').replace(/دوار\s*(ال)?شمس/g, ' دوار ');
    // Urdu phrases written as two words
    s = s.replace(/پی\s*وی\s*سی/g, ' pvc ').replace(/ایل\s*ای\s*ڈی/g, ' led ').replace(/ایس\s*آر\s*سی/g, ' src ').replace(/(?:ڈاؤن|ڈاون|اسپاٹ|سپاٹ)\s*لائٹ(?:س|یں)?/g, ' سبوت ')
      .replace(/سورج\s*مکھی/g, ' sunflower ').replace(/واٹر\s*پروف(?:نگ)?/g, ' waterproofing ').replace(/کلو\s*گرام/g, ' كجم ').replace(/ملی\s*لیٹر/g, ' مل ');
    s = s.replace(/(\d)\s*[×xX*]\s*(\d)/g, '$1 x $2');
    s = s.replace(/(\d)\s*(?:"|''|”|″)/g, '$1 بوصه ');
    // mm² and cm² (cable sections, areas): "4mm2", "4 mm²", "4 مم2", "4 ملم مربع", "4 sq mm", Urdu "4 مربع ملی میٹر"; a bare "مربع"/"square" after a metre word is m²
    s = s.replace(/(\d)\s*مربع\s*(?:ملی\s*میٹر|mm|مم)(?!\p{L})/giu, '$1 ملمربع ').replace(/(\d)\s*مربع\s*(?:سینٹی\s*میٹر|cm|سم)(?!\p{L})/giu, '$1 سممربع ');
    s = s.replace(/(\d)\s*(?:mm|مم|ملم|مليمتر|ملي\s*متر|ملی\s*میٹر)(?:2(?![\d.])|\s*²|\s+مربع|\s+sq(?:uare)?\b)/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:sq\.?\s*mm|square\s*(?:mm|millimet(?:er|re)s?))\b/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:cm|سم|سنتيمتر|سنتي\s*متر|سینٹی\s*میٹر)(?:2(?![\d.])|\s*²|\s+مربع)/giu, '$1 سممربع ')
      .replace(/(^|[^\p{L}])(?:متر|میٹر|م|m)\s+(?:مربع|square)(?!\p{L})/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(?:متر|میٹر|م|m)\s+(?:مكعب|مکعب|cubic)(?!\p{L})/giu, '$1 مترمكعب ')
      .replace(/(^|[^\p{L}])مربع\s+(?:میٹر|متر)(?!\p{L})/gu, '$1 مترمربع ').replace(/(^|[^\p{L}])(?:کیوبک|مکعب|مكعب)\s+(?:میٹر|متر)(?!\p{L})/gu, '$1 مترمكعب ')
      .replace(/\b(?:square|sq\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمربع ').replace(/\b(?:cubic|cu\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمكعب ');
    s = s.replace(/(^|[^\p{L}])(m|م|متر|میٹر)\s?(2|²)(?![\d.])/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(m|م|متر|میٹر)\s?(3|³)(?![\d.])/giu, '$1 مترمكعب ');
    s = s.replace(/ملی\s*میٹر/g, ' مم ').replace(/سینٹی\s*میٹر/g, ' سم ');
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
      if (/^\d+(\.\d+)?$/.test(t)) { out.push({ n: parseFloat(t) }); return; } // numreader-ok: a size inside an item name, for matching only
      t = t.replace(/\./g, ''); if (!t) return; // numreader-ok: dots inside a word of a name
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
  var CUR = /^(ر\.?\s?س\.?|ريال|ريالات|رس|ریال|ریالز|sar|sr|s\.r|riyal|riyals)$/i;
  // Urdu words in folded form (DK.norm), for the regexes below that run on folded text
  function UR(list) { return list.split('|').map(function (w) { return DK.norm(w); }).join('|'); }
  var TOTAL_UR = new RegExp('^(' + UR('کل|ٹوٹل|کل رقم|مجموعی|مجموعہ|ٹیکس|رعایت|ڈسکاؤنٹ|سب ٹوٹل') + ')(?=\\s|$)');
  var SEP = /^[×xX*@=:\-–—/]+$/;
  var TOTAL_RE = /^(الاجمالي|اجمالي|المجموع|مجموع|الاجمالي الكلي|المجموع الكلي|total|grand total|sub ?total|subtotal|الصافي|صافي|المبلغ الاجمالي|ضريبه|الضريبه|vat|tax|خصم|discount)(?=\s|$)/;
  function isNumTok(t) { return /^\(?-?\d[\d,]*(\.\d+)?\)?$/.test(t) && !/^\d{1,3}(,\d{3})*,\d{1,2}$/.test(t); }
  /** The canonical unit a token stands for, when it reads as one word ("ملی\u2060میٹر" → مم, "کیوبک\u2060میٹر" → مترمكعب). */
  function unitCanon(t) { var tk = tokens(t).filter(function (x) { return x.n === undefined; }); return tk.length === 1 ? tk[0].t : null; }
  function isUnitTok(t) { var n = DK.norm(DK.latinDigits(t)); var c = SYN[n] || AFTER_NUM[n] || SYN[stem(n)]; if (!(c && (CONTAINERS[c] || MEASURE[c])) && /[\u06A9\u06CC\u06C1\u06BE\u0679\u0688\u0691\u06BA\u06D2\u2060]/.test(t)) c = unitCanon(t); return !!(c && (CONTAINERS[c] || MEASURE[c])) || /^(m2|m3|م2|م3|مترمربع|مترمكعب)$/i.test(t); }
  var TIME_D = new RegExp('(يوم|ايام|day|days|اسبوع|اسابيع|week|weeks|ساعه|ساعات|hour|hours|شهر|اشهر|month|months|' + UR('دنوں|دن|ہفتوں|ہفتے|ہفتہ|گھنٹوں|گھنٹے|گھنٹہ|مہینوں|مہینے|مہینہ|ماہ') + ')');
  var UR_DELIV = new RegExp(UR('ڈیلیوری|ڈلیوری|ترسیل|سپلائی')), UR_NOW = new RegExp(UR('فوری|اسی دن|آج ہی')), UR_PAY = new RegExp(UR('ادائیگی|ادائگی|پیمنٹ|ادھار|کریڈٹ')),
    UR_CASH = new RegExp(UR('نقد|کیش|پیشگی|ڈیلیوری پر')), UR_WAR = new RegExp(UR('وارنٹی|گارنٹی|ضمانت')), UR_VAT = new RegExp(UR('ٹیکس|وی اے ٹی')),
    UR_EXCL = new RegExp(UR('شامل نہیں|نہیں|بغیر|علاوہ|الگ سے|اضافی|سے پہلے')), UR_HEAD = new RegExp(UR('کوٹیشن|قیمت نامہ|السلام علیکم|محترم')), UR_INCL = new RegExp(UR('سمیت|شامل|کے ساتھ'));
  /** The terms of a line, one clause at a time: «Delivery in 5 days, payment after 30 days» gives each word its own number (critic 2026-12-26:
      the payment took the delivery's 5). A clause ends at , ; ، ؛ or a full stop, and before و/and that starts another term. */
  var TERM_START = /^(?:و\s*)?(?:ال)?(?:دفع|سداد|توريد|توصيل|تسليم|ضمان|كفاله|ضريبه)|^(?:and\s+)?(?:payment|pay|delivery|lead\s*time|shipping|warranty|guarantee|vat|validity|valid)\b/;
  function clauses(line) {
    var parts = String(line || '').split(/[;،؛\n]|,(?!\d{3}(?:\D|$))|\.(?=\s|$)/), out = [];
    parts.forEach(function (p) {
      var words = p.trim().split(/\s+/).filter(Boolean), cur = [];
      words.forEach(function (w, k) {
        var rest = DK.norm(words.slice(k).join(' '));
        if (k > 0 && cur.length && TERM_START.test(rest) && !/^(?:و\s*)?(?:ال)?ضريبه|^(?:and\s+)?vat\b/.test(rest) || (k > 0 && cur.length && /^(?:و|and)$/i.test(w) && TERM_START.test(DK.norm(words.slice(k + 1).join(' '))))) { out.push(cur.join(' ')); cur = []; }
        cur.push(w);
      });
      if (cur.length) out.push(cur.join(' '));
    });
    return out.filter(function (c) { return /\p{L}|\d/u.test(c); });
  }
  function readMeta(line, meta) {
    var cs = clauses(line);
    if (cs.length <= 1) return readMeta1(line, meta);
    var hit = false; cs.forEach(function (c) { if (readMeta1(c, meta)) hit = true; });
    return hit;
  }
  function readMeta1(line, meta) {
    var s = DK.norm(prep(line)), raw = DK.latinDigits(line), n = (raw.match(/\d+(\.\d+)?/) || [])[0], v = n ? DK.num(n, null) : null;
    var hit = false, en = function (re) { return re.test(' ' + s + ' '); };
    var vatWord = /(ضريب|(?:ال)?قيمه (?:ال)?مضافه|value added|vat\b|tax\b)/.test(s) || UR_VAT.test(s);
    // a total that says «incl. 15% VAT» speaks of itself, not of the prices above it: proveQuote weighs it against the rows
    if (vatWord && TOTAL_SAID.test(s) && figures(noRate(DK.latinDigits(line))).length) { vatWord = false; hit = true; }
    if (vatWord) {
      if (/(غير شامل|لا تشمل|لا يشمل|بدون|قبل|excl|exclusive|excluding|without|not incl|before|plus|subject to|تضاف|يضاف|اضافه|extra|net of|added at|be added|on top|غير مشمول|غير مضمن|غير متضمن|علي (?:ال)?(?:مشتري|عميل)|تحتسب|exclude)/.test(s) || /^\s*(?:[-•*]\s*)?\+/.test(String(line)) || UR_EXCL.test(s)) { meta.vatIncluded = false; hit = true; }
      else if (/(شامل|يشمل|تشمل|متضمن|مشمول|مضمن|محمل|بما فيها|incl|inclusive|including|included|with)/.test(s) || UR_INCL.test(s)) { meta.vatIncluded = true; hit = true; }
      else if (s.split(' ').length <= 6) hit = true;
    }
    var unitM = s.match(TIME_D), mult = function (dflt) { var u = unitM ? unitM[1] : ''; return /اسبوع|اسابيع|week|ہفت/.test(u) ? 7 : /ساع|hour|گھنٹ/.test(u) ? 1 / 24 : /شهر|اشهر|month|مہین|ماہ/.test(u) ? 30 : dflt; };
    if (/(توصيل|تسليم|توريد|delivery|lead ?time|shipping|يسلم|نوصل|مده التنفيذ)/.test(s) || UR_DELIV.test(s)) {
      if (v !== null && unitM) { meta.deliveryDays = Math.max(0, Math.round(v * mult(1) * 10) / 10); hit = true; }
      else if (/(يومين|two days)/.test(s)) { meta.deliveryDays = 2; hit = true; }
      else if (/(اسبوعين|two weeks)/.test(s)) { meta.deliveryDays = 14; hit = true; }
      else if (/(شهرين|two months)/.test(s)) { meta.deliveryDays = 60; hit = true; }
      else if (/(فوري|نفس يوم|في يوم|immediate|same day|today|فورا)/.test(s) || UR_NOW.test(s)) { meta.deliveryDays = 0; hit = true; }
    }
    if (/(دفع|سداد|payment|credit|اجل|تسهيلات|terms|الدفع)/.test(s) || UR_PAY.test(s)) {
      if (v !== null && unitM) { meta.paymentDays = Math.round(v * mult(1)); hit = true; }
      else if (/(نقد|كاش|cash|مقدم|advance|upfront|عند استلام|on delivery|cod)/.test(s) || UR_CASH.test(s)) { meta.paymentDays = 0; hit = true; }
      else if (/(شهرين|two months)/.test(s)) { meta.paymentDays = 60; hit = true; }
    }
    var war = /(ضمان|كفاله|warranty|guarantee)/.test(s) || UR_WAR.test(s);
    if (war && v !== null && /(شهر|اشهر|month|سنه|سنوات|سنتين|عام|اعوام|year|years|يوم|ايام|day|سال|ماہ|مہین|دن)/.test(s)) {
      meta.warrantyMonths = /(سن|عام|اعوام|year|سال)/.test(s) ? v * 12 : /(يوم|ايام|day|دن)/.test(s) ? Math.round(v / 30 * 10) / 10 : v; hit = true;
    } else if (war && /(سنتين|سنتان|عامين|عامان|دو سال)/.test(s)) { meta.warrantyMonths = 24; hit = true; }
    else if (war && /(سنه|عام|year|سال)/.test(s)) { meta.warrantyMonths = 12; hit = true; }
    if (/(صلاحيه عرض|عرض ساري|عرض سعر|عرض اسعار|رقم عرض|سلام عليكم|محترمين|تحيه)/.test(s) || UR_HEAD.test(s) || en(/[\s](valid|validity|quotation|quote no|date|supplier|customer|project|dear|regards)[\s:]/)) hit = true;
    return hit;
  }
  /** One free-text line → item or null. Accepts "name qty price", "name qty unit × price", "name | qty | price | total". */
  /** A plain figure as a supplier writes it in text: 5000, 5,000, 2.38, 1,950.50. Anything else (1.250 or 12,5) is not read here. */
  function plainNum(t) {
    var x = DK.latinDigits(String(t || '')).trim();
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) return Number(x.replace(/,/g, ''));
    if (/^\d+(\.\d+)?$/.test(x)) return Number(x);
    return null;
  }
  /** Every figure of a line, left to right, for the buyer to tap: «2,520» is one figure, never 2 and 520. Figures in brackets are marked. */
  function figures(line) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), out = [], depth = 0, re = /\(|\)|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g, m;
    while ((m = re.exec(s))) {
      if (m[0] === '(') { depth++; continue; } if (m[0] === ')') { depth = Math.max(0, depth - 1); continue; }
      out.push({ raw: m[0], n: Number(m[0].replace(/,/g, '')), at: m.index, end: m.index + m[0].length, inBrackets: depth > 0 });
    }
    return out;
  }
  var L_QTY = '(?:الكميه|كميه|الكمية|كمية|العدد|عدد|qty|quantity|qnty|مقدار|تعداد)';
  var L_PRICE = '(?:سعر الوحده|سعر الوحدة|السعر الافرادي|السعر الإفرادي|سعر الافرادي|سعر الإفرادي|السعر|سعر|unit price|unit rate|rate|price|@|قیمت|ریٹ|فی\\s*یونٹ)';
  var L_TOTAL = '(?:الاجمالي|الإجمالي|اجمالي|إجمالي|المجموع|مجموع|المبلغ|total|amount|=|کل|ٹوٹل)';
  var CUR_L = '(?:sar|sr|ريال|ر\\.?\\s?س\\.?|ریال)?';
  function labelEnds(seg, L) { return new RegExp(L + '\\s*[:：=]?\\s*' + CUR_L + '\\s*$', 'iu').test(seg); }
  /** A line that names its quantity, price and total in words («أسمنت الكمية 12 سعر الوحدة 210 الإجمالي 2,520», «qty 12 @ 210 each = 2,520»):
      read only when each figure has its own word and quantity × price equals the total it prints (quality 2026-12-26: such lines were notes). */
  function labelLine(line) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), fs = figures(s).filter(function (f) { return !f.inBrackets; });
    if (fs.length < 3) return null;
    var role = {}, prev = 0;
    fs.forEach(function (f, k) {
      var seg = s.slice(prev, f.at), after = s.slice(f.end, k + 1 < fs.length ? fs[k + 1].at : s.length); prev = f.end;
      var r = labelEnds(seg, L_TOTAL) ? 't' : labelEnds(seg, L_PRICE) ? 'p' : labelEnds(seg, L_QTY) ? 'q' : /^\s*(?:each|per unit|للوحده|للوحدة|لكل وحده|لكل وحدة)/i.test(after) ? 'p' : null;
      if (r) (role[r] = role[r] || []).push(f);
    });
    // «12 bags, unit price 210 and total 2,520»: the quantity has no word of its own; it is the one unnamed figure whose product with the price
    // is the total (quality 2026-12-26: 0 of 115 such lines were read)
    if (!role.q && role.p && role.t && role.p.length === 1 && role.t.length === 1) {
      var named = [role.p[0], role.t[0]], fit = fs.filter(function (f) { return named.indexOf(f) < 0 && f.n > 0 && Math.abs(f.n * role.p[0].n - role.t[0].n) <= Math.max(PROOF_TOL, 0.005 * f.n); });
      if (fit.length === 1) role.q = fit;
    }
    if (!role.q || !role.p || !role.t || role.q.length !== 1 || role.p.length !== 1 || role.t.length !== 1) return null;
    var q = role.q[0].n, pr = role.p[0].n, t = role.t[0].n;
    if (!(q > 0) || !(pr > 0) || Math.abs(q * pr - t) > Math.max(PROOF_TOL, 0.005 * q)) return null;
    var first = Math.min(role.q[0].at, role.p[0].at, role.t[0].at), name = s.slice(0, first).replace(new RegExp('[\\s:،,\\-–|]*(?:' + L_QTY + '|' + L_PRICE + '|' + L_TOTAL + ')?[\\s:،,\\-–|]*$', 'iu'), '').trim();
    if (!/\p{L}/u.test(name)) return null;
    var um = s.slice(role.q[0].end).match(/^\s*(\p{L}[\p{L}.]*)/u), unit = um && isUnitTok(um[1]) ? um[1] : '';
    return { name: name, unit: unit, qty: q, price: pr, total: t };
  }
  /** The total a line prints, if it prints one: the figure after a total word or «=», else the last of three or more figures (outside
      brackets) when it is neither the quantity nor the price the buyer gave. Null when the line prints none. */
  function printedTotal(line, qty, price) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), fs = figures(s).filter(function (f) { return !f.inBrackets; }), prev = 0, lab = null;
    fs.forEach(function (f, k) {
      var after = s.slice(f.end, k + 1 < fs.length ? fs[k + 1].at : s.length);
      // «5,000 total», «2,520 الإجمالي»: a total word right after a figure names it too
      if (lab === null && (labelEnds(s.slice(prev, f.at), L_TOTAL) || new RegExp('^\\s*' + CUR_L + '\\s*(?:in\\s+)?' + L_TOTAL.replace('|=|', '|') + '(?![\\p{L}])', 'iu').test(after))) lab = f.n;
      prev = f.end;
    });
    if (lab !== null) return lab;
    if (fs.length < 3) return null;
    var last = fs[fs.length - 1].n;
    return last === qty || last === price ? null : last;
  }
  function unitKey(w) { var n = DK.norm(DK.latinDigits(String(w || ''))).replace(/[.)]+$/, ''); return SYN[n] || AFTER_NUM[n] || SYN[stem(n)] || n; }
  var PER_WORD = '(?:\\/|per|لكل|للـ?|لل|ل|فی|في)';
  var THOUSAND = /^(?:thousand|1000|1,000|الف|ألف|الالف|الألف|ہزار)$/;
  /** Each number by its own word (critic 2026-12-26): «10 ton, 320 per ton», «5,000 kg - 2.38 SR/kg», «3000 pcs, SR 1950 per thousand»,
      «40 pails, 5,000 total». A price per another unit than the quantity's (kg against ton) is not converted here: the line stays unread. */
  function perLine(line) {
    var s = DK.latinDigits(String(line || '')).replace(/[\u200c-\u200f]/g, '').trim(), CUR = '(?:SAR|SR|ريال|ر\\.?\\s?س\\.?|ریال)?';
    var m = s.match(new RegExp('^(.*?\\p{L}.*?)[\\s:,،\\-–]+(\\d[\\d,.]*)\\s*(\\p{L}[\\p{L}.]*)?[\\s,،\\-–]+' + CUR + '\\s*(\\d[\\d,.]*)\\s*' + CUR + '\\s*' + PER_WORD + '\\s*(\\p{L}[\\p{L}.]*|1,?000)\\s*$', 'iu'));
    if (m) {
      var qty = plainNum(m[2]), price = plainNum(m[4]), u = m[3] || '', per = m[5];
      if (!(qty > 0) || !(price > 0)) return null;
      if (THOUSAND.test(DK.norm(per))) { if (!u) return null; price = price / 1000; }
      else if (!u) u = per;
      else if (unitKey(u) !== unitKey(per)) return null;
      return { name: m[1].replace(/[\s:,\-–]+$/, '').trim(), unit: u, qty: qty, price: price, total: Math.round(qty * price * 100) / 100 };
    }
    var t = s.match(new RegExp('^(.*?\\p{L}.*?)[\\s:,،\\-–]+(\\d[\\d,.]*)\\s*(\\p{L}[\\p{L}.]*)[\\s,،\\-–]+' + CUR + '\\s*(\\d[\\d,.]*)\\s*' + CUR + '\\s*(?:total|in total|الاجمالي|الإجمالي|اجمالي|إجمالي|المجموع|کل)\\s*$', 'iu'));
    if (t) {
      var q2 = plainNum(t[2]), tot = plainNum(t[4]);
      if (!(q2 > 0) || !(tot > 0)) return null;
      return { name: t[1].replace(/[\s:,\-–]+$/, '').trim(), unit: t[3], qty: q2, price: tot / q2, total: tot };
    }
    return null;
  }
  function parseLine(line) {
    // a figure in brackets is part of the name («cable 2.5mm 30 rolls (100 mtr) 109.25»: 30 rolls, not 100), never the quantity
    var held = [];
    var bare = String(line || '').replace(/\(([^()]*\d[^()]*)\)/g, function (x) { held.push(x); return ' '; }).replace(/\s{2,}/g, ' ');
    var it = labelLine(bare) || perLine(bare) || parseLine2(bare);
    if (it && held.length) it.name = (it.name + ' ' + held.join(' ')).trim();
    return it;
  }
  function parseLine2(line) {
    var eqm = DK.latinDigits(String(line || '')).match(/^(.*[×x*]\s*\d[\d.,٫٬]*\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?)\s*=\s*(\d[\d.,٫٬]*)\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?\s*$/i);
    if (eqm) { var it0 = parseLine0(eqm[1]); if (it0) { var rt = DK.readTyped(eqm[2]), tts = rt.value !== null && rt.value !== undefined ? [rt.value] : rt.ambiguous ? [rt.dot, rt.comma] : []; tts.forEach(function (tt) { if (Math.abs(it0.qty * it0.price - tt) <= 0.011) it0.total = tt; }); } return it0; }
    return parseLine0(line);
  }
  function parseLine0(line) {
    var s = DK.latinDigits(line).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '') /* numreader-ok: maps the Arabic signs only (٫ is always the decimal, ٬ the group); the figures are read by DK.num */.replace(/[،؛]/g, ' ').trim();
    s = s.replace(/^\s*(\d{1,3}\s*[.)\-]\s+|[-•*▪●]\s*)/, '');
    // Urdu units written as two words stay one token (\u2060 joins them; it is turned back into a space below)
    s = s.replace(/(مربع|کیوبک|مکعب)\s+(میٹر)(?!\p{L})/gu, '$1\u2060$2').replace(/(ملی|سینٹی)\s+(میٹر|لیٹر)(?!\p{L})/gu, '$1\u2060$2').replace(/(کلو)\s+(گرام)(?!\p{L})/gu, '$1\u2060$2');
    s = s.replace(/(\d)\s*(ر\.?\s?س\.?|ريال|ریال|sar|sr)(?=\s|$|[^\p{L}])/giu, '$1 ').replace(/,(?!\d{3}(\D|$))/g, ' ').replace(/(\d)\s*[×xX*@]\s*(\d[\d,.]*)\s*$/, '$1 × $2');
    var toks = s.split(/[\s\t|;]+/).filter(Boolean);
    if (!toks.length) return null;
    var nums = [], unitIdx = -1, i = toks.length - 1;
    for (; i >= 0; i--) {
      var t = toks[i].replace(/^\(|\)$/g, '');
      if (CUR.test(t) || SEP.test(t)) continue;
      if (isNumTok(t) && nums.length < 3) {
        // "4 بوصة" "12 مم": a number followed by a size word belongs to the name
        var nx = toks[i + 1] ? DK.norm(toks[i + 1]) : '';
        if (nums.length === 0 && i < toks.length - 1 && (SIZE_UNITS[SYN[nx] || nx] || SIZE_UNITS[unitCanon(toks[i + 1]) || ''])) break;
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
    var unit = unitIdx > cut ? toks[unitIdx].replace(/\u2060/g, ' ') : '';
    var nameT = toks.slice(0, cut).filter(function (t) { return !CUR.test(t); });
    while (nameT.length && SEP.test(nameT[nameT.length - 1])) nameT.pop();
    if (!unit && nameT.length > 1 && isUnitTok(nameT[nameT.length - 1]) && !isNumTok(nameT[nameT.length - 2])) unit = nameT.pop().replace(/\u2060/g, ' ');
    var name = nameT.join(' ').replace(/\u2060/g, ' ').replace(/[\s:|\-–—]+$/, '').replace(/^[\s:|\-–—]+/, '').trim();
    if (!name || !/\p{L}/u.test(name) || !(price > 0)) return null;
    if (TOTAL_RE.test(DK.norm(name)) || TOTAL_UR.test(DK.norm(name))) return null;
    if (qty <= 0) qty = 1;
    return { name: name, unit: unit, qty: qty, price: price, total: total !== null ? total : qty * price };
  }
  var META_HEAD = /^(توصيل|التوصيل|تسليم|التسليم|توريد|التوريد|مده التوريد|delivery|lead time|دفع|الدفع|سداد|طريقه الدفع|شروط الدفع|payment|terms|ضمان|الضمان|warranty|ضريبه|الضريبه|vat|tax|صلاحيه|valid)(?=\s|$)/;
  var META_UR = new RegExp('^(' + UR('ڈیلیوری|ڈلیوری|ترسیل|ادائیگی|ادائگی|پیمنٹ|وارنٹی|گارنٹی|ٹیکس|قیمتیں|قیمت') + ')(?=\\s|$)');
  var UNIT_HEAD = ['unit', 'uom', 'وحده', 'وحده القياس', 'الوحده', 'القياس', 'units of measure'];
  // Urdu column headings, read as the English ones the table sensing knows
  var HEAD_UR = {}; [['آئٹم|آئٹمز|تفصیل|سامان|مال|اشیاء|اشیا|نام', 'item'], ['یونٹ|اکائی|پیمائش', 'unit'], ['مقدار|تعداد', 'qty'], ['فی یونٹ قیمت|قیمت فی یونٹ|ریٹ|نرخ|قیمت|یونٹ قیمت', 'unit price'], ['کل|کل رقم|ٹوٹل|رقم|مجموعی رقم', 'total']]
    .forEach(function (p) { p[0].split('|').forEach(function (w) { HEAD_UR[DK.norm(w)] = p[1]; }); });
  function parseRows(rows) {
    var meta = {}, items = [], skipped = [], body = [];
    (rows || []).forEach(function (r) {
      if (!r) return;
      var cells = r.map(function (c) { return c === null || c === undefined ? '' : String(c).trim(); });
      var filled = cells.filter(Boolean);
      if (!filled.length) return;
      var joined = filled.join(' ');
      var firstText = filled.filter(function (c) { return !DK.isNumeric(c); })[0] || '';
      if (filled.length === 1 || (filled.length === 2 && !filled.some(function (c) { return DK.isNumeric(c); })) || META_HEAD.test(DK.norm(firstText)) || META_UR.test(DK.norm(firstText))) { readMeta(joined, meta); return; }
      body.push(r);
    });
    if (!body.length) return { items: items, meta: meta, skipped: skipped, format: 'table' };
    var first = body[0].filter(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; });
    var headerless = first.some(function (c) { return DK.isNumeric(c); });
    var map = null;
    if (!headerless) {
      if (body[0].some(function (c) { return HEAD_UR[DK.norm(c)]; })) body = [body[0].map(function (c) { return HEAD_UR[DK.norm(c)] || c; })].concat(body.slice(1));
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
        if (name && /\p{L}/u.test(name) && price > 0 && !TOTAL_RE.test(DK.norm(name)) && !TOTAL_UR.test(DK.norm(name))) it = { name: name, unit: map.unit >= 0 && r[map.unit] ? String(r[map.unit]).trim() : '', qty: qty || 1, price: price, total: total || (qty || 1) * price };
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
      // v2: with confirmedOnly, a line the buyer has not confirmed counts nowhere (no price, no total, no flag)
      if (opts.confirmedOnly && !g.ok) {
        var k0 = Object.keys(g.members).map(Number).sort(function (a, b) { return a - b; })[0], it0 = k0 === undefined ? null : suppliers[k0].items[g.members[k0]];
        return { gi: gi, pending: true, label: it0 ? it0.name : '', refUnit: '', refName: '', refQty: 0, qtyDiff: false, dim: null, offers: [], bySup: offerMap([], S), min: 0, max: 0, median: 0, cheapest: null, conf: 1 };
      }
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
      // v2: a conversion the buyer confirmed on the card is the one used (never a guess)
      if (g.fac) offers.forEach(function (o) {
        var f = g.fac[o.s]; if (!(f > 0)) return;
        o.perRef = o.priceEx / f; o.qtyRef = o.item.qty * f; o.status = Math.abs(f - 1) < 1e-9 ? 'same' : 'converted'; o.confirmed = true;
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
    },
    ur: {
      lines: function (n) { return n + ' ' + (n === 1 ? 'آئٹم' : 'آئٹمز'); }, linesAcc: function (n) { return n + ' ' + (n === 1 ? 'آئٹم' : 'آئٹمز'); },
      sups: function (n) { return n + ' سپلائرز'; },
      buyAll: function (n, tot, vs, gap, pct) { return 'پورا آرڈر "' + n + '" سے ' + tot + ' (VAT سمیت) میں خریدیں' + (vs ? '؛ "' + vs + '" کے مقابلے میں ' + gap + ' (' + pct + ') کی بچت ہوگی' : '') + '۔'; },
      splitAdd: function (names, amt) { return ' اگر آرڈر ' + names + ' میں تقسیم کریں تو اضافی سپلائر کی لاگت نکال کر بھی مزید ' + amt + ' بچیں گے۔'; },
      noneComplete: function (n, cov, lines) { return 'کسی سپلائر نے تمام آئٹمز کی قیمت نہیں دی؛ سب سے قریب "' + n + '" ہے (' + lines + ' میں سے ' + cov + ')، اس لیے آرڈر تقسیم کرنا بہتر ہے۔'; },
      noneSplit: function (names, tot) { return ' ' + names + ' میں تقسیم سے تمام آئٹمز ' + tot + ' (VAT سے پہلے) میں پورے ہو جاتے ہیں۔'; },
      empty: 'موازنہ شروع کرنے کے لیے سپلائرز کی کوٹیشنز پیسٹ یا اپ لوڈ کریں۔', one: 'موازنے کے لیے کم از کم ایک اور سپلائر کی کوٹیشن شامل کریں۔',
      tSingle: function (n) { return 'بہترین واحد سپلائر: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'تمام آئٹمز کا کل ' + tot + ' (VAT سے پہلے)' + (nxt ? '؛ قریب ترین حریف "' + nxt + '" اس سے ' + gap + ' مہنگا ہے' : '') + '۔'; },
      aSingle: 'اگر آپ ایک ہی انوائس اور کم فالو اپ چاہتے ہیں تو یہ موزوں ہے۔',
      tSplit: function (k) { return k + ' سپلائرز میں سمارٹ تقسیم زیادہ بچت دیتی ہے'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'صرف "' + base + '" سے سب کچھ خریدنے کے مقابلے میں ' + amt + ' (VAT سمیت، ' + pct + ') کی بچت، اضافی سپلائر کے ' + oh + ' نکالنے کے بعد۔' + (risk ? ' اس میں سے ' + risk + ' ایک کم قیمت پر منحصر ہے جس کی تصدیق ضروری ہے۔' : ''); },
      aSplit: function (n, k, lines, rest) { return k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' "' + n + '" سے لیں: ' + lines + (rest ? '؛ باقی "' + rest + '" سے' : '') + '۔'; },
      tSplitNo: 'یہاں آرڈر تقسیم کرنا فائدہ مند نہیں',
      bSplitNo: function (amt, oh) { return 'ہر آئٹم کی سب سے کم قیمت سے صرف ' + amt + ' بچتے ہیں، جبکہ اضافی سپلائر سے نمٹنے پر ' + oh + ' خرچ ہوتے ہیں۔'; },
      aSplitNo: 'ایک ہی سپلائر سے خریدیں اور اپنی محنت اس سے قیمت کم کروانے پر لگائیں۔',
      tNeg: function (n) { return '"' + n + '" سے ان آئٹمز پر بات کریں'; },
      bNeg: function (items, tot) { return items + '۔ اگر وہ آپ کی بہترین آفر کے برابر آ جائے تو ' + tot + ' (VAT سے پہلے) بچیں گے۔'; },
      aNeg: '"مول تول" والے ٹیب سے تیار نکات کاپی کریں۔',
      tMiss: function (n, k) { return '"' + n + '" نے ' + k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' کی قیمت نہیں دی'; },
      bMiss: function (list) { return 'رہ جانے والے: ' + list + '۔ کوٹیشن صرف اس لیے سستی لگتی ہے کہ چھوٹی ہے۔'; },
      aMiss: 'کل رقم کا موازنہ کرنے سے پہلے اس سے باقی آئٹمز کی قیمت مانگیں۔',
      tCheap: function (item, n) { return '"' + n + '" کے ہاں "' + item + '" کی قیمت غیر معمولی حد تک کم ہے'; },
      bCheap: function (p, med, pct) { return p + '، جبکہ باقیوں کے ہاں ' + med + ' (' + pct + ' کم)۔'; },
      aCheap: 'اس پر بھروسہ کرنے سے پہلے برانڈ، اسپیسیفکیشن اور مقدار چیک کریں۔',
      tHigh: function (k) { return k === 1 ? 'ایک آئٹم کی قیمت مارکیٹ سے بہت زیادہ ہے' : k + ' آئٹمز کی قیمتیں مارکیٹ سے بہت زیادہ ہیں'; },
      bHigh: function (list) { return list + '۔'; },
      aHigh: 'یہ قیمتیں قبول نہ کریں؛ نظرِ ثانی کا کہیں یا یہ آئٹمز کسی اور سے خریدیں۔',
      tVat: 'دھیان دیں: کوٹیشنز میں VAT کی بنیاد مختلف ہے',
      bVat: function (n, before, after) { return '"' + n + '" نے قیمتیں VAT سمیت لکھی ہیں (' + before + ')، اس لیے یہ سب سے مہنگا لگتا ہے؛ باقیوں والی بنیاد پر یہ ' + after + ' (VAT سے پہلے) ہے۔'; },
      bVat2: function (n, before, after) { return '"' + n + '" نے قیمتیں VAT سمیت لکھی ہیں (' + before + ')؛ باقیوں والی بنیاد پر یہ ' + after + ' (VAT سے پہلے) بنتا ہے۔'; },
      aVat: 'تمام کوٹیشنز کا موازنہ VAT سے پہلے کیا گیا ہے۔ ہر سپلائر کا "VAT سمیت" سوئچ چیک کر لیں۔',
      tUnit: function (k) { return k === 1 ? 'ایک آئٹم کا یونٹ واضح نہیں' : k + ' آئٹمز کے یونٹ واضح نہیں'; },
      bUnit: function (list) { return list + '۔ اسے مشترکہ یونٹ میں نہیں بدلا جا سکا، اس لیے یہ کل رقم میں شامل نہیں۔'; },
      aUnit: 'سپلائر سے پوچھیں: قیمت فی پیس ہے یا فی کارٹن؟ پھر لائن درست کریں۔',
      tConv: function (k) { return k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' کے یونٹ ایک جیسے کیے گئے'; },
      bConv: function (list) { return list + '۔'; },
      aConv: 'شک ہو تو "موازنہ" ٹیب میں یونٹ کی تبدیلی دیکھ لیں۔',
      tScore: function (n, sc) { return 'آپ کے موجودہ وزن کے مطابق سب سے زیادہ اسکور "' + n + '" کا ہے (' + sc + '/100)'; },
      bScore: function (why) { return 'کیونکہ یہ ' + why + '، اگرچہ سب سے سستا نہیں۔'; },
      aScore: 'اگر قیمت آپ کے لیے زیادہ اہم ہے تو "فیصلہ" والے حصے میں اس کا وزن بڑھائیں۔',
      why: { delivery: function (d) { return d + ' دن میں ڈیلیوری دیتا ہے'; }, payment: function (d) { return 'ادائیگی کے لیے ' + d + ' دن دیتا ہے'; }, warranty: function (m) { return m + ' ماہ کی وارنٹی دیتا ہے'; }, price: 'سب سے کم قیمت دیتا ہے' },
      tConf: function (k) { return k === 1 ? 'ایک جوڑ پر آپ کی نظر درکار ہے' : k + ' جوڑوں پر آپ کی نظر درکار ہے'; },
      bConf: function (list) { return list + '۔'; },
      aConf: '"جوڑ کا جائزہ" کھولیں اور غلط جوڑ درست کریں۔',
      and: ' اور ', sep: '، ', from: ' ← ', q: function (x) { return '"' + x + '"'; }, at: ' — ', atF: function (a, b) { return a + ' (' + b + ')'; }
    }
  };
  function fmtN(n, d) { return DK.fmt(n, d === undefined ? (Math.abs(n) >= 100 ? 0 : (Math.round(n * 100) % 100 ? 2 : 0)) : d); }
  // Arabic "1,250 ر.س"; English and Urdu "SAR 1,250" (the kit's form); Latin digits in all three
  function money(n, lang, d) { return lang === 'ar' || !lang ? fmtN(n, d) + ' ر.س' : 'SAR ' + fmtN(n, d); }
  function langOf(lang) { return lang === 'en' || lang === 'ur' ? lang : 'ar'; }
  function pct(x) { return DK.fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%'; }
  function short(s, n) { s = String(s || ''); n = n || 34; return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function listJoin(arr, L) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(L.sep) + L.and + arr[arr.length - 1]; }
  /** The reading: a plain-words summary and up to 6 insights, most useful first. */
  function insights(res, lang) {
    lang = langOf(lang); var L = TX[lang], m = function (n, d) { return money(n, lang, d); }, atF = L.atF || function (a, b) { return a + L.at + b; };
    var nameOf = function (s) { return res.sup[s].name; }, qn = function (s) { return lang === 'en' ? nameOf(s) : lang === 'ur' ? '"' + nameOf(s) + '"' : '«' + nameOf(s) + '»'; };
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
    if (high.length) slots.high = { tone: 'warn', title: L.tHigh(high.length), body: L.bHigh(high.slice(0, 2).map(function (h) { return atF(L.q(short(h.l.label, 22)), nameOf(h.o.s)) + ' +' + pct(h.x - 1); }).join(L.sep)), action: L.aHigh };
    // units
    var unclear = [], conv = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.status === 'unclear') unclear.push({ l: l, o: o }); if (o.status === 'converted' || o.status === 'assumedPack') conv.push({ l: l, o: o }); }); });
    if (unclear.length) slots.unit = { tone: 'warn', title: L.tUnit(unclear.length), body: L.bUnit(unclear.slice(0, 3).map(function (u) { return atF(L.q(short(u.l.label, 24)), nameOf(u.o.s)); }).join(L.sep)), action: L.aUnit };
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
    var w = { ar: 'وحدة', en: 'unit', ur: 'یونٹ' }[lang] || 'وحدة', from = it.unit || w, to = l.refUnit || w;
    return lang === 'en' ? '"' + short(it.name, 22) + '" (' + from + ' → ' + to + ')' : lang === 'ur' ? '"' + short(it.name, 22) + '" (' + from + ' ← ' + to + ')' : '«' + short(it.name, 22) + '» (' + from + ' ← ' + to + ')';
  }
  /** Plain-text talking points the buyer can send to supplier s. */
  function negotiationText(res, s, lang) {
    lang = langOf(lang);
    var list = negotiation(res, s), m = function (n) { return money(n, lang); }, name = res.sup[s].name;
    var W = {
      ar: { none: 'أسعاركم هي الأفضل في كل البنود التي قارنّاها. شكراً لكم.', have: ' ← لدينا عرض بـ ', per: ' لكل ', unit: 'وحدة' },
      en: { none: 'Your prices are already the best on every line we compared. Thank you.', have: ' → we have ', per: ' per ', unit: 'unit' },
      ur: { none: 'جن آئٹمز کا ہم نے موازنہ کیا، ان سب میں آپ کی قیمتیں پہلے ہی بہترین ہیں۔ شکریہ۔', have: ' ← ہمارے پاس آفر ', per: '، فی ', unit: 'یونٹ' }
    }[lang];
    if (!list.length) return W.none;
    var lines = list.slice(0, 6).map(function (n, i) { return (i + 1) + '. ' + n.label + ': ' + m(n.now) + W.have + m(n.target) + W.per + (n.unit || W.unit); });
    var tot = list.slice(0, 6).reduce(function (a, n) { return a + n.gap; }, 0);
    if (lang === 'en') return 'Hello ' + name + ',\nThank you for your quotation. We received lower offers on these lines:\n' + lines.join('\n') + '\nIf you can match them (about ' + m(tot) + ' before VAT on this order), we would like to place the full order with you.';
    if (lang === 'ur') return 'السلام علیکم ' + name + '،\nآپ کی کوٹیشن کا شکریہ۔ ان آئٹمز پر ہمیں کم قیمتیں ملی ہیں:\n' + lines.join('\n') + '\nاگر آپ یہ قیمتیں دے سکیں (اس آرڈر پر تقریباً ' + m(tot) + '، VAT سے پہلے) تو ہم پورا آرڈر آپ کو دینا چاہیں گے۔';
    return 'السلام عليكم ' + name + '،\nشكراً على عرضكم. وصلتنا أسعار أقل في هذه البنود:\n' + lines.join('\n') + '\nإذا طابقتم هذه الأسعار (نحو ' + m(tot) + ' قبل الضريبة على هذا الطلب) نعتمد الطلب كاملاً لديكم.';
  }
  /** A short recommendation memo (array of lines) for print/export. */
  function memo(res, lang) {
    lang = langOf(lang); var r = insights(res, lang), m = function (n) { return money(n, lang); }, out = [];
    out.push(r.summary);
    res.sup.forEach(function (x) {
      out.push(lang === 'en' ? '• ' + x.name + ': ' + m(x.totalEx) + ' before VAT, ' + x.covered + '/' + x.lines + ' lines, score ' + x.score
        : lang === 'ur' ? '• ' + x.name + ': ' + m(x.totalEx) + ' VAT سے پہلے، ' + x.lines + ' میں سے ' + x.covered + ' آئٹمز، اسکور ' + x.score
          : '• ' + x.name + ': ' + m(x.totalEx) + ' قبل الضريبة، ' + x.covered + ' من ' + x.lines + ' بنود، التقييم ' + x.score);
    });
    r.insights.forEach(function (i) { out.push('— ' + i.title + ': ' + (i.body || '') + (i.action ? ' ' + i.action : '')); });
    return out;
  }

  /* ---------------------------------------------------------- sample quotes */
  // Fictional suppliers. Each writes its quote its own way, as real quotes arrive: different spellings,
  // units (ton vs kg, carton vs piece), VAT bases and languages. The Arabic page mixes Arabic and English quotes,
  // the English page is all English, and the Urdu page mixes Urdu quotes with an Excel sheet that has Urdu headings and English items.
  var SAMPLES = {
    build: {
      title: { ar: 'تشطيب محل تجاري', en: 'Shop fit-out', ur: 'دکان کی فٹ آؤٹ' }, overhead: 250,
      suppliers: [
        { name: { ar: 'مؤسسة الركن المتين', en: 'Al-Rukn Al-Mateen Est.', ur: 'الرکن المتین ٹریڈنگ' }, mode: 'text', text: {
          ar: ['عرض سعر رقم 2611 — مؤسسة الركن المتين',
            'أسمنت مقاوم 50 كجم  120 كيس × 21 = 2,520',
            'رمل ناعم مغسول  15 م3 × 95 = 1,425',
            'حديد تسليح 12 مم  2 طن × 3,150 = 6,300',
            'بلوك أسمنتي 20 سم  1500 حبة × 3.40 = 5,100',
            'بلاط بورسلين 60×60  180 م2 × 66 = 11,880',
            'لاصق بلاط 20 كجم  60 كيس × 24 = 1,440',
            'دهان داخلي أبيض 18 لتر  25 سطل × 98 = 2,450',
            'معجون جدران 25 كجم  30 كيس × 31 = 930',
            'سلك كهرباء 4 مم لفة 100 م  12 لفة × 279 = 3,348',
            'مفتاح إنارة مفرد (كرتون 12 حبة)  8 كرتون × 168 = 1,344',
            'ماسورة PVC 4 بوصة 6 م  40 حبة × 49 = 1,960',
            'لفائف عزل مائي 4 مم  20 لفة × 78 = 1,560',
            'ألواح جبس بورد 12.5 مم  120 لوح × 25.50 = 3,060',
            'كشاف LED سقف 18 واط  60 حبة × 44 = 2,640',
            'سيليكون شفاف (كرتون 24 حبة)  2 كرتون × 216 = 432', 'الإجمالي قبل الضريبة: 46,389',
            'التوريد خلال 7 أيام عمل', 'الدفع: آجل 30 يوم', 'ضمان 12 شهر على الأدوات الكهربائية', 'الأسعار غير شاملة ضريبة القيمة المضافة'],
          en: ['Quotation No. 2611 — Al-Rukn Al-Mateen Est.',
            'Resistant cement 50 kg  120 bag × 21 = 2,520',
            'Washed fine sand  15 m3 × 95 = 1,425',
            'Rebar 12 mm  2 ton × 3,150 = 6,300',
            'Concrete block 20 cm  1500 pcs × 3.40 = 5,100',
            'Porcelain tile 60×60  180 m2 × 66 = 11,880',
            'Tile adhesive 20 kg  60 bag × 24 = 1,440',
            'Interior white paint 18 L  25 pail × 98 = 2,450',
            'Wall putty 25 kg  30 bag × 31 = 930',
            'Electric wire 4 mm roll 100 m  12 roll × 279 = 3,348',
            'Single light switch (carton of 12 pcs)  8 carton × 168 = 1,344',
            'PVC pipe 4 inch 6 m  40 pcs × 49 = 1,960',
            'Waterproofing rolls 4 mm  20 roll × 78 = 1,560',
            'Gypsum board 12.5 mm  120 sheet × 25.50 = 3,060',
            'LED ceiling downlight 18 W  60 pcs × 44 = 2,640',
            'Clear silicone (carton of 24 pcs)  2 carton × 216 = 432', 'Total before VAT: 46,389',
            'Delivery within 7 working days', 'Payment: 30 days credit', 'Warranty 12 months on electrical items', 'Prices exclude VAT'],
          ur: ['کوٹیشن نمبر 2611 — الرکن المتین ٹریڈنگ',
            'ریزسٹنٹ سیمنٹ 50 کلو  120 بوری × 21 = 2,520',
            'دھلی ہوئی باریک ریت  15 کیوبک میٹر × 95 = 1,425',
            'سریا 12 ملی میٹر  2 ٹن × 3,150 = 6,300',
            'سیمنٹ بلاک 20 سینٹی میٹر  1500 عدد × 3.40 = 5,100',
            'پورسلین ٹائل 60×60  180 مربع میٹر × 66 = 11,880',
            'ٹائل گوند 20 کلو  60 بوری × 24 = 1,440',
            'اندرونی سفید پینٹ 18 لیٹر  25 بالٹی × 98 = 2,450',
            'وال پٹی 25 کلو  30 بوری × 31 = 930',
            'بجلی کی تار 4 ملی میٹر رول 100 میٹر  12 رول × 279 = 3,348',
            'سنگل لائٹ سوئچ (کارٹن 12 عدد)  8 کارٹن × 168 = 1,344',
            'پی وی سی پائپ 4 انچ 6 میٹر  40 عدد × 49 = 1,960',
            'واٹر پروفنگ رول 4 ملی میٹر  20 رول × 78 = 1,560',
            'جپسم بورڈ 12.5 ملی میٹر  120 شیٹ × 25.50 = 3,060',
            'ایل ای ڈی سیلنگ ڈاؤن لائٹ 18 واٹ  60 عدد × 44 = 2,640',
            'شفاف سلیکون (کارٹن 24 عدد)  2 کارٹن × 216 = 432', 'کل (VAT کے بغیر): 46,389',
            'ڈیلیوری 7 کاروباری دنوں میں', 'ادائیگی: 30 دن ادھار', 'بجلی کے سامان پر 12 ماہ وارنٹی', 'قیمتیں VAT کے بغیر ہیں'] } },
        { name: { ar: 'مستودعات الريم', en: 'Al-Reem Depots', ur: 'الریم ڈپو' }, mode: 'cells', text: {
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
            'سليكون شفاف\tحبة\t48\t10.35\t496.8', 'الإجمالي شامل الضريبة\t\t\t\t48861.80',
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
            'Silicon clear\tpc\t48\t10.35\t496.8', 'Total incl. VAT\t\t\t\t48861.80',
            'Prices include 15% VAT', 'Delivery in 3 days', 'Payment cash on delivery', 'Warranty 6 months'],
          ur: ['آئٹم\tیونٹ\tمقدار\tفی یونٹ قیمت\tکل',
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
            'Silicon clear\tpc\t48\t10.35\t496.8', 'کل VAT سمیت\t\t\t\t48861.80',
            'قیمتیں 15% VAT سمیت ہیں', 'ڈیلیوری 3 دن میں', 'ادائیگی: ڈیلیوری پر نقد', 'وارنٹی 6 ماہ'] } },
        { name: { ar: 'تجارة الأفق', en: 'Al-Ufuq Trading', ur: 'الافق ٹریڈنگ' }, mode: 'text', text: {
          ar: ['Al-Ufuq Trading — Quotation',
            'Resistant cement 50kg  120 bag × 20.25 = 2,430',
            'رمل مغسول ناعم  15 م3 × 88 = 1,320',
            'Rebar 12mm  2 ton × 2,870 = 5,740',
            'Concrete block 20cm  1500 pcs × 3.25 = 4,875',
            'Porcelain tile 60x60  180 m2 × 52 = 9,360',
            'Tile adhesive 20kg  60 bag × 26.50 = 1,590',
            'Interior paint white 18L  25 pail × 49 = 1,225',
            'Wall putty 25kg  30 bag × 29 = 870',
            'Electric wire 4mm  1200 m × 2.55 = 3,060',
            'Single light switch  96 pcs × 13.50 = 1,296',
            'PVC pipe 4" 6m  40 pcs × 44 = 1,760',
            'Waterproofing membrane 4mm  20 roll × 72 = 1,440',
            'Gypsum board 12.5mm  120 sheet × 22.50 = 2,700',
            'Clear silicone  2 carton × 199 = 398',
            'Delivery: 10 days', 'Payment: 60 days credit', 'Warranty: 2 years', 'Prices exclude VAT'],
          en: ['Al-Ufuq Trading — Quotation',
            'Cement SRC 50kg  120 bag × 20.25 = 2,430',
            'Sand washed fine  15 m3 × 88 = 1,320',
            'Steel rebar 12mm  2 ton × 2,870 = 5,740',
            'Concrete block 20cm  1500 pcs × 3.25 = 4,875',
            'Porcelain tile 60x60  180 m2 × 52 = 9,360',
            'Tile adhesive 20kg  60 bag × 26.50 = 1,590',
            'Paint interior white 18L  25 pail × 49 = 1,225',
            'Wall putty 25kg  30 bag × 29 = 870',
            'Electric wire 4mm  1200 m × 2.55 = 3,060',
            'Single light switch  96 pcs × 13.50 = 1,296',
            'PVC pipe 4" 6m  40 pcs × 44 = 1,760',
            'Waterproofing membrane 4mm  20 roll × 72 = 1,440',
            'Gypsum board 12.5mm  120 sheet × 22.50 = 2,700',
            'Clear silicone  2 carton × 199 = 398',
            'Delivery: 10 days', 'Payment: 60 days credit', 'Warranty: 2 years', 'Prices exclude VAT'],
          ur: ['الافق ٹریڈنگ — کوٹیشن',
            'ریزسٹنٹ سیمنٹ بوری 50 کلو  120 بوری × 20.25 = 2,430',
            'دھلی باریک ریت  15 کیوبک میٹر × 88 = 1,320',
            'سریا 12 ملی میٹر  2 ٹن × 2,870 = 5,740',
            'سیمنٹ بلاک 20 سینٹی میٹر  1500 عدد × 3.25 = 4,875',
            'پورسلین ٹائل 60×60  180 مربع میٹر × 52 = 9,360',
            'ٹائل گوند 20 کلو  60 بوری × 26.50 = 1,590',
            'اندرونی پینٹ سفید 18 لیٹر  25 بالٹی × 49 = 1,225',
            'وال پٹی 25 کلو  30 بوری × 29 = 870',
            'بجلی کی تار 4 ملی میٹر  1200 میٹر × 2.55 = 3,060',
            'سنگل لائٹ سوئچ  96 عدد × 13.50 = 1,296',
            'پی وی سی پائپ 4 انچ 6 میٹر  40 عدد × 44 = 1,760',
            'واٹر پروفنگ رول 4 ملی میٹر  20 رول × 72 = 1,440',
            'جپسم بورڈ 12.5 ملی میٹر  120 شیٹ × 22.50 = 2,700',
            'شفاف سلیکون  2 کارٹن × 199 = 398',
            'ڈیلیوری: 10 دن', 'ادائیگی: 60 دن ادھار', 'وارنٹی: 2 سال', 'قیمتیں VAT کے بغیر'] } }
      ]
    },
    food: {
      title: { ar: 'مشتريات مطعم أسبوعية', en: 'Weekly restaurant supplies', ur: 'ریسٹورنٹ کی ہفتہ وار خریداری' }, overhead: 40,
      suppliers: [
        { name: { ar: 'مؤسسة الوفرة الغذائية', en: 'Al-Wafra Foods Est.', ur: 'الوفرہ فوڈز' }, mode: 'text', text: {
          ar: ['أرز بسمتي 40 كجم  6 كيس × 299 = 1,794', 'زيت قلي دوار الشمس 18 لتر  8 سطل × 124 = 992', 'صدور دجاج مجمد 10 كجم  12 كرتون × 176 = 2,112',
            'طماطم طازجة صندوق 6 كجم  20 صندوق × 21 = 420', 'بصل أحمر 10 كجم  10 كيس × 19 = 190', 'بطاطس مقلية مجمدة 2.5 كجم  40 كيس × 23 = 920',
            'جبنة موزاريلا 2 كجم  15 حبة × 59 = 885', 'دقيق أبيض 45 كجم  3 كيس × 92 = 276', 'أكواب ورقية 8 أونص (كرتون 1000 حبة)  4 كرتون × 158 = 632',
            'مناديل طاولة (كرتون 24 باكيت)  5 كرتون × 96 = 480', 'قفازات نيتريل (علبة 100 حبة)  20 علبة × 24 = 480', 'معجون طماطم 800 جم (كرتون 12 علبة)  6 كرتون × 66 = 396', 'الإجمالي قبل الضريبة: 9,577',
            'التوصيل خلال يومين', 'الدفع آجل 15 يوم', 'الأسعار غير شاملة الضريبة'],
          en: ['Basmati rice 40 kg  6 bag × 299 = 1,794', 'Sunflower frying oil 18 L  8 pail × 124 = 992', 'Frozen chicken breast 10 kg  12 carton × 176 = 2,112',
            'Fresh tomato crate 6 kg  20 crate × 21 = 420', 'Red onion 10 kg  10 bag × 19 = 190', 'Frozen fries 2.5 kg  40 bag × 23 = 920',
            'Mozzarella cheese 2 kg  15 pcs × 59 = 885', 'White flour 45 kg  3 bag × 92 = 276', 'Paper cups 8 oz (carton of 1000 pcs)  4 carton × 158 = 632',
            'Table napkins (carton of 24 packs)  5 carton × 96 = 480', 'Nitrile gloves (box of 100 pcs)  20 box × 24 = 480', 'Tomato paste 800 g (carton of 12 cans)  6 carton × 66 = 396', 'Total before VAT: 9,577',
            'Delivery within 2 days', 'Payment: 15 days credit', 'Prices exclude VAT'],
          ur: ['باسمتی چاول 40 کلو  6 بوری × 299 = 1,794', 'سورج مکھی فرائنگ آئل 18 لیٹر  8 بالٹی × 124 = 992', 'فروزن چکن بریسٹ 10 کلو  12 کارٹن × 176 = 2,112',
            'تازہ ٹماٹر کریٹ 6 کلو  20 کریٹ × 21 = 420', 'لال پیاز 10 کلو  10 بوری × 19 = 190', 'فروزن فرائز 2.5 کلو  40 بوری × 23 = 920',
            'موزریلا پنیر 2 کلو  15 عدد × 59 = 885', 'سفید آٹا 45 کلو  3 بوری × 92 = 276', 'کاغذی کپ 8 اونس (کارٹن 1000 عدد)  4 کارٹن × 158 = 632',
            'ٹیبل نیپکن (کارٹن 24 پیکٹ)  5 کارٹن × 96 = 480', 'نائٹرائل دستانے (ڈبہ 100 عدد)  20 ڈبہ × 24 = 480', 'ٹماٹر پیسٹ 800 گرام (کارٹن 12 ڈبے)  6 کارٹن × 66 = 396', 'کل (VAT کے بغیر): 9,577',
            'ڈیلیوری 2 دن میں', 'ادائیگی: 15 دن ادھار', 'قیمتیں VAT کے بغیر ہیں'] } },
        { name: { ar: 'أسواق المذاق للجملة', en: 'Al-Mazaq Wholesale', ur: 'المذاق ہول سیل' }, mode: 'cells', text: {
          ar: ['الصنف\tالوحدة\tالكمية\tالسعر\tالإجمالي', 'رز بسمتي كيس 40كغ\tكيس\t6\t316.25\t1897.5', 'زيت دوار الشمس للقلي 18ل\tجالون\t8\t126.50\t1012',
            'صدر دجاج مثلج 10كغ\tكرتون\t12\t178.25\t2139', 'طماطم 6كغ\tصندوق\t20\t26.45\t529', 'بصل احمر 10كغ\tكيس\t10\t20.70\t207',
            'بطاطس اصابع مجمدة 2.5كغ\tكيس\t40\t24.15\t966', 'موزاريلا 2كغ\tحبة\t15\t66.70\t1000.5', 'دقيق 45كغ\tكيس\t3\t101.20\t303.6',
            'كاسات ورق 8oz\tحبة\t4000\t0.16\t640', 'مناديل\tباكيت\t120\t4.60\t552', 'جوانتي نيتريل 100حبة\tعلبة\t20\t25.30\t506', 'معجون طماطم 800جم\tعلبة\t72\t6.90\t496.8', 'الإجمالي شامل الضريبة\t\t\t\t10249.40',
            'الأسعار شاملة الضريبة', 'التوصيل في نفس اليوم', 'الدفع نقداً'],
          en: ['Item\tUnit\tQty\tPrice\tTotal', 'Rice basmati bag 40kg\tbag\t6\t316.25\t1897.5', 'Oil sunflower for frying 18ltr\tgallon\t8\t126.50\t1012',
            'Chicken breast frozen 10kg\tcarton\t12\t178.25\t2139', 'Tomatoes 6kg\tcrate\t20\t26.45\t529', 'Onion red 10kg\tbag\t10\t20.70\t207',
            'Potato fries frozen 2.5kg\tbag\t40\t24.15\t966', 'Mozzarella 2kg\tpc\t15\t66.70\t1000.5', 'Flour 45kg\tbag\t3\t101.20\t303.6',
            'Paper cup 8oz\tpc\t4000\t0.16\t640', 'Napkins\tpack\t120\t4.60\t552', 'Gloves nitrile 100pcs\tbox\t20\t25.30\t506', 'Tomato paste 800g\tcan\t72\t6.90\t496.8', 'Total incl. VAT\t\t\t\t10249.40',
            'Prices include VAT', 'Delivery same day', 'Payment cash'],
          ur: ['آئٹم\tیونٹ\tمقدار\tقیمت\tکل', 'Rice basmati bag 40kg\tbag\t6\t316.25\t1897.5', 'Oil sunflower for frying 18ltr\tgallon\t8\t126.50\t1012',
            'Chicken breast frozen 10kg\tcarton\t12\t178.25\t2139', 'Tomatoes 6kg\tcrate\t20\t26.45\t529', 'Onion red 10kg\tbag\t10\t20.70\t207',
            'Potato fries frozen 2.5kg\tbag\t40\t24.15\t966', 'Mozzarella 2kg\tpc\t15\t66.70\t1000.5', 'Flour 45kg\tbag\t3\t101.20\t303.6',
            'Paper cup 8oz\tpc\t4000\t0.16\t640', 'Napkins\tpack\t120\t4.60\t552', 'Gloves nitrile 100pcs\tbox\t20\t25.30\t506', 'Tomato paste 800g\tcan\t72\t6.90\t496.8', 'کل VAT سمیت\t\t\t\t10249.40',
            'قیمتیں VAT سمیت ہیں', 'ڈیلیوری اسی دن', 'ادائیگی نقد'] } },
        { name: { ar: 'مخازن السنبلة', en: 'Al-Sunbula Stores', ur: 'السنبلہ اسٹورز' }, mode: 'text', text: {
          ar: ['Basmati rice 40kg  6 bag × 268 = 1,608', 'Sunflower frying oil 18L  8 pail × 109 = 872', 'Frozen chicken breast 10kg  12 carton × 149 = 1,788',
            'Tomato 6kg  20 crate × 17 = 340', 'Red onion 10kg  10 bag × 18 = 180', 'Frozen fries 2.5kg  40 bag × 25 = 1,000', 'Mozzarella cheese 2kg  15 pcs × 49 = 735',
            'Paper cup 8oz (carton 1000 pcs)  4 carton × 152 = 608', 'Nitrile gloves (box 100 pcs)  20 box × 21 = 420',
            'Delivery: 3 days', 'Payment: 30 days', 'Prices excl. VAT'],
          en: ['Rice basmati 40 kg  6 bag × 268 = 1,608', 'Frying oil 18 L sunflower  8 pail × 109 = 872', 'Chicken breast frozen 10 kg  12 carton × 149 = 1,788',
            'Tomato 6 kg  20 crate × 17 = 340', 'Onion red 10 kg  10 bag × 18 = 180', 'Fries frozen 2.5 kg  40 bag × 25 = 1,000', 'Mozzarella cheese 2 kg  15 pcs × 49 = 735',
            'Paper cups 8 oz (carton 1000 pcs)  4 carton × 152 = 608', 'Nitrile gloves (box 100 pcs)  20 box × 21 = 420',
            'Delivery within 3 days', 'Payment 30 days credit', 'Prices exclude VAT'],
          ur: ['باسمتی چاول 40 کلو  6 بوری × 268 = 1,608', 'فرائنگ آئل 18 لیٹر سورج مکھی  8 بالٹی × 109 = 872', 'فروزن چکن بریسٹ 10 کلو  12 کارٹن × 149 = 1,788',
            'ٹماٹر 6 کلو  20 کریٹ × 17 = 340', 'لال پیاز 10 کلو  10 بوری × 18 = 180', 'فروزن فرائز 2.5 کلو  40 بوری × 25 = 1,000', 'موزریلا پنیر 2 کلو  15 عدد × 49 = 735',
            'کاغذی کپ 8 اونس (کارٹن 1000 عدد)  4 کارٹن × 152 = 608', 'نائٹرائل دستانے (ڈبہ 100 عدد)  20 ڈبہ × 21 = 420',
            'ڈیلیوری: 3 دن', 'ادائیگی: 30 دن ادھار', 'قیمتیں VAT کے بغیر'] } }
      ]
    }
  };
  /** Builds supplier objects from a sample in the given language. */
  /* ------------------------------------------------------------------ v2: arithmetic proof (2026-12-25)
     A line is settled without a tap only when its own printed numbers prove it: quantity × price = its printed line total
     (to the halala), the three numbers in their own cells (tab, | or «qty [unit] × price = total»), and the quote says which number is
     the quantity (a header row, a unit word or a column between them, a currency mark on the price, or the buyer's one answer).
     A quote is settled when its settled lines add up to its printed subtotal or total (VAT on or off) with no line left out.
     Everything else is shown to the buyer to tap. Lines that name VAT, a total, a discount or delivery are never settled as items. */
  var PROOF_TOL = 0.011;
  var TERMS_T = /(يوم|ايام|يوما|اسبوع|اسابيع|شهر|اشهر|سنه|سنوات|عام|ساعه|ساعات|اجل|نقدا|نقد|day|days|week|weeks|month|months|year|years|hour|hours|credit|cash|net|دن|ہفتے|ہفتہ|ماہ|مہینے|سال|ادھار|نقد|valid|صالح|صلاحيه)/;
  var NOT_ITEM = /(^|\s)(الاجمالي|اجمالي|المجموع|مجموع|الصافي|صافي|total|subtotal|sub|grand|net|ضريبه|الضريبه|(?:ال)?قيمه (?:ال)?مضافه|قيمه مضافه|vat|tax|خصم|الخصم|تخفيض|discount|توصيل|التوصيل|نقل|النقل|شحن|الشحن|delivery|shipping|freight|transport|کل|ٹوٹل|ٹیکس|رعایت|ڈسکاؤنٹ|ڈیلیوری|کرایہ)(?=\s|$)/;
  var H_QTY = /^(الكميه|كميه|الكمية|كمية|العدد|عدد|qty|quantity|qnty|مقدار|تعداد)$/;
  var H_PRICE = /^(السعر|سعر|سعر الوحده|سعر وحده|السعر الافرادي|سعر افرادي|الافرادي|افرادي|سعر الافرادي|unit price|price|rate|unit rate|price each|قيمت|قیمت|فی یونٹ قیمت|ریٹ)$/;
  var H_TOTAL = /^(الاجمالي|اجمالي|الاجمالى|المجموع|مجموع|القيمه|قيمه|المبلغ|مبلغ|total|amount|line total|کل|کل رقم|رقم)$/;
  var H_UNIT = /^(الوحده|وحده|الوحدة|unit|uom|یونٹ)$/;
  var CUR_IN = /(ر\.?\s?س\.?|ريال|ریال|\bsar\b|\bsr\b|﷼)/i;
  var CUR_T = '(?:ر\\.?\\s?س\\.?|ريال|ریال|SAR|SR)?';
  // one number of a quote, by the kit's shared reader; QSTYLE is the convention the whole quote shows («1,250.00» or «1.250,00»).
  // A value that reads two ways (1.250) and a quote that doesn't settle the style give null: that line is asked, never proven.
  var QSTYLE = null;
  function strictNum(s) {
    var t = String(s).replace(/[\u200c-\u200f\u2066-\u2069]/g, '').trim();
    if (!/^-?\d[\d.,٫٬]*$/.test(DK.latinDigits(t))) return null;
    var r = DK.readTyped(t, QSTYLE ? { style: QSTYLE } : {});
    return r.value === null || r.value === undefined || r.pct ? null : r.value;
  }

  // one cell: a number with at most a currency mark and a unit word (a unit may carry its own size, «لفة 100 م»); anything else is text
  function numCell(c) {
    var raw = String(c === null || c === undefined ? '' : c).trim(); if (!raw) return null;
    var t = DK.latinDigits(raw);
    var cur = CUR_IN.test(t); t = t.replace(CUR_IN, ' ').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(-?[\d.,٫٬]+)(?:\s+(\S.*))?$/) || t.match(/^(\S.*?)\s+(-?[\d.,٫٬]+)$/);
    if (!m) return null;
    var numFirst = /^-?[\d.,٫٬]+$/.test(m[1]), n = strictNum(numFirst ? m[1] : m[2]), rest = (numFirst ? m[2] : m[1]) || '';
    if (n === null || /%/.test(rest) || (rest && !/^\p{L}/u.test(rest)) || (!numFirst && /\d/.test(rest))) return null;
    return { n: n, cur: cur, unit: rest.trim(), raw: numFirst ? m[1] : m[2] };
  }
  function cellsOf(line) {
    if (line.indexOf('\t') >= 0) return line.split('\t');
    if (line.indexOf('|') >= 0) return line.split('|');
    return null;
  }
  function reachesTotal(pv, sum, n) {
    var tol = Math.max(PROOF_TOL, 0.0051 * (n || 1)), hit = null;
    (pv.targets || []).forEach(function (t) { [[1, 'same'], [1 + VAT, 'vat']].forEach(function (f) { if (!hit && Math.abs(Math.round((sum + t.adj) * f[0] * 100) / 100 - t.n) <= tol + (f[0] > 1 ? 0.01 : 0)) hit = { n: t.n, basis: f[1] }; }); });
    if (hit) return { ok: true, n: hit.n, basis: hit.basis };
    var best = null; (pv.targets || []).forEach(function (t) { var want = t.inc ? t.n / (1 + VAT) : t.n, g = want - sum - t.adj; if (!best || Math.abs(g) < Math.abs(best.gap)) best = { n: t.n, gap: g, inc: t.inc }; });
    return best ? { ok: false, n: best.n, gap: best.gap, inc: best.inc } : null;
  }
  // A quote's number style («1,250.00» or «1.250,00») is settled only by its money cells (unit price, line total, the totals it prints),
  // when they lean one way and no money cell disagrees (quality 2026-12-25: a size in a name, «Gypsum board 12.5 mm», read
  // «Sand | 3 m3 | 1.200 | 3.600» as 1.2). Names, units, dates and codes never vote; a quantity is at most a hint. When nothing settles
  // it and a money or quantity cell reads two ways, the quote asks once («1.200 تعني 1200 أم 1.2؟») and the answer reads every line.
  var SUMMARY_START = /^(?:الاجمالي|اجمالي|المجموع|مجموع|الصافي|صافي|grand total|sub ?total|subtotal|total|net total|ضريبه|الضريبه|vat|tax|خصم|الخصم|discount|تخفيض|توصيل|التوصيل|delivery|shipping|شحن|الشحن|نقل|کل|ٹیکس|رعایت|ڈیلیوری)(?=[\s:%\d(]|$)/;
  var TOTAL_SAID = /(^|\s)(الاجمالي|اجمالي|المجموع|مجموع|الصافي|total|grand total|subtotal|amount due|net payable|payable|المستحق)(?=\s|$)/;
  // a total that says itself whether it holds VAT: «الإجمالي شامل الضريبة», «total excl. VAT»
  var noRate = function (w) { return String(w).replace(/[%٪]\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:[%٪]|percent|في الميه|بالميه|بالمئه|فيصد)/g, ' ').replace(/(^|\s)15(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); }; // «incl. 15% VAT»: the rate is not a figure of the line
  var EXC_WORD = /(غير شامل|لا يشمل|بدون|قبل|excl|without|before|net of|کے بغیر|سے پہلے)[^\d]*(ضريب|(?:ال)?قيمه (?:ال)?مضافه|vat|tax|ٹیکس|$)/, EXC_TOTAL = { test: function (w) { return EXC_WORD.test(noRate(w)); } }, INC_TOTAL = { test: function (w) { if (/(^|\s)شامل(ه)? (ال)?15(?=\s|$)/.test(w)) return true; w = noRate(w); return !EXC_WORD.test(w) && /(شامل|متضمن|بعد|مع|incl|including|with|after|سمیت|کے ساتھ)[^\d]*(ضريب|(?:ال)?قيمه (?:ال)?مضافه|vat|tax|ٹیکس)|(ٹیکس|vat|tax)[^\d]*(سمیت|کے ساتھ|incl)/.test(w); } };
  /** Whether a quote's prices hold VAT, and what says so: its printed total against the rows first, then its own words, then a total that names its basis; null is asked of the buyer. */
  function vatBasis(pv, said) {
    var t = pv && pv.total; if (t && t.basis === 'vat') return { inc: false, src: 'total' }; if (said !== undefined && said !== null) return { inc: !!said, src: 'text' };
    if (t && t.basis === 'same' && (t.inc || t.ex)) return { inc: !!t.inc, src: t.inc ? 'totalInc' : 'total' }; return { inc: false, src: null };
  }
  /* A quote in another currency: [code, how it is written, riyals for one, given only where both are held to the dollar at a fixed rate]. */
  var MONEYS = [
    // another country's money of the same name comes first: a Moroccan dirham is not an Emirati one, and a Yemeni riyal is not a Saudi one
    ['MAD', /درهم(?:ا)? (?:ال)?مغربي(?:ا|ه)?|دراهم (?:ال)?مغربيه|moroccan dirhams?|\bmad ?(?=\d)|\d *mad\b/g], ['YER', /ريال(?:ا|ات)? (?:ال)?يمني(?:ا|ه)?|yemeni ri(?:y)?als?|\byer\b/g], ['IRR', /ريال(?:ا|ات)? (?:ال)?ايراني(?:ا|ه)?|تومان|iranian ri(?:y)?als?|\birr\b/g],
    ['CAD', /دولار(?:ا|ات)? (?:ال)?كندي(?:ا|ه)?|canadian dollars?|\bc(?:ad?)?\$|\bcad ?(?=\d)|\d *cad\b/g], ['AUD', /دولار(?:ا|ات)? (?:ال)?استرالي(?:ا|ه)?|australian dollars?|\bau?d?\$|\baud\b/g], ['SGD', /دولار(?:ا|ات)? (?:ال)?سنغافوري(?:ا|ه)?|singapore dollars?|\bs(?:gd)?\$|\bsgd\b/g], ['HKD', /دولار(?:ا|ات)? (?:هونغ|هونج) كونغ|hong ?kong dollars?|\bhkd?\$|\bhkd\b/g],
    ['INR', /روبي(?:ه|ات) (?:ال)?هندي(?:ه)?|بھارتی روپ\S*|indian rupees?|₹|\binr\b/g], ['PKR', /روبي(?:ه|ات) (?:ال)?باكستاني(?:ه)?|پاکستانی روپ\S*|pakistani rupees?|\bpkr\b/g], ['CHF', /فرنك(?:ا|ات)?|\bchf\b|\bfrancs?\b/g], ['JPY', /ين ياباني|\bjpy\b|\byens?\b/g],
    ['QAR', /\bqar\b|ريال(?:ا|ات)? (?:ال)?قطري(?:ا|ه)?|قطری ریال|qatari ri(?:y)?als?/g, 1.0302], ['OMR', /\bomr\b|ريال(?:ا|ات)? (?:ال)?عماني(?:ا|ه)?|عمانی ریال|omani ri(?:y)?als?/g, 9.7529], ['BHD', /\bbhd\b|دينار(?:ا)? (?:ال)?بحريني(?:ا|ه)?|دنانير (?:ال)?بحرينيه|bahraini dinars?/g, 9.9734], ['KWD', /\bkwd\b|دينار(?:ا)? (?:ال)?كويتي(?:ا|ه)?|دنانير (?:ال)?كويتيه|kuwaiti dinars?/g], ['USD', /\busd?\b ?\$?(?=[^a-z]|$)|\$|\bdollars?\b|دولار(?:ا|ات)?(?: (?:ال)?امريكي(?:ا|ه)?)?|ڈالر/g, 3.75], ['AED', /\baed\b|\bdhs?\b|درهم(?:ا)?(?: (?:ال)?اماراتي(?:ا|ه)?)?|دراهم(?: (?:ال)?اماراتيه)?|درہم|\bdirhams?\b/g, 1.0211],
    ['EUR', /\beur\b|€|\beuros?\b|يورو|یورو/g], ['GBP', /\bgbp\b|£|(?:جنيه )?استرليني/g], ['CNY', /\b(?:cny|rmb|yuan)\b|¥|يوان|یوآن/g], ['EGP', /\begp\b|جنيه(?:ا|ات)? (?:ال)?مصري(?:ا|ه)?/g], ['TRY', /₺|لير(?:ه|ات) (?:ال)?تركيه/g], ['JOD', /\bjod\b|دينار(?:ا)? (?:ال)?اردني(?:ا|ه)?|دنانير (?:ال)?اردنيه/g],
    // a dinar, a pound or a lira that does not say whose: its worth is asked for, never taken as riyals
    ['RUP', /\brup\b|روبيه|روبيات|روپ(?:ے|یہ|يه)|\brupees?\b|\brs\. ?(?=\d)/g], ['DIN', /دينار|دنانير|\bdinars?\b/g], ['PND', /جنيه(?:ات)?/g], ['LIR', /ليره|ليرات|\bliras?\b/g]
  ], RIYAL = /\bsar\b|\bsr\b|ريال|ریال|ر\.? ?س(?![\u0621-\u064a])|﷼/;
  function plainWords(t) { return DK.latinDigits(String(t || '')).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\u064b-\u0652]/g, ''); }
  /* The short signs, Arabic letters and Latin capitals, put into their codes so they are seen like any other. They also open a person's name («ر.ع. عبدالله», «د.م. سامي») or a
     product's («RO filter»), so one is money only where money stands: beside a figure, alone in brackets, or after a word of price. */
  var SIGNS = [['AED', 'د\\.\\s?[إا]', 'Dhs?\\.?|DHS?\\.?'], ['QAR', 'ر\\.\\s?ق', 'QR|Q\\.R'], ['OMR', 'ر\\.\\s?ع', 'R\\.O'], ['BHD', 'د\\.\\s?ب', 'BD|B\\.D'], ['KWD', 'د\\.\\s?ك', 'KD|K\\.D'], ['JOD', 'د\\.\\s?أ', 'JD|J\\.D'], ['EGP', 'ج\\.\\s?م', 'LE|L\\.E|E£'],
      ['MAD', 'د\\.\\s?م', ''], ['YER', 'ر\\.\\s?ي', ''], ['dinar', 'د\\.\\s?[تلعج]', ''], ['lira', 'ل\\.\\s?[سلت]', ''], ['RUP', '₨', 'Rs\\.?']].map(function (x) {
      var ar = '(?:' + x[1] + ')(?!\\.?[\\u0621-\\u064a])\\.?', la = x[2] ? '(?:' + x[2] + ')(?![A-Za-z])\\.?' : '', one = '(?:' + ar + (la ? '|' + la : '') + ')';
      return { code: x[0], at: [new RegExp('([\\d٠-٩][ \\u00a0\\t|]*)' + one, 'g'), new RegExp('(^|[^\\u0621-\\u064aA-Za-z.])' + one + '(?=[ \\u00a0\\t|:]*[\\d٠-٩])', 'gm'), new RegExp('([(\\[/] ?)' + one + '(?= ?[)\\]])', 'g'),
        new RegExp('((?:سعر|أسعار|اسعار|مبلغ|مبالغ|إجمالي|اجمالي|مجموع|صافي|قيمة|قيمه|عملة|عمله|تكلفة|تكلفه|وحدة|وحده|price|prices|amount|total|rate|currency|cost|value|unit|each|net)(?:[^\\d\\n|\\t\\u0621-\\u064aA-Za-z][^\\d\\n|\\t]{0,13}?)?[ :(\\-/])' + one, 'gi')] };
    });
  SIGNS.push({ code: 'OMR', at: [/(\d\.\d{3}[ \u00a0\t|]*)RO(?![A-Za-z])/g, /(^|[^A-Za-z.])RO(?=[ \u00a0\t|:]*\d[\d,]*\.\d{3}(?!\d))/gm, /([(\[/] ?)RO(?= ?[)\]])/g, /((?:price|amount|total|rate|currency|cost|value) ?[:(\-/]? ?)RO(?![A-Za-z])/gi] }); // «RO 7 stage filter» is not a price: riyals of Oman are written to three decimals
  function shortSigns(t, sure) { t = String(t || ''); SIGNS.forEach(function (x) { (sure ? [x.at[0], x.at[2], x.at[3]] : x.at).forEach(function (re) { t = t.replace(re, '$1 ' + x.code + ' '); }); }); return t; }
  /** The currency a quote is written in: null for riyals or none named; {cur, rate, mixed}: rate is null where it has to be asked, mixed when riyals or another currency stand beside it. */
  function currencyOf(text) {
    var w = plainWords(shortSigns(text)), got = []; MONEYS.forEach(function (m) { if (m[0] === 'USD' && /\bus\b(?! ?\$)/.test(w) && !/usd|\$|dollar|دولار|ڈالر/.test(w)) return; var n = (w.match(m[1]) || []).length; if (n) { got.push({ cur: m[0], rate: m[2] || null, n: n, re: m[1] }); w = w.replace(m[1], ' '); } });
    if (!got.length) return null; got.sort(function (a, b) { return b.n - a.n; }); // seen once, and only as two letters before a figure («ر.ع 5 حبات»): perhaps somebody's initials, so it is asked
    return { cur: got[0].cur, rate: got[0].rate, mixed: got.length > 1 || RIYAL.test(w) || (got[0].n === 1 && !plainWords(shortSigns(text, true)).match(got[0].re)) };
  }
  /** The same text with the foreign sign taken off its figures, so the figures read as any other («$1,420.00», «USD 92»). */
  function noSign(text) { return shortSigns(text).replace(/([\d٠-٩])[ \u00a0]*(?:(?:US ?|\b(?:HK|CA|C|AU|A|S))\$|[$€£¥₺₹]|\b(?:USD|EUR|GBP|AED|QAR|OMR|BHD|KWD|JOD|CNY|RMB|EGP|MAD|YER|IRR|CAD|AUD|SGD|HKD|INR|PKR|CHF|JPY|RUP|(?:us |canadian |australian |singapore |hong ?kong )?dollars?|euros?|(?:kuwaiti |bahraini |jordanian )?dinars?|(?:moroccan |uae |emirati )?dirhams?|(?:qatari |omani |yemeni |iranian )riy?als?|(?:indian |pakistani )?rupees?|francs?|yens?|liras?)\b|(?:دولارات|دولار|يورو|دراهم|درهم|يوان|دينار|دنانير|جنيهات|جنيه|ليرات|ليرة|ليره|روبية|روبيه|روبيات|فرنك|تومان|ريال(?:اً|ا|ات)?(?= (?:ال)?(?:قطري|عماني|عُماني|يمني|إيراني|ايراني)))(?:اً|ا)?(?: (?:ال)?(?:أمريكي|امريكي|إماراتي|اماراتي|كويتي|بحريني|أردني|اردني|قطري|عماني|عُماني|مصري|إسترليني|استرليني|تركي|مغربي|يمني|إيراني|ايراني|كندي|أسترالي|استرالي|سنغافوري|هندي|باكستاني|سويسري|تونسي|جزائري|عراقي|ليبي|سوري|لبناني|سوداني)(?:اً|ا|ة|ه)?)?(?![\u0621-\u064a]))/gi, '$1').replace(/(?:(?:US ?|\b(?:HK|CA|C|AU|A|S))\$|[$€£¥₺₹]|\b(?:USD|EUR|GBP|AED|QAR|OMR|BHD|KWD|JOD|CNY|RMB|EGP|MAD|YER|IRR|CAD|AUD|SGD|HKD|INR|PKR|CHF|JPY|RUP|dinar|lira)\b)[ \u00a0]*(?=[\d٠-٩])/gi, ''); } // the sign after a figure first, and never across a cell: «300 د.إ ⇥ 3,000»
  function proveQuote(input, opts) {
    opts = opts || {};
    var raws = String(input || '').split(/\r?\n/);
    if (opts.style) return proveCore(raws, opts, opts.style, 'buyer');
    var pre = proveCore(raws, opts, 'dot', null), money = pre.cellRaws.money, qty = pre.cellRaws.qty;
    var mc = DK.readColumn(money);
    if (!mc.conflict && mc.votes.dot && !mc.votes.comma) return proveCore(raws, opts, 'dot', 'money');
    if (!mc.conflict && mc.votes.comma && !mc.votes.dot) return proveCore(raws, opts, 'comma', 'money');
    var amb = money.concat(qty).map(function (t) { return DK.readTyped(t); }).filter(function (r) { return r.ambiguous; })[0];
    var res = proveCore(raws, opts, null, null);
    if (amb) res.needStyle = { raw: amb.raw, dot: amb.dot, comma: amb.comma, conflict: !!mc.conflict };
    if (res.needStyle) { res.settled = false; res.asks = res.lines.filter(function (l) { return l.kind === 'cand' && !l.settled && (res.priceless || []).indexOf(l.i) < 0; }).map(function (l) { return l.i; }); res.left = []; }
    return res;
  }
  function proveCore(raws, opts, style, by) {
    QSTYLE = style;
    var out = [], head = null, order = { known: false, by: null, qtyFirst: null }, ev = { qf: 0, pf: 0 }, amounts = [], cellRaws = { money: [], qty: [] };
    raws.forEach(function (raw, i) {
      var line = { i: i, raw: raw, kind: 'text', proof: null };
      out.push(line);
      if (!/\p{L}|\d/u.test(raw)) { line.kind = 'blank'; return; }
      var cells = cellsOf(raw), normAll = DK.norm(raw);
      // a line of terms (delivery days, payment, warranty, validity) is read for the terms, never offered as an item
      if ((META_HEAD.test(normAll) || META_UR.test(normAll)) && (TERMS_T.test(normAll) || !/\d/.test(raw))) { line.kind = 'terms'; return; }
      if (cells) {
        var cs = cells.map(function (c) { return String(c).trim(); }), hn = cs.map(function (c) { return DK.norm(c); });
        // a header row names the columns
        var hq = hn.findIndex(function (c) { return H_QTY.test(c); }), hp = hn.findIndex(function (c) { return H_PRICE.test(c); }), ht = hn.findIndex(function (c) { return H_TOTAL.test(c); });
        if (hq >= 0 && hp >= 0 && cs.every(function (c) { return numCell(c) === null; })) { head = { q: hq, p: hp, t: ht, u: hn.findIndex(function (c) { return H_UNIT.test(c); }) }; line.kind = 'header'; return; }
        var nums = []; cs.forEach(function (c, k) { var v = numCell(c); if (v) nums.push({ k: k, v: v }); });
        var firstNum = nums.length ? nums[0].k : cs.length;
        // the name is the text before the quantity column (a row number in front is not the name)
        var cut = head ? Math.min(head.q, head.p, head.u >= 0 ? head.u : 99) : nums.length >= 3 ? nums[nums.length - 3].k : firstNum;
        var name = cs.slice(0, cut).filter(function (c) { return /\p{L}/u.test(c); }).join(' ').replace(/\s+/g, ' ').trim();
        line.name = name;
        if (NOT_ITEM.test(DK.norm(name)) || TOTAL_RE.test(DK.norm(name))) { line.kind = 'meta'; if (nums.length) cellRaws.money.push(nums[nums.length - 1].v.raw); if (nums.length) amounts.push({ i: i, words: DK.norm(name), n: nums[nums.length - 1].v.n }); return; }
        if (!name || nums.length < 2) { line.kind = name ? 'cand' : 'text'; return; }
        var q, p, t, how = null;
        if (head && head.t >= 0) {
          var at = function (k) { return nums.filter(function (z) { return z.k === k; })[0] || null; };
          q = at(head.q); p = at(head.p); t = at(head.t); how = 'header';
        } else if (!head && nums.length >= 3) {
          var L3 = nums.slice(-3); q = L3[0]; p = L3[1]; t = L3[2];
          // which of the two is the quantity: a unit word on it, a text column after it, or a currency mark on the other
          var between = cs.slice(L3[0].k + 1, L3[1].k).some(function (c) { return /\p{L}/u.test(c); });
          if ((L3[0].v.unit && !L3[0].v.cur) || between || (L3[1].v.cur && !L3[0].v.cur)) { how = 'unit'; ev.qf++; }
          else if ((L3[1].v.unit && !L3[1].v.cur) || (L3[0].v.cur && !L3[1].v.cur)) { how = 'unit'; ev.pf++; var sw = q; q = p; p = sw; }
        }
        line.kind = 'cand';
        if (q && p && t) {
          cellRaws.qty.push(q.v.raw); cellRaws.money.push(p.v.raw, t.v.raw);
          var unitTxt = q.v.unit || (head ? (head.u >= 0 && /\p{L}/u.test(cs[head.u] || '') ? cs[head.u] : '') : cs.slice(q.k + 1, p.k).filter(function (c) { return /\p{L}/u.test(c); }).join(' ')) || '';
          line.read = { name: name, qty: q.v.n, price: p.v.n, total: t.v.n, unit: unitTxt.trim() };
          if (q.v.n > 0 && p.v.n > 0 && Math.abs(q.v.n * p.v.n - t.v.n) <= PROOF_TOL) { line.proof = 'line'; line.how = how; }
        }
        return;
      }
      // text: «… qty [unit] × price = total»: only the number nearest the × may be the quantity, with nothing but a unit word between
      var tx = DK.latinDigits(raw), m = null;
      var tail = tx.match(new RegExp('^(.*\\p{L}.*?)\\s*[×x*]\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*=\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*$', 'iu'));
      if (tail) { var near = tail[1].match(/^(.*\p{L}.*?)\s+(\d[\d.,٫٬]*)\s*(\p{L}[^\s×*=@]*(?:\s+\p{L}[^\s×*=@]*)*)?\s*$/u); if (near) m = [null, near[1], near[2], near[3] || '', tail[2], tail[3]]; }
      var nameT = m ? m[1].replace(/[\s\-–:،,]+$/, '').trim() : '';
      var lb = !m && labelLine(raw);
      if (lb && NOT_ITEM.test(DK.norm(lb.name))) lb = null;
      if (!lb && NOT_ITEM.test(normAll) && !(m && !NOT_ITEM.test(DK.norm(nameT)))) {
        line.kind = 'meta'; var nn = tx.match(/(\d[\d.,٫٬]*)\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?\s*$/i), v = nn && strictNum(nn[1]); if (nn) cellRaws.money.push(nn[1]);
        if (v !== null && v !== undefined) amounts.push({ i: i, words: normAll, n: v }); return;
      }
      line.kind = /\d/.test(raw) ? 'cand' : 'text';
      if (lb) { cellRaws.qty.push(String(lb.qty)); line.name = lb.name; line.read = { name: lb.name, qty: lb.qty, price: lb.price, total: lb.total, unit: lb.unit }; line.proof = 'line'; line.how = 'label'; ev.qf++; }
      if (m) {
        cellRaws.qty.push(m[2]); cellRaws.money.push(m[4], m[5]);
        var qv = strictNum(m[2]), pv = strictNum(m[4]), tv = strictNum(m[5]), u = (m[3] || '').trim();
        if (qv !== null && pv !== null && tv !== null) {
          line.name = nameT; line.read = { name: nameT, qty: qv, price: pv, total: tv, unit: u };
          if (u) ev.qf++;
          if (qv > 0 && pv > 0 && Math.abs(qv * pv - tv) <= PROOF_TOL) { line.proof = 'line'; line.how = u ? 'unit' : null; }
        }
      }
    });
    // the quote's order: a header, or evidence that only ever points one way, or the buyer's answer
    if (head) order = { known: true, by: 'header', qtyFirst: head.q < head.p };
    else if (opts.qtyFirst !== undefined && opts.qtyFirst !== null) order = { known: true, by: 'buyer', qtyFirst: !!opts.qtyFirst };
    else if ((ev.qf && !ev.pf) || (ev.pf && !ev.qf)) order = { known: true, by: 'unit', qtyFirst: true };
    var proven = out.filter(function (l) { return l.proof; });
    if (opts.qtyFirst === false && !head) proven.forEach(function (l) { if (!l.how && l.read) { var a = l.read.qty; l.read.qty = l.read.price; l.read.price = a; } });
    var needOrder = !order.known && proven.some(function (l) { return !l.how && Math.abs(l.read.qty - l.read.price) > 1e-9; });
    proven.forEach(function (l) { l.settled = !needOrder || !!l.how; });
    var sum = proven.filter(function (l) { return l.settled; }).reduce(function (s, l) { return s + l.read.total; }, 0), nP = proven.length;
    var tol = Math.max(PROOF_TOL, 0.0051 * nP), match = null, gap = null, targets = [];
    amounts.forEach(function (a) {
      if (/ضريبه|vat|tax|ٹیکس/.test(a.words) && !/اجمالي|مجموع|total|شامل|بعد|incl|کل/.test(a.words)) return; // the VAT amount alone
      if (/خصم|discount|تخفيض|رعایت|توصيل|delivery|shipping|نقل|شحن|کرایہ|ڈیلیوری/.test(a.words)) return;
      // delivery and discount lines printed above the total count toward it (never as items)
      var adj = 0; amounts.forEach(function (x) { if (x.i >= a.i) return; if (/توصيل|delivery|shipping|نقل|شحن|کرایہ|ڈیلیوری/.test(x.words)) adj += x.n; else if (/خصم|discount|تخفيض|رعایت/.test(x.words)) adj -= Math.abs(x.n); });
      targets.push({ n: a.n, adj: adj, inc: /شامل|بعد|incl|with vat|سمیت/.test(a.words) });
      [[1, 'same'], [1 + VAT, 'vat']].forEach(function (f) { if (!match && Math.abs(Math.round((sum + adj) * f[0] * 100) / 100 - a.n) <= tol + (f[0] > 1 ? 0.01 : 0)) match = { n: a.n, basis: f[1], i: a.i, adj: adj, inc: INC_TOTAL.test(a.words), ex: EXC_TOTAL.test(a.words) }; });
      // «المجموع 1,192» then «الإجمالي شامل الضريبة 1,370.80»: the second says the rows are before VAT
      if (match && match.basis === 'same' && !match.inc && a.i > match.i && Math.abs(Math.round((sum + adj) * (1 + VAT) * 100) / 100 - a.n) <= tol + 0.01) match = { n: match.n, basis: 'vat', i: match.i, adj: match.adj, inc: false, ex: true };
      if (gap === null || Math.abs(a.n - sum - adj) < Math.abs(gap)) gap = a.n - sum - adj;
    });
    // an item whose price comes later («السعر عند الطلب», «price on request», TBC) is listed as having no price, never dropped (quality 2026-12-26)
    var PRICE_LATER = /(عند طلب|حسب طلب|يحدد لاحقا|تحدد لاحقا|لاحقا|بعد معاينه|غير مسعر|بدون سعر|بلا سعر|on request|upon request|price tbc|\btbc\b|\btba\b|\bpoa\b|call for price|to be quoted|not quoted|بعد میں|درخواست پر)/;
    var priceless = out.filter(function (l) { return !l.settled && !l.proof && l.kind !== 'terms' && l.kind !== 'header' && /\p{L}/u.test(l.raw) && PRICE_LATER.test(DK.norm(String(l.raw))); }).map(function (l) { return l.i; });
    var cands = out.filter(function (l) { return l.kind === 'cand' && !l.settled && priceless.indexOf(l.i) < 0; });
    // every other line with a figure that is not a total, a VAT, a discount or delivery line, nor a line of terms, is shown to the buyer as
    // not read: nothing drops out of a quote unseen (critic 2026-12-26: two paint lines fell out with no warning)
    var unread = out.filter(function (l) {
      if ((l.kind !== 'text' && l.kind !== 'meta') || !/\d/.test(l.raw) || priceless.indexOf(l.i) >= 0) return false;
      var w = DK.norm(String(l.raw).replace(/\t/g, ' ')).trim().replace(/^\d+\s+/, '');
      return !SUMMARY_START.test(w) && !readMeta(l.raw, {});
    }).map(function (l) { return l.i; });
    var settled = !!match && !needOrder && proven.every(function (l) { return l.settled; }) && nP > 0;
    // a settled quote has nothing left to ask: its other lines are listed apart («لم نضفها»), one tap adds one
    return { lines: out, cellRaws: cellRaws, numStyle: style, numStyleBy: by, order: order, needOrder: needOrder, sum: sum, total: match, settled: settled, gap: match ? 0 : gap, hasTotal: targets.length > 0, targets: targets,
      asks: settled ? [] : cands.map(function (l) { return l.i; }), left: settled ? cands.map(function (l) { return l.i; }) : [], unread: unread, priceless: priceless };
  }

  function sample(key, lang) {
    var sm = SAMPLES[key] || SAMPLES.build, L = langOf(lang);
    return sm.suppliers.map(function (sp) { var text = sp.text[L].join('\n'), q = parseQuote(text); return { name: sp.name[L], mode: sp.mode, text: text, items: q.items, meta: Object.assign({ vatIncluded: false }, q.meta), skipped: q.skipped }; });
  }

  return { VAT: VAT, vatBasis: vatBasis, proveQuote: proveQuote, currencyOf: currencyOf, noSign: noSign, shortSigns: shortSigns, reachesTotal: reachesTotal, numCell: numCell, tokens: tokens, features: features, matchScore: matchScore, contents: contents, parseLine: parseLine, labelLine: labelLine, figures: figures, printedTotal: printedTotal, parseText: parseText, parseRows: parseRows, parseQuote: parseQuote,
    align: align, relink: relink, split: split, compare: compare, negotiation: negotiation, negotiationText: negotiationText, insights: insights, memo: memo, money: money, median: median,
    SAMPLES: SAMPLES, sample: sample };
});
