/* Collections agent, the plan: pure, no document, no clock (today is passed in). What was read and confirmed (reader.js), and what the person recorded since
   (paid, promised, disputed, reminded), to today's work. Money of two currencies is never added together. The stages and the days between
   reminders are those of server/domain/collections.ts, held to it by shared/collectionsPlan.test.ts; the letters say the day in words.
   ledger = {items: [{id, key, who, num, v, cur, due, credit, phone, email, at}], events: [{type, id | who, date, …}], imports: [{date, n}]} */
(function (root) {
  'use strict';
  var pad = function (n) { return (n < 10 ? '0' : '') + n; }, cents = function (n) { return Math.round(n * 1000); }, back = function (c) { return c / 1000; };
  function addDays(d, n) { var x = new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function between(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  function workday(d) { while ([5, 6].indexOf(new Date(d + 'T00:00:00Z').getUTCDay()) >= 0) d = addDays(d, 1); return d; } // no reminder on a Friday or Saturday
  var FROM = { polite: -3, firm: 31, final: 61 }, EVERY = { polite: 7, firm: 5, final: 3 }, FINALS = 3, UP = { polite: 'firm', firm: 'final', final: 'final' }, RANK = { polite: 0, firm: 1, final: 2 };
  var BUCKETS = ['ahead', 'd30', 'd60', 'd90', 'more'];
  function bucket(late) { return late <= 0 ? 'ahead' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'more'; }

  function state(ledger, today) {
    return ledger.items.map(function (i) {
      var mine = ledger.events.filter(function (e) { return e.id === i.id; }), paid = mine.reduce(function (a, e) { return a + (e.type === 'paid' ? cents(e.amount) : 0); }, 0);
      var open = i.credit ? i.v : back(Math.max(0, cents(i.v) - paid)), last = mine.filter(function (e) { return e.type === 'promise'; }).pop(), row = mine.filter(function (e) { return e.type === 'dispute'; }).pop();
      var s = i.credit ? 'credit' : open <= 0 ? 'paid' : row && !row.over ? 'disputed' : last ? (last.on >= today ? 'promised' : 'broken') : 'open';
      return Object.assign({}, i, { open: open, paid: back(paid), late: i.due ? between(i.due, today) : 0, state: s, promise: last ? last.on : null });
    });
  }
  /** A payment or a credit written on a line of its own under an invoice's number is that invoice's: it shows as received and remaining, and lowers what is asked for that invoice alone. What is over stays a credit. */
  function settle(l) {
    var norm = function (n) { return String(n || '').toLowerCase().replace(/\s+/g, ''); }; l = l.map(function (i) { return Object.assign({}, i); });
    l.filter(function (c) { return c.credit && c.num; }).forEach(function (c) { var left = -cents(c.open); l.filter(function (i) { return !i.credit && norm(i.num) === norm(c.num) && i.open > 0; }).sort(function (a, b) { return (a.due || '') < (b.due || '') ? -1 : 1; }).forEach(function (i) { var take = Math.min(left, cents(i.open)); if (take <= 0) return; left -= take; i.open = back(cents(i.open) - take); i.got = back(cents(i.got || 0) + take); if (c.note) i.note = true; if (i.open <= 0) i.state = 'paid'; }); c.open = left ? back(-left) : 0; });
    return l.filter(function (i) { return !(i.credit && !i.open); });
  }
  /** One plan for each customer in each currency: what is open and late, what to ask for now, at which stage, when, and why. */
  function customers(ledger, today) {
    var by = {}; state(ledger, today).forEach(function (i) { var k = i.key + '|' + i.cur; (by[k] = by[k] || []).push(i); });
    return Object.keys(by).map(function (k) {
      var l = settle(by[k]).sort(function (a, b) { return (a.due || '') < (b.due || '') ? -1 : 1; }), sum = function (f) { return back(l.filter(f).reduce(function (a, i) { return a + cents(i.open); }, 0)); };
      var chase = l.filter(function (i) { return i.state === 'open' || i.state === 'broken'; }), near = chase.filter(function (i) { return i.late >= FROM.polite; }), credits = -sum(function (i) { return i.state === 'credit'; });
      // what is past its day is asked for by itself; what falls due in the next days is told apart, and asked for only when nothing late is left to ask
      var worth = function (list) { return back(cents(sum(function (i) { return list.indexOf(i) >= 0; })) - cents(credits)); }, past = near.filter(function (i) { return i.late > 0; }), split = past.length > 0 && worth(past) > 0, ask = split ? past : near, soon = split ? near.filter(function (i) { return i.late <= 0; }) : [];
      var asked = worth(ask), oldest = ask.reduce(function (m, i) { return Math.max(m, i.late); }, -9999), stage = null, why = '';
      if (ask.length && asked > 0) { stage = oldest >= FROM.final ? 'final' : oldest >= FROM.firm ? 'firm' : 'polite'; why = 'late'; if (near.some(function (i) { return i.state === 'broken'; })) { if (UP[stage] !== stage) stage = UP[stage]; why = 'broken'; } }
      var sent = ledger.events.filter(function (e) { return e.type === 'reminded' && e.group === k; }), last = sent[sent.length - 1] || null, atStage = sent.filter(function (e) { return e.stage === stage; }).length;
      var decide = stage === 'final' && atStage >= FINALS, next = null; if (stage && !decide) { var d = last && RANK[last.stage] >= RANK[stage] ? addDays(last.date, EVERY[stage]) : today; next = workday(d < today ? today : d); }
      var ages = {}; BUCKETS.forEach(function (b) { ages[b] = sum(function (i) { return i.state !== 'credit' && i.state !== 'paid' && bucket(i.late) === b; }); });
      var open = sum(function (i) { return i.state !== 'credit' && i.state !== 'paid'; }), find = function (f) { var x = l.filter(function (i) { return i[f]; }).pop(); return x ? x[f] : null; };
      return { id: k, key: l[0].key, who: l[0].who, mark: l[0].mark || '', cur: l[0].cur, items: l, ask: ask, asked: asked, past: split, soon: soon, coming: sum(function (i) { return soon.indexOf(i) >= 0; }), open: open, credits: credits, net: back(cents(open) - cents(credits)), overdue: sum(function (i) { return i.state !== 'credit' && i.state !== 'paid' && i.late > 0; }), ages: ages, oldest: oldest === -9999 ? null : oldest, stage: stage, why: why, last: last, sent: sent.length, top: sent.reduce(function (t, e) { return !t || RANK[e.stage] > RANK[t] ? e.stage : t; }, null), next: next, decide: decide, phone: find('phone'), email: find('email'),
        wait: !ask.length && l.some(function (i) { return i.state === 'promised'; }) ? 'promised' : !ask.length && l.some(function (i) { return i.state === 'disputed'; }) ? 'disputed' : ask.length && asked <= 0 ? 'credit' : null };
    }).sort(function (a, b) { return b.overdue - a.overdue || b.open - a.open || (a.id < b.id ? -1 : 1); });
  }
  function today(ledger, day) {
    var c = customers(ledger, day), items = [].concat.apply([], c.map(function (x) { return x.items; })), cur = {};
    c.forEach(function (x) { var t = cur[x.cur] = cur[x.cur] || { cur: x.cur, open: 0, overdue: 0, credits: 0, who: 0, late: 0, ages: {} }; t.open += cents(x.open); t.overdue += cents(x.overdue); t.credits += cents(x.credits); if (x.open > 0) t.who++; if (x.overdue > 0) t.late++; BUCKETS.forEach(function (b) { t.ages[b] = (t.ages[b] || 0) + cents(x.ages[b]); }); });
    var totals = Object.keys(cur).map(function (k) { var t = cur[k]; t.open = back(t.open); t.overdue = back(t.overdue); t.credits = back(t.credits); BUCKETS.forEach(function (b) { t.ages[b] = back(t.ages[b]); }); return t; }).sort(function (a, b) { return b.open - a.open; });
    return { day: day, customers: c, totals: totals, remind: c.filter(function (x) { return x.next === day; }).sort(function (a, b) { return b.asked - a.asked; }), later: c.filter(function (x) { return x.next && x.next > day; }), decide: c.filter(function (x) { return x.decide; }),
      due: items.filter(function (i) { return i.state === 'promised' && i.promise === day; }), broken: items.filter(function (i) { return i.state === 'broken'; }), disputed: items.filter(function (i) { return i.state === 'disputed'; }), soon: items.filter(function (i) { return i.state === 'open' && i.late <= 0 && i.late >= -7; }) };
  }

  // ── the letter ──
  function money(n, cur, lang) { var t = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: /KWD|BHD|OMR|JOD/.test(cur) ? 3 : 2 }).format(n); return lang === 'en' ? cur + ' ' + t : t + ' ' + (cur === 'SAR' ? 'ريال' : cur); }
  var MONTHS = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  function said(d, lang) { return +d.slice(8) + ' ' + MONTHS[lang === 'en' ? 'en' : 'ar'][+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4); }
  /** The reminder for one customer, in the person's name. It claims only the reminders on record, and never threatens. */
  function letter(c, lang, me, day) {
    if (!c.stage) return null; var ar = lang !== 'en', until = workday(addDays(day, c.stage === 'polite' ? 7 : c.stage === 'final' && c.top && RANK[c.top] >= 1 ? 3 : 5)), by = said(until, lang);
    var voice = c.stage === 'polite' || !c.past ? 'polite' : !c.sent ? (c.oldest >= FROM.final ? 'very' : 'first') : c.stage === 'final' && c.top && RANK[c.top] >= 1 ? 'final' : 'firm', total = money(c.asked, c.cur, lang);
    var line = function (i) { // the day is written out, so nobody reads 05/11 the other way round; a word stands between the number and the amount, or an Arabic line shows them swapped
      var f = i.num ? 'ة' : '', due = said(i.due, lang), late = i.late > 0;
      var got = back(cents(i.got || 0) + cents(i.paid || 0)), whole = money(back(cents(i.open) + cents(got)), i.cur, lang), sum = money(i.open, i.cur, lang), came = money(got, i.cur, lang);
      if (ar) return '• ' + (i.num ? 'الفاتورة ' + i.num : 'مبلغ') + (got > 0 ? (i.num ? ' وأصلها ' : ' أصله ') + whole + '، ' + (i.note ? 'خُصم' : 'سُدد') + (i.num ? ' منها ' : ' منه ') + came + ' والمتبقي ' + sum : (i.num ? ' بمبلغ ' : ' ') + sum) + '، ' + (late ? 'مستحق' + f + ' منذ ' + due + ' (متأخر' + f + ' ' + daysAr(i.late) + ')' : (f ? 'تستحق' : 'يستحق') + ' يوم ' + due) + (i.state === 'broken' ? '، وكان الموعد المتفق عليه ' + said(i.promise, lang) : '');
      return '• ' + (i.num ? 'Invoice ' + i.num + ': ' : '') + (got > 0 ? whole + ', of which ' + came + (i.note ? ' was credited' : ' is paid') + ' and ' + sum + ' remains' : sum) + ', ' + (late ? 'due ' + due + ' (' + i.late + (i.late === 1 ? ' day' : ' days') + ' ago)' : 'due on ' + due) + (i.state === 'broken' ? ', promised for ' + said(i.promise, lang) : '');
    }, lines = c.ask.map(line);
    if (!c.past) return sent('polite', until, ahead(c, ar, lang, line, me), c); // nothing late is asked for: a reminder of the day, not a request to pay
    if (c.credits > 0) lines.push(ar ? '• يُخصم رصيد لكم: ' + money(c.credits, c.cur, lang) : '• Less your credit: ' + money(c.credits, c.cur, lang));
    var W = ar ? { polite: ['تذكير ودي: ' + total, 'نود تذكيركم بلطف بالمبالغ التالية:', 'نرجو التكرم بالسداد أو إفادتنا بموعد السداد المتوقع قبل ' + by + '.', 'شاكرين تعاونكم،'], first: ['تذكير: مبالغ متأخرة ' + total, 'نذكّركم بالمبالغ التالية التي تجاوزت موعد استحقاقها:', 'نرجو السداد أو تحديد موعد مؤكد قبل ' + by + '، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.', 'مع التقدير،'], very: ['تذكير مهم: مبالغ متأخرة ' + total, 'نذكّركم بالمبالغ التالية، وقد تجاوز بعضها موعد استحقاقه بأكثر من شهرين:', 'نرجو إعطاء هذا الأمر أولوية، والسداد أو تحديد موعد مؤكد قبل ' + by + '.', 'مع التقدير،'], firm: ['متابعة: مبالغ متأخرة ' + total, 'لم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:', 'نرجو السداد أو تحديد موعد مؤكد قبل ' + by + '، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.', 'مع التقدير،'], final: ['إشعار أخير: ' + total, 'هذا إشعار أخير بشأن المبالغ التالية المتأخرة:', 'نرجو السداد قبل ' + by + '. إن لم نتلقَّ السداد أو موعداً مؤكداً، سنتابع الأمر عبر القنوات المتفق عليها بيننا.', 'مع التحية،'] }[voice]
      : { polite: ['Friendly reminder: ' + total, 'A friendly reminder of the following amounts:', 'Could you arrange payment, or tell us the expected payment date, by ' + by + '?', 'Thank you,'], first: ['Reminder: ' + total + ' overdue', 'This is a reminder of the following amounts, which are past their due date:', 'Please pay or confirm a payment date by ' + by + '. If something is holding the payment, tell us and we will sort it out together.', 'Kind regards,'], very: ['Important reminder: ' + total + ' overdue', 'This is a reminder of the following amounts, some of them more than two months past their due date:', 'Please treat this as a priority and pay or confirm a payment date by ' + by + '.', 'Kind regards,'], firm: ['Follow-up: ' + total + ' overdue', 'We have not yet received payment for the following, despite our earlier reminder:', 'Please pay or confirm a payment date by ' + by + '. If something is holding the payment, tell us and we will sort it out together.', 'Kind regards,'], final: ['Final notice: ' + total, 'This is a final notice about the following overdue amounts:', 'Please pay by ' + by + '. If we do not receive payment or a confirmed date, we will follow up through the channels agreed between us.', 'Regards,'] }[voice];
    var body = [ar ? 'السلام عليكم ' + c.who + '،' : 'Hello ' + c.who + ',', '', W[1]].concat(lines, [(ar ? 'المطلوب: ' : 'Total: ') + total, ''], c.soon.length ? [ar ? 'ولم يحن موعد ما يلي بعد، وهو غير محسوب في المطلوب أعلاه:' : 'Not due yet, and not counted in the total above:'].concat(c.soon.map(line), ['']) : [], [W[2], '', W[3], me || (ar ? 'فريق الحسابات' : 'Accounts team')]).join('\n');
    return sent(voice, until, [W[0], body], c);
  }
  function sent(voice, until, m, c) { return { voice: voice, by: until, subject: m[0], body: m[1], mail: c.email ? 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(m[0]) + '&body=' + encodeURIComponent(m[1]) : null, whatsapp: c.phone ? 'https://wa.me/' + c.phone + '?text=' + encodeURIComponent(m[1]) : null }; }
  /** The message when nothing late is left to ask for: what falls due in the next days, by its day. */
  function ahead(c, ar, lang, line, me) {
    var l = c.ask.filter(function (i) { return i.late <= 0; }), one = l.length === 1, held = c.credits > 0 ? money(c.credits, c.cur, lang) : '', covers = c.ask.length > l.length, day = said(l.reduce(function (d, i) { return i.due < d ? i.due : d; }, l[0].due), lang);
    return [ar ? (one ? (l[0].num ? 'تذكير بموعد قريب: الفاتورة ' + l[0].num + ' تستحق يوم ' : 'تذكير بموعد قريب: يوم ') + day : 'تذكير بمواعيد قريبة، أولها يوم ' + day) : one ? 'A date coming up: ' + (l[0].num ? 'invoice ' + l[0].num + ' is due on ' : '') + day : 'Dates coming up, the first on ' + day,
      [ar ? 'السلام عليكم ' + c.who + '،' : 'Hello ' + c.who + ',', '', ar ? 'هذا تذكير ودي ' + (one ? 'بموعد قريب:' : 'بمواعيد قريبة:') : 'A friendly note about ' + (one ? 'a date' : 'dates') + ' coming up:'].concat(l.map(function (i) { return line(Object.assign({}, i, { state: 'open' })); }), held ? [ar ? '• ولكم لدينا رصيد ' + held + (covers ? '، وهو يغطي ما فات موعده' : '') : '• You have a credit of ' + held + ' with us' + (covers ? ', which covers what was past its day' : '')] : [], ['', ar ? 'إن كان في ' + (one ? 'الفاتورة' : 'الفواتير') + ' ما يحتاج تصحيحاً فأخبرونا قبل الموعد.' : 'If anything on ' + (one ? 'it' : 'them') + ' needs correcting, tell us before the day.', '', ar ? 'شاكرين تعاونكم،' : 'Thank you,', me || (ar ? 'فريق الحسابات' : 'Accounts team')]).join('\n')];
  }
  function daysAr(n) { return n === 1 ? 'يوماً واحداً' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوماً'; }

  // ── the next file ──
  /** Gives each confirmed line an id that the next file can be matched on: the customer and the invoice number, or the customer, day and amount without one. */
  function identify(items) { var n = {}; return items.map(function (i) { var k = i.key + '|' + i.cur + '|' + (i.num ? 'n:' + i.num.toLowerCase().replace(/\s+/g, '') : 'd:' + (i.due || '') + ':' + i.v); n[k] = (n[k] || 0) + 1; return Object.assign({}, i, { base: k, id: k + (n[k] > 1 ? '#' + n[k] : '') }); }); }
  /** Part payments repeat one invoice number, so a part is matched to itself in the last file by its day and amount, then its day, then its amount; only what is left goes by order. */
  function align(ledger, items) {
    var was = {}, now = {}, to = {}; ledger.items.forEach(function (o) { (was[o.base] = was[o.base] || []).push(o); }); items.forEach(function (i) { (now[i.base] = now[i.base] || []).push(i); });
    Object.keys(now).forEach(function (k) {
      var a = (was[k] || []).slice(), b = now[k].slice(), used = {}; if (k === 'undefined' || !a.length || (a.length < 2 && b.length < 2)) return;
      [function (x, y) { return x.due === y.due && cents(x.v) === cents(y.v); }, function (x, y) { return x.due === y.due; }, function (x, y) { return cents(x.v) === cents(y.v); }, function () { return true; }].forEach(function (fits) { b = b.filter(function (y) { for (var j = 0; j < a.length; j++) if (fits(a[j], y)) { to[y.id] = a[j].id; used[a[j].id] = 1; a.splice(j, 1); return false; } return true; }); });
      a.forEach(function (o) { used[o.id] = 1; }); b.forEach(function (y) { var m = 1, id = k; while (used[id]) id = k + '#' + ++m; used[id] = 1; to[y.id] = id; });
    });
    return items.map(function (i) { return to[i.id] && to[i.id] !== i.id ? Object.assign({}, i, { id: to[i.id] }) : i; });
  }
  // ── who is who from one month to the next ──
  // The record keeps every customer it has met (ledger.people): the name, what tells them from another of the same name, and their invoices. A new file's lines are
  // placed with them by that record, not by what happens to be in the file: a customer who paid and left, or came back, keeps their key and their label.
  function tail(i) { return i.num ? 'n:' + i.num.toLowerCase().replace(/\s+/g, '') : 'd:' + i.due + ':' + i.v; }
  function nameKey(k) { return k.split('#')[0]; }
  function learn(p, i) { Object.keys(i.tags || {}).forEach(function (h) { p.tags[h] = p.tags[h] || {}; if (!p.tags[h][i.tags[h].k]) p.tags[h][i.tags[h].k] = i.tags[h].t; }); p.nums[i.cur + '|' + tail(i)] = i.due || ''; return p; }
  function person(key, i) { return { key: key, who: i.who, mark: i.mark || '', tags: {}, nums: {} }; }
  /** Everyone the record has met, with what this ledger's lines add. */
  function people(ledger) {
    var out = {}, old = ledger.people || {}; Object.keys(old).forEach(function (k) { var p = old[k], t = {}; Object.keys(p.tags).forEach(function (h) { t[h] = Object.assign({}, p.tags[h]); }); out[k] = Object.assign({}, p, { tags: t, nums: Object.assign({}, p.nums) }); });
    ledger.items.forEach(function (i) { learn(out[i.key] = out[i.key] || person(i.key, i), i); if (i.mark && !out[i.key].mark) out[i.key].mark = i.mark; }); return out;
  }
  /** A record kept before a name's marks counted (R.loose) moves to the keys that tell them apart (R.keyOf): lines that stood under one key because their names differ by a mark
      alone part again, each with its own payments, promises and reminders' lines. A reminder sent to the joined name stays with the name the record shows. Once only. */
  function rekey(ledger, R) {
    if (ledger.keys === 2) return ledger; var move = function (key, who) { return who && nameKey(key) === R.loose(who) ? R.keyOf(who) + key.slice(nameKey(key).length) : key; }, old = ledger.people || {}, first = {}, ids = {}, torn = {}, n = {};
    Object.keys(old).forEach(function (k) { first[k] = move(k, old[k].who); }); ledger.items.forEach(function (i) { if (first[i.key] === undefined) first[i.key] = move(i.key, i.who); });
    var items = ledger.items.map(function (i) { var key = move(i.key, i.who); if (key === i.key && first[i.key] !== undefined && nameKey(i.key) !== R.loose(i.who || '')) key = first[i.key]; if (key === i.key || i.base === undefined) return i; torn[i.base] = 1; var base = key + i.base.slice(i.key.length); torn[base] = 1; return Object.assign({}, i, { key: key, base: base, from: i.key }); });
    items = items.map(function (i) { if (!torn[i.base]) return i; var m = n[i.base] = (n[i.base] || 0) + 1, id = i.base + (m > 1 ? '#' + m : ''), o = Object.assign({}, i, { id: id }); ids[i.id] = id; delete o.from; return o; });
    var people = {}; Object.keys(old).forEach(function (k) { var to = first[k], p = Object.assign({}, old[k], { key: to, nums: Object.assign({}, old[k].nums) }); ledger.items.forEach(function (i, x) { if (i.key === k && items[x].key !== to) delete p.nums[i.cur + '|' + tail(i)]; }); people[to] = p; });
    var alias = {}; Object.keys(ledger.alias || {}).forEach(function (a) { alias[a] = first[ledger.alias[a]] || ledger.alias[a]; });
    var events = ledger.events.map(function (e) { if (e.id !== undefined && ids[e.id] !== undefined) return Object.assign({}, e, { id: ids[e.id] }); if (e.group === undefined) return e; var g = e.group.split('|'), k = g.slice(0, -1).join('|'); return first[k] !== undefined && first[k] !== k ? Object.assign({}, e, { group: first[k] + '|' + g[g.length - 1] }) : e; });
    return Object.assign({}, ledger, { items: items, events: events, alias: ledger.alias && alias, keys: 2 }, ledger.people ? { people: people } : {});
  }
  var CODED = /(^| )(code|id|ids|vat|tax|cr|كود|رمز|معرف|هويه|الهويه|الضريبي|السجل)( |$)/;
  /** 'yes': the same customer by a detail the person said tells customers apart, by a code, or because nothing differs; 'no': such a told detail differs; 'maybe': another detail differs; '': nothing to go by. */
  function alike(a, b, split, flat) {
    var same = 0, code = 0, sure = 0, no = 0, off = 0; Object.keys(a).forEach(function (h) { if (!b[h] || flat.indexOf(h) >= 0) return; var one = Object.keys(a[h]).some(function (v) { return b[h][v] !== undefined; }), told = split.indexOf(h) >= 0; if (one) { same++; if (told) sure++; if (CODED.test(h)) code++; } else if (told) no++; else off++; });
    var codes = function (o, other) { return Object.keys(o).filter(function (h) { return !other[h] && flat.indexOf(h) < 0; }).reduce(function (l, h) { return l.concat(Object.keys(o[h]).filter(function (v) { return /\d/.test(v); })); }, []); }, theirs = codes(b, a);
    return no ? 'no' : sure || code ? 'yes' : off ? 'maybe' : same || codes(a, b).some(function (v) { return theirs.indexOf(v) >= 0; }) ? 'yes' : ''; // the last: the same code under a column that was renamed
  }
  /** Places a file's lines (and the ones it shows as paid) with the customers on record. asks: what only the person can say, {id, now, was: [customer], nums}, one to a new customer;
      ans.alias = {id: key} for a yes, ans.no = {'id|key': 1} for a no. near(a, b): two spellings that may be one name. */
  function place(ledger, items, settled, near, ans, split, flat) {
    var force = {}, p, trips; for (var n = 0; n <= items.length; n++) { p = put(ledger, items, settled, near, ans, split, flat, force); var first = p.asks.filter(function (q) { return q.lines.some(function (i) { return force[i.row]; }); }); if (first.length) p.asks = first; /* one of them can bring back a customer that the other questions offer */ trips = p.asks.length ? [] : guard(ledger, p); if (!trips.length) break; trips.forEach(function (t) { force[t.row] = t.names; }); } return p;
  }
  /** Looks at the outcome only, never at how it was reached. Among customers who share a name: a line on record that is missing from the file while a line with its number and amount stands under another of them,
      or a line that names none of them and is neither answered for nor the very line the record has. Each such line becomes a question, and no figure is shown before its answer. */
  function guard(ledger, p) {
    if (!ledger.items.length && !ledger.people) return []; var by = {}, out = [], own = {}; Object.keys(p.people).forEach(function (k) { (by[nameKey(k)] = by[nameKey(k)] || []).push(k); });
    var many = function (i) { return by[nameKey(i.key)].length > 1; }; if (!p.items.some(many)) return [];
    var c = compare(ledger, p.items, '2000-01-01', p.settled), gone = {}, sum = function (i, v) { return nameKey(i.key) + '|' + i.cur + '|' + tail(i) + '|' + cents(v); }, trip = function (i, also) { if (!own[i.row]) { own[i.row] = 1; out.push({ row: i.row, names: [nameKey(i.key)].concat(also || []) }); } };
    c.gone.forEach(function (o) { [o.v, o.open].forEach(function (v) { (gone[sum(o, v)] = gone[sum(o, v)] || []).push(o.key); }); }); var was = {}; ledger.items.forEach(function (o) { was[o.id] = o; });
    var owners = {}; Object.keys(p.people).forEach(function (k) { Object.keys(p.people[k].nums).forEach(function (n) { (owners[nameKey(k) + '|' + n] = owners[nameKey(k) + '|' + n] || []).push(k); }); });
    align(ledger, p.items).forEach(function (i) {
      if (i.row === undefined || p.told[i.row] || !many(i)) return; var o = was[i.id], same = o && o.due === i.due && [o.v, paidOff(ledger, o)].some(function (v) { return cents(v) === cents(i.v); });
      if (!(o && cents(o.v) === cents(i.v)) && (gone[sum(i, i.v)] || []).some(function (k) { return k !== i.key; })) return trip(i);
      if (p.vague[i.row] && !(same && owners[nameKey(i.key) + '|' + i.cur + '|' + tail(i)].length === 1)) trip(i);
    });
    return out;
  }
  function paidOff(ledger, o) { return back(ledger.events.reduce(function (n, e) { return e.id === o.id && e.type === 'paid' ? n - cents(e.amount) : n; }, cents(o.v))); }
  function put(ledger, items, settled, near, ans, split, flat, force) {
    var known = people(ledger), keys = Object.keys(known), alias = (ans && ans.alias) || {}, no = (ans && ans.no) || {}, groups = {}, asks = [], taken = {}, to = {}, bare = function (id) { return id.indexOf('#?') > 0; };
    // a line that names none of the customers of its name is asked about by itself: two that carry one number are told apart by their day and amount
    var plain = function (i) { return !Object.keys(i.tags || {}).some(function (h) { return flat.indexOf(h) < 0; }); }, loneOf = {}, lone = function (i) { return '#?' + (loneOf[i.row] || tail(i)); };
    var onRecord = {}; ledger.items.forEach(function (x) { var k = x.key + '|' + x.cur + '|' + tail(x); (onRecord[k] = onRecord[k] || []).push(x); });
    // the very same line: its number, day and amount. A number alone, or with its day, is no proof: another customer of the name can have an invoice with that number
    var sameLine = function (key, i) { return (onRecord[key + '|' + i.cur + '|' + tail(i)] || []).filter(function (x) { return x.due === i.due && i.v !== undefined && [x.v, paidOff(ledger, x)].some(function (v) { return cents(v) === cents(i.v); }); }); };
    var refused = function (id) { return !alias[id] && Object.keys(no).some(function (x) { return x.indexOf(id + '|') === 0; }); }, twin = {}, twinKey = function (i) { return nameKey(i.key) + '|' + i.cur + '|' + tail(i) + '|' + (i.due || '') + '|' + i.v; };
    (function () { var l = {}, seen = {}; items.concat(settled || []).forEach(function (i) { if (i.row === undefined) return; twin[twinKey(i)] = (twin[twinKey(i)] || 0) + 1; var k = nameKey(i.key) + '|' + i.cur + '|' + tail(i); (l[k] = l[k] || []).push(i); }); Object.keys(l).forEach(function (k) { if (l[k].length > 1) l[k].forEach(function (i) { var t = tail(i) + '~' + (i.due || '') + '~' + (i.v === undefined ? '' : i.v), n = seen[k + t] = (seen[k + t] || 0) + 1; loneOf[i.row] = t + (n > 1 ? '~' + n : ''); }); }); })();
    // a paid line that doesn't say whose it is asks nothing: it goes with its invoice on record, or stays out of who is who
    var home = function (i) { var n = i.cur + '|' + tail(i), l = keys.filter(function (k) { return nameKey(k) === nameKey(i.key) && known[k].nums[n] !== undefined; }); return l.length === 1 && !loneOf[i.row] && sameLine(l[0], i).length ? Object.assign({}, i, { at: l[0] }) : null; }; settled = (settled || []).map(function (i) { return i.loose ? home(i) : i; }).filter(Boolean);
    split = (ledger.split || []).concat(split || []); flat = (ledger.flat || []).concat(flat || []).filter(function (h) { return split.indexOf(h) < 0; });
    var shared = {}; keys.forEach(function (k) { shared[nameKey(k)] = (shared[nameKey(k)] || 0) + 1; }); // a line without its detail, under a name that several customers share, is placed by itself
    var lines = items.concat(settled.filter(function (i) { return !i.at; })), twins = {}; lines.forEach(function (i) { var id = i.key.indexOf('#') < 0 ? split.reduce(function (k, h, n) { return split.indexOf(h) === n && i.tags && i.tags[h] ? k + '#' + i.tags[h].k : k; }, i.key) : i.key; if (id !== i.key) { twins[i.key] = twins[i.key] || {}; learn(twins[i.key][id] = twins[i.key][id] || person(id, i), i); } }); // the reader took these lines for one customer
    var idOf = function (i) { if (i.key.indexOf('#') >= 0) return i.key; var id = split.reduce(function (k, h, n) { return split.indexOf(h) === n && i.tags && i.tags[h] ? k + '#' + i.tags[h].k : k; }, i.key); if (id !== i.key) return id; if (shared[id] > 1 && !Object.keys(i.tags || {}).some(function (h) { return flat.indexOf(h) < 0; })) return id + lone(i); if (!split.length) return id; var kin = Object.keys(twins[id] || {}), others = keys.filter(function (k) { return nameKey(k) === id && kin.length === 1 && alike(twins[id][kin[0]].tags, known[k].tags, split, flat) === 'no'; }); return kin.length === 1 && !others.length ? kin[0] : kin.length ? id + lone(i) : id; };
    // a line on record that came without its detail, beside new lines of that name with a detail nobody on record has: two customers, until the person says otherwise
    var strange = {}; (function () { var by = {}; lines.forEach(function (i) { if (idOf(i) === i.key) (by[i.key] = by[i.key] || []).push(i); }); Object.keys(by).forEach(function (n) { if (n.indexOf('#') >= 0) return; var l = keys.map(function (k) { return known[k]; }).filter(function (o) { return nameKey(o.key) === nameKey(n); }); if (!l.length) return; var had = function (i) { return l.some(function (o) { return sameLine(o.key, i).length > 0; }); }, odd = function (i) { return !had(i) && Object.keys(i.tags || {}).filter(function (h) { return flat.indexOf(h) < 0 && l.every(function (o) { return o.tags[h] && !o.tags[h][i.tags[h].k]; }); })[0]; };
      if (by[n].some(function (i) { return !odd(i); })) by[n].forEach(function (i) { var h = odd(i); if (h) strange[i.row === undefined ? i.key + '|' + i.cur + '|' + tail(i) : i.row] = i.key + '#+' + i.tags[h].k; else if (!had(i) && by[n].some(odd)) strange[i.row === undefined ? i.key + '|' + i.cur + '|' + tail(i) : i.row] = i.key + lone(i); }); }); })();
    var plainId = idOf; idOf = function (i) { if (force[i.row] && (plain(i) || !refused(nameKey(i.key) + lone(i)))) return nameKey(i.key) + lone(i); return strange[i.row === undefined ? i.key + '|' + i.cur + '|' + tail(i) : i.row] || plainId(i); };
    settled = settled.map(function (i) { return !i.at && bare(idOf(i)) ? home(Object.assign({}, i, { key: nameKey(i.key) })) : i; }).filter(Boolean);
    var byInvoice = function (g, list) { return list.filter(function (o) { return (g.lines || []).some(function (i) { var n = sameLine(o.key, i).length, k = twinKey(i); return n > 0 && (twin[k] <= n || g.lines.filter(function (x) { return twinKey(x) === k; }).length === twin[k]); }); }); }, into = function (g, i) { learn(g, i); (g.lines = g.lines || []).push(i); return g; };
    items.forEach(function (i) { var id = idOf(i), g = groups[id] = groups[id] || person(id, i); g.name = i.key; into(g, i); g.n = (g.n || 0) + 1; });
    var closedId = settled.map(function (i) { if (i.at) return null; // a paid line never lends its details to a customer still in the list who differs from it
      var id = idOf(i), one = into(person(id, i), i), on = byInvoice(one, keys.map(function (k) { return known[k]; }).filter(function (o) { return nameKey(o.key) === nameKey(id); })), differs = function (x) { return groups[x] && [one].concat(on.length === 1 ? on : []).some(function (o) { return /^(no|maybe)$/.test(alike(groups[x].tags, o.tags, split, flat)); }); }, n = 1, at = id; while (differs(at)) at = id + '#~' + ++n; var g = groups[at] = groups[at] || person(at, i); g.name = i.key; into(g, i); return at; });
    var ids = Object.keys(groups).sort(function (a, b) { return bare(a) - bare(b) || byInvoice(groups[b], keys.map(function (k) { return known[k]; })).length - byInvoice(groups[a], keys.map(function (k) { return known[k]; })).length; });
    // a detail that changes while the invoice and its customer stay the same is not about the customer
    ids.forEach(function (id) { var g = groups[id], l = byInvoice(g, keys.map(function (k) { return known[k]; }).filter(function (o) { return nameKey(o.key) === nameKey(id); })); if (alias[id] && known[alias[id]]) l = [known[alias[id]]]; if (l.length !== 1) return; Object.keys(g.tags).forEach(function (h) { if (l[0].tags[h] && split.indexOf(h) < 0 && flat.indexOf(h) < 0 && !CODED.test(h) && !Object.keys(g.tags[h]).some(function (v) { return l[0].tags[h][v] !== undefined; })) flat.push(h); }); });
    // the one line on record that a line without a detail may claim: its number belongs to one customer of that name on record, stands once in the file, and the day and amount are the same
    var names = function (id) { return ((lineOf[id] && force[lineOf[id][0].row]) || []).concat(nameKey(id)); }, lineOf = {}, claimed = {}; items.forEach(function (i) { var id = idOf(i); (lineOf[id] = lineOf[id] || []).push(i); });
    var claim = function (key, i, any) { var o = (onRecord[key + '|' + i.cur + '|' + tail(i)] || []).filter(function (x) { return !claimed[x.id] && (any || sameLine(key, i).indexOf(x) >= 0); })[0]; if (o) claimed[o.id] = 1; return Boolean(o); };
    var swept = false, sweep = function () { if (swept) return; swept = true; var rest = []; ids.forEach(function (id) { if (!bare(id) && to[id]) (lineOf[id] || []).forEach(function (i) { if (!claim(to[id], i)) rest.push([to[id], i]); }); }); rest.forEach(function (x) { claim(x[0], x[1], true); }); }; // the lines that say whose they are claim theirs first
    var exact = function (id) { var i = lineOf[id][0]; if (loneOf[i.row]) return null; var n = i.cur + '|' + tail(i), who = keys.filter(function (k) { return nameKey(k) === nameKey(id) && known[k].nums[n] !== undefined; }); if (who.length !== 1 || ids.some(function (x) { return !bare(x) && nameKey(x) === nameKey(id) && to[x] !== who[0] && groups[x].nums[n] !== undefined; })) return null; return claim(who[0], i) ? who[0] : null; };
    ids.forEach(function (id) {
      if (bare(id) && lineOf[id]) { // a line by itself: what the person said of it, the very line on record, or a question
        sweep(); var put1 = function (k) { to[id] = k; Object.assign(known[k].nums, groups[id].nums); }, of = null; if (alias[id] && known[alias[id]]) { put1(alias[id]); return; }
        of = keys.filter(function (k) { return names(id).indexOf(nameKey(k)) >= 0; }).map(function (k) { return known[k]; }); var k = force[lineOf[id][0].row] ? null : exact(id); if (k) { put1(k); return; }
        of = of.filter(function (o) { return !no[id + '|' + o.key]; }); if (of.length || (force[lineOf[id][0].row] && !Object.keys(no).some(function (x) { return x.indexOf(id + '|') === 0; }))) asks.push({ id: id, now: groups[id], was: of, nums: []}); return;
      }
      var g = groups[id], said = alias[id] && known[alias[id]], fit = function (o) { return alike(g.tags, o.tags, split, flat); }, open = function (o) { return !no[id + '|' + o.key]; };
      var is = function (o) { to[id] = o.key; Object.keys(g.tags).forEach(function (h) { o.tags[h] = Object.assign({}, o.tags[h], g.tags[h]); }); }; // what these lines tell of the customer counts for the next lines too
      if (said && fit(said) !== 'no') { is(said); return; }
      var mine = keys.map(function (k) { return known[k]; }).filter(function (o) { return nameKey(o.key) === nameKey(id) && open(o) && fit(o) !== 'no' && !(/#~(#|$)/.test(id) && split.some(function (h) { return o.tags[h] && !g.tags[h]; })); });
      if (mine.length) {
        var sure = mine.filter(function (o) { return fit(o) === 'yes'; }), same = byInvoice(g, mine); if (sure.length > 1 && byInvoice(g, sure).length === 1) sure = byInvoice(g, sure);
        if (sure.length === 1) { is(sure[0]); return; } if (same.length === 1) { is(same[0]); return; }
        var all = keys.filter(function (k) { return nameKey(k) === nameKey(id); }).length; if (all === 1 && !bare(id) && ids.filter(function (x) { return nameKey(x) === nameKey(id); }).length === 1 && fit(mine[0]) === '' && !Object.keys(no).some(function (k) { return k.indexOf(id + '|') === 0; })) { is(mine[0]); return; }
        asks.push({ id: id, now: g, was: mine, nums: [] }); return;
      }
      if (keys.some(function (k) { return nameKey(k) === nameKey(id); })) return; // another customer of a name on record, told apart by a detail or by the person
    });
    var here = {}; Object.keys(to).forEach(function (id) { here[to[id]] = 1; }); items.forEach(function (i) { here['line|' + (to[idOf(i)] || '') + '|' + i.cur + '|' + tail(i)] = 1; });
    ids.forEach(function (id) { // lines of one new spelling go together, unless a detail says otherwise
      if (to[id]) return; var g = groups[id], kin = ids.filter(function (x) { return x !== id && to[x] && groups[x].name === g.name && nameKey(to[x]) !== nameKey(id); }).map(function (x) { return to[x]; }).filter(function (k, n, l) { return l.indexOf(k) === n; }); if (kin.length === 1 && /^(yes|)$/.test(alike(g.tags, known[kin[0]].tags, split, flat))) to[id] = kin[0];
    });
    ids.forEach(function (id) { // a name the record doesn't have: the same invoice, or a close spelling of a customer who is not in the file
      if (to[id] || asks.some(function (q) { return q.id === id; }) || keys.some(function (k) { return nameKey(k) === nameKey(id); })) return; var g = groups[id]; if (asks.some(function (q) { return groups[q.id].name === g.name; })) return;
      var best = keys.map(function (k) { return known[k]; }).filter(function (o) { return !no[id + '|' + o.key] && alike(g.tags, o.tags, split, flat) !== 'no'; }).map(function (o) { var l = ledger.items.filter(function (x) { return x.key === o.key && !x.credit; }), nums = l.filter(function (x) { return g.nums[x.cur + '|' + tail(x)] === (x.due || '') && !here['line|' + o.key + '|' + x.cur + '|' + tail(x)]; }); return { o: o, nums: nums, fit: alike(g.tags, o.tags, split, flat) === 'yes', near: !here[o.key] && near(o.who, g.who) }; }).filter(function (p) { return p.nums.length || p.near; }).sort(function (a, b) { return b.nums.length - a.nums.length || (b.fit ? 1 : 0) - (a.fit ? 1 : 0) || (b.near ? 1 : 0) - (a.near ? 1 : 0); })[0];
      if (!best || (!best.nums.length && taken[best.o.key])) return; taken[best.o.key] = 1; asks.push({ id: id, now: g, was: [best.o], nums: best.nums.map(function (x) { return x.num; }).filter(Boolean) });
    });
    // whoever is new gets a key of their own, then the labels: kept once given, and given to every customer of a shared name
    // new lines of one name where one only lacks a detail the other has are one new customer
    var fresh = ids.filter(function (id) { return !to[id] && !bare(id) && !asks.some(function (q) { return q.id === id; }); }).sort(function (a, b) { return Object.keys(groups[b].tags).length - Object.keys(groups[a].tags).length; }), join = {};
    fresh.forEach(function (id, n) { var l = fresh.slice(0, n).filter(function (x) { return !join[x] && groups[x].name === groups[id].name && alike(groups[id].tags, groups[x].tags, split, flat) === 'yes'; }); if (l.length === 1) { join[id] = l[0]; Object.keys(groups[id].tags).forEach(function (h) { groups[l[0]].tags[h] = Object.assign({}, groups[id].tags[h], groups[l[0]].tags[h]); }); } });
    var used = {}; keys.forEach(function (k) { used[k] = 1; }); ids.sort(function (a, b) { return bare(a) - bare(b) || (join[a] ? 1 : 0) - (join[b] ? 1 : 0) || (alias[a] ? 1 : 0) - (alias[b] ? 1 : 0); }).forEach(function (id) { if (to[id]) return; if (join[id]) { to[id] = to[join[id]]; return; }
      if (bare(id) && alias[id] && used[alias[id]]) { to[id] = alias[id]; asks = asks.filter(function (q) { return q.id !== id; }); return; } var k = (bare(id) ? [id] : [groups[id].name, id]).filter(function (x) { return !used[x]; })[0], n = 1; while (!k) { if (!used[id + '#' + ++n]) k = id + '#' + n; } used[k] = 1; to[id] = k; });
    var all = Object.assign({}, known); ids.forEach(function (id) { var g = groups[id]; delete g.lines; var p = all[to[id]] = known[to[id]] || (used[to[id]] === 2 && all[to[id]]) || Object.assign(g, { key: to[id] }); used[to[id]] = 2; if (p !== g) { if (!bare(id)) Object.keys(g.tags).forEach(function (h) { p.tags[h] = Object.assign({}, p.tags[h], g.tags[h]); }); Object.assign(p.nums, g.nums); if (!p.mark && g.mark) p.mark = g.mark; } }); label(all, split, flat);
    var put = function (i, id) { var p = all[to[id]]; return Object.assign({}, i, { key: p.key, who: p.who, mark: p.mark }); }; asks.forEach(function (q) { q.now = all[to[q.id]]; if (bare(q.id)) q.was = q.was.concat(ids.filter(function (x) { return !(bare(x) && asks.some(function (o) { return o.id === x; })) && !known[to[x]] && names(q.id).indexOf(nameKey(x)) >= 0 && !no[q.id + '|' + to[x]]; }).map(function (x) { return all[to[x]]; }).filter(function (o, n, l) { return l.indexOf(o) === n; })); });
    // two customers whose labels read the same are told by the column as well
    asks.forEach(function (q) { var o = q.was[0]; if (q.was.length > 1 || (o.mark || '') !== (q.now.mark || '') || nameKey(o.key) !== nameKey(q.now.key)) return; var full = function (p, l) { return Object.assign({}, p, { mark: Object.keys(p.tags).map(function (h) { return h + ': ' + Object.keys(p.tags[h]).map(function (v) { return p.tags[h][v]; }).join('، '); }).join('، ') || l.slice(0, 2).map(function (i) { return (i.num ? i.num + ' ' : '') + i.v; }).join('، ') }); }; q.now = full(q.now, lineOf[q.id] || []); q.was = [full(o, ledger.items.filter(function (i) { return i.key === o.key; }))]; });
    // the lines each question is about, and what the record holds under the same number for each customer offered
    asks.forEach(function (q) { q.alone = bare(q.id); q.lines = lineOf[q.id] || []; q.has = q.was.map(function (o) { return q.lines.reduce(function (l, i) { return l.concat(onRecord[o.key + '|' + i.cur + '|' + tail(i)] || []); }, []); }); });
    var told = {}, vague = {}, of = {}; Object.keys(all).forEach(function (k) { (of[nameKey(k)] = of[nameKey(k)] || []).push(all[k]); });
    items.forEach(function (i) { var id = idOf(i), l = of[nameKey(to[id])]; if (i.row === undefined || l.length < 2) return; if (asks.some(function (q) { return q.id === id; }) || (force[i.row] && refused(nameKey(i.key) + lone(i))) || ((bare(id) || lineOf[id].length === 1) && (alias[id] || Object.keys(no).some(function (x) { return x.indexOf(id + '|') === 0; })))) told[i.row] = 1; else if (i.key.indexOf('#') < 0 && (plain(i) || l.filter(function (o) { return alike(learn(person('', i), i).tags, o.tags, split, flat) === 'yes'; }).length > 1)) vague[i.row] = 1; });
    return { told: told, vague: vague, items: identify(items.map(function (i) { return put(i, idOf(i)); })), settled: settled.map(function (i, n) { if (!i.at) return put(i, closedId[n]); var p = all[i.at]; return Object.assign({}, i, { key: p.key, who: p.who, mark: p.mark }); }), asks: asks, people: all, split: split.filter(function (h, n) { return split.indexOf(h) === n; }), flat: flat };
  }
  /** Two customers of one name are shown with the detail that tells them apart. */
  function label(all, split, flat) {
    var by = {}; Object.keys(all).forEach(function (k) { var n = nameKey(k); (by[n] = by[n] || []).push(all[k]); });
    Object.keys(by).forEach(function (n) { var l = by[n]; if (l.length < 2) return; var heads = split.concat(Object.keys(l.reduce(function (o, p) { return Object.assign(o, p.tags); }, {}))).filter(function (h) { return flat.indexOf(h) < 0; }), value = function (p, h) { return Object.keys(p.tags[h] || {}).sort().join(); }, h = heads.filter(function (x) { var seen = {}; return l.every(function (p) { var v = value(p, x); if (!v || seen[v]) return false; seen[v] = 1; return true; }); })[0] || heads.filter(function (x) { return l.some(function (p) { return value(p, x) !== value(l[0], x); }); })[0];
      l.forEach(function (p) { if (!p.mark && h && p.tags[h]) p.mark = Object.keys(p.tags[h]).map(function (v) { return p.tags[h][v]; }).slice(0, 2).join('، '); });
      var bare = l.filter(function (p) { return !p.mark; }); if (bare.length > 1) bare.forEach(function (p) { var m = Object.keys(p.nums).filter(function (x) { return x.split('|')[1].slice(0, 2) === 'n:'; })[0]; if (m) p.mark = m.split('|')[1].slice(2).toUpperCase(); }); }); // nothing else to tell them by: their first invoice
  }

  /** What changed since the last file, before anything is taken: {added, same, less, more, moved, gone, kept, settled}. `settled` are lines the new file itself shows as paid or closed. `kept` are payments the person recorded that the
      new file does not show yet. */
  function compare(ledger, items, day, closed) {
    items = align(ledger, items);
    var old = {}, now = {}, out = { added: [], same: [], less: [], more: [], moved: [], gone: [], kept: [], settled: [] }, st = {}; state(ledger, day).forEach(function (i) { st[i.id] = i; }); ledger.items.forEach(function (i) { old[i.id] = i; });
    items.forEach(function (i) { now[i.id] = 1; var o = old[i.id]; if (!o) { out.added.push(i); return; } var d = cents(i.v) - cents(o.v), p = cents(st[i.id].paid); if (p && !i.credit) { if (cents(i.v) !== cents(o.v) - p) out.kept.push({ item: i, was: o.v, paid: back(p), file: i.v }); else out.same.push(i); } else (d < 0 ? out.less : d > 0 ? out.more : out.same).push(d ? { item: i, was: o.v, now: i.v } : i); if (o.due !== i.due) out.moved.push({ item: i, was: o.due, now: i.due }); });
    ledger.items.forEach(function (o) { if (!now[o.id]) out.gone.push(Object.assign({}, st[o.id])); });
    var left = (closed || []).slice(); if (left.length) out.gone = out.gone.filter(function (o) { var fits = left.filter(function (s) { return s.key === o.key && s.cur === o.cur && (o.num ? s.num && s.num.toLowerCase().replace(/\s+/g, '') === o.num.toLowerCase().replace(/\s+/g, '') : !s.num && s.due && s.due === o.due); }), s = fits.filter(function (s) { return s.due === o.due; })[0] || (fits.length && out.gone.filter(function (x) { return x.base === o.base; }).length <= fits.length ? fits[0] : null); if (!s) return true; left.splice(left.indexOf(s), 1); out.settled.push(Object.assign({}, o, { off: s.off })); return false; });
    return out;
  }
  /** An answer about one line of one file is not kept for the next file, where the same number can be another customer's. */
  function lasting(o) { return o && Object.keys(o).reduce(function (n, k) { if (k.indexOf('#?') < 0) n[k] = o[k]; return n; }, {}); }
  /** Takes the new file. ans.settled: what the file itself closed. ans.gone: {id: 'paid' | 'keep' | 'drop'}, ans.kept: {id: 'mine' | 'file'}. A payment the file now shows is not taken off twice. */
  function take(ledger, items, day, ans) {
    items = align(ledger, items); var c = compare(ledger, items, day, (ans || {}).settled), drop = {}, extra = [], ev = ledger.events.slice(); ans = ans || {}; var gone = ans.gone || {}, kept = ans.kept || {}; c.settled.forEach(function (o) { gone = Object.assign({}, gone); gone[o.id] = o.off || o.state === 'paid' ? 'drop' : 'paid'; });
    c.gone.concat(c.settled).forEach(function (o) { var a = gone[o.id] || 'keep'; if (a === 'keep') extra.push(ledger.items.filter(function (x) { return x.id === o.id; })[0]); else if (a === 'paid') { if (!o.credit && o.open > 0) { extra.push(ledger.items.filter(function (x) { return x.id === o.id; })[0]); ev.push({ type: 'paid', id: o.id, amount: o.open, date: day, by: 'file' }); } } else drop[o.id] = 1; });
    var clash = {}; c.kept.forEach(function (k) { clash[k.item.id] = kept[k.item.id] || 'mine'; });
    items.forEach(function (i) { var had = ledger.items.some(function (o) { return o.id === i.id; }); if (had && clash[i.id] !== 'mine') ev = ev.filter(function (e) { return !(e.id === i.id && e.type === 'paid'); }); }); // the file's own figure already carries it
    var named = ans.people || {}, stay = items.concat(extra).filter(function (i) { return !drop[i.id]; }).map(function (i) { var p = named[i.key]; return p && (p.mark !== (i.mark || '') || p.who !== i.who) ? Object.assign({}, i, { mark: p.mark, who: p.who }) : i; });
    return { items: stay, events: ev.filter(function (e) { return !e.id || !drop[e.id]; }), imports: (ledger.imports || []).concat({ date: day, n: items.length }), alias: lasting(ans.alias || ledger.alias), no: lasting(ans.no || ledger.no), people: ans.people || people(ledger), split: ans.split || ledger.split, flat: ans.flat || ledger.flat, keys: ledger.keys };
  }
  /** Lines whose status in the file says they are on hold or disputed are counted and never reminded; when the file stops saying so, the hold it brought ends. */
  function hold(ledger, day) { var ev = ledger.events.slice(); ledger.items.forEach(function (i) { var last = ev.filter(function (e) { return e.id === i.id && e.type === 'dispute'; }).pop(), on = last && !last.over; if (i.hold && !on) ev.push({ type: 'dispute', id: i.id, date: day, by: 'file' }); else if (!i.hold && on && last.by === 'file') ev.push({ type: 'dispute', id: i.id, over: true, date: day, by: 'file' }); }); return Object.assign({}, ledger, { events: ev }); }
  var api = { guard: guard, hold: hold, place: place, people: people, FROM: FROM, EVERY: EVERY, BUCKETS: BUCKETS, state: state, customers: customers, today: today, letter: letter, identify: identify, compare: compare, take: take, addDays: addDays, between: between, workday: workday, money: money, daysAr: daysAr, empty: function () { return { items: [], events: [], imports: [], keys: 2 }; }, rekey: rekey };
  root.CollectPlan = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
