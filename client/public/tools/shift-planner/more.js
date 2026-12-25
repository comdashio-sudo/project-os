/* «What would cover more?»: when a week's open places are proven to be the fewest this team can leave, the two changes that help most, each worked out by filling the week again
   with the same engine (engine.js, unchanged) and never guessed: one new person in one role, and one person's hour limit raised. Pure; run beside the page as a worker.
   Every role and every person is tried. more(week, open, said) -> {now, hire: {role, hours, cells: [{day, shift}], open, sure} | null, raise: {id, from, to, open, sure} | null} */
(function (root) {
  'use strict';
  var worker = typeof document === 'undefined' && typeof root.importScripts === 'function', LIMIT = 48, EXTRA = 2, TOP = 60; // a new person starts at the limit a new name gets on the page; a raise is one or two shifts, and never past 60 hours
  if (worker) root.importScripts('engine.js' + (root.location ? root.location.search : ''));
  var E = root.ShiftEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function r2(n) { return Math.round(n * 100) / 100; }
  /** Every total of hours these shifts can add up to in a week, up to `top`. */
  function totals(w, not, top) {
    var lens = w.shifts.filter(function (s) { return not.indexOf(s.id) < 0; }).map(E.len), all = { 0: 1 }, now = [0];
    for (var n = 0; n < w.days; n++) { var next = {}; now.forEach(function (h) { lens.forEach(function (l) { var t = r2(h + l); if (t <= top + 1e-9) next[t] = all[t] = 1; }); }); now = Object.keys(next).map(Number); }
    return Object.keys(all).map(Number).sort(function (a, b) { return a - b; });
  }
  function put(w, x) { var had = false, staff = w.staff.map(function (y) { if (y.id === x.id) { had = true; return x; } return y; }); return Object.assign({}, w, { staff: had ? staff : staff.concat(x) }); }
  /** Can this team leave `most` places open or fewer? {open, plan} when a filling shows it, false when the engine proves it cannot, null when neither was reached. */
  function reach(w, most) {
    if (most < 0) return false; var s = E.solver(w, null), low = 0, got = null; function take(left) { if (left <= most && (!got || left < got.open)) got = { open: left, plan: s.read() }; }
    take(s.run(1, 60, 0)); if (got) return got; low = s.bound(most + 1); if (low > most) return false;
    for (var n = 0; n < 14 && !got; n++) { if (n) take(s.run(1 + n * 101, 60, low)); if (!got) take(s.plunge(1 + n * 7, most + 1, low)); } return got;
  }
  function limit(x, max) { return Object.assign({}, x, { max: max }); }
  /** The jobs, one filling of the week each, so that a page without a worker can stop between them. */
  function start(w, open) {
    var out = { now: open, hire: null, raise: null }, sure = { hire: true, raise: true }, roles = {}, seen = {}, best = { hire: [], raise: [] }, jobs = [];
    w.shifts.forEach(function (s) { Object.keys(w.need[s.id] || {}).forEach(function (r) { if (w.need[s.id][r].some(function (n) { return n > 0; })) roles[r] = 1; }); });
    Object.keys(roles).forEach(function (r) { jobs.push({ kind: 'hire', x: { id: '_new', roles: [r], off: [], leave: [], not: [], max: LIMIT, wish: null }, low: 0 }); });
    w.staff.forEach(function (x) {
      var able = w.shifts.filter(function (s) { return (x.not || []).indexOf(s.id) < 0; }).map(E.len); if (!able.length || x.max >= TOP || !x.roles.some(function (r) { return roles[r]; })) return;
      var twin = JSON.stringify([x.roles.slice().sort(), x.off, x.leave, x.not, x.max, (w.prev || {})[x.id] || 0]); if (seen[twin]) return; seen[twin] = 1; // two people alike in everything give the same answer
      jobs.push({ kind: 'raise', x: limit(x, Math.min(TOP, r2(x.max + EXTRA * Math.max.apply(null, able)))), low: x.max });
    });
    var total = jobs.length, done = 0;
    /** Is this change better than the best so far: fewer left open, or as few for a smaller change? The change is then made as small as gives the same. */
    function tried(job) {
      var was = best[job.kind][0], few = was ? was.open : open, steps = totals(w, job.x.not || [], job.x.max).filter(function (h) { return h > job.low; }), hi = steps.length - 1, lo = 0, found = null, t; if (hi < 0) return;
      function look(n, most) { var got = reach(put(w, limit(job.x, steps[n])), most); if (got === null) sure[job.kind] = false; return got; }
      while ((t = look(hi, few - 1))) { found = t; few = t.open; }
      if (!found) { if (!was) return; while (hi >= 0 && steps[hi] - job.low >= was.more - 1e-9) hi--; if (hi < 0 || !(found = look(hi, few))) return; }
      while (lo < hi) { var mid = (lo + hi) >> 1; t = look(mid, few); if (t) { hi = mid; found = t; } else lo = mid + 1; }
      best[job.kind] = [{ x: job.x, open: few, hours: steps[hi], more: steps[hi] - job.low, plan: found.plan }];
    }
    return {
      total: total,
      step: function () { if (done >= total) return false; tried(jobs[done++]); return done < total; },
      at: function () { return done; },
      end: function () {
        var h = best.hire[0], r = best.raise[0];
        if (h) out.hire = { role: h.x.roles[0], hours: h.hours, open: h.open, sure: sure.hire, cells: h.plan._new.map(function (c, d) { return c ? { day: d, shift: c.s } : null; }).filter(Boolean) };
        if (r) out.raise = { id: r.x.id, from: w.staff.filter(function (y) { return y.id === r.x.id; })[0].max, to: r.hours, open: r.open, sure: sure.raise }; out.sure = sure; return out;
      }
    };
  }
  function more(w, open, said) { var m = start(w, open); while (m.step()) if (said) said(m.at(), m.total); return m.end(); }
  root.ShiftMore = { more: more, start: start, LIMIT: LIMIT, TOP: TOP };
  if (worker) root.onmessage = function (m) { var d = m.data; root.postMessage({ key: d.key, more: more(d.week, d.open, function (n, of) { root.postMessage({ key: d.key, done: n, of: of }); }) }); };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ShiftMore;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
