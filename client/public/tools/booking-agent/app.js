(function () {
  'use strict';
  var E = window.BookingEngine, $ = DK.$, el = TRYOUT.el, money = TRYOUT.money, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'booking-agent', name: { ar: 'وكيل الحجوزات', en: 'Booking Agent' }, tagline: { ar: 'مواعيد بلا تعارض، ومكان لا يضيع', en: 'Visits that never clash, no place wasted' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Booking Agent', h1: 'موظف حجوزات <em>لا يحجز موعدين في وقت واحد</em>', lead: 'صالون مثال بثلاث موظفات. احجز كأنك عميلة وشاهد الموعد يدخل الجدول، ثم غيّب موظفة أو ألغِ موعداً وشاهد ما يفعله.', chatT: 'احجز كأنك عميلة', chatS: 'محادثة باختيارات جاهزة، فلا يخمّن ما تقصده.', calT: 'جدول الصالون', calS: 'المس موعداً لتلغيه.', testT: 'أصعب يوم: الخميس', testS: 'ماذا يفعل حين يتغير اليوم فجأة؟', reset: 'أعد الأسبوع كما كان', own: 'أدخل خدماتك وموظفيك',
      howT: 'كيف يعمل؟', how1: 'يعرف قواعدك', how1b: 'مدة كل خدمة، ومن يقدمها، ووقت التنظيف بعدها، والاستراحات.', how2: 'يعرض ما يصلح فقط', how2b: 'أقرب وقت لا يترك فراغاً ضائعاً، وإن امتلأ اليوم يعرض أقرب بديل.', how3: 'يتصرف حين يتغير اليوم', how3b: 'غياب أو إلغاء: ينقل المواعيد ويجهّز الرسالة لكل عميلة.', h1Own: 'دفتر مواعيد <em>لا يحجز وقتاً مرتين</em>', leadOwn: 'اكتب أوقاتك وخدماتك وفريقك مرة واحدة، ثم ألصق رسالة العميل أو احجز لمن يتصل: يعرض عليك ما يصلح فقط، ويجهّز الرد.', honestOwn: 'يعمل بقواعد ثابتة داخل متصفحك، بلا تخمين. لا يحجز العملاء بأنفسهم بعد، ولا يدخل واتسابك ولا يرسل شيئاً: أنت تلصق الرسالة، وأنت تحجز، وأنت ترسل. قراءة الرسالة قواعد لا ذكاء اصطناعي، فراجعها قبل الحجز. دفترك يبقى على هذا الجهاز ولا يصل إلينا.', honest: 'المثال يعمل بخطوات واختيارات، ولم يُربط بواتساب. قراءة رسالة العميل في دفترك أنت. الصالون والأسماء مختلقة، ولا تُرسل أي رسالة.' },
    en: { eyebrow: 'Booking Agent', h1: 'A booking clerk that <em>never books one chair twice</em>', lead: 'An example salon with three people. Book as a customer and watch it land in the calendar, then send someone home or cancel a visit and watch what it does.', chatT: 'Book as a customer', chatS: 'A chat with ready choices, so it never guesses what you meant.', calT: 'The salon’s calendar', calS: 'Tap a booking to cancel it.', testT: 'The hardest day: Thursday', testS: 'What does it do when the day suddenly changes?', reset: 'Put the week back', own: 'Enter your services and team',
      howT: 'How it works', how1: 'It knows your rules', how1b: 'How long each service takes, who does it, the tidy-up after it, and the breaks.', how2: 'It offers only what works', how2b: 'The time that wastes no gap, and the nearest other one when the day is full.', how3: 'It acts when the day changes', how3b: 'Someone away or a cancellation: it moves the bookings and prepares each customer’s message.', h1Own: 'A booking desk that <em>never books a time twice</em>', leadOwn: 'Write your hours, services and team once, then paste a customer’s message or book whoever calls: it shows only what works, and gets the reply ready.', honestOwn: 'It works by fixed rules inside your browser, with no guessing. Customers cannot book by themselves yet, and it neither enters your WhatsApp nor sends anything: you paste the message, you book, and you send. The message is read by rules, not by AI, so check it before you book. Your desk stays on this device and never reaches us.', honest: 'The example works by steps and choices and is not connected to WhatsApp. Reading a customer’s message is in your own desk. The salon and the names are made up, and no message is sent.' }
  };
  var DAY = [['الأحد', 'Sunday', 'Sun'], ['الاثنين', 'Monday', 'Mon'], ['الثلاثاء', 'Tuesday', 'Tue'], ['الأربعاء', 'Wednesday', 'Wed'], ['الخميس', 'Thursday', 'Thu'], ['الجمعة', 'Friday', 'Fri'], ['السبت', 'Saturday', 'Sat']], day = function (d, s) { return L(DAY[d][0], DAY[d][s ? 2 : 1]); };
  var SV = { cut: ['قص وتصفيف', 'Cut and style', '#B9A6FF'], color: ['صبغة', 'Colour', '#FF9EB8'], nails: ['أظافر', 'Nails', '#7FE0D6'], facial: ['تنظيف بشرة', 'Facial', '#FFC98A'] }, svc = function (s) { return L(SV[s][0], SV[s][1]); };
  var ST = { layan: ['ليان', 'Layan'], maha: ['مها', 'Maha'], rana: ['رنا', 'Rana'] }, who = function (s) { return L(ST[s][0], ST[s][1]); };
  var NM = [['نورة', 'Noura'], ['دلال', 'Dalal'], ['هند', 'Hind'], ['أمل', 'Amal'], ['ريما', 'Rima'], ['جود', 'Joud'], ['لطيفة', 'Latifa'], ['سمر', 'Samar'], ['غادة', 'Ghada'], ['بدور', 'Budour'], ['عبير', 'Abeer'], ['منال', 'Manal']], name = function (n) { return typeof n === 'number' ? L(NM[n][0], NM[n][1]) : L('أنتِ', 'You'); };
  function time(m) { var h = Math.floor(m / 60), x = m % 60, t = (h % 12 || 12) + (x ? ':' + (x < 10 ? '0' : '') + x : ''); return L(t + ' مساءً', t + ' PM'); }
  var PARTS = [[780, 959, 'بعد الظهر', 'Afternoon'], [960, 1079, 'العصر', 'Late afternoon'], [1080, 1320, 'المساء', 'Evening']];
  var week, on, talk, q, step, notes;
  function say(from, ar, en) { talk.push([from, ar, en]); }
  function hello() { talk = []; q = {}; step = 'svc'; say('bot', 'أهلاً بكِ. ماذا تحبين أن نحجز لك؟', 'Welcome. What shall we book for you?'); }
  function pick(label, fn, id) { var b = el('button', '', label); b.type = 'button'; b.dataset.pick = id; b.addEventListener('click', function () { fn(); draw(); }); $('#picks').appendChild(b); }
  function done(s) {
    var v = E.book(week, s, q.svc, 'you'); if (!v) return; week = v; on = s.day; step = 'end';
    say('bot', 'تم الحجز: ' + SV[q.svc][0] + ' يوم ' + DAY[s.day][0] + ' الساعة ' + ar(s.start) + ' مع ' + ST[s.staff][0] + '. نذكّرك قبل الموعد بيوم.', 'Booked: ' + SV[q.svc][1] + ' on ' + DAY[s.day][1] + ' at ' + en(s.start) + ' with ' + ST[s.staff][1] + '. We remind you the day before.');
  }
  var keep = function (l, m) { var was = DK.lang; DK.lang = l; var t = time(m); DK.lang = was; return t; }, ar = function (m) { return keep('ar', m); }, en = function (m) { return keep('en', m); };
  function offers(list) { q.list = list; step = 'slot'; }
  function drawChat() {
    var c = $('#chat'), p = $('#picks'); c.replaceChildren(); p.replaceChildren(); talk.forEach(function (m) { var b = el('p', 'msg', L(m[1], m[2])); b.dataset.from = m[0]; c.appendChild(b); });
    if (step === 'svc') week.services.forEach(function (s) { pick(svc(s.id) + ' · ' + money(s.price), function () { q.svc = s.id; say('me', SV[s.id][0], SV[s.id][1]); say('bot', 'في أي يوم؟', 'Which day?'); step = 'day'; }, s.id); });
    if (step === 'day') week.days.forEach(function (d) { pick(day(d), function () { q.day = d; on = d; say('me', DAY[d][0], DAY[d][1]); say('bot', 'ومتى يناسبك؟', 'And what time suits you?'); step = 'part'; }, 'd' + d); });
    if (step === 'part') PARTS.forEach(function (r, i) { pick(L(r[2], r[3]), function () { say('me', r[2], r[3]); q.from = r[0]; q.to = r[1]; var a = E.ask(week, q);
      if (a.offer) { var s = a.offer; say('bot', 'عندي ' + DAY[s.day][0] + ' الساعة ' + ar(s.start) + ' مع ' + ST[s.staff][0] + '. أحجزه لك؟', 'I have ' + DAY[s.day][1] + ' at ' + en(s.start) + ' with ' + ST[s.staff][1] + '. Shall I book it?'); offers([s]); }
      else if (a.near.length) { say('bot', 'هذا الوقت ممتلئ لخدمة ' + SV[q.svc][0] + '. أقرب ما عندي:', 'That time is full for ' + SV[q.svc][1].toLowerCase() + '. The nearest I have:'); offers(a.near); }
      else { say('bot', 'لا مكان لهذه الخدمة في بقية الأسبوع. أضيفك إلى قائمة الانتظار؟', 'There is no place for this service in the rest of the week. Shall I put you on the waiting list?'); offers([]); } }, 'p' + i); });
    if (step === 'slot') { q.list.forEach(function (s, i) { pick(q.list.length > 1 ? day(s.day) + ' ' + time(s.start) + ' · ' + who(s.staff) : L('نعم، احجزه', 'Yes, book it'), function () { say('me', DAY[s.day][0] + ' ' + ar(s.start), DAY[s.day][1] + ' ' + en(s.start)); done(s); }, 's' + i); });
      if (!q.list.length) pick(L('نعم، أضفني', 'Yes, add me'), function () { say('me', 'نعم، أضفني', 'Yes, add me'); week = Object.assign({}, week, { waiting: week.waiting.concat({ id: 'you' + week.waiting.length, name: 'you', svc: q.svc, day: q.day, from: q.from, to: q.to }) }); say('bot', 'أضفتك. إن أُلغي موعد يناسبك أعرضه عليك أولاً.', 'You are on it. If a visit that suits you is cancelled, you get it first.'); step = 'end'; }, 'wait');
      pick(L('وقت آخر', 'Another time'), function () { say('me', 'وقت آخر', 'Another time'); say('bot', 'في أي يوم؟', 'Which day?'); step = 'day'; }, 'other'); }
    if (step === 'end') pick(L('حجز جديد', 'New booking'), hello, 'again');
  }
  function drawCal() {
    var dd = $('#days'); dd.replaceChildren(); week.days.forEach(function (d) { var b = el('button'); b.type = 'button'; b.dataset.day = d; b.setAttribute('aria-pressed', String(d === on)); b.appendChild(el('span', '', day(d, 1))); b.appendChild(el('small', '', DK.pct(E.load(week, d) || 0))); b.addEventListener('click', function () { on = d; draw(); }); dd.appendChild(b); });
    var g = $('#grid'), o = { from: week.hours(on)[0][0], to: week.hours(on)[0][1] }, span = o.to - o.from, y = function (m) { return (m - o.from) / span * 100; }; g.replaceChildren(el('span'));
    week.staff.forEach(function (p) { var h = el('h3', '', who(p.id)); if (week.off(p.id, on)) h.appendChild(el('small', '', L('غير موجودة', 'Away'))); g.appendChild(h); });
    var hr = el('div', 'hrs'); for (var t = o.from + 60; t < o.to; t += 60) { var s = el('span', '', String(t / 60 % 12 || 12)); s.style.top = y(t) + '%'; hr.appendChild(s); } g.appendChild(hr);
    week.staff.forEach(function (p) {
      var lane = el('div', 'lane'); lane.style.setProperty('--hr', 60 / span * 100 + '%'); if (week.off(p.id, on)) { lane.dataset.off = ''; g.appendChild(lane); return; }
      week.breaks(p.id, on).forEach(function (b) { var r = el('div', 'rest', L('استراحة', 'Break')); r.style.top = y(b[0]) + '%'; r.style.height = (b[1] - b[0]) / span * 100 + '%'; lane.appendChild(r); });
      week.bookings.filter(function (b) { return b.staff === p.id && b.day === on; }).forEach(function (b) { var s = E.find(week.services, b.svc), k = el('button', 'bk'); k.type = 'button'; k.dataset.booking = b.id; if (b.fresh) k.dataset.fresh = ''; k.style.cssText = 'top:' + y(b.start) + '%;height:' + s.min / span * 100 + '%;background:' + SV[b.svc][2]; k.appendChild(document.createTextNode(name(b.name))); var sm = el('small', '', time(b.start)); sm.appendChild(el('span', 'sv', ' · ' + svc(b.svc))); k.appendChild(sm); k.setAttribute('aria-label', L('ألغِ موعد ', 'Cancel ') + name(b.name) + ' ' + time(b.start)); k.addEventListener('click', function () { cancel(b); draw(); }); lane.appendChild(k); });
      g.appendChild(lane);
    });
  }
  function cancel(b) {
    var r = E.cancel(week, b.id); week = r.week; notes = [];
    if (r.taken) notes.push([['أُلغي موعد ' , 'Cancelled: '], b.name, ['. عُرض المكان على ', '. The place went to '], r.taken.who.name, [' من قائمة الانتظار: ' + SV[r.taken.who.svc][0] + ' الساعة ' + ar(r.taken.slot.start) + ' مع ' + ST[r.taken.slot.staff][0] + '.', ' from the waiting list: ' + SV[r.taken.who.svc][1].toLowerCase() + ' at ' + en(r.taken.slot.start) + ' with ' + ST[r.taken.slot.staff][1] + '.']]);
    else notes.push([['أُلغي موعد ', 'Cancelled: '], b.name, ['. لا أحد في قائمة الانتظار يناسبه هذا المكان، فصار متاحاً للحجز.', '. Nobody waiting fits this place, so it is open to book.']]);
  }
  function away(id) {
    var r = E.away(week, id, 4); week = r.week; on = 4; notes = r.moves.map(function (m) { var b = m.booking, s = m.to; if (!s) return [['بلا بديل: ', 'No other place: '], b.name, [' (' + SV[b.svc][0] + ' ' + ar(b.start) + '). لا يقدم هذه الخدمة أحد غيرها بقية الأسبوع، فاتصل بها.', ' (' + SV[b.svc][1].toLowerCase() + ' at ' + en(b.start) + '). Nobody else does this for the rest of the week, so call this customer.'], 'bad'];
      return [['رسالة جاهزة إلى ', 'Message ready for '], b.name, [m.same ? ': موعدك في وقته مع ' + ST[s.staff][0] + ' بدل ' + ST[b.staff][0] + '.' : ': نعتذر، ' + ST[b.staff][0] + ' غير موجودة. هل يناسبك ' + DAY[s.day][0] + ' ' + ar(s.start) + ' مع ' + ST[s.staff][0] + '؟', m.same ? ': your visit stays at its time, with ' + ST[s.staff][1] + ' in place of ' + ST[b.staff][1] + '.' : ': sorry, ' + ST[b.staff][1] + ' is away. Does ' + DAY[s.day][1] + ' at ' + en(s.start) + ' with ' + ST[s.staff][1] + ' suit you?']]; });
    if (!notes.length) notes = [[[ST[id][0] + ' بلا مواعيد يوم الخميس.', ST[id][1] + ' has no bookings on Thursday.']]];
  }
  function drawTest() {
    var a = $('#act'); a.replaceChildren(); week.staff.forEach(function (p) { var off = week.off(p.id, 4), b = el('button', '', off ? who(p.id) + L(' غائبة', ' is away') : L('غابت ', 'Send home ') + who(p.id)); b.type = 'button'; b.disabled = off; b.dataset.away = p.id; b.addEventListener('click', function () { away(p.id); draw(); }); a.appendChild(b); });
    var l = $('#log'); l.replaceChildren(); notes.forEach(function (n) { var i = el('li'); if (n[3] === 'bad') i.dataset.bad = ''; n.forEach(function (x, k) { if (x === 'bad') return; if (Array.isArray(x)) i.appendChild(document.createTextNode(L(x[0], x[1]))); else i.appendChild(el('b', '', name(x))); }); l.appendChild(i); });
    if (!notes.length) l.appendChild(el('li', '', L('الخميس ممتلئ أكثر من غيره، وعميلتان في قائمة الانتظار. غيّب موظفة، أو المس موعداً في الجدول لتلغيه.', 'Thursday is the fullest, with two customers on the waiting list. Send someone home, or tap a booking to cancel it.')));
    var k = $('#kpis'), n = week.bookings.filter(function (b) { return b.day === on; }).length, bad = E.clashes(week).length; k.replaceChildren();
    [[L('مواعيد ' + day(on), day(on) + '’s bookings'), DK.fmt(n), ''], [L('من وقت العمل محجوز', 'Of the working time is booked'), DK.pct(E.load(week, on) || 0), ''], [L('دخل اليوم المتوقع', 'Expected income that day'), money(E.income(week, on)), ''], [L('مواعيد متعارضة في الأسبوع', 'Clashing bookings this week'), DK.fmt(bad), bad ? 'bad' : 'good']].forEach(function (x) { var d = el('div', 'kpi'); d.appendChild(el('span', '', x[0])); d.appendChild(el('b', x[2], x[1])); k.appendChild(d); });
  }
  var OWN = null, own = false, OPEN = !TRYOUT.closed;
  /** Their desk in daily use: the words that introduce the tool step aside. */
  function daily(on) { document.body.classList.toggle('daily', on); $('#how').hidden = on; }
  function draw() {
    $('#example').hidden = own; if (!own && OPEN) $('#desk').hidden = $('#setup').hidden = true; if (OWN) OWN.draw(); $('.hero h1').innerHTML = DK.t(own ? 'h1Own' : 'h1'); $('.hero .lead').textContent = DK.t(own ? 'leadOwn' : 'lead'); $('#honest').textContent = DK.t(own ? 'honestOwn' : 'honest'); daily(false);
    if (!own) { drawChat(); drawCal(); drawTest(); }
  }
  function start() { week = E.sample(); on = 4; notes = []; hello(); }
  // open for a free try with its file (Tryout.open): nothing is held back and nothing is on sale, so there is no «full version» to ask for (tryout.css)
  if (OPEN) document.documentElement.setAttribute('data-free', '');
  DK.init(P, D); start(); draw(); $('#reset').addEventListener('click', function () { start(); draw(); }); document.addEventListener('dk:lang', draw);
  // open to the buyer's own place: their desk is what the page shows first when they have one
  if (OPEN) { $('#toOwn').classList.remove('lock'); OWN = window.BookingOwn({ L: L, el: el, day: day, own: function () { return own; }, daily: daily, show: function () { own = true; draw(); }, example: function () { own = false; draw(); } }); $('#toOwn').addEventListener('click', function () { OWN.show('setup'); $('#views').scrollIntoView({ block: 'start' }); }); if (OWN.has()) OWN.show(OWN.start()); else draw(); }
})();
