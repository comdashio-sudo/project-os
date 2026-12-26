(function () {
  'use strict';
  // after kit.js has settled whether this is the store owner's own preview (it does so once the page is read)
  function boot() {
  var E = window.ExamEngine, X = window.ExamPaper, $ = DK.$, el = TRYOUT.el, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'exam-builder', name: { ar: 'منشئ الاختبارات', en: 'Exam Builder' }, tagline: { ar: 'ورقة لكل طالب ومفتاح محسوب', en: 'A paper per pupil, a worked-out key' }, status: 'trial', full: { ar: ['أوراق الطلاب Word جاهزة للطباعة برسومها', 'ورقة باسم كل طالب', 'ملف المعلم: الإجابات ومعنى كل خطأ', 'اختبارات بلا حد من فصول الكتاب العشرة'], en: ['The pupils’ papers in Word, ready to print with their drawings', 'A paper with each pupil’s name', 'The teacher’s file: the answers and what each mistake means', 'Any number of exams from the book’s ten chapters'] } };
  var D = {
    ar: { eyebrow: 'Exam Builder', h1: 'ورقة مختلفة لكل طالب، <em>ومفتاح يقول أين أخطأ</em>', lead: 'رياضيات الصف السادس بفصولها العشرة، درساً درساً. اختر الفصل أو الفصل الدراسي وعدد الأسئلة، فيخرج ملف Word جاهز للطباعة برسومه وجداوله، وملف للمعلم فيه الإجابات ومعنى كل خطأ.', again: 'أرقام جديدة', mixT: 'خطة الاختبار', sheetT: 'معاينة الورقة', mixS: 'الأسئلة موزعة على الدروس. عدّل المستوى والدرجات وكل درس كما تريد.', scope: 'الفصل أو الفصل الدراسي', hard: 'مستوى الأسئلة', lessonsT: 'الدروس، درساً درساً', markT: 'درجة السؤال', total: 'الدرجة الكلية المطلوبة (اختياري)', keyT: 'مفتاح الإجابة', keyS: 'لكل نموذج مفتاحه، والحروف موزعة بالتساوي.', reset: 'أعد المثال',
      infoT: 'بيانات الورقة', infoS: 'كل ما تكتبه يبقى على جهازك.', names: 'أسماء الطلاب، اسم في كل سطر (اختياري): ورقة باسم كل طالب', title: 'عنوان الاختبار', school: 'المدرسة', teacher: 'المعلم', date: 'التاريخ', minutes: 'الزمن بالدقائق', digits: 'شكل الأرقام', codeT: 'رقم اختبار سابق', papers: 'أوراق الطلاب (Word)', keyfile: 'ملف المعلم (Word)', files: 'الملفان يُفتحان ويُعدّلان في Word. لورقة باسم كل طالب اكتب الأسماء في «بيانات الورقة».',
      howT: 'كيف يعمل؟', how1: 'يكتب السؤال من نمط مدروس', how1b: E.LESSONS.reduce(function (a, l) { return a + l.patterns.length; }, 0) + ' نوعاً من الأسئلة، لكل درس نوع أو أكثر. تتغير الأرقام ويبقى المستوى، والإجابة تُحسب ولا تُخمّن.', how2: 'كل خيار خاطئ له معنى', how2b: 'هو نتيجة غلطة محددة، فيعرف المعلم من ورقة الطالب ما الذي لم يفهمه.', how3: 'يعيد الاختبار نفسه', how3b: 'على كل ورقة رقم. اكتبه في أي وقت فيعود الاختبار ومفتاحه كما هما.', honest: 'رياضيات الصف السادس فقط الآن. أسماء الدروس وترتيبها من فهرس الكتاب كما ينشره موقع sahl.io التعليمي، لا من الوزارة مباشرة، فقارنها بطبعتك. والأسئلة كلها اختيار من متعدد.' },
    en: { eyebrow: 'Exam Builder', h1: 'A different paper for every pupil, <em>and a key that says what went wrong</em>', lead: 'Sixth-grade maths of the Saudi curriculum, all ten chapters, lesson by lesson. Pick a chapter or a semester and how many questions, and get a Word file ready to print with its drawings and tables, plus a teacher’s file with the answers and what each mistake means.', again: 'New numbers', mixT: 'The exam plan', sheetT: 'The paper', mixS: 'The questions are spread over the lessons. Set the level, the marks and any lesson as you like.', scope: 'Chapter or semester', hard: 'Level of the questions', lessonsT: 'Lesson by lesson', markT: 'Marks for a question', total: 'Total mark you want (optional)', keyT: 'Answer key', keyS: 'Each version has its own, with the letters spread evenly.', reset: 'Back to the example',
      infoT: 'On the paper', infoS: 'Everything you type stays on your device.', names: 'Pupils’ names, one to a line (optional): a paper with each name', title: 'Exam title', school: 'School', teacher: 'Teacher', date: 'Date', minutes: 'Time in minutes', digits: 'Digits', codeT: 'An earlier exam’s number', papers: 'Pupils’ papers (Word)', keyfile: 'Teacher’s file (Word)', files: 'Both open and can be edited in Word. For a paper with each pupil’s name, type the names under “On the paper”.',
      howT: 'How it works', how1: 'It writes from a studied pattern', how1b: E.LESSONS.reduce(function (a, l) { return a + l.patterns.length; }, 0) + ' kinds of question, one or more for every lesson. The numbers change, the level stays, and the answer is worked out, never guessed.', how2: 'Every wrong choice means something', how2b: 'It is what one particular mistake gives, so a pupil’s paper shows what they did not follow.', how3: 'It brings the same exam back', how3b: 'Every paper carries a number. Type it any time and the exam and its key come back as they were.', honest: 'Sixth-grade maths only for now. The lessons and their order come from the book’s contents as the teaching site sahl.io publishes them, not from the ministry directly, so compare them with your edition. All questions are multiple choice.' }
  };
  var LV = { easy: ['سهل', 'Easy'], mid: ['متوسط', 'Medium'], hard: ['صعب', 'Hard'] }, F = ['title', 'school', 'teacher', 'date', 'minutes'];
  // open to the teacher's own exam: on sale, on trial, or the store owner's own preview (kit.js), whose files carry the notice
  var NOTE = window.DASHIO_EXPERIMENTAL, OPEN = !TRYOUT.closed || Boolean(NOTE);
  /** The finished files of one's own work are what is sold, once the sale opens (data-sale, written by the build from shared/storeCatalog.ts). Until then they are free. */
  var SELL = document.documentElement.getAttribute('data-sale') === 'open', bought = function (what) { if (!SELL || DK.gate()) return true; $('#dk-modal [data-lead]').textContent = what; return false; };
  if (!TRYOUT.closed && !SELL) document.documentElement.setAttribute('data-free', ''); // nothing is held back in the free try, so no «full version» button
  var whole = false, x, on, show, names, info, east, all, titled, timed, old = null; // old: an exam printed by the first version, opened by the file that made it
  var HARD = [['أسهل', 'Easier'], ['متوازن', 'Balanced'], ['أصعب', 'Harder']], FIG = window.ExamFigures;
  var count = function (n, one, two, few, many) { var t = n % 100; return n === 1 ? one : n === 2 ? two : n + ' ' + (t >= 3 && t <= 10 ? few : t >= 11 ? many : one.split(' ')[0]); };
  var LT = function (i) { return X.LETTERS[DK.lang === 'en' ? 'en' : 'ar'][i]; }, VN = function (i) { return X.versionName(i, all.length, DK.lang === 'en' ? 'en' : 'ar'); };
  function say(text, bad) { var m = $('#msg'); m.textContent = text || ''; if (bad) m.dataset.bad = ''; else delete m.dataset.bad; }
  /** The question's text with its fractions drawn as fractions and its figures in their own direction. */
  function rich(into, text) { var ea = east && DK.lang !== 'en'; X.parts(text).forEach(function (p) { if (p.base) { var w = el('bdi', 'pow', X.digits(p.base, ea)); w.appendChild(el('sup', '', X.digits(p.power, ea))); w.setAttribute('role', 'text'); w.setAttribute('aria-label', p.base + '^' + p.power); into.appendChild(w); } else if (p.top) { if (p.whole) into.appendChild(el('bdi', 'whole', X.digits(p.whole, ea))); var f = el('bdi', 'frac'); f.setAttribute('role', 'text'); f.setAttribute('aria-label', X.digits(p.top + '/' + p.low, ea)); f.appendChild(el('i', '', X.digits(p.top, ea))); f.appendChild(el('i', '', X.digits(p.low, ea))); into.appendChild(f); } else if (p.number) { var n = el('bdi', '', X.digits(p.number, ea)); if (!ea) n.dir = 'ltr'; into.appendChild(n); } else into.appendChild(document.createTextNode(p.words)); }); return into; }
  /** A drawing or a table of the question, the same one that goes into the Word paper. */
  function figure(f) {
    var lang = DK.lang === 'en' ? 'en' : 'ar', box = el('div', 'figbox'), dg = function (t) { return X.digits(t, east && lang === 'ar'); }; if (f.kind !== 'table') { box.appendChild(FIG.svg(f, lang, dg)); return box; }
    var t = el('table'); f.rows.forEach(function (r, i) { var tr = el('tr'); r.forEach(function (c) { tr.appendChild(rich(el(i ? 'td' : 'th'), String(c instanceof Array ? L(c[0], c[1]) : c))); }); t.appendChild(tr); }); box.appendChild(t); return box;
  }
  /** The first version's exam in the shape of this one. */
  function first() { var a = window.ExamEngine25a.build(Object.assign({}, old, { versions: x.versions })); a.forEach(function (p) { p.forEach(function (q) { q.mark = old.marks[q.level]; if (q.choices instanceof Array) q.choices = { ar: q.choices, en: q.choices }; }); }); return a; }
  function code() { return old ? window.ExamEngine25a.code(old) : E.code(x); }
  function marksWord(n) { return L(count(n, 'درجة واحدة', 'درجتان', 'درجات', 'درجة'), n + (n === 1 ? ' mark' : ' marks')); }
  /** The marks against the total the teacher wants: says so when they do not meet, and offers to spread the difference. */
  function drawTotal(f) {
    var g = $('#gap'), want = old ? 0 : x.total; g.replaceChildren(); g.hidden = !want || !f.count; delete g.dataset.bad; if (g.hidden) return;
    var button = function (t, fit) { var b = el('button', '', t); b.type = 'button'; b.addEventListener('click', function () { change(function (y) { y.fit = fit; }); }); g.appendChild(b); }, d = want - f.marks;
    if (d) { g.dataset.bad = ''; g.appendChild(el('p', '', L('مجموع الدرجات ' + f.marks + '، والمطلوب ' + want + '. ' + (d > 0 ? 'ينقص ' : 'يزيد ') + marksWord(Math.abs(d)) + '.', 'The marks add up to ' + f.marks + ', not ' + want + ': ' + Math.abs(d) + (d > 0 ? ' short.' : ' over.')))); if (want >= f.count) button(d > 0 ? L('أضف الفرق إلى الأسئلة الأصعب', 'Add the difference to the harder questions') : L('أنقص الفرق من الأسئلة الأسهل', 'Take the difference off the easier questions'), true); else g.appendChild(el('p', '', L('أقل درجة للسؤال واحدة، فقلّل الأسئلة أو ارفع الدرجة الكلية.', 'A question carries at least one mark, so take fewer questions or a higher total.'))); }
    else { g.appendChild(el('p', '', x.fit ? L('وُزّعت الدرجات على الأسئلة لتصل إلى ' + want + '.', 'The marks are spread over the questions to reach ' + want + '.') : L('مجموع الدرجات ' + want + ' كما طلبت.', 'The marks add up to ' + want + ', as you asked.'))); if (x.fit) button(L('ارجع إلى درجاتي', 'Back to my own marks'), false); }
  }
  function drawAll() {
    all = old ? first() : E.build(x); if (on >= all.length) on = 0;
    var f = E.facts(all[0] || []), p = $('#paper'), v = $('#verdict'), none = !f.count || all.short; $('#papers').disabled = $('#keyfile').disabled = none && OPEN; drawTotal(none ? { count: 0 } : f);
    if (!timed && !none) { info.minutes = String(Math.ceil(f.minutes / 5) * 5); $('#f-minutes').value = info.minutes; } // the time on the paper follows the plan until the teacher types one
    if (none) { v.textContent = all.short ? L('لا تكفي الأرقام لهذا العدد من النماذج. قلّل النماذج أو الأسئلة.', 'Not enough different numbers for this many versions. Take fewer versions or questions.') : L('أضف سؤالاً واحداً على الأقل', 'Add at least one question'); v.style.color = 'var(--warn)'; }
    else {
      v.style.color = ''; v.textContent = L(count(f.count, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالاً') + '، و' + marksWord(f.marks) + '، و' + count(Math.round(f.minutes), 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة') + ' تقريباً', f.count + (f.count === 1 ? ' question, ' : ' questions, ') + marksWord(f.marks) + ', about ' + Math.round(f.minutes) + (Math.round(f.minutes) === 1 ? ' minute' : ' minutes'));
      var s = el('small', '', all.length === 1 ? L('رقم الاختبار ', 'Exam number ') : L('الخطة نفسها في ' + count(all.length, '', 'نموذجين', 'نماذج', 'نموذجاً') + '، ولا سؤال مكرر بينها. رقم الاختبار ', 'The same plan in ' + all.length + ' versions, and no question repeated. Exam number ')), c = el('bdi', 'code', code()); c.dir = 'ltr'; s.appendChild(c); v.appendChild(s);
    }
    var vs = $('#vers'); vs.replaceChildren(); all.forEach(function (_, i) { var b = el('button', '', names[i] || VN(i)); b.type = 'button'; b.dataset.version = i; b.setAttribute('aria-pressed', String(i === on)); b.addEventListener('click', function () { on = i; drawAll(); }); vs.appendChild(b); });
    p.replaceChildren(); p.toggleAttribute('data-east', east && DK.lang !== 'en'); var k = $('#keyt'); k.replaceChildren(); if (none) return;
    var h = el('header'); h.appendChild(el('b', '', info.title)); h.appendChild(el('span', '', (names[on] ? names[on] + ' · ' : '') + VN(on) + ' · ' + marksWord(f.marks))); p.appendChild(h);
    var o = el('ol'); all[on].forEach(function (q) {
      var i = el('li'), t = rich(el('p'), L(q.ar, q.en) + ' '); i.dataset.lesson = q.lesson || q.topic; t.appendChild(el('small', '', '(' + X.digits(q.mark, east && DK.lang !== 'en') + ')')); i.appendChild(t); if (q.fig) i.appendChild(figure(q.fig));
      var list = q.choices[DK.lang === 'en' ? 'en' : 'ar'], c = el('div', X.wide(list) ? 'ch two' : 'ch'); list.forEach(function (a, n) { var s = el('span'); if (show && n === q.key) s.dataset.right = ''; s.appendChild(el('b', '', LT(n))); rich(s, a); if (show && q.why[n]) s.appendChild(rich(el('small', 'why'), L(q.why[n].ar, q.why[n].en))); c.appendChild(s); }); i.appendChild(c); o.appendChild(i);
    }); p.appendChild(o);
    var more = $('#more'), n = all[on].length; p.toggleAttribute('data-short', !whole && n > 4); more.hidden = n <= 4; more.textContent = whole ? L('اعرض أول الأسئلة فقط', 'Show only the first questions') : L('اعرض ' + (n > 10 ? 'الأسئلة كلها، وعددها ' + n : 'كل الأسئلة'), 'Show all ' + n + ' questions');
    all.forEach(function (a, i) { var d = el('div'); d.appendChild(el('b', '', names[i] || VN(i))); a.forEach(function (q) { d.appendChild(el('span', '', LT(q.key))); }); k.appendChild(d); });
    var kb = $('#keyb'); kb.textContent = show ? L('أخفِ الإجابات', 'Hide the answers') : L('أظهر الإجابات والأخطاء', 'Show the answers and mistakes'); kb.setAttribute('aria-pressed', String(show));
  }
  function change(f) { x = JSON.parse(JSON.stringify(x)); if (old) { old = null; say(''); } f(x); keep(); drawAll(); }
  /* What the plan covers: the whole book, a semester, a chapter, or the teacher's own choice of lessons. */
  var SCOPES = E.SCOPES, size = E.size;
  function drawMix() {
    var now = SCOPES[E.scope(x.mix)], n = size(x.mix), sel = $('#scope'), hard = $('#hard'); sel.replaceChildren(); hard.replaceChildren();
    SCOPES.concat(now ? [] : [{ id: '', ar: 'دروس اخترتها بنفسي', en: 'Lessons I picked' }]).forEach(function (s) { var o = el('option', '', L(s.ar, s.en)); o.value = s.id; o.selected = now ? s === now : !s.id; sel.appendChild(o); });
    HARD.forEach(function (h, i) { var o = el('option', '', L(h[0], h[1])); o.value = i; o.selected = i === x.hard; hard.appendChild(o); }); $('#total').value = x.total || '';
    // with a ready scope the questions spread again over it; with the teacher's own lessons they spread over the chapters those are in
    var over = now ? now.chapters : E.CHAPTERS.filter(function (c) { return c.lessons.some(function (l) { return x.mix[l.id]; }); }).map(function (c) { return c.id; }), most = Math.min(E.TOP, Math.max(n, size(E.spread(over, E.TOP))));
    $('#howmany').replaceChildren(TRYOUT.stepper({ label: L('عدد الأسئلة', 'Questions'), value: n, step: 1, min: 1, max: most, unit: '', on: function (v) { change(function (y) { y.mix = E.spread(over.length ? over : ['8'], Math.round(v)); }); drawMix(); } }));
    var m = $('#mix'), opened = DK.$$('#mix details[open]').map(function (d) { return d.dataset.chapter; }); m.replaceChildren();
    E.CHAPTERS.forEach(function (c) {
      var d = el('details'), s = el('summary'), k = c.lessons.reduce(function (a, l) { return a + (x.mix[l.id] || 0); }, 0), b = el('span', 'n'), r = el('div', 'r'), tell = function (k) { b.textContent = k ? L(count(k, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالاً'), k + (k === 1 ? ' question' : ' questions')) : ''; }; d.dataset.chapter = c.id; d.open = opened.indexOf(c.id) >= 0; tell(k);
      s.appendChild(el('b', '', (c.term ? c.id + '. ' : '') + L(c.ar, c.en))); s.appendChild(b); d.appendChild(s); if (!c.term) d.appendChild(el('p', 'sub', L('أسئلة أعلى من مستوى الكتاب، لا تدخل إلا إذا اخترتها.', 'Questions above the book’s level. They come in only when you pick them.')));
      c.lessons.forEach(function (l) { r.appendChild(TRYOUT.stepper({ label: (c.term ? l.id + ' ' : '') + L(l.ar, l.en), value: x.mix[l.id] || 0, step: 1, min: 0, max: l.patterns.length, unit: '', on: function (v) { v = Math.round(v); if (size(x.mix) - (x.mix[l.id] || 0) + v > E.TOP) { say(L('الحد ' + E.TOP + ' سؤالاً في الورقة.', 'The limit is ' + E.TOP + ' questions on a paper.'), true); drawMix(); return; } change(function (y) { if (v) y.mix[l.id] = v; else delete y.mix[l.id]; }); drawMix(); } })); }); d.appendChild(r); m.appendChild(d);
    });
    var k = $('#marks'); k.replaceChildren(); E.LEVELS.forEach(function (l) { k.appendChild(TRYOUT.stepper({ label: L(LV[l][0], LV[l][1]), value: x.marks[l], step: 1, min: 1, max: 5, unit: '', on: function (n) { change(function (y) { y.marks[l] = Math.round(n); }); } })); });
    var c = $('#count'); c.replaceChildren(TRYOUT.stepper({ label: L('عدد النماذج', 'Versions'), value: x.versions, step: 1, min: 1, max: E.MOST, unit: '', on: function (n) { if (names.length) { say(L('عدد النماذج الآن بعدد الأسماء.', 'There is one version for each name now.'), true); drawMix(); return; } x = Object.assign({}, x, { versions: Math.round(n) }); keep(); drawAll(); } }));
  }
  function draw() { if (!titled) info.title = L('اختبار الرياضيات، الصف السادس', 'Maths exam, sixth grade'); F.forEach(function (n) { $('#f-' + n).value = info[n] || ''; }); $('#digits').value = east ? '1' : '0'; document.querySelector('[data-ar-only]').hidden = DK.lang === 'en'; drawMix(); drawAll(); }
  // what the teacher set comes back next time, on this device only; the pupils' names are never kept
  function keep() { if (OPEN) DK.save('exam', { x: Object.assign({}, x, { versions: names.length ? 3 : x.versions }), info: Object.assign({}, info, titled ? {} : { title: '' }, timed ? {} : { minutes: '' }), east: east }); }
  function start() { x = E.sample(); old = null; on = 0; show = false; names = []; info = { title: '', school: '', teacher: '', date: '', minutes: '' }; east = false; titled = timed = false; $('#names').value = ''; $('#code').value = ''; say(''); }
  function fresh() { return 1 + Math.floor(Math.random() * 999999); }
  function back() { var s = !OPEN ? null : DK.load('exam', null), t = null; try { t = s && s.x && s.x.mix && s.x.marks && s.x.hard !== undefined ? E.open(E.code(s.x)) : null; } catch (e) { /* a plan kept by an earlier version: start from the example */ } if (t) { x = Object.assign(t, { versions: Math.min(E.MOST, Math.max(1, Math.round(s.x.versions) || 3)) }); info = Object.assign(info, s.info || {}); titled = Boolean(s.info && s.info.title); timed = Boolean(s.info && s.info.minutes); east = Boolean(s.east); } else if (OPEN) x.seed = fresh(); }
  function file(kind) {
    if (!OPEN || !all.length || all.short || !bought(L('اختبارك جاهز. الشراء مرة واحدة ويفتح:', 'Your exam is ready. One purchase opens:'))) return;
    var o = { lang: DK.lang === 'en' ? 'en' : 'ar', east: east, versions: all, total: E.facts(all[0]).marks, code: code(), info: info, names: names.length ? names : null, note: NOTE ? L(NOTE.ar, NOTE.en) : '', picture: function (f) { var lang = DK.lang === 'en' ? 'en' : 'ar'; return Object.assign(FIG.png(f, lang, function (t) { return X.digits(t, east && lang === 'ar'); }), { alt: FIG.alt(f, lang) }); } };
    DK.downloadBlob((NOTE ? 'EXPERIMENTAL-' : '') + (kind === 'key' ? L('مفتاح-المعلم-', 'teacher-key-') : L('أوراق-الطلاب-', 'pupil-papers-')) + code() + '.docx', new Blob([X[kind](o)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); if (!old && x.total && o.total !== x.total) say(L('نزل الملف، ومجموع درجاته ' + o.total + ' لا ' + x.total + '.', 'The file is saved, and its marks add up to ' + o.total + ', not ' + x.total + '.'), true);
  }
  // open for a free try and not on sale (shared/storeCatalog.ts SALE_HELD): nothing is held back, so the top button never speaks of a «full version»
  if (!TRYOUT.closed && !SELL) {
    P.notSold = { lead: { ar: 'كل ما في الأداة مفتوح لك الآن مجاناً، والملفان معه.', en: 'Everything in the tool is open to you now, free, both files included.' }, pay: { ar: 'البيع لم يُفتح بعد. اترك رقمك في صفحة المنتج ونخبرك حين يُفتح.', en: 'It is not on sale yet. Leave your number on the product page and we will tell you when it is.' } };
    D.ar.buy = 'أخبرني حين يُباع'; D.en.buy = 'Tell me when it sells'; D.ar.gateTitle = 'تجربة مجانية كاملة'; D.en.gateTitle = 'The whole tool, free to try';
  }
  DK.init(P, D); if (!TRYOUT.closed) DK.$$('.dk-top .lock').forEach(function (b) { b.classList.remove('lock'); }); start(); back(); draw();
  $('#scope').addEventListener('change', function () { var v = this.value, s = SCOPES.filter(function (o) { return o.id === v; })[0]; if (s) { change(function (y) { y.mix = E.spread(s.chapters, Math.max(size(x.mix), s.chapters.length > 1 ? 20 : 10)); }); drawMix(); } }); $('#hard').addEventListener('change', function () { var v = Number(this.value); change(function (y) { y.hard = v; }); });
  $('#total').addEventListener('input', function () { if (this.readOnly) return; var v = Math.min(300, Number(DK.latinDigits(this.value).replace(/\D/g, '')) || 0); change(function (y) { y.total = v; if (!v) y.fit = false; }); });
  $('#again').addEventListener('click', function () { change(function (y) { y.seed = OPEN ? fresh() : y.seed + 1; }); }); $('#more').addEventListener('click', function () { whole = !whole; drawAll(); if (!whole) $('.sheet').scrollIntoView({ block: 'start' }); }); $('#keyb').addEventListener('click', function () { show = !show; drawAll(); }); $('#reset').addEventListener('click', function () { start(); keep(); draw(); });
  F.forEach(function (n) { $('#f-' + n).addEventListener('input', function () { if (this.readOnly) return; var v = this.value.trim(); if (n === 'minutes') v = DK.latinDigits(v).replace(/\D/g, ''); if (n === 'minutes') timed = Boolean(v); if (n === 'title') titled = Boolean(v); info[n] = v; if (n === 'title' && !v) info.title = L('اختبار الرياضيات، الصف السادس', 'Maths exam, sixth grade'); keep(); if (n === 'title') drawAll(); }); });
  $('#names').addEventListener('input', function () {
    if (this.readOnly) return; var l = E.names(this.value);
    if (l.length > E.MOST) { say(L('الحد 40 اسماً في الملف الواحد، وعندك ' + l.length + '. اقسم الصف على ملفين.', 'The limit is 40 names in one file and you have ' + l.length + '. Split the class into two files.'), true); return; }
    var twice = l.filter(function (n, i) { return l.indexOf(n) !== i; }); names = l; x = Object.assign({}, x, { versions: l.length || 3 }); on = 0;
    say(twice.length ? L('الاسم «' + twice[0] + '» مكتوب مرتين. ستخرج له ورقتان.', '“' + twice[0] + '” is written twice and will get two papers.') : l.length ? L(count(l.length, 'ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة') + '، كل ورقة باسم صاحبها.', l.length + (l.length === 1 ? ' paper, with the pupil’s name.' : ' papers, each with its pupil’s name.')) : '', twice.length > 0); drawMix(); drawAll();
  });
  // the figures of the page are drawn with the page's own letters, so the paper's pictures wait for them
  if (document.fonts && document.fonts.load) { document.fonts.load('400 15px Plex', 'س12'); document.fonts.load('700 15px Plex', 'س12'); }
  function cameBack() { on = 0; keep(); say(old ? L('عاد اختبارك القديم كما كان. تغيير الخطة يبدأ اختباراً جديداً.', 'Your earlier exam is back as it was. Changing the plan starts a new one.') : L('عاد الاختبار كما كان. اختر عدد النماذج نفسه أو أكثر.', 'The exam is back as it was. Pick the same number of versions or more.')); drawMix(); drawAll(); }
  $('#code').addEventListener('change', function () {
    if (this.readOnly || !this.value.trim()) return; var typed = this.value, wrong = function () { say(L('هذا الرقم غير صحيح. راجعه من أعلى الورقة.', 'That number is not right. Check it at the top of the paper.'), true); }, t = E.open(typed);
    if (t) { old = null; x = Object.assign(t, { versions: x.versions }); cameBack(); return; }
    // two parts, not three: a paper of the first version, made again by the very file that made it
    if (typed.trim().split(/[-\u2010-\u2015\u2212]/).length !== 2) { wrong(); return; }
    var go = function () { var o = window.ExamEngine25a.open(typed); if (!o) { wrong(); return; } old = o; cameBack(); }; if (window.ExamEngine25a) { go(); return; }
    var s = document.createElement('script'); s.src = 'engine-25a.js'; s.onload = go; s.onerror = function () { say(L('تعذر فتح الاختبار القديم. تحقق من الاتصال ثم أعد المحاولة.', 'The earlier exam could not be opened. Check the connection and try again.'), true); }; document.head.appendChild(s);
  });
  $('#digits').addEventListener('change', function () { east = this.value === '1'; keep(); drawAll(); });
  $('#papers').addEventListener('click', function () { file('papers'); }); $('#keyfile').addEventListener('click', function () { file('key'); });
  if (OPEN) { $('#papers').classList.remove('lock'); $('#keyfile').classList.remove('lock'); }
  document.addEventListener('dk:lang', draw);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
