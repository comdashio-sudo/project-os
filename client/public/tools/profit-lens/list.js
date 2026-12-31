/* Profit Lens, the whole product list at once (31 Dec 2026): a sheet of products read into rows, and every row put through lens.js with the
   fees and costs of the page's own boxes. No page code. Numbers are read by the kit's shared column reader only.
   Rules: a missing cost is never taken as free: the product is named and left out of every total; a cost written as 0 is asked about; a column that
   is not used is named; a row that can't be read is named with its
   row number; a quantity column that may be stock, and a sales column that may be money, are asked about. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var DK = node ? require('./kit.js') : root.DK, PL = node ? require('./lens.js') : root.ProfitLens, N = node ? require('./list-notes.js') : root.ProfitNotes;
  var YN = /^(نعم|لا|ايوه|ايه|اي|yes|no|y|n|true|false|✓|✔|✗|✘|x|مشمول|غير مشمول|ہاں|نہیں|جی)$/, YES = /^(نعم|ايوه|ايه|اي|yes|y|true|✓|✔|مشمول|ہاں|جی)$/;
  var KIND = { price: 'money', sale: 'money', cost: 'money', orders: 'count', ship: 'money', pack: 'money', ads: 'money', ret: 'pct', comm: 'pct', disc: 'pct' };
  // [field, what its header says]. The first that fits a header wins, so the narrower ones stand first.
  var HEAD = [
    ['skip', /مخزون|متوفر|المتاح|stock|inventory|available|on hand|اسٹاک|باركود|barcode|وزن|weight|رابط|url|link|صوره|image|وصف|description|تاريخ|date|تصنيف|category|قسم|ماركه|brand|(paid by|charged to|collected from|from)( the)? customer|(على|من) (ال)?(عميل|زبون)|يدفع\S* (ال)?(عميل|زبون)|(shipping|delivery) (income|revenue|charged|fee charged)/],
    ['free?', /(شحن\S*|توصيل\S*) (ال)?(مجاني|مجانا|مجانيه|بالمجان)|(مجاني\S*|مجانا) (ال)?(شحن|توصيل)|free (shipping|delivery)|(shipping|delivery) free|مفت (شپنگ|ڈیلیوری)/],
    ['inpack', /(حبات|حبه|قطع|قطعه|عدد|وحدات|كم|علب|سعه|كميه).*(في|بال|لكل|داخل|بكل) ?(ال)?(كرتون|كرتونه|صندوق|درزن|دفعه|شده|باكيت|طرد|عبوه|وصفه|خلطه|صينيه)|(ال)?(ناتج|انتاج|انتاجيه) (من )?(ال)?(دفعه|وصفه|خلطه|طبخه|عجنه)|^(ال)?(ناتج|انتاجيه)$|(units?|pieces|pcs|qty|quantity|items?)( |\/)?(per|in|a|each)( a| the| each)? ?(carton|case|box|pack|batch|tray|dozen)|^(pack|case|carton|batch) (size|qty|quantity|yield)$|^yield$/],
    ['uom', /^(ال)?(وحده|وحده (ال)?(قياس|بيع|شراء)|عبوه|تعبئه المورد)$|^(unit|uom|unit of measure|sold by|sold in|packing unit)$/],
    ['status', /حاله|status|published|visibility|معروض|منشور|(^| )(is )?(active|live|listed)( |$)|حالت/], ['variant', /^(ال)?(خيار|خيارات|مقاس|لون|حجم)( (ال)?منتج)?$|variant|option|^(size|colou?r)$|ویرینٹ|سائز|رنگ/],
    ['comm', /عموله|commission|کمیشن/], ['ret', /مرتجع|ارجاع|استرجاع|return|refund|واپسی/],
    ['disc', /(نسبه|معدل) (ال)?(خصم|تخفيض)|discount (percent|rate)|percent (off|discount)/],
    ['list', /قبل (ال)?(خصم|تخفيض|عرض)|(سعر|السعر) (ال)?(اصلي|اساسي)|(original|regular|compare.at|list|before discount) ?(price)?|اصل قیمت/],
    ['sale', /(سعر|price).*(مخفض|تخفيض|خصم|(^| )(ال)?عرض( |$)|(^| )(ال)?عروض|discount|sale|offer|special|promo)|(discounted|sale|offer|special|promo\w*) price|رعایتی قیمت/],
    ['cut', /^(ال)?(خصم|خصومات|تخفيض|تخفيضات)( |$)|^(discounts?|promo(tion)?s?|markdown|رعایت)( |$)/], ['note', /^(ال)?(ملاحظ|تعليق)|^(notes?|remarks?|comments?|نوٹ)( |$)/],
    ['ship', /شحن|توصيل|shipping|delivery|شپنگ|ڈیلیوری/], ['pack', /تغليف|تعبئه|packag|packing|پیکنگ/], ['ads', /اعلان|تسويق|\bads?\b|advert|marketing|اشتہار/],
    ['cost', /تكلف|كلفه|\bcogs\b|يكلفني|علي ب|سعر (ال)?شراء|سعر (ال)?جمله|سعر (ال)?مورد|cost|purchase price|buying price|wholesale|لاگت|خرید/],
    ['rev', /^(ال)?(ايراد|ايرادات|دخل)|(قيمه|مبلغ|اجمالي) (ال)?(مبيعات|بيع|مبيع)|\brevenue\b|\bturnover\b|(gross|total|net) sales|sales (value|amount|total)|آمدنی/],
    ['orders', /طلبات|عدد طلب|مباع|مبيعه|بعت|بعنا|نبيع|ابيع|انباع|(units?|pieces|pcs|qty|sales|sold) ?(per|a|in)? ?(day|week|month|daily|weekly|monthly)|(daily|weekly|monthly) (units|qty|quantity)|مرات (ال)?شراء|orders?\b|(units?|items?|qty|quantity) (sold|ordered)|ordered|sold|qty sold|آرڈر|ارڈر|فروخت شده/],
    ['sales?', /^(ال)?مبيعات( |$)|^([a-z]+ )?sales(?! (price|tax|rep|channel|person))( |$)|^(ماہانہ )?فروخت$/], ['qty?', /كميه|عدد|quantity|qty|تعداد|^(units?|pieces|pcs|(ال)?قطع)$/],
    ['price', /سعر|price|\bretail\b|\brrp\b|قیمت/], ['sku', /sku|رمز|كود|\bcode\b|کوڈ/], ['name', /اسم|منتج|صنف|بند|product|item|name|title|پروڈکٹ|نام/]
  ];
  // what stores write beside a product that no customer can buy now
  var OFF = /^(draft|hidden|archived|inactive|disabled|unpublished|not published|private|false|no|not live|offline|paused|unlisted|delisted|لا|مسوده|مخفي|مخفيه|موقوف|موقوفه|متوقف|متوقفه|معطل|معطله|غير (نشط|نشطه|مفعل|مفعله|منشور|منشوره|معروض|معروضه|متاح للبيع)|مورشف|مورشفه|ڈرافٹ|غیر فعال)$/;
  /* how a returns heading says a rate, and a cost heading says it stands before VAT */
  var RATE = /نسبه|معدل|بالمئه|بالمايه|rate|percent|pct|شرح|فیصد/, EXVAT = /(قبل|بدون|بلا|غير شامله?|دون|excl?\.?|excluding|before|without|net of|بغیر|علاوه)[^)]*(ضريبه|vat|tax|ٹیکس)/;
  /* money in another currency: [code, how it is written, riyals for one, given only where both are held to the dollar at a fixed rate] */
  var CURS = [
    // another country's money of the same name comes first: a Moroccan dirham is not an Emirati one, and a Yemeni riyal is not a Saudi one
    ['MAD', /درهم(?:ا)? (?:ال)?مغربي(?:ا|ه)?|دراهم (?:ال)?مغربيه|moroccan dirhams?|\bmad ?(?=\d)|\d *mad\b/], ['YER', /ريال(?:ا|ات)? (?:ال)?يمني(?:ا|ه)?|yemeni ri(?:y)?als?|\byer\b/], ['IRR', /ريال(?:ا|ات)? (?:ال)?ايراني(?:ا|ه)?|تومان|iranian ri(?:y)?als?|\birr\b/],
    ['CAD', /دولار(?:ا|ات)? (?:ال)?كندي(?:ا|ه)?|canadian dollars?|\bc(?:ad?)?\$|\bcad ?(?=\d)|\d *cad\b/], ['AUD', /دولار(?:ا|ات)? (?:ال)?استرالي(?:ا|ه)?|australian dollars?|\bau?d?\$|\baud\b/], ['SGD', /دولار(?:ا|ات)? (?:ال)?سنغافوري(?:ا|ه)?|singapore dollars?|\bs(?:gd)?\$|\bsgd\b/], ['HKD', /دولار(?:ا|ات)? (?:هونغ|هونج) كونغ|hong ?kong dollars?|\bhkd?\$|\bhkd\b/],
    ['INR', /روبي(?:ه|ات) (?:ال)?هندي(?:ه)?|بھارتی روپ\S*|indian rupees?|₹|\binr\b/], ['PKR', /روبي(?:ه|ات) (?:ال)?باكستاني(?:ه)?|پاکستانی روپ\S*|pakistani rupees?|\bpkr\b/], ['CHF', /فرنك(?:ا|ات)?|\bchf\b|\bfrancs?\b/], ['JPY', /ين ياباني|\bjpy\b|\byens?\b/],
    ['QAR', /\bqar\b|ريال(?:ا|ات)? (?:ال)?قطري(?:ا|ه)?|قطری ریال|qatari ri(?:y)?als?/, 1.0302], ['OMR', /\bomr\b|ريال(?:ا|ات)? (?:ال)?عماني(?:ا|ه)?|عمانی ریال|omani ri(?:y)?als?/, 9.7529], ['BHD', /\bbhd\b|دينار(?:ا)? (?:ال)?بحريني(?:ا|ه)?|دنانير (?:ال)?بحرينيه|bahraini dinars?/, 9.9734], ['KWD', /\bkwd\b|دينار(?:ا)? (?:ال)?كويتي(?:ا|ه)?|دنانير (?:ال)?كويتيه|kuwaiti dinars?/], ['USD', /\busd\b|\$|\bdollars?\b|دولار|ڈالر/, 3.75], ['AED', /\baed\b|\bdhs?\b|درهم|دراهم|درہم|\bdirhams?\b/, 1.0211],
    ['EUR', /\beur\b|€|\beuros?\b|يورو|یورو/], ['GBP', /\bgbp\b|£|استرليني/], ['CNY', /\b(cny|rmb|yuan)\b|¥|يوان|یوآن/], ['EGP', /\begp\b|جنيه(?:ا|ات)? (?:ال)?مصري/], ['TRY', /₺|لير(?:ه|ات) (?:ال)?تركيه/], ['RUP', /\brup\b|روبيه|روبيات|روپ(?:ے|یہ|يه)|\brupees?\b|\brs\. ?(?=\d)/],
    ['JOD', /\bjod\b|دينار(?:ا)? (?:ال)?اردني|دنانير (?:ال)?اردنيه/], ['DIN', /دينار|دنانير|\bdinars?\b/], ['PND', /جنيه/], ['LIR', /ليره|ليرات|\bliras?\b/]
  ], HOME = /\bsar\b|\bsr\b|ريال|ریال|ر\.? ?س|﷼/;
  /* The short signs, Arabic letters and Latin capitals, put into their codes so they are seen like any other. They also open a person's name («ر.ع. عبدالله», «د.م. سامي») or a
     product's («RO filter»), so one is money only where money stands: beside a figure, alone in brackets, or after a word of price. */
  var SIGNS = [['AED', 'د\\.\\s?[إا]', 'Dhs?\\.?|DHS?\\.?'], ['QAR', 'ر\\.\\s?ق', 'QR|Q\\.R'], ['OMR', 'ر\\.\\s?ع', 'R\\.O'], ['BHD', 'د\\.\\s?ب', 'BD|B\\.D'], ['KWD', 'د\\.\\s?ك', 'KD|K\\.D'], ['JOD', 'د\\.\\s?أ', 'JD|J\\.D'], ['EGP', 'ج\\.\\s?م', 'LE|L\\.E|E£'],
      ['MAD', 'د\\.\\s?م', ''], ['YER', 'ر\\.\\s?ي', ''], ['dinar', 'د\\.\\s?[تلعج]', ''], ['lira', 'ل\\.\\s?[سلت]', ''], ['RUP', '₨', 'Rs\\.?']].map(function (x) {
      var ar = '(?:' + x[1] + ')(?!\\.?[\\u0621-\\u064a])\\.?', la = x[2] ? '(?:' + x[2] + ')(?![A-Za-z])\\.?' : '', one = '(?:' + ar + (la ? '|' + la : '') + ')';
      return { code: x[0], any: new RegExp('(^|[^\\u0621-\\u064aA-Za-z])' + one, 'g'), at: [new RegExp('([\\d٠-٩][ \\u00a0\\t|]*)' + one, 'g'), new RegExp('(^|[^\\u0621-\\u064aA-Za-z.])' + one + '(?=[ \\u00a0\\t|:]*[\\d٠-٩])', 'gm'), new RegExp('([(\\[/] ?)' + one + '(?= ?[)\\]])', 'g'),
        new RegExp('((?:سعر|أسعار|اسعار|مبلغ|مبالغ|إجمالي|اجمالي|مجموع|صافي|قيمة|قيمه|عملة|عمله|تكلفة|تكلفه|وحدة|وحده|price|prices|amount|total|rate|currency|cost|value|unit|each|net)(?:[^\\d\\n|\\t\\u0621-\\u064aA-Za-z][^\\d\\n|\\t]{0,13}?)?[ :(\\-/])' + one, 'gi')] };
    });
  SIGNS.push({ code: 'OMR', any: /(^|[^\u0621-\u064aA-Za-z])RO(?![A-Za-z])/g, at: [/(\d\.\d{3}[ \u00a0\t|]*)RO(?![A-Za-z])/g, /(^|[^A-Za-z.])RO(?=[ \u00a0\t|:]*\d[\d,]*\.\d{3}(?!\d))/gm, /([(\[/] ?)RO(?= ?[)\]])/g, /((?:price|amount|total|rate|currency|cost|value) ?[:(\-/]? ?)RO(?![A-Za-z])/gi] }); // «RO 7 stage filter» is not a price: riyals of Oman are written to three decimals
  function shortSigns(t, cell) { t = String(t || ''); SIGNS.forEach(function (x) { (cell ? [x.any] : x.at).forEach(function (re) { t = t.replace(re, '$1 ' + x.code + ' '); }); }); return t; }
  function curOf(t) { var w = shortSigns(t, true).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\u064b-\u0652]/g, ''); for (var i = 0; i < CURS.length; i++) if (CURS[i][1].test(w)) return CURS[i]; return HOME.test(w) ? ['SAR', null, 1] : null; }
  /** How many months a heading says its count covers: «last 90 days» is 3, «أسبوعي» about a quarter; null when it says nothing. */
  function spanOf(h) {
    var w = ' ' + DK.norm(DK.latinDigits(String(h || ''))).replace(/[^0-9a-z\u0600-\u06ff]+/g, ' ') + ' ', m, day = function (n) { return n % 30 === 0 ? n / 30 : n >= 364 && n <= 366 ? 12 : n * 12 / 365; };
    if ((m = /(\d+) ?(?:days?|d|يوما?|ايام|دن) /.exec(w))) return +m[1] ? day(+m[1]) : null; if ((m = /(\d+) ?(?:weeks?|wk|w|اسبوعا?|اسابيع|ہفتے) /.exec(w))) return day(+m[1] * 7);
    if ((m = /(\d+) ?(?:months?|mo|m|شهرا?|اشهر|شهور|ماہ|مہینے) /.exec(w))) return +m[1] || null; if (/ (?:ال)?شهرين /.test(w)) return 2; if (/ (?:ال)?اسبوعين /.test(w)) return day(14);
    if (/ (?:quarter(?:ly)?|(?:ال)?ربع(?: سنوي\S*)?) /.test(w)) return 3; if (/ (?:year(?:ly)?|annual(?:ly)?|(?:ال|ب)?السنه|سنه|سنوي\S*|سالانہ) /.test(w)) return 12;
    if (/ (?:week(?:ly)?|(?:ال|بال|هال|لل)?اسبوع\S*|ہفتہ\S*) /.test(w)) return day(7); if (/ (?:day|today|(?:ال)?يوم|باليوم|daily|per day|a day|يومي\S*|في اليوم|روزانہ) /.test(w)) return day(1); if (/ (?:month(?:ly)?|(?:ال|بال|هال|لل)?شهر|شهري\S*|ماہانہ) /.test(w)) return 1; return null;
  }
  /** «مبيعات متجري - ديسمبر»: one month named over the table is a month, two are the months from one to the other; else what spanOf reads. */
  var MONTHS = ['يناير|january|jan|جنوری', 'فبراير|february|feb|فروری', 'مارس|march|mar|مارچ', 'ابريل|april|apr|اپریل', 'مايو|may|مئی', 'يونيو|june|jun|جون', 'يوليو|july|jul|جولائی', 'اغسطس|august|aug|اگست', 'سبتمبر|september|sept|sep|ستمبر', 'اكتوبر|october|oct|اکتوبر', 'نوفمبر|november|nov|نومبر', 'ديسمبر|december|dec|دسمبر'].map(function (m) { return new RegExp(' (?:ل|ب|في )?(?:' + m + ') '); });
  function titleSpan(t) { var w = ' ' + DK.norm(DK.latinDigits(String(t || ''))).replace(/[^0-9a-z\u0600-\u06ff]+/g, ' ').replace(/ /g, '  ') + ' ', at = []; MONTHS.forEach(function (re, i) { var m = re.exec(w); if (m) at.push([m.index, i]); }); if (at.length === 1) return 1; if (at.length === 2) { at.sort(function (a, b) { return a[0] - b[0]; }); return (at[1][1] - at[0][1] + 12) % 12 + 1; } return at.length ? null : spanOf(t); }
  /** «خصم 10%», «20 ريال», «0.1»: {pct}, {sar}, {bare} (a number that says neither), {none} or null (words that are no such thing). */
  function cutOf(t) {
    var w = DK.norm(DK.latinDigits(String(t || '')).replace(/٫/g, '.').replace(/(\d)\.(\d)/g, '$1qz$2').replace(/[%٪]/g, ' pct ').replace(/\$/g, ' usd ').replace(/ر\.? ?س\.?|﷼/g, ' sar ')).replace(/(\d)qz(\d)/g, '$1.$2').replace(/ +/g, ' ').trim(), m; if (/^[-–—]*$/.test(w)) w = ''; if (!w || /^(0+(\.0+)?|لا|بدون|بلا|لا يوجد|بدون خصم|بلا خصم|none|no|no discount|n a|n\/a)\s*(pct|sar)?$/.test(w)) return { none: true };
    m = /^(?:خصم|تخفيض|discount|رعایت)?\s*(?:sar|sr|ر\.?\s?س\.?)?\s*(\d+(?:\.\d+)?)\s*(%|٪|بالمي?[اأ]?[ءئه]*|بالمايه|في الميه|percent|pct|فیصد|ريالات|ريال|ریال|ر\.?\s?س\.?|sar|sr|riyals?)?\s*(?:off|خصم|discount|رعایت)?$/.exec(w); if (!m) return null;
    var pc = m[2] && !/ري|ری|ر\.?\s?س|^s|^riy/.test(m[2]), v = +m[1]; if (!m[2] && !/sar|sr|ر\.?\s?س/.test(w)) return { bare: v }; return pc ? { pct: v } : { sar: v };
  }
  /** What a note beside a product says about its own shipping, packaging or cost: {f, x} (times), {f, v} (an amount), {f, add}; null when it says none of them clearly. */
  function noteOf(t) {
    var w = ' ' + DK.norm(DK.latinDigits(String(t || '')).replace(/(\d)[.٫](\d)/g, '$1qz$2').replace(/[%٪]/g, ' pct ').replace(/\+/g, ' plus ').replace(/ر\.? ?س\.?|﷼/g, ' sar ')).replace(/(\d)qz(\d)/g, '$1.$2').replace(/[^0-9a-z.%\u0600-\u06ff+×]+/g, ' ') + ' ', f = / (?:ال|ل|لل)?(?:شحن|توصيل)\S* | (?:shipping|delivery|freight|postage) | شپنگ /.test(w) ? 'ship' : / (?:ال|لل)?(?:تغليف|تعبيه|تعبئه|علبه)\S* | (?:packaging|packing|box) | پیکنگ /.test(w) ? 'pack' : null, m;
    if (!f || / (?:غير|ليس|ليست|مو|مش|بدون|لا|لو|اذا|احيانا|not|no|if|sometimes|without) /.test(w)) return null; var X = [[/ (?:مضاعف|ضعف|الضعف|دبل|double|doubled|twice)\S* | (?:x|×) ?2 | ?2 ?(?:x|×) | مرتين /, 2], [/ (?:ضعفين|ثلاثه اضعاف|ثلاث اضعاف|3 اضعاف|triple|three times) | (?:x|×) ?3 | ?3 ?(?:x|×) /, 3]];
    var n = w.match(/\d+(?:\.\d+)?/g) || [], x = X.filter(function (k) { return k[0].test(w); }); if (x.length === 1 && n.filter(function (k) { return k !== '2' && k !== '3'; }).length === 0) return { f: f, x: x[0][1] }; if (x.length || n.length !== 1 || / pct |بالم/.test(w)) return null;
    m = +n[0]; if (/ (?:زياده|اضافي\S*|اضافه|زايد|extra|more|additional|plus) |\+/.test(w)) return { f: f, add: m }; return m >= 0 && / (?:ريال\S*|ر\.?س|sar|sr|riyals?) | (?:شحن|تغليف|توصيل)\S* (?:ها |ه )?(?:ب|بـ)?\d| (?:shipping|packaging|delivery)(?: is| costs?)? \d/.test(w) ? { f: f, v: m } : null;
  }
  var ORDER = ['name', 'price', 'cost', 'orders'];
  var TOTAL = /^(ال)?(اجمالي|مجموع|متوسط|معدل)( كلي| الكلي| عام| العام)?$|^(average|avg|mean|اوسط)$|^(grand |sub ?)?totals?$|^sum$|^(کل|مجموعی|ٹوٹل)$/;
  function str(c) { return c === null || c === undefined ? '' : typeof c === 'number' ? String(+c.toPrecision(12)) : String(c).trim(); }
  function fieldOf(h) { var w = DK.norm(String(h === null || h === undefined ? '' : h).replace(/[_\-–—]+/g, ' ')).replace(/ +/g, ' ').trim(); if (!w) return null; if (/[%٪]/.test(h) && /خصم|تخفيض|discount|رعایت/.test(w)) return 'disc'; for (var i = 0; i < HEAD.length; i++) if (HEAD[i][1].test(w)) return HEAD[i][0]; return null; }

  /** «عسل سدر: السعر 90، التكلفة 45، نبيع 20 بالشهر», a product to a line in words: made into a table with headings, or null when the lines are no such thing. */
  var SAY = [['السعر', /(?:^|[\s،,:(])(?:و)?(?:(?:ال)?سعر(?:ه|ها)?(?: البيع)?|(?:ن|ا|أ)بيع(?:ه|ها) بـ?|بسعر|price|sells? (?:for|at)|sold (?:for|at))\s*:?\s*(?:هو|ب|بـ|is|=)?\s*([\d.,٫٬]+)/i], ['التكلفة', /(?:^|[\s،,:(])(?:و)?(?:(?:ال)?تكلف(?:ة|ه|ته|تها)|(?:ي|ت)كلف(?:ني|نا)|كلفته|كلفتها|costs?(?: me)?)\s*:?\s*(?:هي|ب|بـ|is|=)?\s*([\d.,٫٬]+)/i],
    ['المباع', /(?:^|[\s،,:(])(?:و)?(?:(?:ن|ا|أ)بيع(?: منه| منها)?|بعت|بعنا|(?:ال)?مباع|(?:ال)?مبيعات(?:ه|ها)?|(?:ال)?طلبات(?:ه|ها)?|i sell|we sell|sold|orders?|sales)\s*:?\s*(?:حوالي|تقريبا|about|=)?\s*(\d[\d,]*)(?!\d|\s*(?:ريال|ر\.?س|sar))|(\d[\d,]*)\s*(?:قطعة|قطع|حبة|حبات|طلب|طلبات|pcs|pieces|orders|units)?\s*(?:a|per|كل|في|بال|في ال)\s?(?:ال)?(?:month|week|day|شهر|[أا]سبوع|يوم)/i]];
  function labelled(lines) {
    lines = lines.filter(function (l) { return /\d/.test(DK.latinDigits(l).replace(/^\s*\d+\s*[-.)]/, '')); }).filter(function (l, i, a) { return !(i === 0 && a.length > 1 && /:\s*$/.test(l)); }); if (!lines.length) return null;
    var span = {}, rows = lines.map(function (l) {
      var t = DK.latinDigits(l), v = SAY.map(function (x) { var m = x[1].exec(t); return m ? [m.index, (m[1] || m[2]).replace(/[.,،]+$/, '')] : null; }); if (!v[0] || !v[1]) return null;
      var end = Math.min.apply(null, v.filter(Boolean).map(function (x) { return x[0]; })), nm = l.slice(0, end).replace(/^[\s\-•*\d٠-٩.)]+(?=\p{L})/u, '').replace(/(?:[\s:،,(\-–]|(?:^|[\s,:])(?:i|we|it|and)(?=[\s:،,]*$))+$/i, ''); if (!nm) return null;
      if (v[2]) { var after = t.slice(v[2][0]), w = /(?:يومي|باليوم|في اليوم|كل يوم|a day|per day|daily)/.test(after) ? 'في اليوم' : /(?:[اأ]سبوع|week)/i.test(after) ? 'في الأسبوع' : /(?:شهر|month)/i.test(after) ? 'في الشهر' : ''; span[w] = 1; }
      return [nm, v[0][1], v[1][1], v[2] ? v[2][1] : ''];
    });
    var ok = rows.filter(Boolean), sp = Object.keys(span); if (!ok.length || ok.length < lines.length * 0.6 || sp.length > 1) return null;
    return [['المنتج', 'السعر', 'التكلفة', 'المباع' + (sp[0] ? ' ' + sp[0] : '')]].concat(lines.map(function (l, i) { return rows[i] || [l]; }));
  }
  /** Splits pasted text into rows: tabs (a sheet), else semicolons, else commas; quoted cells kept whole. */
  function cells(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'), has = function (d) { return lines.some(function (l) { return l.indexOf(d) >= 0; }); };
    var full = lines.filter(function (l) { return l.trim(); }), lab = has('\t') || has('|') || has(';') ? null : labelled(full); if (lab) return lab;
    var d = has('\t') ? '\t' : has(';') ? ';' : has('|') ? '|' : ',', dash = / [-–—] /;
    if (d === ',' && full.length > 1 && full.every(function (l) { return l.split(dash).length > 2 && l.split(dash).length === full[0].split(dash).length; })) return lines.map(function (l) { return l.split(dash); });
    return lines.map(function (l) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch; }
      out.push(cur); return out;
    });
  }

  var ONE = /^(حبه|قطعه|واحده|واحد|كوكيز|كعكه|قرص|وحده|piece|pc|pcs|each|one|unit|item|cookie|پیس|عدد)$/, FREE = /^(مجان|مجانا|مجاني|مجانيه|بالمجان|هديه|هديه مجانيه|بدون مقابل|بلا مقابل|free|gift|free gift|complimentary|مفت)$/;
  var SAME = [/^(قطعه|قطع|pieces?|pcs?)$/, /^(حبه|حبات|حبوب)$/, /^(زوج|ازواج|pairs?)$/, /^(قرص|اقراص)$/, /^(كيس|اكياس|bags?)$/, /^(علبه|علب|cans?|box|boxes)$/, /^(كرتون|كرتونه|كراتين|cartons?)$/, /^(رول|رولات|لفه|لفات|rolls?)$/, /^(متر|امتار|met(?:er|re)s?)$/, /^(عبوه|عبوات|packs?)$/, /^(كوب|اكواب|cups?)$/, /^(ظرف|اظرف|sachets?)$/];
  function alike(a, b) { a = a.replace(/^ال/, ''); return a === b || a === b + 's' || a + 's' === b || SAME.some(function (x) { return x.test(a) && x.test(b); }); }
  /** «0.40 للقرص» and a name with «24 قرص»: {one, n, pack}, or null when the name does not count that very thing. */
  function unitOf(t, name) {
    var ea = /^\s*([\d.,٫]+)\s*(?:ر\.?\s?س\.?|ريال|sar|sr)?\s*(?:each|apiece|ea\.?)\s*$/i.exec(DK.latinDigits(String(t || ''))), m = ea ? [ea[0], ea[1], 'each'] : /^\s*([\d.,٫]+)\s*(?:ر\.?\s?س\.?|ريال|sar|sr)?\s*(?:لل|\/|per\s+|each\s+|ل(?:كل\s+))\s*(\p{L}+)\s*$/iu.exec(DK.latinDigits(String(t || ''))); if (!m) return null;
    var one = +m[1].replace('٫', '.'), w = DK.norm(m[2]).replace(/^ال/, ''), nm = DK.norm(DK.latinDigits(name)), got = []; if (!(one > 0) || w.length < 2) return null;
    nm.replace(/(\d+)\s*(\p{L}+)/gu, function (_, n, u) { if (alike(u, w)) got.push(+n); return _; });
    if (!got.length && /^(حبه|قطعه|واحده|واحد|وحده|piece|pc|pcs|each|one|unit|item|پیس|عدد)$/.test(w)) { var cn = []; nm.replace(/(\d+)\s*(ب|ل|for|pcs?|pieces?|قطع|قطعه|حبات|حبه|كوكيز|cookies)(?![a-z\u0621-\u064a])/g, function (_, n) { cn.push(+n); return _; }); if (cn.length === 1) got.push(cn[0]); }
    // «دزينة كوكيز» at «1.60 للحبة»: twelve of them, when the name counts nothing itself
    if (!got.length && ONE.test(w) && !/\d/.test(nm)) { var dz = (' ' + nm + ' ').match(/ (?:(نص|نصف|half)(?: a)? )?(?:ال)?(?:درزن|دزينه|دستا?ه|dozen|درجن) /g); if (dz && dz.length === 1) got.push(/ (نص|نصف|half) /.test(dz[0].replace(/ a /, ' a  ')) ? 6 : 12); }
    return got.length === 1 && got[0] > 1 ? { one: one, n: got[0], pack: Math.round(one * got[0] * 100) / 100 } : null;
  }
  /** «علبة كوكيز 6 حبات»: how many pieces the name itself holds, or null. */
  function countIn(name) { var got = []; DK.norm(DK.latinDigits(name)).replace(/(\d+)\s*(حبات|حبه|قطع|قطعه|علب|علبه|اكياس|كيس|كبسول\S*|قرص|اقراص|كوكيز|pcs?|pieces?|cookies|units?|pack|پیس|عدد)(?![a-z\u0621-\u064a])/g, function (_, n) { got.push(+n); return _; }); return got.length === 1 && got[0] > 1 ? got[0] : null; }
  function h0(h) { return DK.norm(String(h || '')).trim(); }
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
    var HR = hi >= 0 ? R[hi].c : [], R0 = R;
    if (hi >= 0) { res.header = true; hf.forEach(function (f, k) { if (f && f !== 'skip' && map[f] === undefined) { map[f] = k; res.heads[f] = R[hi].c[k]; } }); R = R.slice(hi + 1); }
    if (hi > 0) { var ab = rows.slice(0, R0[hi].at - 1).map(function (r) { return r.map(str).filter(Boolean).join(' '); }).filter(Boolean).join(' '); res.title = ab; res.titleSpan = titleSpan(ab); }
    if (hi < 0) ORDER.forEach(function (f, k) { if (k < R[0].c.length) map[f] = k; });
    // a heading in another language over the only column of words left is the product's name
    if (hi >= 0 && map.name === undefined && map.sku === undefined) { var wk = HR.map(function (h, k) { return k; }).filter(function (k) { return h0(HR[k]) && hf[k] === null && R.some(function (r) { return r.c[k]; }) && R.every(function (r) { return !r.c[k] || DK.readings(r.c[k]).text; }); }); if (wk.length === 1) { map.name = wk[0]; res.heads.name = HR[wk[0]]; } }
    // «أكتوبر، نوفمبر، ديسمبر»: a column for each month, added up
    if (hi >= 0 && ['orders', 'sales?', 'qty?'].every(function (f) { return map[f] === undefined; })) {
      var mk = HR.map(function (h, k) { return k; }).filter(function (k) { var w = DK.norm(DK.latinDigits(HR[k])).replace(/\d+/g, ' ').replace(/ +/g, ' ').trim(); return hf[k] === null && w && w.split(' ').length === 1 && MONTHS.some(function (re) { return re.test(' ' + w + ' '); }); }), wkly = false;
      if (!mk.length) { mk = HR.map(function (h, k) { return k; }).filter(function (k) { return (hf[k] === null || hf[k] === 'orders') && /^(?:(?:ال)?اسبوع (?:\d|(?:ال)?(?:اول|ثاني|ثالث|رابع|خامس))|week ?\d|w ?\d|wk ?\d)$/.test(DK.norm(DK.latinDigits(HR[k])).trim()); }); wkly = mk.length > 1; }
      if (mk.length > 1) { var sumAt = HR.length; map['sales?'] = sumAt; res.heads['sales?'] = mk.map(function (k) { return HR[k]; }).join(' + '); res.monthCols = mk; res.weekly = wkly; if (wkly) picks = Object.assign({ 'sales?': 'units' }, picks); R.forEach(function (r) { var v = mk.map(function (k) { return DK.latinDigits(r.c[k] || '0').replace(/[,٬](?=\d{3})/g, ''); }); r.c[sumAt] = v.every(function (x) { return /^\d+(\.\d+)?$/.test(x.trim()); }) ? str(v.reduce(function (s, x) { return s + +x; }, 0)) : v.filter(function (x) { return !/^\d+(\.\d+)?$/.test(x.trim()); })[0]; }); }
    }
    if (map.name === undefined && map.sku !== undefined) map.name = map.sku;
    // «شحن مجاني: نعم» is an answer, not an amount: a column of yes and no is never added up
    if (hi >= 0) {
      var word = function (k) { var c = R.map(function (r) { return DK.norm(r.c[k] || '').trim() || (r.c[k] || ''); }).filter(Boolean); return c.length > 0 && c.every(function (x) { return YN.test(x); }); };
      if (map['free?'] !== undefined && !word(map['free?'])) { if (map.ship === undefined && R.some(function (r) { return r.c[map['free?']] && !DK.readings(r.c[map['free?']]).text; })) { map.ship = map['free?']; res.heads.ship = res.heads['free?']; } delete map['free?']; }
      ['ship', 'pack', 'ads', 'ret', 'comm', 'disc', 'sale', 'cut'].forEach(function (f) { if (map[f] === undefined || !word(map[f])) return; if (f === 'ship' && map['free?'] === undefined && /يدفع|علي|حساب|شامل|includ/.test(DK.norm(res.heads.ship))) { map['free?'] = map.ship; res.heads['free?'] = res.heads.ship; } delete map[f]; });
      if (map.uom !== undefined && R.some(function (r) { return r.c[map.uom] && !DK.readings(r.c[map.uom]).text; })) delete map.uom;
      if (map['free?'] !== undefined && map.ship === undefined) { var fq = R.map(function (r) { return DK.norm(r.c[map['free?']] || '').trim() || (r.c[map['free?']] || ''); }); res.freeCol = fq.map(function (x) { return x ? YES.test(x) : null; }); R.forEach(function (r, i) { r.fr = res.freeCol[i]; }); if (res.freeCol.indexOf(true) >= 0 && res.freeCol.indexOf(false) >= 0 && !picks['free?']) res.asks.push({ key: 'free?', head: res.heads['free?'] }); }
    }
    // «السعر الأصلي» alone is the price; beside a price it is only what stood before the discount
    if (map.price === undefined && map.list !== undefined) { map.price = map.list; res.heads.price = res.heads.list; }
    // a quantity may be what was sold or what is on the shelf; «sales» may be pieces or riyals
    if (map.orders === undefined && map['sales?'] !== undefined) { if (!picks['sales?']) res.asks.push({ key: 'sales?', head: res.heads['sales?'] }); map.orders = map['sales?']; }
    else if (map.orders === undefined && map['qty?'] !== undefined) { if (!picks['qty?']) res.asks.push({ key: 'qty?', head: res.heads['qty?'] }); else if (picks['qty?'] === 'orders') map.orders = map['qty?']; }
    if (map.orders !== undefined && res.heads.orders === undefined) res.heads.orders = res.heads[map.orders === map['sales?'] ? 'sales?' : 'qty?'];
    // «السعر في الفرع» and «السعر في التطبيق»: which one is worked out is the seller's word
    if (hi >= 0 && map.sale === undefined && map.list === undefined) { var pcs = HR.map(function (h, k) { return k; }).filter(function (k) { return hf[k] === 'price' && R.some(function (r) { return r.c[k]; }); }); if (pcs.length > 1 && pcs.length < 5) { var pk0 = picks['price?']; if (pcs.indexOf(+pk0) >= 0 && pk0 !== undefined) { map.price = +pk0; res.heads.price = HR[+pk0]; } else res.asks.push({ key: 'price?', heads: pcs.map(function (k) { return [k, HR[k]]; }) }); } }
    if (map.price === undefined && map.sale !== undefined) { map.price = map.sale; res.heads.price = res.heads.sale; delete map.sale; }
    if (map.cut !== undefined && (map.sale !== undefined || map.disc !== undefined)) delete map.cut;
    if (map.disc !== undefined && map.sale !== undefined) delete map.disc; // the price after it is written: the percent adds nothing
    if (hi >= 0) { var on = {}; Object.keys(map).forEach(function (f) { if (KIND[f] || f === 'inpack' || f === 'uom' || f === 'free?' && map.ship === undefined || f === 'name' || f === 'list' || f === 'status' || f === 'variant' || f === 'cut' || f === 'note') on[map[f]] = 1; }); if (map['sales?'] !== undefined) on[map['sales?']] = 1; if (map['qty?'] !== undefined && !picks['qty?'] && (map.orders === undefined || map.orders === map['qty?'])) on[map['qty?']] = 1;
      (res.monthCols || []).forEach(function (k) { on[k] = 1; });
      if (map.sku !== undefined && map.variant === undefined && R.some(function (r) { return !r.c[map.name] && r.c[map.sku]; })) on[map.sku] = 1;
      if (res.asks.some(function (a) { return a.key === 'price?'; })) hf.forEach(function (f, k) { if (f === 'price') on[k] = 1; });
      res.unused = HR.filter(function (h, k) { return h && !on[k]; }); }
    // what the sales brought in, beside how many were sold, gives the price of one
    if (map.price === undefined && map.rev !== undefined) { if (map['qty?'] !== undefined && map.orders === undefined) { map.orders = map['qty?']; res.heads.orders = res.heads['qty?']; res.asks = res.asks.filter(function (a) { return a.key !== 'qty?'; }); } if (map.orders !== undefined && map.orders !== map['sales?']) { map.price = map.rev; res.heads.price = res.heads.rev; res.fromRev = true; if (res.unused) res.unused = res.unused.filter(function (h) { return h !== res.heads.rev && h !== res.heads.orders; }); } }
    // «سعر الكرتون» beside «سعر البيع»: what is bought by the carton is the cost
    if (hi >= 0 && map.cost === undefined) { var bk = HR.map(function (h, k) { return k; }).filter(function (k) { return hf[k] === 'price' && R.some(function (r) { return r.c[k]; }); }), bt = bk.filter(function (k) { return / (?:ال)?(?:كرتون|كرتونه|صندوق|شوال|طرد|درزن|دزينه|دفعه|مصنع|موزع|مورد)|\b(?:carton|case|bulk|dozen|batch|supplier|factory)\b/.test(' ' + DK.norm(HR[k])); }); if (bt.length === 1 && bk.length > 1) { map.cost = bt[0]; res.heads.cost = HR[bt[0]]; var oth = bk.filter(function (k) { return k !== bt[0]; }); if (oth.length === 1) { map.price = oth[0]; res.heads.price = HR[oth[0]]; res.asks = res.asks.filter(function (a) { return a.key !== 'price?'; }); } res.unused = (res.unused || []).filter(function (h) { return h !== HR[bt[0]]; }); } }
    var need = ['name', 'price', 'cost'].filter(function (f) { return map[f] === undefined; }); if (need.length) { res.need = need; return res; }
    if (hi >= 0) R = R.filter(function (r) { return !(r.c[map.price] === HR[map.price] && r.c[map.cost] === HR[map.cost]); }); // the headings again, over a second table
    R = R.filter(function (r) { var nm = r.c[map.name] || '', w = r.c.filter(function (c) { return /\p{L}/u.test(c); }); if (TOTAL.test(DK.norm(nm).trim()) || w.length === 1 && TOTAL.test(DK.norm(w[0]).trim())) { res.out.push({ row: r.at, why: 'total', name: nm || w[0] }); return false; } return true; });
    // «Cost (USD)» beside a price in riyals: each amount is turned into riyals before anything else is read
    var CU = {}; Object.keys(KIND).concat('list').forEach(function (f) {
      if (map[f] === undefined || (KIND[f] || 'money') !== 'money') return; var hc = curOf(res.heads[f]); CU[f] = R.map(function (q) { var t = q.c[map[f]] || '', c = t && curOf(t); if (c && c[0] !== 'SAR') q.c[map[f]] = shortSigns(t, true).replace(/[^\d.,٫٬٠-٩۰-۹()\-−–]/g, ''); return c || (t ? hc : null); });
    });
    res.approx = [];
    if (map.orders !== undefined && map.orders !== map['sales?']) R.forEach(function (q) {
      var t = q.c[map.orders]; if (!t || !DK.readings(t).text && !/[~≈]/.test(t)) return; var w = DK.latinDigits(t).trim(), v = null, m;
      if (/^(?:لا شي[ءئ]*|لم (?:يبع|تبع|يُبع|أبع|ابع).*|ولا (?:قطعة|قطعه|واحدة|حبة|طلب)|صفر|none|nothing|zero|no sales|کچھ نہیں)$/i.test(w)) v = 0;
      else if ((m = /^(\d+)\s*(?:-|–|—|إلى|الى|to|\/)\s*(\d+)(?:\s*[\p{L} ]*)?$/u.exec(w)) && +m[2] > +m[1]) v = (+m[1] + +m[2]) / 2; else if ((m = /^(?:~|≈|حوالي|حوالى|تقريبا|تقريباً|نحو|about|approx\.?|around|تقریباً)?\s*(\d[\d,]*)\s*(?:قطع|قطعة|قطعه|حبات|حبة|حبه|طلبات|طلب|pcs|pieces|orders|units|sold|پیس|آرڈر)?\s*(?:تقريبا|تقريباً|approx\.?|about)?$/i.exec(w))) v = +m[1].replace(/,/g, '');
      if (v === null) return; if (v !== 0 && !/^\d+$/.test(w)) res.approx.push({ name: q.c[map.name] || '', raw: t, v: v }); q.c[map.orders] = String(v);
    });
    // «264 الكرتون (12 حبة)»: what a carton, a dozen or a batch costs, shared among what is sold out of it
    res.packs = []; var hBulk = DK.norm(res.heads.cost || ''), bulk = / (?:ال)?(?:كرتون|كرتونه|صندوق|شوال|طرد|درزن|دزينه|دفعه|وصفه|خلطه|طبخه|عجنه|صينيه)|\b(?:carton|case|box|bulk|dozen|batch|recipe|tray)\b|کارٹن|درجن/.test(' ' + hBulk), num1 = function (t) { var m = /\d+(?:\.\d+)?/.exec(DK.latinDigits(String(t || '')).replace(/,(?=\d{3})/g, '')); return m ? +m[0] : null; };
    if (N) R.forEach(function (q) {
      var t = q.c[map.cost] || '', nm = q.c[map.name] || '', k = 'pk:' + q.at, u = map.uom === undefined ? '' : q.c[map.uom] || '', ip = map.inpack === undefined ? null : num1(q.c[map.inpack]), x = t && DK.readings(t).text ? N.packOf(t) : null; if (!t || unitOf(t, nm)) return;
      if (!x && !DK.readings(t).text && u) { x = N.packOf('1 ' + u); if (x) x = { total: null, n: x.n, word: x.word }; }
      if (!x && !DK.readings(t).text && ip > 1 && (bulk || picks['inpack?'] === 'pack')) x = { total: null, n: ip, word: '' }; if (!x && !DK.readings(t).text && ip > 1 && !bulk && !picks['inpack?']) { if (!res.asks.some(function (a) { return a.key === 'inpack?'; })) res.asks.push({ key: 'inpack?', head: res.heads.cost, raw: t, n: ip, name: nm }); return; }
      if (!x) return; if (!x.n && ip > 0) x.n = ip; if (x.total !== null) q.c[map.cost] = String(x.total);
      // sold as a box of six out of a carton of twelve: two of them come out of it
      var own = countIn(nm), out = +picks[k] > 0 ? +picks[k] : x.n ? own > 1 && x.n > own && x.n % own === 0 ? x.n / own : own === x.n ? 1 : x.n : 0; res.packs.push({ key: k, name: nm, raw: t + (x.total === null && u ? ' / ' + u : ''), word: x.word, of: x.n, n: out }); q.pk = out || -1;
    });
    // «نسبة التكلفة 35%»: the cost is that share of the price
    var pcCost = R.map(function (q) { return DK.readings(q.c[map.cost] || ''); }), costPct = R.some(function (q, k) { return pcCost[k].pct; }) && R.every(function (q, k) { return !q.c[map.cost] || pcCost[k].pct; });
    if (costPct) { res.costPct = true; R.forEach(function (q) { q.c[map.cost] = String(q.c[map.cost] || '').replace(/[%٪]/g, '').trim(); }); }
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
    if (res.fromRev) V.price = V.price.map(function (v, k) { return v === null ? null : V.orders[k] > 0 ? v / V.orders[k] : null; });
    // returns written as whole numbers beside what was sold are pieces or a percent: read wrong, 4 of 15 would count as 4%
    if (V.ret && V.orders && !/[%٪]/.test(res.heads.ret || '') && !RATE.test(DK.norm(res.heads.ret || '')) && !col('ret').some(function (x) { return DK.readings(x).pct; }) && V.ret.every(function (v) { return v === null || v === Math.floor(v); }) && V.ret.some(function (v) { return v > 0; })) {
      if (picks['ret?'] === 'count') { res.retCount = true; V.ret = V.ret.map(function (v, k) { var o = V.orders[k]; return v === null ? null : v === 0 ? 0 : o >= v && o > 0 ? v / o * 100 : 1e6; }); }
      else if (picks['ret?'] !== 'pct') { var kr = V.ret.findIndex(function (v) { return v > 0; }); res.asks.push({ key: 'ret?', head: res.heads.ret, raw: col('ret')[kr], name: map.name === undefined ? '' : R[kr].c[map.name] || '', of: V.orders[kr] }); }
    }
    // «0.40 للقرص» beside a name that says 24 قرص: the price of one, offered as the cost of the pack
    res.units = []; if (V.cost) col('cost').forEach(function (t, k) { var u = unitOf(t, R[k].c[map.name] || ''); if (!u) return; var p = picks['unit:' + R[k].at]; if (p !== 'whole') { V.cost[k] = u.pack; R[k].c[map.cost] = String(u.pack); } else { V.cost[k] = u.one; R[k].c[map.cost] = String(u.one); } res.units.push({ key: 'unit:' + R[k].at, name: R[k].c[map.name], raw: t, one: u.one, n: u.n, pack: u.pack, on: p !== 'whole' }); });
    res.fx = []; Object.keys(CU).forEach(function (f) {
      CU[f].forEach(function (c, k) { if (!c || c[0] === 'SAR') return; var x = res.fx.filter(function (y) { return y.cur === c[0]; })[0]; if (!x) { x = { cur: c[0], rate: +picks['fx:' + c[0]] > 0 ? +picks['fx:' + c[0]] : c[2] || null, given: !!c[2], f: [] }; res.fx.push(x); } if (x.f.indexOf(f) < 0) x.f.push(f); if (V[f] && V[f][k] !== null && x.rate) V[f][k] = Math.round(V[f][k] * x.rate * 1e8) / 1e8; });
    });
    res.fx.forEach(function (x) { if (!x.rate) res.asks.push({ key: 'fx:' + x.cur, cur: x.cur, f: x.f, input: true }); });
    if (res.monthCols) res.span = res.weekly ? res.monthCols.length * 7 * 12 / 365 : res.monthCols.length; else if (map.orders !== undefined && map.orders !== map['qty?']) res.span = titleSpan(res.heads.orders) || (/(^|\D)20\d\d(\D|$)/.test(DK.latinDigits(res.heads.orders)) ? 12 : null); else if (picks['qty?'] === 'orders') res.span = titleSpan(res.heads['qty?']);
    if (!res.span && map.orders !== undefined && res.titleSpan) { res.span = res.titleSpan; res.spanFrom = res.title; }
    res.packs.forEach(function (x) { var i = R.findIndex(function (q) { return 'pk:' + q.at === x.key; }); if (V.cost[i] !== null) { x.total = V.cost[i]; V.cost[i] = x.n ? V.cost[i] / x.n : null; x.one = V.cost[i]; } });
    var hCost = DK.norm(res.heads.cost || ''); res.exVat = EXVAT.test(hCost); res.priceEx = EXVAT.test(DK.norm(res.heads[map.sale !== undefined ? 'sale' : 'price'] || ''));
    // «إجمالي التكلفة» beside a count is what all the pieces cost; «تكلفة الدرزن» is what twelve cost
    if (V.cost && V.orders && /اجمالي|مجموع|total|کل /.test(hCost)) { if (!picks['cost?']) { var kc = V.cost.findIndex(function (v, k) { return v > 0 && V.orders[k] > 0; }); if (kc >= 0) res.asks.push({ key: 'cost?', head: res.heads.cost, raw: R[kc].c[map.cost], name: R[kc].c[map.name] || '', of: V.orders[kc] }); } else if (picks['cost?'] === 'all') V.cost = V.cost.map(function (v, k) { return v === null ? null : V.orders[k] > 0 ? v / V.orders[k] : v === 0 ? 0 : null; }); }
    var bx = V.cost && / (?:ال)?(?:درزن|دزينه)|dozen|درجن/.test(' ' + hCost) ? 12 : V.cost && / (?:ال)?(?:كرتون|كرتونه|صندوق|شوال|طرد)|\b(?:carton|case|box|bulk)\b|کارٹن| (?:ال)?(?:دفعه|وصفه|خلطه|طبخه|عجنه|صينيه)|\b(?:batch|recipe|tray)\b/.test(' ' + hCost) ? -1 : 0; if (res.packs.length) { if (bx && R.every(function (q, k) { return q.pk || V.cost[k] === null; })) bx = 0; else if (!bx) bx = 0; }
    if (bx) { var bn = +picks['box'] > 0 ? +picks['box'] : bx > 0 ? bx : 0; if (!bn) res.asks.push({ key: 'box', head: res.heads.cost, input: true }); else { res.box = { n: bn, head: res.heads.cost }; V.cost = V.cost.map(function (v, k) { return v === null || R[k].pk ? v : v / bn; }); } }
    if (map.disc !== undefined && !picks.disc && V.disc.some(function (v) { return v > 0; })) { var kd = V.disc.findIndex(function (v) { return v > 0; }); res.asks.push({ key: 'disc', head: res.heads.price || '', raw: V.price[kd], pct: V.disc[kd] }); }
    // «الخصم» in its own words beside each product: a percent, riyals, or a bare number that is asked about once
    var CT = map.cut === undefined ? null : R.map(function (r) { return cutOf(r.c[map.cut]); });
    if (CT) {
      var cb = CT.findIndex(function (c) { return c && c.bare !== undefined; }), any = CT.findIndex(function (c) { return c && !c.none; });
      if (cb >= 0 && !picks['cut?']) res.asks.push({ key: 'cut?', head: res.heads.cut, raw: R[cb].c[map.cut], v: CT[cb].bare });
      if (any >= 0 && !picks.disc) res.asks.push({ key: 'disc', head: res.heads.price || '', raw: R[any].c[map.price] || '', cut: R[any].c[map.cut] });
    }
    if (res.asks.length) return res;
    res.notes = []; res.noted = []; res.cutBad = []; res.zero = []; res.odd = []; res.off = []; res.offItems = []; var above = '';
    var asMoney = map.orders !== undefined && map.orders === map['sales?'] && picks['sales?'] === 'money';
    R.forEach(function (r, k) {
      var g = function (f) { return V[f] ? V[f][k] : null; }, name = r.c[map.name] || '', bad = null, free = FREE.test(DK.norm(r.c[map.price] || '').trim()), it = { row: r.at, name: name };
      F.forEach(function (f) { var raw = r.c[map[f]] || '', d = DK.readings(raw); if (bad || free && f === 'price' || f === 'orders' && g(f) < 0) return; if (d.text && !d.empty && f === 'orders') res.unsaid = true; else if (d.text && !d.empty) bad = { why: 'text', f: f, raw: raw }; else if (g(f) !== null && g(f) < 0) bad = { why: 'neg', f: f, raw: raw }; else if (KIND[f] === 'pct' && g(f) > 100) bad = { why: 'pct', f: f, raw: raw }; else if (KIND[f] !== 'pct' && d.pct) bad = { why: 'text', f: f, raw: raw }; });
      if (!name && g('price') === null && !free) return; // a stray note beside the table holds no product
      // a store writes the name once and leaves it empty beside the other sizes and colours
      var kind = map.variant !== undefined ? r.c[map.variant] || '' : ''; if (name) above = name; if (!name && kind && above) name = above;
      it.name = name ? name + (kind && DK.norm(kind) !== DK.norm(name) ? ' · ' + kind : '') : (map.sku !== undefined && r.c[map.sku]) || '#' + r.at;
      if (bad) { res.out.push({ row: r.at, why: bad.why, f: bad.f, raw: bad.raw, name: it.name }); return; }
      it.price = free ? 0 : g('price'); if (free) it.free = true; it.list = null; if (g('sale') > 0 && (!it.price || g('sale') < it.price)) { it.list = it.price; it.price = g('sale'); } else if (g('sale') > it.price) res.odd.push({ name: it.name, price: it.price, sale: g('sale') });
      if (picks.disc === 'before' && g('disc') > 0 && g('disc') < 100 && it.price > 0) { it.list = it.price; it.price = Math.round(it.price * (100 - g('disc'))) / 100; }
      if (CT) {
        var ct = CT[k], less = !ct || ct.none ? 0 : ct.pct !== undefined ? it.price * ct.pct / 100 : ct.sar !== undefined ? ct.sar : picks['cut?'] === 'sar' ? ct.bare : it.price * (ct.bare < 1 ? ct.bare * 100 : ct.bare) / 100;
        if (!ct || less >= it.price && less > 0) res.cutBad.push(it.name + ': ' + r.c[map.cut]); else if (less > 0 && picks.disc === 'before') { it.list = it.price; it.price = Math.round((it.price - less) * 100) / 100; }
      }
      var gone = map.status !== undefined && OFF.test(DK.norm(r.c[map.status] || '')); if (gone) { res.off.push(it.name); gone = picks.off !== 'count'; }
      if (!(it.price > 0) && !free) { if (gone) return; res.out.push({ row: r.at, why: 'price', name: it.name }); return; }
      it.cost = g('cost') > 0 ? res.costPct ? Math.round(it.price * g('cost') * 1e6) / 1e8 : g('cost') : null; if (g('cost') === 0) { res.zero.push(it.name); if (picks.zero === 'free') it.cost = 0; } if (it.cost && res.fx.some(function (x) { return x.f.indexOf('cost') >= 0; }) && +picks.land > 0) it.cost += +picks.land; it.orders = g('orders'); if (it.orders < 0) { it.back = -it.orders; it.orders = null; } // more came back than was sold: the piece is worked out, a month of it is not
      if (asMoney && it.orders !== null) it.orders = it.price > 0 ? it.orders / it.price : null;
      ['ship', 'pack', 'ads', 'ret', 'comm'].forEach(function (f) { if (g(f) !== null) it[f] = g(f); });
      if (r.fr === false && picks['free?'] === 'yes' && it.ship === undefined) it.ship = 0; // the customer pays the delivery of these
      ['ship', 'pack', 'cost'].forEach(function (f) { var v = picks['own:' + f + ':' + r.at]; if (v !== undefined && v !== '' && +v >= 0) { it[f] = +v; it.typed = true; } });
      if (gone) { res.offItems.push(it); return; }
      if (map.note !== undefined && r.c[map.note]) { var nt = noteOf(r.c[map.note]); if (!nt || it[nt.f] !== undefined) res.noted.push({ name: it.name, text: r.c[map.note] }); else { var nk = 'note:' + r.at; res.notes.push({ key: nk, name: it.name, text: r.c[map.note], rule: nt, on: picks[nk] !== 'off' }); if (picks[nk] !== 'off') it.rule = nt; } }
      res.items.push(it);
    });
    res.used = ['ship', 'pack', 'ads', 'ret', 'comm'].filter(function (f) { return V[f] !== undefined; });
    return res;
  }

  function ruled(u, base) { var v = +base[u.f] || 0; return u.x ? v * u.x : u.add !== undefined ? v + u.add : u.v; }
  /** A discount code of codeD percent, used in codeS percent of the orders: the share of the price that is paid on average, and the profit at a written price. */
  function paid(b) { return 1 - Math.min(Math.max(+b.codeD || 0, 0), 100) / 100 * Math.min(Math.max(+b.codeS || 0, 0), 100) / 100; }
  function profitOf(I, P, b) { var d = Math.min(+b.codeD || 0, 100) / 100, s = Math.min(+b.codeS || 0, 100) / 100; return !d || !s ? PL.profitAt(I, P) : (1 - s) * PL.profitAt(I, P) + s * PL.profitAt(I, P * (1 - d)); }
  /** The lowest written price that meets a target: found for the average price paid, then moved up if a minimum fee makes that fall short. */
  function written(I, p, t, b) { var k = paid(b); if (p === null || k === 1) return p; p = p / k; for (var i = 0; i < 40; i++) { var f = profitOf(I, p, b) - t * p * k; if (f >= -1e-9) break; p += -f * 1.05; } return p; }
  /** per: how many pieces an order holds on average. Shipping, packaging, ads, the fixed payment fee and the loss on a return are paid once an order, so
   *  each piece carries its share; a percent fee and a platform's minimum fee are paid on every piece. */
  function inputOf(it, base, per) {
    var I = {}; for (var k in base) I[k] = base[k];
    I.price = it.price * paid(base); I.product = (it.cost || 0) * (base.costVat || 1); I.orders = it.orders || 0;
    ['ship', 'pack', 'ads', 'ret'].forEach(function (f) { if (it[f] !== undefined) I[f] = it[f]; });
    if (it.rule) I[it.rule.f] = ruled(it.rule, base);
    if (base.adEach >= 0) I.ads = (+it.ads || 0) + base.adEach; // the month's advertising, shared by the month's orders
    if (it.comm !== undefined) { I.comm = it.comm; I.custom = true; }
    if (base.feeInc) ['comm', 'pay', 'payFixed'].forEach(function (f) { I[f] = (+I[f] || 0) / (1 + PL.VAT); }); // rates that already hold their VAT
    if (base.shipEx) I.ship = (+I.ship || 0) * (1 + PL.VAT); // written before VAT, as a platform's own delivery fee is
    if (per > 1) ['ship', 'pack', 'ads', 'payFixed', 'retLoss'].forEach(function (f) { I[f] = (+I[f] || 0) / per; }); return I;
  }
  /** Every product with the page's fees, worst month first, and what the whole list comes to. months: how many months the orders cover. */
  function run(items, base, months, per) {
    per = per > 1 ? per : 1;
    var div = months > 0 ? months : 1, rows = [], S = { month: 0, loss: 0, losers: 0, thin: 0, sales: 0, sold: 0, noCost: [], noCostMax: [], noOrders: [], back: [], fix: 0, reach: 0, regMonth: 0, regNoInv: 0, noInv: 0, orders: false }, t = (+base.target || 0) / 100;
    if (base.adMonth > 0) { var pcs = 0, B2 = {}; items.forEach(function (it) { pcs += (it.orders || 0) / div; }); if (pcs > 0) { for (var bk in base) B2[bk] = base[bk]; B2.adEach = base.adMonth / (pcs / per); base = B2; S.adEach = B2.adEach; } }
    items.forEach(function (it) {
      var J = {}; for (var k in it) J[k] = it[k]; if (base.priceVat > 1) { J.price *= base.priceVat; if (J.list) J.list *= base.priceVat; } J.orders = it.orders === null || it.orders === undefined ? null : it.orders / div;
      if (J.orders !== null) { S.sales += J.price * paid(base) * J.orders; S.orders = true; }
      if (J.cost === null) {
        // what it may cost before it loses: the profit falls evenly with the cost
        var C0 = inputOf(J, base, per), C1 = inputOf(J, base, per); C0.product = 0; C1.product = base.costVat || 1; var f0 = profitOf(C0, J.price, base), f1 = profitOf(C1, J.price, base);
        S.noCost.push(it.name); S.noCostMax.push({ name: it.name, max: f0 > 0 && f0 > f1 ? Math.floor(f0 / (f0 - f1) * 100 + 1e-6) / 100 : 0 }); return;
      }
      var I = inputOf(J, base, per), r = PL.run(I); if (paid(base) < 1) { r.perOrder = profitOf(I, J.price, base); r.perMonth = r.perOrder * (J.orders || 0); r.margin = J.price > 0 ? r.perOrder / (J.price * paid(base)) : 0; r.breakEven = written(I, r.breakEven, 0, base); r.targetPrice = written(I, r.targetPrice, t, base); }
      var x = { it: J, name: it.name, price: J.price, list: J.list, cost: J.cost, orders: J.orders, perOrder: r.perOrder, margin: r.margin, month: J.orders === null ? null : r.perMonth, breakEven: r.breakEven, targetPrice: r.targetPrice, maxAds: r.maxAds * per };
      x.state = r.perOrder < -0.005 ? 'loss' : r.margin < t - 1e-9 ? 'thin' : 'ok';
      if (x.state === 'loss') S.losers++; if (x.state === 'thin') S.thin++;
      if (J.orders === null) { if (it.back) S.back.push(it); else S.noOrders.push(it.name); }
      else {
        S.month += r.perMonth; S.sold += J.orders; if (x.state === 'loss') S.loss += r.perMonth;
        // prices are set in halalas, upward, so the raised price never falls short
        var up = function (p) { return p === null ? null : Math.ceil(p * 100 - 1e-6) / 100; }, be = up(r.breakEven), tp = up(r.targetPrice);
        if (x.state === 'loss' && be !== null) S.fix += (profitOf(I, be, base) - r.perOrder) * J.orders;
        if (x.state !== 'ok' && tp !== null && !it.free) S.reach += (profitOf(I, tp, base) - r.perOrder) * J.orders;
        if (!base.reg) { var K = inputOf(J, base, per); K.reg = true; S.regMonth += profitOf(K, J.price, base) * J.orders; K.product *= 1 + PL.VAT; S.regNoInv += profitOf(K, J.price, base) * J.orders; }
        else { var N = inputOf(J, base, per); N.product *= 1 + PL.VAT; S.noInv += profitOf(N, J.price, base) * J.orders; } // no tax invoice from the supplier: that VAT does not come back
      }
      rows.push(x);
    });
    var key = function (x) { return x.it.back ? -1e-9 : x.month === null ? Infinity : x.month; }; // net returns stand after the month's losses, before what earns
    rows.sort(function (a, b) { var p = key(a), q = key(b); return p === q ? a.perOrder - b.perOrder : p - q; });
    S.rows = rows; S.yearSales = S.sales * 12; S.fixed = +base.fixMonth || 0; S.left = S.month - S.fixed; S.vat = !base.reg && S.yearSales > PL.MANDATORY ? 'must' : !base.reg && S.yearSales > PL.VOLUNTARY ? 'may' : null;
    S.best = rows.length && rows[rows.length - 1].month > 0 ? rows.filter(function (x) { return x.month !== null; }).slice(-1)[0] : null;
    return S;
  }
  /** The same list, prices and orders on every platform preset: [{p, month}], best first. Only where orders are known and no column sets the rate. */
  function platforms(items, base, months, list, per) {
    if (items.some(function (i) { return i.comm !== undefined; })) return [];
    return list.filter(function (p) { return p.id !== 'own'; }).map(function (p) { var B = {}; for (var k in base) B[k] = base[k]; B.feeInc = false; B.preset = p; B.custom = false; B.comm = p.comm * 100; B.pay = p.pay * 100; B.payFixed = p.payFixed; return { p: p, month: run(items, B, months, per).month }; }).sort(function (a, b) { return b.month - a.month; });
  }
  /** Pasted text or a sheet's rows, made into one table: {rows, facts, …}. A table with headings stays as it is; notes and an export of order lines are made into one. */
  function open(src) {
    if (typeof src !== 'string') { var g0 = N && N.gather(src); return g0 || { rows: src }; }
    var rows = cells(src), t = read(rows, {}); if (!N) return { rows: rows }; var g = N.gather(rows); if (g) return g; var lab = !/[\t;|]/.test(src) && !!labelled(src.replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim(); })); if (t.header && !t.need && !lab) return { rows: rows };
    var nt = N.notes(src), k = t.need ? 0 : t.items.length; if (nt && nt.rows.length - 1 >= k && (t.header ? !/\t/.test(src) : true) && !(k && !t.out.length && !Object.keys(nt.facts).length && nt.unread.length)) return nt; return { rows: rows };
  }
  /** Two tables in one paste, an empty line between them, each with headings of its own. */
  function parts(src) {
    if (typeof src !== 'string') return [open(src)]; var b = src.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/).filter(function (x) { return x.trim(); });
    if (b.length > 1 && b.length < 6) { var h = b.map(function (x) { return headed(cells(x)); }), at = []; h.forEach(function (x, i) { if (x) at.push(i); }); if (at.length > 1) { var G = [], cur = ''; b.forEach(function (x, i) { if (h[i] && cur && at.indexOf(i) > 0) { G.push(cur); cur = ''; } cur += (cur ? '\n' : '') + x; }); G.push(cur); if (G.length > 1 && N && G.length < 4) { var o = G.map(open); if (combine(o, {}).joined) return o; } } }
    return [open(src)];
  }
  function headed(rows) { return rows.slice(0, 4).some(function (r) { var f = r.map(fieldOf), n = f.filter(function (x, k) { return x && x !== 'skip' && f.indexOf(x) === k; }).length; return n >= 2 && r.length > 1 && r.every(function (c) { return !str(c) || DK.readings(str(c)).text; }); }); }
  /** What was sold and what it costs, from two or three tables: one table, with the pairs that were matched by a like name and what found none. picks['j:<name>'] === 'no' parts a pair. */
  function combine(ps, picks) {
    var out = { rows: ps[0].rows, facts: {}, unread: [], near: [], lost: [], extra: [], joined: 0, from: ps }, no = {}; Object.keys(picks || {}).forEach(function (k) { if (/^j:/.test(k) && picks[k] === 'no') no[k.slice(2)] = 1; });
    ps.forEach(function (p) { Object.keys(p.facts || {}).forEach(function (k) { out.facts[k] = p.facts[k]; }); out.unread = out.unread.concat(p.unread || []); if (p.rows.some(function (r) { return r.filter(str).length === 1 && EXVAT.test(DK.norm(r.map(str).join(' '))); })) out.costEx = true; });
    ps.slice(1).forEach(function (p) { var j = N && N.join(out.rows, p.rows, no); if (!j) { out.apart = true; return; } out.rows = j.rows; out.near = out.near.concat(j.near); out.lost = j.lost; out.extra = out.extra.concat(j.extra); out.joined++; });
    return out;
  }
  var api = { open: open, parts: parts, combine: combine, paid: paid, read: read, cells: cells, run: run, platforms: platforms, fieldOf: fieldOf, spanOf: spanOf, titleSpan: titleSpan, cutOf: cutOf, noteOf: noteOf, ruled: ruled };
  if (N) N.use(api); if (node) module.exports = api; else root.ProfitList = api;
})(typeof window !== 'undefined' ? window : globalThis);
