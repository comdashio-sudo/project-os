(function () {
  'use strict';
  // after kit.js has settled whether this is the store owner's own preview (it does so once the page is read)
  function boot() {
  var E = window.ExamEngine, X = window.ExamPaper, $ = DK.$, el = TRYOUT.el, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'exam-builder', name: { ar: 'منشئ الاختبارات', en: 'Exam Builder' }, tagline: { ar: 'ورقة لكل طالب ومفتاح محسوب', en: 'A paper per pupil, a worked-out key' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Exam Builder', h1: 'ورقة مختلفة لكل طالب، <em>ومفتاح يقول أين أخطأ</em>', lead: 'رياضيات الصف السادس، في أربعة مواضيع الآن: الكسور، والنسبة المئوية، والمساحة والمحيط، والمعادلات. حدد الأسئلة والدرجات، فيخرج ملف Word جاهز للطباعة وملف للمعلم فيه الإجابات ومعنى كل خطأ.', again: 'أرقام جديدة', mixT: 'خطة الاختبار', mixS: 'كم سؤالاً من كل موضوع ومستوى.', markT: 'درجة السؤال', keyT: 'مفتاح الإجابة', keyS: 'لكل نموذج مفتاحه، والحروف موزعة بالتساوي.', reset: 'أعد المثال',
      infoT: 'بيانات الورقة', infoS: 'كل ما تكتبه يبقى على جهازك.', names: 'أسماء الطلاب، اسم في كل سطر (اختياري): ورقة باسم كل طالب', title: 'عنوان الاختبار', school: 'المدرسة', teacher: 'المعلم', date: 'التاريخ', minutes: 'الزمن بالدقائق', digits: 'شكل الأرقام', codeT: 'رقم اختبار سابق', papers: 'أوراق الطلاب (Word)', keyfile: 'ملف المعلم (Word)', files: 'الملفان يُفتحان ويُعدّلان في Word. اطبع ملف المعلم وحده.',
      howT: 'كيف يعمل؟', how1: 'يكتب السؤال من نمط مدروس', how1b: '36 نمطاً تتغير أرقامها ويبقى مستواها، والإجابة تُحسب ولا تُخمّن.', how2: 'كل خيار خاطئ له معنى', how2b: 'هو نتيجة غلطة محددة، فيعرف المعلم من ورقة الطالب ما الذي لم يفهمه.', how3: 'يعيد الاختبار نفسه', how3b: 'على كل ورقة رقم. اكتبه في أي وقت فيعود الاختبار ومفتاحه كما هما.', honest: 'رياضيات الصف السادس فقط الآن، في أربعة مواضيع. توليد أسئلة من كتابك في مواد أخرى يحتاج ذكاءً اصطناعياً لم نعتمده بعد.' },
    en: { eyebrow: 'Exam Builder', h1: 'A different paper for every pupil, <em>and a key that says what went wrong</em>', lead: 'Sixth-grade maths, in four topics for now: fractions, percentages, area and perimeter, and equations. Set the questions and marks, and get a Word file ready to print, plus a teacher’s file with the answers and what each mistake means.', again: 'New numbers', mixT: 'The exam plan', mixS: 'How many questions from each topic and level.', markT: 'Marks for a question', keyT: 'Answer key', keyS: 'Each version has its own, with the letters spread evenly.', reset: 'Back to the example',
      infoT: 'On the paper', infoS: 'Everything you type stays on your device.', names: 'Pupils’ names, one to a line (optional): a paper with each name', title: 'Exam title', school: 'School', teacher: 'Teacher', date: 'Date', minutes: 'Time in minutes', digits: 'Digits', codeT: 'An earlier exam’s number', papers: 'Pupils’ papers (Word)', keyfile: 'Teacher’s file (Word)', files: 'Both open and can be edited in Word. Print the teacher’s file separately.',
      howT: 'How it works', how1: 'It writes from a studied pattern', how1b: '36 patterns: the numbers change, the level stays, and the answer is worked out, never guessed.', how2: 'Every wrong choice means something', how2b: 'It is what one particular mistake gives, so a pupil’s paper shows what they did not follow.', how3: 'It brings the same exam back', how3b: 'Every paper carries a number. Type it any time and the exam and its key come back as they were.', honest: 'Sixth-grade maths only for now, in four topics. Questions from your own book in other subjects need AI we have not approved yet.' }
  };
  var TP = { fractions: ['الكسور', 'Fractions'], percent: ['النسبة المئوية', 'Percentages'], area: ['المساحة والمحيط', 'Area and perimeter'], equations: ['المعادلات', 'Equations'] }, LV = { easy: ['سهل', 'Easy'], mid: ['متوسط', 'Medium'], hard: ['صعب', 'Hard'] }, F = ['title', 'school', 'teacher', 'date', 'minutes'];
  // open to the teacher's own exam: on sale, on trial, or the store owner's own preview (kit.js), whose files carry the notice
  var NOTE = window.DASHIO_EXPERIMENTAL, OPEN = !TRYOUT.closed || Boolean(NOTE);
  var x, on, show, names, info, east, all, titled;
  var count = function (n, one, two, few, many) { var t = n % 100; return n === 1 ? one : n === 2 ? two : n + ' ' + (t >= 3 && t <= 10 ? few : t >= 11 ? many : one.split(' ')[0]); };
  var LT = function (i) { return X.LETTERS[DK.lang === 'en' ? 'en' : 'ar'][i]; }, VN = function (i) { return X.versionName(i, all.length, DK.lang === 'en' ? 'en' : 'ar'); };
  function say(text, bad) { var m = $('#msg'); m.textContent = text || ''; if (bad) m.dataset.bad = ''; else delete m.dataset.bad; }
  /** The question's text with its fractions drawn as fractions and its figures in their own direction. */
  function rich(into, text) { var ea = east && DK.lang !== 'en'; X.parts(text).forEach(function (p) { if (p.top) { var f = el('bdi', 'frac'); f.setAttribute('role', 'text'); f.setAttribute('aria-label', X.digits(p.top + '/' + p.low, ea)); f.appendChild(el('i', '', X.digits(p.top, ea))); f.appendChild(el('i', '', X.digits(p.low, ea))); into.appendChild(f); } else if (p.number) { var n = el('bdi', '', X.digits(p.number, ea)); if (!ea) n.dir = 'ltr'; into.appendChild(n); } else into.appendChild(document.createTextNode(p.words)); }); return into; }
  function drawAll() {
    all = E.build(x); if (on >= all.length) on = 0;
    var f = E.facts(all[0] || [], x.marks), p = $('#paper'), v = $('#verdict'), none = !f.count || all.short; $('#papers').disabled = $('#keyfile').disabled = none && OPEN;
    if (none) { v.textContent = all.short ? L('لا تكفي الأرقام لهذا العدد من النماذج. قلّل النماذج أو الأسئلة.', 'Not enough different numbers for this many versions. Take fewer versions or questions.') : L('أضف سؤالاً واحداً على الأقل', 'Add at least one question'); v.style.color = 'var(--warn)'; }
    else {
      v.style.color = ''; v.textContent = L(count(f.count, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالاً') + '، و' + count(f.marks, 'درجة واحدة', 'درجتان', 'درجات', 'درجة') + '، و' + count(Math.round(f.minutes), 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة') + ' تقريباً', f.count + (f.count === 1 ? ' question, ' : ' questions, ') + f.marks + (f.marks === 1 ? ' mark' : ' marks') + ', about ' + Math.round(f.minutes) + (Math.round(f.minutes) === 1 ? ' minute' : ' minutes'));
      var s = el('small', '', all.length === 1 ? L('رقم الاختبار ', 'Exam number ') : L('الخطة نفسها في ' + count(all.length, '', 'نموذجين', 'نماذج', 'نموذجاً') + '، ولا سؤال مكرر بينها. رقم الاختبار ', 'The same plan in ' + all.length + ' versions, and no question repeated. Exam number ')), c = el('bdi', 'code', E.code(x)); c.dir = 'ltr'; s.appendChild(c); v.appendChild(s);
    }
    var vs = $('#vers'); vs.replaceChildren(); all.forEach(function (_, i) { var b = el('button', '', names[i] || VN(i)); b.type = 'button'; b.dataset.version = i; b.setAttribute('aria-pressed', String(i === on)); b.addEventListener('click', function () { on = i; drawAll(); }); vs.appendChild(b); });
    p.replaceChildren(); p.toggleAttribute('data-east', east && DK.lang !== 'en'); var k = $('#keyt'); k.replaceChildren(); if (none) return;
    var h = el('header'); h.appendChild(el('b', '', info.title)); h.appendChild(el('span', '', (names[on] ? names[on] + ' · ' : '') + VN(on) + ' · ' + L(count(f.marks, 'درجة واحدة', 'درجتان', 'درجات', 'درجة'), f.marks + ' marks'))); p.appendChild(h);
    var o = el('ol'); all[on].forEach(function (q) {
      var i = el('li'), t = rich(el('p'), L(q.ar, q.en) + ' '); i.dataset.topic = q.topic; t.appendChild(el('small', '', '(' + X.digits(x.marks[q.level], east && DK.lang !== 'en') + ')')); i.appendChild(t);
      var c = el('div', 'ch'); q.choices.forEach(function (a, n) { var s = el('span'); if (show && n === q.key) s.dataset.right = ''; s.appendChild(el('b', '', LT(n))); rich(s, a); if (show && q.why[n]) s.appendChild(rich(el('small', 'why'), L(q.why[n].ar, q.why[n].en))); c.appendChild(s); }); i.appendChild(c); o.appendChild(i);
    }); p.appendChild(o);
    all.forEach(function (a, i) { var d = el('div'); d.appendChild(el('b', '', names[i] || VN(i))); a.forEach(function (q) { d.appendChild(el('span', '', LT(q.key))); }); k.appendChild(d); });
    var kb = $('#keyb'); kb.textContent = show ? L('أخفِ الإجابات', 'Hide the answers') : L('أظهر الإجابات والأخطاء', 'Show the answers and mistakes'); kb.setAttribute('aria-pressed', String(show));
  }
  function change(f) { x = JSON.parse(JSON.stringify(x)); f(x); keep(); drawAll(); }
  function drawMix() {
    var m = $('#mix'); m.replaceChildren(); E.TOPICS.forEach(function (t) { var s = el('section'), r = el('div', 'r'); s.appendChild(el('h3', '', L(TP[t][0], TP[t][1]))); E.LEVELS.forEach(function (l) { r.appendChild(TRYOUT.stepper({ label: L(LV[l][0], LV[l][1]), value: x.mix[t][l], step: 1, min: 0, max: E.PATTERNS, unit: '', on: function (n) { change(function (y) { y.mix[t][l] = Math.round(n); }); } })); }); s.appendChild(r); m.appendChild(s); });
    var k = $('#marks'); k.replaceChildren(); E.LEVELS.forEach(function (l) { k.appendChild(TRYOUT.stepper({ label: L(LV[l][0], LV[l][1]), value: x.marks[l], step: 1, min: 1, max: 5, unit: '', on: function (n) { change(function (y) { y.marks[l] = Math.round(n); }); } })); });
    var c = $('#count'); c.replaceChildren(TRYOUT.stepper({ label: L('عدد النماذج', 'Versions'), value: x.versions, step: 1, min: 1, max: E.MOST, unit: '', on: function (n) { if (names.length) { say(L('عدد النماذج الآن بعدد الأسماء.', 'There is one version for each name now.'), true); drawMix(); return; } change(function (y) { y.versions = Math.round(n); }); } }));
  }
  function draw() { if (!titled) info.title = L('اختبار الرياضيات، الصف السادس', 'Maths exam, sixth grade'); F.forEach(function (n) { $('#f-' + n).value = info[n] || ''; }); $('#digits').value = east ? '1' : '0'; document.querySelector('[data-ar-only]').hidden = DK.lang === 'en'; drawMix(); drawAll(); }
  // what the teacher set comes back next time, on this device only; the pupils' names are never kept
  function keep() { if (OPEN) DK.save('exam', { x: Object.assign({}, x, { versions: names.length ? 3 : x.versions }), info: titled ? info : Object.assign({}, info, { title: '' }), east: east }); }
  function start() { x = E.sample(); on = 0; show = false; names = []; info = { title: '', school: '', teacher: '', date: '', minutes: '45' }; east = false; titled = false; $('#names').value = ''; $('#code').value = ''; say(''); }
  function fresh() { return 1 + Math.floor(Math.random() * 999999); }
  function back() { var s = !OPEN ? null : DK.load('exam', null), t = s && s.x && s.x.mix && s.x.marks ? E.open(E.code(s.x)) : null; if (t) { x = Object.assign(t, { versions: Math.min(E.MOST, Math.max(1, Math.round(s.x.versions) || 3)) }); info = Object.assign(info, s.info || {}); titled = Boolean(s.info && s.info.title); east = Boolean(s.east); } else if (OPEN) x.seed = fresh(); }
  function file(kind) {
    if (!OPEN || !all.length || all.short) return;
    var o = { lang: DK.lang === 'en' ? 'en' : 'ar', east: east, versions: all, marks: x.marks, total: E.facts(all[0], x.marks).marks, code: E.code(x), info: info, names: names.length ? names : null, note: NOTE ? L(NOTE.ar, NOTE.en) : '' };
    DK.downloadBlob((NOTE ? 'EXPERIMENTAL-' : '') + (kind === 'key' ? L('مفتاح-المعلم-', 'teacher-key-') : L('أوراق-الطلاب-', 'pupil-papers-')) + E.code(x) + '.docx', new Blob([X[kind](o)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
  }
  // open for a free try and not on sale (shared/storeCatalog.ts SALE_HELD): nothing is held back, so the top button never speaks of a «full version»
  if (!TRYOUT.closed) {
    P.notSold = { lead: { ar: 'كل ما في الأداة مفتوح لك الآن مجاناً، والملفان معه.', en: 'Everything in the tool is open to you now, free, both files included.' }, pay: { ar: 'البيع لم يُفتح بعد. اترك رقمك في صفحة المنتج ونخبرك حين يُفتح.', en: 'It is not on sale yet. Leave your number on the product page and we will tell you when it is.' } };
    D.ar.buy = 'أخبرني حين يُباع'; D.en.buy = 'Tell me when it sells'; D.ar.gateTitle = 'تجربة مجانية كاملة'; D.en.gateTitle = 'The whole tool, free to try';
  }
  DK.init(P, D); if (!TRYOUT.closed) DK.$$('.dk-top .lock').forEach(function (b) { b.classList.remove('lock'); }); start(); back(); draw();
  $('#again').addEventListener('click', function () { change(function (y) { y.seed = OPEN ? fresh() : y.seed + 1; }); }); $('#keyb').addEventListener('click', function () { show = !show; drawAll(); }); $('#reset').addEventListener('click', function () { start(); keep(); draw(); });
  F.forEach(function (n) { $('#f-' + n).addEventListener('input', function () { if (this.readOnly) return; var v = this.value.trim(); if (n === 'minutes') v = DK.latinDigits(v).replace(/\D/g, ''); if (n === 'title') titled = Boolean(v); info[n] = v; if (n === 'title' && !v) info.title = L('اختبار الرياضيات، الصف السادس', 'Maths exam, sixth grade'); keep(); if (n === 'title') drawAll(); }); });
  $('#names').addEventListener('input', function () {
    if (this.readOnly) return; var l = E.names(this.value);
    if (l.length > E.MOST) { say(L('الحد 40 اسماً في الملف الواحد، وعندك ' + l.length + '. اقسم الصف على ملفين.', 'The limit is 40 names in one file and you have ' + l.length + '. Split the class into two files.'), true); return; }
    var twice = l.filter(function (n, i) { return l.indexOf(n) !== i; }); names = l; x = Object.assign({}, x, { versions: l.length || 3 }); on = 0;
    say(twice.length ? L('الاسم «' + twice[0] + '» مكتوب مرتين. ستخرج له ورقتان.', '“' + twice[0] + '” is written twice and will get two papers.') : l.length ? L(count(l.length, 'ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة') + '، كل ورقة باسم صاحبها.', l.length + (l.length === 1 ? ' paper, with the pupil’s name.' : ' papers, each with its pupil’s name.')) : '', twice.length > 0); drawMix(); drawAll();
  });
  $('#code').addEventListener('change', function () { if (this.readOnly || !this.value.trim()) return; var t = E.open(this.value); if (!t) { say(L('هذا الرقم غير صحيح. راجعه من أعلى الورقة.', 'That number is not right. Check it at the top of the paper.'), true); return; } x = Object.assign(t, { versions: x.versions }); on = 0; keep(); say(L('عاد الاختبار كما كان. اختر عدد النماذج نفسه أو أكثر.', 'The exam is back as it was. Pick the same number of versions or more.')); drawMix(); drawAll(); });
  $('#digits').addEventListener('change', function () { east = this.value === '1'; keep(); drawAll(); });
  $('#papers').addEventListener('click', function () { file('papers'); }); $('#keyfile').addEventListener('click', function () { file('key'); });
  if (OPEN) { $('#papers').classList.remove('lock'); $('#keyfile').classList.remove('lock'); }
  document.addEventListener('dk:lang', draw);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
