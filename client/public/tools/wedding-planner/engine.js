/* Wedding Planner engine: pure, no document.
   p = {budget, invited, coming (share that comes), weeks (left until the day), items: [{id, fixed, each (per guest)}], tasks: [{id, before (weeks before the day), takes (weeks), after: [task]}],
        cap (seats a table), tables, groups: [{id, side, size}], apart: [[a, b]], near: [[a, b]]} */
(function (root) {
  'use strict';
  function guests(p) { return Math.round(p.invited * p.coming); }
  function cost(p, g) {
    var n = g === undefined ? guests(p) : g, lines = p.items.map(function (i) { return { id: i.id, amount: i.fixed + i.each * n, each: i.each, fixed: i.fixed }; }), total = lines.reduce(function (a, l) { return a + l.amount; }, 0);
    var fixed = p.items.reduce(function (a, i) { return a + i.fixed; }, 0), each = p.items.reduce(function (a, i) { return a + i.each; }, 0);
    return { guests: n, lines: lines, total: total, left: p.budget - total, each: each, fixed: fixed, most: each > 0 ? Math.max(0, Math.floor((p.budget - fixed) / each + 1e-9)) : null };
  }
  /** Every task with the last week it can start and still be ready; `late` when that week has passed. */
  function timeline(p) {
    var T = {}, out = {}; p.tasks.forEach(function (t) { T[t.id] = t; });
    // a task others wait for must end before the earliest of them starts
    function latest(id) { if (out[id] !== undefined) return out[id]; var t = T[id], end = t.before; p.tasks.forEach(function (u) { if ((u.after || []).indexOf(id) >= 0) end = Math.max(end, latest(u.id)); }); return (out[id] = end + t.takes); }
    p.tasks.forEach(function (t) { latest(t.id); });
    return p.tasks.map(function (t) { return { id: t.id, start: out[t.id], end: out[t.id] - t.takes, takes: t.takes, late: Math.max(0, out[t.id] - p.weeks), now: p.weeks <= out[t.id] }; }).sort(function (a, b) { return b.start - a.start || b.end - a.end; });
  }
  function breaks(p, plan) { // rules a seating breaks: {rule, a, b, table}
    var at = {}, out = []; plan.forEach(function (t, i) { t.forEach(function (x) { (at[x.id] = at[x.id] || []).push(i); }); });
    p.apart.forEach(function (r) { (at[r[0]] || []).forEach(function (i) { if ((at[r[1]] || []).indexOf(i) >= 0) out.push({ rule: 'apart', a: r[0], b: r[1], table: i }); }); });
    p.near.forEach(function (r) { if (!(at[r[0]] || []).some(function (i) { return (at[r[1]] || []).indexOf(i) >= 0; })) out.push({ rule: 'near', a: r[0], b: r[1] }); });
    plan.forEach(function (t, i) { var n = t.reduce(function (a, x) { return a + x.size; }, 0); if (n > p.cap) out.push({ rule: 'full', table: i, by: n - p.cap }); });
    return out;
  }
  function rng(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /** Seats every family at the fewest tables the rules allow; a family is split only when no table can hold it whole. */
  function seat(p, rounds) {
    var parent = {}; p.groups.forEach(function (g) { parent[g.id] = g.id; });
    var find = function (x) { return parent[x] === x ? x : (parent[x] = find(parent[x])); };
    p.near.forEach(function (r) { parent[find(r[0])] = find(r[1]); });
    var sets = {}; p.groups.forEach(function (g) { var k = find(g.id); (sets[k] = sets[k] || []).push(g); });
    var units = []; Object.keys(sets).forEach(function (k) { var l = sets[k], n = l.reduce(function (a, g) { return a + g.size; }, 0); if (n <= p.cap) units.push({ list: l.map(function (g) { return { id: g.id, side: g.side, size: g.size }; }), size: n }); else l.forEach(function (g) { var rest = g.size; while (rest > 0) { var x = Math.min(rest, p.cap); units.push({ list: [{ id: g.id, side: g.side, size: x }], size: x }); rest -= x; } }); });
    var bad = function (t, u) { return p.apart.some(function (r) { var has = function (l, id) { return l.some(function (x) { return x.id === id; }); }; return has(t, r[0]) && has(u.list, r[1]) || has(t, r[1]) && has(u.list, r[0]); }); };
    var best = null, rand = rng(7);
    for (var k = 0; k < (rounds || 120); k++) {
      var order = units.map(function (u) { return { u: u, k: u.size + (k ? rand() * 5 : 0) }; }).sort(function (a, b) { return b.k - a.k; }), tables = [];
      order.forEach(function (o) {
        var pick = -1, score = -1e9; tables.forEach(function (t, i) { var room = p.cap - t.n; if (room < o.u.size || bad(t.list, o.u)) return; var same = t.list.every(function (x) { return x.side === o.u.list[0].side; }) ? 6 : 0, s = same - (room - o.u.size); if (s > score) { score = s; pick = i; } });
        if (pick < 0) { tables.push({ n: 0, list: [] }); pick = tables.length - 1; } tables[pick].list = tables[pick].list.concat(o.u.list); tables[pick].n += o.u.size;
      });
      var mixed = tables.filter(function (t) { return t.list.some(function (x) { return x.side !== t.list[0].side; }); }).length, plan = tables.map(function (t) { return t.list; }), s = tables.length * 100 + breaks(p, plan).length * 1000 + mixed;
      if (!best || s < best.s) best = { s: s, plan: plan, mixed: mixed };
    }
    best.plan.sort(function (a, b) { return a[0].side < b[0].side ? -1 : a[0].side > b[0].side ? 1 : 0; });
    var used = best.plan.length, people = p.groups.reduce(function (a, g) { return a + g.size; }, 0);
    return { plan: best.plan, tables: used, short: Math.max(0, used - p.tables), people: people, empty: used * p.cap - people, broken: breaks(p, best.plan), mixed: best.mixed };
  }
  function sample() {
    return { budget: 120000, invited: 180, coming: 1, weeks: 18, cap: 10, tables: 10,
      items: [{ id: 'hall', fixed: 32000, each: 0 }, { id: 'food', fixed: 0, each: 260 }, { id: 'dress', fixed: 14000, each: 0 }, { id: 'photo', fixed: 9500, each: 0 }, { id: 'flowers', fixed: 8000, each: 25 }, { id: 'music', fixed: 6000, each: 0 }, { id: 'cards', fixed: 600, each: 12 }],
      tasks: [{ id: 'hall', before: 12, takes: 3, after: [] }, { id: 'list', before: 6, takes: 2, after: [] }, { id: 'photo', before: 10, takes: 2, after: ['hall'] }, { id: 'dress', before: 2, takes: 10, after: [] }, { id: 'menu', before: 4, takes: 1, after: ['hall'] }, { id: 'cards', before: 5, takes: 2, after: ['hall', 'list'] }, { id: 'confirm', before: 2, takes: 2, after: ['cards'] }, { id: 'seats', before: 1, takes: 1, after: ['confirm'] }, { id: 'rehearse', before: 0, takes: 1, after: ['seats'] }],
      groups: [{ id: 'g1', side: 'a', size: 7 }, { id: 'g2', side: 'a', size: 6 }, { id: 'g3', side: 'a', size: 4 }, { id: 'g4', side: 'a', size: 5 }, { id: 'g5', side: 'a', size: 3 }, { id: 'g6', side: 'a', size: 8 }, { id: 'g7', side: 'a', size: 4 }, { id: 'g8', side: 'b', size: 6 }, { id: 'g9', side: 'b', size: 9 }, { id: 'g10', side: 'b', size: 4 }, { id: 'g11', side: 'b', size: 5 }, { id: 'g12', side: 'b', size: 2 }, { id: 'g13', side: 'b', size: 7 }, { id: 'g14', side: 'b', size: 3 }],
      apart: [['g2', 'g3'], ['g8', 'g10']], near: [['g5', 'g1'], ['g12', 'g13']] };
  }
  var api = { guests: guests, cost: cost, timeline: timeline, seat: seat, breaks: breaks, sample: sample };
  root.WeddingEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
