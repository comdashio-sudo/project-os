/* Follow-up Manager engine: pure, no document. Days are counted from day 0, a Sunday.
   w = {today, rest: [weekday], daily (messages a day), rules: {stage: {gaps: [days after the 1st, 2nd… message]}}, leads: [{id, stage, value, last (day of the last contact), tries (messages since they last answered), promise (day they named) or null, done: 'won' | 'lost' | null}]} */
(function (root) {
  'use strict';
  var isRest = function (w, d) { return w.rest.indexOf(((d % 7) + 7) % 7) >= 0; };
  function open(w, d) { while (isRest(w, d)) d++; return d; } // a day that falls on a day off moves to the next working day
  /** When this customer is next, and why: 'promise' (the day they named), 'gap' (time since the last message) or 'last' (every message is used: close or call). */
  function next(w, l) {
    if (l.done) return null; if (l.promise !== null) return { day: open(w, l.promise), why: 'promise' };
    var g = w.rules[l.stage].gaps; if (l.tries > g.length) return { day: open(w, l.last + g[g.length - 1]), why: 'last' };
    return { day: open(w, l.last + g[Math.max(0, l.tries - 1)]), why: 'gap' };
  }
  function due(w, d) { // everyone whose day has come, the day they named first, then the largest amount
    return w.leads.map(function (l) { return { lead: l, next: next(w, l) }; }).filter(function (x) { return x.next && x.next.day <= d; }).map(function (x) { x.late = d - x.next.day; return x; })
      .sort(function (a, b) { return (b.next.why === 'promise') - (a.next.why === 'promise') || b.lead.value - a.lead.value || (a.lead.id < b.lead.id ? -1 : 1); });
  }
  function today(w) { if (isRest(w, w.today)) return { list: [], wait: due(w, w.today), rest: true }; var l = due(w, w.today); return { list: l.slice(0, w.daily), wait: l.slice(w.daily), rest: false }; }
  function mark(w, id, what) {
    return Object.assign({}, w, { leads: w.leads.map(function (l) {
      if (l.id !== id) return l; var n = Object.assign({}, l);
      if (what === 'sent') { n.last = w.today; n.tries = l.tries + 1; n.promise = null; }
      if (what === 'answered') { n.last = w.today; n.tries = 0; n.promise = null; }
      if (what === 'promise') { n.last = w.today; n.tries = 0; n.promise = w.today + 3; }
      if (what === 'won' || what === 'lost') { n.done = what; n.last = w.today; }
      return n;
    }) });
  }
  /** The coming days if every message goes out on its day and nobody answers: how many messages each day holds. */
  function ahead(w, n) { var v = Object.assign({}, w), out = []; for (var i = 0; i < n; i++) { var t = today(v); out.push({ day: v.today, count: t.list.length, rest: t.rest }); t.list.forEach(function (x) { v = mark(v, x.lead.id, x.next.why === 'last' ? 'lost' : 'sent'); }); v = Object.assign({}, v, { today: v.today + 1 }); } return out; }
  function totals(w) { var s = { open: 0, openN: 0, won: 0, wonN: 0, lateN: 0, late: 0 }; w.leads.forEach(function (l) { if (!l.done) { s.open += l.value; s.openN++; } if (l.done === 'won') { s.won += l.value; s.wonN++; } }); due(w, w.today).forEach(function (x) { if (x.late > 0) { s.lateN++; s.late += x.lead.value; } }); return s; }
  function sample() {
    var L = function (id, stage, value, last, tries, promise) { return { id: id, stage: stage, value: value, last: last, tries: tries, promise: promise === undefined ? null : promise, done: null }; };
    return { today: 21, rest: [5, 6], daily: 5, rules: { asked: { gaps: [1, 2, 4] }, quote: { gaps: [2, 4, 7] }, visit: { gaps: [1, 3, 5] }, pay: { gaps: [3, 4, 5] } },
      leads: [L('l1', 'quote', 18500, 15, 1), L('l2', 'asked', 3200, 20, 1), L('l3', 'pay', 9400, 17, 2, 21), L('l4', 'quote', 42000, 17, 1), L('l5', 'visit', 12600, 18, 1), L('l6', 'asked', 2100, 14, 3), L('l7', 'quote', 7800, 11, 4), L('l8', 'pay', 15300, 20, 1), L('l9', 'visit', 26000, 20, 0, 24), L('l10', 'quote', 5600, 19, 2), L('l11', 'asked', 6900, 21, 0), L('l12', 'quote', 31000, 13, 2)] };
  }
  var api = { next: next, due: due, today: today, mark: mark, ahead: ahead, totals: totals, isRest: isRest, sample: sample };
  root.FollowEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
