/* The buyer's own team, as they typed it, and what follows from it: pure, no document. The page keeps it in this browser and nowhere else.
   team = {v: 1, first: weekday the week starts on (0 Sunday), n: next id, shifts: [{id, name, from, to, brk}] (minutes from midnight, brk in minutes), roles: [{id, name}],
           staff: [{id, name, roles, off: [weekday], leave: ['2026-12-27'], not: [shiftId], max, wish}], need: {shiftId: {roleId: [7 by weekday]}}, rules: {rest, run},
           weeks: {'2026-12-27': {plan, past?: {week, names}}}} */
(function (root) {
  'use strict';
  var E = root.ShiftEngine || (typeof require !== 'undefined' ? require('./engine.js') : null), DAY = 864e5, MAX = { staff: 60, shifts: 6, roles: 8 };
  function ms(iso) { return Date.parse(iso + 'T00:00:00Z'); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function add(day, n) { return iso(ms(day) + n * DAY); }
  /** The first day of the week that holds this day. */
  function weekStart(T, day) { return add(day, -((new Date(ms(day)).getUTCDay() - T.first + 7) % 7)); }
  function weekday(T, d) { return (T.first + d) % 7; }
  function blank(first, role) { return { v: 1, first: first, n: 2, shifts: [], roles: [{ id: 'r1', name: role }], staff: [], need: {}, rules: { rest: 11, run: 6 }, weeks: {} }; }
  function id(T, kind) { return kind + T.n++; }
  function zeros(n) { return [n, n, n, n, n, n, n]; }
  function addShift(T, name, from, to, need) { var s = { id: id(T, 's'), name: name, from: from, to: to, brk: 0 }; T.shifts.push(s); T.need[s.id] = {}; T.roles.forEach(function (r) { T.need[s.id][r.id] = zeros(need || 0); }); return s; }
  function addRole(T, name) { var r = { id: id(T, 'r'), name: name }; T.roles.push(r); T.shifts.forEach(function (s) { T.need[s.id][r.id] = zeros(0); }); return r; }
  function clean(name) { return String(name || '').replace(/\s+/g, ' ').trim(); }
  /** Adds people from a pasted list, one name to a line. A name already on the team, or twice in the list, is given back, not added. */
  function addStaff(T, text) {
    var added = [], twice = [], over = 0, seen = {}; T.staff.forEach(function (x) { seen[key(x.name)] = 1; });
    String(text).split(/[\n\r،,;؛\t]+/).map(clean).filter(Boolean).forEach(function (name) {
      if (seen[key(name)]) { twice.push(name); return; } if (T.staff.length >= MAX.staff) { over++; return; }
      seen[key(name)] = 1; var x = { id: id(T, 'p'), name: name, roles: [T.roles[0].id], off: [], leave: [], not: [], max: 48, wish: null }; T.staff.push(x); added.push(x);
    }); return { added: added, twice: twice, over: over };
  }
  function key(name) { return clean(name).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652\u0640]/g, ''); }
  function drop(T, kind, what) {
    T[kind] = T[kind].filter(function (x) { return x.id !== what; });
    if (kind === 'shifts') { delete T.need[what]; T.staff.forEach(function (x) { x.not = x.not.filter(function (s) { return s !== what; }); if (x.wish === what) x.wish = null; }); }
    if (kind === 'roles') { Object.keys(T.need).forEach(function (s) { delete T.need[s][what]; }); T.staff.forEach(function (x) { x.roles = x.roles.filter(function (r) { return r !== what; }); if (!x.roles.length && T.roles.length === 1) x.roles = [T.roles[0].id]; }); }
  }
  /** Hours from start to end; an end at or before the start is the next day's. */
  function span(s) { var to = s.to <= s.from ? s.to + 1440 : s.to; return { start: s.from / 60, end: to / 60 }; }
  /** What has to be put right before a week can be filled: every one of them, each naming what it is about. */
  function problems(T) {
    var out = [], any = false;
    if (!T.shifts.length) out.push({ code: 'noShift', at: 'shifts' });
    T.shifts.forEach(function (s, i) {
      if (!clean(s.name)) out.push({ code: 'shiftName', at: 'shifts', id: s.id, n: i + 1 });
      if (s.from === null || s.to === null || !isFinite(s.from) || !isFinite(s.to)) out.push({ code: 'shiftTime', at: 'shifts', id: s.id, name: s.name, n: i + 1 });
      else if (s.from === s.to) out.push({ code: 'shiftSame', at: 'shifts', id: s.id, name: s.name, n: i + 1 });
      else if (!(s.brk >= 0) || s.brk / 60 >= span(s).end - span(s).start) out.push({ code: 'shiftBreak', at: 'shifts', id: s.id, name: s.name, n: i + 1 });
      T.roles.forEach(function (r) { (T.need[s.id][r.id] || []).forEach(function (n) { if (n > 0) any = true; }); });
    });
    twice(T.shifts).forEach(function (n) { out.push({ code: 'shiftTwice', at: 'shifts', name: n }); });
    T.roles.forEach(function (r, i) { if (!clean(r.name)) out.push({ code: 'roleName', at: 'need', id: r.id, n: i + 1 }); }); twice(T.roles).forEach(function (n) { out.push({ code: 'roleTwice', at: 'need', name: n }); });
    if (T.shifts.length && !any) out.push({ code: 'noNeed', at: 'need' });
    if (!T.staff.length) out.push({ code: 'noStaff', at: 'staff' });
    T.staff.forEach(function (x, i) {
      if (!clean(x.name)) out.push({ code: 'staffName', at: 'staff', id: x.id, n: i + 1 });
      if (!x.roles.length) out.push({ code: 'staffRole', at: 'staff', id: x.id, name: x.name });
      if (!(x.max > 0)) out.push({ code: 'staffMax', at: 'staff', id: x.id, name: x.name });
    });
    twice(T.staff).forEach(function (n) { out.push({ code: 'staffTwice', at: 'staff', name: n }); });
    return out;
  }
  function twice(list) { var seen = {}, out = []; list.forEach(function (x) { var k = key(x.name); if (!k) return; if (seen[k] === 1) out.push(clean(x.name)); seen[k] = (seen[k] || 0) + 1; }); return out; }

  /** The team as the engine reads it, for the week that starts on this day, with what the week before leaves behind. */
  function week(T, start) {
    var kept = T.weeks[start]; if (kept && kept.past) return kept.past.week;
    return {
      days: 7, rules: { rest: T.rules.rest, run: T.rules.run }, prev: before(T, start),
      shifts: T.shifts.map(function (s) { var p = span(s); return { id: s.id, start: p.start, end: p.end, brk: s.brk || 0 }; }),
      need: T.shifts.reduce(function (all, s) { all[s.id] = {}; T.roles.forEach(function (r) { var by = T.need[s.id][r.id] || zeros(0); all[s.id][r.id] = by.map(function (_, d) { return by[weekday(T, d)]; }); }); return all; }, {}),
      staff: T.staff.map(function (x) {
        var off = [], leave = []; for (var d = 0; d < 7; d++) { if (x.off.indexOf(weekday(T, d)) >= 0) off.push(d); if (x.leave.indexOf(add(start, d)) >= 0) leave.push(d); }
        return { id: x.id, roles: x.roles.slice(), off: off, leave: leave, not: x.not.slice(), max: x.max, wish: x.wish };
      })
    };
  }
  function before(T, start) { var p = add(start, -7); return T.weeks[p] ? E.tail(week(T, p), plan(T, p)) : {}; }
  /** The saved plan of a week, without anyone, any shift or any role that is no longer on the team. */
  function plan(T, start) {
    var kept = T.weeks[start]; if (kept && kept.past) return kept.plan;
    var p = {}, S = {}, R = {}; T.shifts.forEach(function (s) { S[s.id] = 1; }); T.roles.forEach(function (r) { R[r.id] = 1; });
    T.staff.forEach(function (x) { var row = (kept && kept.plan[x.id]) || []; p[x.id] = [0, 1, 2, 3, 4, 5, 6].map(function (d) { var c = row[d]; return c && S[c.s] && R[c.r] ? { s: c.s, r: c.r } : null; }); }); return p;
  }
  function names(T) { var n = {}; T.staff.concat(T.shifts, T.roles).forEach(function (x) { n[x.id] = clean(x.name); }); return n; }
  function keep(T, start, p) { var some = Object.keys(p).some(function (k) { return p[k].some(Boolean); }); if (some) T.weeks[start] = { plan: p }; else delete T.weeks[start]; }
  /** Weeks that have ended are closed with the team and the hours they were worked under: a shift changed next month never rewrites last month. */
  function close(T, today) {
    var done = false; Object.keys(T.weeks).sort().forEach(function (start) { if (add(start, 6) < today && !T.weeks[start].past) { var w = week(T, start), p = plan(T, start); T.weeks[start] = { plan: p, past: { week: w, names: names(T) } }; done = true; } }); return done;
  }
  /** A team read back from the browser, or null when it is not one we wrote. */
  function read(text) {
    try {
      var T = JSON.parse(text); if (!T || T.v !== 1 || !Array.isArray(T.shifts) || !Array.isArray(T.roles) || !T.roles.length || !Array.isArray(T.staff) || !T.need || !T.rules || !T.weeks) return null;
      T.shifts.forEach(function (s) { T.need[s.id] = T.need[s.id] || {}; T.roles.forEach(function (r) { if (!Array.isArray(T.need[s.id][r.id])) T.need[s.id][r.id] = zeros(0); }); }); return T;
    } catch (e) { return null; }
  }
  root.ShiftTeam = { MAX: MAX, add: add, weekStart: weekStart, weekday: weekday, blank: blank, addShift: addShift, addRole: addRole, addStaff: addStaff, drop: drop, problems: problems, week: week, plan: plan, names: names, keep: keep, close: close, read: read, clean: clean, span: span };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ShiftTeam;
})(typeof window !== 'undefined' ? window : globalThis);
