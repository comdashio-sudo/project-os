/* Recruitment Assistant, what a CV says about each need of the job. Pure, no document. It finds words and dates; it judges nobody.
   Every answer carries the lines it came from: {state, value, why, lines: [index], jobs}. state: 'found' | 'less' (years found, fewer than wanted) | 'unclear' (the person decides) | 'none' (not written; never "no").
   cv = {lines: [{t, page}], jobs, …} from open(); need = {id, kind: 'years' | 'word' | 'tongue' | 'city', want, words: [..], weight, must}. */
(function (root) {
  'use strict';
  /** For comparing only: what is shown is always the line as it stands in the CV. */
  function norm(s) {
    return String(s || '').normalize('NFKC').replace(/[\u064b-\u0652\u0670\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase().replace(/[’']s\b/g, '').replace(/\s+/g, ' ');
  }
  function root1(w) { // «والمبيعات» meets «مبيعات»; nothing shorter than three letters is cut
    if (/[\u0621-\u064a]/.test(w)) { var m = w.match(/^(?:و|ف)?(?:بال|كال|ال|لل)(.{3,})$/); if (m) w = m[1]; else if (/^و.{4,}$/.test(w)) w = w.slice(1); m = w.match(/^(.{3,}?)(?:ات|ون|ين|يه|ه|ي)$/); return m ? m[1] : w; }
    return w.length > 3 ? w.replace(/(?:ies)$/, 'y').replace(/([^s])s$/, '$1') : w;
  }
  var split = function (s) { return norm(s).split(/[^0-9a-z\u0621-\u064a+#.]+/).map(function (w) { return w.replace(/^\.+|\.+$/g, ''); }).filter(Boolean); }, keys = function (s) { return split(s).map(root1); };
  /** Does a line hold these words, side by side and in order? */
  function holds(line, phrase) { var a = keys(line), b = keys(phrase); if (!b.length) return false; for (var i = 0; i + b.length <= a.length; i++) if (b.every(function (w, k) { return a[i + k] === w; })) return true; return false; }
  var any = function (line, words) { return words.filter(function (w) { return holds(line, w); })[0] || null; };

  /* ---------- dates ---------- */
  var MON = ['يناير|كانون الثاني|january|jan', 'فبراير|شباط|february|feb', 'مارس|اذار|march|mar', 'ابريل|نيسان|april|apr', 'مايو|ايار|may', 'يونيو|حزيران|june|jun', 'يوليو|تموز|july|jul', 'اغسطس|اب|august|aug', 'سبتمبر|ايلول|september|sept|sep', 'اكتوبر|تشرين الاول|october|oct', 'نوفمبر|تشرين الثاني|november|nov', 'ديسمبر|كانون الاول|december|dec'];
  var ANY = MON.join('|').split('|').sort(function (a, b) { return b.length - a.length; }).join('|'), monthOf = function (n) { for (var i = 0; i < 12; i++) if (MON[i].split('|').indexOf(n) >= 0) return i; return null; };
  var DAY = '(?:(?:\\d{1,2}[ /.-])?(' + ANY + ')\\.?[ ,،/-]*((?:19|20)\\d\\d)|(?:\\d{1,2}[/.-])?(\\d{1,2})[/.-]((?:19|20)\\d\\d)|((?:19|20)\\d\\d)[/.-](\\d{1,2})(?![\\d])|((?:19|20)\\d\\d))(?!\\d)(?: ?م(?![\\u0621-\\u064a]))?';
  var OPEN = '(?:حتي الان|الي الان|لغايه الان|الي الوقت الحالي|حتي الوقت الحالي|الوقت الحالي|الوقت الحاضر|حتي تاريخه|تاريخه|علي راس العمل|الان|حاليا|اليوم|to date|till now|until now|present|current|currently|today|now|ongoing)', DASH = ' ?(?:-|–|—|‑|~|←|→| / |to|until|till|حتي|الي) ?';
  var SPAN = new RegExp('(?:^|[^0-9a-z\\u0621-\\u064a])' + DAY + '(?:' + DASH + '(?:' + DAY + '|' + OPEN + ')|\\s+' + OPEN + ')', 'g'), SINCE = new RegExp('(?:منذ|من|since|from) ' + DAY + '(?! ?(?:-|–|—|to|until|till|حتي|الي))', 'g');
  var GLUED = new RegExp('([\\u0621-\\u064a])(' + MON.join('|').split('|').filter(function (n) { return n.length > 3 && /[\u0621-\u064a]/.test(n); }).join('|') + ')(?= ?(?:19|20)\\d\\d)', 'g'); // an employer's name that touches its date
  var SHORT = new RegExp('(' + ANY + ')\\.? ?[\'’‘](\\d\\d)(?!\\d)', 'g'); // Sep '19
  function day(m, i) { // → {a: earliest month it can mean, b: latest}
    var y, k = null; if (m[i + 1]) { y = +m[i + 1]; k = monthOf(m[i]); } else if (m[i + 3]) { y = +m[i + 3]; k = +m[i + 2] - 1; } else if (m[i + 4]) { y = +m[i + 4]; k = +m[i + 5] - 1; } else if (m[i + 6]) y = +m[i + 6]; else return null;
    if (k !== null && (k < 0 || k > 11)) return null; return k === null ? { a: y * 12, b: y * 12 + 11, loose: true } : { a: y * 12 + k, b: y * 12 + k };
  }
  /* Hijri years and months: a month there lies across two of ours, so both ends stay open. */
  var HMON = ['محرم', 'صفر', 'ربيع الاول', 'ربيع الثاني|ربيع الاخر', 'جمادي الاولي|جمادي الاول', 'جمادي الثانيه|جمادي الاخره|جمادي الثاني', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعده|ذي القعده', 'ذو الحجه|ذي الحجه'];
  var HDAY = '(?:(?:\\d{1,2} )?(' + HMON.join('|') + ') ?(1[34]\\d\\d)|(?:\\d{1,2}[/.-])?(\\d{1,2})[/.-](1[34]\\d\\d)|(1[34]\\d\\d)[/.-](\\d{1,2})(?!\\d)|(1[34]\\d\\d))(?!\\d)(?: ?ه(?![\\u0621-\\u064a]))?';
  var HSPAN = new RegExp('(?:^|[^0-9a-z\\u0621-\\u064a])' + HDAY + DASH + '(?:' + HDAY + '|' + OPEN + ')', 'g');
  function moon(m, i) {
    var y = +(m[i + 1] || m[i + 3] || m[i + 4] || m[i + 6] || 0), k = null; if (!y) return null; if (m[i]) k = HMON.map(function (h) { return h.split('|').indexOf(m[i]) >= 0; }).indexOf(true); else if (m[i + 2]) k = +m[i + 2] - 1; else if (m[i + 5]) k = +m[i + 5] - 1;
    if (k !== null && (k < 0 || k > 11)) return null; var at = function (n) { return Math.floor((622.5452 + n * 29.530588 / 365.2425) * 12); }, n = (y - 1) * 12 + (k || 0); return { a: at(n), b: at(n + (k === null ? 12 : 1) - 0.1), loose: true };
  }
  /** Ways of writing a date that the patterns above do not hold, put into one they do. For reading only: a season or a quarter becomes its year, so both ends stay open. */
  function plainDates(line, now) {
    var Y = '((?:19|20)\\d\\d)', two = Math.floor(now / 12) % 100;
    return shortYears(latin(line), now).replace(new RegExp(Y + '[ ]*(?:\\t|\\|)[ \\t|]*(?=[^\\t|]{0,12}(?:19|20)\\d\\d|' + '(?:present|now|current|الآن|الان|حالي|حتى|مستمر))', 'gi'), '$1 - ') // «2018 ⇥ 2020»: a table with a column for each end
      .replace(new RegExp('(^|[^\\d/.-])(\\d{1,2})-(\\d{1,2})-' + Y, 'g'), '$1$2/$3/$4').replace(new RegExp('(^|[^\\d/.-])(\\d{1,2})-' + Y, 'g'), '$1$2/$3')
      .replace(new RegExp('(^|[^\\u0621-\\u064a])(?:عام|سنة|سنه|بداية|نهاية|أوائل|أواخر|الربع (?:الأول|الثاني|الثالث|الرابع)(?: من)?) (?=(?:عام |سنة )?' + Y + ')', 'g'), '$1').replace(new RegExp('\\b(?:Q[1-4]|early|late|mid|spring|summer|autumn|fall|winter)[ -]?(?=' + Y + ')', 'gi'), '')
      .replace(/(^|[^\d/.-])(20\d\d) ?([-–—]) ?(\d\d)(?![\d/.-])/g, function (m, a, y, d, z) { return +z > 12 && +z > +y.slice(2) && +z <= two ? a + y + ' - 20' + z : m; }); // «2019-20», never «2019-05»
  }
  /** «Mar 19 - Apr 21», «03/19 - 04/21», «Jan 20 to present»: years cut to two figures, only where both ends of a span are written so and no full year stands in the line. */
  function shortYears(t, now) {
    if (/(?:19|20)\d\d/.test(t)) return t; var top = Math.floor(now / 12) % 100, full = function (y) { return (+y > top + 1 ? 19 : 20) + y; }, W = '((?:' + ANY + ')\\.?)', TO = '( ?(?:-|–|—|to|until|till|حتى|إلى|الى) ?)', END = '(?![\\d/.-])';
    return t.replace(new RegExp('(^|[^a-z\\u0621-\\u064a])' + W + ' (\\d\\d)' + TO + W + ' (\\d\\d)' + END, 'gi'), function (m, a, w, y, d, w2, z) { return a + w + ' ' + full(y) + d + w2 + ' ' + full(z); })
      .replace(new RegExp('(^|[^a-z\\u0621-\\u064a])' + W + ' (\\d\\d)' + TO + '(?=present|now|current|today|الآن|الان|حالي|اليوم)', 'gi'), function (m, a, w, y, d) { return a + w + ' ' + full(y) + d; })
      .replace(new RegExp('(^|[^\\d/.-])(0?[1-9]|1[0-2])/(\\d\\d)' + TO + '(0?[1-9]|1[0-2])/(\\d\\d)' + END, 'g'), function (m, a, k, y, d, k2, z) { return +y > 12 && +z > 12 ? a + k + '/' + full(y) + d + k2 + '/' + full(z) : m; });
  }
  function latin(s) { return String(s || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }); }
  /** The spans of time written in a line. now = year * 12 + month. */
  function spans(line, now) {
    var t = norm(plainDates(line, now).replace(/([a-z.)])(?=(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.? ?(?:19|20)\d\d)/g, '$1 ')).replace(GLUED, '$1 $2').replace(/ ?([-–—‑]) ?/g, ' $1 ').replace(/(\d) - (?=\d{1,2}(?!\d))(?!\d{4})/g, '$1-').replace(/\s+/g, ' ').replace(SHORT, function (x, w, y) { return w + ' ' + (+y > Math.floor(now / 12) % 100 + 1 ? 19 : 20) + y; }), out = [], m; SPAN.lastIndex = 0;
    while ((m = SPAN.exec(t))) { var f = day(m, 1), open = !(m[9] || m[11] || m[12] || m[14]), e = open ? { a: now, b: now } : day(m, 8); if (f && e) out.push({ from: f, to: e, open: open, bad: f.a > e.b || f.a > now || e.a > now + 1 }); }
    if (!out.length) { HSPAN.lastIndex = 0; while ((m = HSPAN.exec(t))) { var hf = moon(m, 1), ho = !(m[9] || m[11] || m[12] || m[14]), he = ho ? { a: now, b: now } : moon(m, 8); if (hf && he && (/\d ?ه(?![\u0621-\u064a])/.test(m[0]) || m[1] || m[3] || m[6] || (hf.a <= now && he.a <= now))) out.push({ from: hf, to: he, open: ho, moon: true, bad: hf.a > he.b || hf.a > now || he.a > now + 1 }); } }
    if (!out.length) { SINCE.lastIndex = 0; if ((m = SINCE.exec(t)) && /منذ|since/.test(m[0])) { f = day(m, 1); if (f) out.push({ from: f, to: { a: now, b: now }, open: true, bad: f.a > now }); } }
    return out;
  }
  var rest = function (line) { return norm(line).replace(HSPAN, ' ').replace(new RegExp(DAY, 'g'), ' ').replace(new RegExp(OPEN, 'g'), ' ').replace(/[^a-z\u0621-\u064a]+/g, ' ').replace(/(?:^| )(?:من|الي|حتي|منذ|م|to|from|since|until|and|و)(?= |$)/g, ' ').replace(/ +/g, ' ').trim(); };

  /* ---------- the parts of a CV ---------- */
  var HEADS = [
    ['work', 'الخبره|الخبرات|الخبره العمليه|الخبرات العمليه|الخبره المهنيه|الخبرات المهنيه|الخبره الوظيفيه|الخبرات الوظيفيه|التاريخ الوظيفي|السجل الوظيفي|خبرات العمل|خبره العمل|الخبره التمريضيه|الخبره التدريسيه|experience|work experience|professional experience|employment|employment history|work history|career history|clinical experience|teaching experience'],
    ['study', 'المؤهلات|المؤهل|المؤهل العلمي|المؤهلات العلميه|المؤهلات الاكاديميه|التعليم|التعليم والمؤهلات|الدراسه|education|academic background|qualifications|education and qualifications|academic qualifications'],
    ['course', 'الدورات|الدورات التدريبيه|الدورات والشهادات|الشهادات|الشهادات المهنيه|الشهادات والدورات|التدريب|التصنيف المهني والشهادات|courses|training|certifications|certificates|courses and certificates|certifications and courses|professional development|registration and certificates|licenses and certifications'],
    ['skill', 'المهارات|المهارات التقنيه|المهارات الشخصيه|مهاراتي|البرامج|الادوات|skills|key skills|technical skills|core skills|tools|competencies|core competencies'], ['tongue', 'اللغات|اللغه|languages|language'],
    ['about', 'نبذه|نبذه عني|نبذه مختصره|الملخص|الملخص المهني|الهدف|الهدف الوظيفي|عني|profile|summary|professional summary|about|about me|objective|career objective'],
    ['self', 'البيانات الشخصيه|المعلومات الشخصيه|بيانات شخصيه|معلومات شخصيه|بيانات التواصل|معلومات التواصل|التواصل|personal details|personal information|contact|contact details|contact information'],
    ['more', 'المراجع|المعرفون|الهوايات|الاهتمامات|الانجازات|المشاريع|العمل التطوعي|الاعمال التطوعيه|التطوع|references|hobbies|interests|achievements|awards|projects|volunteering|volunteer work|publications']
  ].map(function (h) { var o = {}; h[1].split('|').forEach(function (n) { o[norm(n)] = 1; }); return [h[0], o]; });
  var MARK = /^\s*[•●▪◦·■\-–*✓✔➢►]\s*/, bullet = function (t) { return MARK.test(t); };
  function head(t) { var n = norm(t).replace(/[^a-z\u0621-\u064a ]+/g, ' ').replace(/&/g, ' and ').replace(/ +/g, ' ').trim(); if (!n || n.length > 40) return null; for (var i = 0; i < HEADS.length; i++) if (HEADS[i][1][n]) return HEADS[i][0]; return null; }
  var DEGREE = /بكالوريوس|ماجستير|دكتوراه|دبلوم|ثانويه|جامعه|كليه|معهد|bachelor|master of|master s|\bmba\b|\bbsc\b|\bmsc\b|\bphd\b|diploma|university|college|high school/, FIRM = /شركه|موسسه|مجموعه|مستشفي|مركز|مدرسه|مدارس|مكتب|بنك|مصنع|وزاره|هييه|متجر|\b(?:co|ltd|llc|inc|company|group|hospital|clinic|center|centre|school|bank|factory|est|corporation|corp|trading)\b/;
  var MINE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g, TEL = /(?:\+|00)?\d[\d ()-]{7,16}\d/g;
  var PRIVATE = /(?:الجنسيه|تاريخ الميلاد|مكان الميلاد|العمر|الحاله الاجتماعيه|الديانه|الجنس|رقم الهويه|رقم الاقامه|nationality|date of birth|place of birth|birth date|\bage\b|marital status|religion|gender|\bsex\b|national id|iqama)/;

  /** Lines of a CV to its parts: which section each line is in, the jobs with their dates, and the ways to reach the person (only to notice one person twice). */
  var TITLED = /^(?:position|job title|title|role|designation|المسمي الوظيفي|المسمي|الوظيفه|المنصب) ?[:：]/;
  var COLS = /^[^\d]*(?:المسمي|الوظيفه|المنصب|title|position|role)[^\d]*(?:شركه|جهه|company|employer|organi[sz]ation)[^\d]*(?:من|تاريخ|الفتره|from|dates?|period|start)[^\d]*$/; // the heading row of a table of jobs names nobody's job
  function open(lines, now) {
    var part = 'top', L = lines.map(function (l, i) { var h = head(l.t); if (h) part = h; return { i: i, t: l.t, page: l.page || 1, part: part, head: !!h, dot: bullet(l.t) }; }), jobs = [], mails = [], tels = [];
    var headed = L.some(function (l) { return l.head && l.part === 'work'; });
    L.forEach(function (l) {
      var n = norm(l.t); (n.match(MINE) || []).forEach(function (m) { mails.push(m); }); if (l.i < 12 || l.part === 'self') (n.match(TEL) || []).forEach(function (m) { var d = m.replace(/\D/g, '').replace(/^00/, ''); if (d.length >= 9) tels.push(d.slice(-9)); });
      if (l.head || !(headed ? l.part === 'work' : l.part !== 'study' && l.part !== 'course')) return;
      var s = spans(l.t, now); if (!s.length || (!headed && DEGREE.test(n) && !FIRM.test(n))) return; jobs.push({ at: l.i, span: s[0], more: s.length > 1 });
    });
    if (jobs.some(function (j) { return !L[j.at].dot; })) jobs = jobs.filter(function (j) { return !L[j.at].dot; }); // where the jobs have lines of their own, a dated point under one of them is a duty
    var alone = function (t) { return FIRM.test(norm(t)) && !/[,،|–—\-\t]/.test(t) && !/ (?:at|في|لدى) /.test(t); }; // an employer's name with no job title in its line
    var side = null; jobs.forEach(function (j, k) { // the lines that name the job: the one with its dates, and the plain lines that touch it above (or below, when nothing stands above)
      var from = k ? jobs[k - 1].at : -1, to = k + 1 < jobs.length ? jobs[k + 1].at : L.length, ok = function (i) { var l = L[i]; return l && i > from && i < to && !l.head && !l.dot && l.part === L[j.at].part && l.t.length < 90 && (!/[.؟!]\s*$/.test(l.t) || /\b(?:co|ltd|inc|est|corp|llc|bros)\.\s*$/i.test(l.t)); };
      var own = rest(L[j.at].t), firm = alone(norm(L[j.at].t).replace(new RegExp(DAY, 'g'), ' ').replace(new RegExp(OPEN, 'g'), ' ').replace(/(?:^| )(?:من|الي|to|from)(?= |$)/g, ' ').replace(/^[^a-z\u0621-\u064a]+|[^a-z\u0621-\u064a)]+$/g, '')), names = [j.at], above = function () {
        if (!ok(j.at - 1)) return false; names.unshift(j.at - 1); if (!own && place(L[j.at - 1].t) && ok(j.at - 2)) { names.unshift(j.at - 2); if (alone(L[j.at - 2].t) && ok(j.at - 3) && !/\d/.test(L[j.at - 3].t) && split(L[j.at - 3].t).length <= 5) names.unshift(j.at - 3); return true; } if (!own && alone(L[j.at - 1].t) && ok(j.at - 2) && !/\d/.test(L[j.at - 2].t) && split(L[j.at - 2].t).length <= 5) names.unshift(j.at - 2); return true;
      }, below = function () { if (!ok(j.at + 1)) return false; names.push(j.at + 1); if (!own && ok(j.at + 2) && FIRM.test(norm(L[j.at + 1].t) + ' ' + norm(L[j.at + 2].t)) && !(FIRM.test(norm(L[j.at + 1].t)) && !alone(L[j.at + 1].t))) names.push(j.at + 2); return true; };
      if (!own || firm || own.split(' ').length < 2) { if (side === null || side === 'above') { if (above()) side = side || 'above'; else if (below()) side = side || 'below'; } else below(); } // a CV writes all its jobs one way: the first one, under its heading, shows which
      j.names = names;
    });
    var plain = function (i, from) { var l = L[i]; return l && i > from && !l.head && !l.dot && l.t.length < 60 && !/\d/.test(l.t) && split(l.t).length <= 6 && !/[.؟!]\s*$/.test(l.t); };
    if (jobs.length && L.some(function (l) { return TITLED.test(norm(l.t)); })) { // «Position: … / Company: … / Period: …», in one order all through
      var seek = function (j, k, d) { var lim = d < 0 ? (k ? jobs[k - 1].at : -1) : (k + 1 < jobs.length ? jobs[k + 1].at : L.length); for (var i = j.at, n = 0; n < 5 && i !== lim && L[i] && !L[i].head; i += d, n++) if (TITLED.test(norm(L[i].t))) return i; return -1; }, way = seek(jobs[0], 0, -1) >= 0 ? -1 : 1;
      jobs.forEach(function (j, k) { var i = seek(j, k, way); if (i < 0) return; j.names = []; for (var x = Math.min(i, j.at); x <= Math.max(i, j.at); x++) if (!L[x].dot) j.names.push(x); });
    } else if (jobs.length && jobs.every(function (j, k) { return j.names.length === 1 && plain(j.at - 1, k ? jobs[k - 1].at : -1); }) && L[jobs[0].at - 2] && L[jobs[0].at - 2].head) jobs.forEach(function (j) { j.names.unshift(j.at - 1); }); // the title alone above «employer, dates»: nothing else can stand between the heading and the first job
    jobs.forEach(function (j) { j.names = j.names.filter(function (i) { return i === j.at || !COLS.test(norm(L[i].t)); }); });
    jobs.forEach(function (j, k) { var end = L.length; for (var i = j.at + 1; i < L.length; i++) if (L[i].head) { end = i; break; } if (k + 1 < jobs.length) end = Math.min(end, jobs[k + 1].names[0]); j.end = end; });
    return { lines: L, jobs: jobs, mails: mails, tels: tels, who: name(L) };
  }
  /** A line that is only where: «Riyadh, KSA». */
  function place(t) { var w = norm(t).split(/[,،|–—-]/).map(function (x) { return x.trim(); }).filter(Boolean); return w.length > 0 && w.length < 4 && w.some(function (x) { return TOWN.test(x); }) && w.every(function (x) { return TOWN.test(x) || /^(?:ksa|saudi arabia|kingdom of saudi arabia|السعوديه|المملكه العربيه السعوديه)$/.test(x); }); }
  function name(L) { for (var i = 0; i < Math.min(4, L.length); i++) { var w = split(L[i].t); if (!L[i].head && w.length >= 2 && w.length <= 6 && !/\d|@/.test(L[i].t) && !/سيره ذاتيه|curriculum|resume/.test(norm(L[i].t))) return i; } return -1; }

  /** Months at work in these jobs, a month held in two of them counted once. Two sums, when dates give years only: the least and the most they can mean. */
  function months(jobs) {
    var least = {}, most = {}, m; jobs.forEach(function (j) { var s = j.span; if (s.bad) return; for (m = s.from.b; m <= s.to.a; m++) least[m] = 1; for (m = s.from.a; m <= s.to.b; m++) most[m] = 1; }); return [Object.keys(least).length, Object.keys(most).length];
  }
  var NOT = /(?:^| )(?:لا اجيد|لا املك|لا يوجد|ليس لدي|بدون|دون|غير|no|not|without|never|lack|expired|lapsed|منتهي|منتهيه|انتهت|لم)(?: |$)/, WEAK = /(?:^| )(?:مبتدي|مبتديه|ضعيف|ضعيفه|اساسيات|مبادي|مقبول|مقبوله|beginner|basic|basics|elementary|poor|fair)(?: |$)/, HOPE = /(?:^| )(?:ارغب|اطمح|اتعلم|ساتعلم|اسعي|ابحث|قيد الدراسه|قيد الاعداد|قيد الحصول|قيد التنفيذ|جاري الحصول|جاري العمل|in progress|pursuing|candidate|studying for|preparing for|want to|hope to|looking for|seeking|learning|willing|expected|متوقع|متوقعه|part (?:1|2|i|ii|one|two)|الجزء (?:الاول|الثاني)|لم يكتمل|لم تكتمل|غير مكتمل|غير مكتمله|incomplete|not completed)(?: |$)/, STUDENT = /(?:^| )(?:طالب|طالبه|student|undergraduate|undergrad|(?:السنه|سنه) (?:اولي|الاولي|ثانيه|الثانيه|ثالثه|الثالثه|رابعه|الرابعه)|(?:first|second|third|fourth|final) year)(?: |$)/;
  var flat = function (t) { return ' ' + split(t).join(' ') + ' '; };
  var SAYS = /(?:خبره|خبرتي|experience).{0,24}?(\d{1,2})|(\d{1,2})\+? ?(?:سنه|سنوات|سنين|عاما|اعوام|years?|yrs?)/;

  var LOW = /(?:^| )(?:مبتدي|مبتديه|مبتدا|اساسيات|مبادي|beginner|basic|basics)(?: |$)/, TRAIN = /(?:^| )(?:متدرب|متدربه|تدريب|intern|internship|trainee|co op)(?: |$)/,
    HELPS = /(?:^| )(?:متطوع|متطوعه|تطوع|تطوعي|volunteer|voluntary|assistant to|secretary to|pa to|سكرتير|سكرتيره|pre sales|presales)(?: |$)/; // given time, or somebody's helper: the word in the title is not theirs yet
  /** The piece of a line that holds the word: «Excel advanced, SAP (beginner)» says nothing low about Excel. */
  function piece(t, W) { var p = t.split(/[,،;؛|/•\t]/).filter(function (x) { return any(x, W); }); return flat(p.length ? p.join(' ') : t); }

  /** «Excel 2/5», «Excel ★★☆☆☆», «Excel 30%»: a mark of two fifths or less is a low level. */
  function faint(t) { var n = split(t).filter(function (w) { return /[a-z\u0621-\u064a]/.test(w); }).length; if (n > 8) return false; var m = latin(t).match(/(?:^|[^\d/])(\d{1,2}) ?\/ ?(5|10)(?![\d/])/), on = (t.match(/[★●⬤■]/g) || []).length, off = (t.match(/[☆○◯□]/g) || []).length; if (m) return m[1] / m[2] <= 0.4; if (off && on + off >= 3 && on + off <= 10) return on / (on + off) <= 0.4; m = latin(t).match(/(\d{1,3}) ?[%٪]/); return !!m && n < 5 && +m[1] <= 40; }

  /** One need against one CV. pick = what the person decided: {jobs: {index: true | false}, say: 'yes' | 'no'}. */
  function look(cv, need, pick) {
    pick = pick || {}; var L = cv.lines, W = need.words || [], out;
    if (need.kind === 'years') {
      var own = W.some(function (w) { return TRAIN.test(flat(w)); }), mine = W.some(function (w) { return HELPS.test(flat(w)); }), rows = cv.jobs.map(function (j, k) { var hit = j.names.some(function (i) { return any(L[i].t, W); }), duty = false; if (!hit) for (var i = j.at; i < j.end; i++) if (!L[i].head && any(L[i].t, W)) duty = true; var p = (pick.jobs || {})[k], train = hit && !own && j.names.some(function (i) { return TRAIN.test(flat(L[i].t)); }), helps = hit && !train && !mine && j.names.some(function (i) { return HELPS.test(flat(L[i].t)); }); return { k: k, job: j, hit: hit, duty: duty, train: train || helps, helps: helps, counts: p === undefined ? hit && !train && !helps : p, own: p !== undefined }; });
      var on = rows.filter(function (r) { return r.counts; }), sum = months(on.map(function (r) { return r.job; })), lines = [].concat.apply([], on.map(function (r) { return r.job.names; })), bad = on.some(function (r) { return r.job.span.bad; });
      out = { value: sum[0] / 12, most: sum[1] / 12, months: sum, rows: rows, lines: lines };
      if (on.length) { out.state = bad || (sum[0] < need.want * 12 && sum[1] >= need.want * 12) ? 'unclear' : sum[0] >= need.want * 12 ? 'found' : 'less'; if (out.state === 'unclear') out.why = bad ? 'dates' : 'years';
        if (out.state === 'less') { // never «less» while a job of this kind stands unread, or training would fill the gap
          var tr = rows.filter(function (r) { return r.train && !r.own; }), un = L.filter(function (l) { return !l.head && !l.dot && l.part === 'work' && l.t.length < 90 && any(l.t, W) && /\d\d/.test(norm(l.t)) && !spans(l.t, 1e6).length && !cv.jobs.some(function (j) { return j.names.indexOf(l.i) >= 0; }); });
          if (un.length) { out.state = 'unclear'; out.why = 'nodate'; out.lines = [un[0].i]; } else if (tr.length && months(on.concat(tr).map(function (r) { return r.job; }))[1] >= need.want * 12) { out.state = 'unclear'; out.why = tr[0].helps ? 'helps' : 'train'; out.lines = lines.concat(tr[0].job.names); }
        } }
      else {
        var duty = rows.filter(function (r) { return r.duty && !r.own; }), says = L.filter(function (l) { return !l.head && l.part !== 'study' && any(l.t, W) && SAYS.test(norm(l.t)); }), bare = L.filter(function (l) { return !l.head && (l.part === 'work') && !l.dot && l.t.length < 60 && any(l.t, W) && !cv.jobs.some(function (j) { return l.i >= j.names[0] && l.i < j.end; }); });
        var tr0 = rows.filter(function (r) { return r.train && !r.own; });
        if (rows.some(function (r) { return r.own; })) out.state = 'none', out.why = 'yours';
        else if (tr0.length) { out.state = 'unclear'; out.why = tr0[0].helps ? 'helps' : 'train'; out.lines = tr0[0].job.names; }
        else if (duty.length) { out.state = 'unclear'; out.why = 'duty'; out.lines = []; duty.slice(0, 2).forEach(function (r) { for (var i = r.job.at; i < r.job.end; i++) if (any(L[i].t, W)) { out.lines.push(i); break; } }); }
        else if (says.length) { out.state = 'unclear'; out.why = 'says'; out.lines = [says[0].i]; } else if (bare.length) { out.state = 'unclear'; out.why = 'nodate'; out.lines = [bare[0].i]; } else out.state = 'none';
      }
    } else {
      var all = L.filter(function (l) { return !l.head && l.i !== cv.who && any(l.t, W); }), top = function (l) { return l.part === 'top' || l.part === 'self'; }, deg = W.some(function (w) { return DEGREE.test(norm(w)); }), sound = all.filter(function (l) { var f = flat(l.t); return !NOT.test(f) && !HOPE.test(f) && !(deg && STUDENT.test(f)) && !faint(l.t) && !(need.kind === 'tongue' ? WEAK : LOW).test(piece(l.t, W)) && !(need.kind === 'city' && !top(l)); });
      out = { lines: (sound.length ? sound : all).map(function (l) { return l.i; }), value: sound.length ? 1 : null }; if (sound.length) out.state = 'found'; else if (all.length) { var f0 = flat(all[0].t); out.state = 'unclear'; out.why = HOPE.test(f0) && /لم|غير|incomplete|not completed/.test(f0) ? 'hope' : NOT.test(f0) ? 'not' : HOPE.test(f0) || (deg && STUDENT.test(f0)) ? 'hope' : need.kind === 'city' ? 'place' : 'weak'; } else out.state = 'none';
    }
    if (pick.say) { out.was = out.state; out.state = pick.say === 'yes' ? 'found' : 'no'; out.own = true; out.value = pick.say === 'yes' ? (need.kind === 'years' ? Math.max(out.value || 0, need.want) : 1) : 0; }
    return out;
  }
  /** The value the ranking rule takes: undefined when the CV does not say, so that it is asked about and never counted as a no. */
  function worth(need, o) { return o.state === 'found' || o.state === 'less' || o.state === 'no' ? (need.kind === 'years' ? Math.floor(o.value * 12 + 0.001) / 12 : !!o.value) : undefined; }

  /* ---------- other ways to say it: ours, short, shown to the person and changed by them ---------- */
  var SAME = ['مبيعات|sales', 'مدير مبيعات|sales manager', 'مندوب مبيعات|sales representative|sales executive', 'مشرف مبيعات|sales supervisor', 'محاسب|accountant|accounting', 'محاسب عام|general accountant', 'خدمة العملاء|customer service|customer support', 'كاشير|أمين صندوق|cashier', 'باريستا|barista', 'مستودع|أمين مستودع|warehouse|storekeeper', 'سائق|driver', 'سكرتير|سكرتيرة|مساعد إداري|secretary|administrative assistant', 'موارد بشرية|HR|human resources', 'مشتريات|procurement|purchasing', 'تسويق|marketing', 'مهندس مدني|civil engineer', 'مهندس|engineer', 'ممرض|ممرضة|nurse', 'معلم|معلمة|مدرس|teacher', 'مدير مشروع|project manager', 'مصمم|مصممة|designer', 'مبرمج|مطور|developer|programmer', 'طباخ|شيف|chef|cook', 'فني|technician', 'استقبال|موظف استقبال|receptionist|reception',
    'Excel|إكسل|اكسيل', 'Word|وورد', 'PowerPoint|باوربوينت', 'Power BI|باور بي آي', 'SAP|ساب', 'Odoo|أودو', 'Photoshop|فوتوشوب', 'AutoCAD|أوتوكاد', 'الإنجليزية|إنجليزي|English', 'العربية|عربي|Arabic', 'الفرنسية|French', 'الأوردو|Urdu', 'الهندية|Hindi', 'رخصة قيادة|رخصة سواقة|driving licence|driving license|driver’s license', 'سيارة خاصة|own car', 'بكالوريوس|bachelor|BSc|BA', 'ماجستير|master|MSc|MBA', 'دبلوم|diploma', 'ثانوية|high school', 'SOCPA|زمالة الهيئة السعودية للمراجعين والمحاسبين', 'PMP', 'قيادة فريق|إدارة فريق|قدت فريق|team leader|leading a team|led a team', 'الرياض|Riyadh', 'جدة|Jeddah', 'الدمام|Dammam', 'الخبر|Khobar', 'مكة|Makkah|Mecca', 'المدينة المنورة|Madinah|Medina', 'أبها|Abha', 'تبوك|Tabuk', 'القصيم|بريدة|Qassim|Buraidah'].map(function (s) { return s.split('|'); });
  function also(word) { var k = keys(word).join(' '), hit = SAME.filter(function (g) { return g.some(function (w) { return keys(w).join(' ') === k; }); })[0]; return hit ? hit.filter(function (w) { return keys(w).join(' ') !== k; }) : []; }
  var TOWN = /^(?:الرياض|جده|الدمام|الخبر|مكه|المدينه المنوره|ابها|تبوك|القصيم|بريده|الطايف|حايل|جازان|نجران|الجبيل|ينبع|الاحساء|riyadh|jeddah|dammam|khobar|makkah|mecca|madinah|medina|abha|tabuk|buraidah|taif|hail|jazan|najran|jubail|yanbu)$/;
  /** Words about who a person is, not what they can do: they can't be made a need. */
  function barred(text) { return /(?:^| )(?:ال)?(?:جنس|جنسيه|جنسيات|عمر|سن|ذكر|ذكور|انثي|اناث|رجل|رجال|نساء|امراه|بنت|بنات|شاب|شباب|اعزب|عزباء|متزوج|متزوجه|ديانه|مسلم|مسلمه|مسيحي|مسيحيه|قبيله|حامل|مظهر|جميله|وسيم|age|aged|young|male|female|man|woman|men|women|gender|single|married|nationality|religion|muslim|christian|pregnant|good looking|race)(?: |$)/.test(' ' + norm(text).replace(/[^a-z\u0621-\u064a]+/g, ' ') + ' '); }
  /** The same person sent twice: one mail or one mobile in two files. */
  function twins(list) { var seen = {}, out = []; list.forEach(function (c, i) { var mine = {}; (c.cv ? c.cv.mails.concat(c.cv.tels) : []).forEach(function (k) { if (seen[k] !== undefined && seen[k] !== i && !mine[seen[k]]) { mine[seen[k]] = 1; out.push([seen[k], i]); } else if (seen[k] === undefined) seen[k] = i; }); }); return out; }
  /** A line as it may be shown before the shortlist: the name, the ways to reach the person and what is private about them are covered. */
  function cover(cv, i, hid) {
    var l = cv.lines[i], t = l.t; if (i === cv.who || PRIVATE.test(norm(t))) return hid; return t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, hid).replace(/(?:\+|00)?[\d٠-٩][\d٠-٩ ()-]{7,16}[\d٠-٩]/g, function (m) { return m.replace(/\D/g, '').length >= 9 || m.replace(/[^٠-٩]/g, '').length >= 9 ? hid : m; });
  }
  /** How to reach the person, as the CV writes it: the first mail and the first mobile near the top or among the personal details. */
  function reach(cv) {
    var mail = '', tel = ''; cv.lines.forEach(function (l) {
      var m = l.t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/); if (m && !mail) mail = m[0]; if (tel || (l.i >= 12 && l.part !== 'self')) return;
      (l.t.match(/(?:\+|00)?[\d٠-٩][\d٠-٩ ()-]{7,16}[\d٠-٩]/g) || []).forEach(function (x) { if (!tel && norm(x).replace(/\D/g, '').length >= 9 && !spans(x, 1e6).length && !PRIVATE.test(norm(l.t))) tel = x.trim(); });
    }); return { mail: mail, tel: tel };
  }
  var api = { reach: reach, city: function (t) { return TOWN.test(norm(t).trim()); }, norm: norm, holds: holds, spans: spans, open: open, look: look, worth: worth, months: months, also: also, barred: barred, twins: twins, cover: cover, bullet: function (t) { return t.replace(MARK, ''); } };
  root.HireFind = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
