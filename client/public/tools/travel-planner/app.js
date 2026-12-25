(function () {
  'use strict';
  var E = window.TravelEngine, $ = DK.$, el = TRYOUT.el, money = TRYOUT.money, L = function (ar, en) { return DK.lang === 'en' ? en : ar; }, NS = 'http://www.w3.org/2000/svg';
  var P = { slug: 'travel-planner', name: { ar: 'مخطط الرحلات', en: 'Travel Planner' }, tagline: { ar: 'أيام مرتبة بأقل تنقل', en: 'Days in order, with the least travel' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Travel Planner', h1: 'رحلتك بترتيب <em>لا تقضيها في الطريق</em>', lead: 'مدينة مثال فيها اثنا عشر مكاناً، لكل منها ساعات عمله. احذف مكاناً أو غيّر عدد الأيام، ويعاد ترتيب الرحلة أمامك.', mapT: 'الخريطة', mapS: 'كل لون يوم، والنجمة هي الفندق.', pickT: 'ما الذي تريد زيارته؟', pickS: 'المس مكاناً لتضيفه أو تحذفه.', reset: 'أعد الرحلة المثال', own: 'أدخل مدينتك وأماكنك',
      howT: 'كيف يعمل؟', how1: 'يعرف متى يفتح كل مكان', how1b: 'لا يرسلك إلى متحف مغلق، ويترك ساعة للغداء.', how2: 'يجمع القريب مع القريب', how2b: 'يجرّب نقل كل مكان بين الأيام حتى لا يوجد ترتيب أقصر يجده.', how3: 'يقول ما لا يسعه الوقت', how3b: 'إن كثرت الأماكن على الأيام يسمّي ما بقي خارج الرحلة.', honest: 'حساب داخل متصفحك، ولا يُرسل منه شيء. المدينة والأماكن والأسعار مختلقة، والأوقات تقدير لمشي وسيارة، بلا زحام.' },
    en: { eyebrow: 'Travel Planner', h1: 'A trip in the right order, <em>not spent on the road</em>', lead: 'An example city with twelve places, each with its own opening hours. Drop a place or change the days, and the trip is rearranged in front of you.', mapT: 'The map', mapS: 'Each colour is a day, and the star is the hotel.', pickT: 'What do you want to see?', pickS: 'Tap a place to add it or drop it.', reset: 'Back to the example', own: 'Enter your city and places',
      howT: 'How it works', how1: 'It knows when each place opens', how1b: 'It never sends you to a closed museum, and it leaves an hour for lunch.', how2: 'It puts near with near', how2b: 'It tries moving every place between the days until it finds no shorter order.', how3: 'It says what does not fit', how3b: 'When there are too many places for the days, it names what stays out.', honest: 'Worked out inside your browser, and nothing is sent. The city, places and prices are made up, and times are estimates for walking and a car with no traffic.' }
  };
  var PL = { castle: ['القلعة القديمة', 'The old castle'], market: ['السوق الليلي', 'The night market'], museum: ['متحف المدينة', 'The city museum'], beach: ['الشاطئ', 'The beach'], tower: ['البرج', 'The tower'], garden: ['الحديقة', 'The garden'], port: ['الميناء', 'The port'], gallery: ['معرض الفن', 'The art gallery'], hill: ['تلة الإطلالة', 'The viewpoint'], oldtown: ['البلدة القديمة', 'The old town'], aquarium: ['حوض الأسماك', 'The aquarium'], lake: ['البحيرة', 'The lake'] }, pl = function (id) { return L(PL[id][0], PL[id][1]); };
  var C = ['#FFB46B', '#7CC8FF', '#B9A6FF', '#7FE0D6', '#FF9EB8', '#D8E27A'], ORD = [['الأول', 1], ['الثاني', 2], ['الثالث', 3], ['الرابع', 4], ['الخامس', 5], ['السادس', 6]], dayName = function (i) { return L('اليوم ' + ORD[i][0], 'Day ' + (i + 1)); };
  function clock(m) { m = Math.round(m / 5) * 5; var h = Math.floor(m / 60), x = m % 60; return '⁦' + (h % 12 || 12) + ':' + (x < 10 ? '0' : '') + x + '⁩ ' + (h < 12 ? L('ص', 'AM') : L('م', 'PM')); }
  function dur(m) { m = Math.round(m); if (m < 60) return m + L(' د', ' min'); var h = Math.floor(m / 60), x = m % 60; return h + L(' س', ' h') + (x ? ' ' + x + L(' د', ' min') : ''); }
  var t, picked, on, plan;
  function svg(tag, a) { var n = document.createElementNS(NS, tag); Object.keys(a).forEach(function (k) { n.setAttribute(k, a[k]); }); return n; }
  function drawMap() {
    var m = $('#map'), X = function (p) { return 30 + p.x * 58; }, Y = function (p) { return 496 - p.y * 60; }; m.replaceChildren(); m.setAttribute('aria-label', L('خريطة الرحلة', 'The trip’s map'));
    m.appendChild(svg('path', { d: 'M0 470 C120 440 180 520 300 500 S470 430 640 480', stroke: '#1b4a78', 'stroke-width': 26 })); for (var i = 1; i < 8; i++) { m.appendChild(svg('path', { d: 'M' + i * 80 + ' 0V520', stroke: 'rgba(159,178,204,.09)', style: 'stroke-width:1' })); if (i < 7) m.appendChild(svg('path', { d: 'M0 ' + i * 76 + 'H640', stroke: 'rgba(159,178,204,.09)', style: 'stroke-width:1' })); }
    plan.days.forEach(function (d, i) { if (!d.list.length) return; var r = svg('path', { d: 'M' + [t.hotel].concat(d.list, t.hotel).map(function (p) { return X(p) + ' ' + Y(p); }).join('L'), stroke: C[i] }); if (i !== on) r.dataset.dim = ''; m.appendChild(r); });
    plan.days.forEach(function (d, i) { d.list.forEach(function (p, k) { var g = svg('g', {}); if (i !== on) g.dataset.dim = ''; g.appendChild(svg('circle', { cx: X(p), cy: Y(p), r: 15, fill: C[i] })); var n = svg('text', { x: X(p), y: Y(p), fill: '#0B1A2E' }); n.textContent = k + 1; g.appendChild(n); m.appendChild(g); }); });
    plan.out.forEach(function (p) { m.appendChild(svg('circle', { cx: X(p), cy: Y(p), r: 9, fill: 'none', stroke: '#9FB2CC', 'stroke-width': 2, 'stroke-dasharray': '3 3' })); });
    var hx = X(t.hotel), hy = Y(t.hotel), s = ''; for (var k = 0; k < 10; k++) { var a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? 7 : 17; s += (k ? 'L' : 'M') + (hx + q * Math.cos(a)) + ' ' + (hy + q * Math.sin(a)); } m.appendChild(svg('path', { d: s + 'Z', style: 'fill:#fff;stroke:#0B1A2E;stroke-width:2' }));
  }
  function drawDay() {
    var tb = $('#tabs'), l = $('#line'), d = plan.days[on], n = 0; tb.replaceChildren(); l.replaceChildren();
    plan.days.forEach(function (x, i) { var b = el('button', '', dayName(i)); b.type = 'button'; b.dataset.day = i; b.style.setProperty('--c', C[i]); b.setAttribute('aria-pressed', String(i === on)); b.addEventListener('click', function () { on = i; drawMap(); drawDay(); }); tb.appendChild(b); });
    l.style.setProperty('--c', C[on]);
    function row(at, mark, title, line, soft) { var r = el('li'); if (soft) r.dataset.soft = ''; r.appendChild(el('b', '', clock(at))); r.appendChild(el('i', '', mark)); var x = el('div'); x.appendChild(document.createTextNode(title)); if (line) x.appendChild(el('small', '', line)); r.appendChild(x); l.appendChild(r); }
    if (!d.list.length) { l.appendChild(el('li', '', L('يوم حر بلا خطة.', 'A free day.'))); return; }
    var go = function (g) { return (g.walk ? L('مشي ', 'Walk ') : L('سيارة ', 'Car ')) + dur(g.min); };
    row(t.start, '★', L('الخروج من الفندق', 'Leave the hotel'), '', 1);
    d.run.stops.forEach(function (s) { if (s.lunch) return row(s.from, '•', L('غداء', 'Lunch'), dur(s.to - s.from), 1); n++; var p = t.places.filter(function (x) { return x.id === s.id; })[0]; row(s.from, String(n), pl(s.id), go(s.leg) + ' · ' + L('زيارة ', 'Visit ') + dur(p.min) + ' · ' + (p.cost ? money(p.cost) : L('مجاني', 'Free'))); });
    row(d.run.back, '★', L('العودة إلى الفندق', 'Back at the hotel'), go(d.run.home), 1);
  }
  function drawAll() {
    plan = E.plan(t, picked); var list = E.asListed(t, picked), v = $('#verdict'); if (on >= t.days) on = 0;
    var saved = list.move - plan.move, more = plan.seen - list.seen, better = more > 0 || saved >= 1;
    v.textContent = plan.seen === 0 ? L('اختر مكاناً واحداً على الأقل', 'Pick at least one place') : L(plan.seen === picked.length ? 'كل ما اخترته يدخل في الرحلة: ' + plan.seen + ' من ' + picked.length : 'يدخل ' + plan.seen + ' من ' + picked.length + ' مكاناً', plan.seen === picked.length ? 'Everything you picked fits: ' + plan.seen + ' of ' + picked.length : plan.seen + ' of ' + picked.length + ' places fit');
    v.style.color = plan.out.length ? 'var(--warn)' : 'var(--good)';
    v.appendChild(el('small', '', (better ? L('لو زرتها بترتيب القائمة: ' + list.seen + ' أماكن و' + dur(list.move) + ' في الطريق. هنا: ' + plan.seen + ' و' + dur(plan.move) + '.', 'Down the list instead: ' + list.seen + ' places and ' + dur(list.move) + ' on the road. Here: ' + plan.seen + ' and ' + dur(plan.move) + '.') : '') + (plan.out.length ? ' ' + L('لا يسع الوقت: ', 'No time for: ') + plan.out.map(function (p) { return pl(p.id); }).join(L('، ', ', ')) + '.' : '')));
    var k = $('#kpis'); k.replaceChildren(); [[L('في الطريق طوال الرحلة', 'On the road, whole trip'), dur(plan.move), ''], [L('التذاكر والتنقل للفرد', 'Tickets and rides, one person'), money(plan.cost), ''], [L('المسافة كلها', 'Distance in all'), DK.fmt(plan.km, 0) + L(' كم', ' km'), ''], [L('أبعد يوم ينتهي', 'The longest day ends'), clock(Math.max.apply(null, plan.days.map(function (d) { return d.run.back; }))), '']].forEach(function (x) { var d = el('div', 'kpi'); d.appendChild(el('span', '', x[0])); d.appendChild(el('b', x[2], x[1])); k.appendChild(d); });
    drawMap(); drawDay(); drawPick();
  }
  function drawPick() { var b = $('#pick'); b.replaceChildren(); t.places.forEach(function (p) { var x = el('button'), has = picked.indexOf(p.id) >= 0; x.type = 'button'; x.dataset.place = p.id; x.setAttribute('aria-pressed', String(has)); if (plan.out.indexOf(p) >= 0) x.dataset.out = ''; x.appendChild(el('span', '', pl(p.id))); x.appendChild(el('small', '', clock(p.open) + L(' إلى ', ' to ') + clock(p.close))); x.addEventListener('click', function () { picked = has ? picked.filter(function (y) { return y !== p.id; }) : picked.concat(p.id); drawAll(); }); b.appendChild(x); }); }
  function drawSteps() { var s = $('#stps'); s.replaceChildren(); [['days', L('أيام الرحلة', 'Days'), 1, 1, 5], ['most', L('أماكن في اليوم على الأكثر', 'Most places a day'), 1, 2, 6]].forEach(function (x) { s.appendChild(TRYOUT.stepper({ label: x[1], value: t[x[0]], step: x[2], min: x[3], max: x[4], unit: '', on: function (v) { t = Object.assign({}, t); t[x[0]] = v; drawAll(); } })); }); }
  function draw() { drawSteps(); drawAll(); }
  function start() { t = E.sample(); picked = t.places.map(function (p) { return p.id; }); on = 0; }
  DK.init(P, D); start(); draw(); $('#reset').addEventListener('click', function () { start(); draw(); }); document.addEventListener('dk:lang', draw);
})();
