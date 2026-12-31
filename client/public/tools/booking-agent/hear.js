/* A customer's message read into a booking request: pure, no document, no guess kept to itself. What the message says is filled in; what it leaves open, or
   says in a way that fits two readings, is given back as a question for the owner (unsure). It knows only the owner's own services and people (diary.js).
   hear(T, text, now) → {act: 'new'|'move'|'cancel', name, phone, lang, svc: [id], staff, date, part: 'any'|'p0'..'p3'|'exact'|'range', exact, range: [from, to],
   said: [what was read: 'svc','staff','date','time','name','phone'], unsure: [{k: 'svc'|'staff'|'date'|'time'|'people'|'days', of: [...]}]} */
(function (root) {
  'use strict';
  var M = root.BookingDiary, digits = function (s) { return String(s).replace(/[٠-٩۰-۹]/g, function (c) { var n = c.charCodeAt(0); return String(n - (n < 1700 ? 1632 : 1776)); }); };
  var W = function (s) { return s.split('|'); };
  // words for one thing; the first of each row stands for all of them
  var SAME = ['قص|قصه|حلاقه|احلق|يحلق|اقص|يقص|تقص|haircut|cut|trim|hair cut', 'لحيه|ذقن|دقن|لحيتي|دقني|ذقني|beard|shave', 'صبغه|صبغ|اصبغ|لون|تلوين|هايلايت|color|colour|dye|coloring|colouring|highlights', 'اظافر|اظافري|مناكير|منيكير|بدكير|باديكير|nails|nail|manicure|pedicure', 'بشره|بشرتي|فيشل|facial|skin', 'سشوار|استشوار|تصفيف|تسريحه|blowdry|blow dry|styling|style', 'مكياج|ميكب|ميك اب|makeup|make up', 'مساج|تدليك|massage', 'كشف|كشفيه|اكشف|فحص|معاينه|checkup|check up|examination|exam', 'استشاره|consultation|consult', 'اسنان|سنون|اسناني|teeth|dental|tooth', 'تنظيف|انظف|cleaning|clean', 'اطفال|طفل|طفلي|اطفالي|عيالي|kids|kid|child|children|toddler', 'حشوه|filling', 'تبييض|ابيض|ابيضها|whitening|whiten', 'خلع|اخلع|extraction', 'ليزر|laser', 'حمام|حمام مغربي|hammam', 'شعر|شعري|hair', 'بروتين|protein', 'كيراتين|keratin', 'متابعه|مراجعه|follow up|followup', 'اجتماع|meeting'].map(W), ROOT = {};
  SAME.forEach(function (r) { r.forEach(function (w) { if (w.indexOf(' ') < 0) ROOT[w] = r[0]; }); });
  var STOP = {}; W('في|من|على|الى|مع|عند|خدمه|جلسه|موعد|كامل|عادي|with|and|the|for|of|a|session|service|visit|full').forEach(function (w) { STOP[w] = 1; });
  function norm(s) { return ' ' + M.key(digits(s)).replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/[^\p{L}\d:+\/.\-]+/gu, ' ').replace(/([^\d]|^)[.\-:](?=\D|$)/g, '$1 ').replace(/\.(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  /** A word without «ال», nor a «و», «ب», «ل» stuck on it when that leaves a word we hold. */
  function stems(w) { var o = [w], t = w.replace(/^(وال|بال|لل|فال|كال|ال)/, ''); if (t.length > 1) o.push(t); if (/^[وبلف]/.test(w) && w.length > 2) { o.push(w.slice(1)); o.push(w.slice(1).replace(/^ال/, '')); } return o; }
  function roots(list, known) { var out = {}; list.forEach(function (w) { stems(w).forEach(function (s) { if (ROOT[s]) out[ROOT[s]] = 1; else if (!known || known[s]) out[s] = 1; }); }); return out; }
  function core(w) { var s = w.replace(/^(وال|ال)/, ''); return ROOT[w] || ROOT[s] || s; }

  var KIDS = 'اطفال', WEAK = { 'شعر': 1, 'اطفال': 1 };
  /** The owner's services the words name: sure ones, and groups the words fit equally. */
  function services(T, t) {
    var said0 = {}; t.trim().split(' ').forEach(function (w) { stems(w).forEach(function (x) { said0[x] = 1; }); }); var own = / [لو]?(بنتي|ولدي|daughter|son|boy|girl) /.test(t);
    var S = T.services.map(function (s) { var k = {}; norm(s.name).trim().split(' ').forEach(function (w) { if (w && !STOP[w]) k[core(w)] = 1; }); return { id: s.id, k: Object.keys(k), w: norm(s.name).trim().split(' ').filter(function (w) { return !STOP[w]; }) }; }), known = {}; S.forEach(function (s) { s.k.forEach(function (x) { known[x] = 1; }); });
    var said = roots(t.trim().split(' '), known); own = own && !said[KIDS] && known[KIDS]; if (own) said[KIDS] = 1; var hit = S.map(function (s) { return { id: s.id, h: s.k.filter(function (x) { return said[x]; }), n: s.k.length, k: s.k, w: s.w }; }).filter(function (s) { return s.h.length; });
    var inside = function (a, b) { return a.h.every(function (x) { return b.h.indexOf(x) >= 0; }); }, weak = function (a) { return a.h.every(function (x) { return WEAK[x]; }); };
    var all = hit; // «أصبغ شعري» is the colour and not the cut: «hair» and «child» alone name a service only when nothing else does
    if (hit.some(function (a) { return !weak(a); })) hit = hit.filter(function (a) { return !weak(a); });
    // «قص أطفال» holds more of the message than «قص شعر»
    hit = hit.filter(function (a) { return !hit.some(function (b) { return b !== a && inside(a, b) && b.h.length > a.h.length; }); });
    var out = { sure: [], ask: [] }, used = {}; hit.forEach(function (a) {
      if (used[a.id]) return; var same = hit.filter(function (b) { return inside(a, b) && inside(b, a); }), l; same.forEach(function (b) { used[b.id] = 1; });
      // a son or a daughter may be grown: the children's service is asked about, not taken
      if (own && !weak(a) && a.k.indexOf(KIDS) >= 0) { l = all.filter(function (b) { return b.k.indexOf(KIDS) < 0 && b.h.length && !weak(b) && b.h.every(function (x) { return a.h.indexOf(x) >= 0; }); }); if (l.length) { out.ask.push(l.concat(same).map(function (b) { return b.id; })); return; } }
      l = said[KIDS] ? same : same.filter(function (b) { return b.k.indexOf(KIDS) < 0; }); if (l.length) same = l; l = same.filter(function (b) { return b.h.length === b.n && b.w.every(function (x) { return stems(x).some(function (y) { return said0[y]; }); }); }); if (l.length === 1) same = l; // «تنظيف» is the service named just that, before «تنظيف بشرة»
      if (same.length === 1) out.sure.push(same[0].id); else out.ask.push(same.map(function (b) { return b.id; }));
    }); out.kids = Boolean(said[KIDS]); return out;
  }

  var NUM = {}; ['وحده|واحده|one|الواحده', 'ثنتين|اثنين|ثنتان|two|الثانيه', 'ثلاث|ثلاثه|three|الثالثه', 'اربع|اربعه|four|الرابعه', 'خمس|خمسه|five|الخامسه', 'ست|سته|six|السادسه', 'سبع|سبعه|seven|السابعه', 'ثمان|ثمانيه|ثماني|eight|الثامنه', 'تسع|تسعه|nine|التاسعه', 'عشر|عشره|ten|العاشره', 'احدعش|احد عشر|eleven', 'اثنعش|اثنا عشر|twelve'].forEach(function (r, i) { W(r).forEach(function (w) { NUM[w] = i + 1; }); });
  var AM = /(صباح|الصبح|صبح|الفجر|\bam\b|\ba\.m\b|morning)/, PM = /(مساء|العصر|عصر|المغرب|مغرب|العشاء|عشاء|الليل|ليل|\bpm\b|\bp\.m\b|evening|night|afternoon|tonight)/, NOON = /(الظهر|ظهر|noon)/;
  function openAt(T, date, m) { return M.open(T, date).some(function (p) { return m >= p[0] && m < p[1] || m + 1440 >= p[0] && m + 1440 < p[1]; }); }
  /** One clock time as people write it → the minutes it may mean. */
  function clock(T, date, h, m, near) {
    if (h > 24 || m > 59) return []; if (h >= 13 || h === 0) return [(h % 24) * 60 + m];
    var a = (h % 12) * 60 + m, p = a + 720; if (AM.test(near)) return [a]; if (PM.test(near)) return [h === 12 && /(ليل|night)/.test(near) ? 0 : p]; if (NOON.test(near)) return [h >= 10 && h < 12 ? a : p];
    var l = [a, p].filter(function (x) { return openAt(T, date, x); }); return l.length ? l : [p];
  }
  var MARK = '(?:الصبح|صباحا?|ص|العصر|عصرا?|المغرب|مغرب|العشاء|عشاء|بالليل|بليل|الليل|ليلا|مساء|المساء|م|الظهر|ظهرا?|الفجر|am|pm|a\\.m|p\\.m|in the morning|in the evening|in the afternoon|at night|tonight)', FR = '(?: ?و ?(?:نصف?|ربع|ثلث)| الا ?(?:ربع|ثلث))', NW = Object.keys(NUM).sort(function (a, b) { return b.length - a.length; }).join('|');
  var UNIT = /^ (?!يوم (?:ال|\d))(ريال|سنه|سنوات|سنين|اشخاص|شخص|انفار|دقيقه|دقايق|ساعات|ايام|يوم|ايام|people|persons|sar|minutes|mins|hours|years|days|kids|children|اطفال|بنات|اولاد|عيال|مرات|جلسات)(?= )/;
  /** Every time in the message, in order: {h, m, near, how: 'at'|'after'|'before'|'about', tie: 'to'|'or'|'' (how it hangs on the time before), aim (the time wanted instead)}. */
  function times(t, free) {
    t = t.replace(new RegExp(' (?:عال|علي ال|ع ال|الساعه ال)(?=(?:' + NW + ') )', 'g'), ' الساعه ').replace(/ (?:at |12 )?noon(?= )/, ' 12 pm').replace(new RegExp(' (?:a )?(half past|quarter past|quarter to) (\\d{1,2}|' + NW + ')(?= )', 'g'), function (x, k, h) { h = NUM[h] || +h; return k === 'half past' ? ' ' + h + ':30' : k === 'quarter past' ? ' ' + h + ':15' : ' ' + (h - 1 || 12) + ':45'; }).replace(/(\d)(am|pm|ص|م)(?= )/g, '$1 $2').replace(/(\d)-(\d)/g, function (x, a, b, i, all) { return /^\d{1,2}(:\d\d)?-\d{1,2}(:\d\d)? /.test(all.slice(all.lastIndexOf(' ', i) + 1)) ? a + ' الى ' + b : x; });
    var re = new RegExp(' ((?:(?:من بعد|من قبل|بعد|عقب|قبل|حدود|حوالي|تقريبا|علي|من|بين|او|الى|الي|لين|حتي|و|ل|after|before|around|about|at|by|from|between|or|to|till|until|and|for) )*)((?:و|ب|ل|لل)?(?:الساعه|ساعه|س) |للساعه )?(\\d{1,2}|' + NW + ')(?:[:.](\\d{2}))?(' + FR + ')?( oclock| o clock)?( ' + MARK + ')?(?= )', 'g'), out = [], m, end = -1;
    while ((m = re.exec(t))) {
      var pre = ' ' + m[1], rest = t.slice(m.index + m[0].length), before = t.slice(0, m.index + 1), named = Boolean(m[2] || m[6]), mark = (m[7] || '').trim(), fr = m[5] || '', joined = out.length && m.index === end; re.lastIndex = m.index + m[0].length;
      var link = joined && / (الى|الي|لين|حتي|to|till|until|ل) $/.test(pre) ? 'to' : joined && / (و|and) $/.test(pre) && out[out.length - 1].span ? 'to' : joined && / (او|or) $/.test(pre) ? 'or' : '';
      if (MONTH.test(rest) || MONTH.test(before.split(' ').slice(-2, -1)[0] ? ' ' + before.split(' ').slice(-2, -1)[0] + ' ' : '') && !named) continue; if (!named && / (يوم|تاريخ) $/.test(before)) continue; if (!named && UNIT.test(rest)) continue;
      var word = Boolean(NUM[m[3]]), how = / (بعد|عقب|after) /.test(pre) ? 'after' : / (قبل|before|by) /.test(pre) ? 'before' : / (حدود|حوالي|تقريبا|around|about) /.test(pre) || / (تقريبا|or so|ish)(?= )/.test(rest.slice(0, 10)) ? 'about' : / (من|from) $/.test(pre) ? 'after' : 'at', span = / (بين|من|between|from) $/.test(pre), soon = new RegExp('^ (الى|الي|لين|حتي|to|till|until|او|or|و|and) (?:الساعه )?(?:\\d{1,2}|' + NW + ')(?:[:.]\\d\\d)?(?:' + FR + ')?(?: ' + MARK + '| )').test(rest) && (span || !word && !/^ (و|and) /.test(rest));
      if (!named && !mark && !m[4] && !fr && !link && !(how !== 'at' && !span) && !(span && (soon || !word)) && !(soon && !word) && !(/ (at|at about|to|الي|الى) $/.test(pre)) && !(/ (اخليه|اخليها|نخليه|خلوه|خليه|اقدمه|اخره|اغيره) $/.test(before))) { if (!word && +m[3] >= 1 && +m[3] <= 12 && AFTERDAY.test(before)) { if (free && !/ (بكره|بكرا|باكر|غدا|غد|اليوم|الليله|today|tomorrow|tonight|_+) $/.test(before) && free(+m[3])) { out.loose = +m[3]; continue; } } else if (word || !/^\d{1,2}$/.test(m[3]) || +m[3] > 12 || !/^ (فاضي|فاضيين|متاح|مناسب|يناسب|زين|تمام)/.test(rest)) continue; }
      var h = NUM[m[3]] || +m[3], min = +(m[4] || 0); if (h > 24 || min > 59) continue; if (/نص/.test(fr)) min = 30; else if (/الا ?ربع/.test(fr)) { h = h - 1 || 12; min = 45; } else if (/ربع/.test(fr)) min = 15; else if (/الا ?ثلث/.test(fr)) { h = h - 1 || 12; min = 40; } else if (/ثلث/.test(fr)) min = 20;
      out.push({ h: h, m: min, near: mark === 'ص' ? 'صباح' : mark === 'م' ? 'مساء' : mark, how: how, span: span, tie: link, aim: / (الى|الي|ل|to) $/.test(pre) || /^(لل|ل)/.test(m[2] || '') }); end = m.index + m[0].length;
    }
    out.forEach(function (x, i) { var y = out[i + 1]; if (y && y.tie && !x.near && y.near && x.h < 12 && (x.h <= y.h || y.h === 12)) x.near = y.near; }); return out; // «من 4 إلى 6 العصر»
  }
  var DAYS = [['الاحد', 'احد', 'sunday', 'sun'], ['الاثنين', 'اثنين', 'الاتنين', 'monday', 'mon'], ['الثلاثاء', 'ثلاثاء', 'الثلوث', 'tuesday', 'tue', 'tues'], ['الاربعاء', 'اربعاء', 'الربوع', 'wednesday', 'wed'], ['الخميس', 'خميس', 'thursday', 'thu', 'thurs'], ['الجمعه', 'جمعه', 'friday', 'fri'], ['السبت', 'سبت', 'saturday', 'sat']];
  var MON = ['يناير|january|jan', 'فبراير|february|feb', 'مارس|march|mar', 'ابريل|april|apr', 'مايو|may', 'يونيو|june|jun', 'يوليو|july|jul', 'اغسطس|august|aug', 'سبتمبر|september|sep|sept', 'اكتوبر|october|oct', 'نوفمبر|november|nov', 'ديسمبر|december|dec'].map(W);
  var MONTH = new RegExp('^ (?:of )?(' + [].concat.apply([], MON).join('|') + ')(?= )'), HIJRI = / (محرم|صفر|ربيع الاول|ربيع الاخر|ربيع الثاني|جمادي الاولي|جمادي الاخره|جمادي الثانيه|رجب|شعبان|رمضان|شوال|ذو القعده|ذي القعده|ذو الحجه|ذي الحجه) /;
  function has(t, w) { return t.indexOf(' ' + w + ' ') >= 0; }
  var AFTERDAY = new RegExp(' (?:[لبو]?(?:' + [].concat.apply([], DAYS).join('|') + '|بكره|بكرا|باكر|غدا|غد|اليوم|الليله|today|tomorrow|tonight|_+)) $');
  function dates(t, now) {
    var out = [], not = [], ask = null, wd = M.weekday(now.date), m, NO = / (الا|ماعدا|ما عدا|غير|مو|مب|except|but not|not)( on| يوم)? $/;
    var put = function (d, i, was) { if (!d) return; if (NO.test(t.slice(0, i + 1))) { not.push(d); return; } if (!out.some(function (x) { return x.d === d; })) out.push({ d: d, i: i, w: was || '' }); };
    var mask = function (m) { t = t.slice(0, m.index + 1) + '_'.repeat(m[0].length - 1) + t.slice(m.index + m[0].length); };
    var word = function (l, k) { W(l).forEach(function (w) { [w, 'ل' + w, 'ب' + w].forEach(function (x) { var i = t.indexOf(' ' + x + ' '); if (i >= 0) { put(M.add(now.date, k), i); t = t.slice(0, i + 1) + '_'.repeat(x.length) + t.slice(i + 1 + x.length); } }); }); };
    word('بعد بكره|بعد بكرا|بعد باكر|بعد غدا|بعد غد|عقب بكره|the day after tomorrow|day after tomorrow|بعد يومين|in two days|in 2 days', 2); word('بعد اسبوع|in a week', 7); word('بعد اسبوعين|in two weeks', 14); word('بكره|بكرا|باكر|غدا|غد|tomorrow|tmrw|tmr', 1); word('اليوم|الليله|today|tonight|الحين|now', 0);
    if ((m = new RegExp(' (?:بعد|in) (\\d{1,2}|' + NW + ') (?:ايام|يوم|days)(?= )').exec(t))) put(M.add(now.date, NUM[m[1]] || +m[1]), m.index);
    // «يوم 5 يناير», «5/1», «January 5»; a day that has passed this year is next year's
    var y = +now.date.slice(0, 4), today = M.num(now.date), real = function (d, mo) { if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return null; for (var k = 0; k < 2; k++) { var s = y + k + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); if (M.iso(M.num(s)) === s && M.num(s) >= today) return s; } return null; };
    var by = {}, exact = false; MON.forEach(function (r, i) { r.forEach(function (w) { by[w] = i + 1; }); }); var names = Object.keys(by).join('|');
    [[new RegExp(' (\\d{1,2})(?:st|nd|rd|th)? ?(?:of )?(' + names + ')(?= )', 'g'), 1, 2], [new RegExp(' (' + names + ') (\\d{1,2})(?:st|nd|rd|th)?(?= )', 'g'), 2, 1]].forEach(function (r) { while ((m = r[0].exec(t))) { if (r[1] === 1 && / (الساعه|ساعه|at) $/.test(t.slice(0, m.index + 1))) { r[0].lastIndex = m.index + 2; continue; } put(real(+m[r[1]], by[m[r[2]]]), m.index); mask(m); exact = true; } });
    if (HIJRI.test(t)) t = t.replace(/ \d{1,2}(?= \D)/, function (x, i) { return ' ' + '_'.repeat(x.length - 1); });
    var re = / (\d{1,2})[\/\-](\d{1,2})(?:[\/\-]\d{2,4})?(?= )/g; while ((m = re.exec(t))) { if (/^ \d+-\d+$/.test(m[0]) && +m[1] <= 12 && +m[2] <= 12 && !/ (يوم|تاريخ|on) $/.test(t.slice(0, m.index + 1))) continue; var one = real(+m[1], +m[2]), two = real(+m[2], +m[1]); exact = true; if (one && two && one !== two && M.num(one) - today > 60 && M.num(two) - today <= 60 || !one && two) ask = { k: 'date', of: [two, one].filter(Boolean) }; put(one || two, m.index); mask(m); }
    if (!exact && !HIJRI.test(t) && (m = / (?:يوم|تاريخ|the) (\d{1,2})(?:st|nd|rd|th)?(?= )/.exec(t))) for (var k = 0; k < 62; k++) { var d0 = M.add(now.date, k); if (+d0.slice(8) === +m[1]) { put(d0, m.index); mask(m); exact = true; break; } }
    if (HIJRI.test(t)) ask = { k: 'hijri', of: [] };
    var week = / (الاسبوع (الجاي|القادم|المقبل|اللي بعده)|next week) /.test(t), sun = (7 - wd) % 7 || 7;
    DAYS.forEach(function (r, i) { var seen = false; r.forEach(function (w) { [w, 'ل' + w, 'لل' + w.replace(/^ال/, ''), 'ب' + w, 'و' + w].forEach(function (x) {
      if (seen || !has(t, x) || /^[بلو]?(ثلاثاء|اربعاء|احد|سبت|اثنين)$/.test(x) && !has(t, 'يوم ' + x)) return; seen = true; var at = t.indexOf(' ' + x + ' '), n = (i - wd + 7) % 7, next = /^ (الجاي|الجايه|القادم|القادمه|المقبل|المقبله)/.test(t.slice(at + x.length + 1)) || / next $/.test(t.slice(0, at + 1)), d = week ? M.add(now.date, sun + i) : M.add(now.date, n);
      if (exact && out.some(function (o) { return M.weekday(o.d) === i; })) return; // «الخميس 7 يناير»: the date says which Thursday
      if (exact && out.length === 1) { ask = { k: 'date', of: [out[0].d, d] }; return; } // the day and the date do not agree
      if (n === 0 && !week) { if (next) d = M.add(d, 7); else if (!out.length) ask = { k: 'date', of: [d, M.add(d, 7)] }; else if (out[0].d === d) return; } else if (next && n <= 2 && !week) ask = { k: 'date', of: [d, M.add(d, 7)] };
      put(d, at);
    }); }); });
    if (!out.length && week) { ask = { k: 'date', of: [0, 1, 2, 3, 4, 5, 6].map(function (k) { return M.add(now.date, sun + k); }) }; }
    if (!out.length && / (نهايه الاسبوع|الويكند|ويكند|weekend) /.test(t)) ask = { k: 'date', of: [0, 1, 2, 3, 4, 5, 6].map(function (k) { return M.add(now.date, k); }).filter(function (d) { return M.weekday(d) >= 5; }) };
    var eve = / ليله (\S+) /.exec(t); if (eve && dayName(eve[1]) && out.length === 1) ask = { k: 'date', of: [M.add(out[0].d, -1), out[0].d] }; // «ليلة السبت» is Friday's night to many
    if (out.length === 1 && / (قبلها|قبله|the day before|day before) /.test(t)) ask = { k: 'date', of: [M.add(out[0].d, -1), out[0].d] }; if (out.length === 1 && / (بعدها بيوم|بعده بيوم|the day after) /.test(t)) ask = { k: 'date', of: [M.add(out[0].d, 1), out[0].d] };
    if (ask && ask.of.length) ask.of = ask.of.filter(function (d) { return M.num(d) >= today; });
    out.sort(function (a, b) { return a.i - b.i; }); return { list: out, ask: ask, not: not, t: t };
  }

  var NOTNAME = {}; W('ابي|ابغي|ابغا|اريد|اود|بغيت|عندي|كنت|حاب|حابه|حجزت|احتاج|ودي|زبون|زبونه|زبونتكم|عميل|عميله|عميلتكم|جديد|جديده|اقدر|ممكن|موجود|موجوده|فاضي|فاضيه|متاخر|متاخره|جاي|جايه|بجي|باجي|بكره|اليوم|الحين|من|في|و|مع|بس|اللي|looking|here|going|trying|not|a|an|the|new|interested|calling|writing|sorry|free|available|coming|just|also|really|very|happy|afraid|late|running|on|at|in|to|from|good|ok|okay|fine|busy|your|using|back|sure|glad|done|thinking|hoping|planning|out|away|is|for|regarding|about').forEach(function (w) { NOTNAME[w] = 1; });
  /** The name the customer gives. «أنا …» counts only where a name can stand: alone in its phrase, or before «ابي» and the like. */
  function nameOf(raw) {
    var r = /(^|[\s،,.!؟?\n])(معك[م]?|معاك[م]?|[اأ]نا|اسمي|الاسم|باسم|my name is|my name['’]s|this is|i am|i['’]?m|name)\s*[:：]?\s+([\p{L}'’\-]{2,20})(?:[ \t]+([\p{L}'’\-]{2,20}))?(?:[ \t]+([\p{L}'’\-]{2,20}))?/giu, x;
    while ((x = r.exec(raw))) {
      var w = [x[3], x[4], x[5]].filter(Boolean), k = w.map(M.key), stop = function (q) { return NOTNAME[q] || STOP[q] || ROOT[q] || NUM[q] || /^و?(ا?ب[يغ]|ا?ريد|ا?حجز|موعد|نبي|نبغ|شكر|عند|هل|متي|كم|يوم|الساع|اختي|اخوي|امي|بنتي|ولدي|زوج|صديق)/.test(q) || /^(can|could|i|we|would|do|need|want|book|please|thanks|thank|again|speaking|calling|from|my|you)$/.test(q); };
      r.lastIndex = x.index + x[1].length + x[2].length; if (stop(k[0])) continue; var n = 1; if (/^(ام|ابو|بو|بن|عبد|عبدال)$/.test(k[0])) { if (!k[1] || stop(k[1])) continue; n = 2; }
      if (/^[a-z]/i.test(w[0])) { while (n < w.length && /^[A-Z]/.test(w[n]) && !stop(k[n])) n++; if (/^(i|this)/i.test(x[2]) && !/^[A-Z]/.test(w[0]) && k[1] && !stop(k[1])) continue; }
      else { while (n < w.length && /^(ال|بن|بنت|ابو)/.test(k[n]) && !stop(k[n]) && !dayName(k[n])) n++; if (/نا$/.test(x[2]) && k[n] && !stop(k[n])) continue; }
      return M.clean(w.slice(0, n).join(' '));
    } x = /[-–—]\s*(\p{Lu}[\p{L}'’]{1,20}|[\u0621-\u064a]{3,20})\s*$/u.exec(raw); return x && !NOTNAME[M.key(x[1])] ? x[1] : '';
  }
  function dayName(k) { return DAYS.some(function (r) { return r.indexOf(k) >= 0; }) || /^(الصبح|العصر|الظهر|المغرب|العشاء|الليله|المساء)$/.test(k); }

  var HEAD = /^\[?(\d{1,4})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?[,،]?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?\s?m\.?|ص|م)?\s*(?:\]|\s-|-)\s*([^:\n]{1,60}):\s*(.*)$/i;
  /** Messages copied out of WhatsApp carry the day, the time and the sender: [{who, day: [n, n, n], text}]; a plain message is one without a sender. */
  function split(raw) { var out = []; raw.split(/\r?\n/).forEach(function (line) { var m = HEAD.exec(line.trim()); if (m) out.push({ who: M.clean(m[4].replace(/^~\s*/, '')), day: [+m[1], +m[2], +(m[3] || 0)], text: m[5] }); else if (out.length) out[out.length - 1].text += '\n' + line; else if (line.trim()) out.push({ who: '', day: null, text: line }); }); return out; }

  /** The consonants of a name, so that «Sarah» puts «سارة» first among those asked about. It only orders the question; it never answers it. */
  function skel(n) { var A = { 'ب': 'b', 'ت': 't', 'ث': 't', 'ج': 'j', 'ح': 'h', 'خ': 'k', 'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 's', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'غ': 'g', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h' }; return (/[a-z]/.test(n) ? n.replace(/kh|q|c(?!h)/g, 'k').replace(/sh/g, 's').replace(/th/g, 't').replace(/gh/g, 'g').replace(/[aeiouwy'’\-]/g, '') : n.split('').map(function (c) { return A[c] || ''; }).join('')).replace(/(.)\1+/g, '$1').replace(/h$/, ''); }
  function hear(T, text, now, who) {
    var raw = digits(String(text || '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\u00a0|\u202f/g, ' ')).slice(0, 4000), l = split(raw), from = []; l.forEach(function (x) { if (x.who && from.indexOf(x.who) < 0) from.push(x.who); });
    var out = { act: 'new', asks: [], name: '', phone: '', lang: 'ar', svc: [], staff: null, was: null, date: null, part: 'any', exact: null, range: null, same: false, loose: '', not: [], said: [], unsure: [] };
    if (from.length > 1 && !who) { out.unsure.push({ k: 'who', of: from }); return out; } if (who) l = l.filter(function (x) { return x.who === who; }); if (from.length === 1) who = from[0];
    var day = l.length && l[l.length - 1].day; raw = l.map(function (x) { return x.text; }).join('\n'); out.lang = (raw.match(/[\u0600-\u06ff]/g) || []).length * 2 >= (raw.match(/[a-z]/gi) || []).length ? 'ar' : 'en'; var said = function (k) { if (out.said.indexOf(k) < 0) out.said.push(k); };
    // a message from another day: «بكرة» in it is the day after it was sent
    if (day) { var y = day[2] ? (day[2] < 100 ? 2000 + day[2] : day[2]) : +now.date.slice(0, 4), can = (day[0] > 31 ? [[day[2], day[1], day[0]]] : [[day[0], day[1], y], [day[1], day[0], y], [day[0], day[1], y - 1], [day[1], day[0], y - 1]].slice(0, day[2] ? 2 : 4)).map(function (d) { return d[2] + '-' + ('0' + d[1]).slice(-2) + '-' + ('0' + d[0]).slice(-2); }).filter(function (s) { var n = M.num(s); return n >= 0 && M.iso(n) === s && n <= M.num(now.date) && n > M.num(now.date) - 60; }); if (can.length && can.indexOf(now.date) < 0) { out.sent = can.sort().pop(); if (can.length > 1 && can[0] !== out.sent) out.unsure.push({ k: 'sent', of: can }); } }
    var tel = raw.replace(/(\d)[ \-]+(?=\d)/g, '$1').match(/(?:\+|00)\d{10,15}(?!\d)|(?:966)?0?5\d{8}(?!\d)/), sent = who && M.phone(who) ? who.replace(/[^\d+]/g, '') : ''; if (tel || sent) { out.phone = tel ? tel[0] : sent; said('phone'); }
    out.name = nameOf(raw) || (who && !sent && /\p{L}/u.test(who) ? who : ''); if (out.name) said('name');
    var t = norm(raw.replace(/(?:\+|00)?\d(?:[ \-]?\d){8,14}(?!\d)/g, ' ')).replace(/ (مساء|صباح) (الخير|النور|الورد|الفل|الياسمين)(?= )/g, ' ').replace(/ good (morning|evening|afternoon)(?= )/g, ' ').replace(/ الله يسعد (مساكم|صباحكم|مساك|صباحك)(?= )/g, ' ');
    // what they want: a new visit, another time, no visit, or only an answer
    var cant = / (ما|مو|مب|ماني|مش) (راح |رح |ب)?(اقدر|قادر|قادره|جاي|جايه|بجي|يمديني|يناسبني) |ما راح اجي|can t (make|come)|cant (make|come)|cannot (make|come)|won t be able/.test(t);
    if (/ (الغي|الغاء|الغوا|الغيت|تلغي|تلغون|نلغي|بلغي|كنسل|كنسلوا|اكنسل|cancel|cancelling|canceling) /.test(t)) out.act = 'cancel'; else if (/ (اغير|تغيير|نغير|تغيرون|تغير|غيروا|غيرو|اجل|تاجيل|ااجل|اوجل|ناجل|نوجل|تاجلون|اجلوا|انقل|نقل|تنقلون|اقدمه|اقدم|نقدم|تقديم|اخره|ابدل|اغيره|اغيرها|اجله|reschedule|rescheduled|move|postpone|change) /.test(t) && !/ (تغيير|تغير|اغير|change) (my |the )?(لون|زيت|شعر|شعري|لوني|color|colour|oil|hair)/.test(t) || new RegExp(' (?:بدل|بدال|instead of) (?:يوم )?(?:' + [].concat.apply([], DAYS).join('|') + ') ').test(t)) out.act = 'move'; else if (cant && / (عندي موعد|موعدي|حجزي|my (appointment|booking|visit)|make it) /.test(t) || cant && !/ (ابي|ابغي|ابغا|احجز|book) /.test(t)) out.act = 'cancel';
    var qs = t.replace(/ و(?=(بكم|كم|السعر|سعر|الاسعار|اسعار|تفتح|متي|وين|فاتحين|موقع|الموقع|دوامكم))/g, ' '); if (/ (بكم|كم سعر|السعر|سعر|اسعار|الاسعار|اسعاركم|كم تكلف|تكلفه|price|prices|how much|cost) /.test(qs) || / كم (ال|تاخذون|ياخذ|حق)/.test(qs)) out.asks.push('price'); if (/ (فاتحين|تفتحون|تفتح|دوامكم|اوقات العمل|ساعات العمل|متي تفتحون|open|opening hours) /.test(qs)) out.asks.push('open'); if (/ (وين|موقعكم|الموقع|لوكيشن|عنوانكم|location|address|where) /.test(qs)) out.asks.push('where');
    if (/ (نفس (موعدي|الموعد|الخدمه|حجزي) (السابق|الماضي|اللي راح|القديم|الاول)|زي المره|مثل المره|كالمره|same as (last|before)|the usual|كالعاده|زي العاده|مثل العاده)/.test(t)) out.again = true; else if (out.act === 'new' && / (عندي موعد|عندي حجز|موعدي|حجزي|موعدنا|حجزنا|الموعد حق|my appointment|my booking|our booking|our appointment|i have an appointment|i have a booking) /.test(t)) out.act = / (اخليه|اخليها|نخليه|نخليها|يصير|يكون|خلوه|خليه|make it) /.test(t) ? 'move' : 'about';
    // a thing they do not want is not a thing they asked for
    t = t.replace(/ (بدون|من غير|بلا|without|no) \S+(?= )/g, ' '); var neg = / (ما ابي|ما ابغي|لا اريد|مو|مب|don t want|not) /.test(t); if (neg) out.unsure.push({ k: 'negative', of: [] }); t = t.replace(/ (مو|مب|not)( in| on| at)?( the)?( يوم| الساعه)? (?!مع |with )\S+(?= )/g, ' ');
    t = t.replace(/ (beard|لحيه|ذقن) (trim|cut|shave)(?= )/g, ' $1').replace(/ (?:قص|احلق|حلاقه|اقص|يقص|trim|cut|تحديد|تخفيف)( my| the)? (?=(?:ال)?(?:لحيه|لحيتي|ذقن|دقن|ذقني|دقني|beard) )/g, ' ');
    var s = services(T, t); out.svc = s.sure; if (s.sure.length) said('svc'); s.ask.forEach(function (x) { out.unsure.push({ k: 'svc', of: x }); });
    var other = {}; t.trim().split(' ').forEach(function (w) { stems(w).forEach(function (x) { if (ROOT[x] && !WEAK[ROOT[x]] && ROOT[x] !== 'تنظيف' && ROOT[x] !== 'لون') other[ROOT[x]] = w; }); }); T.services.forEach(function (x) { norm(x.name).trim().split(' ').forEach(function (w) { delete other[core(w)]; }); }); Object.keys(other).forEach(function (k) { out.unsure.push({ k: 'nosvc', of: [], word: other[k] }); });
    // more than one person: each needs a visit of their own
    if (/ (شخصين|نفرين|for (two|three|2|3|4)|(two|2|three|3) (people|persons|of us)|لي ?و ?ل|انا و|me and|and (for )?my|myself and) ?/.test(t.replace(/ انا و(ابي|ابغ|اريد|احتاج)/g, ' ')) || new RegExp(' (?:\\d|' + NW + ') ?(?:اشخاص|انفار|اطفال|بنات|اولاد|عيال|kids|children|people)(?= )').test(t) || / (اطفالي|اولادي|عيالي|بناتي|لبناتي|لاولادي|لعيالي|لاطفالي|my (kids|children|sons|daughters|boys|girls)) /.test(t) || / (لي|انا|me) /.test(t) && / و?(لاختي|لاخوي|لامي|لبنتي|لولدي|لزوجتي|لزوجي|لصديقتي|لصديقي) /.test(t)) { out.unsure.push({ k: 'people', of: [] }); }
    // with whom: a team member's name, unless the customer has that name or speaks of a relative
    var me = M.key(out.name).split(' ')[0], KIN = / [لو]?(اختي|اخوي|امي|بنتي|ولدي|زوجتي|زوجي|صديقتي|صديقي|sister|brother|mother|daughter|son|wife|husband|friend) $/, near = {}, shared = {}, first = function (n) { return norm(n).trim().split(' ').filter(function (y) { return !/^(ابو|ام|بن|عبد|dr|mr|ms|mrs|doctor|دكتور|دكتوره|الدكتور|الدكتوره|د|ا|استاذ|استاذه|كابتن)$/.test(y); })[0] || ''; }, kin = {}; T.staff.forEach(function (x) { var f = first(x.name); if (kin[f]) shared[f] = 1; kin[f] = 1; if (/^(ابو|ام|بو)$/.test(norm(x.name).trim().split(' ')[0])) shared[f] = 1; }); T.services.forEach(function (x) { norm(x.name).trim().split(' ').forEach(function (y) { shared[y] = 1; }); }); var people = T.staff.filter(function (x) { var k = norm(x.name).trim(), f = first(x.name), w = [k].concat(f && f.length > 2 && !shared[f] ? [f] : []); if (!k) return false; return w.some(function (n) { return n !== me && ['', 'ل', 'و', 'عند '].some(function (p) { var i = t.indexOf(' ' + p + n + ' '); if (i < 0 || KIN.test(t.slice(0, i + 1))) return false; near[x.id] = / (غير|مو مع|مو|except|not with|not) $/.test(t.slice(0, i + 1)); return true; }); }); });
    var no = people.filter(function (x) { return near[x.id]; }), yes = people.filter(function (x) { return !near[x.id]; }); if (no.length) out.unsure.push({ k: 'staff', of: T.staff.filter(function (x) { return no.indexOf(x) < 0; }).map(function (x) { return x.id; }) }); else if (yes.length === 1) { out.staff = yes[0].id; said('staff'); } else if (yes.length > 1) out.unsure.push({ k: 'staff', of: yes.map(function (x) { return x.id; }) });
    else if (T.staff.length > 1) { var w = / (?:مع|عند|with) (?:(?:ال)?(?:دكتور|دكتوره|استاذ|كوافيره|كوافير|حلاق|dr) )?([\p{L}]{3,}) /u.exec(t); if (w && !NOTNAME[w[1]] && !ROOT[w[1]] && !dayName(w[1]) && !KIN.test(' ' + w[1] + ' ') && !/^(اي|احد|شكر|الشكر|السلام|you|your|my|the|any|anyone|someone|thanks|some|him|her)/.test(w[1])) { var bones = skel(w[1]), like = T.staff.filter(function (x) { return skel(first(x.name)) === bones; }); out.unsure.push({ k: 'staff', of: like.concat(T.staff.filter(function (x) { return like.indexOf(x) < 0; })).map(function (x) { return x.id; }), word: w[1] }); } }

    var night = / (الليله|tonight) /.test(t), base = out.sent ? { date: out.sent, min: 0 } : now, d = dates(t, base), days = d.list.map(function (x) { return x.d; }); out.not = d.not;
    if (out.act === 'cancel' && cant && !/ (الغي|الغاء|كنسل|cancel) /.test(t) && (days.length > 1 || / (خلوها|خلها|خليها|بدلها|غيره|ثاني|instead|another|other) /.test(t))) out.act = 'move';
    if (out.act === 'move' && days.length === 2) { var swap = / (بدل|بدال|بدلا من|instead of|rather than)( يوم| ال)? ?$/.test(t.slice(0, d.list[1].i + 1)); out.was = days[swap ? 1 : 0]; days = [days[swap ? 0 : 1]]; if (d.ask && d.ask.of[0] === out.was) d.ask = null; }
    if (d.ask) out.unsure.push(d.ask); if (days.length) { out.date = days[0]; said('date'); if (days.length > 1 && !(d.ask && d.ask.k === 'date')) out.unsure.push({ k: 'date', of: days }); } if (out.date && M.num(out.date) < M.num(now.date)) { out.unsure.push({ k: 'gone', of: [out.date] }); out.date = null; }

    when(T, d.t, out, now, said, night); if (out.act === 'new' && !out.asks.length && !out.again && !out.unsure.length && !['svc', 'date', 'time'].some(function (k) { return out.said.indexOf(k) >= 0; }) && !/ (موعد|موعدا|مواعيد|حجز|احجز|نحجز|احجزولي|حجوزات|فاضي|فاضيين|فاضيه|مجال|متاح|متوفر|book|booking|appointment|available|availability|free|slot|slots) /.test(t)) out.act = 'none'; return out;
  }
  /** The time they want: one minute, a stretch, a part of the day, or a question. */
  function when(T, t, out, now, said, night) {
    var day = out.date || now.date, whole = [[/(صباح|الصبح|الفجر|morning)/, 'صباح'], [/ (الظهر|ظهرا|noon) /, 'ظهر'], [/(مساء|العصر|عصرا|المغرب|العشاء|الليل|بالليل|evening|night|afternoon)/, 'مساء']].filter(function (p) { return p[0].test(t); }), hint = whole.length === 1 ? whole[0][1] : !whole.length && night ? 'مساء' : '', tl = times(t, function (n) { return M.weekday(day.slice(0, 8) + ('0' + n).slice(-2)) === M.weekday(day) && +day.slice(8) !== n || +day.slice(8) === n; }), l = tl.map(function (x) { var v = clock(T, day, x.h, x.m, x.near || hint); return { x: x, v: v }; }).filter(function (x) { return x.v.length; });
    var range = function (a, b) { out.part = 'range'; out.range = [a, b]; said('time'); }, ask = function (v, how) { out.unsure.push({ k: 'time', of: v.filter(function (x, i) { return v.indexOf(x) === i; }), how: how }); }, last = function (z) { return z.v[z.v.length - 1]; }, m;
    if (tl.loose && !l.length) out.unsure.push({ k: 'number', of: [tl.loose] });
    if (out.act === 'move' && l.length === 2) l = l[0].x.aim && !l[1].x.aim ? [l[0]] : [l[1]]; if (out.act === 'move' && l.length === 1) l[0].x.tie = '';
    if (l.length === 2 && l[1].x.tie === 'to') { var hi = last(l[1]), lo = l[0].v.filter(function (v) { return v < hi; }).pop(); if (lo === undefined && hi + 1440 <= 2160) { hi += 1440; lo = last(l[0]); } if (lo !== undefined) { range(lo, hi); return; } }
    if (l.length > 1 && l.every(function (z) { return z.v.join() === l[0].v.join(); })) l = [l[0]];
    if (l.length > 1) { ask([].concat.apply([], l.map(function (z) { return z.v.length > 1 ? [last(z)] : z.v; })), 'at'); return; }
    if (l.length === 1) {
      var z = l[0], how = z.x.how, v = z.v[0]; if (/ (بعده|بعدها|after that) /.test(t) && how === 'at') how = 'after'; if (z.v.length > 1) { ask(z.v, how); return; }
      if (how === 'after') range(v, 2160); else if (how === 'before') range(0, v); else if (how === 'about') { range(Math.max(0, v - 30), v + 30); out.loose = 'about'; } else { out.part = 'exact'; out.exact = v; said('time'); } if (/ (او|or) (بعد |قبل |the |in the |after )?(الصبح|الظهر|العصر|المغرب|العشاء|المساء|الليل|بالليل|morning|noon|afternoon|evening|night|any)/.test(t)) out.unsure.push({ k: 'more', of: [] }); return;
    }
    if (/ نفس (الوقت|الساعه)|same time /.test(t)) { out.same = true; said('time'); return; }
    if ((m = / (?:بعد|in) (نص ساعه|نصف ساعه|ساعه ونص|ساعه|ساعتين|half an hour|an hour|two hours)(?= )/.exec(t)) && !out.date) { out.date = now.date; out.part = 'exact'; out.exact = Math.ceil((now.min + { 'نص ساعه': 30, 'نصف ساعه': 30, 'ساعه ونص': 90, 'ساعه': 60, 'ساعتين': 120, 'half an hour': 30, 'an hour': 60, 'two hours': 120 }[m[1]]) / 5) * 5; said('date'); said('time'); return; }
    // prayer times move with the season and the city: a usual hour is taken, and named so (loose)
    var mo = +day.slice(5, 7), hot = mo >= 4 && mo <= 9, P = [['isha', / (بعد|عقب) (صلاه )?العشاء /, hot ? 1230 : 1170, 2160], ['maghrib', / (بعد|عقب) (صلاه )?المغرب /, hot ? 1140 : 1065, 2160], ['asr', / (بعد|عقب) (صلاه )?العصر /, 945, 2160], ['isha', / قبل (صلاه )?العشاء /, 720, hot ? 1200 : 1140], ['asr', / قبل (صلاه )?العصر /, 600, 915], ['maghrib', / قبل (صلاه )?المغرب /, 720, hot ? 1110 : 1035], ['dhuhr', / (بعد|عقب) (صلاه )?الظهر /, 735, 2160], ['noon', / قبل (صلاه )?الظهر | before noon /, 0, 720], ['friday', / (بعد|عقب) (صلاه )?(الجمعه|الصلاه) /, 780, 2160], ['work', / (بعد|عقب) (الدوام|الشغل|العمل|دوامي|شغلي) | after work /, 1020, 2160]].filter(function (p) { return p[1].test(t); })[0];
    if (P) { range(P[2], P[3]); out.loose = P[0]; return; }
    var q = [[/ (الصبح|الصباح|صباحا?|بدري|الضحي|morning) /, 'p0'], [/ (الظهر|ظهرا|بعد الظهر|noon|afternoon) /, 'p1'], [/ (العصر|عصرا?|المغرب|late afternoon) /, 'p2'], [/ (المساء|مساء|الليل|بالليل|بليل|العشاء|evening|night) /, 'p3']].filter(function (p) { return p[0].test(t); });
    if (!q.length && night) q = [[0, 'p3']]; if (q.length === 1) { out.part = q[0][1]; said('time'); } else if (q.length > 1) out.unsure.push({ k: 'part', of: q.map(function (x) { return x[1]; }) });
  }
  root.BookingHear = hear;
})(typeof window !== 'undefined' ? window : globalThis);
