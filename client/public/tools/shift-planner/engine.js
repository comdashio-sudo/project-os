/* Shift Planner engine: pure, no document. A week of shifts for one team, checked against the owner's own rules and filled without breaking any.
   week = {days: 7, shifts: [{id, start, end}], staff: [{id, roles, off: [day], max, wish: shiftId|null}], need: {shiftId: {role: [n per day]}}, rules: {rest, run}}
   plan = {staffId: [per day: null | {s: shiftId, r: role}]}
   Hours: end may pass 24 (a night shift 23 to 31). Rest is counted between the end of one shift and the start of the next, across days. */
(function (root) {
  'use strict';
  function shiftOf(w, id) { for (var i = 0; i < w.shifts.length; i++) if (w.shifts[i].id === id) return w.shifts[i]; return null; }
  function len(s) { return s.end - s.start; }
  function person(w, id) { for (var i = 0; i < w.staff.length; i++) if (w.staff[i].id === id) return w.staff[i]; return null; }
  function empty(w) { var p = {}; w.staff.forEach(function (x) { p[x.id] = []; for (var d = 0; d < w.days; d++) p[x.id].push(null); }); return p; }
  function clone(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k].map(function (c) { return c ? { s: c.s, r: c.r } : null; }); }); return q; }
  function hours(w, row) { return row.reduce(function (a, c) { return a + (c ? len(shiftOf(w, c.s)) : 0); }, 0); }
  function rest(w, row, d) { // hours between day d's shift and day d+1's, or null when either is off
    if (d < 0 || d + 1 >= w.days || !row[d] || !row[d + 1]) return null;
    return shiftOf(w, row[d + 1].s).start + 24 - shiftOf(w, row[d].s).end;
  }
  function runAt(row, d) { var a = d, b = d; while (a > 0 && row[a - 1]) a--; while (b + 1 < row.length && row[b + 1]) b++; return b - a + 1; }

  /** Why this person cannot take shift s in role r on day d, given the rest of their week: a list of codes, empty when they can. `ignore` leaves their own cell of that day out. */
  function blocks(w, plan, id, d, s, r) {
    var x = person(w, id), row = plan[id].slice(), out = [];
    if (x.roles.indexOf(r) < 0) out.push('role');
    if ((x.off || []).indexOf(d) >= 0) out.push('off');
    if (row[d] && !(row[d].s === s && row[d].r === r)) out.push('busy');
    row[d] = { s: s, r: r };
    if (hours(w, row) > x.max) out.push('hours');
    var before = rest(w, row, d - 1), after = rest(w, row, d);
    if ((before !== null && before < w.rules.rest) || (after !== null && after < w.rules.rest)) out.push('rest');
    if (runAt(row, d) > w.rules.run) out.push('run');
    return out;
  }

  function cover(w, plan) { // every need with what the plan gives it
    var list = [];
    w.shifts.forEach(function (s) {
      var roles = w.need[s.id] || {};
      Object.keys(roles).forEach(function (r) {
        for (var d = 0; d < w.days; d++) {
          var have = 0; w.staff.forEach(function (x) { var c = plan[x.id][d]; if (c && c.s === s.id && c.r === r) have++; });
          list.push({ day: d, shift: s.id, role: r, need: roles[r][d], have: have });
        }
      });
    });
    return list;
  }

  /** Checks a plan, whoever made it: every broken rule with its person and day, every short or crowded shift, and each person's hours. */
  function check(w, plan) {
    var clashes = [];
    w.staff.forEach(function (x) {
      var row = plan[x.id], h = hours(w, row), d;
      for (d = 0; d < w.days; d++) {
        if (!row[d]) continue;
        if ((x.off || []).indexOf(d) >= 0) clashes.push({ kind: 'off', id: x.id, day: d });
        if (x.roles.indexOf(row[d].r) < 0) clashes.push({ kind: 'role', id: x.id, day: d, role: row[d].r });
        var gap = rest(w, row, d);
        if (gap !== null && gap < w.rules.rest) clashes.push({ kind: 'rest', id: x.id, day: d + 1, gap: gap });
        if (!row[d - 1]) { var run = runAt(row, d); if (run > w.rules.run) clashes.push({ kind: 'run', id: x.id, day: d + run - 1, run: run }); }
      }
      if (h > x.max) clashes.push({ kind: 'hours', id: x.id, day: null, hours: h, max: x.max });
    });
    var all = cover(w, plan);
    var short = all.filter(function (c) { return c.have < c.need; }), extra = all.filter(function (c) { return c.have > c.need; });
    var need = all.reduce(function (a, c) { return a + c.need; }, 0), met = all.reduce(function (a, c) { return a + Math.min(c.need, c.have); }, 0);
    return { clashes: clashes, short: short, extra: extra, need: need, met: met, missing: need - met, hours: w.staff.map(function (x) { return { id: x.id, hours: hours(w, plan[x.id]), max: x.max }; }) };
  }

  /** Who can take an open place, best first (fewest hours so far), and why each of the others cannot. */
  function candidates(w, plan, d, s, r) {
    var can = [], cannot = [];
    w.staff.forEach(function (x) {
      if (x.roles.indexOf(r) < 0) return;
      var c = plan[x.id][d]; if (c && c.s === s && c.r === r) return;
      var why = blocks(w, plan, x.id, d, s, r);
      if (why.length) cannot.push({ id: x.id, why: why }); else can.push({ id: x.id, hours: hours(w, plan[x.id]), wish: x.wish === s });
    });
    can.sort(function (a, b) { return a.hours - b.hours || (b.wish ? 1 : 0) - (a.wish ? 1 : 0) || (a.id < b.id ? -1 : 1); });
    return { can: can, cannot: cannot };
  }

  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function score(w, plan) { // lower is better: missing places first, then uneven hours, then wishes not met
    var c = check(w, plan), hs = c.hours.filter(function (h) { return h.max > 0; }).map(function (h) { return h.hours / h.max; }), mean = hs.reduce(function (a, b) { return a + b; }, 0) / (hs.length || 1);
    var spread = hs.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0), wish = 0;
    w.staff.forEach(function (x) { if (x.wish) plan[x.id].forEach(function (cell) { if (cell && cell.s !== x.wish) wish++; }); });
    return c.missing * 1000 + spread * 10 + wish * 0.05;
  }
  /** When nobody can simply take an open place: one person takes it and gives up one shift of theirs, which another person takes. Every move checked against the
      rules. Returns the moves, the fewest hours moved first. */
  function swaps(w, plan, slot, limit) {
    var out = [];
    for (var i = 0; i < w.staff.length && out.length < (limit || 5); i++) {
      var x = w.staff[i]; if (x.roles.indexOf(slot.r) < 0 || (x.off || []).indexOf(slot.d) >= 0) continue;
      for (var k = 0; k < w.days; k++) {
        var held = plan[x.id][k], was = plan[x.id][slot.d]; if (!held || (k === slot.d && held.s === slot.s && held.r === slot.r)) continue;
        var p = clone(plan); p[x.id][k] = null;
        if (blocks(w, p, x.id, slot.d, slot.s, slot.r).length || (was && k !== slot.d)) continue;
        p[x.id][slot.d] = { s: slot.s, r: slot.r };
        var other = candidates(w, p, k, held.s, held.r).can.filter(function (c) { return c.id !== x.id; })[0];
        if (!other) continue;
        p[other.id][k] = held;
        out.push({ takes: x.id, gives: { day: k, s: held.s, r: held.r }, to: other.id, plan: p });
        break;
      }
    }
    return out;
  }
  /** Fills the week. Never breaks a rule: a place nobody may take stays open. `keep` is a plan whose cells stay as they are. The same week always gives the same plan. */
  function fill(w, keep, rounds) {
    var best = null, bestScore = Infinity;
    for (var n = 0; n < (rounds || 60); n++) {
      var rand = rng(7 + n * 101), plan = keep ? clone(keep) : empty(w), open = [];
      cover(w, plan).forEach(function (c) { for (var i = c.have; i < c.need; i++) open.push({ d: c.day, s: c.shift, r: c.role, k: rand() }); });
      var left = [];
      while (open.length) { // the hardest place to fill goes first
        var at = 0, few = Infinity;
        open.forEach(function (o, i) { var m = candidates(w, plan, o.d, o.s, o.r).can.length + o.k * 0.9; if (m < few) { few = m; at = i; } });
        var o = open.splice(at, 1)[0], can = candidates(w, plan, o.d, o.s, o.r).can;
        if (can.length) plan[can[n && can.length > 1 && rand() < 0.25 ? 1 : 0].id][o.d] = { s: o.s, r: o.r }; else left.push(o);
      }
      if (!keep) left = left.filter(function (o) { var m = swaps(w, plan, o, 1)[0]; if (m) plan = m.plan; return !m; });
      left.forEach(function (o) { var c = candidates(w, plan, o.d, o.s, o.r).can[0]; if (c) plan[c.id][o.d] = { s: o.s, r: o.r }; });
      var sc = score(w, plan); if (sc < bestScore - 1e-9) { bestScore = sc; best = plan; }
    }
    return best;
  }
  /** Someone cannot come on a day: their shift is taken off, the day is marked, and the replacements are ranked. */
  function absent(w, plan, id, d) {
    var w2 = Object.assign({}, w, { staff: w.staff.map(function (x) { return x.id === id ? Object.assign({}, x, { off: (x.off || []).concat(d) }) : x; }) });
    var p2 = clone(plan), held = p2[id][d]; p2[id][d] = null;
    return { week: w2, plan: p2, open: held, who: held ? candidates(w2, p2, d, held.s, held.r) : { can: [], cannot: [] }, swaps: held ? swaps(w2, p2, { d: d, s: held.s, r: held.r }, 3) : [] };
  }

  var api = { empty: empty, clone: clone, check: check, blocks: blocks, candidates: candidates, fill: fill, absent: absent, swaps: swaps, hoursOf: function (w, p, id) { return hours(w, p[id]); }, shiftOf: shiftOf, sample: sample };
  /** The ready example: a made-up café, a week from Sunday, two shifts, eight people. */
  function sample() {
    return {
      days: 7, shifts: [{ id: 'am', start: 7, end: 15 }, { id: 'pm', start: 15, end: 23 }],
      need: { am: { barista: [1, 1, 1, 1, 2, 1, 2], cashier: [1, 1, 1, 1, 1, 1, 1] }, pm: { barista: [2, 2, 2, 2, 2, 2, 2], cashier: [1, 1, 1, 1, 1, 1, 1] } },
      rules: { rest: 11, run: 6 },
      staff: [
        { id: 'khaled', roles: ['barista'], off: [5], max: 48, wish: 'am' }, { id: 'sara', roles: ['barista', 'cashier'], off: [4, 5], max: 40, wish: 'am' },
        { id: 'omar', roles: ['barista'], off: [0], max: 48, wish: 'pm' }, { id: 'huda', roles: ['barista'], off: [2], max: 40, wish: 'pm' },
        { id: 'yousef', roles: ['barista'], off: [6], max: 48, wish: null }, { id: 'reem', roles: ['cashier'], off: [5], max: 48, wish: 'am' },
        { id: 'fahad', roles: ['cashier', 'barista'], off: [1], max: 48, wish: 'pm' }, { id: 'lama', roles: ['cashier', 'barista'], off: [0, 1], max: 40, wish: null }
      ]
    };
  }
  /** The week as the café wrote it by hand, with the mistakes such a sheet hides. */
  api.byHand = function (w) {
    var p = empty(w), B = 'barista', C = 'cashier';
    function put(id, d, s, r) { p[id][d] = { s: s, r: r }; }
    [0, 1, 2, 3, 4, 5].forEach(function (d) { put('khaled', d, 'am', B); }); // Friday is his day off
    [2, 4, 6].forEach(function (d) { put('sara', d, 'am', B); });
    [1, 2, 3, 4, 5].forEach(function (d) { put('omar', d, 'pm', B); }); put('omar', 6, 'am', B); // Friday closes at 23, Saturday opens at 7
    [0, 1, 3, 4, 5].forEach(function (d) { put('huda', d, 'pm', B); });
    [0, 2].forEach(function (d) { put('yousef', d, 'pm', B); });
    [0, 1, 2, 3, 4, 6].forEach(function (d) { put('reem', d, 'am', C); });
    [0, 2, 3, 4].forEach(function (d) { put('fahad', d, 'pm', C); }); put('fahad', 5, 'am', C); // the same short night
    [5, 6].forEach(function (d) { put('lama', d, 'pm', C); });
    return p;
  };
  root.ShiftEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
