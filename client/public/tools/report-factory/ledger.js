/* Report Factory, the periods: which are closed, what an old one has become since, and one period against the one before. Pure: no document, no storage, no clock.
   A closed period is never written again. What a later file says differently about it is a correction, kept with the period that brought it.
   book = {set, closed: [{id, seq, at, history, upto, lines: [{d, s: [..], g: [..]}], fixes: [{of, add: [..], gone: [..]}], blocks, …}]} · figures are whole numbers (ReportTable.K to one) */
(function (root) {
  'use strict';
  var C = root.CollectReader, T = root.ReportTable, add = C.addDays, two = function (n) { return (n < 10 ? '0' : '') + n; };

  /* ---- the calendar: a month is «2026-03»; a week is the day it starts, «2026-03-01» ---- */
  var dow = function (d) { return new Date(Date.parse(d + 'T00:00:00Z')).getUTCDay(); };
  function idOf(d, set) { return set.every === 'week' ? add(d, -((dow(d) - (set.weekStart || 0) + 7) % 7)) : d.slice(0, 7); }
  function start(id) { return id.length === 7 ? id + '-01' : id; }
  function shift(id, n) { if (id.length > 7) return add(id, 7 * n); var m = +id.slice(0, 4) * 12 + +id.slice(5) - 1 + n; return Math.floor(m / 12) + '-' + two(m % 12 + 1); }
  function end(id) { return add(start(shift(id, 1)), -1); }
  /** The same period a year before: the month of last year, or the week 52 weeks back (it starts on the same day of the week). */
  function yearAgo(id) { return id.length === 7 ? shift(id, -12) : shift(id, -52); }
  var days = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };

  /* ---- lines ---- */
  var sig = function (x) { return (x.d || '') + '\u0001' + x.s.join(',') + '\u0001' + x.g.map(T.key).join('\u0001'); }, bare = function (x) { return { d: x.d, s: x.s, g: x.g }; };
  /** Lines of `now` that are not in `was`, and lines of `was` that are not in `now`; two alike count twice. */
  function differ(was, now) { var left = {}; was.forEach(function (x) { (left[sig(x)] = left[sig(x)] || []).push(x); }); var more = now.filter(function (x) { var l = left[sig(x)]; if (l && l.length) { l.pop(); return false; } return true; }), gone = []; Object.keys(left).forEach(function (k) { gone = gone.concat(left[k]); }); return { add: more, gone: gone }; }
  /** The same differences in words a person uses: a line that kept its day and names, or its day and figures, was changed; the rest were added or taken out. */
  function told(diff) {
    var gone = diff.gone.slice(), changed = [], added = [], near = function (x, y) { return x.d === y.d && (x.g.map(T.key).join('|') === y.g.map(T.key).join('|') || x.s.join() === y.s.join()); };
    diff.add.forEach(function (x) { var i = -1; gone.some(function (y, k) { if (near(x, y)) { i = k; return true; } return false; }); if (i >= 0) changed.push({ was: gone.splice(i, 1)[0], now: x }); else added.push(x); }); return { changed: changed, added: added, gone: gone };
  }
  var sum = function (lines, w) { return (w || lines[0] && lines[0].s || []).map(function (_, k) { return lines.reduce(function (t, x) { return t + x.s[k]; }, 0); }); };

  /* ---- the closed ones ---- */
  var find = function (book, id) { return book.closed.filter(function (p) { return p.id === id; })[0] || null; };
  /** A closed period as it stands now: its own lines, with every correction later periods carried. The report that was sent keeps its own figures. */
  function stands(book, id) { var p = find(book, id); if (!p) return null; var lines = p.lines.slice(); book.closed.slice().sort(function (a, b) { return a.seq - b.seq; }).forEach(function (q) { (q.fixes || []).forEach(function (f) { if (f.of !== id) return; var no = {}; f.gone.forEach(function (x) { no[sig(x)] = (no[sig(x)] || 0) + 1; }); lines = lines.filter(function (x) { if (no[sig(x)] > 0) { no[sig(x)]--; return false; } return true; }).concat(f.add); }); }); return lines; }

  /** The file's own mark: the same lines give the same one, in any order. */
  function print(lines) { var a = 2166136261, b = 5381; lines.map(sig).sort().join('\u0002').split('').forEach(function (c) { var n = c.charCodeAt(0); a = Math.imul(a ^ n, 16777619); b = Math.imul(b, 33) + n | 0; }); return (a >>> 0).toString(16) + '-' + (b >>> 0).toString(16) + '-' + lines.length; }
  /** What a read file holds, period by period, against the book: → {in: {id: lines}, open: [ids not closed, oldest first], old: [{id, diff, all, part}], next, again, blind}
      again = the closed period this very file was used for · next = the period to propose: the first one not closed after the last that is, or the last whole one of the file when nothing is closed yet. */
  function sort(book, lines, today) {
    var by = {}, from = null, to = null; lines.forEach(function (x) { if (!x.d) return; var id = idOf(x.d, book.set); (by[id] = by[id] || []).push(x); if (!from || x.d < from) from = x.d; if (!to || x.d > to) to = x.d; });
    var blind = null, ids = Object.keys(by).sort(), last = book.closed.filter(function (p) { return !p.history; }).map(function (p) { return p.id; }).sort().pop() || null, open = ids.filter(function (id) { return !find(book, id); });
    var old = ids.filter(function (id) { return find(book, id); }).map(function (id) {
      var was = stands(book, id), seen = was.filter(function (x) { return x.d >= from && x.d <= to; }), diff = differ(seen, by[id]), early = was.filter(function (x) { return x.d < from; }).length; // a file that starts in the middle of an old month says nothing of the days before: said, not judged
      if (early) blind = { id: id, n: early, from: from };
      return { id: id, diff: diff, same: seen.length - diff.gone.length, was: was.length, part: by[id].length < seen.length / 2, ask: diff.gone.length > 0 && by[id].length >= seen.length / 2 }; // part: a few late lines and not the period itself, so what it does not hold was not taken out
    }).filter(function (o) { return o.diff.add.length || o.diff.gone.length; });
    var mark = print(lines), again = book.closed.filter(function (p) { return p.print === mark; })[0]; if (again) old = [];
    var after = open.filter(function (id) { return last && id > last; }), done = open.filter(function (id) { return !today || end(id) <= today; });
    return { again: again ? again.id : null, print: mark, blind: again ? null : blind, in: by, ids: ids, open: open, old: old, next: after[0] || (last ? null : done[done.length - 1] || open[open.length - 1]) || open[open.length - 1] || null, from: from, to: to };
  }
  /** The correction an old period needs. how: 'whole' the file holds all of it, so what is missing was taken out; 'late' the file holds only late lines. */
  function correction(o, how) { return { of: o.id, add: o.diff.add.map(bare), gone: how === 'late' ? [] : o.diff.gone.map(bare) }; }
  /** A closed period whose lines are these very lines but for the date (a sheet without dates, dropped again under another month), or null. */
  function twin(book, id, lines) { var nd = function (l) { return l.map(function (x) { return sig({ d: '', s: x.s, g: x.g }); }).sort().join('\u0002'); }, me = nd(lines); if (!lines.length) return null; return book.closed.filter(function (p) { return p.id !== id && p.lines.length === lines.length && nd(p.lines) === me; })[0] || null; }
  /** Is the period over in the file? The last day it holds when it stops early or the calendar has not passed it, else null. */
  function short(id, lines, today, every) { var d = lines.map(function (x) { return x.d; }).filter(Boolean).sort().pop() || null; if (!d) return null; return (today && today <= end(id)) || days(d, end(id)) > (every === 'week' ? 1 : 3) ? d : null; }

  /* ---- one period against another ---- */
  var ABSENT = '';
  function table(lines, gi, w) { var t = {}, order = []; lines.forEach(function (x) { var n = x.g[gi] || ABSENT, k = T.key(n); if (!t[k]) { t[k] = { name: n, n: 0, s: w.map(function () { return 0; }) }; order.push(k); } t[k].n++; x.s.forEach(function (v, i) { t[k].s[i] += v; }); }); return { t: t, order: order }; }
  /** now and was (null: nothing to compare with) → totals, the change, and each group's part of it. The parts add up to the change exactly. */
  function against(now, was, w, gn) {
    var o = { n: now.length, s: sum(now, w), was: was ? { n: was.length, s: sum(was, w) } : null, groups: [] };
    for (var g = 0; g < gn; g++) { var a = table(now, g, w), b = was ? table(was, g, w) : null, keys = a.order.concat(b ? b.order.filter(function (k) { return !a.t[k]; }) : []);
      o.groups.push(keys.map(function (k) { var x = a.t[k], y = b && b.t[k], zero = w.map(function () { return 0; }); return { key: k, name: (x || y).name, n: x ? x.n : 0, s: x ? x.s : zero, was: b ? { n: y ? y.n : 0, s: y ? y.s : zero } : null, fresh: !!b && !y, left: !!b && !x }; }).sort(function (p, q) { return q.s[0] - p.s[0] || q.n - p.n || (p.key < q.key ? -1 : 1); })); }
    return o;
  }
  /** Everything the report says, in figures. job = {id, lines, upto, fixes: [..]} */
  function report(book, job) {
    var set = book.set, w = set.cols.filter(function (c) { return c.use === 'sum'; }), gn = set.cols.filter(function (c) { return c.use === 'group'; }).length, after = { set: set, closed: book.closed.concat([{ id: job.id, seq: Infinity, lines: job.lines, fixes: job.fixes || [] }]) };
    var upto = job.upto && job.upto < end(job.id) ? job.upto : null, cut = function (id, lines) { if (!upto || !lines) return lines; var lim = add(start(id), days(start(job.id), upto)); if (id.length === 7 && lim > end(id)) lim = end(id); return lines.filter(function (x) { return !x.d || x.d <= lim; }); };
    var see = function (id) { var p = find(book, id); if (!p) return null; var all = stands(after, id), dated = all.every(function (x) { return x.d; }), l = dated ? cut(id, all) : all; return { id: id, lines: l, to: upto && dated ? (function (a, b) { return a < b ? a : b; })(add(start(id), days(start(job.id), upto)), end(id)) : null, short: p.upto || null, fixed: all.length !== p.lines.length || sum(all, w).join() !== sum(p.lines, w).join() || differ(p.lines, all).add.length > 0 }; };
    var prev = see(shift(job.id, -1)), year = see(yearAgo(job.id)), series = [];
    for (var i = 11; i >= 0; i--) { var id = shift(job.id, -i), l = i ? stands(after, id) : job.lines; series.push({ id: id, s: l ? sum(l, w) : null, n: l ? l.length : 0 }); }
    while (series.length > 1 && !series[0].s) series.shift();
    var closed = book.closed.map(function (p) { return p.id; }).sort(), lastOne = closed.filter(function (x) { return x < job.id; }).pop() || null;
    return { id: job.id, upto: upto, w: w, prev: prev, year: year, now: against(job.lines, prev && prev.lines, w, gn), yearly: year ? against(job.lines, year.lines, w, 0) : null, series: series, target: w.map(function (c, k) { var t = (set.targets || [])[k]; return t ? { t: t, gap: sum(job.lines, w)[k] - t } : null; }), gap: !prev && lastOne ? lastOne : null,
      fixes: (job.fixes || []).map(function (f) { var a = sum(f.add, w), g = sum(f.gone, w), was = sum(stands(book, f.of), w); return { of: f.of, told: told(f), was: was, now: was.map(function (v, k) { return v + a[k] - g[k]; }), sent: sum(find(book, f.of).lines, w) }; }) };
  }
  /** The book with this period closed. The book given is not touched; a period already closed is refused. */
  function close(book, job, at, more) { if (find(book, job.id)) throw new Error('closed'); var seq = book.closed.reduce(function (m, p) { return Math.max(m, p.seq); }, 0) + 1; return { v: 1, set: book.set, closed: book.closed.concat([Object.assign({ id: job.id, seq: seq, at: at, print: job.print || null, upto: job.upto || null, lines: job.lines.map(bare), fixes: job.fixes || [] }, more)]) }; }

  var api = { idOf: idOf, start: start, end: end, shift: shift, yearAgo: yearAgo, days: days, differ: differ, told: told, sum: sum, find: find, print: print, stands: stands, sort: sort, correction: correction, twin: twin, short: short, against: against, report: report, close: close };
  root.ReportLedger = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
