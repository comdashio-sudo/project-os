(function () {
  'use strict';
  var E = window.ShiftEngine, $ = DK.$, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'shift-planner', name: { ar: 'جدول الورديات', en: 'Shift Planner' }, tagline: { ar: 'توزيع الورديات وكشف التعارضات', en: 'Fill the week, catch every clash' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Shift Planner', h1: 'جدول الأسبوع <em>بلا تعارض ولا مكان فارغ</em>', lead: 'هذا جدول مقهى كما كتبه صاحبه بيده. اضغط «أصلح الجدول»، أو المس أي خانة لترى من يستطيع ومن لا يستطيع، ولماذا.', foundT: 'ما وجدناه في الجدول', absT: 'ماذا لو غاب أحدهم؟', absS: 'اختر الموظف واليوم، فتظهر البدائل التي لا تكسر أي قاعدة.', who: 'الموظف', day: 'اليوم', hrsT: 'ساعات كل موظف', rulesT: 'قواعدك أنت', rulesS: 'غيّر قاعدة، فيُعاد فحص الجدول فوراً. القواعد من اختيارك، وليست رأياً في نظام العمل.', xlsx: 'صدّر الجدول إلى Excel', own: 'أدخل فريقك', honestOwn: 'حساب وفحص بقواعد ثابتة داخل متصفحك، لا تخمين فيه. أسماء فريقك وجداوله تبقى على هذا الجهاز، ولا تصلنا.', h1Own: 'جدول <em>فريقك أنت</em>', leadOwn: 'اكتب الورديات والأسماء مرة واحدة، ثم وزّع الأسبوع بضغطة. المس أي خانة لتعدّلها بيدك، ويُعاد الفحص فوراً.',
      howT: 'كيف يعمل؟', how1: 'تحدد الاحتياج', how1b: 'كم شخصاً، ولأي دور، في كل وردية ويوم.', how2: 'تكتب قيود فريقك', how2b: 'إجازات كل موظف، وسقف ساعاته، والراحة بين ورديتين.', how3: 'يوزّع ويفحص', how3b: 'لا يكسر قاعدة أبداً. المكان الذي لا يستطيعه أحد يبقى مفتوحاً، ويقول لك السبب.', honest: 'حساب وفحص بقواعد ثابتة داخل متصفحك، لا تخمين فيه. البيانات هنا لمقهى وأسماء مختلقة.' },
    en: { eyebrow: 'Shift Planner', h1: 'A week of shifts with <em>no clash and no empty place</em>', lead: 'This is a café’s week as its owner wrote it by hand. Press “Fix the week”, or tap any box to see who can take it, who cannot, and why.', foundT: 'What we found in the week', absT: 'What if someone can’t come?', absS: 'Pick the person and the day: you get only the replacements that break no rule.', who: 'Person', day: 'Day', hrsT: 'Hours per person', rulesT: 'Your own rules', rulesS: 'Change a rule and the week is checked again at once. The rules are yours, not advice on labour law.', xlsx: 'Export the week to Excel', own: 'Enter your team', honestOwn: 'Worked out and checked by fixed rules inside your browser, with no guessing. Your team’s names and weeks stay on this device and never reach us.', h1Own: 'A week for <em>your own team</em>', leadOwn: 'Type your shifts and names once, then fill the week with one press. Tap any box to change it by hand and the week is checked again at once.',
      howT: 'How it works', how1: 'Say what you need', how1b: 'How many people, in which role, on each shift and day.', how2: 'Write your team’s limits', how2b: 'Each person’s days off, their most hours and the rest between two shifts.', how3: 'It fills and checks', how3b: 'It never breaks a rule. A place nobody can take stays open, and it tells you why.', honest: 'Worked out and checked by fixed rules inside your browser, with no guessing. The café and the names are made up.' }
  };
  var NAMES = { khaled: ['خالد', 'Khaled'], sara: ['سارة', 'Sara'], omar: ['عمر', 'Omar'], huda: ['هدى', 'Huda'], yousef: ['يوسف', 'Yousef'], reem: ['ريم', 'Reem'], fahad: ['فهد', 'Fahad'], lama: ['لمى', 'Lama'] };
  var OPEN = !TRYOUT.closed, M = window.ShiftTeam, KEY = 'dashio.shifts.week.v1', T = null, own = false, tab = 'week', at = null, called = {}, undo = [], saved = true, busy = 0, jobs = 0;
  var name = function (id) { return own ? called[id] || '؟' : L(NAMES[id][0], NAMES[id][1]); };
  var DAYS = [['الأحد', 'Sunday', 'أحد', 'Sun'], ['الاثنين', 'Monday', 'اثنين', 'Mon'], ['الثلاثاء', 'Tuesday', 'ثلاثاء', 'Tue'], ['الأربعاء', 'Wednesday', 'أربعاء', 'Wed'], ['الخميس', 'Thursday', 'خميس', 'Thu'], ['الجمعة', 'Friday', 'جمعة', 'Fri'], ['السبت', 'Saturday', 'سبت', 'Sat']];
  var wd = function (d) { return own ? ((T.first + d) % 7 + 7) % 7 : d; };
  var day = function (d) { return L(DAYS[wd(d)][0], DAYS[wd(d)][1]); }, dayS = function (d) { return L(DAYS[wd(d)][2], DAYS[wd(d)][3]); };
  var shift = function (s) { return own ? name(s) : s === 'am' ? L('صباح', 'Morning') : L('مساء', 'Evening'); }, role = function (r) { return own ? name(r) : r === 'barista' ? L('باريستا', 'Barista') : L('كاشير', 'Cashier'); };
  var W, plan, picked, onDay, absWho, absDay;
  /** Days as the person reads them on this week: day and month only. */
  function date(iso, year) { var p = iso.split('-').map(Number), MO = [['يناير', 'January'], ['فبراير', 'February'], ['مارس', 'March'], ['أبريل', 'April'], ['مايو', 'May'], ['يونيو', 'June'], ['يوليو', 'July'], ['أغسطس', 'August'], ['سبتمبر', 'September'], ['أكتوبر', 'October'], ['نوفمبر', 'November'], ['ديسمبر', 'December']][p[1] - 1]; return p[2] + ' ' + L(MO[0], MO[1]) + (year ? ' ' + p[0] : ''); }
  function clock(h) { var m = Math.round((h % 24) * 60); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function many() { return own && W.staff.length ? Object.keys(W.need).some(function (s) { return Object.keys(W.need[s]).length > 1; }) : true; } // one role only: it is not worth saying
  function past() { return Boolean(own && T.weeks[at] && T.weeks[at].past); }
  function n1(n) { return String(Math.round(n * 100) / 100); }
  function hoursAr(n) { return n === 1 ? 'ساعة واحدة' : n === 2 ? 'ساعتين' : n1(n) + (n > 2 && n <= 10 && n % 1 === 0 ? ' ساعات' : ' ساعة'); }
  /** What the week before left with this person that stops shift s on day d: their last shift there, by day and end time. '' when it is something in this week. */
  function lastWeek(code, id, d, s) {
    var p = own && W.prev && W.prev[id], k; if (!p || d === undefined || (code !== 'rest' && code !== 'run')) return ''; for (k = 0; k < d; k++) if (code === 'rest' ? plan[id][k] : !plan[id][k]) return '';
    if (code === 'rest' ? E.shiftOf(W, s).start + 24 * (d - p.day) - p.end >= W.rules.rest : p.day !== -1) return '';
    var when = DAYS[(T.first + 7 + p.day) % 7], on = date(M.add(at, p.day)), end = clock(p.end);
    return code === 'rest' ? L(' بعد وردية ' + when[0] + ' الماضي ' + on + '، وانتهت ' + end, ' after last week’s shift on ' + when[1] + ' ' + on + ', which ended ' + end) : L('، منها ' + p.run + ' من الأسبوع الماضي، آخرها ' + when[0] + ' ' + on + ' حتى ' + end, ', ' + p.run + ' of them last week, the last on ' + when[1] + ' ' + on + ' until ' + end);
  }
  /** Whether last week can stop anyone this week: only then is it said. */
  function carried() { var p = own && W.prev || {}; return W.staff.some(function (x) { var q = p[x.id]; return q && (q.day === -1 || W.shifts.some(function (s) { return (x.not || []).indexOf(s.id) < 0 && s.start - 24 * q.day - q.end < W.rules.rest; })); }); }
  function why(code, id, d, s) {
    var x = W.staff.filter(function (s) { return s.id === id; })[0];
    return { off: L('يوم إجازة', 'day off'), leave: L('غياب مسجّل', 'away that day'), shift: L('وردية مستثناة', 'does not work this shift'), busy: L('وردية أخرى في اليوم نفسه', 'already has a shift that day'), hours: L('فوق ' + x.max + ' ساعة', 'goes over ' + x.max + ' hours'), rest: L('راحة أقل من ' + W.rules.rest + ' ساعة', 'rests less than ' + W.rules.rest + ' hours'), run: L('أكثر من ' + W.rules.run + ' أيام متتالية', 'more than ' + W.rules.run + ' days in a row'), role: L('دور آخر', 'not their role') }[code] + lastWeek(code, id, d, s);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function places(n) { return DK.lang === 'en' ? n + (n === 1 ? ' empty place' : ' empty places') : n === 1 ? 'مكان فارغ' : n === 2 ? 'مكانان فارغان' : n + (n <= 10 ? ' أماكن فارغة' : ' مكاناً فارغاً'); }
  function clashes(n) { return DK.lang === 'en' ? n + (n === 1 ? ' clash' : ' clashes') : n === 1 ? 'تعارض واحد' : n === 2 ? 'تعارضان' : n + (n <= 10 ? ' تعارضات' : ' تعارضاً'); }

  /** This team, needs and rules in one number, so that a week found for them is not called the best after they change. */
  function mark() { var t = JSON.stringify(W), h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; }
  /** What may be said about a week with places left open. «Nothing covers more» is said only when the fewest that must stay open has been worked out and this week meets it. */
  function verdict(c) {
    if (past()) return L('أسبوع مضى', 'a past week'); if (c.missing === c.least) return L('لا توزيع يغطي أكثر من هذا دون كسر قاعدة', 'no filling covers more than this without breaking a rule') + (carried() ? L('، مع الأسبوع الماضي كما تم', ', with last week as it was') : '');
    if (c.someone) return L('يمكن ملء بعضها', 'some of them can be filled');
    if (c.least === undefined) return L('نتأكد إن كان يمكن تغطية أكثر', 'checking whether more can be covered');
    return T.weeks[at] && T.weeks[at].best === mark() ? L('هذا أفضل ما وجدناه، وقد يوجد أفضل', 'this is the best we found, and there may be a better one') : L('قد يوجد توزيع يغطي أكثر', 'there may be a filling that covers more');
  }
  function drawState(c) {
    var s = $('#state'), bad = c.clashes.length, any = W.staff.some(function (x) { return plan[x.id].some(Boolean); });
    s.dataset.tone = bad ? 'bad' : c.missing ? 'warn' : 'good';
    s.textContent = bad || c.missing ? [bad ? clashes(bad) : '', c.missing ? places(c.missing) : ''].filter(Boolean).join(L(' و', ' and ')) : L('الأسبوع مكتمل بلا تعارض', 'The week is full, with no clash');
    var full = c.met + L(' من ', ' of ') + c.need + L(' مكاناً مغطاة', ' places covered'); s.appendChild(el('small', '', full + ' · ' + (!any && own ? L('لم يُوزّع بعد', 'not filled yet') : own && !bad && c.missing ? verdict(c) : bad ? L('جدول لا يُعتمد كما هو', 'not safe to publish as it is') : L('كل راحة وإجازة وسقف ساعات محفوظ', 'every rest, day off and hour limit kept'))));
    if (!own) { $('#fix').hidden = $('#hand').hidden = false; $('#fix').disabled = false; $('#fix').textContent = L('أصلح الجدول', 'Fix the week'); $('#hand').textContent = L('ارجع إلى الجدول اليدوي', 'Back to the hand-made week'); $('#undo').hidden = true; return; }
    var hold = any && !bad && c.someone, more = any && !bad && c.missing > 0 && !hold && c.missing !== c.least; $('#fix').hidden = past() || (any && !bad && !hold && !more); $('#fix').dataset.how = hold ? 'keep' : more ? 'more' : ''; $('#fix').disabled = $('#hand').disabled = Boolean(busy);
    $('#fix').textContent = busy ? L('يوزّع الآن…', 'Filling…') : hold ? L('املأ الفارغ فقط', 'Fill the empty places only') : more ? L('ابحث أكثر', 'Look further') : L('وزّع الأسبوع', 'Fill the week');
    $('#hand').hidden = past() || !any || bad > 0; $('#hand').textContent = L('أعد التوزيع من جديد', 'Fill it again from scratch'); $('#undo').hidden = past() || !undo.length; $('#undo').textContent = L('تراجع', 'Undo');
  }
  function badCells(c) { var m = {}; c.clashes.forEach(function (x) { if (x.day !== null) m[x.id + x.day] = 1; else W.staff.forEach(function () { for (var d = 0; d < 7; d++) if (plan[x.id][d]) m[x.id + d] = m[x.id + d] || 0; }); }); return m; }
  function kindOf(s) { for (var i = 0; i < W.shifts.length; i++) if (W.shifts[i].id === s) return i; return 0; }
  function drawGrid(c) {
    var bad = badCells(c), t = el('table', 'grid'), h = t.createTHead().insertRow(); h.appendChild(el('th'));
    for (var d = 0; d < 7; d++) { var th = el('th', '', dayS(d)); th.scope = 'col'; if (own) th.appendChild(el('small', '', String(+M.add(at, d).slice(8))));  if (d !== onDay) th.dataset.hide = ''; h.appendChild(th); }
    var body = t.createTBody();
    W.staff.forEach(function (x) {
      var r = body.insertRow(), w = el('th', 'who', name(x.id)); w.scope = 'row'; if (many()) w.appendChild(el('small', '', x.roles.map(role).join(L(' و', ' and ')))); r.appendChild(w);
      for (var d = 0; d < 7; d++) {
        var td = r.insertCell(), cell = plan[x.id][d], b = el('button', 'c'); b.type = 'button'; if (d !== onDay) td.dataset.hide = '';
        if (cell) { b.dataset.k = kindOf(cell.s); b.appendChild(el('b', '', shift(cell.s))); if (many()) b.appendChild(el('small', '', role(cell.r))); }
        else if (E.away(x, d)) { b.dataset.off = ''; b.textContent = x.off.indexOf(d) >= 0 ? L('إجازة', 'Off') : L('غياب', 'Away'); } else b.textContent = past() ? '' : '+';
        if (past()) b.disabled = true;
        if (bad[x.id + d]) b.dataset.bad = '';
        b.setAttribute('aria-pressed', String(Boolean(picked && picked.id === x.id && picked.d === d)));
        b.setAttribute('aria-label', name(x.id) + ', ' + day(d) + ': ' + (cell ? shift(cell.s) + (many() ? ' ' + role(cell.r) : '') : E.away(x, d) ? L('إجازة', 'day off') : L('بلا وردية', 'no shift')) + (bad[x.id + d] ? L('، تعارض', ', clash') : ''));
        b.dataset.cell = x.id + '-' + d;
        b.addEventListener('click', function (id, d) { return function () { picked = picked && picked.id === id && picked.d === d ? null : { id: id, d: d }; draw(); if (picked) $('#pick').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; }(x.id, d));
        td.appendChild(b);
      }
    });
    var r = body.insertRow(); r.className = 'need'; var hd = el('th', 'who', L('المطلوب', 'Needed')); hd.scope = 'row'; r.appendChild(hd);
    var all = c.all;
    for (d = 0; d < 7; d++) { var td = r.insertCell(), n = el('div', 'n'); if (d !== onDay) td.dataset.hide = ''; all.filter(function (k) { return k.day === d && (k.need || k.have); }).forEach(function (k) { var sp = el('span', '', shift(k.shift) + ' ' + (many() ? role(k.role) + ' ' : '')); sp.appendChild(el('bdi', '', k.have + '/' + k.need)); if (k.have < k.need) sp.dataset.short = ''; if (k.have > k.need) sp.dataset.extra = ''; n.appendChild(sp); }); td.appendChild(n); }
    $('#grid').replaceChildren(t);
    var tabs = $('#days'); tabs.replaceChildren(); for (d = 0; d < 7; d++) (function (d) { var b = el('button', '', dayS(d)); b.type = 'button'; b.setAttribute('aria-pressed', String(d === onDay)); var dot = el('i'), hot = c.short.some(function (s) { return s.day === d; }) || c.clashes.some(function (s) { return s.day === d; }); if (hot) dot.dataset.x = ''; b.appendChild(dot); b.addEventListener('click', function () { onDay = d; picked = null; draw(); }); tabs.appendChild(b); })(d);
    var lg = $('#legend'); lg.replaceChildren(); W.shifts.map(function (s) { return own ? [kindOf(s.id), shift(s.id) + ' ' + L(clock(s.start) + ' إلى ' + clock(s.end), clock(s.start) + ' to ' + clock(s.end)) + (s.end > 24 ? L(' من اليوم التالي', ' the next day') : '')] : s.id === 'am' ? [0, L('صباح 7 إلى 15', 'Morning 7 to 15')] : [1, L('مساء 15 إلى 23', 'Evening 15 to 23')]; }).forEach(function (k) { var li = el('li'), i = el('i'); i.dataset.k = k[0]; li.appendChild(i); li.appendChild(document.createTextNode(k[1])); lg.appendChild(li); }); $('#pray').hidden = own; $('#pray').textContent = L('وقت الصلاة ضمن كل وردية ويتناوب عليه الفريق. ويوم الجمعة يُغلق المقهى من 11:30 إلى 1:00 ظهراً، ثم تكمل الوردية الصباحية.', 'Prayer time is inside every shift and the team takes turns. On Friday the café closes from 11:30 to 1:00, then the morning shift carries on.');
  }
  function drawPick() {
    var box = $('#pick'); if (past()) picked = null; box.hidden = !picked; if (!picked) return; box.replaceChildren();
    var x = W.staff.filter(function (s) { return s.id === picked.id; })[0], d = picked.d, cur = plan[x.id][d];
    box.appendChild(el('h3', '', name(x.id) + ' · ' + day(d))); var opts = el('div', 'opts'); box.appendChild(opts);
    function option(label, note, bad, on, val) { var b = el('button', '', label); b.type = 'button'; b.appendChild(el('small', bad ? 'x' : '', note)); b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', function () { change(function (p) { p[x.id][d] = val; }); }); opts.appendChild(b); }
    option(L('بلا وردية', 'No shift'), L('راحة هذا اليوم', 'Rests that day'), false, !cur, null);
    W.shifts.forEach(function (s) { x.roles.forEach(function (r) { var p = E.clone(plan); p[x.id][d] = null; var no = E.blocks(W, p, x.id, d, s.id, r); option(shift(s.id) + (many() ? ' · ' + role(r) : ''), no.length ? L('لا يناسب: ', 'Does not fit: ') + no.map(function (k) { return why(k, x.id, d, s.id); }).join(L('، ', ', ')) : L('مناسب', 'Fits'), no.length > 0, Boolean(cur && cur.s === s.id && cur.r === r), { s: s.id, r: r }); }); });
    if (!own) return; var gone = x.leave.indexOf(d) >= 0, b = el('button', '', gone ? L('ألغِ الغياب', 'Back, can work') : L('سجّل غياب هذا اليوم', 'Away this day')); b.type = 'button'; b.id = 'away'; b.appendChild(el('small', '', gone ? L('متاح من جديد في ' + date(M.add(at, d)), 'Free again on ' + date(M.add(at, d))) : L(cur ? 'تُرفع الوردية، ولا يُوزّع شيء في هذا اليوم' : 'لا يُوزّع شيء في هذا اليوم', cur ? 'Their shift is taken off and nothing is given to them' : 'Nothing is given to them')));
    b.addEventListener('click', function () { change(function (p) { p[x.id][d] = null; leave(x.id, d, !gone); }); }); opts.appendChild(b);
  }
  /** Why each of them cannot, the first few by name: a list of thirty reasons is not an answer. */
  function reasons(list, d, s) { var some = list.slice(0, 5), rest = list.length - some.length; return some.map(function (q) { return name(q.id) + ' (' + why(q.why[0], q.id, d, s) + ')'; }).join(L('، ', ', ')) + (rest ? L('، و' + rest + ' غيرهم', ', and ' + rest + ' more') : ''); }
  function drawFound(c) {
    var ul = $('#found'); ul.replaceChildren();
    function item(tone, title, body) { var li = el('li'); li.dataset.tone = tone; li.appendChild(el('b', '', title)); li.appendChild(document.createTextNode(body)); ul.appendChild(li); }
    c.clashes.forEach(function (x) {
      var n = name(x.id);
      if (x.kind === 'leave') item('bad', n + ' · ' + day(x.day), L('وردية في يوم غياب.', 'Has a shift on a day they are away.'));
      else if (x.kind === 'shift') item('bad', n + ' · ' + day(x.day), L('وردية ' + shift(x.shift) + '، وهي مستثناة في بيانات فريقك.', 'Has the ' + shift(x.shift) + ' shift, which you said they do not work.'));
      else if (x.kind === 'rest' && x.from < 0) item('bad', n + ' · ' + day(x.day), L('الراحة ' + hoursAr(x.gap) + ' فقط بعد آخر وردية في الأسبوع السابق، وقاعدتك ' + W.rules.rest + '.', 'Rests only ' + n1(x.gap) + ' hours after their last shift of the week before; your rule is ' + W.rules.rest + '.'));
      else if (x.kind === 'off') item('bad', n + ' · ' + day(x.day), L('وردية في يوم إجازة.', 'Has a shift on a day off.'));
      else if (x.kind === 'rest') item('bad', n + ' · ' + day(x.day), L('الراحة ' + (x.gap <= 0 ? 'أقل من ساعة' : hoursAr(x.gap)) + ' فقط بين نهاية وردية ' + day(x.from) + ' وبداية وردية ' + day(x.day) + '، وقاعدتك ' + W.rules.rest + '.', 'Rests ' + (x.gap <= 0 ? 'under an hour' : 'only ' + n1(x.gap) + ' hours') + ' between the end of ' + day(x.from) + '’s shift and the start of ' + day(x.day) + '’s; your rule is ' + W.rules.rest + '.'));
      else if (x.kind === 'hours') item('bad', n, L('الساعات ' + x.hours + '، والسقف ' + x.max + '.', 'Has ' + x.hours + ' hours; the limit is ' + x.max + '.'));
      else if (x.kind === 'run') item('bad', n + ' · ' + day(x.day), L(x.run + ' أيام متتالية، وقاعدتك ' + W.rules.run + '.', 'Works ' + x.run + ' days in a row; your rule is ' + W.rules.run + '.'));
      else item('bad', n + ' · ' + day(x.day), L('وردية في دور غير مسجّل.', 'Placed in a role that is not theirs.'));
    });
    var week = c.proof.filter(function (x) { return x.kind !== 'day'; }), told = {}, empty = own && !W.staff.some(function (x) { return plan[x.id].some(Boolean); });
    week.forEach(function (x) {
      var r = x.role !== null && many() ? role(x.role) : '', t = L('فريقك لا يكفي هذا الأسبوع', 'Your team is too small for this week') + (r ? ' · ' + r : '');
      if (x.kind === 'places') item('warn', t, L('تحتاج ' + x.need + ' وردية، وأقصى ما يمكن مع الإجازات والأيام المتتالية ' + x.have + '. ينقصك ' + (x.need - x.have) + '، ولا يغطيها أي توزيع.', 'You need ' + x.need + ' shifts; with days off and days in a row, ' + x.have + ' is the most there can be. You are ' + (x.need - x.have) + ' short, and no filling covers that.'));
      else item('warn', t, L('تحتاج ' + hoursAr(x.need) + '، ومجموع سقف الساعات ' + hoursAr(x.have) + '. ينقصك ' + hoursAr(x.need - x.have) + '، ولا يغطيها أي توزيع.', 'You need ' + n1(x.need) + ' hours and the hour limits add up to ' + n1(x.have) + '. You are ' + n1(x.need - x.have) + ' hours short, and no filling covers that.'));
    });
    c.proof.filter(function (x) { return x.kind === 'day'; }).forEach(function (x) { // a day with too few people: one line for the day, the places left open in it, and who is off
      var gaps = c.short.filter(function (k) { return k.day === x.day && (x.role === null || k.role === x.role); }), off = W.staff.filter(function (p) { return E.away(p, x.day) && (x.role === null || p.roles.indexOf(x.role) >= 0); }).map(function (p) { return name(p.id); }); if (!empty) gaps.forEach(function (k) { told[k.day + k.shift + '|' + k.role] = 1; });
      item('warn', day(x.day) + (x.role !== null && many() ? ' · ' + role(x.role) : '') + L(': تحتاج ' + x.need + '، والمتاح ' + x.have, ': you need ' + x.need + ', ' + (x.have || 'nobody') + ' can work'), (empty || !gaps.length ? '' : L('بقي بلا أحد: ', 'Left open: ') + gaps.map(function (k) { return shift(k.shift) + (many() ? ' ' + role(k.role) : '') + (k.need - k.have > 1 ? ' ×' + (k.need - k.have) : ''); }).join(L('، ', ', ')) + '. ') + (off.length ? L('في إجازة أو غياب: ', 'Off or away: ') + off.slice(0, 6).join(L('، ', ', ')) + (off.length > 6 ? L(' و' + (off.length - 6) + ' غيرهم', ' and ' + (off.length - 6) + ' more') : '') + '. ' : '') + L('أضف شخصاً أو انقل إجازة.', 'Add someone or move a day off.'));
    });
    if (own && !W.staff.some(function (x) { return plan[x.id].some(Boolean); })) { item(c.proof.length ? 'warn' : 'good', L('لم يُوزّع هذا الأسبوع بعد', 'This week is not filled yet'), L('اضغط «وزّع الأسبوع»، أو املأ الخانات بيدك.', 'Press “Fill the week”, or fill the boxes by hand.')); return; }
    c.short.filter(function (s) { return !told[s.day + s.shift + '|' + s.role]; }).forEach(function (s) {
      var k = E.candidates(W, plan, s.day, s.shift, s.role), can = k.can.slice(0, 3).map(function (q) { return name(q.id); });
      item('warn', day(s.day) + ' · ' + shift(s.shift) + (many() ? ' ' + role(s.role) : ''), L('ينقص ' + (s.need - s.have) + ' من ' + s.need + '. ', (s.need - s.have) + ' of ' + s.need + ' missing. ') + (can.length ? L('يستطيع: ', 'Can take it: ') + can.join(L('، ', ', ')) + '.' : !k.cannot.length ? L('لا أحد في فريقك يعمل هذا الدور.', 'Nobody on your team works this role.') : L('لا أحد يأخذها مباشرة: ', 'Nobody can take it directly: ') + reasons(k.cannot, s.day, s.shift) + '.'));
    });
    c.extra.forEach(function (s) { item('warn', day(s.day) + ' · ' + shift(s.shift) + (many() ? ' ' + role(s.role) : ''), L('عدد أكثر من المطلوب: ' + s.have + ' والمطلوب ' + s.need + '.', 'More than needed: ' + s.have + ' for ' + s.need + '.')); });
    drawMore(ul, c);
    if (!ul.children.length) item('good', L('لا شيء يحتاج تدخلك', 'Nothing needs you'), L('كل مكان مغطى، ولا قاعدة مكسورة. المس أي خانة لتجرّب تغييراً.', 'Every place is covered and no rule is broken. Tap any box to try a change.'));
  }
  function drawAbs() {
    $('#absCard').hidden = past(); if (past() || !W.staff.length) return; if (!W.staff.some(function (x) { return x.id === absWho; })) absWho = W.staff[0].id;
    var a = $('#absWho'), b = $('#absDay'), ul = $('#abs'); a.replaceChildren(); b.replaceChildren(); ul.replaceChildren();
    W.staff.forEach(function (x) { a.appendChild(new Option(name(x.id), x.id, false, x.id === absWho)); }); for (var d = 0; d < 7; d++) b.appendChild(new Option(day(d), d, false, d === absDay));
    var r = E.absent(W, plan, absWho, absDay);
    function item(tone, title, body, next, again) { var li = el('li'); li.dataset.tone = tone; li.appendChild(el('b', '', title)); if (body) li.appendChild(document.createTextNode(body)); if (next) { var row = el('div', 'row'), bt = el('button', 'sm', L('طبّق هذا البديل', 'Use this replacement')); bt.type = 'button'; bt.addEventListener('click', function () { if (own) change(function (p) { Object.keys(p).forEach(function (k) { p[k] = next[k]; }); leave(absWho, absDay, true); }); else { W = r.week; plan = next; } onDay = absDay; picked = null; draw(); DK.toast(L('عُدّل الجدول وأُعيد فحصه', 'The week was changed and checked again')); }); row.appendChild(bt); li.appendChild(row); }
      if (again) { var r2 = el('div', 'row'), b2 = el('button', 'sm', L('سجّل الغياب وأعد التوزيع', 'Mark the absence and fill again')); b2.type = 'button'; b2.id = 'absAgain'; b2.addEventListener('click', function () { change(function (p) { p[absWho][absDay] = null; leave(absWho, absDay, true); }); onDay = absDay; spread('again'); }); r2.appendChild(b2); li.appendChild(r2); }
      ul.appendChild(li); }
    var others = r.who.cannot.filter(function (k) { return k.id !== absWho; });
    if (!r.open) { item('good', L('لا وردية في هذا اليوم', 'No shift that day'), L('الغياب لا يؤثر في الجدول.', 'Their absence changes nothing.')); return; }
    r.who.can.slice(0, 2).forEach(function (k, i) { var p = E.clone(r.plan); p[k.id][absDay] = r.open; item('good', L('البديل: ' + name(k.id), name(k.id) + ' can take it directly'), L('الساعات الآن ' + n1(k.hours) + ' وتصبح ' + n1(k.hours + E.len(E.shiftOf(W, r.open.s))) + '.', 'Has ' + n1(k.hours) + ' hours now, ' + n1(k.hours + E.len(E.shiftOf(W, r.open.s))) + ' after.'), p); });
    if (!r.who.can.length) r.swaps.slice(0, 2).forEach(function (s) { item('good', L('تبديل: ' + name(s.takes) + ' بدلاً من ' + name(absWho), 'Swap: ' + name(s.takes) + ' takes it'), L('وتنتقل وردية ' + shift(s.gives.s) + ' ' + day(s.gives.day) + ' إلى ' + name(s.to) + '.', name(s.to) + ' takes over the ' + (own ? shift(s.gives.s) : shift(s.gives.s).toLowerCase()) + ' shift on ' + day(s.gives.day) + '.'), s.plan); });
    if (!r.who.can.length && !r.swaps.length) item('bad', L('لا بديل مباشر ولا بتبديل واحد', 'No direct replacement, and no single swap'), others.length ? reasons(others, absDay, r.open && r.open.s) + '.' : L('لا أحد غير ' + name(absWho) + ' في فريقك يعمل هذا الدور.', 'Nobody else on your team works this role.'), null, own);
  }
  function drawSide(c) {
    var ul = $('#hrs'); ul.replaceChildren(); c.hours.forEach(function (h) { var li = el('li', h.hours > h.max ? 'bad' : ''); li.appendChild(el('span', '', name(h.id))); var t = el('div', 't'), i = el('i'); i.style.width = Math.min(100, h.hours / h.max * 100) + '%'; t.appendChild(i); li.appendChild(t); li.appendChild(el('span', 'v', n1(h.hours) + ' / ' + n1(h.max))); ul.appendChild(li); });
    var box = $('#rules'); box.replaceChildren(); if (past()) { box.appendChild(el('p', 'sub', L('أسبوع مضى، بقواعده كما كانت: راحة ' + W.rules.rest + ' ساعة، و' + W.rules.run + ' أيام متتالية.', 'A past week, under its own rules: ' + W.rules.rest + ' hours of rest and ' + W.rules.run + ' days in a row.'))); return; }
    box.appendChild(TRYOUT.stepper({ label: L('أقل راحة بين ورديتين', 'Least rest between shifts'), value: W.rules.rest, step: 1, min: own ? 0 : 6, max: 16, unit: L('ساعة', 'h'), on: function (v) { W = Object.assign({}, W, { rules: { rest: v, run: W.rules.run } }); if (own) { T.rules.rest = v; save(); } redrawData(); } }));
    box.appendChild(TRYOUT.stepper({ label: L('أكثر أيام متتالية', 'Most days in a row'), value: W.rules.run, step: 1, min: 3, max: 7, unit: L('يوم', 'days'), on: function (v) { W = Object.assign({}, W, { rules: { rest: W.rules.rest, run: v } }); if (own) { T.rules.run = v; save(); } redrawData(); } }));
  }
  function redrawData() { var c = E.check(W, plan); c.all = E.cover(W, plan); c.proof = own ? E.limits(W) : []; c.least = own ? leastOf(c) : undefined; c.someone = c.short.some(function (s) { return E.candidates(W, plan, s.day, s.shift, s.role).can.length > 0; }); drawState(c); drawGrid(c); drawPick(); drawFound(c); drawAbs(); return c; }
  function draw() {
    drawViews(); var week = !own || tab === 'week'; $('#week').hidden = $('#below').hidden = !week; $('#setup').hidden = week; $('#how').hidden = own && !week;
    $('.hero h1').innerHTML = L(D.ar, D.en)[own ? 'h1Own' : 'h1']; $('.hero .lead').textContent = L(D.ar, D.en)[own ? 'leadOwn' : 'lead']; $('#honest').textContent = L(D.ar, D.en)[own ? 'honestOwn' : 'honest']; $('#toOwn').hidden = own; $('#rulesS').hidden = past();
    if (own) { called = past() ? T.weeks[at].past.names : M.names(T); W = M.week(T, at); plan = M.plan(T, at); }
    if (week) drawSide(redrawData()); else SETUP.draw();
  }

  // ── the buyer's own team: typed once, kept in this browser, a plan for each week ──
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(T)); saved = true; } catch (e) { saved = false; } drawSaved(); }
  function drawSaved() { var s = $('#saved'); s.hidden = !own; s.dataset.tone = saved ? '' : 'bad'; s.textContent = saved ? L('يُحفظ وحده على هذا الجهاز وهذا المتصفح فقط', 'Saved by itself, on this device and browser only') : L('لم يُحفظ: متصفحك يمنع الحفظ أو امتلأت ذاكرته. صدّر الجدول إلى Excel قبل أن تغلق الصفحة.', 'Not saved: your browser blocks saving or its storage is full. Export the week to Excel before you close the page.'); }
  /** One change to the week by hand: remembered for «undo», saved, drawn. */
  function change(how) { if (!own) { plan = E.clone(plan); how(plan); draw(); return; } remember(); plan = E.clone(plan); how(plan); M.keep(T, at, plan); save(); draw(); }
  function remember() { undo.push({ at: at, plan: T.weeks[at] ? JSON.stringify(T.weeks[at]) : '', leave: T.staff.map(function (x) { return [x.id, x.leave.slice()]; }) }); if (undo.length > 30) undo.shift(); }
  function leave(id, d, gone) { var x = T.staff.filter(function (s) { return s.id === id; })[0], on = M.add(at, d); x.leave = x.leave.filter(function (q) { return q !== on; }); if (gone) x.leave.push(on); }
  function drawViews() {
    var v = $('#views'); v.hidden = !OPEN; if (!OPEN) return; v.replaceChildren(); var seg = el('div', 'seg'); seg.setAttribute('role', 'group'); v.appendChild(seg);
    function b(label, on, go, id) { var x = el('button', '', label); x.type = 'button'; x.id = id; x.setAttribute('aria-pressed', String(on)); x.addEventListener('click', go); seg.appendChild(x); }
    var bad = own ? M.problems(T).length : 0;
    b(L('جدول فريقي', 'My week'), own && tab === 'week', function () { open(M.problems(T || {}).length ? 'setup' : 'week'); }, 'vWeek'); b(L('فريقي وورديّاتي', 'My team and shifts'), own && tab === 'setup', function () { open('setup'); }, 'vSetup'); b(L('المثال', 'The example'), !own, function () { own = false; undo = []; start(); draw(); }, 'vExample');
    if (!T) $('#vWeek').hidden = true; else if (own && bad) $('#vWeek').disabled = true;
    drawSaved(); var nav = $('#nav'); nav.hidden = !own || tab !== 'week'; if (nav.hidden) return; nav.replaceChildren(); var now = M.weekStart(T, today()), to = M.add(at, 6);
    // One week at a time: each week alone is worked out and proven, a run of them is not, so a second one takes the place of the first (and «undo» brings it back).
    var next = M.add(now, 7), live = Object.keys(T.weeks).filter(function (k) { return k >= now; }).sort()[0], other = at === now ? next : now, p = el('p', '', date(at) + L(' إلى ', ' to ') + date(to, true)); p.appendChild(el('small', '', at === now ? L('هذا الأسبوع', 'This week') : L('الأسبوع القادم', 'Next week'))); nav.appendChild(p);
    var x = el('button', 'sm', (other === now ? L('خطّط هذا الأسبوع', 'Plan this week') : L('خطّط الأسبوع القادم', 'Plan next week')) + (live ? L(' بدله', ' instead') : '')); x.type = 'button'; x.id = 'other'; x.disabled = busy > 0;
    x.addEventListener('click', function () { if (live) { at = live; remember(); delete T.weeks[live]; save(); } at = other; picked = null; draw(); }); nav.appendChild(x);
  }
  function open(to) {
    if (!T) { T = M.blank(0, L('موظف', 'Staff')); }
    if (!own) { own = true; undo = []; picked = null; at = at || M.weekStart(T, today()); onDay = 0; absDay = 0; absWho = null; } tab = to; draw(); if (to === 'setup' || to === 'week') $('#views').scrollIntoView({ block: 'nearest' });
  }
  /** Fills the week beside the page, in a worker; where a browser gives none, in the page itself after it has said so. */
  var src = document.querySelector('script[src*="engine"]').src, crew = null, waiting = {}, known = {};
  function ask(message, done) {
    var n = message.n = ++jobs, here = function () { setTimeout(function () { done(message.ask === 'least' ? { least: E.least(message.week) } : { found: E.best(message.week, message.keep, message.effort) }); }, 40); }; waiting[n] = { done: done, here: here };
    try { if (!crew) { crew = new Worker(src); crew.onmessage = function (m) { var k = waiting[m.data.n]; delete waiting[m.data.n]; if (k) k.done(m.data); }; crew.onerror = function (e) { if (e.preventDefault) e.preventDefault(); crew = null; var all = waiting; waiting = {}; Object.keys(all).forEach(function (k) { all[k].here(); }); }; } crew.postMessage(message); } catch (e) { crew = null; delete waiting[n]; here(); }
  }
  /** The fewest places this very week must leave open, once it is known: asked for beside the page the first time it is needed, for these people, needs and rules. */
  function leastOf(c) {
    if (past() || !c.missing || c.clashes.length || !W.staff.some(function (x) { return plan[x.id].some(Boolean); })) return undefined;
    var key = JSON.stringify(W); if (known[key] === undefined) { known[key] = null; ask({ ask: 'least', week: W }, function (m) { known[key] = m.least; if (own && tab === 'week' && !busy) draw(); }); } return known[key] === null ? undefined : known[key];
  }
  /** «What would cover more?» (more.js): asked for once the open places are proven the fewest, worked out beside the page, and kept for this very week. */
  var helps = {}, helper = null, helpFor = '';
  function helpOf(c) {
    if (past() || !own || !c.missing || c.clashes.length || c.missing !== c.least || busy) return null; var key = JSON.stringify(W); if (helps[key]) return helps[key]; if (helpFor === key) return helps[key];
    if (helper) helper.terminate(); helper = null; helpFor = key; var h = helps[key] = { done: 0, of: 0, more: null }, show = function () { if (own && tab === 'week' && !busy && JSON.stringify(W) === key) draw(); };
    function here() { var m = window.ShiftMore.start(JSON.parse(key), c.missing); (function next() { setTimeout(function () { if (helpFor !== key) { delete helps[key]; return; } var on = m.step(); h.done = m.at(); h.of = m.total; if (on) { next(); showCount(h); } else { h.more = m.end(); show(); } }, 30); })(); }
    try {
      helper = new Worker(document.querySelector('script[src*="more"]').src); helper.onmessage = function (m) { if (m.data.key !== key) return; if (m.data.more) { h.more = m.data.more; helper.terminate(); helper = null; show(); } else { h.done = m.data.done; h.of = m.data.of; showCount(h); } };
      helper.onerror = function (e) { if (e.preventDefault) e.preventDefault(); helper = null; here(); }; helper.postMessage({ key: key, week: W, open: c.missing });
    } catch (e) { helper = null; here(); }
    Object.keys(helps).forEach(function (k) { if (k !== key && !helps[k].more) delete helps[k]; }); return h;
  }
  function counted(h) { return L('نملأ الأسبوع من جديد مع موظف إضافي في كل دور، ثم مع سقف أعلى لكل شخص', 'Filling the week again with one more person in each role, then with a higher limit for each person') + (h.of ? L('، ' + h.done + ' من ' + h.of, ', ' + h.done + ' of ' + h.of) : '') + '…'; }
  function showCount(h) { var p = $('#moreCount'); if (p) p.textContent = counted(h); }
  function drawMore(ul, c) {
    var h = helpOf(c); if (!h) return; var li = el('li'); li.id = 'more'; li.dataset.tone = 'good'; li.appendChild(el('b', '', L('ماذا يغطي أكثر؟', 'What would cover more?'))); ul.appendChild(li);
    if (!h.more) { var p = el('p', '', counted(h)); p.id = 'moreCount'; li.appendChild(p); return; }
    var hire = h.more.hire, up = h.more.raise, left = function (n) { return n ? L('يبقى ' + places(n) + ' بدل ' + c.missing, places(n) + ' left instead of ' + c.missing) : L('يكتمل الأسبوع', 'the week is full'); };
    if (hire) { var by = {}; hire.cells.forEach(function (k) { (by[k.shift] = by[k.shift] || []).push(day(k.day)); }); li.appendChild(el('p', '', L('موظف واحد إضافي' + (many() ? '، ' + role(hire.role) : '') + ': ' + Object.keys(by).map(function (s) { return shift(s) + ' ' + by[s].join(' و'); }).join('، ') + ' (' + hoursAr(hire.hours) + '). ' + left(hire.open) + '.', 'One more person' + (many() ? ', ' + role(hire.role) : '') + ': ' + Object.keys(by).map(function (s) { return shift(s) + ' on ' + by[s].join(' and '); }).join('; ') + ' (' + n1(hire.hours) + ' hours): ' + left(hire.open) + '.'))); }
    else li.appendChild(el('p', '', L('موظف واحد إضافي لا يغطي مكاناً أكثر.', 'One more person covers no more places.')));
    if (up) li.appendChild(el('p', '', L('أو ارفع سقف ' + name(up.id) + ' من ' + n1(up.from) + ' إلى ' + n1(up.to) + ' ساعة. ' + left(up.open) + '.', 'Or raise ' + name(up.id) + '’s limit from ' + n1(up.from) + ' to ' + n1(up.to) + ' hours: ' + left(up.open) + '.')));
    else li.appendChild(el('p', '', L('ورفع سقف شخص واحد بوردية أو ورديتين لا يغطي مكاناً أكثر.', 'Raising one person’s limit by a shift or two covers no more places.')));
    li.appendChild(el('p', 'sub', (h.more.sure.hire && h.more.sure.raise ? L('جرّبنا كل دور وكل شخص، ووزّعنا الأسبوع من جديد كل مرة.', 'Every role and every person was tried, and the week filled again each time.') : L('أفضل ما وجدناه بعد تجربة كل دور وكل شخص، وقد يوجد أفضل.', 'The best we found after trying every role and every person; there may be better.')) + L(' الموظف الجديد بسقف ' + window.ShiftMore.LIMIT + ' ساعة، ورفع السقف وردية أو ورديتين، ولا يتجاوز ' + window.ShiftMore.TOP + ' ساعة.', ' A new person works up to ' + window.ShiftMore.LIMIT + ' hours; a limit is raised by a shift or two, never past ' + window.ShiftMore.TOP + '.')));
  }
  /** how: '' fills the week, 'keep' only the empty places, 'more' looks longer and changes the week only for a better one, 'again' fills it after a change already remembered. */
  function spread(how) {
    if (busy) return; busy = 1; picked = null; draw(); var where = at, asked = JSON.stringify([W, plan]), key = JSON.stringify(W), had = E.check(W, plan).missing;
    ask({ week: W, keep: how === 'keep' ? plan : null, effort: how === 'more' ? 6 : 1 }, function (m) {
      var f = m.found; busy = 0; if (how !== 'keep') known[key] = f.least; if (!own || at !== where || JSON.stringify([W, plan]) !== asked) { draw(); return; }
      if (how === 'more' && f.open >= had) { T.weeks[at].best = mark(); save(); draw(); DK.toast(L('بحثنا أطول، ولم نجد أفضل من جدولك', 'We looked longer and found nothing better than your week')); return; }
      if (how !== 'again') remember(); M.keep(T, at, f.plan); if (T.weeks[at] && how !== 'keep') T.weeks[at].best = mark(); save(); draw(); DK.toast(f.open ? L('وُزّع الأسبوع، وبقي ' + places(f.open), 'The week was filled, with ' + places(f.open) + ' left') : L('وُزّع الأسبوع وفُحص', 'The week was filled and checked')); });
  }
  /** The week in Excel: the table for the wall, every shift on its own line, hours worked out by Excel itself from those lines, and what still needs a decision. */
  function excel() {
    var days = [0, 1, 2, 3, 4, 5, 6], iso = function (d) { return own ? M.add(at, d) : null; }, i2 = L('سطر لكل وردية', 'One line per shift'), serial = function (d) { return { t: 'n', v: Math.round(Date.parse(d + 'T00:00:00Z') / 864e5) + 25569, z: 'yyyy-mm-dd' }; };
    /* «22:00-06:00» stands left to right inside an Arabic cell, so a night shift can be read backwards from the wall */ var hours = function (s) { return L('من ' + clock(s.start) + ' إلى ' + clock(s.end), clock(s.start) + '-' + clock(s.end)); }, wall = [[own ? L('جدول الأسبوع من ' + date(at) + ' إلى ' + date(iso(6), true), 'Week of ' + date(at) + ' to ' + date(iso(6), true)) : L('جدول المثال', 'The example week')], [L('الاسم', 'Name')].concat(days.map(function (d) { return day(d) + (own ? ' ' + (+iso(d).slice(8)) + '/' + (+iso(d).slice(5, 7)) : ''); }), [L('الساعات', 'Hours')])];
    var lines = [[L('التاريخ', 'Date'), L('اليوم', 'Day'), L('الاسم', 'Name'), L('الدور', 'Role'), L('الوردية', 'Shift'), L('من', 'From'), L('إلى', 'To'), L('الساعات', 'Hours')]];
    days.forEach(function (d) { W.shifts.forEach(function (s) { W.staff.forEach(function (x) { var k = plan[x.id][d]; if (k && k.s === s.id) lines.push([own ? serial(iso(d)) : '', day(d), name(x.id), role(k.r), shift(s.id), clock(s.start), clock(s.end), E.len(s)]); }); }); });
    var q = "'" + i2 + "'!", last = Math.max(2, lines.length), sum = function (r) { return 'SUMIFS(' + q + '$H$2:$H$' + last + ',' + q + '$C$2:$C$' + last + ',A' + r + ')'; };
    W.staff.forEach(function (x, i) { wall.push([name(x.id)].concat(days.map(function (d) { var k = plan[x.id][d]; return k ? shift(k.s) + ' ' + hours(E.shiftOf(W, k.s)) + (many() ? ' ' + role(k.r) : '') : E.away(x, d) ? (x.off.indexOf(d) >= 0 ? L('إجازة', 'Off') : L('غياب', 'Away')) : ''; }), [{ t: 'n', v: E.hoursOf(W, plan, x.id), f: sum(i + 3) }])); });
    var hrs = [[L('الاسم', 'Name'), L('ساعات الأسبوع', 'Hours this week'), L('السقف', 'Limit'), L('المتبقي', 'Left'), L('عدد الورديات', 'Shifts')]].concat(W.staff.map(function (x, i) { var r = i + 2, h = E.hoursOf(W, plan, x.id); return [name(x.id), { t: 'n', v: h, f: sum(r) }, x.max, { t: 'n', v: Math.round((x.max - h) * 100) / 100, f: 'C' + r + '-B' + r }, { t: 'n', v: plan[x.id].filter(Boolean).length, f: 'COUNTIFS(' + q + '$C$2:$C$' + last + ',A' + r + ')' }]; }));
    var need = [[L('اليوم', 'Day'), L('الوردية', 'Shift'), L('الدور', 'Role'), L('المطلوب', 'Needed'), L('المغطى', 'Covered'), L('الناقص', 'Missing')]]; E.cover(W, plan).sort(function (a, b) { return a.day - b.day; }).forEach(function (k) { if (k.need || k.have) need.push([day(k.day), shift(k.shift), role(k.role), k.need, k.have, Math.max(0, k.need - k.have)]); });
    var look = [[L('ما يحتاج قرارك', 'What needs your decision'), '']].concat(Array.prototype.map.call(document.querySelectorAll('#found li'), function (li) { return [li.firstChild.textContent, li.lastChild === li.firstChild ? '' : li.lastChild.textContent]; }));
    var w = function (list) { return list.map(function (n) { return { wch: n }; }); };
    DK.exportXlsx('dashio-shifts-' + (own ? at : 'example') + '.xlsx', [{ name: L('الجدول', 'Week'), rows: wall, cols: w([20].concat(days.map(function () { return (many() ? 26 : 20) + L(6, 0); }), [10])) }, { name: i2, rows: lines, cols: w([12, 12, 20, 16, 16, 8, 8, 9]) }, { name: L('الساعات', 'Hours'), rows: hrs, cols: w([20, 15, 10, 10, 13]) }, { name: L('التغطية', 'Cover'), rows: need, cols: w([12, 16, 16, 10, 10, 10]) }, { name: L('يحتاج قرارك', 'To decide'), rows: look, cols: w([34, 90]) }]);
  }
  function start() { W = E.sample(); plan = E.byHand(W); picked = null; onDay = 5; absWho = 'omar'; absDay = 2; }

  // open for a free try with its file (Tryout.open): nothing is held back and nothing is on sale, so there is no «full version» to ask for (tryout.css)
  if (OPEN) { ['#toXlsx', '#toOwn'].forEach(function (q) { $(q).classList.remove('lock'); }); document.documentElement.setAttribute('data-free', ''); }
  DK.init(P, D);
  var SETUP = window.ShiftSetup ? window.ShiftSetup({ team: function () { return T; }, changed: function (how) { save(); if (how !== 'quiet') SETUP.draw(); drawViews(); }, L: L, el: el, days: DAYS, date: date, today: today, week: function () { tab = 'week'; var now = M.weekStart(T, today()), next = M.add(now, 7); at = T.weeks[now] ? now : T.weeks[next] || today() > M.add(now, 2) ? next : now; draw(); if (!T.weeks[at]) spread(''); $('#views').scrollIntoView({ block: 'start' }); }, first: function (f) { T.first = f; at = M.weekStart(T, today()); } }) : null;
  if (OPEN) { try { T = M.read(localStorage.getItem(KEY)); } catch (e) { T = null; } }
  if (T) { if (M.close(T, today())) save(); at = M.weekStart(T, today()); if (!T.weeks[at] && T.weeks[M.add(at, 7)]) at = M.add(at, 7); own = true; tab = M.problems(T).length ? 'setup' : 'week'; onDay = 0; absDay = 0; } else start();
  draw();
  $('#fix').addEventListener('click', function () { if (own) { spread(this.dataset.how); return; } plan = E.fill(W); picked = null; draw(); DK.toast(L('وُزّع الأسبوع وفُحص', 'The week was filled and checked')); });
  $('#hand').addEventListener('click', function () { if (own) { spread(''); return; } start(); draw(); });
  $('#undo').addEventListener('click', function () { var u = undo.pop(); if (!u) return; at = u.at; if (u.plan) T.weeks[at] = JSON.parse(u.plan); else delete T.weeks[at]; u.leave.forEach(function (l) { T.staff.forEach(function (x) { if (x.id === l[0]) x.leave = l[1]; }); }); picked = null; save(); draw(); });
  $('#toOwn').addEventListener('click', function () { if (OPEN) open('setup'); });
  $('#toXlsx').addEventListener('click', function () { if (OPEN) excel(); else DK.gate(); });
  $('#absWho').addEventListener('change', function () { absWho = this.value; drawAbs(); });
  $('#absDay').addEventListener('change', function () { absDay = +this.value; drawAbs(); });
  document.addEventListener('dk:lang', draw);
})();
