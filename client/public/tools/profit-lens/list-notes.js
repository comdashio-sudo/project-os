/* Profit Lens, what stands around a clean table (31 Dec 2026, quality's sets 7 to 9): a seller's notes written as messages, a cost given for a carton or a
   batch, an export of order lines, and a supplier's list that is joined to the sales. Every reader here makes an ordinary table for list.js, which works it
   out by its own rules; nothing here calculates a profit, and a line that is not understood is handed back to be shown. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, DK = node ? require('./kit.js') : root.DK, LS = null;
  var str = function (c) { return c === null || c === undefined ? '' : typeof c === 'number' ? String(+c.toPrecision(12)) : String(c).trim(); }, r6 = function (x) { return Math.round(x * 1e6) / 1e6; };
  var BIDI = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, L = '(?![\\p{L}])';

  /* ---- numbers written in words ---- */
  var ONES = { 'واحد': 1, 'اثنين': 2, 'اثنان': 2, 'ثنين': 2, 'ثلاث': 3, 'ثلاثه': 3, 'تلاته': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'ثمان': 8, 'ثماني': 8, 'ثمانيه': 8, 'تمانيه': 8, 'تسع': 9, 'تسعه': 9, 'عشر': 10, 'عشره': 10,
    'احدعشر': 11, 'احدعش': 11, 'اثنعشر': 12, 'اثنعش': 12, 'ثلاثطعش': 13, 'ثلطعش': 13, 'اربعطعش': 14, 'خمسطعش': 15, 'خمستعش': 15, 'سطعش': 16, 'سبعطعش': 17, 'ثمنطعش': 18, 'تسعطعش': 19, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15, 'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19 };
  var TENS = { 'عشرين': 20, 'عشرون': 20, 'ثلاثين': 30, 'ثلاثون': 30, 'تلاتين': 30, 'اربعين': 40, 'اربعون': 40, 'خمسين': 50, 'خمسون': 50, 'ستين': 60, 'ستون': 60, 'سبعين': 70, 'سبعون': 70, 'ثمانين': 80, 'ثمانون': 80, 'تسعين': 90, 'تسعون': 90, 'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90,
    'ميه': 100, 'مييه': 100, 'مايه': 100, 'ماءه': 100, 'ميتين': 200, 'مييتين': 200, 'مايتين': 200, 'ثلاثميه': 300, 'ثلاثمايه': 300, 'ثلثميه': 300, 'اربعميه': 400, 'اربعمايه': 400, 'خمسميه': 500, 'خمسمايه': 500, 'ستميه': 600, 'ستمايه': 600, 'سبعميه': 700, 'سبعمايه': 700, 'ثمانميه': 800, 'ثمنميه': 800, 'ثمانمايه': 800, 'تسعميه': 900, 'تسعمايه': 900 }, PART = { 'نص': 0.5, 'نصف': 0.5, 'ربع': 0.25, 'half': 0.5, 'quarter': 0.25 };
  function fold(w) { return w.toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و'); }
  /** «خمسة وعشرين ريال» is «25 ريال», «12 ونص» is «12.5», «ريالين» is «2 ريال». A lone «واحد» or «ربع» stays a word. */
  function digits(text) {
    var t = DK.latinDigits(String(text || '')).replace(BIDI, '').replace(/٫/g, '.').replace(/٬/g, ',').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d{1,2})(?![\d,])/g, '$1.$2');
    t = t.replace(/(^|[^\p{L}])(ب)?ريالين(?!\p{L})/gu, function (x, a, b) { return a + (b ? 'ب ' : '') + '2 ريال'; }).replace(/(^|[^\p{L}\d])(ب)?ريال و\s?(نصف|نص|ربع)(?!\p{L})/gu, function (x, a, b, h, at, all) { return /\d\s*$/.test(all.slice(0, at + a.length)) ? x : a + (b ? 'ب ' : '') + (1 + PART[h]) + ' ريال'; }).replace(/(^|\s)و\s?ريال(?=\s+(?:لكل|علي كل|على كل|عن كل|كل))/g, '$1و 1 ريال').replace(/(^|\s)(?:ريال|one riyal|a riyal)(?=\s+(?:لكل|على كل|عن كل|per|for each)\s)/gi, function (x, a, at, all) { return /\d\s*$/.test(all.slice(0, at + a.length)) ? x : a + '1 ريال'; });
    t = t.replace(/(^|[^\p{L}])(طلب|حبت|قطعت|علبت|كرتون)ين(?!\p{L})/gu, function (x, a, w) { return a + '2 ' + { 'طلب': 'طلب', 'حبت': 'حبة', 'قطعت': 'قطعة', 'علبت': 'علبة', 'كرتون': 'كرتون' }[w]; });
    t = t.replace(/(^|\s)(نصف|نص|ربع|half a|a quarter)\s+(?=ريال|riyal)/gi, function (x, a, h) { return a + (/ربع|quarter/i.test(h) ? '0.25 ' : '0.5 '); }).replace(/([%٪]\s*)(?:و|\+)\s?ريال(?!\p{L}|\s*\d)/gu, '$1و 1 ريال');
    var W = t.split(/(\s+|[،,.:;؛()\-–—\/+]+)/), out = [], i = 0;
    var word = function (k) { var f = fold(W[k] || ''), and = false, b = ''; if (/^و/.test(f) && f.length > 2 && !(f in ONES)) { and = true; f = f.slice(1); } if (/^ب/.test(f) && f.length > 3 && (f.slice(1) in ONES || f.slice(1) in TENS)) { b = 'ب '; f = f.slice(1); } return { f: f, and: and, b: b }; };
    while (i < W.length) {
      var x = word(i), v = null, big = false, k = i, n = 0, pre = x.b, head = x.and;
      if (x.f in ONES || x.f in TENS || (x.f === 'الف' || x.f === 'الفين') && !/^ال/.test(fold(W[i + 2] || ''))) {
        v = 0; var part = 0;
        for (;;) {
          var y = word(k); if (n && !(y.and || y.f === 'and' || /^(الف|الاف|hundred|thousand|عشر)$/.test(y.f) || TENS[word(k - 2).f] < 100 && ONES[y.f] < 10 && /[a-z]/.test(y.f) || y.f in TENS && TENS[y.f] < 100 && /[a-z]/.test(y.f))) break;
          if (y.f === 'and') { k += 2; continue; }
          if (y.f === 'عشر' && n && part < 10) { v += 10; part += 10; } else if (y.f in ONES) { v += ONES[y.f]; part = ONES[y.f]; } else if (y.f in TENS) { if (TENS[y.f] === 100 && part >= 3 && part <= 9) { v += part * 99; } else v += TENS[y.f]; part = 0; big = true; } else if (/^(hundred)$/.test(y.f)) { v = v * 100; big = true; } else if (y.f === 'الفين') { v += 2000; big = true; } else if (/^(الف|الاف|thousand)$/.test(y.f)) { v = (v || 1) * 1000; big = true; } else if (y.f in PART) v += PART[y.f]; else break;
          n++; if (k + 2 < W.length && /^\s+$/.test(W[k + 1]) && (function (z) { return z.f in ONES || z.f in TENS || z.f in PART && z.and || /^(and|الف|الاف|hundred|thousand)$/.test(z.f); })(word(k + 2))) k += 2; else { k++; break; }
        }
      }
      if (v !== null && n && (v > 1 || big)) { out.push((head ? 'و ' : '') + pre + v); i = k; continue; }
      if (x.f in PART && x.and && out.length > 1 && /^\s+$/.test(out[out.length - 1])) { var p = out.length - 2, cu = /^ريال$/.test(out[p]) && out.length > 3 ? p - 2 : p; if (/^\d+$/.test((out[cu] || '').replace(/^(?:و |ب )*/, ''))) { out[cu] = out[cu].replace(/\d+$/, function (d) { return String(+d + PART[x.f]); }); if (cu === p) out.pop(); i++; continue; } }
      out.push(W[i]); i++;
    }
    return out.join('');
  }

  /* ---- messages without the names and times before them ---- */
  var CH_T = '\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:ص|م|صباحا|مساء|a\\.?m\\.?|p\\.?m\\.?)?', CH_D = '\\d{1,4}[\\/.\\-]\\d{1,2}(?:[\\/.\\-]\\d{1,4})?', CH = new RegExp('^\\s*\\[?\\s*(?:' + CH_D + '\\s*[,،]?\\s*' + CH_T + '|' + CH_T + '\\s*(?:[,،]?\\s*' + CH_D + ')?)\\s*\\]?\\s*[-–—]?\\s*(?:[^:：\\d\\s][^:：]{0,39}[:：]\\s*)?', 'iu');
  function unchat(text) {
    var lines = String(text || '').replace(BIDI, '').replace(/\r\n?/g, '\n').split('\n'), n = lines.filter(function (l) { return CH.test(DK.latinDigits(l)); }).length;
    if (n < 2) return lines; return lines.map(function (l) { var m = DK.latinDigits(l).match(CH); return m ? l.slice(m[0].length) : l; }).filter(function (l) { return !/مشفر|encrypted|تم استبعاد|media omitted|تم حذف/i.test(l); });
  }

  /* ---- a cost given for more than one piece ---- */
  var MANY = '(?:كرتون|كرتونه|كرتونة|كراتين|صندوق|شوال|درزن|دزينة|دزينه|باكيت|شدة|شده|ربطة|ربطه|دفعة|دفعه|الدفعة|صينية|صينيه|خلطة|خلطه|عجنة|عجنه|وصفة|وصفه|طبخة|طبخه|carton|case|box|pack|dozen|batch|tray|recipe|bulk|کارٹن|درجن)', PCS = '(?:حبات|حبة|حبه|حبّة|قطعة|قطعه|قطع|علب|علبة|علبه|أكياس|اكياس|كيس|كوب|أكواب|اكواب|زوج|أزواج|رول|لفة|لفه|صواني|صينيه|صينية|ظروف|ظرف|كبسولة|كبسوله|كبسولات|قرص|اقراص|أقراص|كروت|كرت|شرائح|شمعة|شمعه|صابونه|صابونة|pcs?|pieces?|units?|cookies|cups?|boxes|bags|pairs?|each|پیس|عدد)';
  /** «264 الكرتون (12 حبة)», «60 for a batch of 24», «264 / 12»: { total, n, word }; n null when it says a carton and not how many. Null for anything else. */
  function packOf(cell) {
    var t = digits(cell).replace(/ـ/g, '').replace(/[إأآ]/g, 'ا').trim(), F = [], m, re = /\d+(?:\.\d+)?/g; if (!/\d/.test(t) || /[%٪]/.test(t)) return null; while ((m = re.exec(t))) F.push({ v: +m[0], at: m.index, end: m.index + m[0].length });
    var word = (t.match(new RegExp('(?:^|[^\\p{L}])(?:لل|ال|ل|بال)?(' + MANY + ')' + L, 'iu')) || [])[1] || null, left = t.replace(/\d+(?:\.\d+)?/g, ' ').replace(new RegExp('(^|[^\\p{L}])(?:لل|ال|ل|بال|ب|و|في|فيه|فيها|بها|به|كل|لكل|عدد|تطلع|يطلع|تكفي|of|for|a|per|the|makes|yields|with|ر\\.?\\s?س\\.?|ريال|sar|sr|riyals?|' + MANY.slice(3, -1) + '|' + PCS.slice(3, -1) + ')' + L, 'giu'), ' ');
    // «للـ», «ال» joined to the unit
    left = left.replace(new RegExp('(^|[^\\p{L}])(?:لل|ال|بال|ل|ب)(?:' + MANY.slice(3, -1) + '|' + PCS.slice(3, -1) + ')' + L, 'giu'), ' '); if (/\p{L}{2}/u.test(left)) return null;
    if (F.length === 1) return word ? { total: F[0].v, n: /درزن|دزين|dozen|درجن/i.test(word) ? 12 : null, word: word } : null; if (F.length !== 2) return null;
    var isN = F.map(function (f, i) { var a = t.slice(f.end), b = t.slice(i ? F[i - 1].end : 0, f.at); return new RegExp('^\\s*' + PCS + L, 'iu').test(a) || new RegExp('(?:[\\/x×*]|(?:^|\\s)(?:of|عدد|فيه|فيها|تطلع|يطلع|makes|yields)|(?:^|[^\\p{L}])(?:ال|لل)?' + MANY + ')\\s*\\(?\\s*$', 'iu').test(b); }), cash = F.map(function (f, i) { return /^\s*(?:ر\.?\s?س|ريال|sar|sr)/i.test(t.slice(f.end)) || /(?:sar|sr|(?:^|\s)ب|بـ)\s*$/i.test(t.slice(i ? F[i - 1].end : 0, f.at)); });
    if (isN[0] && isN[1]) isN = F.map(function (f) { return new RegExp('^\\s*' + PCS + L, 'iu').test(t.slice(f.end)); });
    var k = isN[0] !== isN[1] ? (isN[0] ? 0 : 1) : cash[0] !== cash[1] ? (cash[0] ? 1 : 0) : -1; if (k < 0 || !word && !/[\/(]|\bof\b|حب|قطع|pcs|piece/i.test(t)) return null;
    var n = F[k].v, tot = F[1 - k].v; return n > 1 && n === Math.floor(n) && tot > 0 ? { total: tot, n: n, word: word } : null;
  }

  /* ---- notes: products, prices, costs and counts said over several lines ---- */
  var K = {
    cost: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:تكلف\p{L}*|تكاليف\p{L}*|كلف\p{L}*|يكلف\p{L}*|بتكلف\p{L}*|واقف\p{L}* علي|علي(?:نا)? ب|(?:ا|ن)?اخذ\p{L}* (?:من\p{L}* )?ب|(?:يجيني|تجيني|يوصلني|توصلني|جايب\p{L}*|جبت\p{L}*) ب|شرا(?:ء|ي)?ه?ا?|[انتي]شتري\p{L}*|مواد\p{L}*|خامات\p{L}*|مكونات\p{L}*|ingredients?|materials?|جمله|المورد|costs?|costing|buy\p{L}*|cogs)(?!\p{L})/iu,
    price: /(?:^|[^\p{L}])(?:و|ف)?(?:ال|ب)?(?:سعر\p{L}*|اسعار\p{L}*|[انتي]?بيع\p{L}* (?:ال\p{L}+ )?ب|[انتي]بيع(?:ه|ها|هم)|بيع(?=\s*:?\s*\d)|للبيع|نزلت\p{L}*|خفضت\p{L}*|(?:صار|صارت|صرت ابيع\p{L}*) ب|price\p{L}*|now (?:at|for)|sell\p{L}* (?:it |them )?(?:for|at)|sold (?:for|at))(?!\p{L})/iu,
    count: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:كميه(?: ال?مباعه| ال?مبيعه)?|مباعه|qty|quantity|طلبات\p{L}*|طلب|طلبوا|مبيعات\p{L}*|مبيع|بعت\p{L}*|بعنا\p{L}*|انباع\p{L}*|مباع|راح\p{L}* من\p{L}*|طلع\p{L}* من\p{L}*|مش(?:ي|ت) من\p{L}*|orders?|sales|sold)(?!\p{L})/iu,
    pack: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:تغليف\p{L}*|تعبيه|تعبئه|علبه التغليف|كرتون الشحن|(?:يجي |تجي |ينزل |يطلع )?(?:مع|في|ب)\s?(?:ال)?(?:علبه|كيس|بوكس)|packag\p{L}*|packing)(?!\p{L})/iu,
    ship: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:شحن\p{L}*|توصيل\p{L}*|مندوب|shipping|delivery|courier)(?!\p{L})/iu,
    ads: /(?:^|[^\p{L}])(?:و|ف)?(?:ال|لل)?(?:اعلان\p{L}*|دعايه|تسويق|ترويج|سناب\p{L}*|ads?|advert\p{L}*|marketing)(?!\p{L})/iu,
    fixed: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:اشتراك\p{L}*|ايجار\p{L}*|راتب\p{L}*|رواتب|subscription|rent|salary)(?!\p{L})/iu,
    ret: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:مرتجع\p{L}*|ترجع|يرجع\p{L}*|رجع\p{L}*|returns?|returned|refund\p{L}*)(?!\p{L})/iu,
    code: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:كود\p{L}*|كوبون\p{L}*|خصم\p{L}*|discount|coupon|promo\p{L}*|code)(?!\p{L})/iu,
    fee: /(?:^|[^\p{L}])(?:و|ف)?(?:ال)?(?:عموله\p{L}*|رسوم\p{L}*|بوابه|مدي|فيزا|تابي|تمارا|هنقرستيشن|جاهز|سله|زد|commission|fees?|gateway|mada|visa|stripe)(?!\p{L})/iu
  };
  var NOVAT = /(?:غير|مو|مش|ليس\p{L}*|لست|ما|مب|لم|not|isn.?t|aren.?t|no)\s+(?:\p{L}+\s+){0,3}?(?:مسجل\p{L}*|سجل|ضريب\p{L}*|(?:vat )?registered|vat)/iu, YESVAT = /(?:مسجل\p{L}*|registered)[^.،,]{0,30}(?:ضريب|vat|مضاف)|(?:vat|ضريب)[^.،,]{0,20}(?:registered|مسجل)/iu;
  var UNIT = new RegExp('^\\s*(?!each)(?:' + PCS + '|طلب|طلبات|مرة|مره|مرات|orders?|times|sold)' + L, 'iu'), FILL = /(^|[^\p{L}])(?:و?(?:ال)?(?:بيع|شراء|كميه|مباعه|مباعة|طلبات|طلب|مبيعات|بعت|بعنا|انباع|انباعت|مباع|تكلفه|التكلفه|تكاليف|تكلفني|يكلفني|تكلف|يكلف|تكلفنا|تكلفها|تكلفته|كلفه|كلفني|كلفتني|كلفتها|كلفته|سعر|سعره|سعرها|بسعر|اسعار|ابيع|ابيعه|ابيعها|نبيع|نبيعه|نبيعها|للبيع|ريال|ر\.?س|sar|sr|riyals?|حبه|حبات|قطعه|قطع|مره|مرات|علي|عليه|عليها|منه|منها|من|في|هذا|هذي|هذه|كمان|زياده|بالمتجر|المتجر|بالمحل|المحل|بالموقع|الموقع|بالسوق|مني|مننا|كاش|in store|in the store|online|on the site|i pay|زي ما قلت لك|زي ما قلت|اليوم|another|more|extra|also|خلال|اخر|هالشهر|هالاسبوع|هاليومين|صواني|حوالي|تقريبا|تقريباً|بس|يعني|كان|كانت|صار|صارت|عندي|عندنا|لكل|كل|الواحد|الواحده|للواحد|للواحده|للحبه|للقطعه|الحبه|القطعه|شهر|شهريا|بالشهر|اسبوع|اسبوعين|اسبوعيا|بالاسبوع|يوم|يوميا|باليوم|ايام|تطلع|يطلع|فيها|فيه|the|a|an|i|we|it|is|are|for|at|of|my|me|sell|sells|sold|costs?|price|orders?|pcs?|pieces?|each|per|about|around|month|week|weeks|day|days|last|and|to|make|makes|و|ب|بـ|ل|ف))(?!\p{L})/giu;
  function nameOf(t) { var o; t = ' ' + String(t).replace(/[*•▪●✅✔️👉🔸🔹\[\]"«»“”=×@]+/gu, ' ').replace(/(^|\s)[-–—.:،,]+(?=\s|$)/g, ' ') + ' '; do { o = t; t = t.replace(FILL, '$1 '); } while (t !== o); return t.replace(/[:：،,.\-–—\/]+(?=\s|$)/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim(); }
  /** «لافندر 22 عود 9 طقم 4»: a name and its figure, again and again, parted into one piece each. */
  function pairs(p) {
    var F = [], m, re = /\d+(?:\.\d+)?/g, cut = [0]; while ((m = re.exec(p))) F.push({ at: m.index, end: m.index + m[0].length }); if (F.length < 2 || /[%٪]/.test(p) || F.length === 2 && /(?:@|\s(?:at|for|ب|بـ))\s*$/i.test(p.slice(F[0].end, F[1].at)) || !/\p{L}{2}/u.test(p.slice(0, F[0].at))) return [p];
    for (var i = 1; i < F.length; i++) { var mid = p.slice(F[i - 1].end, F[i].at); if (K.cost.test(p) && /^\s*(?:ريال|ر\.?س|sar|sr)/i.test(mid)) return [p]; var bare = mid.replace(new RegExp('^\\s*(?:' + PCS + ')' + L, 'iu'), ' '); if (!/\p{L}{2}/u.test(nameOf(bare)) || Object.keys(K).some(function (k) { return K[k].test(mid); }) || new RegExp('(?:^|[^\\p{L}])(?:ال|لل)?' + MANY + L, 'iu').test(mid) || /(?:فيه|فيها|تطلع|يطلع|makes|yields)/i.test(mid)) return [p]; cut.push(F[i - 1].end + mid.length - bare.replace(/^\s+/, '').length); }
    return cut.map(function (c, k) { return p.slice(c, cut[k + 1]); });
  }
  function stems(n) { return DK.norm(n).split(' ').map(function (w) { return w.replace(/^(?:وال|لل|بال|ال|و(?=\p{L}{4}))/u, '').replace(/(?:ات|ه|ي|يات|s)$/, ''); }).filter(function (w) { return w.length > 1; }); }
  /** How well two names say the same product: 1 the same words, 0.5 and up when one's words are all in the other's, 0 when they are not. */
  function same(a, b) {
    var A = stems(a), B = stems(b); if (!A.length || !B.length) return 0; var na = (DK.norm(a).match(/\d+/g) || []), nb = (DK.norm(b).match(/\d+/g) || []); if (na.length && nb.length && na.join() !== nb.join()) return 0;
    var S = A.length <= B.length ? A : B, T = S === A ? B : A, hit = S.filter(function (w) { return T.some(function (z) { return z === w || w.length > 3 && z.length > 3 && DK.similar(w, z) > 0.8; }); }).length; return hit === S.length ? 0.5 + 0.5 * S.length / T.length : 0;
  }
  function pick(list, name, get) { var r = list.map(function (p) { return { p: p, v: same(name, get ? get(p) : p.name) }; }).filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }); return !r.length ? null : r.length > 1 && r[0].v - r[1].v < 1e-9 ? undefined : r[0].p; }

  var ITS = /^\p{L}{2,}(?:ها|هم)$/u; // «وردها ب 30»: a part of the product just named
  function isMonth(w) { return /^\//.test(w) || LS.titleSpan(w) === 1 && !/شهر|month/i.test(w); }
  /** A seller's notes made into a table: { rows, facts, said, unread } or null when they name no product with a price and a cost or a count. */
  function notes(text) {
    var lines = unchat(text).map(function (l) { return digits(l).replace(/[إأآ]/g, 'ا').replace(/ة(?!\p{L})/gu, 'ه').replace(/ى(?!\p{L})/gu, 'ي').replace(/ئ/g, 'ي'); }), raws = unchat(text), G = [], facts = {}, unread = [], ctx = null, base = null, period = null, weeks = {}, days = {}, span = null, cur = null, custShip = false, fact = function (k, v) { if (k === 'ship' && custShip && v) return; facts[k] = v; };
    var sp = function (t) { return LS.spanOf(t); }, WEEK = /(?:(?:ال)?(?:اسبوع|week)\s*(?:رقم\s*)?(?:ال)?|(?:first |second )?(?=(?:اول|ثاني|ثالث|رابع|first|second|third) (?:اسبوع|week)))(اول|ثاني|ثالث|رابع|\d|one|two|first|second|third)/i, DAY = /(?:^|\s)(?:ال)?(سبت|احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|saturday|sunday|monday|tuesday|wednesday|thursday|friday)(?=\s|$|:)/i;
    var kindOf = function (t) { return ['cost', 'price', 'pack', 'ship', 'count'].filter(function (k) { return K[k].test(t); })[0] || null; };
    lines.forEach(function (l, li) {
      var said = Object.keys(facts).length, t = l.replace(/\s+/g, ' ').trim().replace(/^\d+\s*[).\-]\s*(?=\p{L})/u, ''), keep = null; if (!/\p{L}|\d/u.test(t)) return;
      // «من 1 الى 15 ديسمبر»: the days the counts cover, not figures; a date or an hour is no figure either
      t = t.replace(/(?:^|\s)(?:من\s+|from\s+)?(?:يوم\s+)?(\d{1,2})\s*(?:-|–|الي|لين|حتي|to|till|until)\s*(?:يوم\s+)?(\d{1,2})\s*(?:من\s+)?(\p{L}+|\/\s*\d{1,2}(?!\d))/giu, function (x, a, b, mo) { if (!isMonth(mo) || +b <= +a || +b > 31) return x; span = LS.spanOf((+b - +a + 1) + ' يوم'); return ' '; })
        .replace(/(^|\s)(?:يوم\s+)?\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?(?=\s|$|[:،,])/g, function (x, a) { return /\d\.\d{1,2}$/.test(x) && !/\.\d+\./.test(x) ? x : a; }).replace(/(?:^|\s)(?:الساعه|at)\s*\d{1,2}(?::\d{2})?\s*(?:ص|م|am|pm)(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim(); if (!t) return;
      if (NOVAT.test(t) && /ضريب|vat|مسجل|registered/i.test(t)) fact('reg', false); else if (YESVAT.test(t)) fact('reg', true);
      if (/(?:توصيل|شحن|مندوب|delivery|shipping|courier).{0,30}?(?:علي|على|يدفع\p{L}*|by|paid by|on)\s*(?:ال|the )?(?:عميل|زبون|زبونه|customer|buyer)|(?:عميل|زبون|customer)[^\d]*(?:يدفع|pays?)[^\d]*(?:توصيل|شحن|delivery|shipping)/iu.test(t)) { fact('ship', 0); custShip = true; if (!/\d/.test(t)) return; }
      var hw = WEEK.exec(t), hd = DAY.exec(t);
      // a heading, alone on its line or before a colon: what the lines under it say, and of which days
      var hm = t.match(/^([^:：\d]*(?:\d+\s*(?:يوم|ايام|اسابيع|days?|weeks?)[^:：\d]*)?(?:(?:اسبوع|week)\s*\d\s*)?)[:：]\s*(.*)$/i), alone = !/\d/.test(t.replace(/\d+\s*(?:يوما?|ايام|اسابيع|اسبوع|days?|weeks?)/gi, ' ').replace(WEEK, ' ')), head = alone ? t.replace(/[:：]\s*$/, '') : hm && (kindOf(hm[1]) || WEEK.test(hm[1]) || DAY.test(hm[1])) && !nameOf(hm[1].replace(WEEK, ' ').replace(DAY, ' ').replace(/\d+/g, ' ')) ? hm[1] : null;
      if (head !== null) {
        var k0 = kindOf(head), s0 = sp(head) || (LS.titleSpan(head) && /\p{L}/u.test(head) ? LS.titleSpan(head) : null); if (!alone) keep = [ctx, period]; if (WEEK.test(head) || DAY.test(head)) { if (hw) { weeks[hw[1]] = 1; period = 'w' + hw[1]; } else if (hd) { days[DK.norm(hd[1])] = 1; period = 'd' + hd[1]; } ctx = k0 || (ctx === 'count' || !ctx ? 'count' : ctx); } else { if (k0) { ctx = k0; if (k0 !== 'count') period = null; } if (s0 && (k0 === 'count' || !k0 && /(?:اخر|خلال|هذا|هال|فتره|مده|كامل|يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر|january|february|march|april|june|july|august|september|october|november|december|last|past|this|period)/i.test(head))) { span = s0; cur = null; if (!k0) ctx = 'count'; } }
        if (alone) { cur = !k0 && !WEEK.test(head) && !DAY.test(head) && !s0 && nameOf(head) ? { name: nameOf(head), block: true } : cur; if (cur && cur.name && !k0 && !s0) ctx = null; return; } t = hm[2];
      }
      if (/(?:اخر|خلال|هذا|هال|last|past|this)\s*(?:ال)?/i.test(t) && sp(t) && K.count.test(t) && !K.ads.test(t)) span = sp(t);
      // several products or facts on one line
      var parts = t.split(/\s*[،؛;|]\s*|,\s+|\s+\+\s+|\.\s+|\s+[-–—]\s+/).reduce(function (a, p) { return a.concat(p.split(/\s+(?=و\s?(?:ال)?\p{L}{3,}[^،,]*\d)|\s+(?=(?:و|and)\s*\d+(?:\.\d+)?\s*(?!ريال|ر\.?س|sar)\p{L}{3,})/iu).reduce(function (b, x) { if (b.length && !/\d/.test(b[b.length - 1])) b[b.length - 1] += ' ' + x; else b.push(x); return b; }, [])); }, []).reduce(function (a, p) { return a.concat(pairs(p)); }, []).filter(function (p) { return p.trim(); }), got = false, ln = null, was = null, fee = false, here0 = false, miss = false;
      // «مشروع القهوة: كيس كولومبي ابيعه 58»: a title before the first product is not a part of its name
      if (hm && head === null && parts.length && !Object.keys(K).some(function (k) { return K[k].test(hm[1]); })) { var tail = parts[0].slice(parts[0].search(/[:：]/) + 1), tn = nameOf(tail.replace(/\d+(?:\.\d+)?/g, ' ').replace(new RegExp(K.cost.source + '|' + K.price.source + '|' + K.count.source + '|' + K.pack.source, 'giu'), ' ').replace(new RegExp('(^|[^\\p{L}])(?:ال|لل)?(?:' + MANY.slice(3, -1) + '|' + PCS.slice(3, -1) + ')' + L, 'giu'), ' ')); if (/[:：]/.test(parts[0]) && /\p{L}{3}/u.test(tn) && !ITS.test(tn) && !K.pack.test(tail) && !K.ship.test(tail)) parts[0] = tail; }
      parts.forEach(function (p) {
        var F = [], m, re = /\d+(?:\.\d+)?/g; while ((m = re.exec(p))) F.push({ v: +m[0], at: m.index, end: m.index + m[0].length });
        var pcts = F.filter(function (f) { return /^\s*(?:[%٪]|بالميه|بالمايه|في الميه|percent|pct)/i.test(p.slice(f.end)); }), s1 = sp(p.replace(/\d+(?:\.\d+)?(?!\s*(?:يوم|ايام|اسابيع|days|weeks))/g, ' '));
        var first = F.filter(function (f) { return !/^\s*(?:يوما?|ايام|اسابيع|days?|weeks?|months?|اشهر)(?!\p{L})/iu.test(p.slice(f.end)); })[0];
        if (K.code.test(p) && pcts.length) { var d = pcts[0].v, s = pcts[1] ? pcts[1].v : /(?:^|\s)(?:ال)?ثلث/.test(p) ? 100 / 3 : /(?:^|\s)(?:ال)?ربع/.test(p) ? 25 : /(?:^|\s)(?:ال)?نصف?(?=\s)/.test(p) ? 50 : null; if (pcts[1] && /(?:من الطلبات|من الزباين|من العملاء|of (?:the )?(?:orders|customers))/i.test(p.slice(pcts[0].end, pcts[0].end + 28)) && !/(?:من الطلبات|من الزباين|of)/i.test(p.slice(pcts[1].end, pcts[1].end + 18))) { s = pcts[0].v; d = pcts[1].v; } fact('codeD', d); if (s) fact('codeS', Math.round(s * 100) / 100); got = true; return; }
        if (facts.codeD && !facts.codeS && pcts.length === 1 && /(?:طلبات|زباين|عملاء|استخدم\p{L}*|orders|customers|use)/iu.test(p)) { fact('codeS', pcts[0].v); got = true; return; }
        if (K.ret.test(p) && pcts.length) { fact('ret', pcts[0].v); got = true; return; } if (K.ret.test(p) && first && /ريال|sar/i.test(p)) { miss = true; return; } if (K.ret.test(p) && first) { var rn = nameOf(p.replace(/\d+/g, ' ').replace(new RegExp(K.ret.source, 'giu'), ' ')); if (!/\p{L}{2}/u.test(rn)) { fact('retN', (facts.retN || 0) + first.v); got = true; } else { G.push({ name: rn, r: 'ret', v: first.v, part: p, line: li }); got = true; } return; }
        if (/(?:^|[^\p{L}])(?:ال)?(?:علب|علبه|اكياس|كيس|كراتين|شرايط|box(?:es)?|bags?|wrapping)(?!\p{L})/iu.test(p) && /(?:لكل طلب|للطلب|كل طلب|per order|an order|each order)/i.test(p) && first && !K.ship.test(p)) { fact('pack', first.v); got = true; return; }
        if (fee && first && F.length === 1 && /^\s*(?:و\s*)?\d+(?:\.\d+)?\s*(?:ريال|sar|sr)?\s*$/i.test(p)) { fact('payFixed', first.v); got = true; return; }
        if (K.fee.test(p) && F.length) { fee = true; if (pcts.length) { fact(/عموله|commission|هنقرستيشن|جاهز/i.test(p) ? 'comm' : 'pay', pcts[0].v); var fx = F.filter(function (f) { return pcts.indexOf(f) < 0; })[0]; if (fx) fact('payFixed', fx.v); } else if (first) fact('payFixed', first.v); got = true; return; }
        if ((facts.pay !== undefined || facts.comm !== undefined) && facts.payFixed === undefined && first && /^\s*(?:و\s*)?\d+(?:\.\d+)?\s*(?:ريال|sar)?\s*(?:لكل|علي كل|per|for each|كل)\s*(?:عمليه|طلب|transaction|order)/i.test(p)) { fact('payFixed', first.v); got = true; return; }
        if ((K.ads.test(p) || K.fixed.test(p)) && first) { if (/(?:لكل طلب|للطلب|كل طلب|per order|an order)/i.test(p)) fact('ads', first.v); else { var mk = K.fixed.test(p) && !K.ads.test(p) ? 'fix' : 'month'; (facts[mk] = facts[mk] || []).push({ v: first.v, span: s1 }); } got = true; return; }
        var nm = p, out = [], prev = ln || cur, here = !!ln || !!(cur && cur.block);
        // figures that belong to the name: «علبة 12 حبة», «(6 حبات)», «500 جرام»
        F = F.filter(function (f) { var a = p.slice(f.end), b = p.slice(0, f.at), dead = /^\s*(?:جم|جرام|غرام|غ|كجم|كيلو|كغ|مل|لتر|سم|مم|بوصه|gm?|kg|ml|cm|mm|inch|l)(?!\p{L})/iu.test(a) && !K.price.test(b.slice(-12)) && !/(?:بعت|بعنا|انباع\p{L}*|راح\p{L}*|طلع\p{L}*|sold)\s*(?:منه|منها)?\s*$/iu.test(b) || /(?:علبه|باكيت|بوكس|صندوق|طقم|مجموعه|pack of|box of|set of)\s*$/i.test(b) && UNIT.test(a) && !K.cost.test(b) || UNIT.test(a) && !K.count.test(p) && !K.cost.test(b) && /^\s*\p{L}+\s*\)?\s*(?:ب|بـ|@|at|for|سعر\p{L}*|بسعر|[انتي]بيع\p{L}*)\s*(?:ب\s*)?\d/iu.test(p.slice(f.end)) && /\p{L}{3}/u.test(b) && ctx !== 'count' || /^\s*(?:يوما?|ايام|اسابيع|اشهر|days?|weeks?|months?)(?!\p{L})/iu.test(a); if (!dead && /\(\s*$/.test(b) && UNIT.test(a) && !K.cost.test(p)) dead = true; return !dead; });
        var named = null, many = new RegExp('(?:^|[^\\p{L}])(?:ال|لل)?' + MANY + L, 'iu').test(p) && (K.cost.test(p) || ctx === 'cost' || /(?:فيه|فيها|تطلع|يطلع|تكفي|makes|holds|yields)\s*\d/i.test(p));
        F.forEach(function (f, i) {
          var b = p.slice(i ? F[i - 1].end : 0, f.at), a = p.slice(f.end, i + 1 < F.length ? F[i + 1].at : p.length), r = null, each = i === 0 && F.length === 2 && /\p{L}{2}.*(?:@|\s(?:at|for|ب|بـ))\s*$/iu.test(a) && !/\p{L}{3}/u.test(b.replace(FILL, ' ').replace(FILL, ' ')), cash = /^\s*(?:ريال|ر\.?\s?س|sar|sr)/i.test(a);
          if (many && (UNIT.test(a) || /(?:تطلع|يطلع|تكفي|فيها|فيه|makes|yields|of)\s*$/i.test(b))) r = 'n';
          else if (K.pack.test(b) || K.pack.test(a) && !UNIT.test(a)) r = 'pack'; else if (K.ship.test(b) || K.ship.test(a) && !UNIT.test(a)) r = 'ship'; else if (K.cost.test(b)) r = 'cost'; else if (each) r = 'count';
          else if (UNIT.test(a) || /[×x]\s*$/i.test(b) || /^\s*[×x](?!\p{L})/iu.test(a) || /(?:بعت|بعنا|انباع\p{L}*|طلبوا|sold)\s*(?:منه|منها)?\s*$/iu.test(b)) r = 'count'; else if (K.price.test(b) || /(?:^|\s)(?:بـ?|@|at|for)\s*$/i.test(b)) r = 'price'; else if (K.count.test(b) && !/ريال|sar/i.test(a.slice(0, 8))) r = 'count';
          else if (/(?:^|[^\p{L}])[انتي]بيع(?: منه| منها)?\s*(?:حوالي |تقريبا )?$/u.test(b)) r = cash ? 'price' : 'count'; else if (cash && (!ctx || ctx === 'count')) r = i === 0 && F.length > 1 && K.cost.test(a) ? 'price' : 'price'; else r = null; if (r === 'price' && cash && !K.price.test(b) && (was || named || ctx) && (was || named || ctx) !== 'count') r = null; if (r && r !== 'n') named = r; else if (!r) r = ctx && !was && !named ? ctx : named === 'cost' && cash ? 'cost' : '?'; var pd = /(?:باليوم|يوميا|في اليوم|كل يوم|بالاسبوع|اسبوعيا|في الاسبوع|كل اسبوع|بالشهر|شهريا|في الشهر|كل شهر|(?:a|per|each|every) (?:day|week|month)|daily|weekly|monthly)/i.exec(a); out.push({ r: r, v: f.v, cash: cash, pd: pd ? sp(' ' + pd[0] + ' ') : null });
        });
        F.slice().reverse().forEach(function (f) { nm = nm.slice(0, f.at) + ' ' + nm.slice(f.end); }); Object.keys(K).forEach(function (k) { nm = nm.replace(new RegExp(K[k].source, 'giu'), ' '); }); nm = nameOf(nm.replace(/(^|\s)بس(?=\s)/g, ' ').replace(/(^|\s)ب(?=\s)/g, ' ').replace(many ? new RegExp('(^|[^\\p{L}])(?:ال|لل)?(?:' + MANY.slice(3, -1) + ')' + L, 'giu') : /$^/, ' ').replace(/^\s*و\s?(?=\p{L}{3})/u, '').replace(/^\s*(?:ال)?(?=\p{L}{3})/u, ''));
        // the figures kept in the name go back into it
        var inName = p.match(/(?:علبه|باكيت|بوكس|صندوق|طقم|box of|pack of|set of)\s*\d+\s*\p{L}+|\(\s*\d+\s*\p{L}+\s*\)|\d+(?:\.\d+)?\s*(?:جم|جرام|غرام|كجم|كيلو|مل|لتر|سم|kg|ml|gm?|cm)(?!\p{L})/iu);
        if (new RegExp('^(?:ال)?(?:' + PCS.slice(3, -1) + '|' + MANY.slice(3, -1) + '|كيلو|نص كيلو|ربع كيلو|جرام|لتر|متر|كوب|kilo|kg)$', 'iu').test(nm) && (ln || cur)) nm = '';
        if (/\p{L}{2}/u.test(nm)) { if (inName && !K.cost.test(p) && nm.indexOf(inName[0]) < 0) { inName[0].split(/\s+/).forEach(function (w) { w = w.replace(/[()]/g, ''); if (w) nm = nm.replace(new RegExp('(^|\\s)\\(?' + w.replace('.', '\\.') + '\\)?(?=\\s|$)', 'u'), ' '); }); nm = (nm.replace(/\s+/g, ' ').trim() + ' ' + inName[0]).trim(); } var tells = prev && first && out.every(function (o) { return o.r === 'cost' || o.r === '?' && was === 'cost'; }) && out.length && nameOf(p.slice(0, first.at).replace(new RegExp(K.cost.source, 'giu'), ' ')).length < 2 || prev && ITS.test(nm); if (tells) { if (!ln) ln = prev; } else { here0 = true; ln = { name: nm, block: !!(cur && cur.block && prev === cur) }; if (!out.length || out.some(function (o) { return o.r !== 'pack' && o.r !== 'ship'; })) cur = ln; } } else if (!ln) ln = cur;
        // «… التكلفة عطر عود 90 وبخور 30»: a product with a figure alone says what the one before it said
        out.forEach(function (o) { if (o.r === '?' && was && /\p{L}{2}/u.test(nm) && !(was === 'count' && o.cash)) o.r = was; }); if (named) was = named;
        if (!F.length) return; var bad = false;
        var tot = out.filter(function (o) { return o.r === 'cost'; })[0], n = out.filter(function (o) { return o.r === 'n'; })[0]; if (!n && tot && /(?:^|[^\p{L}])(?:ال|لل|ب|بال)?(?:درزن|دزين[هة]|dozen)/iu.test(p)) n = { v: 12 }; if (many && n && !tot) { tot = out.filter(function (o) { return o.r === 'price' || o.r === 'count' || o.r === '?'; })[0]; if (tot) tot.r = 'cost'; }
        out.forEach(function (o) { if (o.r === 'n') return; if ((o.r === 'pack' || o.r === 'ship') && (!ln || nm === '' && (!(here0 || cur && cur.block && ln === cur) || /(?:لكل طلب|للطلب|كل طلب|per order|an order|each order)/i.test(p)))) { if (!/\p{L}{2}/u.test(nm)) { fact(o.r, o.v); return; } } if (!ln) { bad = true; return; } var after = nm && first && nameOf(p.slice(0, first.at).replace(new RegExp(K.cost.source, 'giu'), ' ').replace(new RegExp(K.count.source, 'giu'), ' ')).length < 2 || ITS.test(nm); G.push({ part: p, own: !!nm, after: !!after, prev: here && prev ? prev.name : null, name: nm || ln.name, r: o.r, v: o === tot && n ? r6(o.v / n.v) : o.v, of: o === tot && n ? { total: o.v, n: n.v } : null, period: o.r === 'count' ? period : null, pd: o.r === 'count' ? o.pd : null, line: li }); });
        if (bad) miss = true; else got = true;
      });
      if (keep) { ctx = keep[0]; period = keep[1]; }
      if ((!got || miss) && /\d/.test(t)) unread.push(raws[li].trim());
      if (!here0 && Object.keys(facts).length > said) cur = null; // a line of the whole shop's costs ends what was being said of one product
    });
    var P = [], late = function (g) { var w = raws[g.line].trim(); if (unread.indexOf(w) < 0) unread.push(w); };
    // a product is what has a price; every other figure looks for the product its words mention, the rarest word deciding: «الكبيرة 30» is the only product that says كبيرة
    var mention = function (t) {
      var T = stems(t), df = {}, all = P.map(function (p) { var q = stems(p.name); q.forEach(function (w) { df[w] = (df[w] || 0) + 1; }); return q; }), sc = all.map(function (q) { return q.reduce(function (a, w) { return a + (T.some(function (z) { return z === w || w.length > 3 && z.length > 3 && DK.similar(w, z) > 0.8; }) ? 1 / df[w] : 0); }, 0); }), top = Math.max.apply(null, sc.concat(0));
      if (!top) return null; var at = sc.filter(function (x) { return x > top - 1e-9; }).length; return at > 1 ? undefined : P[sc.indexOf(top)];
    };
    var find = function (g) { var p = pick(P, g.name); if (!p && g.part) { var m = mention(g.part); if (m) p = m; } if (!p && g.prev && (!g.own || g.after || p === undefined)) { var q = pick(P, g.prev); if (q) p = q; } return p || null; };
    var put = function (p, f, v) { if (p[f] !== undefined && p[f] !== v) (facts.twice = facts.twice || []).push({ name: p.name, f: f, a: p[f], b: v }); p[f] = v; };
    G.filter(function (g) { return g.r === 'price'; }).forEach(function (g) { var p = pick(P, g.name); if (p === undefined) p = mention(g.part) || null; if (p === null && P.length && !g.own && g.prev) p = pick(P, g.prev) || null; if (!p) { p = { name: g.name }; P.push(p); } put(p, 'price', g.v); });
    // a figure that says nothing of itself is the price, when the product has none
    G.filter(function (g) { return g.r === '?'; }).forEach(function (g) { var p = pick(P, g.name), says = function (v) { (facts.guess = facts.guess || []).push(v); }; if (p && p.price === undefined) { p.price = g.v; says({ name: p.name, v: g.v }); } else if (!p && G.some(function (x) { return x.r === 'cost' && same(x.name, g.name); })) { P.push({ name: g.name, price: g.v }); says({ name: g.name, v: g.v }); } else late(g); });
    // «نبيع 20 باليوم» and «50 بالاسبوع» in one note: all turned into a month; one period for all stays as it was written
    var CN = G.filter(function (g) { return g.r === 'count'; }), pds = CN.map(function (g) { return g.pd; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    if (pds.length === 1 && pds[0]) span = pds[0]; else if (pds.length > 1) { CN.forEach(function (g) { g.v = Math.round(g.v / (g.pd || span || 1) * 100) / 100; }); span = 1; weeks = {}; }
    CN.forEach(function (g) { var p = find(g); if (p) p.count = (p.count || 0) + g.v; else late(g); });
    var costLine = {};
    G.forEach(function (g) {
      if (g.r === 'price' || g.r === 'count' || g.r === '?') return; var p = find(g);
      if (!p) { if ((g.r === 'pack' || g.r === 'ship') && facts[g.r] === undefined && G.filter(function (x) { return x.r === g.r; }).length === 1) { facts[g.r] = g.v; return; } if (g.r !== 'ship' || !custShip) late(g); return; }
      if (g.r === 'ret') { p.back = (p.back || 0) + g.v; return; } if (g.of) p.of = g.of;
      if (g.r === 'cost' && costLine[p.name] === g.line && g.after) { p.cost = r6(p.cost + g.v); return; } if (g.r === 'cost') costLine[p.name] = g.line; put(p, g.r, g.v); // «50 خشب و12 حفر» is one cost in two parts
    });
    P.forEach(function (p) { if (p.back && p.count >= p.back) p.ret = Math.round(p.back / p.count * 1e4) / 100 + '%'; });
    var ok = P.filter(function (p) { return p.price > 0 && (p.cost !== undefined || p.count !== undefined); }); if (!ok.length || !P.some(function (p) { return p.cost !== undefined; })) return null;
    var dict = {}; text.split(/[^\p{L}\u064b-\u0652]+/u).forEach(function (w) { var k = fold(w); if (k && !dict[k]) dict[k] = w; });
    P.forEach(function (p) { p.name = p.name.replace(/\p{L}+/gu, function (w) { var k = fold(w), hit = null; ['', 'ال', 'و', 'وال', 'ب', 'بال'].some(function (x) { if (dict[x + k]) { hit = dict[x + k].slice(x.length); return true; } return false; }); return hit || w; }); });
    var nw = Object.keys(weeks).length, months = nw > 1 ? nw * 7 * 12 / 365 : span, cols = [['name', 'المنتج'], ['price', 'السعر'], ['cost', 'التكلفة'], ['count', 'المباع' + (nw > 1 ? ' خلال ' + nw * 7 + ' يوم' : months === 1 ? ' في الشهر' : months ? ' خلال ' + Math.round(months * 365 / 12) + ' يوم' : '')], ['pack', 'التغليف'], ['ship', 'الشحن'], ['ret', 'نسبة المرتجع']].filter(function (c) { return c[0] === 'name' || c[0] === 'price' || c[0] === 'cost' || P.some(function (p) { return p[c[0]] !== undefined; }); });
    if (facts.comm !== undefined && facts.pay === undefined && facts.payFixed > 0) { facts.pay = facts.comm; facts.comm = 0; } // «العمولة 2.75% وريال لكل عملية» is one fee, the payment's
    ['month', 'fix'].forEach(function (k) { if (!facts[k]) return; var M = 0; facts[k].forEach(function (x) { M += x.v / (x.span || months || 1); }); facts[k] = Math.round(M * 100) / 100; });
    if (facts.retN) { var all = P.reduce(function (a, p) { return a + (p.count || 0); }, 0); if (all >= facts.retN) facts.ret = Math.round(facts.retN / all * 1e4) / 100; }
    return { rows: [cols.map(function (c) { return c[1]; })].concat(P.map(function (p) { return cols.map(function (c) { return str(p[c[0]]); }); })), facts: facts, unread: unread, notes: true, of: P.filter(function (p) { return p.of; }).map(function (p) { return { name: p.name, total: p.of.total, n: p.of.n, one: p.cost }; }) };
  }

  /* ---- tables ---- */
  function headAt(rows) { for (var i = 0; i < Math.min(rows.length, 10); i++) { var c = (rows[i] || []).map(str), f = c.map(LS.fieldOf), n = f.filter(function (x, k) { return x && f.indexOf(x) === k; }).length; if (n >= 2 && c.filter(function (x) { return x && !DK.readings(x).text; }).length === 0) return i; } return -1; }
  var OID = /(?:رقم|معرف|كود) (?:ال)?(?:طلب|طلبيه|فاتوره|اوردر)|(?:order|invoice)\s?(?:id|no|num|number|name|ref|#|code)|^(?:ال)?(?:طلب|فاتوره|order|invoice)$/, WHEN = /تاريخ|وقت|date|created|day|تاریخ/, QTY = /كميه|عدد|quantity|qty|units|pcs|تعداد/, LINE = /(?:اجمالي|مجموع|مبلغ|قيمه|total|amount|line)/, DEAD = /(?:ملغ|الغي|cancel|void|failed|فشل|رفض|declin|abandon)/, BACK = /(?:مسترجع|مسترد|مرتجع|ارجاع|return|refund)/;
  /** An export with a line for every order: added up to a line for every product, with the days it covers; null when it is no such thing. */
  function gather(rows) {
    var h = headAt(rows); if (h < 0) return null; var H = rows[h].map(str), N = H.map(function (x) { return DK.norm(x.replace(/[_\-–—#]+/g, function (c) { return c.indexOf('#') >= 0 ? ' # ' : ' '; }) || ''); }), f = H.map(LS.fieldOf), at = function (t) { return N.findIndex(function (x) { return t.test(x); }); }, oid = at(OID); if (oid < 0 && /#/.test(H.join(''))) oid = H.findIndex(function (x) { return /#/.test(x) && /طلب|order|invoice/i.test(x); }); if (oid < 0) return null;
    var nm = f.findIndex(function (x, k) { return x === 'name' && k !== oid; }), sku = f.indexOf('sku'), vr = f.indexOf('variant'), q = N.findIndex(function (x, k) { return k !== oid && QTY.test(x) && !/طلب|order/.test(x); }), pr = f.findIndex(function (x) { return x === 'sale'; }), wh = at(WHEN), st = N.findIndex(function (x, k) { return k !== oid && /حاله|status|state/.test(x); }), line = false, ct = f.indexOf('cut'), co = f.indexOf('cost'); if (nm === sku) sku = -1;
    if (pr < 0) pr = f.indexOf('price'); if (pr < 0) { pr = N.findIndex(function (x, k) { return k !== oid && LINE.test(x) && !/ضريب|vat|tax|شحن|ship/.test(x); }); line = true; } if (nm < 0 && sku >= 0) { nm = sku; sku = -1; } if (nm < 0 || pr < 0) return null; if (!line && LINE.test(N[pr]) && !/سعر الوحده|unit/.test(N[pr])) line = true;
    var body = rows.slice(h + 1).map(function (r) { return H.map(function (x, k) { return str((r || [])[k]); }); }).filter(function (r) { return r[nm] && r[pr] !== ''; }), names = {}; body.forEach(function (r) { names[r[nm]] = 1; }); if (body.length < 3 || Object.keys(names).length === body.length && co >= 0) return null;
    var cp = DK.readColumn(body.map(function (r) { return r[pr]; })), cq = q < 0 ? null : DK.readColumn(body.map(function (r) { return r[q]; }), { integer: true }), cc = ct < 0 ? null : DK.readColumn(body.map(function (r) { return r[ct]; })); if (cp.conflict || cp.ambiguous) return null;
    var D = wh < 0 ? null : DK.readDateColumn(body.map(function (r) { return r[wh].split(/[T ]/)[0]; }), {}), ds = D && (D.values || D.dates || D) || [], lo = null, hi = null, G = [], ix = {}, dead = 0;
    body.forEach(function (r, i) {
      var s = st < 0 ? '' : DK.norm(r[st]); if (DEAD.test(s)) { dead++; return; } var n = cq ? cq.values[i] : 1, p = cp.values[i]; if (!(n > 0) || p === null) return; var d = ds[i]; if (d instanceof Date && !isNaN(d)) { if (!lo || d < lo) lo = d; if (!hi || d > hi) hi = d; }
      var name = r[nm] + (vr >= 0 && r[vr] && DK.norm(r[vr]) !== DK.norm(r[nm]) ? ' · ' + r[vr] : ''), k = (sku >= 0 && r[sku]) || DK.norm(name), g = ix[k]; if (!g) { g = ix[k] = { name: name, sku: sku >= 0 ? r[sku] : '', n: 0, sum: 0, back: 0 }; G.push(g); }
      g.n += n; g.sum += (line ? p : p * n) - (cc && cc.values[i] > 0 ? cc.values[i] : 0); if (BACK.test(s)) g.back += n;
    });
    if (!G.length) return null; var dy = lo && hi ? Math.round((hi - lo) / 864e5) + 1 : 0, mon = dy >= 27 && dy <= 31, sh = dy >= 2 ? (mon ? ' في الشهر' : ' خلال ' + dy + ' يوم') : '', back = G.some(function (g) { return g.back; });
    return { rows: [['المنتج'].concat(sku >= 0 ? ['رمز المنتج'] : [], ['السعر', 'المباع' + sh], back ? ['نسبة المرتجع'] : [])].concat(G.map(function (g) { return [g.name].concat(sku >= 0 ? [g.sku] : [], [str(Math.round(g.sum / g.n * 100) / 100), str(g.n)], back ? [str(r6(g.back / g.n * 100)) + '%'] : []); })), lines: body.length, days: dy, dead: dead, vat: /ضريب|vat|tax/.test(N[pr]) ? H[pr] : '' };
  }
  /** Two tables of the same products (what was sold, and what it costs): the second one's cost, carton size and other missing columns stand beside the first. */
  function join(A, B, no) {
    var a = headAt(A), b = headAt(B); if (a < 0 || b < 0) return null; var HA = A[a].map(str), HB = B[b].map(str), fa = HA.map(LS.fieldOf), fb = HB.map(LS.fieldOf), has = function (f, k) { return f.indexOf(k) >= 0; };
    // the list with the counts is the one the other is laid beside
    var sells = function (f) { return ['orders', 'sales?', 'qty?', 'rev'].some(function (k) { return has(f, k); }); }; if (!has(fa, 'cost') && has(fb, 'cost') ? false : has(fa, 'cost') && !has(fb, 'cost') || !sells(fa) && sells(fb)) return join(B, A, no);
    var na = fa.indexOf('name'), nb = fb.indexOf('name'), sa = fa.indexOf('sku'), sb = fb.indexOf('sku'), RA = A.slice(a + 1).map(function (r) { return HA.map(function (h, k) { return str((r || [])[k]); }); }).filter(function (r) { return r.some(Boolean); }), RB = B.slice(b + 1).map(function (r) { return HB.map(function (h, k) { return str((r || [])[k]); }); }).filter(function (r) { return r.some(Boolean); }); if (na < 0) na = sa; if (nb < 0) nb = sb; if (na < 0 || nb < 0) return null;
    var take = HB.map(function (h, k) { return k; }).filter(function (k) { return k !== nb && k !== sb && HB[k] && fb[k] && fb[k] !== 'skip' && (!has(fa, fb[k]) || fb[k] === 'price' && !has(fb, 'cost')); }); if (!take.length) return null;
    var key = function (s) { return DK.norm(s).replace(/\s+/g, ''); }, used = {}, near = [], lost = [], code = sa >= 0 && sb >= 0 && RA.filter(function (r) { return r[sa] && RB.some(function (z) { return key(z[sb]) === key(r[sa]); }); }).length >= RA.length / 2;
    var find = function (r) {
      if (no && no[r[na]]) return -1;      var i = code && r[sa] ? RB.findIndex(function (z) { return z[sb] && key(z[sb]) === key(r[sa]); }) : -1; if (i >= 0) return i; i = RB.findIndex(function (z) { return key(z[nb]) === key(r[na]); }); if (i >= 0) return i;
      var s = RB.map(function (z, k) { return { k: k, v: Math.max(same(r[na], z[nb]), DK.similar(r[na], z[nb]) > 0.75 ? DK.similar(r[na], z[nb]) : 0) }; }).sort(function (x, y) { return y.v - x.v; }); if (!s.length || s[0].v < 0.6 || s[1] && s[0].v - s[1].v < 0.05) return -1; near.push([r[na], RB[s[0].k][nb]]); return s[0].k;
    };
    var out = RA.map(function (r) { var i = find(r); if (i < 0) { if (r[na]) lost.push(r[na]); return r.concat(take.map(function () { return ''; })); } used[i] = 1; return r.concat(take.map(function (k) { return RB[i][k]; })); });
    if (!Object.keys(used).length) return null;
    return { rows: A.slice(0, a).concat([HA.concat(take.map(function (k) { return fb[k] === 'price' && !has(fb, 'cost') ? 'سعر المورد ' + HB[k] : HB[k]; }))], out), near: near, lost: lost, extra: RB.filter(function (z, i) { return !used[i] && z[nb]; }).map(function (z) { return z[nb]; }) };
  }
  var api = { use: function (l) { LS = l; }, digits: digits, unchat: unchat, packOf: packOf, notes: notes, gather: gather, join: join, same: same };
  if (node) module.exports = api; else root.ProfitNotes = api;
})(typeof window !== 'undefined' ? window : globalThis);
