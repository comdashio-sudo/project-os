/* Teacher Kit engine: pure, no document. One class after one test.
   c = {pass (share), of: {skill: questions}, pupils: [{id, right: {skill: answered right}}], apart: [[id, id]]} */
(function (root) {
  'use strict';
  var share = function (c, p, s) { return p.right[s] / c.of[s]; };
  function total(c, p) { var a = 0, b = 0; Object.keys(c.of).forEach(function (s) { a += p.right[s]; b += c.of[s]; }); return a / b; }
  /** Each skill: the class's share and who is under the pass mark, the weakest skill first. */
  function skills(c) { return Object.keys(c.of).map(function (s) { var low = c.pupils.filter(function (p) { return share(c, p, s) < c.pass; }); return { id: s, share: c.pupils.reduce(function (a, p) { return a + share(c, p, s); }, 0) / c.pupils.length, low: low.map(function (p) { return p.id; }) }; }).sort(function (a, b) { return a.share - b.share; }); }
  /** Again for the whole class when half of it or more is under the mark; a small group when fewer; nothing when none. */
  function plan(c, minutes) {
    var l = skills(c), out = l.map(function (s) { return { id: s.id, share: s.share, low: s.low, how: !s.low.length ? 'done' : s.low.length * 2 >= c.pupils.length ? 'class' : 'group' }; });
    var all = out.filter(function (s) { return s.how === 'class'; }), some = out.filter(function (s) { return s.how === 'group'; }), steps = [], left = minutes, put = function (id, m, skill) { if (m > 0) { steps.push({ id: id, min: m, skill: skill || null }); left -= m; } };
    put('warm', 5); var close = 5, body = left - close, teach = all.length ? Math.min(body, Math.round(body * (some.length ? 0.55 : 0.8) / 5) * 5) : 0;
    all.slice(0, 2).forEach(function (s, i, a) { put('teach', Math.floor(teach / a.length), s.id); });
    if (some.length) put('groups', left - close, some[0].id); else if (left - close > 0) put(all.length ? 'practice' : 'stretch', left - close, all.length ? all[0].id : null);
    put('exit', left); return { skills: out, steps: steps };
  }
  /** Even groups: strong with weak, no pair that must stay apart, sizes that differ by one at most. */
  function groups(c, n) {
    var list = c.pupils.map(function (p) { return { id: p.id, t: total(c, p) }; }).sort(function (a, b) { return b.t - a.t || (a.id < b.id ? -1 : 1); }), g = []; for (var i = 0; i < n; i++) g.push([]);
    list.forEach(function (p, k) { var turn = Math.floor(k / n), at = k % n; g[turn % 2 ? n - 1 - at : at].push(p); });
    var mean = function (x) { return x.reduce(function (a, p) { return a + p.t; }, 0) / (x.length || 1); }, clash = function () { return c.apart.reduce(function (a, r) { return a + (g.some(function (x) { return x.some(function (p) { return p.id === r[0]; }) && x.some(function (p) { return p.id === r[1]; }); }) ? 1 : 0); }, 0); };
    var cost = function () { var m = g.map(mean), top = Math.max.apply(null, m), low = Math.min.apply(null, m); return clash() * 10 + (top - low); }, now = cost();
    for (var better = true, turn = 0; better && turn < 40; turn++) { better = false; for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) for (var x = 0; x < g[a].length; x++) for (var y = 0; y < g[b].length; y++) { var t = g[a][x]; g[a][x] = g[b][y]; g[b][y] = t; var k = cost(); if (k < now - 1e-9) { now = k; better = true; } else { g[b][y] = g[a][x]; g[a][x] = t; } } }
    return g.map(function (x) { return { pupils: x.map(function (p) { return p.id; }), share: mean(x) }; });
  }
  function help(c, helperMin) { // pairs a pupil who has a skill with one who does not
    var s = skills(c)[0], has = c.pupils.filter(function (p) { return share(c, p, s.id) >= (helperMin || 0.75); }).map(function (p) { return p.id; }), out = []; s.low.forEach(function (id, i) { if (has[i] && !c.apart.some(function (r) { return r.indexOf(id) >= 0 && r.indexOf(has[i]) >= 0; })) out.push([has[i], id]); }); return { skill: s.id, pairs: out };
  }
  function sample() {
    var R = [[4, 3, 4, 3, 2], [2, 1, 3, 1, 1], [4, 4, 4, 4, 3], [3, 1, 4, 2, 1], [1, 0, 2, 1, 0], [4, 2, 3, 3, 1], [3, 2, 4, 2, 2], [4, 1, 4, 3, 1], [2, 2, 3, 0, 1], [4, 4, 3, 4, 3], [3, 1, 3, 2, 0], [4, 2, 4, 3, 2], [2, 0, 4, 1, 1], [4, 3, 4, 4, 2], [3, 2, 2, 3, 1], [4, 1, 4, 2, 2], [1, 1, 3, 2, 0], [4, 3, 4, 3, 3], [3, 1, 4, 3, 1], [4, 2, 4, 2, 1]], K = ['add', 'word', 'shape', 'fraction', 'percent'];
    return { pass: 0.5, of: { add: 4, word: 4, shape: 4, fraction: 4, percent: 3 }, pupils: R.map(function (r, i) { var o = {}; K.forEach(function (k, j) { o[k] = r[j]; }); return { id: i, right: o }; }), apart: [[1, 8], [4, 16]] };
  }
  var api = { share: share, total: total, skills: skills, plan: plan, groups: groups, help: help, sample: sample };
  root.TeacherEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
