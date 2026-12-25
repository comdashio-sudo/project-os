/* The page where the buyer writes their own team: shifts, how many people each needs, the people, and the day the week starts. Everything typed is kept as it is typed
   (app.js save); nothing is filled until what is missing is said and put right. */
(function () {
  'use strict';
  window.ShiftSetup = function (H) {
    var M = window.ShiftTeam, L = H.L, el = H.el, openStaff = {}, sure = '', note = '', box = document.getElementById('setup');
    function btn(text, on, cls, id) { var b = el('button', cls || '', text); b.type = 'button'; if (id) b.id = id; b.addEventListener('click', on); return b; }
    function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
    function field(label, input) { var l = el('label', 'f'); l.appendChild(el('span', '', label)); l.appendChild(input); return l; }
    function text(value, on, ph) { var i = el('input', 'plain'); i.type = 'text'; i.maxLength = 60; i.value = value; if (ph) i.placeholder = ph; i.addEventListener('input', function () { on(i.value); H.changed('quiet'); drawMissing(); }); return i; }
    function whole(value, on, max, half) { var i = el('input', 'plain'); i.type = 'text'; i.inputMode = half ? 'decimal' : 'numeric'; i.dir = 'ltr'; i.value = value === null || isNaN(value) ? '' : String(value); i.addEventListener('input', function () { var v = DK.latinDigits(i.value).replace(/٫/g, '.').trim(), n = /^\d{1,4}(\.\d{1,2})?$/.test(v) && (half || v.indexOf('.') < 0) && +v <= max ? +v : NaN; i.dataset.bad = isNaN(n) ? '1' : ''; on(isNaN(n) ? null : n); H.changed('quiet'); drawMissing(); }); return i; }
    function time(value, on) { var i = el('input', 'plain'); i.type = 'time'; i.value = value === null ? '' : ('0' + Math.floor(value / 60)).slice(-2) + ':' + ('0' + value % 60).slice(-2); i.addEventListener('change', function () { var p = i.value.split(':'); on(p.length > 1 ? +p[0] * 60 + +p[1] : null); H.changed('quiet'); drawMissing(); drawNext(); }); return i; }
    function chips(list, has, flip, label) { var g = el('div', 'pickers'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); list.forEach(function (x) { var b = btn(x[1], function () { flip(x[0]); b.setAttribute('aria-pressed', String(has(x[0]))); H.changed('quiet'); drawMissing(); drawNeedLabels(); }); b.setAttribute('aria-pressed', String(has(x[0]))); if (x[2]) b.setAttribute('aria-label', x[2]); g.appendChild(b); }); return g; }
    function flip(list, v) { var i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v); }
    /** Deleting asks once, on the button itself. */
    function remove(what, go) { var on = sure === what, b = btn(on ? L('احذف؟ اضغط ثانية', 'Delete? Press again') : L('احذف', 'Delete'), function () { if (sure === what) { sure = ''; go(); H.changed(); } else { sure = what; draw(); var again = document.querySelector('[data-del="' + what + '"]'); if (again) again.focus(); } }, 'sm' + (on ? ' sure' : '')); b.dataset.del = what; return b; }
    function card(title, sub, id) { var c = el('section', 'card'); c.id = id; c.appendChild(el('h2', '', title)); if (sub) c.appendChild(el('p', 'sub', sub)); return c; }
    var week = function () { var T = H.team(); return [0, 1, 2, 3, 4, 5, 6].map(function (d) { return M.weekday(T, d); }); };
    function dayS(w) { return L(H.days[w][2], H.days[w][3]); }
    function dayL(w) { return L(H.days[w][0], H.days[w][1]); }

    function shifts(T) {
      var c = card(L('1. الورديات', '1. Shifts'), L('اسم كل وردية ووقتها. إن انتهت بعد منتصف الليل فاكتب وقتها كما هو.', 'Each shift’s name and hours. If it ends after midnight, write the time as it is.'), 'sShifts');
      if (!T.shifts.length) { var row = el('div', 'row'); c.appendChild(el('p', 'ask', L('ابدأ بأقرب شكل لعملك، ثم عدّله:', 'Start from the closest to how you work, then change it:')));
        [[L('وردية واحدة', 'One shift'), [[L('الدوام', 'Day'), 540, 1020]]], [L('صباح ومساء', 'Morning and evening'), [[L('صباح', 'Morning'), 480, 960], [L('مساء', 'Evening'), 960, 1440]]], [L('ثلاث ورديات، 24 ساعة', 'Three shifts, 24 hours'), [[L('صباح', 'Morning'), 420, 900], [L('مساء', 'Evening'), 900, 1380], [L('ليل', 'Night'), 1380, 420]]]].forEach(function (k, i) { row.appendChild(btn(k[0], function () { k[1].forEach(function (s) { M.addShift(T, s[0], s[1], s[2] % 1440, 1); }); H.changed(); }, '', 'start' + i)); }); c.appendChild(row); return c; }
      T.shifts.forEach(function (s, n) {
        var r = el('div', 'line shift'); r.dataset.k = n; r.dataset.id = s.id;
        add(r, field(L('الاسم', 'Name'), text(s.name, function (v) { s.name = v; drawNeedLabels(); })), field(L('من', 'From'), time(s.from, function (v) { s.from = v; })), field(L('إلى', 'To'), time(s.to, function (v) { s.to = v; })), field(L('استراحة غير محسوبة (دقيقة)', 'Unpaid break (minutes)'), whole(s.brk, function (v) { s.brk = v === null ? NaN : v; drawNext(); }, 600)), remove(s.id, function () { M.drop(T, 'shifts', s.id); }));
        var p = el('p', 'sub next'); p.dataset.next = s.id; r.appendChild(p); c.appendChild(r);
      });
      if (T.shifts.length < M.MAX.shifts) c.appendChild(btn(L('أضف وردية', 'Add a shift'), function () { M.addShift(T, '', null, null, 0); H.changed(); }, 'sm', 'addShift')); return c;
    }
    function drawNext() { var T = H.team(); T.shifts.forEach(function (s) { var p = box.querySelector('[data-next="' + s.id + '"]'); if (!p) return; if (s.from === null || s.to === null || s.from === s.to) { p.textContent = ''; return; } var k = M.span(s), h = Math.round((k.end - k.start - (s.brk || 0) / 60) * 100) / 100; p.textContent = L('تُحسب ' + h + ' ساعة لكل من يعملها', 'Counts as ' + h + ' hours for each person') + (k.end > 24 ? L('، وتنتهي في اليوم التالي', ', and ends the next day') : ''); }); }

    function need(T) {
      var c = card(L('2. كم شخصاً تحتاج؟', '2. How many people do you need?'), L('العدد في كل وردية ويوم. اكتب 0 لليوم الذي لا تعمل فيه الوردية.', 'The number for each shift and day. Write 0 for a day the shift does not run.'), 'sNeed'), one = T.roles.length === 1;
      T.shifts.forEach(function (s, n) {
        var g = el('div', 'line need1'); g.dataset.k = n; var h = el('h3', '', M.clean(s.name) || L('وردية ' + (n + 1), 'Shift ' + (n + 1))); h.dataset.sname = s.id; g.appendChild(h);
        T.roles.forEach(function (r) {
          var wrap = el('div', 'seven'), inputs = []; if (!one) { var t = el('p', 'rname', M.clean(r.name)); t.dataset.rname = r.id; g.appendChild(t); }
          week().forEach(function (w) { var i = whole(T.need[s.id][r.id][w], function (v) { T.need[s.id][r.id][w] = v === null ? 0 : v; }, 99); i.dataset.need = s.id + '-' + r.id + '-' + w; i.addEventListener('focus', function () { i.select(); }); inputs.push([w, i]); var f = field(dayS(w), i); i.setAttribute('aria-label', (M.clean(s.name) || '') + ' ' + (one ? '' : M.clean(r.name)) + ' ' + dayL(w)); wrap.appendChild(f); });
          g.appendChild(wrap); g.appendChild(btn(L('كرّر رقم ' + dayL(inputs[0][0]) + ' على كل الأيام', 'Use ' + dayL(inputs[0][0]) + '’s number for every day'), function () { var v = T.need[s.id][r.id][inputs[0][0]]; T.need[s.id][r.id] = T.need[s.id][r.id].map(function () { return v; }); H.changed(); }, 'sm quiet'));
        }); c.appendChild(g);
      });
      var rl = el('div', 'line'); rl.appendChild(el('h3', '', L('الأدوار', 'Roles'))); rl.appendChild(el('p', 'sub', one ? L('كل فريقك يعمل العمل نفسه؟ اترك هذا كما هو. وإن كان عندك كاشير وطبّاخ مثلاً، فأضف دوراً لكل عمل.', 'Does everyone do the same job? Leave this as it is. If you have, say, a cashier and a cook, add a role for each.') : L('كل دور يُحسب وحده، ومن له دوران يعمل في أيهما.', 'Each role is counted on its own; someone with two can work either.')));
      T.roles.forEach(function (r) { var q = el('div', 'row one'); q.appendChild(text(r.name, function (v) { r.name = v; drawNeedLabels(); })); q.lastChild.setAttribute('aria-label', L('اسم الدور', 'Role name')); if (!one) q.appendChild(remove(r.id, function () { M.drop(T, 'roles', r.id); })); rl.appendChild(q); });
      if (T.roles.length < M.MAX.roles) rl.appendChild(btn(L('أضف دوراً', 'Add a role'), function () { M.addRole(T, ''); H.changed(); var all = box.querySelectorAll('#sNeed .one input'); all[all.length - 1].focus(); }, 'sm', 'addRole')); c.appendChild(rl); return c;
    }
    function drawNeedLabels() { var T = H.team(); T.shifts.forEach(function (s, n) { box.querySelectorAll('[data-sname="' + s.id + '"]').forEach(function (h) { h.textContent = M.clean(s.name) || L('وردية ' + (n + 1), 'Shift ' + (n + 1)); }); }); T.roles.forEach(function (r) { box.querySelectorAll('[data-rname="' + r.id + '"]').forEach(function (h) { h.textContent = M.clean(r.name) || L('دور بلا اسم', 'Unnamed role'); }); }); T.staff.forEach(function (x) { box.querySelectorAll('[data-sum="' + x.id + '"]').forEach(function (h) { h.textContent = line(T, x); }); box.querySelectorAll('[data-who="' + x.id + '"]').forEach(function (h) { h.textContent = M.clean(x.name) || L('بلا اسم', 'No name'); }); }); }
    function line(T, x) {
      var off = week().filter(function (w) { return x.off.indexOf(w) >= 0; }).map(dayL), join = L(' و', ' and '), rs = T.roles.filter(function (r) { return x.roles.indexOf(r.id) >= 0; }).map(function (r) { return M.clean(r.name); });
      return [T.roles.length > 1 ? (rs.length ? rs.join(join) : L('بلا دور', 'no role')) : '', off.length ? L('إجازته ', 'off ') + off.join(join) : L('بلا إجازة ثابتة', 'no fixed day off'), x.max > 0 ? L('حتى ' + x.max + ' ساعة', 'up to ' + x.max + ' hours') : ''].filter(Boolean).join(L('، ', ', '));
    }
    function staff(T) {
      var c = card(L('3. فريقك', '3. Your team') + (T.staff.length ? ' (' + T.staff.length + ')' : ''), L('اكتب الأسماء أو الصقها، اسم في كل سطر، ثم افتح كل اسم لتكتب إجازته وساعاته.', 'Type or paste the names, one on each line, then open each to write their days off and hours.'), 'sStaff');
      var a = el('textarea', 'plain'); a.id = 'names'; a.rows = 3; a.setAttribute('aria-label', L('أسماء الفريق', 'Team names')); a.placeholder = L('أحمد\nسارة\nخالد', 'Ahmad\nSara\nKhaled'); c.appendChild(a);
      c.appendChild(btn(L('أضف الأسماء', 'Add the names'), function () { if (!M.clean(a.value)) { a.focus(); return; } var r = M.addStaff(T, a.value); note = (r.twice.length ? L('لم تُضف لأنها مكررة: ', 'Not added, already there: ') + r.twice.join(L('، ', ', ')) + L('. إن كانا شخصين فأضف ما يفرّقهما، مثل اسم العائلة.', '. If they are two people, add something to tell them apart, like a family name.') : '') + (r.over ? L(' الحد ' + M.MAX.staff + ' شخصاً، ولم يُضف ' + r.over + '.', ' The limit is ' + M.MAX.staff + ' people; ' + r.over + ' were not added.') : ''); if (r.added.length === 1) openStaff[r.added[0].id] = 1; H.changed(); }, 'sm', 'addNames'));
      if (note) { var p = el('p', 'warnline', note); p.setAttribute('role', 'status'); c.appendChild(p); note = ''; }
      T.staff.forEach(function (x) {
        var d = el('details', 'person'), s = el('summary'), b = el('b', '', M.clean(x.name) || L('بلا اسم', 'No name')), m = el('small', '', line(T, x)); b.dataset.who = x.id; m.dataset.sum = x.id; d.dataset.id = x.id; add(s, b, m); d.appendChild(s); d.open = Boolean(openStaff[x.id]); d.addEventListener('toggle', function () { if (d.open) openStaff[x.id] = 1; else delete openStaff[x.id]; });
        var f = el('div', 'in'); d.appendChild(f);
        f.appendChild(field(L('الاسم', 'Name'), text(x.name, function (v) { x.name = v; drawNeedLabels(); })));
        f.appendChild(field(L('أكثر ساعات في الأسبوع', 'Most hours in a week'), whole(x.max, function (v) { x.max = v === null ? 0 : v; drawNeedLabels(); }, 168, true)));
        function group(label, list, has, go) { var g = el('div', 'g'); g.appendChild(el('span', '', label)); g.appendChild(chips(list, has, go, label + ', ' + x.name)); f.appendChild(g); }
        if (T.roles.length > 1) group(L('الأدوار التي يعملها', 'Roles they can work'), T.roles.map(function (r) { return [r.id, M.clean(r.name) || L('بلا اسم', 'Unnamed')]; }), function (r) { return x.roles.indexOf(r) >= 0; }, function (r) { flip(x.roles, r); });
        group(L('إجازته كل أسبوع', 'Days off every week'), week().map(function (w) { return [w, dayS(w), dayL(w)]; }), function (w) { return x.off.indexOf(w) >= 0; }, function (w) { flip(x.off, w); });
        if (T.shifts.length > 1) {
          var names = T.shifts.map(function (s, i) { return [s.id, M.clean(s.name) || L('وردية ' + (i + 1), 'Shift ' + (i + 1))]; });
          group(L('ورديات لا يعملها أبداً', 'Shifts they never work'), names, function (s) { return x.not.indexOf(s) >= 0; }, function (s) { flip(x.not, s); });
          var w = el('select', 'plain'); w.appendChild(new Option(L('لا فرق', 'No preference'), '')); names.forEach(function (s) { w.appendChild(new Option(s[1], s[0], false, x.wish === s[0])); }); w.addEventListener('change', function () { x.wish = w.value || null; H.changed('quiet'); }); f.appendChild(field(L('يفضّل، إن أمكن', 'Prefers, where possible'), w));
        }
        var from = M.add(H.today(), -1), days = x.leave.filter(function (q) { return q > from; }).sort(); if (days.length) f.appendChild(el('p', 'sub', L('غياب مسجّل: ', 'Marked away: ') + days.map(function (q) { return H.date(q); }).join(L('، ', ', '))));
        f.appendChild(remove(x.id, function () { M.drop(T, 'staff', x.id); })); c.appendChild(d);
      }); return c;
    }
    function rules(T) {
      var c = card(L('4. قواعدك', '4. Your rules'), L('من اختيارك أنت، وليست رأياً في نظام العمل.', 'Yours to choose, not advice on labour law.'), 'sRules'), g = el('div', 'grid2');
      g.appendChild(TRYOUT.stepper({ label: L('أقل راحة بين ورديتين', 'Least rest between shifts'), value: T.rules.rest, step: 1, min: 0, max: 16, unit: L('ساعة', 'h'), on: function (v) { T.rules.rest = v; H.changed('quiet'); } })); g.appendChild(TRYOUT.stepper({ label: L('أكثر أيام متتالية', 'Most days in a row'), value: T.rules.run, step: 1, min: 3, max: 7, unit: L('يوم', 'days'), on: function (v) { T.rules.run = v; H.changed('quiet'); } })); c.appendChild(g);
      var s = el('select', 'plain'), any = Object.keys(T.weeks).length > 0; s.id = 'first'; [0, 1, 6].forEach(function (w) { s.appendChild(new Option(dayL(w), w, false, T.first === w)); }); s.disabled = any; s.addEventListener('change', function () { H.first(+s.value); H.changed(); });
      var f = field(L('يبدأ أسبوعك يوم', 'Your week starts on'), s); f.style.marginTop = '14px'; c.appendChild(f); if (any) c.appendChild(el('p', 'sub', L('ثابت بعد توزيع أول أسبوع، حتى تبقى جداولك المحفوظة صحيحة.', 'Fixed once a week has been filled, so your saved weeks stay right.'))); return c;
    }
    function say(p) {
      var q = p.name ? '«' + M.clean(p.name) + '»' : ''; return {
        noShift: L('أضف وردية واحدة على الأقل.', 'Add at least one shift.'), shiftName: L('الوردية ' + p.n + ' بلا اسم.', 'Shift ' + p.n + ' has no name.'), shiftTime: L('وردية ' + (q || p.n) + ' ينقصها وقت البداية أو النهاية.', 'Shift ' + (q || p.n) + ' is missing its start or end.'),
        shiftSame: L('وردية ' + (q || p.n) + ' تبدأ وتنتهي في الوقت نفسه.', 'Shift ' + (q || p.n) + ' starts and ends at the same time.'), shiftBreak: L('استراحة وردية ' + (q || p.n) + ' غير واضحة: اكتبها بالدقائق، أقصر من الوردية.', 'The break of shift ' + (q || p.n) + ' is unclear: write it in minutes, shorter than the shift.'), shiftTwice: L('ورديتان باسم ' + q + '.', 'Two shifts are called ' + q + '.'),
        roleName: L('الدور ' + p.n + ' بلا اسم.', 'Role ' + p.n + ' has no name.'), roleTwice: L('دوران باسم ' + q + '.', 'Two roles are called ' + q + '.'), noNeed: L('اكتب كم شخصاً تحتاج في وردية واحدة على الأقل.', 'Write how many people at least one shift needs.'),
        noStaff: L('أضف أسماء فريقك.', 'Add your team’s names.'), staffName: L('الشخص ' + p.n + ' بلا اسم.', 'Person ' + p.n + ' has no name.'), staffRole: L(q + ' بلا دور.', q + ' has no role.'), staffMax: L('اكتب أكثر ساعات يعملها ' + q + ' في الأسبوع، حتى 168.', 'Write the most hours ' + q + ' may work in a week, up to 168.'), staffTwice: L('شخصان باسم ' + q + ': أضف ما يفرّقهما.', 'Two people are called ' + q + ': add something to tell them apart.')
      }[p.code];
    }
    function drawMissing() {
      var m = document.getElementById('missing'); if (!m) return; var list = M.problems(H.team()); m.replaceChildren(); if (!list.length) m.appendChild(el('p', 'sub', L('كل شيء جاهز. تستطيع العودة وتعديل أي شيء متى شئت.', 'Everything is ready. You can come back and change anything at any time.')));
      else { m.appendChild(el('p', 'ask', L('بقي قبل التوزيع:', 'Left before filling:'))); var ul = el('ul', 'left'); list.slice(0, 6).forEach(function (p) { ul.appendChild(el('li', '', say(p))); }); if (list.length > 6) ul.appendChild(el('li', '', L('و' + (list.length - 6) + ' غيرها', 'and ' + (list.length - 6) + ' more'))); m.appendChild(ul); }
      document.getElementById('goWeek').disabled = list.length > 0;
    }
    function draw() {
      var T = H.team(); box.replaceChildren(shifts(T)); if (T.shifts.length) { add(box, need(T), staff(T), rules(T)); var c = el('section', 'card go'), m = el('div'); m.id = 'missing'; c.appendChild(m); c.appendChild(btn(Object.keys(T.weeks).length ? L('إلى جدول الأسبوع', 'To the week') : L('وزّع الأسبوع', 'Fill the week'), H.week, 'primary', 'goWeek')); box.appendChild(c); drawNext(); drawMissing(); }
    }
    return { draw: draw };
  };
})();
