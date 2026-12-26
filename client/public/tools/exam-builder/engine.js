/* Exam Builder engine: pure, no document. The questions are written patterns, one or more for every lesson of the sixth-grade book (bank-1.js, bank-2.js):
   the numbers change, the answer is worked out by arithmetic, and each wrong choice is what one named mistake gives, so a marked paper says what went wrong.
   Every version gets the same patterns and the same marks. figures.js draws; this file only picks and checks.
   x = {seed, versions, mix: {lesson: how many}, hard: 0 easier | 1 balanced | 2 harder, marks: {easy, mid, hard}, total: the mark the teacher wants or 0, fit: spread the marks to reach it} */
(function (root) {
  'use strict';
  function rng(seed) { var s = (seed * 2654435761) >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  var int = function (r, a, b) { return a + Math.floor(r() * (b - a + 1)); }, gcd = function (a, b) { return b ? gcd(b, a % b) : a; }, pick = function (r, l) { return l[int(r, 0, l.length - 1)]; };
  function shuffle(l, r) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  /* One choice: its text in both languages, its value (two choices never share one) and, when wrong, the mistake it stands for. A choice whose value is NaN
     cannot be written as it should and is never offered; nothing is rounded to make it fit. */
  var opt = function (t, v, ar, en, te) { return { t: String(t), te: String(te === undefined ? t : te), v: v, ar: ar, en: en }; };
  var place = function (i, p) { var s = String(i); while (s.length <= p) s = '0' + s; if (!p) return s; s = s.slice(0, -p) + '.' + s.slice(-p); return s.replace(/\.?0+$/, ''); };
  /** The whole number i with p decimal places. */
  var D = function (i, p, ar, en) { return opt(place(i, p), Number.isInteger(i) && i >= 0 && p <= 5 ? i / Math.pow(10, p) : NaN, ar, en); };
  var hundredths = function (v) { var i = Math.round(v * 100); return Math.abs(v * 100 - i) < 1e-7 ? i : NaN; };
  var N = function (v, ar, en) { return D(hundredths(v), 2, ar, en); };
  var P = function (v, ar, en) { var o = N(v, ar, en); o.t += '%'; o.te += '%'; return o; };
  var F = function (n, d, ar, en) { var g = gcd(Math.abs(n), Math.abs(d)); return opt(d / g === 1 ? n / g : n / g + '/' + d / g, n / d, ar, en); };
  var raw = function (n, d, ar, en) { return opt(n + '/' + d, d ? n / d : NaN, ar, en); };
  /** A mixed number in its simplest form: 2_3/4 is two and three quarters. */
  var M = function (n, d, ar, en) { var g = gcd(Math.abs(n), Math.abs(d)); n /= g; d /= g; var w = Math.floor(n / d), k = n - w * d; return opt(!k ? w : w ? w + '_' + k + '/' + d : k + '/' + d, n / d, ar, en); };
  /** A choice told apart by how it is written, not by its value: a word, an expression, a fraction not simplified all the way. */
  var T = function (t, te, ar, en) { return opt(t, 'T' + t, ar, en, te || t); };
  var same = function (n, d, ar, en, mixed) { return T(mixed ? Math.floor(n / d) + '_' + n % d + '/' + d : n + '/' + d, 0, ar, en); };
  // a counted thing after its number: 5 أقلام, 15 قلماً, 100 قلم
  var cn = function (n, few, acc, gen) { var t = n % 100; return n + ' ' + (t >= 3 && t <= 10 ? few : t >= 11 ? acc : gen); };
  var sar = function (n) { return n % 1 ? n + ' ريال' : cn(n, 'ريالات', 'ريالاً', 'ريال'); };
  var range = function (a, b) { var l = []; for (; a <= b; a++) l.push(a); return l; };

  var LESSONS = [], BY = {}, now;
  var h = {
    int: int, pick: pick, gcd: gcd, lcm: function (a, b) { return a * b / gcd(a, b); }, shuffle: shuffle, N: N, D: D, P: P, F: F, raw: raw, M: M, T: T, same: same, cn: cn, sar: sar, range: range, fig: root.ExamFigures,
    some: function (r, l, n) { return shuffle(l, r).slice(0, n); }, sorted: function (l) { return l.slice().sort(function (a, b) { return a - b; }); }, sum: function (l) { return l.reduce(function (a, b) { return a + b; }, 0); }, list: function (l, en) { return l.join(en ? ', ' : '، '); },
    Q: function (id, ar, en, right, wrong, fig) { return { id: id, ar: ar, en: en, right: right, wrong: wrong.filter(Boolean), fig: fig || null }; },
    lesson: function (id, ar, en, extra) { now = { id: id, chapter: id.split('-')[0], ar: ar, en: en, extra: Boolean(extra), patterns: [] }; LESSONS.push(now); BY[id] = now; },
    add: function (level, make) { now.patterns.push({ level: level, make: make }); }
  };
  (root.ExamBank || []).forEach(function (bank) { bank(h); });
  var CHAPTERS = [['1', 'الجبر: الأنماط العددية والدوال', 'Algebra: number patterns and functions'], ['2', 'الإحصاء والتمثيلات البيانية', 'Statistics and graphs'], ['3', 'العمليات على الكسور العشرية', 'Operations on decimals'], ['4', 'الكسور الاعتيادية والكسور العشرية', 'Fractions and decimals'], ['5', 'القياس: الطول والكتلة والسعة', 'Measurement: length, mass and capacity'], ['6', 'العمليات على الكسور الاعتيادية', 'Operations on fractions'], ['7', 'النسبة والتناسب', 'Ratio and proportion'], ['8', 'النسبة المئوية والاحتمالات', 'Percent and probability'], ['9', 'الهندسة: الزوايا والمضلعات', 'Geometry: angles and polygons'], ['10', 'القياس: المحيط والمساحة والحجم', 'Measurement: perimeter, area and volume'], ['x', 'إضافي: أبعد من الكتاب', 'Extra: beyond the book']].map(function (c, i) { return { id: c[0], ar: c[1], en: c[2], term: c[0] === 'x' ? 0 : i < 5 ? 1 : 2, lessons: LESSONS.filter(function (l) { return l.chapter === c[0]; }) }; });

  /** One question of a pattern with four choices of four values; numbers whose mistakes meet the answer or each other are drawn again. */
  function make(lesson, i, r) {
    var pat = BY[lesson].patterns[i], ok = function (v) { return typeof v === 'string' || v > 0; }, far = function (a, b) { return a.t !== b.t && (typeof a.v !== 'number' || typeof b.v !== 'number' || Math.abs(a.v - b.v) > 1e-9); };
    for (var k = 0; k < 3000; k++) {
      var q = pat.make(r); if (!q || !ok(q.right.v)) continue;
      var w = []; q.wrong.forEach(function (o) { if (w.length < 3 && ok(o.v) && [q.right].concat(w).every(function (e) { return far(e, o); })) w.push(o); });
      if (w.length === 3) return { id: lesson + '.' + q.id, lesson: lesson, level: pat.level, ar: q.ar, en: q.en, right: q.right, wrong: w, fig: q.fig };
    }
    return null;
  }
  var ORDER = ['easy', 'mid', 'hard'], MOST = 40, MARK = { easy: 1, mid: 2, hard: 3 }, MIN = { easy: 1.5, mid: 2.5, hard: 4 }, TOP = 60;
  var level = function (l) { return ORDER.indexOf(l); };
  /** Which patterns the exam uses: from each lesson as many as asked, the easier or the harder ones first, or a different mix with each exam. */
  function slots(x) {
    var out = [];
    LESSONS.forEach(function (l, li) {
      var n = Math.min(x.mix[l.id] || 0, l.patterns.length), idx = l.patterns.map(function (_, i) { return i; }); if (!n) return;
      if (x.hard === 1) { var turn = (x.seed + li) % idx.length; idx = idx.slice(turn).concat(idx.slice(0, turn)); } else idx.sort(function (a, b) { return (level(l.patterns[a].level) - level(l.patterns[b].level)) * (x.hard ? -1 : 1) || a - b; });
      idx.slice(0, n).forEach(function (i) { out.push({ lesson: l.id, i: i, level: l.patterns[i].level }); });
    });
    out.sort(function (a, b) { return level(a.level) - level(b.level); }); // easy first; within a level each version has its own order
    var marks = x.marks || MARK; out.forEach(function (s) { s.mark = marks[s.level]; });
    // the marks reach the total the teacher wants: the harder questions gain first, the easier ones give first, and no question goes under one mark
    if (x.fit && x.total >= out.length) { var gap = x.total - out.reduce(function (a, s) { return a + s.mark; }, 0), step = gap > 0 ? 1 : -1; for (var g = 0; gap && g < 10000; g++) { var s = out[step > 0 ? out.length - 1 - g % out.length : g % out.length]; if (step > 0 || s.mark > 1) { s.mark += step; gap -= step; } } }
    return out;
  }
  /** The versions: the same patterns and marks, other numbers, another order, and the right letter spread evenly over the four. A question that would repeat
      anywhere in the exam is drawn again; if none is left the exam stops there (out.short), it never repeats one quietly. */
  function build(x) {
    var out = [], used = {}, plan = slots(x); out.short = false; out.plan = plan;
    for (var v = 0; v < Math.min(x.versions, MOST); v++) {
      var r = rng(x.seed * 97 + v * 13 + 5), list = [];
      for (var i = 0; i < plan.length; i++) { var q = null, key; for (var k = 0; k < 400; k++) { q = make(plan[i].lesson, plan[i].i, r); key = q && q.en + (q.fig ? JSON.stringify(q.fig) : ''); if (q && !used[key]) break; q = null; } if (!q) { out.short = true; return out; } used[key] = 1; q.mark = plan[i].mark; list.push(q); }
      list = shuffle(list, r); list = ORDER.reduce(function (a, l) { return a.concat(list.filter(function (q) { return q.level === l; })); }, []);
      var letters = []; for (var n = 0; n < list.length; n++) letters.push(n % 4); letters = shuffle(letters, r);
      out.push(list.map(function (q, i) { var c = shuffle(q.wrong, r); c.splice(letters[i], 0, q.right); return { id: q.id, lesson: q.lesson, level: q.level, mark: q.mark, ar: q.ar, en: q.en, fig: q.fig, choices: { ar: c.map(function (o) { return o.t; }), en: c.map(function (o) { return o.te; }) }, why: c.map(function (o, j) { return j === letters[i] ? null : { ar: o.ar, en: o.en }; }), key: letters[i] }; }));
    }
    return out;
  }
  function facts(paper) { return paper.reduce(function (a, q) { a.marks += q.mark; a.minutes += MIN[q.level]; a.letters[q.key]++; return a; }, { count: paper.length, marks: 0, minutes: 0, letters: [0, 0, 0, 0] }); }

  /** A ready plan: n questions spread evenly over the lessons of the chapters asked for. A lesson never gives the same pattern twice, so a short chapter may give fewer. */
  function spread(chapters, n) {
    var ls = LESSONS.filter(function (l) { return chapters.indexOf(l.chapter) >= 0; }), mix = {}, left = Math.min(n, TOP, ls.reduce(function (a, l) { return a + l.patterns.length; }, 0));
    for (var round = 0; left > 0; round++) { var open = ls.filter(function (l) { return l.patterns.length > round; }), take = Math.min(left, open.length); for (var i = 0; i < take; i++) { var id = open[Math.floor(i * open.length / take)].id; mix[id] = (mix[id] || 0) + 1; } left -= take; }
    return mix;
  }

  /** The ready scopes: the whole year, a semester, a chapter. What goes beyond the book is in none of them. */
  var inBook = CHAPTERS.filter(function (c) { return c.term; }), of = function (id, ar, en, l) { return { id: id, ar: ar, en: en, chapters: l.map(function (c) { return c.id; }) }; };
  var SCOPES = [of('all', 'السنة كلها', 'The whole year', inBook), of('t1', 'الفصل الدراسي الأول', 'First semester', inBook.filter(function (c) { return c.term === 1; })), of('t2', 'الفصل الدراسي الثاني', 'Second semester', inBook.filter(function (c) { return c.term === 2; }))].concat(inBook.map(function (c) { return of('c' + c.id, 'الفصل ' + c.id + ': ' + c.ar, 'Chapter ' + c.id + ': ' + c.en, [c]); }));
  function size(mix) { return LESSONS.reduce(function (a, l) { return a + (mix[l.id] || 0); }, 0); }
  /** The ready scope a plan is, or −1 when the teacher picked its lessons. */
  function scope(mix) { var n = size(mix); return SCOPES.findIndex(function (s) { var m = spread(s.chapters, n); return LESSONS.every(function (l) { return (m[l.id] || 0) === (mix[l.id] || 0); }); }); }

  /* The exam's number: written on every paper, it brings the same exam and the same key back on any device. Its middle part holds the plan, the marks and the
     total (a ready scope takes a few signs, lessons picked one by one take more); its last two signs catch a slip in typing. The numbers printed by the first version (two parts, not three) are opened by the file that made them. */
  var big = function (n) { return root.BigInt(n); };
  function check(s) { var a = 7; for (var i = 0; i < s.length; i++) a = (a * 37 + parseInt(s[i], 36) + 1) % 1291; return ('0' + a.toString(36)).slice(-2); }
  function code(x) {
    var n = LESSONS.map(function (l) { return x.mix[l.id] || 0; }), first = n.findIndex(Boolean), last = n.length - 1; if (first < 0) return ''; while (!n[last]) last--;
    var m = big(0), put = function (v, base) { m = m * big(base) + big(v); }, ready = scope(x.mix);
    if (ready >= 0) { put(size(x.mix), 61); put(ready, 16); } else { for (var i = last; i >= first; i--) put(n[i], 6); put(last - first, 80); put(first, 80); } put(ready >= 0 ? 1 : 0, 2);
    ORDER.slice().reverse().forEach(function (l) { put(x.marks[l] - 1, 5); }); put(x.total || 0, 301); put(x.fit ? 1 : 0, 2); put(x.hard, 3); put(1, 2);
    var a = x.seed.toString(36), b = m.toString(36); return (a + '-' + b + '-' + check(a + b)).toUpperCase();
  }
  function open(text) {
    var p = String(text).trim().toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').match(/^([0-9a-z]{1,4})-([0-9a-z]{3,60})-([0-9a-z]{2})$/); if (!p || check(p[1] + p[2]) !== p[3]) return null;
    var m = p[2].split('').reduce(function (a, c) { return a * big(36) + big(parseInt(c, 36)); }, big(0)), get = function (base) { var v = Number(m % big(base)); m = m / big(base); return v; };
    if (get(2) !== 1) return null; var x = { seed: parseInt(p[1], 36), hard: get(3), fit: get(2) === 1, total: get(301), marks: {}, mix: {} }; ORDER.forEach(function (l) { x.marks[l] = get(5) + 1; });
    if (get(2)) { var s = SCOPES[get(16)], n61 = get(61); if (!s || !n61) return null; x.mix = spread(s.chapters, n61); return m === big(0) && size(x.mix) === n61 ? x : null; }
    var first = get(80), span = get(80); if (first + span >= LESSONS.length) return null; for (var i = first; i <= first + span; i++) { var n = get(6); if (n > LESSONS[i].patterns.length) return null; if (n) x.mix[LESSONS[i].id] = n; }
    return m === big(0) && x.mix[LESSONS[first].id] ? x : null;
  }
  /** One name to a line: the numbering and the empty lines go, nothing else changes. */
  function names(text) { return String(text || '').split(/\r?\n/).map(function (n) { return n.replace(/^\s*[\d٠-٩]+\s*[.)\-–،]?\s*/, '').replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
  function sample() { return { seed: 1, versions: 3, hard: 1, total: 0, fit: false, marks: { easy: 1, mid: 2, hard: 3 }, mix: spread(SCOPES[0].chapters, 12) }; }
  var api = { build: build, slots: slots, facts: facts, make: make, rng: rng, spread: spread, scope: scope, size: size, SCOPES: SCOPES, code: code, open: open, names: names, MARK: MARK, MOST: MOST, TOP: TOP, LESSONS: LESSONS, CHAPTERS: CHAPTERS, LEVELS: ORDER, sample: sample };
  root.ExamEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
