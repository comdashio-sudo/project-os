/* Recruitment Assistant, what leaves the page: an interview sheet in Word for each person on the shortlist, and an Excel book of everyone whose totals and order are
   formulas, so a weight changed there changes them there. Written with Feasibility Builder's writers (../feasibility-builder/office.js, study.js), on the person's device. Pure.
   o = {lang, note, job, day, needs: [{name, kind, want, wantText, weight, must, words}], unread: [{file, why}],
        people: [{rank, label, name, mail, tel, file, listed, hand, score, below, cells: [{state, own, value, st, read, why, quotes: [{t, at}]}]}]}, in the page's order. */
(function (root) {
  'use strict';
  var O = root.FeasOffice, S = O.S, Sheet = O.Sheet, col = O.col;
  var one = function (s, most, ar) { s = String(s).replace(/\t/g, ar ? '، ' : ', ').replace(/^\s*[•●▪◦·■\-–*✓✔➢►]\s*/, '').replace(/\s+/g, ' ').trim(); return s.length > most ? s.slice(0, most).replace(/\s+\S*$/, '') + '…' : s; };

  var PAPER = /رخص|شهاد|اعتماد|عضوي|زمال|هيئ|licen[cs]e|certif|registration|member|\bpmp\b|\bsocpa\b|\bcma\b|\bcpa\b|\bacca\b|\bbls\b|\bacls\b/i, DEGREE = /بكالوريوس|ماجستير|دكتوراه|دبلوم|ثانوي|bachelor|master|\bmba\b|\bbsc\b|\bmsc\b|\bphd\b|diploma|degree/i;
  /** The same words on two lines of a CV are shown once. */
  function twice(list) { var had = {}; return list.filter(function (q) { var k = one(q.t, 200, true); if (had[k]) return false; had[k] = 1; return true; }); }
  /** The question a need leaves open for this person: about what the CV says where it says something, and never as if silence were a "no". */
  function question(n, c, ar) {
    var L = function (a, e) { return ar ? a : e; }, b = c.quotes[0] ? (ar ? '«' + one(c.quotes[0].t, 90, ar) + '»' : '“' + one(c.quotes[0].t, 90, ar) + '”') : '', N = n.name;
    if (c.state === 'no') return L('قررت أن شرط «' + N + '» ليس متوفراً. هل من شيء قريب منه يعوّضه؟', 'You decided “' + N + '” is missing. Is there anything close that makes up for it?');
    if (n.kind === 'years') {
      if (c.state === 'none' || !b) return L('ما الخبرة العملية في «' + N + '»، وأين كانت، ومن متى إلى متى؟', 'What work have you done in “' + N + '”, where, and from when to when?');
      if (c.why === 'years' || c.why === 'dates' || c.why === 'nodate') return L('في السيرة ' + b + '. في أي شهر بدأ هذا العمل، وفي أي شهر انتهى؟', 'The CV says ' + b + '. In which month did this work begin, and in which did it end?');
      if (c.why === 'helps') return L('في السيرة ' + b + '. ما الجزء الذي كنت تنجزه بنفسك من هذا العمل؟', 'The CV says ' + b + '. Which part of that work did you do yourself?');
      if (c.why === 'train') return L('في السيرة ' + b + '. ما الذي أنجزته بنفسك في هذا التدريب؟', 'The CV says ' + b + '. What did you do on your own in that training?');
      if (c.why === 'duty') return L('في السيرة ' + b + '. ما الذي كان تحت مسؤوليتك المباشرة من ذلك، وكم استمر؟', 'The CV says ' + b + '. How much of that was yours to do, and for how long?');
      if (c.why === 'says') return L('في السيرة ' + b + '. أين كانت هذه السنوات، ومن متى إلى متى؟', 'The CV says ' + b + '. Where were those years, and from when to when?');
      if (c.state === 'less') return L('الوظائف المؤرخة في السيرة تجمع ' + c.read + '، والمطلوب ' + n.wantText + '. ما الخبرة القريبة التي لم تُكتب؟', 'The dated jobs in the CV add up to ' + c.read + '; we want ' + n.wantText + '. What related work is not written there?');
      return L('في السيرة ' + b + '. ما الذي كان تحت مسؤوليتك المباشرة، وما النتيجة التي تُقاس؟', 'The CV says ' + b + '. What was yours to answer for, and what result can be measured?');
    }
    if (n.kind === 'tongue') return c.state === 'none' ? L('ما مستواك في «' + N + '»؟ ثم أكمل بها دقيقتين من المقابلة.', 'What is your level in “' + N + '”? Then hold two minutes of the interview in it.') : L('في السيرة ' + b + '. أكمل دقيقتين من المقابلة بهذه اللغة لترى المستوى بنفسك.', 'The CV says ' + b + '. Hold two minutes of the interview in this language to hear the level yourself.');
    if (n.kind === 'city') return c.state === 'found' ? L('هل السكن الحالي في «' + N + '»، وهل يناسبك مكان العمل ووقته؟', 'Do you live in “' + N + '” now, and do the workplace and its hours suit you?') : L('أين السكن الحالي، وهل يناسبك العمل في «' + N + '»؟', 'Where do you live now, and would working in “' + N + '” suit you?');
    if (PAPER.test(N) && c.state !== 'none' && !c.why) return L('في السيرة ' + b + '. هل يمكن رؤيته، وحتى متى يسري؟', 'The CV says ' + b + '. May we see it, and until when is it valid?');
    if (DEGREE.test(N) && c.state !== 'none' && !c.why) return L('في السيرة ' + b + '. هل يمكن رؤية الوثيقة؟', 'The CV says ' + b + '. May we see the document?');
    if (c.state === 'none' || !b) return PAPER.test(N) || DEGREE.test(N) ? L('السيرة لا تذكر «' + N + '». هل لديك ذلك، وهل يمكن رؤية الوثيقة؟', 'The CV doesn’t mention “' + N + '”. Do you have it, and may we see the document?') : L('السيرة لا تذكر «' + N + '». هل لديك خبرة في ذلك، وما المثال عليها؟', 'The CV doesn’t mention “' + N + '”. Have you done it, and what is an example?');
    if (c.why === 'hope') return L('في السيرة ' + b + '. إلى أين وصلت في ذلك حتى اليوم؟', 'The CV says ' + b + '. How far have you come with it so far?');
    if (c.why === 'not') return L('في السيرة ' + b + '. ما المقصود بذلك بالضبط؟', 'The CV says ' + b + '. What exactly does that mean?');
    return L('في السيرة ' + b + '. ما آخر مرة احتجت فيها إلى ذلك، وما الذي أنجزته به؟', 'The CV says ' + b + '. When did you last need it, and what did you get done with it?');
  }

  function word(o) {
    var ar = o.lang !== 'en', L = function (a, e) { return ar ? a : e; }, list = o.people.filter(function (p) { return p.listed; }), blocks = [];
    list.forEach(function (p, i) {
      blocks.push({ t: 'h1', v: p.name || p.label, page: i > 0 }); blocks.push({ t: 'p', lead: L('الوظيفة:', 'Job:'), v: o.job || L('بلا اسم', 'not named') });
      var way = [p.tel, p.mail].filter(Boolean).join(L('، ', ', ')); if (way) blocks.push({ t: 'p', lead: L('التواصل:', 'Contact:'), v: way }); blocks.push({ t: 'small', v: L('أُعدت يوم ', 'Prepared on ') + o.day + '. ' + (p.file ? L('من الملف: ', 'From the file: ') + (/^\d/.test(p.file) ? '\u200E' : '') + p.file : '') });
      blocks.push({ t: 'h2', v: p.hand ? L('ما أدخلته أنت من سيرته', 'What you entered from the CV') : L('ما تقوله السيرة', 'What the CV says') });
      blocks.push({ t: 'table', words: [1, 2, 3], widths: [22, 18, 20, 48], head: [L('الشرط', 'Need'), L('المطلوب', 'Wanted'), L('النتيجة', 'Result'), L('الدليل من السيرة', 'Proof from the CV')], rows: o.needs.map(function (n, k) { var c = p.cells[k]; return [n.name + (n.must ? L(' (لازم)', ' (a must)') : ''), n.wantText, { v: c.st + (c.read ? L('، ', ', ') + c.read : ''), tone: c.state === 'found' ? 'good' : c.state === 'none' ? undefined : c.state === 'no' ? 'bad' : 'warn' }, c.quotes.length ? twice(c.quotes).slice(0, 2).map(function (q) { return one(q.t, 130, ar) + ' (' + q.at + ')'; }).join(L('؛ ', '; ')) : p.hand ? L('من قراءتك أنت', 'From your own reading') : L('لا سطر عنه', 'No line about it')]; }) });
      blocks.push({ t: 'h2', v: L('أسئلة المقابلة', 'Interview questions') }); blocks.push({ t: 'table', words: [1], widths: [54, 54], tall: Math.max(700, Math.min(1500, Math.floor(6600 / o.needs.length))), head: [L('السؤال', 'Question'), L('الجواب وملاحظتك', 'Answer and your note')], rows: o.needs.map(function (n, k) { return [question(n, p.cells[k], ar), '']; }) });
      blocks.push({ t: 'small', v: L('ما لم يُكتب قد يكون متوفراً ولم يُذكر. اسأل كل من تقابلهم عن الشروط نفسها، والقرار لك.', '“Not written” does not mean “no”. Ask everyone you meet about the same needs. The decision is yours.') });
    });
    return root.FeasStudy.word({ lang: o.lang, note: o.note, foot: L('ورقة مقابلة. فيها بيانات شخصية: احفظها عندك ولا تُبقها أكثر مما تحتاج.', 'Interview sheet. It holds personal details: keep it to yourself, and no longer than you need.'), blocks: blocks });
  }

  function book(o) {
    var ar = o.lang !== 'en', L = function (a, e) { return ar ? a : e; }, YES = L('نعم', 'Yes'), NO = L('لا', 'No'), K = o.needs.length, first = 8, last = first + o.people.length - 1, c0 = 5, cB = c0 + K, cS = cB + 1, W = '$' + col(c0) + '$5:$' + col(c0 + K - 1) + '$5';
    var A = new Sheet(L('الترتيب', 'Order'), [10, 28, 30, 13].concat(o.needs.map(function () { return 17; }), [15, 13])); A.view = [7, 2]; A.tall[1] = 28; A.tall[4] = 1;
    A.put(1, 1, o.job || L('الوظيفة', 'The job'), S.title).put(1, 2, L('غيّر الأهمية أو أي إجابة في الخلايا الصفراء، فيتغيّر المجموع والترتيب هنا. ', 'Change a weight or any answer in the yellow cells and the total and the order change here. ') + o.day, S.sub); A.merges.push('A2:' + col(cS) + '2'); A.tall[2] = 1; if (o.note) A.put(1, 3, o.note, S.strongText);
    [L('الترتيب', 'Order'), L('المتقدم', 'Applicant'), L('الملف', 'File'), L('في قائمتك', 'Shortlisted')].concat(o.needs.map(function (n) { return n.name; }), [L('دون شرط لازم', 'Below a must'), L('المجموع', 'Total')]).forEach(function (h, i) { A.put(1 + i, 4, h, S.head); });
    [L('الأهمية، 0 إلى 5', 'Weight, 0 to 5'), L('المطلوب', 'Wanted'), L('شرط لازم', 'A must')].forEach(function (t, i) { for (var c = 1; c <= cS; c++) A.put(c, 5 + i, c === 2 ? t : '', S.strongText); });
    o.needs.forEach(function (n, k) { A.put(c0 + k, 5, n.weight, S.typedInt).put(c0 + k, 6, n.kind === 'years' ? n.want : YES, S.typedInt).put(c0 + k, 7, n.must ? YES : NO, S.typedInt); });
    o.people.forEach(function (p, i) {
      var r = first + i, low = '$' + col(cB) + '$' + first + ':$' + col(cB) + '$' + last, tot = '$' + col(cS) + '$' + first + ':$' + col(cS) + '$' + last, got = [], under = [];
      o.needs.forEach(function (n, k) {
        var at = col(c0 + k), c = p.cells[k], v = c.state === 'none' ? L('غير مكتوب', 'Not written') : c.state === 'unclear' ? L('يحتاج نظرك', 'Needs your eye') : n.kind === 'years' ? (c.state === 'no' ? 0 : c.value) : c.state === 'no' ? NO : YES;
        A.put(c0 + k, r, v, n.kind === 'years' && typeof v === 'number' ? S.typed : S.typedInt);
        got.push(n.kind === 'years' ? 'IF(ISNUMBER(' + at + r + '),MAX(0,MIN(1,' + at + r + '/' + at + '$6)),0)*' + at + '$5' : 'IF(' + at + r + '="' + YES + '",1,0)*' + at + '$5');
        under.push(n.kind === 'years' ? 'IF(' + at + '$7="' + YES + '",IF(ISNUMBER(' + at + r + '),IF(' + at + r + '<' + at + '$6,1,0),0),0)' : 'IF(' + at + '$7="' + YES + '",IF(' + at + r + '="' + NO + '",1,0),0)');
      });
      A.calc(1, r, '1+SUMPRODUCT(--((' + tot + '-10*(' + low + '>0))>(' + col(cS) + r + '-10*(' + col(cB) + r + '>0)+0.000001)))', p.rank, S.count).put(2, r, p.name || p.label, p.listed ? S.strongText : S.text).put(3, r, p.file || '', S.text).put(4, r, p.listed ? YES : '', S.count);
      A.calc(cB, r, under.join('+'), p.below, S.count).calc(cS, r, 'IF(SUM(' + W + ')=0,0,(' + got.join('+') + ')/SUM(' + W + '))', p.score, S.pct);
    });
    var B = new Sheet(L('الدليل', 'Proof'), [28, 24, 20, 20, 24, 70, 18, 16]); B.view = [4, 1]; B.tall[1] = 28; B.put(1, 1, L('الدليل من كل سيرة', 'The proof from each CV'), S.title).put(1, 2, L('السطر كما كُتب في السيرة. الاسم ووسائل التواصل مخفية من الأسطر.', 'The line as the CV writes it. Names and contact details are covered in the lines.'), S.sub); B.merges.push('A2:H2');
    [L('المتقدم', 'Applicant'), L('الشرط', 'Need'), L('المطلوب', 'Wanted'), L('النتيجة', 'Result'), L('ما حُسب', 'What was counted'), L('السطر من السيرة', 'The line in the CV'), L('مكانه', 'Where'), L('من قرر', 'Who decided')].forEach(function (h, i) { B.put(1 + i, 4, h, S.head); }); var r = 5;
    o.people.forEach(function (p) { o.needs.forEach(function (n, k) { var c = p.cells[k], q = c.quotes.length ? c.quotes : [{ t: '', at: '' }]; q.forEach(function (x, i) { B.put(1, r, p.name || p.label, S.text).put(2, r, n.name, S.text).put(3, r, n.wantText, S.text).put(4, r, c.st, S.text).put(5, r, i ? '' : c.read || '', S.text).put(6, r, x.t.replace(/\t/g, '  |  '), S.note).put(7, r, x.at, S.text).put(8, r, c.own ? L('أنت', 'You') : p.hand ? '' : L('الأداة', 'The tool'), S.text); r++; }); }); });
    var C = new Sheet(L('كيف حُسب', 'How it was counted'), [30, 26, 12, 12, 90]); C.tall[1] = 28; C.put(1, 1, L('كيف حُسب', 'How it was counted'), S.title); var y = 3, say = function (t) { C.put(1, y, t, S.note); C.merges.push('A' + y + ':E' + y); C.tall[y] = 1; y++; };
    say(L('المجموع = لكل شرط، ما ثبت منه (0 إلى 1) ضرب أهميته، مقسوماً على مجموع الأهميات. السنوات تأخذ نسبتها حتى المطلوب.', 'Total = for each need, how much of it is shown (0 to 1) times its weight, divided by the sum of the weights. Years take their share up to what is wanted.')); say(L('«غير مكتوب» و«يحتاج نظرك» لا يضيفان شيئاً، ولا يُحسبان على المتقدم. من ثبت أنه دون شرط لازم ينزل إلى آخر القائمة ولا يُستبعد.', '“Not written” and “Needs your eye” add nothing and are not a “no”. Whoever is shown to be below a must goes to the end of the list and is not removed.')); say(L('الاسم والعمر والجنسية والجنس والحالة الاجتماعية لا تدخل في الترتيب.', 'Name, age, nationality, gender and marital status take no part in the order.')); y++;
    [L('الشرط', 'Need'), L('المطلوب', 'Wanted'), L('الأهمية', 'Weight'), L('لازم', 'A must'), L('الكلمات التي بُحث عنها', 'The words looked for')].forEach(function (h, i) { C.put(1 + i, y, h, S.head); }); y++; o.needs.forEach(function (n) { C.put(1, y, n.name, S.text).put(2, y, n.wantText, S.text).put(3, y, n.weight, S.count).put(4, y, n.must ? YES : NO, S.count).put(5, y, n.words.join(L('، ', ', ')), S.note); y++; });
    if (o.unread.length) { y++; C.put(1, y, L('ملفات لم تُقرأ', 'Files not read'), S.head).put(2, y, L('السبب', 'Why'), S.head); for (var h = 3; h <= 5; h++) C.put(h, y, '', S.head); y++; o.unread.forEach(function (u) { C.put(1, y, u.file, S.text).put(2, y, u.why, S.text); y++; }); }
    return O.workbook([A, B, C], {}, ar);
  }
  root.HireOut = { word: word, book: book, question: question }; if (typeof module !== 'undefined' && module.exports) module.exports = root.HireOut;
})(typeof window !== 'undefined' ? window : globalThis);
