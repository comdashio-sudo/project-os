/* Follow-up Manager engine: pure, no document. People who asked and have not bought yet: who to write to today and why, when to stop, and a month that closes.
   led = {from (first day of the record), people: [{id, name, phone, about, value, first (day they first asked) or null, added}], events: [{n, id, d, k, …}],
          rule: {gaps: [days to wait after the 1st, 2nd… message], rest: [weekday, 0 = Sunday], daily: chasing messages a day}}
   k: 'asked' | 'reply' (they wrote: the owner owes an answer) | 'sent' (w: why it was sent, c: how many when a list brings them) | 'promise' (to: the day they named)
      | 'quiet' (the owner looked and they had not replied) | 'sold' (amount) | 'lost' (why) | 'stop' (they asked for no more messages) | 'reopen' (they came back).
   Everything shown is worked out again from the record each time, so days away change nothing but the dates. Days are ISO strings. */
(function (root) {
  'use strict';
  var DAY = 864e5, LOST = ['price', 'later', 'other', 'silent', 'none'];
  var ms = function (d) { return Date.parse(d + 'T00:00:00Z'); }, add = function (d, n) { return new Date(ms(d) + n * DAY).toISOString().slice(0, 10); }, gap = function (a, b) { return Math.round((ms(b) - ms(a)) / DAY); }, weekday = function (d) { return new Date(ms(d)).getUTCDay(); }, month = function (d) { return d.slice(0, 7); };
  function isRest(led, d) { return led.rule.rest.indexOf(weekday(d)) >= 0; }
  function working(led, d) { for (var i = 0; i < 7 && isRest(led, d); i++) d = add(d, 1); return d; } // a day that falls on a day off moves to the next working day
  function byId(led, id) { return led.people.filter(function (p) { return p.id === id; })[0]; }
  function ordered(events) { return events.slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.n - b.n; }); }
  function grouped(led, upto) { var by = {}; ordered(led.events).forEach(function (e) { if (!upto || e.d <= upto) (by[e.id] = by[e.id] || []).push(e); }); return by; }

  /** Where one person stands after these events of theirs: whose turn it is, how many messages of ours have no reply, the day they named, or how it ended. */
  function step(s, e) {
    var t = Object.assign({}, s); t.at = e.d;
    if (e.k === 'asked') { t.turn = 'mine'; t.since = e.d; t.fresh = true; }
    else if (e.k === 'reply') { t.turn = 'mine'; t.since = e.d; t.fresh = false; t.tries = 0; t.promise = null; }
    else if (e.k === 'sent') { t.tries = (t.turn === 'mine' || t.promise ? 0 : t.tries) + (e.c || 1); t.turn = 'theirs'; t.last = e.d; t.promise = null; t.quiet = null; }
    else if (e.k === 'promise') { t.turn = 'theirs'; t.promise = e.to; t.tries = 0; t.quiet = null; }
    else if (e.k === 'quiet') t.quiet = e.d;
    else if (e.k === 'reopen') { t.done = null; t.turn = 'mine'; t.since = e.d; t.fresh = false; t.tries = 0; t.promise = null; }
    else { t.done = e.k; t.ended = e.d; t.promise = null; }
    return t;
  }
  var BLANK = { turn: 'mine', since: null, fresh: true, tries: 0, last: null, promise: null, quiet: null, done: null, at: null };
  function stand(events) { return (events || []).reduce(step, BLANK); }

  /** When this person is next, and why. 'decide': every message the rule allows is used, so the choice is a call or closing, never another message. */
  function next(led, s) {
    if (s.done) return null;
    if (s.promise) return { why: 'promise', day: working(led, s.promise) };
    if (s.turn === 'mine') return { why: s.fresh ? 'new' : 'owed', day: working(led, s.since) };
    var g = led.rule.gaps, over = s.tries >= g.length;
    return { why: over ? 'decide' : 'gap', day: working(led, add(s.last, g[Math.min(s.tries, g.length) - 1])) };
  }
  function all(led, day) {
    var by = grouped(led, day); return led.people.filter(function (p) { return p.added <= day || by[p.id]; }).map(function (p) { var s = stand(by[p.id]), n = next(led, s); return { person: p, state: s, next: n, late: n ? gap(n.day, day) : null }; });
  }
  var FIRST = { owed: 0, 'new': 1, promise: 2, gap: 3, decide: 4 };
  function order(a, b) { return FIRST[a.next.why] - FIRST[b.next.why] || (a.next.day < b.next.day ? -1 : a.next.day > b.next.day ? 1 : 0) || (b.person.value || 0) - (a.person.value || 0) || (a.person.id < b.person.id ? -1 : 1); }
  /** The day's work. People who wrote and people whose own day has come are never held back by the daily number; chasing is, the longest waiting first, so
      nobody waits for ever. {list, wait, decide, rest, sent} */
  function today(led, day) {
    var due = all(led, day).filter(function (x) { return x.next && x.next.day <= day; }).sort(order), decide = due.filter(function (x) { return x.next.why === 'decide'; }), rest = isRest(led, day);
    var sent = led.events.filter(function (e) { return e.k === 'sent' && e.w === 'gap' && e.d === day; }).length, room = Math.max(0, led.rule.daily - sent);
    if (rest) return { list: [], wait: due.filter(function (x) { return x.next.why !== 'decide'; }), decide: [], rest: true, sent: sent };
    var chase = due.filter(function (x) { return x.next.why === 'gap'; });
    return { list: due.filter(function (x) { return FIRST[x.next.why] < 3; }).concat(chase.slice(0, room)), wait: chase.slice(room), decide: decide, rest: false, sent: sent };
  }

  /** Why this cannot be recorded, or null. Nothing is recorded before what the record already holds of an ending, and a person who asked us to stop is never written to again. */
  function refuse(led, e) {
    var p = byId(led, e.id); if (!p) return 'who'; var mine = ordered(led.events.filter(function (x) { return x.id === e.id; })), s = stand(mine), lastDay = mine.length ? mine[mine.length - 1].d : null;
    if (s.done === 'stop') return 'stopped';
    if (e.k === 'reopen') return !s.done ? 'open' : e.d < s.ended ? 'before' : null;
    if (s.done) return 'closed';
    if (lastDay && e.d < lastDay && (e.k === 'sold' || e.k === 'lost' || e.k === 'stop' || e.k === 'promise')) return 'before';
    var came = p.first && month(p.first) >= month(led.from) ? p.first : p.added; if ((p.first && e.d < p.first) || ((e.k === 'sold' || e.k === 'lost' || e.k === 'stop') && e.d < came)) return 'before';
    if (e.k === 'promise' && !(e.to > e.d)) return 'day';
    if (e.k === 'lost' && LOST.indexOf(e.why) < 0) return 'why';
    if (e.k === 'sold' && !(e.amount >= 0)) return 'amount';
    if (e.k === 'sent') { // a chasing message needs a look first, on that very day, and there is none past the rule
      var now = stand(mine.filter(function (x) { return x.d <= e.d; })), n = next(led, now);
      if (n && n.why === 'decide') return 'limit'; if (n && n.why === 'gap' && now.quiet !== e.d) return 'look';
    }
    return null;
  }
  function record(led, e) {
    var no = refuse(led, e); if (no) throw new Error(no); var x = Object.assign({}, e, { n: led.events.reduce(function (m, v) { return Math.max(m, v.n); }, 0) + 1 });
    if (x.k === 'sent') { var s = stand(ordered(led.events.filter(function (v) { return v.id === e.id && v.d <= e.d; }))), n = next(led, s); x.w = n ? n.why : 'gap'; }
    return Object.assign({}, led, { events: led.events.concat([x]) });
  }
  function undo(led, n) { return Object.assign({}, led, { events: led.events.filter(function (e) { return e.n !== n; }) }); }

  // ── people ──
  var digits = function (t) { return String(t || '').replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }); };
  /** A number as WhatsApp takes it: a Saudi mobile in any of its writings, or one written with its country. Anything else is null, so no wrong number is opened. */
  function phone(text) {
    var t = digits(text).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s().-]/g, ''), plus = /^(\+|00)/.test(t), d = t.replace(/^(\+|00)/, ''); if (!/^\d+$/.test(d)) return null;
    if (plus) d = d.replace(/^9660/, '966'); if (!plus && /^05\d{8}$/.test(d)) return '966' + d.slice(1); if (!plus && /^5\d{8}$/.test(d)) return '966' + d; if (/^966/.test(d)) return /^9665\d{8}$/.test(d) ? d : null;
    return plus && d.length >= 8 && d.length <= 15 ? d : null;
  }
  function keyOf(name) { return digits(name).toLowerCase().replace(/[\u064b-\u0652\u0640\u200e\u200f\u2066-\u2069]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^a-z0-9\u0621-\u064a]+/g, ''); }
  /** Someone already in the record: {person, sure} when the number is the same, {person, sure: false} when only the name is and no number says otherwise. */
  function known(led, x) {
    var a = phone(x.phone), hit = a && led.people.filter(function (p) { return phone(p.phone) === a; })[0]; if (hit) return { person: hit, sure: true };
    var k = keyOf(x.name); hit = k && led.people.filter(function (p) { var b = phone(p.phone); return keyOf(p.name) === k && !(a && b); })[0]; return hit ? { person: hit, sure: false } : null;
  }
  function empty(day, rule) { return { v: 1, from: day, people: [], events: [], rule: rule || { gaps: [2, 3, 5], rest: [5], daily: 15 } }; }
  /** rows = [{name, phone, about, value, first, k: 'asked' | 'sent' | 'reply', d, c}], every one confirmed by the person. */
  function join(led, rows, day) {
    var id = led.people.reduce(function (m, p) { return Math.max(m, +p.id.slice(1)); }, 0), n = led.events.reduce(function (m, e) { return Math.max(m, e.n); }, 0), people = led.people.slice(), events = led.events.slice();
    rows.forEach(function (r) {
      var p = { id: 'p' + (++id), name: r.name, phone: r.phone || '', about: r.about || '', value: r.value || 0, first: r.first || (r.k === 'asked' ? r.d : null), added: day }; people.push(p);
      var e = { n: ++n, id: p.id, d: r.d, k: r.k, list: 1 }; if (r.k === 'sent') e.c = r.c || 1; events.push(e);
    });
    return Object.assign({}, led, { people: people, events: events });
  }

  // ── the month ──
  /** Every coming in and going out, one line each: a person comes in the month they first asked, or in the month their list was added when that was earlier or unknown. */
  function flows(led) {
    var out = [], start = month(led.from); led.people.forEach(function (p) { var asked = p.first && month(p.first) >= start; out.push({ id: p.id, d: asked ? p.first : p.added, k: asked ? 'asked' : 'brought' }); });
    ordered(led.events).forEach(function (e) { if (e.k === 'sold' || e.k === 'lost' || e.k === 'stop' || e.k === 'reopen') out.push({ id: e.id, d: e.d, k: e.k, amount: e.amount || 0, why: e.why }); }); return out;
  }
  function ledger(led, ym) {
    var f = flows(led), IN = { asked: 1, brought: 1, reopen: 1 }, m = { month: ym, start: 0, asked: [], brought: [], reopen: [], sold: [], lost: [], stop: [], amount: 0, why: {} };
    LOST.forEach(function (w) { m.why[w] = 0; });
    f.forEach(function (x) { if (month(x.d) < ym) m.start += IN[x.k] ? 1 : -1; else if (month(x.d) === ym) { m[x.k].push(x); if (x.k === 'sold') m.amount += Math.round(x.amount * 100); if (x.k === 'lost') m.why[x.why]++; } });
    m.amount /= 100; m.end = m.start + m.asked.length + m.brought.length + m.reopen.length - m.sold.length - m.lost.length - m.stop.length;
    var by = grouped(led), wrote = [], back = []; led.people.forEach(function (p) { // of the people written to this month, who answered after a message: a reply, a day, a purchase, a no, or «stop»
      var sent = false, answered = false; (by[p.id] || []).forEach(function (e) { if (month(e.d) !== ym) return; if (e.k === 'sent') sent = true; else if (sent && (e.k === 'reply' || e.k === 'promise' || e.k === 'sold' || e.k === 'stop' || (e.k === 'lost' && e.why !== 'silent'))) answered = true; });
      if (sent) wrote.push(p.id); if (answered) back.push(p.id);
    });
    m.wrote = wrote; m.back = back; return m;
  }
  function months(led, day) { var out = [], y = month(led.from), end = month(day); while (y <= end && out.length < 60) { out.push(y); y = month(add(y + '-28', 5)); } return out; }

  /** The next n days if every message goes out and nobody replies: how many messages each day holds. */
  function ahead(led, day, n) {
    var v = led, out = []; for (var i = 0; i < n; i++) { var t = today(v, day); out.push({ day: day, count: t.list.length, rest: t.rest, decide: t.decide.length });
      t.list.forEach(function (x) { if (x.next.why === 'gap') v = record(v, { id: x.person.id, d: day, k: 'quiet' }); v = record(v, { id: x.person.id, d: day, k: 'sent' }); }); t.decide.forEach(function (x) { v = record(v, { id: x.person.id, d: day, k: 'lost', why: 'silent' }); }); day = add(day, 1); }
    return out;
  }

  var api = { add: add, gap: gap, weekday: weekday, month: month, isRest: isRest, working: working, byId: byId, stand: stand, next: next, all: all, today: today, refuse: refuse, record: record, undo: undo, phone: phone, keyOf: keyOf, known: known, empty: empty, join: join, flows: flows, ledger: ledger, months: months, ahead: ahead, ordered: ordered, grouped: grouped, LOST: LOST };
  root.FollowEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
