(function () {
  'use strict';
  var E = window.ShiftEngine, $ = DK.$, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'shift-planner', name: { ar: 'جدول الورديات', en: 'Shift Planner' }, tagline: { ar: 'توزيع الورديات وكشف التعارضات', en: 'Fill the week, catch every clash' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Shift Planner', h1: 'جدول الأسبوع <em>بلا تعارض ولا مكان فارغ</em>', lead: 'هذا جدول مقهى كما كتبه صاحبه بيده. اضغط «أصلح الجدول»، أو المس أي خانة لترى من يستطيع ومن لا يستطيع، ولماذا.', foundT: 'ما وجدناه في الجدول', absT: 'ماذا لو غاب أحدهم؟', absS: 'اختر الموظف واليوم، فتظهر البدائل التي لا تكسر أي قاعدة.', who: 'الموظف', day: 'اليوم', hrsT: 'ساعات كل موظف', rulesT: 'قواعدك أنت', rulesS: 'غيّر قاعدة، فيُعاد فحص الجدول فوراً. القواعد من اختيارك، وليست رأياً في نظام العمل.', xlsx: 'صدّر الجدول إلى Excel', own: 'أدخل فريقك',
      howT: 'كيف يعمل؟', how1: 'تحدد الاحتياج', how1b: 'كم شخصاً، ولأي دور، في كل وردية ويوم.', how2: 'تكتب قيود فريقك', how2b: 'إجازات كل موظف، وسقف ساعاته، والراحة بين ورديتين.', how3: 'يوزّع ويفحص', how3b: 'لا يكسر قاعدة أبداً. المكان الذي لا يستطيعه أحد يبقى مفتوحاً، ويقول لك السبب.', honest: 'حساب وفحص بقواعد ثابتة داخل متصفحك، لا تخمين فيه. البيانات هنا لمقهى وأسماء مختلقة.' },
    en: { eyebrow: 'Shift Planner', h1: 'A week of shifts with <em>no clash and no empty place</em>', lead: 'This is a café’s week as its owner wrote it by hand. Press “Fix the week”, or tap any box to see who can take it, who cannot, and why.', foundT: 'What we found in the week', absT: 'What if someone can’t come?', absS: 'Pick the person and the day: you get only the replacements that break no rule.', who: 'Person', day: 'Day', hrsT: 'Hours per person', rulesT: 'Your own rules', rulesS: 'Change a rule and the week is checked again at once. The rules are yours, not advice on labour law.', xlsx: 'Export the week to Excel', own: 'Enter your team',
      howT: 'How it works', how1: 'Say what you need', how1b: 'How many people, in which role, on each shift and day.', how2: 'Write your team’s limits', how2b: 'Each person’s days off, their most hours and the rest between two shifts.', how3: 'It fills and checks', how3b: 'It never breaks a rule. A place nobody can take stays open, and it tells you why.', honest: 'Worked out and checked by fixed rules inside your browser, with no guessing. The café and the names are made up.' }
  };
  var NAMES = { khaled: ['خالد', 'Khaled'], sara: ['سارة', 'Sara'], omar: ['عمر', 'Omar'], huda: ['هدى', 'Huda'], yousef: ['يوسف', 'Yousef'], reem: ['ريم', 'Reem'], fahad: ['فهد', 'Fahad'], lama: ['لمى', 'Lama'] };
  var name = function (id) { return L(NAMES[id][0], NAMES[id][1]); };
  var DAYS = [['الأحد', 'Sunday', 'أحد', 'Sun'], ['الاثنين', 'Monday', 'اثنين', 'Mon'], ['الثلاثاء', 'Tuesday', 'ثلاثاء', 'Tue'], ['الأربعاء', 'Wednesday', 'أربعاء', 'Wed'], ['الخميس', 'Thursday', 'خميس', 'Thu'], ['الجمعة', 'Friday', 'جمعة', 'Fri'], ['السبت', 'Saturday', 'سبت', 'Sat']];
  var day = function (d) { return L(DAYS[d][0], DAYS[d][1]); }, dayS = function (d) { return L(DAYS[d][2], DAYS[d][3]); };
  var shift = function (s) { return s === 'am' ? L('صباح', 'Morning') : L('مساء', 'Evening'); }, role = function (r) { return r === 'barista' ? L('باريستا', 'Barista') : L('كاشير', 'Cashier'); };
  var W, plan, picked, onDay, absWho, absDay;
  function why(code, id) {
    var x = W.staff.filter(function (s) { return s.id === id; })[0];
    return { off: L('يوم إجازة', 'day off'), busy: L('لديه وردية في اليوم نفسه', 'already has a shift that day'), hours: L('يتجاوز ' + x.max + ' ساعة', 'goes over ' + x.max + ' hours'), rest: L('راحته أقل من ' + W.rules.rest + ' ساعة', 'rests less than ' + W.rules.rest + ' hours'), run: L('أكثر من ' + W.rules.run + ' أيام متتالية', 'more than ' + W.rules.run + ' days in a row'), role: L('ليس دوره', 'not their role') }[code];
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function places(n) { return DK.lang === 'en' ? n + (n === 1 ? ' empty place' : ' empty places') : n === 1 ? 'مكان فارغ' : n === 2 ? 'مكانان فارغان' : n + (n <= 10 ? ' أماكن فارغة' : ' مكاناً فارغاً'); }
  function clashes(n) { return DK.lang === 'en' ? n + (n === 1 ? ' clash' : ' clashes') : n === 1 ? 'تعارض واحد' : n === 2 ? 'تعارضان' : n + (n <= 10 ? ' تعارضات' : ' تعارضاً'); }

  function drawState(c) {
    var s = $('#state'), bad = c.clashes.length;
    s.dataset.tone = bad ? 'bad' : c.missing ? 'warn' : 'good';
    s.textContent = bad || c.missing ? [bad ? clashes(bad) : '', c.missing ? places(c.missing) : ''].filter(Boolean).join(L(' و', ' and ')) : L('الأسبوع مكتمل بلا تعارض', 'The week is full, with no clash');
    var full = c.met + L(' من ', ' of ') + c.need + L(' مكاناً مغطاة', ' places covered'); s.appendChild(el('small', '', full + ' · ' + (bad ? L('جدول لا يُعتمد كما هو', 'not safe to publish as it is') : L('كل راحة وإجازة وسقف ساعات محفوظ', 'every rest, day off and hour limit kept'))));
    $('#fix').textContent = L('أصلح الجدول', 'Fix the week'); $('#hand').textContent = L('ارجع إلى الجدول اليدوي', 'Back to the hand-made week');
  }
  function badCells(c) { var m = {}; c.clashes.forEach(function (x) { if (x.day !== null) m[x.id + x.day] = 1; else W.staff.forEach(function () { for (var d = 0; d < 7; d++) if (plan[x.id][d]) m[x.id + d] = m[x.id + d] || 0; }); }); return m; }
  function drawGrid(c) {
    var bad = badCells(c), t = el('table', 'grid'), h = t.createTHead().insertRow(); h.appendChild(el('th'));
    for (var d = 0; d < 7; d++) { var th = el('th', '', dayS(d)); th.scope = 'col'; if (d !== onDay) th.dataset.hide = ''; h.appendChild(th); }
    var body = t.createTBody();
    W.staff.forEach(function (x) {
      var r = body.insertRow(), w = el('th', 'who', name(x.id)); w.scope = 'row'; w.appendChild(el('small', '', x.roles.map(role).join(L(' و', ' and ')))); r.appendChild(w);
      for (var d = 0; d < 7; d++) {
        var td = r.insertCell(), cell = plan[x.id][d], b = el('button', 'c'); b.type = 'button'; if (d !== onDay) td.dataset.hide = '';
        if (cell) { b.dataset.s = cell.s; b.appendChild(el('b', '', shift(cell.s))); b.appendChild(el('small', '', role(cell.r))); }
        else if (x.off.indexOf(d) >= 0) { b.dataset.off = ''; b.textContent = L('إجازة', 'Off'); } else b.textContent = '+';
        if (bad[x.id + d]) b.dataset.bad = '';
        b.setAttribute('aria-pressed', String(Boolean(picked && picked.id === x.id && picked.d === d)));
        b.setAttribute('aria-label', name(x.id) + ', ' + day(d) + ': ' + (cell ? shift(cell.s) + ' ' + role(cell.r) : x.off.indexOf(d) >= 0 ? L('إجازة', 'day off') : L('بلا وردية', 'no shift')) + (bad[x.id + d] ? L('، تعارض', ', clash') : ''));
        b.dataset.cell = x.id + '-' + d;
        b.addEventListener('click', function (id, d) { return function () { picked = picked && picked.id === id && picked.d === d ? null : { id: id, d: d }; draw(); if (picked) $('#pick').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; }(x.id, d));
        td.appendChild(b);
      }
    });
    var r = body.insertRow(); r.className = 'need'; var hd = el('th', 'who', L('المطلوب', 'Needed')); hd.scope = 'row'; r.appendChild(hd);
    var all = {}; W.shifts.forEach(function (s) { Object.keys(W.need[s.id]).forEach(function (q) { for (var d = 0; d < 7; d++) { var have = W.staff.filter(function (x) { var k = plan[x.id][d]; return k && k.s === s.id && k.r === q; }).length; (all[d] = all[d] || []).push({ s: s.id, r: q, need: W.need[s.id][q][d], have: have }); } }); });
    for (d = 0; d < 7; d++) { var td = r.insertCell(), n = el('div', 'n'); if (d !== onDay) td.dataset.hide = ''; all[d].forEach(function (k) { var sp = el('span', '', shift(k.s) + ' ' + role(k.r) + ' '); sp.appendChild(el('bdi', '', k.have + '/' + k.need)); if (k.have < k.need) sp.dataset.short = ''; if (k.have > k.need) sp.dataset.extra = ''; n.appendChild(sp); }); td.appendChild(n); }
    $('#grid').replaceChildren(t);
    var tabs = $('#days'); tabs.replaceChildren(); for (d = 0; d < 7; d++) (function (d) { var b = el('button', '', dayS(d)); b.type = 'button'; b.setAttribute('aria-pressed', String(d === onDay)); var dot = el('i'), hot = c.short.some(function (s) { return s.day === d; }) || c.clashes.some(function (s) { return s.day === d; }); if (hot) dot.dataset.x = ''; b.appendChild(dot); b.addEventListener('click', function () { onDay = d; picked = null; draw(); }); tabs.appendChild(b); })(d);
    var lg = $('#legend'); lg.replaceChildren(); [['am', L('صباح 7 إلى 15', 'Morning 7 to 15')], ['pm', L('مساء 15 إلى 23', 'Evening 15 to 23')]].forEach(function (k) { var li = el('li'), i = el('i'); i.dataset.k = k[0]; li.appendChild(i); li.appendChild(document.createTextNode(k[1])); lg.appendChild(li); }); $('#pray').textContent = L('وقت الصلاة ضمن كل وردية ويتناوب عليه الفريق. ويوم الجمعة يُغلق المقهى من 11:30 إلى 1:00 ظهراً، ثم تكمل الوردية الصباحية.', 'Prayer time is inside every shift and the team takes turns. On Friday the café closes from 11:30 to 1:00, then the morning shift carries on.');
  }
  function drawPick() {
    var box = $('#pick'); box.hidden = !picked; if (!picked) return; box.replaceChildren();
    var x = W.staff.filter(function (s) { return s.id === picked.id; })[0], d = picked.d, cur = plan[x.id][d];
    box.appendChild(el('h3', '', name(x.id) + ' · ' + day(d))); var opts = el('div', 'opts'); box.appendChild(opts);
    function option(label, note, bad, on, val) { var b = el('button', '', label); b.type = 'button'; b.appendChild(el('small', bad ? 'x' : '', note)); b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', function () { plan = E.clone(plan); plan[x.id][d] = val; draw(); }); opts.appendChild(b); }
    option(L('بلا وردية', 'No shift'), L('يرتاح هذا اليوم', 'Rests that day'), false, !cur, null);
    W.shifts.forEach(function (s) { x.roles.forEach(function (r) { var p = E.clone(plan); p[x.id][d] = null; var no = E.blocks(W, p, x.id, d, s.id, r); option(shift(s.id) + ' · ' + role(r), no.length ? L('لا يناسب: ', 'Does not fit: ') + no.map(function (k) { return why(k, x.id); }).join(L('، ', ', ')) : L('مناسب', 'Fits'), no.length > 0, Boolean(cur && cur.s === s.id && cur.r === r), { s: s.id, r: r }); }); });
  }
  function drawFound(c) {
    var ul = $('#found'); ul.replaceChildren();
    function item(tone, title, body) { var li = el('li'); li.dataset.tone = tone; li.appendChild(el('b', '', title)); li.appendChild(document.createTextNode(body)); ul.appendChild(li); }
    c.clashes.forEach(function (x) {
      var n = name(x.id);
      if (x.kind === 'off') item('bad', n + ' · ' + day(x.day), L('عليه وردية في يوم إجازته.', 'Has a shift on a day off.'));
      else if (x.kind === 'rest') item('bad', n + ' · ' + day(x.day), L('يرتاح ' + x.gap + ' ساعات فقط بين إغلاق ' + day(x.day - 1) + ' وفتح ' + day(x.day) + '، وقاعدتك ' + W.rules.rest + '.', 'Rests only ' + x.gap + ' hours between closing on ' + day(x.day - 1) + ' and opening on ' + day(x.day) + '; your rule is ' + W.rules.rest + '.'));
      else if (x.kind === 'hours') item('bad', n, L('ساعاته ' + x.hours + '، وسقفه ' + x.max + '.', 'Has ' + x.hours + ' hours; the limit is ' + x.max + '.'));
      else if (x.kind === 'run') item('bad', n + ' · ' + day(x.day), L('يعمل ' + x.run + ' أيام متتالية، وقاعدتك ' + W.rules.run + '.', 'Works ' + x.run + ' days in a row; your rule is ' + W.rules.run + '.'));
      else item('bad', n + ' · ' + day(x.day), L('وُضع في دور ليس دوره.', 'Placed in a role that is not theirs.'));
    });
    c.short.forEach(function (s) {
      var k = E.candidates(W, plan, s.day, s.shift, s.role), can = k.can.slice(0, 3).map(function (q) { return name(q.id); });
      item('warn', day(s.day) + ' · ' + shift(s.shift) + ' ' + role(s.role), L('ينقص ' + (s.need - s.have) + ' من ' + s.need + '. ', (s.need - s.have) + ' of ' + s.need + ' missing. ') + (can.length ? L('يستطيع: ', 'Can take it: ') + can.join(L('، ', ', ')) + '.' : L('لا أحد متاح الآن: ', 'Nobody is free now: ') + k.cannot.map(function (q) { return name(q.id) + ' (' + why(q.why[0], q.id) + ')'; }).join(L('، ', ', ')) + '.'));
    });
    c.extra.forEach(function (s) { item('warn', day(s.day) + ' · ' + shift(s.shift) + ' ' + role(s.role), L('عدد أكثر من المطلوب: ' + s.have + ' والمطلوب ' + s.need + '.', 'More than needed: ' + s.have + ' for ' + s.need + '.')); });
    if (!ul.children.length) item('good', L('لا شيء يحتاج تدخلك', 'Nothing needs you'), L('كل مكان مغطى، ولا قاعدة مكسورة. المس أي خانة لتجرّب تغييراً.', 'Every place is covered and no rule is broken. Tap any box to try a change.'));
  }
  function drawAbs() {
    var a = $('#absWho'), b = $('#absDay'), ul = $('#abs'); a.replaceChildren(); b.replaceChildren(); ul.replaceChildren();
    W.staff.forEach(function (x) { a.appendChild(new Option(name(x.id), x.id, false, x.id === absWho)); }); for (var d = 0; d < 7; d++) b.appendChild(new Option(day(d), d, false, d === absDay));
    var r = E.absent(W, plan, absWho, absDay);
    function item(tone, title, body, next) { var li = el('li'); li.dataset.tone = tone; li.appendChild(el('b', '', title)); if (body) li.appendChild(document.createTextNode(body)); if (next) { var row = el('div', 'row'), bt = el('button', 'sm', L('طبّق هذا البديل', 'Use this replacement')); bt.type = 'button'; bt.addEventListener('click', function () { W = r.week; plan = next; onDay = absDay; picked = null; draw(); DK.toast(L('عُدّل الجدول وأُعيد فحصه', 'The week was changed and checked again')); }); row.appendChild(bt); li.appendChild(row); } ul.appendChild(li); }
    if (!r.open) { item('good', L('لا وردية له هذا اليوم', 'No shift that day'), L('غيابه لا يؤثر في الجدول.', 'Their absence changes nothing.')); return; }
    r.who.can.slice(0, 2).forEach(function (k, i) { var p = E.clone(r.plan); p[k.id][absDay] = r.open; item('good', name(k.id) + L(' يأخذها مباشرة', ' can take it directly'), L('ساعاته الآن ' + k.hours + ' وتصبح ' + (k.hours + 8) + '.', 'Has ' + k.hours + ' hours now, ' + (k.hours + 8) + ' after.'), p); });
    if (!r.who.can.length) r.swaps.slice(0, 2).forEach(function (s) { item('good', L('تبديل: ' + name(s.takes) + ' مكانه', 'Swap: ' + name(s.takes) + ' takes it'), L('و' + name(s.to) + ' يأخذ وردية ' + shift(s.gives.s) + ' ' + day(s.gives.day) + ' عنه.', name(s.to) + ' takes over the ' + shift(s.gives.s).toLowerCase() + ' shift on ' + day(s.gives.day) + '.'), s.plan); });
    if (!r.who.can.length && !r.swaps.length) item('bad', L('لا بديل بلا كسر قاعدة', 'No replacement without breaking a rule'), r.who.cannot.map(function (k) { return name(k.id) + ': ' + why(k.why[0], k.id); }).join(L('، ', ', ')) + '.');
  }
  function drawSide(c) {
    var ul = $('#hrs'); ul.replaceChildren(); c.hours.forEach(function (h) { var li = el('li', h.hours > h.max ? 'bad' : ''); li.appendChild(el('span', '', name(h.id))); var t = el('div', 't'), i = el('i'); i.style.width = Math.min(100, h.hours / h.max * 100) + '%'; t.appendChild(i); li.appendChild(t); li.appendChild(el('span', 'v', h.hours + ' / ' + h.max)); ul.appendChild(li); });
    var box = $('#rules'); box.replaceChildren();
    box.appendChild(TRYOUT.stepper({ label: L('أقل راحة بين ورديتين', 'Least rest between shifts'), value: W.rules.rest, step: 1, min: 6, max: 16, unit: L('ساعة', 'h'), on: function (v) { W = Object.assign({}, W, { rules: { rest: v, run: W.rules.run } }); redrawData(); } }));
    box.appendChild(TRYOUT.stepper({ label: L('أكثر أيام متتالية', 'Most days in a row'), value: W.rules.run, step: 1, min: 3, max: 7, unit: L('يوم', 'days'), on: function (v) { W = Object.assign({}, W, { rules: { rest: W.rules.rest, run: v } }); redrawData(); } }));
  }
  function redrawData() { var c = E.check(W, plan); drawState(c); drawGrid(c); drawPick(); drawFound(c); drawAbs(); return c; }
  function draw() { drawSide(redrawData()); }
  function start() { W = E.sample(); plan = E.byHand(W); picked = null; onDay = 5; absWho = 'omar'; absDay = 2; }
  DK.init(P, D); start(); draw();
  $('#fix').addEventListener('click', function () { plan = E.fill(W); picked = null; draw(); DK.toast(L('وُزّع الأسبوع وفُحص', 'The week was filled and checked')); });
  $('#hand').addEventListener('click', function () { start(); draw(); });
  $('#absWho').addEventListener('change', function () { absWho = this.value; drawAbs(); });
  $('#absDay').addEventListener('change', function () { absDay = +this.value; drawAbs(); });
  document.addEventListener('dk:lang', draw);
})();
