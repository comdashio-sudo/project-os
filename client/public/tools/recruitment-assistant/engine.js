/* Recruitment Assistant engine: pure, no document. Every criterion is scored 0 to 1 by a written rule, never by a guess.
   job = {pay (most a month), start (weeks), needs: [{id, kind: 'years' | 'level' | 'yes', want, weight 0..5, must: bool}]}, people: [{id, pay, start, has: {need: value}}] */
(function (root) {
  'use strict';
  /** One need for one person: years reach full marks at what the job wants, a level is out of 5, yes is all or nothing. */
  function mark(need, v) {
    if (v === undefined || v === null) return null; // not answered: never counted as a no
    if (need.kind === 'yes') return v ? 1 : 0;
    return Math.max(0, Math.min(1, v / need.want));
  }
  function judge(job, p) {
    var sum = 0, got = 0, stop = [], ask = [], parts = job.needs.map(function (n) {
      var m = mark(n, p.has[n.id]); if (m === null) ask.push(n.id); else if (n.must && m < 1) stop.push(n.id);
      sum += n.weight; got += n.weight * (m || 0); return { id: n.id, mark: m, points: n.weight * (m || 0), of: n.weight };
    });
    if (p.pay > job.pay) stop.push('pay'); if (p.start > job.start) stop.push('start');
    return { id: p.id, score: sum ? got / sum : 0, best: sum ? (got + ask.reduce(function (a, id) { return a + job.needs.filter(function (n) { return n.id === id; })[0].weight; }, 0)) / sum : 0, stop: stop, ask: ask, parts: parts };
  }
  function rank(job, people) { return people.map(function (p) { return judge(job, p); }).sort(function (a, b) { return (a.stop.length > 0) - (b.stop.length > 0) || b.score - a.score || (a.id < b.id ? -1 : 1); }); }
  /** Does the first place hold when any one weight moves by one? The needs that would change it, with who would lead. */
  function sturdy(job, people) {
    var first = rank(job, people)[0], out = []; if (!first || first.stop.length) return { holds: false, moves: [] };
    job.needs.forEach(function (n) { [-1, 1].forEach(function (d) { var w = n.weight + d; if (w < 0 || w > 5) return; var j = Object.assign({}, job, { needs: job.needs.map(function (x) { return x === n ? Object.assign({}, x, { weight: w }) : x; }) }), top = rank(j, people)[0]; if (top.id !== first.id) out.push({ need: n.id, by: d, who: top.id }); }); });
    return { holds: !out.length, moves: out };
  }
  /** What to ask this person: first what they left out, then where they are furthest below the job, the heaviest first. */
  function ask(job, p, most) { var j = judge(job, p); return j.parts.filter(function (x) { return x.of > 0 && (x.mark === null || x.mark < 1); }).sort(function (a, b) { return (a.mark === null ? 0 : 1) - (b.mark === null ? 0 : 1) || (b.of - b.points) - (a.of - a.points); }).slice(0, most || 3).map(function (x) { return { need: x.id, why: x.mark === null ? 'missing' : 'weak' }; }); }
  function sample() {
    var P = function (id, pay, start, sales, excel, english, lead, car) { var h = { sales: sales, excel: excel, english: english, lead: lead, car: car }; Object.keys(h).forEach(function (k) { if (h[k] === undefined) delete h[k]; }); return { id: id, pay: pay, start: start, has: h }; };
    return { job: { pay: 8500, start: 6, needs: [{ id: 'sales', kind: 'years', want: 4, weight: 5, must: false }, { id: 'excel', kind: 'level', want: 4, weight: 3, must: false }, { id: 'english', kind: 'level', want: 3, weight: 2, must: false }, { id: 'lead', kind: 'years', want: 2, weight: 3, must: false }, { id: 'car', kind: 'yes', want: 1, weight: 1, must: true }] },
      people: [P('p1', 8000, 4, 5, 3, 4, 1, true), P('p2', 7200, 2, 3, 5, 3, 0, true), P('p3', 9800, 4, 8, 4, 4, 4, true), P('p4', 7800, 4, 4, 4, 2, 2, true), P('p5', 6500, 1, 1, 4, 5, 0, true), P('p6', 8300, 6, 6, 2, 3, undefined, true), P('p7', 7000, 3, 4, 3, 3, 1, false), P('p8', 8400, 8, 5, 5, 4, 3, true)] };
  }
  var api = { mark: mark, judge: judge, rank: rank, sturdy: sturdy, ask: ask, sample: sample };
  root.HireEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
