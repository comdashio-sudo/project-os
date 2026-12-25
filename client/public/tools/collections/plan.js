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
  /** One plan for each customer in each currency: what is open and late, what to ask for now, at which stage, when, and why. */
  function customers(ledger, today) {
    var by = {}; state(ledger, today).forEach(function (i) { var k = i.key + '|' + i.cur; (by[k] = by[k] || []).push(i); });
    return Object.keys(by).map(function (k) {
      var l = by[k].sort(function (a, b) { return (a.due || '') < (b.due || '') ? -1 : 1; }), sum = function (f) { return back(l.filter(f).reduce(function (a, i) { return a + cents(i.open); }, 0)); };
      var chase = l.filter(function (i) { return i.state === 'open' || i.state === 'broken'; }), ask = chase.filter(function (i) { return i.late >= FROM.polite; }), credits = -sum(function (i) { return i.state === 'credit'; });
      var asked = back(cents(sum(function (i) { return ask.indexOf(i) >= 0; })) - cents(credits)), oldest = ask.reduce(function (m, i) { return Math.max(m, i.late); }, -9999), stage = null, why = '';
      if (ask.length && asked > 0) { stage = oldest >= FROM.final ? 'final' : oldest >= FROM.firm ? 'firm' : 'polite'; why = 'late'; if (ask.some(function (i) { return i.state === 'broken'; })) { if (UP[stage] !== stage) stage = UP[stage]; why = 'broken'; } }
      var sent = ledger.events.filter(function (e) { return e.type === 'reminded' && e.group === k; }), last = sent[sent.length - 1] || null, atStage = sent.filter(function (e) { return e.stage === stage; }).length;
      var decide = stage === 'final' && atStage >= FINALS, next = null; if (stage && !decide) { var d = last && RANK[last.stage] >= RANK[stage] ? addDays(last.date, EVERY[stage]) : today; next = workday(d < today ? today : d); }
      var ages = {}; BUCKETS.forEach(function (b) { ages[b] = sum(function (i) { return i.state !== 'credit' && i.state !== 'paid' && bucket(i.late) === b; }); });
      var open = sum(function (i) { return i.state !== 'credit' && i.state !== 'paid'; }), find = function (f) { var x = l.filter(function (i) { return i[f]; }).pop(); return x ? x[f] : null; };
      return { id: k, key: l[0].key, who: l[0].who, mark: l[0].mark || '', cur: l[0].cur, items: l, ask: ask, asked: asked, open: open, credits: credits, net: back(cents(open) - cents(credits)), overdue: sum(function (i) { return i.state !== 'credit' && i.state !== 'paid' && i.late > 0; }), ages: ages, oldest: oldest === -9999 ? null : oldest, stage: stage, why: why, last: last, sent: sent.length, top: sent.reduce(function (t, e) { return !t || RANK[e.stage] > RANK[t] ? e.stage : t; }, null), next: next, decide: decide, phone: find('phone'), email: find('email'),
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
    var voice = c.stage === 'polite' ? 'polite' : !c.sent ? (c.oldest >= FROM.final ? 'very' : 'first') : c.stage === 'final' && c.top && RANK[c.top] >= 1 ? 'final' : 'firm', total = money(c.asked, c.cur, lang);
    var lines = c.ask.map(function (i) { // the day is written out, so nobody reads 05/11 the other way round; a word stands between the number and the amount, or an Arabic line shows them swapped
      var f = i.num ? 'ة' : '', due = said(i.due, lang), late = i.late > 0;
      if (ar) return '• ' + (i.num ? 'الفاتورة ' + i.num + ' بمبلغ ' : 'مبلغ ') + money(i.open, i.cur, lang) + '، ' + (late ? 'مستحق' + f + ' منذ ' + due + ' (متأخر' + f + ' ' + daysAr(i.late) + ')' : (f ? 'تستحق' : 'يستحق') + ' في ' + due) + (i.state === 'broken' ? '، وكان الموعد المتفق عليه ' + said(i.promise, lang) : '');
      return '• ' + (i.num ? 'Invoice ' + i.num + ': ' : '') + money(i.open, i.cur, lang) + ', ' + (late ? 'due ' + due + ' (' + i.late + (i.late === 1 ? ' day' : ' days') + ' ago)' : 'due on ' + due) + (i.state === 'broken' ? ', promised for ' + said(i.promise, lang) : '');
    });
    if (c.credits > 0) lines.push(ar ? '• يُخصم رصيد لكم: ' + money(c.credits, c.cur, lang) : '• Less your credit: ' + money(c.credits, c.cur, lang));
    var W = ar ? { polite: ['تذكير ودي: ' + total, 'نود تذكيركم بلطف بالمبالغ التالية:', 'نرجو التكرم بالسداد أو إفادتنا بموعد السداد المتوقع قبل ' + by + '.', 'شاكرين تعاونكم،'], first: ['تذكير: مبالغ متأخرة ' + total, 'نذكّركم بالمبالغ التالية التي تجاوزت موعد استحقاقها:', 'نرجو السداد أو تحديد موعد مؤكد قبل ' + by + '، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.', 'مع التقدير،'], very: ['تذكير مهم: مبالغ متأخرة ' + total, 'نذكّركم بالمبالغ التالية، وقد تجاوز بعضها موعد استحقاقه بأكثر من شهرين:', 'نرجو إعطاء هذا الأمر أولوية، والسداد أو تحديد موعد مؤكد قبل ' + by + '.', 'مع التقدير،'], firm: ['متابعة: مبالغ متأخرة ' + total, 'لم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:', 'نرجو السداد أو تحديد موعد مؤكد قبل ' + by + '، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.', 'مع التقدير،'], final: ['إشعار أخير: ' + total, 'هذا إشعار أخير بشأن المبالغ التالية المتأخرة:', 'نرجو السداد قبل ' + by + '. إن لم نتلقَّ السداد أو موعداً مؤكداً، سنتابع الأمر عبر القنوات المتفق عليها بيننا.', 'مع التحية،'] }[voice]
      : { polite: ['Friendly reminder: ' + total, 'A friendly reminder of the following amounts:', 'Could you arrange payment, or tell us the expected payment date, by ' + by + '?', 'Thank you,'], first: ['Reminder: ' + total + ' overdue', 'This is a reminder of the following amounts, which are past their due date:', 'Please pay or confirm a payment date by ' + by + '. If something is holding the payment, tell us and we will sort it out together.', 'Kind regards,'], very: ['Important reminder: ' + total + ' overdue', 'This is a reminder of the following amounts, some of them more than two months past their due date:', 'Please treat this as a priority and pay or confirm a payment date by ' + by + '.', 'Kind regards,'], firm: ['Follow-up: ' + total + ' overdue', 'We have not yet received payment for the following, despite our earlier reminder:', 'Please pay or confirm a payment date by ' + by + '. If something is holding the payment, tell us and we will sort it out together.', 'Kind regards,'], final: ['Final notice: ' + total, 'This is a final notice about the following overdue amounts:', 'Please pay by ' + by + '. If we do not receive payment or a confirmed date, we will follow up through the channels agreed between us.', 'Regards,'] }[voice];
    var body = [ar ? 'السلام عليكم ' + c.who + '،' : 'Hello ' + c.who + ',', '', W[1]].concat(lines, [(ar ? 'المطلوب: ' : 'Total: ') + total, '', W[2], '', W[3], me || (ar ? 'فريق الحسابات' : 'Accounts team')]).join('\n');
    return { voice: voice, by: until, subject: W[0], body: body, mail: c.email ? 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(W[0]) + '&body=' + encodeURIComponent(body) : null, whatsapp: c.phone ? 'https://wa.me/' + c.phone + '?text=' + encodeURIComponent(body) : null };
  }
  function daysAr(n) { return n === 1 ? 'يوماً واحداً' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوماً'; }

  // ── the next file ──
  /** Gives each confirmed line an id that the next file can be matched on: the customer and the invoice number, or the customer, day and amount without one. */
  function identify(items) { var n = {}; return items.map(function (i) { var k = i.key + '|' + i.cur + '|' + (i.num ? 'n:' + i.num.toLowerCase().replace(/\s+/g, '') : 'd:' + (i.due || '') + ':' + i.v); n[k] = (n[k] || 0) + 1; return Object.assign({}, i, { id: k + (n[k] > 1 ? '#' + n[k] : '') }); }); }
  /** What changed since the last file, before anything is taken: {added, same, less, more, moved, gone, kept}. `kept` are payments the person recorded that the
      new file does not show yet. */
  function compare(ledger, items, day) {
    var old = {}, now = {}, out = { added: [], same: [], less: [], more: [], moved: [], gone: [], kept: [] }, st = {}; state(ledger, day).forEach(function (i) { st[i.id] = i; }); ledger.items.forEach(function (i) { old[i.id] = i; });
    items.forEach(function (i) { now[i.id] = 1; var o = old[i.id]; if (!o) { out.added.push(i); return; } var d = cents(i.v) - cents(o.v), p = cents(st[i.id].paid); if (p && !i.credit) { if (cents(i.v) !== cents(o.v) - p) out.kept.push({ item: i, was: o.v, paid: back(p), file: i.v }); else out.same.push(i); } else (d < 0 ? out.less : d > 0 ? out.more : out.same).push(d ? { item: i, was: o.v, now: i.v } : i); if (o.due !== i.due) out.moved.push({ item: i, was: o.due, now: i.due }); });
    ledger.items.forEach(function (o) { if (!now[o.id]) out.gone.push(Object.assign({}, st[o.id])); }); return out;
  }
  /** Takes the new file. ans.gone: {id: 'paid' | 'keep' | 'drop'}, ans.kept: {id: 'mine' | 'file'}. A payment the file now shows is not taken off twice. */
  function take(ledger, items, day, ans) {
    var c = compare(ledger, items, day), drop = {}, extra = [], ev = ledger.events.slice(); ans = ans || {}; var gone = ans.gone || {}, kept = ans.kept || {};
    c.gone.forEach(function (o) { var a = gone[o.id] || 'keep'; if (a === 'keep') extra.push(ledger.items.filter(function (x) { return x.id === o.id; })[0]); else if (a === 'paid') { if (!o.credit && o.open > 0) { extra.push(ledger.items.filter(function (x) { return x.id === o.id; })[0]); ev.push({ type: 'paid', id: o.id, amount: o.open, date: day, by: 'file' }); } } else drop[o.id] = 1; });
    var clash = {}; c.kept.forEach(function (k) { clash[k.item.id] = kept[k.item.id] || 'mine'; });
    items.forEach(function (i) { var had = ledger.items.some(function (o) { return o.id === i.id; }); if (had && clash[i.id] !== 'mine') ev = ev.filter(function (e) { return !(e.id === i.id && e.type === 'paid'); }); }); // the file's own figure already carries it
    return { items: items.concat(extra).filter(function (i) { return !drop[i.id]; }), events: ev.filter(function (e) { return !e.id || !drop[e.id]; }), imports: (ledger.imports || []).concat({ date: day, n: items.length }) };
  }
  /** Lines whose status in the file says they are on hold or disputed are counted and never reminded; when the file stops saying so, the hold it brought ends. */
  function hold(ledger, day) { var ev = ledger.events.slice(); ledger.items.forEach(function (i) { var last = ev.filter(function (e) { return e.id === i.id && e.type === 'dispute'; }).pop(), on = last && !last.over; if (i.hold && !on) ev.push({ type: 'dispute', id: i.id, date: day, by: 'file' }); else if (!i.hold && on && last.by === 'file') ev.push({ type: 'dispute', id: i.id, over: true, date: day, by: 'file' }); }); return Object.assign({}, ledger, { events: ev }); }
  var api = { hold: hold, FROM: FROM, EVERY: EVERY, BUCKETS: BUCKETS, state: state, customers: customers, today: today, letter: letter, identify: identify, compare: compare, take: take, addDays: addDays, between: between, workday: workday, money: money, daysAr: daysAr, empty: function () { return { items: [], events: [], imports: [] }; } };
  root.CollectPlan = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
