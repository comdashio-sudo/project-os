/* Follow-up Manager, the way in: a list pasted from a phone or an Excel sheet, never read in silence. What the list leaves open is asked, a line that is
   not whole waits for the person, and nobody joins the record before every line is settled. Dates and cells are read by the Collections agent's own reader.
   raw = {line, name, phone, date (a cell or text), first, about, value, count, status, two: [text]}
   ans = {order: 'dmy' | 'mdy', swap: bool, kind: 'asked' | 'sent' | 'reply', status: {text: 'open' | 'out' | 'stop'}, rows: {line: {name, phone, d, first, k, c, about, value, skip, ok: [code]}}} */
(function (root) {
  'use strict';
  var R = root.CollectReader, E = root.FollowEngine;
  var WORDS = {
    name: ['اسم العميل', 'العميل', 'الاسم', 'اسم', 'الزبون', 'الشركه', 'الجهه', 'customer name', 'client name', 'customer', 'client', 'name', 'company', 'contact', 'lead'],
    phone: ['رقم الجوال', 'الجوال', 'جوال', 'واتساب', 'واتس', 'رقم الهاتف', 'الهاتف', 'هاتف', 'الرقم', 'whatsapp', 'mobile', 'phone', 'phone number', 'tel'],
    date: ['اخر تواصل', 'اخر متابعه', 'اخر رساله', 'تاريخ اخر تواصل', 'تاريخ المتابعه', 'اخر رد', 'last contact', 'last message', 'last contacted', 'last follow up', 'last reply', 'last contact date', 'التاريخ', 'تاريخ', 'date'],
    first: ['تاريخ الطلب', 'تاريخ السؤال', 'اول تواصل', 'تاريخ الاستفسار', 'enquiry date', 'inquiry date', 'first contact', 'created', 'created at', 'date added', 'asked on'],
    about: ['الطلب', 'الخدمه', 'المنتج', 'عن ماذا سال', 'الاهتمام', 'service', 'product', 'interested in', 'interest', 'request', 'about', 'item'],
    value: ['القيمه', 'المبلغ', 'السعر', 'قيمه العرض', 'value', 'amount', 'price', 'quote', 'deal value'],
    count: ['عدد الرسائل', 'عدد المتابعات', 'عدد المحاولات', 'المحاولات', 'messages', 'attempts', 'follow ups', 'tries'],
    status: ['الحاله', 'حاله', 'الوضع', 'النتيجه', 'المرحله', 'status', 'state', 'stage', 'result', 'outcome']
  };
  var full = function (c) { return c && c.k !== '' && String(c.w === undefined || c.w === '' ? c.v : c.w).trim() !== ''; }, show = function (c) { return full(c) ? R.west(c.k === 'd' ? c.w || c.v : c.w === undefined || c.w === '' ? c.v : c.w).trim() : ''; };
  function yearless(text, today) { // «20/12» and «20 ديسمبر» with no year: the latest such day that is not after today, both ways round when both are days
    var t = R.west(text).trim(), y = +today.slice(0, 4), past = function (d1, d0) { return d1 && d1.one <= today ? d1.one : d0 && d0.one; }, pick = function (m, d) { return past(R.dates(y + '-' + m + '-' + d), R.dates((y - 1) + '-' + m + '-' + d)) || null; };
    if (/^(اليوم|today)$/i.test(t)) return { one: today }; if (/^([اأ]مس|yesterday)$/i.test(t)) return { one: E.add(today, -1) };
    var m = /^(\d{1,2})\s*[\/.-]\s*(\d{1,2})$/.exec(t); if (m) { var r = { dmy: pick(m[2], m[1]), mdy: pick(m[1], m[2]) }; return r.dmy || r.mdy ? r : null; }
    m = /^(\d{1,2})\s+(\D+)$/.exec(t) || (/^(\D+?)\s+(\d{1,2})$/.exec(t) || []).slice(0); if (m && m.length) { var day = /^\d/.test(m[1]) ? m[1] : m[2], name = /^\d/.test(m[1]) ? m[2] : m[1], a = R.dates(day + ' ' + name.trim() + ' ' + y), b = R.dates(day + ' ' + name.trim() + ' ' + (y - 1)), one = past(a, b); return one ? { one: one } : null; }
    return null;
  }
  function readDate(c, today) { if (!full(c)) return null; if (c.k === 'd') return { one: c.v, cell: true }; var t = show(c); return R.dates(t) || yearless(t, today) || { bad: t }; }
  var txt = function (s) { return { k: s ? 's' : '', v: s, w: s }; };

  // ── a sheet ──
  /** Which column is which: a proposal the person sees beside each column's own examples and can change. */
  function table(grid, today) {
    var top = 0; while (top < grid.length && !(grid[top] || []).some(full)) top++;
    var width = grid.reduce(function (m, r) { return Math.max(m, r ? r.length : 0); }, 0), role = function (c) { var f = R.fold(show(c)), best = null, len = 0; if (!f || /\d{3}/.test(f)) return null; Object.keys(WORDS).forEach(function (k) { WORDS[k].forEach(function (w) { if ((f === w && w.length + 50 > len) || (f.indexOf(w) >= 0 && w.length > 3 && w.length > len)) { best = k; len = f === w ? w.length + 50 : w.length; } }); }); return best; };
    for (var h = top; h < Math.min(top + 6, grid.length); h++) if ((grid[h] || []).filter(function (c) { return full(c) && role(c); }).length >= 2) break;
    var head = h < Math.min(top + 6, grid.length) ? h : -1, map = {}, cols = [], i;
    if (head < 0 && (grid[top] || []).some(function (c) { return full(c) && role(c); }) && !(grid[top] || []).some(function (c) { return full(c) && (E.phone(show(c)) || c.k === 'd' || R.dates(show(c))); })) head = top;
    for (i = 0; i < width; i++) { var seen = []; for (var r = head < 0 ? top : head + 1; r < grid.length && seen.length < 60; r++) if (grid[r] && full(grid[r][i])) seen.push(grid[r][i]); if (seen.length || (head >= 0 && full(grid[head][i]))) cols.push({ i: i, name: head >= 0 ? show(grid[head][i]) : '', seen: seen, eg: seen.slice(0, 3).map(show) }); }
    cols.forEach(function (c) { var k = head >= 0 && role(grid[head][c.i]); if (k && map[k] === undefined) map[k] = c.i; });
    var used = function (i) { return Object.keys(map).some(function (k) { return map[k] === i; }); }, most = function (c, f) { return c.seen.length && c.seen.filter(f).length >= c.seen.length * 0.6; };
    if (map.phone === undefined) cols.forEach(function (c) { if (map.phone === undefined && !used(c.i) && most(c, function (x) { return E.phone(show(x)); })) map.phone = c.i; });
    if (map.date === undefined) cols.forEach(function (c) { if (map.date === undefined && !used(c.i) && most(c, function (x) { var d = readDate(x, today); return d && !d.bad; })) map.date = c.i; });
    if (map.date === undefined && map.first !== undefined) { map.date = map.first; delete map.first; }
    if (map.name === undefined) cols.forEach(function (c) { if (map.name === undefined && !used(c.i) && most(c, function (x) { return x.k === 's' && !/\d{4}/.test(R.west(show(x))); })) map.name = c.i; });
    return { head: head, top: top, cols: cols, map: map };
  }
  function rowsOf(grid, T, map) {
    var out = [], at = function (r, k) { return map[k] === undefined || map[k] < 0 ? null : grid[r][map[k]]; };
    for (var r = T.head < 0 ? T.top : T.head + 1; r < grid.length; r++) { if (!grid[r] || !grid[r].some(full)) continue; out.push({ line: r + 1, name: show(at(r, 'name')), phone: show(at(r, 'phone')), date: at(r, 'date'), first: at(r, 'first'), about: show(at(r, 'about')), value: show(at(r, 'value')), count: show(at(r, 'count')), status: show(at(r, 'status')), whole: grid[r].filter(full).map(show).join(' · ') }); }
    return out;
  }

  // ── lines from a phone ──
  var MONTHS = 'يناير|فبراير|مارس|[أا]بريل|مايو|يونيو|يوليو|[أا]غسطس|سبتمبر|[أا]كتوبر|نوفمبر|ديسمبر|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
// a month or a day word counts only as a whole word, so «Omar», «Ammar» and «Julia» stay names; and in «May 20 Dec» the number belongs to the month after it
  var FREE = '(?:^|[^\\d/.\\-A-Za-z\\u0600-\\u06ff])', TH = '(?:st|nd|rd|th)?', END = '(?![\\d/]|[\\u0621-\\u064aa-z])';
  var DATE = new RegExp('(?:(?:^|[^\\d/.-])(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.](?:\\d{4}|\\d{2})|\\d{1,2} ?/ ?\\d{1,2}(?: ?/ ?(?:\\d{4}|\\d{2}))?|\\d{1,2}' + TH + '\\s+(?:' + MONTHS + ')(?:\\s+\\d{4})?)|' +
    FREE + '((?:' + MONTHS + ')\\s+\\d{1,2}' + TH + '(?!\\d|\\s?/|-\\d|\\s+(?:' + MONTHS + ')' + END + ')(?:,?\\s+\\d{4})?|اليوم|[أا]مس|today|yesterday))' + END, 'i'), MONTH = new RegExp(FREE + '(?:' + MONTHS + ')' + END, 'i');
  function lines(text) {
    var out = []; String(text || '').split(/\r?\n/).forEach(function (raw, i) {
      var t = R.west(raw).trim(); if (!t) return; var whole = t, phone = '', two = [], date = null, m; t = t.replace(/^\s*(?:[•●▪*]|[-–]\s|\d{1,3}\s*[.)-]\s+)\s*/, '').replace(/\[?\b\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m|\s[صم](?=[\s,،\]]))?,?/gi, ' ');
      t = t.replace(/(?:يوم\s+)?(?:السبت|ال[أا]حد|الاثنين|الإثنين|الثلاثاء|ال[أا]ربعاء|الخميس|الجمعة)[،,]?\s+(?=\d)/g, ' ').replace(/(^|\s)يوم\s+(?=\d)/g, '$1');
      while ((m = DATE.exec(t)) && two.length < 4) { var d = m[1] || m[2]; two.push(d.replace(/,/g, '').replace(/ ?\/ ?/g, '/').replace(/(\d)(st|nd|rd|th)\b/i, '$1')); t = t.slice(0, m.index) + m[0].replace(d, ' | ') + t.slice(m.index + m[0].length); }
      // a date never sits inside a number, so the dates come out first; then the first run of digits long enough to be a number
      (t.match(/(?:\+|00)?\d(?:[ .()-]{0,2}\d){8,14}/g) || []).some(function (p) { // two numbers side by side: the first that is whole by itself, and the other stays in the line
        if (!/^(\+|00)/.test(p)) for (var n = 9; n < p.length; n++) if (!/\d/.test(p[n]) && E.phone(p.slice(0, n))) { p = p.slice(0, n); break; } phone = p.trim(); t = t.replace(p, ' | '); return true; });
      if (two.length) date = txt(two[0]);
      var parts = t.split(/\s*[|،,;:\t]\s*|\s+[-–—]\s+/).map(function (s) { return s.replace(/^[\s.()\[\]-]+|[\s.()\[\]-]+$/g, ''); }).filter(Boolean);
      out.push({ line: i + 1, name: parts[0] || '', phone: phone, date: date, first: null, about: parts.slice(1).join('، '), value: '', count: '', status: '', two: two.length > 1 ? two : null, whole: whole, odd: Boolean(parts[0]) && MONTH.test(parts[0]) }); // «May», «يناير للعطور»: a name that may be a piece of the date
    }); return out;
  }
  /** A paste from Excel with its heading row is a table; without one, each line is read by itself, so a cell out of its column is not lost. */
  function pasted(text, today) { var rows = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); }), g = rows.length && rows.filter(function (l) { return l.indexOf('\t') > 0; }).length >= rows.length * 0.6 ? R.delimited(text) : null; return g && table(g, today).head >= 0 ? { grid: g } : { raws: lines(text) }; }

  function number(t) { var s = R.west(t).replace(/(ر\.?\s?س\.?|ريال|sar|sr|﷼)/gi, '').replace(/٬/g, ',').replace(/٫/g, '.').trim(); if (!s) return 0; return /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+(\.\d+)?$/.test(s) ? +s.replace(/,/g, '') : null; }

  /** What is still open (asks), and each line as it would join, with what it needs before it can (need). ready is true when both are empty. */
  function settle(raws, ans, today, led) {
    var A = Object.assign({ status: {}, rows: {} }, ans), asks = [], words = {}, read = raws.map(function (r) { return { d: readDate(r.date, today), f: readDate(r.first, today) }; });
    raws.forEach(function (r) { if (r.status) words[r.status] = (words[r.status] || 0) + 1; }); var open = Object.keys(words).filter(function (w) { return !A.status[w]; }); if (Object.keys(words).length) asks.push({ id: 'status', words: words, open: open.length > 0 });
    var out = function (r) { return r.status && A.status[r.status] === 'out'; }, alive = function (r) { return !out(r) && !(A.rows[r.line] || {}).skip; };
    var cells = []; raws.forEach(function (r, i) { if (alive(r)) [read[i].d, read[i].f].forEach(function (d) { if (d && !d.bad) cells.push(d); }); });
    var text = cells.filter(function (d) { return !d.one; }), can = ['dmy', 'mdy'].filter(function (o) { return text.every(function (d) { return d[o]; }); }), differ = text.filter(function (d) { return d.dmy && d.mdy && d.dmy !== d.mdy; }), order = can.length === 1 ? can[0] : can.length ? A.order : null;
    if (can.length === 2 && differ.length) asks.push({ id: 'order', eg: differ[0], open: !A.order }); // a list that writes dates both ways is asked line by line instead
    // text dates that a sheet refused beside dates it took: the ones it took may have been turned round (3/4 as 4 March), so the person says
    var real = cells.filter(function (d) { return d.cell && +d.one.slice(8) <= 12 && d.one.slice(5, 7) !== d.one.slice(8); }), turned = function (d) { return d.slice(0, 5) + d.slice(8) + '-' + d.slice(5, 7); }; if (text.length && real.length) asks.push({ id: 'swap', eg: { a: real[0].one, b: turned(real[0].one) }, open: A.swap === undefined });
    var day = function (d) { return !d || d.bad ? null : d.one ? (A.swap && d.cell && +d.one.slice(8) <= 12 ? turned(d.one) : d.one) : d.dmy === d.mdy || !d.mdy ? d.dmy : !d.dmy ? d.mdy : order ? d[order] || d.dmy || d.mdy : null; };
    if (raws.some(alive)) asks.push({ id: 'kind', open: !A.kind });
    var seen = [], rows = raws.map(function (r, i) {
      var e = A.rows[r.line] || {}, ok = e.ok || [], val = e.value !== undefined ? e.value : number(r.value), c = number(r.count), x = { line: r.line, whole: r.whole, name: (e.name !== undefined ? e.name : r.name).trim(), phone: e.phone !== undefined ? e.phone : r.phone, about: e.about !== undefined ? e.about : r.about, value: val || 0, d: e.d || day(read[i].d), first: e.first || day(read[i].f), k: e.k || (A.status[r.status] === 'stop' ? 'stop' : A.kind), c: e.c || (c > 0 && c === Math.floor(c) ? c : 1), need: [] };
      if (out(r) || e.skip) { x.out = e.skip ? 'skip' : 'status'; return x; }
      if (!x.name) x.need.push('name'); else if (r.odd && e.name === undefined && ok.indexOf('odd') < 0) x.need.push('odd'); if (!x.d) { var q = read[i].d; x.need.push(!q || q.bad ? 'date' : can.length ? 'order' : 'either'); if (q && !can.length) x.either = [q.dmy, q.mdy]; } else if (x.d > today) x.need.push('future'); else if (E.gap(x.d, today) > 180 && ok.indexOf('old') < 0) x.need.push('old'); if (r.two && !e.d) x.need.push('two'); if (x.first && x.d && x.first > x.d) x.need.push('first');
      if (val === null) x.need.push('value'); if (r.count && c === null && !e.c) x.need.push('count'); if (x.phone && !E.phone(x.phone) && ok.indexOf('phone') < 0) x.need.push('phone');
      var was = led && E.known(led, x); if (was) { x.was = was; x.stopped = E.stand(E.ordered(led.events.filter(function (v) { return v.id === was.person.id; }))).done === 'stop'; if (was.sure || x.stopped || ok.indexOf('known') < 0) x.need.push(x.stopped ? 'stopped' : was.sure ? 'have' : 'known'); }
      seen.forEach(function (y) { var a = E.phone(x.phone), b = E.phone(y.phone); if (x.twin === undefined && ((a && a === b) || (!(a && b) && x.name && E.keyOf(x.name) === E.keyOf(y.name)))) { x.twin = y.line; if (ok.indexOf('twin') < 0) x.need.push('twin'); } }); seen.push(x); return x;
    });
    return { asks: asks, rows: rows, order: order || null, ready: rows.some(function (x) { return !x.out; }) && !asks.some(function (a) { return a.open; }) && !rows.some(function (x) { return x.need.length; }) };
  }
  /** The settled lines as the engine takes them. */
  function people(S) { return S.rows.filter(function (x) { return !x.out; }).map(function (x) { return { name: x.name, phone: x.phone, about: x.about, value: x.value, first: x.first, k: x.k, d: x.d, c: x.c }; }); }

  var api = { table: table, rowsOf: rowsOf, lines: lines, pasted: pasted, settle: settle, people: people, number: number, readDate: readDate, WORDS: WORDS };
  root.FollowReader = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
