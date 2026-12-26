/* Shift Planner engine: pure, no document. A week of shifts for one team, checked against the owner's own rules and filled without breaking any.
   week = {days: 7, shifts: [{id, start, end, brk}], staff: [{id, roles, off: [day], leave: [day], not: [shiftId], max, wish: shiftId|null}],
           need: {shiftId: {role: [n per day]}}, rules: {rest, run}, prev: {staffId: {day, end, run}}}
   plan = {staffId: [per day: null | {s: shiftId, r: role}]}
   off is a day off every week and leave a day of this week alone; not lists shifts a person never works; brk is an unpaid break in minutes; prev is what the week before
   leaves behind (tail). Hours: end may pass 24 (a night shift 23 to 31). Rest is counted from the end of one shift to the start of the next one worked, across days and weeks. */
(function (root) {
  'use strict';
  function shiftOf(w, id) { for (var i = 0; i < w.shifts.length; i++) if (w.shifts[i].id === id) return w.shifts[i]; return null; }
  /** Hours that count toward a person's limit: the shift from start to end, less its unpaid break. */
  function len(s) { return Math.round((s.end - s.start - (s.brk || 0) / 60) * 100) / 100; }
  function person(w, id) { for (var i = 0; i < w.staff.length; i++) if (w.staff[i].id === id) return w.staff[i]; return null; }
  function empty(w) { var p = {}; w.staff.forEach(function (x) { p[x.id] = []; for (var d = 0; d < w.days; d++) p[x.id].push(null); }); return p; }
  function clone(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k].map(function (c) { return c ? { s: c.s, r: c.r } : null; }); }); return q; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function hours(w, row) { return r2(row.reduce(function (a, c) { return a + (c ? len(shiftOf(w, c.s)) : 0); }, 0)); }
  function away(x, d) { return (x.off || []).indexOf(d) >= 0 || (x.leave || []).indexOf(d) >= 0; }
  function before(w, id) { return (w.prev && w.prev[id]) || null; }
  /** Hours between the last shift worked before day d (in this week, or at the end of the week before) and day d's shift. Null when there is none to measure from. */
  function gapBefore(w, id, row, d) {
    for (var k = d - 1; k >= 0; k--) if (row[k]) return r2(shiftOf(w, row[d].s).start + 24 * (d - k) - shiftOf(w, row[k].s).end);
    var p = before(w, id); return p ? r2(shiftOf(w, row[d].s).start + 24 * (d - p.day) - p.end) : null;
  }
  /** Days worked in a row up to and including day d, the end of the week before counted. */
  function runTo(w, id, row, d) { var a = d; while (a > 0 && row[a - 1]) a--; var p = before(w, id), n = d - a + 1; return a === 0 && p && p.day === -1 ? n + p.run : n; }

  /** Why this person cannot take shift s in role r on day d, given the rest of their week: a list of codes, empty when they can. */
  function blocks(w, plan, id, d, s, r) {
    var x = person(w, id), row = plan[id].slice(), out = [], k, g;
    if (x.roles.indexOf(r) < 0) out.push('role');
    if ((x.off || []).indexOf(d) >= 0) out.push('off'); else if ((x.leave || []).indexOf(d) >= 0) out.push('leave');
    if ((x.not || []).indexOf(s) >= 0) out.push('shift');
    if (row[d] && !(row[d].s === s && row[d].r === r)) out.push('busy');
    row[d] = { s: s, r: r };
    if (hours(w, row) > x.max) out.push('hours');
    g = gapBefore(w, id, row, d); var tight = g !== null && g < w.rules.rest;
    for (k = d + 1; k < w.days; k++) if (row[k]) { g = gapBefore(w, id, row, k); if (g < w.rules.rest) tight = true; break; }
    if (tight) out.push('rest');
    for (k = d; k + 1 < w.days && row[k + 1]; ) k++;
    if (runTo(w, id, row, k) > w.rules.run) out.push('run');
    return out;
  }

  function cover(w, plan) { // every need with what the plan gives it, and any place filled that nobody asked for
    var list = [], got = {};
    w.staff.forEach(function (x) { plan[x.id].forEach(function (c, d) { if (c) { var k = d + '|' + c.s + '|' + c.r; got[k] = (got[k] || 0) + 1; } }); });
    w.shifts.forEach(function (s) {
      var roles = Object.assign({}, w.need[s.id]); Object.keys(got).forEach(function (k) { var p = k.split('|'); if (p[1] === s.id && !roles[p[2]]) roles[p[2]] = []; });
      Object.keys(roles).forEach(function (r) { for (var d = 0; d < w.days; d++) list.push({ day: d, shift: s.id, role: r, need: roles[r][d] || 0, have: got[d + '|' + s.id + '|' + r] || 0 }); });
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
        if ((x.off || []).indexOf(d) >= 0) clashes.push({ kind: 'off', id: x.id, day: d }); else if ((x.leave || []).indexOf(d) >= 0) clashes.push({ kind: 'leave', id: x.id, day: d });
        if (x.roles.indexOf(row[d].r) < 0) clashes.push({ kind: 'role', id: x.id, day: d, role: row[d].r });
        if ((x.not || []).indexOf(row[d].s) >= 0) clashes.push({ kind: 'shift', id: x.id, day: d, shift: row[d].s });
        var gap = gapBefore(w, x.id, row, d), from = d - 1; while (from >= 0 && !row[from]) from--;
        if (gap !== null && gap < w.rules.rest) clashes.push({ kind: 'rest', id: x.id, day: d, gap: gap, from: from >= 0 ? from : before(w, x.id).day });
        if (!row[d + 1]) { var run = runTo(w, x.id, row, d); if (run > w.rules.run) clashes.push({ kind: 'run', id: x.id, day: d, run: run }); }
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

  /** Shortages that no way of filling the week can close, each with the count that proves it: a day with fewer people than places, more shifts than people may work in
      the week, or more hours than their limits allow; for each role, and for the whole team (role null) when no single role shows it. Said before anything is filled,
      because the answer is another person or a looser limit, not another try. */
  function limits(w) {
    var out = [], roles = {};
    w.shifts.forEach(function (s) { Object.keys(w.need[s.id] || {}).forEach(function (r) { roles[r] = 1; }); }); roles = Object.keys(roles);
    function most(x) { var free = 0; for (var d = 0; d < w.days; d++) if (!away(x, d)) free++; return Math.min(free, w.days - Math.floor(w.days / (w.rules.run + 1))); }
    function look(role) {
      var mine = role === null ? roles : [role], can = w.staff.filter(function (x) { return mine.some(function (r) { return x.roles.indexOf(r) >= 0; }); }), h = 0, places = 0, found = 0;
      for (var d = 0; d < w.days; d++) {
        var need = 0, at = []; w.shifts.forEach(function (s) { mine.forEach(function (r) { var n = ((w.need[s.id] || {})[r] || [])[d] || 0; if (n) { need += n; at.push(s.id); h += n * len(s); } }); });
        var free = can.filter(function (x) { return !away(x, d) && at.some(function (s) { return (x.not || []).indexOf(s) < 0; }); }).length;
        places += need; if (need > free) { out.push({ kind: 'day', role: role, day: d, need: need, have: free }); found++; }
      }
      var days = can.reduce(function (a, x) { return a + most(x); }, 0), cap = r2(can.reduce(function (a, x) { return a + x.max; }, 0));
      if (r2(h) > cap) { out.push({ kind: 'hours', role: role, need: r2(h), have: cap }); found++; } else if (places > days) { out.push({ kind: 'places', role: role, need: places, have: days }); found++; }
      return found;
    }
    var any = roles.map(look).some(Boolean); if (!any && roles.length > 1) look(null); return out;
  }

  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  /** When nobody can simply take an open place: one person takes it and gives up one shift of theirs, which another person takes. Every move checked against the
      rules. Returns the moves, the fewest hours moved first. */
  function swaps(w, plan, slot, limit) {
    var out = [];
    for (var i = 0; i < w.staff.length && out.length < (limit || 5); i++) {
      var x = w.staff[i]; if (x.roles.indexOf(slot.r) < 0 || away(x, slot.d)) continue;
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

  // ── filling the week ──
  // The same rules as blocks(), on numbers alone, because filling a week asks the question hundreds of thousands of times. shared/shiftPlanner.test.ts holds the two together.
  function solver(w, keep) {
    var S = w.shifts.length, D = w.days, roles = [], ri = {}; w.shifts.forEach(function (s) { Object.keys(w.need[s.id] || {}).forEach(function (r) { if (ri[r] === undefined) { ri[r] = roles.length; roles.push(r); } }); });
    var si = {}, st = [], en = [], ln = []; w.shifts.forEach(function (s, i) { si[s.id] = i; st.push(s.start); en.push(s.end); ln.push(len(s)); });
    var N = w.staff.length, P = w.staff.map(function (x) { var p = before(w, x.id); return { can: roles.map(function (r) { return x.roles.indexOf(r) >= 0; }), away: Array.apply(null, Array(D)).map(function (_, d) { return away(x, d); }), not: w.shifts.map(function (s) { return (x.not || []).indexOf(s.id) >= 0; }), max: x.max, wish: x.wish ? si[x.wish] : -1, pd: p ? p.day : 0, pe: p ? p.end : 0, run: p && p.day === -1 ? p.run : 0, prev: Boolean(p) }; });
    var row = [], pin = [], hrs = [], roleAt = []; // row[i][d]: shift number or -1
    function reset() {
      for (var i = 0; i < N; i++) { row[i] = []; pin[i] = []; roleAt[i] = []; hrs[i] = 0; for (var d = 0; d < D; d++) { var c = keep && keep[w.staff[i].id] ? keep[w.staff[i].id][d] : null; row[i].push(c ? si[c.s] : -1); roleAt[i].push(c ? c.r : null); pin[i].push(Boolean(c)); if (c) hrs[i] += ln[si[c.s]]; } }
    }
    /** May person i work shift s on day d, that day of theirs taken as free? */
    function fits(i, d, s, ro) {
      var p = P[i], a = row[i], k, g; if (!p.can[ro] || p.away[d] || p.not[s] || hrs[i] - (a[d] >= 0 ? ln[a[d]] : 0) + ln[s] > p.max + 1e-6) return false;
      for (k = d - 1; k >= 0 && a[k] < 0; ) k--;
      g = k >= 0 ? st[s] + 24 * (d - k) - en[a[k]] : p.prev ? st[s] + 24 * (d - p.pd) - p.pe : 1e9; if (g < w.rules.rest - 1e-6) return false;
      for (k = d + 1; k < D && a[k] < 0; ) k++; if (k < D && st[a[k]] + 24 * (k - d) - en[s] < w.rules.rest - 1e-6) return false;
      var lo = d, hi = d; while (lo > 0 && a[lo - 1] >= 0) lo--; while (hi + 1 < D && a[hi + 1] >= 0) hi++;
      return hi - lo + 1 + (lo === 0 ? p.run : 0) <= w.rules.run;
    }
    function put(i, d, s, r) { hrs[i] += ln[s]; row[i][d] = s; roleAt[i][d] = r; }
    function take(i, d) { hrs[i] -= ln[row[i][d]]; row[i][d] = -1; roleAt[i][d] = null; }
    /** What person i would have to give up on other days to work shift s on day d: [] when nothing, a list of days, or null when no one or two of them are enough. */
    function price(i, d, s, r) {
      var p = P[i], own = row[i][d], k, m; if (!p.can[r] || p.away[d] || p.not[s] || pin[i][d]) return null;
      if (fits(i, d, s, r)) return own >= 0 ? [d] : [];
      for (k = 0; k < D; k++) {
        if (k === d || row[i][k] < 0 || pin[i][k]) continue;
        var h = row[i][k], q = roleAt[i][k]; take(i, k); var ok = fits(i, d, s, r), two = null;
        if (!ok && own < 0) for (m = k + 1; m < D && !two; m++) if (m !== d && row[i][m] >= 0 && !pin[i][m]) { var h2 = row[i][m], q2 = roleAt[i][m]; take(i, m); if (fits(i, d, s, r)) two = [k, m]; put(i, m, h2, q2); }
        put(i, k, h, q); if (ok) return own >= 0 ? [d, k] : [k]; if (two) return two;
      }
      return null;
    }
    /** Works the places left open down: each goes to the person who gives up the least for it, what they give up is opened again, and the best week seen is kept. */
    function walk(left, rand, steps, floor) {
      var best = { left: left.slice(), n: left.length, row: row.map(function (a) { return a.slice(); }), role: roleAt.map(function (a) { return a.slice(); }), hrs: hrs.slice() }, wait = [];
      for (var i = 0; i < N; i++) { wait[i] = []; for (var d = 0; d < D; d++) wait[i].push(-1); }
      for (var t = 0; t < steps && left.length && best.n > floor; t++) {
        var at = Math.floor(rand() * left.length), q = left[at], few = Infinity, who = -1, give = null, first = Math.floor(rand() * N);
        for (var n = 0; n < N; n++) { i = (first + n) % N; if (wait[i][q.d] > t) continue; var g = price(i, q.d, q.s, q.r); if (!g) continue; var c = g.length + (g.length ? rand() * 0.6 : 0); if (c < few) { few = c; who = i; give = g; if (!g.length) break; } }
        if (who < 0 || (give.length > 1 && rand() > 0.15)) continue;
        left.splice(at, 1); give.forEach(function (x) { left.push({ d: x, s: row[who][x], r: roleAt[who][x] }); take(who, x); wait[who][x] = t + 6 + Math.floor(rand() * 8); }); put(who, q.d, q.s, q.r);
        for (n = left.length - 1; n >= 0 && give.length; n--) for (i = 0; i < N; i++) if (row[i][left[n].d] < 0 && wait[i][left[n].d] <= t && fits(i, left[n].d, left[n].s, left[n].r)) { put(i, left[n].d, left[n].s, left[n].r); left.splice(n, 1); break; }
        if (left.length < best.n) best = { left: left.slice(), n: left.length, row: row.map(function (a) { return a.slice(); }), role: roleAt.map(function (a) { return a.slice(); }), hrs: hrs.slice() };
      }
      row = best.row; roleAt = best.role; hrs = best.hrs; return best.left;
    }
    /** The best whole week for person i out of the places still open, their own pinned days kept: every way their limits allow, tried once (a table over days, not a guess). */
    var heavy = [], looked = 0, early = Math.min.apply(null, st);
    function bestRow(i, worth) {
      var p = P[i], gain = [], d, n, m, at = [{ v: 0, last: -1, since: 0, run: Math.min(8, p.run), h: 0, up: null, c: null }];
      for (d = 0; d < D; d++) {
        gain[d] = []; if (pin[i][d]) { gain[d].push({ s: row[i][d], r: roleAt[i][d], v: 0 }); continue; }
        if (!p.away[d]) for (n = 0; n < S; n++) { if (p.not[n]) continue; var top = null; for (m = 0; m < roles.length; m++) if (p.can[m]) { var v = worth(d, n, m); if (v > 0 && (!top || v > top.v)) top = { s: n, r: m, v: v }; } if (top) gain[d].push(top); }
      }
      var own = p.run, held = []; for (d = 0; d < D; d++) { own = pin[i][d] ? own + 1 : 0; held.push(Math.max(w.rules.run, Math.min(8, own))); } // days in a row already written by hand, right or wrong
      for (d = 0; d < D; d++) {
        var next = new Map(), keep2 = function (x) { var k = ((x.last + 2) * 100 + x.since * 10 + x.run) * 20000 + Math.round(x.h * 100), o = next.get(k); if (!o || o.v < x.v) next.set(k, x); };
        looked += at.length * (gain[d].length + 1);
        at.forEach(function (x) {
          if (!pin[i][d]) { // a day off; once any shift may follow, which one came last no longer matters (last −2)
            var off = Math.min(9, x.since + 1), clear = x.last === -2 || (x.last >= 0 ? early + 24 * off - en[x.last] : p.prev ? early + 24 * (d + 1 - p.pd) - p.pe : 1e9) >= w.rules.rest;
            keep2({ v: x.v, last: clear ? -2 : x.last, since: clear ? 0 : off, run: 0, h: x.h, up: x, c: null });
          }
          gain[d].forEach(function (g) {
            var h = Math.round((x.h + ln[g.s]) * 100) / 100; if (!pin[i][d]) { if (h > p.max + 1e-6 || x.run + 1 > w.rules.run) return; var gap = x.last === -2 ? 1e9 : x.last >= 0 ? st[g.s] + 24 * x.since - en[x.last] : p.prev ? st[g.s] + 24 * (d - p.pd) - p.pe : 1e9; if (gap < w.rules.rest - 1e-6) return; }
            else if (Math.min(8, x.run + 1) > held[d]) return; else if (x.last >= 0 && !pin[i][d - x.since] && st[g.s] + 24 * x.since - en[x.last] < w.rules.rest - 1e-6) return;
            keep2({ v: x.v + g.v, last: g.s, since: 1, run: Math.min(8, x.run + 1), h: h, up: x, c: g });
          });
        });
        at = Array.from(next.values()); if (!at.length) return null;
      }
      var end = null; at.forEach(function (x) { if (x.h <= p.max + 1e-6 && (!end || x.v > end.v)) end = x; }); if (!end) return null;
      var cells = []; cells.worth = end.v; for (d = D - 1; d >= 0; d--) { cells[d] = end.c; end = end.up; } return cells;
    }
    /** (A place that stays open weighs a little more each time it is passed over, so the search goes after it instead of round it.)
        Where trading single days stops helping: two to four people's whole weeks are taken out and written again together, and kept when no fewer places are covered. */
    function rewrite(left, rand, steps, floor) {
      var open = [], d, n, i, k; heavy = []; var sum = 0; for (d = 0; d < D; d++) { heavy.push([]); for (n = 0; n < S; n++) heavy[d].push(roles.map(function () { return 1; })); open.push([]); for (n = 0; n < S; n++) { open[d].push([]); for (k = 0; k < roles.length; k++) open[d][n].push(0); } } left.forEach(function (q) { open[q.d][q.s][q.r]++; sum++; });
      var photo = function (n) { return { n: n, row: row.map(function (a) { return a.slice(); }), role: roleAt.map(function (a) { return a.slice(); }), hrs: hrs.slice() }; }, count = left.length, top = photo(count); if (N < 2) return count;
      for (var t = 0, stop = looked + steps * 1200; t < steps && looked < stop && count > floor; t++) { // work is counted, not timed, so a slow phone gives the same week
        var who = [], size = Math.min(N, 2 + Math.floor(rand() * 3)), seen = 0, q = null; for (d = 0; d < D; d++) for (n = 0; n < S; n++) for (k = 0; k < roles.length; k++) if (open[d][n][k] > 0 && rand() * ++seen < 1) q = [d, n, k];
        for (n = 0; n < 12 && !who.length && q && rand() < 0.9; n++) { i = Math.floor(rand() * N); if (P[i].can[q[2]] && !P[i].away[q[0]] && !P[i].not[q[1]]) who.push(i); } // one of them could take a place that is open
        while (who.length < size) { i = Math.floor(rand() * N); if (who.indexOf(i) < 0) who.push(i); }
        var was = who.map(function (i) { return { row: row[i].slice(), role: roleAt[i].slice(), hrs: hrs[i] }; }), c = count, m2 = sum, bad = false;
        if (t % 10 === 10 - 1) { sum = 0; for (d = 0; d < D; d++) for (n = 0; n < S; n++) for (k = 0; k < roles.length; k++) if (open[d][n][k] > 0) { heavy[d][n][k] += 0.02; sum += open[d][n][k] * heavy[d][n][k]; } m2 = sum; }
        who.forEach(function (i) { for (var d = 0; d < D; d++) if (row[i][d] >= 0 && !pin[i][d]) { open[d][row[i][d]][roleAt[i][d]]++; c++; m2 += heavy[d][row[i][d]][roleAt[i][d]]; take(i, d); } });
        who.forEach(function (i) { var cells = bad ? null : bestRow(i, function (d, n, m) { return open[d][n][m] > 0 ? heavy[d][n][m] * (1 + rand() * 0.12) : 0; }); if (!cells) { bad = true; return; } cells.forEach(function (g, d) { if (g && !pin[i][d]) { put(i, d, g.s, g.r); open[d][g.s][g.r]--; c--; m2 -= heavy[d][g.s][g.r]; } }); });
        if (!bad && (m2 <= sum + 1e-9 || rand() < 0.001)) { count = c; sum = m2; if (c < top.n) top = photo(c); continue; }
        who.forEach(function (i, n) { for (var d = 0; d < D; d++) { if (pin[i][d]) continue; if (row[i][d] >= 0) open[d][row[i][d]][roleAt[i][d]]++; if (was[n].row[d] >= 0) open[d][was[n].row[d]][was[n].role[d]]--; } row[i] = was[n].row; roleAt[i] = was[n].role; hrs[i] = was[n].hrs; });
      }
      if (count > top.n) { row = top.row; roleAt = top.role; hrs = top.hrs; } return Math.min(count, top.n);
    }
    /** Evens the hours out, then gives people the shift they like, by handing one shift over or trading two, and never at the price of a place or a rule. */
    function even() {
      var load = function (i) { return P[i].max > 0 ? hrs[i] / P[i].max : 1; }, cost = function (i) { var c = load(i) * load(i) * 10, d; if (P[i].wish >= 0) for (d = 0; d < D; d++) if (row[i][d] >= 0 && row[i][d] !== P[i].wish) c += 0.05; return c; };
      for (var pass = 0, better = true; better && pass < 40; pass++) {
        better = false;
        for (var i = 0; i < N; i++) for (var d = 0; d < D; d++) {
          if (row[i][d] < 0 || pin[i][d]) continue;
          for (var j = 0; j < N && row[i][d] >= 0; j++) {
            if (j === i || pin[j][d]) continue; var s = row[i][d], r = roleAt[i][d], was = cost(i) + cost(j), s2 = row[j][d], r2b = roleAt[j][d]; if (s2 === s && r2b === r) continue;
            take(i, d); if (s2 >= 0) take(j, d);
            if (fits(j, d, s, r) && (s2 < 0 || fits(i, d, s2, r2b))) { put(j, d, s, r); if (s2 >= 0) put(i, d, s2, r2b); if (cost(i) + cost(j) < was - 1e-6) { better = true; continue; } take(j, d); if (s2 >= 0) take(i, d); }
            put(i, d, s, r); if (s2 >= 0) put(j, d, s2, r2b);
          }
        }
      }
      var all = 0; for (var k = 0; k < N; k++) all += cost(k); return all;
    }
    /** Places no filling can close, counted day by day: people free that day against the places they could take. */
    function floor() {
      var sum = 0; for (var d = 0; d < D; d++) {
        var slots = []; w.shifts.forEach(function (s, n) { roles.forEach(function (r, m) { for (var k = ((w.need[s.id] || {})[r] || [])[d] || 0; k > 0; k--) slots.push([n, m]); }); });
        var of = []; var reach = function (q, seen) { for (var i = 0; i < N; i++) { if (seen[i] || P[i].away[d] || !P[i].can[slots[q][1]] || P[i].not[slots[q][0]]) continue; seen[i] = 1; if (of[i] === undefined || reach(of[i], seen)) { of[i] = q; return true; } } return false; };
        for (var q = 0; q < slots.length; q++) if (!reach(q, {})) sum++;
      } return sum;
    }
    /** The best mix of whole weeks for these people over these places, a person's week taken in parts if need be: a small linear programme over the weeks in `pool`, solved by the
        simplex method and given each person's best new week at its prices (bestRow, exact) until none helps. It returns how much of each week it takes and a ceiling.
        The ceiling is proven, however the prices were come by: every place has a price between 0 and 1, each person alone takes the week worth most to them at those prices, and
        what they gain together plus the prices of all the places is never less than the most places anyone could cover. Cutting the work short only makes it too careful. */
    function mix(need, who, pool, rounds, enough) {
      var at = Object.keys(need).map(Number).filter(function (k) { return need[k] > 0; }), line = {}, seat = {}, N1 = who.length, M = N1 + at.length, r, q, k, t, known = {}, rand = rng(5), ceiling = Infinity;
      who.forEach(function (i, k) { seat[i] = k; }); at.forEach(function (k, n) { line[k] = N1 + n; });
      var cols = []; function add(c) { var key = c.i + ':' + c.at.join(); if (known[key]) return false; known[key] = 1; cols.push({ c: c, worth: c.at.length, at: [seat[c.i]].concat(c.at.map(function (k) { return line[k]; })) }); return true; }
      pool.forEach(function (c) { if (seat[c.i] !== undefined && c.at.every(function (k) { return line[k] !== undefined; })) add(c); });
      var inv = new Float64Array(M * M), x = new Float64Array(M), base = [], cost = new Float64Array(M), y = new Float64Array(M), z = new Float64Array(M);
      for (r = 0; r < M; r++) { inv[r * M + r] = 1; x[r] = (r < N1 ? 1 : need[at[r - N1]]) + 1e-4 * (0.5 + rand()); base.push(-1 - r); }
      function duals() { y.fill(0); for (var r = 0; r < M; r++) if (cost[r]) for (var q = 0; q < M; q++) y[q] += cost[r] * inv[r * M + q]; }
      function simplex() {
        for (var turn = 0; turn < 4000; turn++) {
          duals(); var top = 1e-7, into = null, c, r, q, v;
          for (c = 0; c < cols.length; c++) { v = cols[c].worth; for (q = 0; q < cols[c].at.length; q++) v -= y[cols[c].at[q]]; if (v > top) { top = v; into = c; } }
          for (q = 0; q < M; q++) if (-y[q] > top) { top = -y[q]; into = -1 - q; } if (into === null) return;
          var list = into >= 0 ? cols[into].at : [-1 - into], out = -1, least = Infinity; for (r = 0; r < M; r++) { v = 0; for (q = 0; q < list.length; q++) v += inv[r * M + list[q]]; z[r] = v; if (v > 1e-9 && x[r] / v < least) { least = x[r] / v; out = r; } }
          if (out < 0) return; var pivot = z[out]; for (q = 0; q < M; q++) inv[out * M + q] /= pivot; x[out] /= pivot;
          for (r = 0; r < M; r++) if (r !== out && Math.abs(z[r]) > 1e-12) { v = z[r]; for (q = 0; q < M; q++) inv[r * M + q] -= v * inv[out * M + q]; x[r] -= v * x[out]; }
          base[out] = into; cost[out] = into >= 0 ? cols[into].worth : 0;
        }
      }
      var price = {}, mid = null, worth = function (d, n, m) { var k = d * 1000 + n * 10 + m; return need[k] > 0 ? 1 - price[k] : 0; };
      for (t = 0; t < rounds && ceiling > enough + 1 - 1e-6; t++) { // every other round looks nearer the best prices so far: the plain ones swing about
        simplex(); duals(); var lean = mid && t % 2 ? 0.6 : 0, top = 0, fresh = 0, now = {};
        at.forEach(function (k) { var v = Math.max(0, Math.min(1, y[line[k]])); now[k] = price[k] = lean ? lean * mid[k] + (1 - lean) * v : v; top += now[k] * need[k]; });
        for (q = 0; q < N1; q++) { var cells = bestRow(who[q], worth) || [], got = []; top += cells.worth || 0; // no week at all: what is written by hand already breaks their limits
          for (var d = 0; d < D; d++) if (cells[d] && !pin[who[q]][d]) got.push(d * 1000 + cells[d].s * 10 + cells[d].r); if (got.length) { var c = { i: who[q], at: got }; if (add(c)) { pool.push(c); fresh++; } } }
        if (top < ceiling - 1e-9) { ceiling = top; mid = now; } if (!fresh && !lean) break;
      }
      simplex(); var take = []; base.forEach(function (b, r) { if (b >= 0 && x[r] > 1e-3) take.push({ c: cols[b].c, x: x[r] }); }); return { ceiling: Math.floor(ceiling + 1e-6), take: take, rounds: t };
    }
    function wanted() { var need = {}; for (var d = 0; d < D; d++) for (var n = 0; n < S; n++) for (var m = 0; m < roles.length; m++) { var q = ((w.need[w.shifts[n].id] || {})[roles[m]] || [])[d] || 0; for (var i = 0; i < N; i++) if (row[i][d] === n && (roleAt[i][d] === m || roleAt[i][d] === roles[m])) q--; if (q > 0) need[d * 1000 + n * 10 + m] = q; } return need; }
    function everyone() { return P.map(function (_, i) { return i; }); }
    function count(need) { return Object.keys(need).reduce(function (a, k) { return a + need[k]; }, 0); }
    var weeks = [];
    /** The fewest places that must stay open whatever anyone does (with the cells of `keep` as they are), proven; `found` is the fewest left open so far. */
    function bound(found, rounds) { reset(); var low = keep ? 0 : floor(), need = wanted(), all = count(need); if (low >= found) return low; var a = mix(need, everyone(), weeks, rounds || 200, all - found); return Math.max(low, all - a.ceiling); }
    /** Fills the week from that mix: the weeks it takes whole are given out, then the one it leans on most, and the rest is worked out again for whoever is left. */
    function dive(seed, best) {
      var rand = rng(seed), done = 0; for (var n = 0; n < 5; n++) rand(); reset(); names(); var need = wanted(), who = everyone(), all = count(need);
      while (who.length) {
        var a = mix(need, who, weeks, done ? 12 : 60, 0); if (all - done - a.ceiling >= best) return null; if (!a.take.length) break; // no longer able to beat what we have
        var sure = a.take.filter(function (t) { return t.x > 0.99; }), lead = null, high = -1; if (!sure.length) { a.take.forEach(function (t) { var v = t.x + rand() * (seed > 1 ? 0.35 : 0.01) + t.c.at.length * 0.01; if (v > high) { high = v; lead = t; } }); sure = [lead]; }
        sure.forEach(function (t) { if (!t.c.at.every(function (k) { return need[k] > 0; }) || who.indexOf(t.c.i) < 0) return; t.c.at.forEach(function (k) { need[k]--; done++; put(t.c.i, Math.floor(k / 1000), Math.floor(k % 1000 / 10), k % 10); }); who.splice(who.indexOf(t.c.i), 1); });
      }
      var left = []; Object.keys(need).forEach(function (k) { for (var n = need[k]; n > 0; n--) left.push({ d: Math.floor(k / 1000), s: Math.floor(k % 1000 / 10), r: k % 10 }); }); return left;
    }
    function names() { for (var i = 0; i < N; i++) for (var d = 0; d < D; d++) if (roleAt[i][d] !== null) roleAt[i][d] = ri[roleAt[i][d]] === undefined ? -1 : ri[roleAt[i][d]]; }
    function plunge(seed, best, least) { var left = dive(seed, best); if (!left) return Infinity; if (left.length > least) left = walk(left, rng(seed), 200, least); return left.length > least ? rewrite(left, rng(seed), 60, least) : left.length; }
    function run(seed, steps, least) {
      var rand = rng(seed), open = [], i, d; for (i = 0; i < 5; i++) rand(); reset();
      w.shifts.forEach(function (s, n) { roles.forEach(function (r, m) { for (var d = 0; d < D; d++) { var need = ((w.need[s.id] || {})[r] || [])[d] || 0, have = 0; for (i = 0; i < N; i++) if (row[i][d] === n && roleAt[i][d] === r) have++; for (; have < need; have++) open.push({ d: d, s: n, r: m, k: rand() }); } }); });
      names();
      var left = []; while (open.length) { // the hardest place to fill goes first, to the person with the most room left
        var at = 0, few = Infinity; for (var o = 0; o < open.length && few >= 1; o++) { var q = open[o], c = q.k * 0.9; for (i = 0; i < N; i++) if (row[i][q.d] < 0 && fits(i, q.d, q.s, q.r)) c++; if (c < few) { few = c; at = o; } }
        var x = open.splice(at, 1)[0], to = -1, room = Infinity; for (i = 0; i < N; i++) if (row[i][x.d] < 0 && fits(i, x.d, x.s, x.r)) { var l = hrs[i] / (P[i].max || 1) + (seed > 1 ? rand() * 0.25 : 0); if (l < room) { room = l; to = i; } }
        if (to >= 0) put(to, x.d, x.s, x.r); else left.push(x);
      }
      if (left.length > least) left = walk(left, rand, steps, least);
      return left.length > least ? rewrite(left, rand, steps, least) : left.length;
    }
    function read() { var p = empty(w); for (var i = 0; i < N; i++) for (var d = 0; d < D; d++) if (row[i][d] >= 0) p[w.staff[i].id][d] = { s: w.shifts[row[i][d]].id, r: pin[i][d] ? keep[w.staff[i].id][d].r : roles[roleAt[i][d]] }; return p; }
    return { run: run, even: even, read: read, fits: fits, reset: reset, floor: floor, bound: bound, plunge: plunge };
  }
  /** The fewest places this week must leave open, whoever works when: proven, and never more than what is possible. */
  function least(w) { return solver(w, null).bound(Infinity); }
  /** Fills the week. Never breaks a rule: a place nobody may take stays open. `keep` is a plan whose cells stay as they are. The same week always gives the same plan.
      Returns the plan, the places it leaves open, and the fewest that must stay open (with `keep` as it is). When the two are equal nothing better exists; when they are
      not, something better may, and a higher `effort` looks longer. */
  function best(w, keep, effort) {
    var s = solver(w, keep), low = 0, plan = null, few = Infinity, cost = Infinity, same = 0, tries = 14 * (effort || 1);
    function take(left) { if (left > few || left === Infinity) return; if (left < few) same = 0; same++; var c = s.even(); if (left < few || c < cost - 1e-9) { few = left; cost = c; plan = s.read(); } }
    for (var n = 0; n < tries && (same < (low ? 3 : 5) || few > low); n++) { // a few fair ways to the same number, and the most even of them; or, while a better one may exist, on to the end
      var left = s.run(1 + n * 101, 60, low); take(left); if (!n) low = s.bound(few);
      if (left > low) take(s.plunge(1 + n * 7, few + 1, low));
    }
    return { plan: plan, open: few, least: low };
  }
  function fill(w, keep, effort) { return best(w, keep, effort).plan; }
  /** Someone cannot come on a day: their shift is taken off, the day is marked, and the replacements are ranked. */
  function absent(w, plan, id, d) {
    var w2 = Object.assign({}, w, { staff: w.staff.map(function (x) { return x.id === id ? Object.assign({}, x, { leave: (x.leave || []).concat(d) }) : x; }) });
    var p2 = clone(plan), held = p2[id][d]; p2[id][d] = null;
    return { week: w2, plan: p2, open: held, who: held ? candidates(w2, p2, d, held.s, held.r) : { can: [], cannot: [] }, swaps: held ? swaps(w2, p2, { d: d, s: held.s, r: held.r }, 3) : [] };
  }
  /** What the next week has to remember of this one, for each person: their last shift's day (−1 is the day before the next week starts), its end in hours from that day's midnight, and
      the days in a row they had worked by then. */
  function tail(w, plan) {
    var out = {}; w.staff.forEach(function (x) { var row = plan[x.id] || [], d = w.days - 1; while (d >= 0 && !row[d]) d--; if (d >= 0) out[x.id] = { day: d - w.days, end: shiftOf(w, row[d].s).end, run: runTo(w, x.id, row, d) }; else { var p = before(w, x.id); if (p) out[x.id] = { day: p.day - w.days, end: p.end, run: 0 }; } }); return out;
  }

  var api = { empty: empty, clone: clone, check: check, blocks: blocks, candidates: candidates, cover: cover, fill: fill, best: best, least: least, absent: absent, swaps: swaps, limits: limits, tail: tail, solver: solver, len: len, away: away, hoursOf: function (w, p, id) { return hours(w, p[id]); }, shiftOf: shiftOf, sample: sample };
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
  // the same file run as a worker (app.js): a big week is filled beside the page, so the page never stops answering
  if (typeof document === 'undefined' && typeof root.postMessage === 'function' && typeof root.importScripts === 'function') root.onmessage = function (m) { root.postMessage(m.data.ask === 'least' ? { n: m.data.n, ask: 'least', least: least(m.data.week) } : { n: m.data.n, found: best(m.data.week, m.data.keep, m.data.effort) }); };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
