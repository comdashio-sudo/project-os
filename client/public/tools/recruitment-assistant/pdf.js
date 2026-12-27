/* Recruitment Assistant, reading a PDF: pdf.js (loaded only when a PDF arrives) says which shapes stand where; this file turns them into lines of text the way a person
   reads them. Arabic is why it exists: a font may draw two letters as one shape («لا», «بر»), the file stores the shape's letters in their right order, and a plain reader
   that turns the line round turns the pair round too («خبرة» becomes «خربة»). Here a shape is never split: shapes are put in order, not letters.
   Pure but for read(): shapes = [{t: its text, x, y, w, s: size}] in points, y upwards. */
(function (root) {
  'use strict';
  var RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, LTR = /[A-Za-z\u00c0-\u024f\u0370-\u052f0-9\u0660-\u0669\u06f0-\u06f9]/, DIGIT = /[0-9\u0660-\u0669\u06f0-\u06f9]/, OPEN = '([{«‹<', SHUT = ')]}»›>';
  /** Letters as typed: joined and positioned forms go back to plain letters, invisible marks go. */
  function plain(t) { return t.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00ad\u0640\u0000-\u0008\u000b-\u001f]/g, '').replace(/\s/g, ' '); }

  /** One line of shapes (any order) to text as it is read. */
  function line(shapes, loose, arabic) {
    var l = shapes.slice().sort(function (a, b) { return a.x - b.x; }), cells = [], i;
    for (i = 0; i < l.length; i++) {
      var g = l[i], t = plain(g.t), last = cells[cells.length - 1], under = l[i - 1], over = l[i + 1];
      var on = function (o) { return o && RTL.test(o.t) && o.w > 0 && g.x > o.x - g.s * 0.05 && g.x + g.w < o.x + o.w + g.s * 0.05; };
      if (!t || (g.t.trim() && !RTL.test(t) && (on(under) || on(over)))) { if (last && last.k !== ' ' && last.end !== undefined && g.t.trim()) last.end = Math.max(last.end, g.x + g.w); continue; } // the dots or the hamza of a letter, drawn as a shape of its own
      if (!t.trim()) { if (last && last.k !== ' ') cells.push({ k: ' ', t: ' ' }); continue; }
      var gap = last && last.end !== undefined ? g.x - last.end : 0; if (last && last.k !== ' ' && gap > Math.max(g.s, last.s) * (loose || 0.17)) cells.push({ k: ' ', t: ' ', wide: gap > g.s * 2.2 }); else if (last && last.k === ' ' && last.from !== undefined && g.x - last.from > g.s * 2.2) last.wide = true;
      cells.push({ k: /^[\u060c\u066a-\u066c]$/.test(t) ? 'n' : RTL.test(t) && !DIGIT.test(t) ? 'r' : DIGIT.test(t) ? 'd' : LTR.test(t) ? 'l' : 'n', t: t, end: g.x + g.w, s: g.s });
      if (cells.length > 1 && cells[cells.length - 2].k === ' ') cells[cells.length - 2].from = undefined;
    }
    while (cells.length && cells[0].k === ' ') cells.shift(); while (cells.length && cells[cells.length - 1].k === ' ') cells.pop();
    var r = cells.filter(function (c) { return c.k === 'r'; }).length, f = cells.filter(function (c) { return c.k === 'l'; }).length; if (!r && (f || !arabic)) return text(cells);
    // the order a writing program gave the line, undone: words of the other direction and numbers keep their order inside, the line as a whole is read from its own side
    var dot = /^[\u2022\u25cf\u25aa\u25e6\u00b7\uf0b7]$/, rtl = arabic ? !(dot.test(cells[0].t) && !dot.test(cells[cells.length - 1].t)) : r >= f && !dot.test(cells[0].t), D = cells.map(function (c) { return c.k; }), K = D.slice(), n = cells.length, out = [], run, last = function (q, step, stop) { q += step; while (q >= 0 && q < n && !stop.test(K[q])) q += step; return q; };
    if (rtl) {
      for (i = 1; i < n - 1; i++) if (K[i] === 'n' && K[i - 1] === 'd' && K[i + 1] === 'd' && (/^[.,:\/\u060c\u066b\u066c]$/.test(cells[i].t) || (/^[-\u2010\u2011]$/.test(cells[i].t) && K[last(i, 1, /[rl]/)] !== 'r'))) K[i] = 'd'; // 1,250 and 2.5 and 03/2019 are one number
      for (i = 0; i < n; i++) if (K[i] === 'n' && /^[%\u066a$\u20ac\u00b0]$/.test(cells[i].t) && K[i - 1] === 'd' && K[i + 1] !== 'd') K[i] = 'd';
      for (i = 0; i < n; i++) if (K[i] === 'd') { // a number after a Latin word goes with it (SQL 2019); «2021, PMP» does not: its comma holds on to the number
        var p = last(i, -1, /[rl]/), q = i; while (K[q - 1] === 'd') q--; var glue = K[p] === 'l' && !(K[q - 1] === 'n' && /^[,\u060c]$/.test(cells[q - 1].t) && K[q - 2] === ' '); D[i] = glue ? 'l' : 'm';
      }
      for (i = 0; i < n; i++) if (K[i] === 'n' || K[i] === ' ') { var a = last(i, -1, /[rld]/), b = last(i, 1, /[rld]/); D[i] = D[a] === 'l' && D[b] === 'l' ? 'l' : 'r'; }
      for (i = 1; i < n; i++) if (K[i] === 'n' && D[i] === 'r' && D[i - 1] === 'l' && K[i - 1] !== ' ') { // PMP (Project Management): the bracket that closes a Latin pair, and a stop that touches it, stay with it
        var w = kind(cells[i].t); if (w >= 0) { var same = 0; for (q = i - 1; q >= 0 && D[q] === 'l'; q--) if (kind(cells[q].t) === w) same++; if (same % 2) D[i] = 'l'; } else if (/^[.,:;\u060c]$/.test(cells[i].t) && K[i + 1] === ' ') D[i] = 'l';
      }
    } else for (i = 0; i < n; i++) { if (K[i] !== 'n' && K[i] !== ' ') D[i] = K[i] === 'r' ? 'r' : 'l'; else { var c1 = last(i, -1, /[rld]/), c2 = last(i, 1, /[rld]/); D[i] = K[c1] === 'r' && K[c2] === 'r' ? 'r' : 'l'; } }
    var strong = D;
    for (i = 0; i < cells.length; i++) { if (!run || run.d !== strong[i]) { run = { d: strong[i], c: [] }; out.push(run); } run.c.push(cells[i]); }
    if (rtl) out.reverse(); out.forEach(function (x) { if (x.d === 'r') x.c.reverse(); });
    return pairs(text([].concat.apply([], out.map(function (x) { return x.c; })))).replace(/((?:19|20)\d\d)(\s*[-\u2010-\u2015]\s*)((?:19|20)\d\d)(?!\d)/g, function (all, one, mid, two) { return +one > +two ? two + mid + one : all; }); // a span of years runs forward
  }
  function kind(c) { return OPEN.indexOf(c) >= 0 ? OPEN.indexOf(c) : SHUT.indexOf(c); }
  function text(cells) { return cells.map(function (c) { return c.k === ' ' && c.wide ? '\t' : c.t; }).join('').replace(/ +/g, ' '); }
  /** Brackets are drawn turned in Arabic, and files disagree on which one they store: the first of a pair opens it. */
  function pairs(t) {
    var stack = null; return t.replace(/[()[\]{}«»‹›<>]/g, function (c) { var k = kind(c); if (stack === k) { stack = null; return SHUT[k]; } stack = k; return OPEN[k]; });
  }

  /** Shapes that stand on one base line. */
  function rows(shapes) {
    var l = shapes.filter(function (g) { return plain(g.t).trim() || g.t === '\u0640'; }).sort(function (a, b) { return b.y - a.y; }), out = [], r; // a space alone makes no line
    l.forEach(function (g) { if (!r || r.y - g.y > Math.max(2, Math.min(r.s, g.s) * 0.42)) { r = { y: g.y, s: g.s, g: [] }; out.push(r); } r.g.push(g); r.s = Math.max(r.s, g.s); r.y = (r.y * (r.g.length - 1) + g.y) / r.g.length; });
    out.forEach(function (o) { o.a = Math.min.apply(null, o.g.map(function (g) { return g.x; })); o.b = Math.max.apply(null, o.g.map(function (g) { return g.x + g.w; })); o.even = even(o); }); return out;
  }
  /** A line whose words were spread to fill the width: two or more wide gaps, all alike, and no ordinary space among them. It is one sentence, not columns. */
  function even(r) {
    var l = r.g.slice().sort(function (a, b) { return a.x - b.x; }), edge = l[0].x + l[0].w, gap = []; l.forEach(function (g) { var d = g.x - edge; if (d > r.s * 0.17) gap.push(d); edge = Math.max(edge, g.x + g.w); });
    var hi = Math.max.apply(null, gap), lo = Math.min.apply(null, gap); return gap.length >= 2 && lo > r.s * 0.7 && hi - lo < Math.max(1.5, hi * 0.06);
  }
  /** Two columns side by side are read one after the other; a date beside its job is not a column, it stays on the job's line. The tallest run of lines that share
      an empty strip with text on both sides of it is taken as columns; what stands above and below is looked at the same way. */
  function split(shapes, deep) {
    var R = rows(shapes); if (deep > 5 || R.length < 4) return [R];
    var size = R.map(function (r) { return r.s; }).sort(function (a, b) { return a - b; })[R.length >> 1], least = Math.max(9, size * 0.9), from = Math.min.apply(null, R.map(function (r) { return r.a; })), to = Math.max.apply(null, R.map(function (r) { return r.b; }));
    R.forEach(function (r) { var g = r.g.map(function (g) { return [g.x, g.x + g.w]; }).sort(function (a, b) { return a[0] - b[0]; }), edge = from; r.free = []; if (r.even) { if (r.a - from >= least) r.free.push([from, r.a]); if (to - r.b >= least) r.free.push([r.b, to]); return; } g.concat([[to, to]]).forEach(function (s) { if (s[0] - edge >= least) r.free.push([edge, s[0]]); edge = Math.max(edge, s[1]); }); });
    var best = null; for (var i = 0; i < R.length - 3; i++) {
      var free = R[i].free; for (var k = i + 1; k < R.length && free.length; k++) {
        var next = []; free.forEach(function (a) { R[k].free.forEach(function (b) { var x = Math.max(a[0], b[0]), y = Math.min(a[1], b[1]); if (y - x >= least) next.push([x, y]); }); }); free = next;
        if (k - i >= 3 && (!best || k - i > best.k - best.i)) free.forEach(function (s) { var t = columns(R.slice(i, k + 1), s, to - from); if (t) best = { i: i, k: k, s: s }; });
      }
    }
    if (!best) return [R];
    var mid = (best.s[0] + best.s[1]) / 2, all = [], A = [], B = [], top = [], low = []; R.forEach(function (r, n) { r.g.forEach(function (g) { (n < best.i ? top : n > best.k ? low : g.x + g.w / 2 < mid ? A : B).push(g); }); });
    var two = [split(A, deep + 1), split(B, deep + 1)], arabic = A.concat(B).filter(function (g) { return RTL.test(g.t); }).length, latin = A.concat(B).filter(function (g) { return /[A-Za-z]/.test(g.t); }).length; if (arabic > latin) two.reverse();
    return all.concat(top.length ? split(top, deep + 1) : [], two[0], two[1], low.length ? split(low, deep + 1) : []);
  }
  function columns(R, s, wide) { // both sides hold lines of their own: not dates beside their jobs, nor a small table such as a language beside its level
    var mid = (s[0] + s[1]) / 2, side = [{ n: 0, w: 0, days: 0 }, { n: 0, w: 0, days: 0 }], both = 0, dated = 0, year = function (l) { return l.filter(function (g) { return DIGIT.test(plain(g.t)); }).length >= 4; }; R.forEach(function (r) {
      var part = [r.g.filter(function (g) { return g.x + g.w / 2 < mid; }), r.g.filter(function (g) { return g.x + g.w / 2 >= mid; })]; if (part[0].length && part[1].length) { both++; if (year(part[0]) || year(part[1])) dated++; }
      part.forEach(function (l, k) { if (!l.length) return; var o = side[k]; o.n++; o.w = Math.max(o.w, Math.max.apply(null, l.map(function (g) { return g.x + g.w; })) - Math.min.apply(null, l.map(function (g) { return g.x; }))); var d = l.filter(function (g) { return DIGIT.test(plain(g.t)); }).length; if (d >= 2) o.days++; });
    });
    var few = side[0].n <= side[1].n ? side[0] : side[1], many = few === side[0] ? side[1] : side[0]; if (few.n < 3) return false;
    if (both >= few.n * 0.8 && dated >= both * 0.8) return false; // dates, each on its job's line, whichever side has more lines
    return !(both >= few.n * 0.8 && few.w < wide * 0.4 && (few.days >= few.n * 0.5 || both >= many.n * 0.8));
  }
  /** A page's shapes to its lines, top to bottom, column after column. */
  function page(shapes) {
    var seen = {}, own = shapes.filter(function (g) { if (!g.t.trim() && !(g.w > 0.01)) return false; var k = g.t + '|' + Math.round(g.x) + '|' + Math.round(g.y); if (g.t.trim() && seen[k]) return false; seen[k] = 1; return true; }); // a bold made by writing twice
    var marks = own.filter(function (g) { return g.mark; }); own = own.filter(function (g) { return !g.mark; }).map(function (g) {
      if (!g.bare) return g; var on = marks.filter(function (m) { return m.x > g.x - g.s * 0.1 && m.x < g.x + g.w + g.s * 0.1 && Math.abs(m.from - g.y) < g.s * 0.4; }), up = on.filter(function (m) { return m.y > g.y + g.s * 0.25; }), low = on.filter(function (m) { return m.y < g.y; });
      var one = up.filter(function (m) { return m.n === 1; })[0], t = g.bare === 'w' ? (one ? '\u0624' : '\u0648') : g.bare === 'a' ? (one ? (one.flat ? '\u0622' : '\u0623') : low.length ? '\u0625' : '\u0627') : one ? '\u0626' : low.length ? '\u064a' : '\u0649'; return Object.assign({}, g, { t: t });
    });
    own = own.filter(function (g) { return g.t.trim() ? !/^\p{M}+$/u.test(plain(g.t).trim() || 'x') : !own.some(function (o) { return o.t.trim() && Math.abs(o.y - g.y) < 1 && g.x + g.w / 2 > o.x + o.w * 0.1 && g.x + g.w / 2 < o.x + o.w * 0.9; }); }); // a space lying on a letter only turns the direction; a vowel mark drawn apart says nothing a CV needs
    var quiet = own.filter(function (g) { return !plain(g.t).trim() && g.t !== '\u0640'; }), gaps = quiet.filter(function (g) { return !g.t.trim(); }), loose = gaps.length * 14 > own.length ? 0.3 : 0.17; // a file that writes its spaces needs no guess from a small gap
    var arabic = own.filter(function (g) { return RTL.test(g.t); }).length > own.filter(function (g) { return /[A-Za-z]/.test(g.t); }).length; // on an Arabic page a line with one Arabic word in it is still read from the right
    return [].concat.apply([], split(own, 0).map(function (block) { return block.map(function (r) { var t = line(r.g.concat(quiet.filter(function (g) { return Math.abs(g.y - r.y) < r.s * 0.3 && g.x > r.a && g.x < r.b; })), loose, arabic); if (r.even) t = t.replace(/\t/g, ' '); return t.replace(/(^|[^\p{L}\p{M}\ufffd])\ufffd+(?![\p{L}\p{M}\ufffd])/gu, '$1').replace(/^ +| +$/g, ''); }); })).filter(function (t) { return t.trim(); });
  }

  /** Does it read as words? A file without its letters' names (a scan, or a font that hides them) gives none or nonsense: {ok, why: 'none' | 'broken'}. */
  function reads(lines) {
    var t = lines.join(' '), letters = (t.match(/\p{L}/gu) || []).length, odd = (t.match(/[\ufffd]/g) || []).length; if (letters < 40) return { ok: false, why: 'none' };
    if (odd) return { ok: false, why: 'broken' }; // one hidden letter is enough: a word that can't be found would read as "not written"
    var ar = (t.match(/[\u0621-\u064a]/g) || []).length;
    if (ar > letters * 0.4) { var common = (t.match(/ا|ل|ي|ن|م|ر|و|ت/g) || []).length / ar, al = (t.match(/(^|[\s(،])(ال|وال|بال|لل)[\u0621-\u064a]{2}/g) || []).length, back = (t.match(/[\u0621-\u064a]{2}لا(?=$|[\s،)])/g) || []).length; if (common < 0.4 || (back > 6 && back > al * 2)) return { ok: false, why: 'broken' }; }
    return { ok: true };
  }

  function named(font, g) { var u = font && font.toUnicode, m = u && u._map, c = g.originalCharCode; if (!m || c === undefined) return true; if (font.known === undefined) { var n = 0; for (var k in m) if (m[k] !== undefined) { n++; break; } try { font.known = n > 0; } catch (e) { return true; } } return !font.known || m[c] !== undefined || !g.unicode ; }
  /** A shape's drawing, in parts of its size: {n: closed pieces, x: [from, to], y: [from, to]}. null when it is not at hand. Steps: 0 move, 1 line, 2 curve (3 points), 3 curve (2 points), 4 close. */
  function drawing(font, g, fontOf) {
    var o = font && fontOf(font.loadedName + '_path_' + g.fontChar), p = o && (o.path || o), n = p && p.length, x = [], y = [], size = { 0: 1, 1: 1, 2: 3, 3: 2, 4: 0 }, count = 0; if (!n) return null;
    for (var i = 0; i < n;) { if (p[i] === 0) count++; var k = size[p[i++]]; if (k === undefined) return null; while (k--) { x.push(p[i++]); y.push(p[i++]); } } if (!x.length) return null;
    return { n: count, x: [Math.min.apply(null, x), Math.max.apply(null, x)], y: [Math.min.apply(null, y), Math.max.apply(null, y)] };
  }
  /** Some programs draw «ؤ» as a bare «و» with a hamza of its own, and then name both alike («مستؤدع») or leave the hamza out («موسسة»). The same goes for the alef and the ya.
      The drawing tells which shape is bare; page() then puts back the mark that lies on it. */
  var BARE = [['w', /^[\u0648\u0624\ufeed\ufeee\ufe85\ufe86]$/, 2], ['a', /^[\u0627\u0623\u0625\u0622\ufe8d\ufe8e\ufe81-\ufe84\ufe87\ufe88]$/, 1], ['y', /^[\u064a\u0649\u0626\ufef1-\ufef4\ufeef\ufef0\ufe89-\ufe8c]$/, 1]];
  function bare(font, g, fontOf) { var k = BARE.filter(function (b) { return b[1].test(g.unicode); })[0]; if (!k) return ''; var d = drawing(font, g, fontOf); return d && d.n <= k[2] ? k[0] : ''; }
  /** The shapes of one page, from pdf.js's list of drawing steps. */
  function shapesOf(list, OPS, fontOf) {
    var mul = function (a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; };
    var S = { m: [1, 0, 0, 1, 0, 0], size: 0, font: null, cs: 0, ws: 0, hs: 1, lead: 0, rise: 0 }, stack = [], tm = [1, 0, 0, 1, 0, 0], tl = tm, out = [], N = {}; Object.keys(OPS).forEach(function (k) { N[OPS[k]] = k; });
    var move = function (x, y) { tl = mul(tl, [1, 0, 0, 1, x, y]); tm = tl; };
    list.fnArray.forEach(function (fn, i) {
      var a = list.argsArray[i];
      switch (N[fn]) {
        case 'save': stack.push(Object.assign({}, S)); break;
        case 'restore': if (stack.length) S = stack.pop(); break;
        case 'transform': S.m = mul(S.m, a); break;
        case 'paintFormXObjectBegin': stack.push(Object.assign({}, S)); if (a[0]) S.m = mul(S.m, Array.from(a[0])); break;
        case 'paintFormXObjectEnd': if (stack.length) S = stack.pop(); break;
        case 'beginText': tm = tl = [1, 0, 0, 1, 0, 0]; break;
        case 'setFont': S.font = fontOf(a[0]); S.size = a[1]; break;
        case 'setCharSpacing': S.cs = a[0]; break; case 'setWordSpacing': S.ws = a[0]; break; case 'setHScale': S.hs = a[0] / 100; break; case 'setLeading': S.lead = -a[0]; break; case 'setTextRise': S.rise = a[0]; break;
        case 'moveText': move(a[0], a[1]); break; case 'setLeadingMoveText': S.lead = a[1]; move(a[0], a[1]); break; case 'nextLine': move(0, S.lead); break;
        case 'setTextMatrix': tm = tl = Array.from(a.length === 1 ? a[0] : a); break;
        case 'showText': case 'showSpacedText': {
          var unit = S.font && S.font.fontMatrix ? S.font.fontMatrix[0] : 0.001;
          (a[0] || []).forEach(function (g, at, all) {
            if (typeof g === 'number') { tm = mul(tm, [1, 0, 0, 1, -g / 1000 * S.size * S.hs, 0]); return; } if (!g) return;
            var w = (g.width || 0) * unit * S.size, step = (w + S.cs + (g.isSpace ? S.ws : 0)) * S.hs, p = mul(S.m, mul(tm, [1, 0, 0, 1, 0, S.rise])), q = mul(p, [1, 0, 0, 1, w * S.hs, 0]);
            var hidden = g.unicode && !/[^\u0000\ufffd\ue000-\uf8ff]/.test(g.unicode);
            if (hidden || (!named(S.font, g) && !(g.isSpace && !drawing(S.font, g, fontOf)))) { // the file gives no letter for it: a flat bar is the stroke that stretches a word, one without a width is a mark on its neighbour, anything else is a letter we cannot know
              var twin = function (o) { return o && typeof o === 'object' && o.originalCharCode === g.originalCharCode; }, d = drawing(S.font, g, fontOf), high = d && d.y[1] - d.y[0], long = d && d.x[1] - d.x[0], bar = d && d.y[1] < 0.25 && d.y[0] > -0.12 && high < 0.22 && long >= (g.width || 0) / 1000 * 0.9;
              if (!(w > S.size * (hidden ? 0.12 : 0))) {
                if (d) { var c = mul(p, [1, 0, 0, 1, (d.x[0] + d.x[1]) / 2 * S.size * S.hs, (d.y[0] + d.y[1]) / 2 * S.size]); out.push({ t: '\u0654', mark: 1, n: d.n, flat: long > high * 2.2, x: c[4], y: c[5], from: p[5], w: 0, s: Math.hypot(p[2], p[3]) * Math.abs(S.size) }); }
                tm = mul(tm, [1, 0, 0, 1, step, 0]); return;
              }
              g = { unicode: (bar === null ? !hidden && (twin(all[at + 1]) || twin(all[at + 2]) || twin(all[at - 1]) || twin(all[at - 2])) : bar) ? '\u0640' : '\ufffd', width: g.width };
            }
            if (g.unicode && Math.abs(q[5] - p[5]) < 1 + Math.abs(q[4] - p[4]) * 0.2) out.push({ t: g.unicode, x: Math.min(p[4], q[4]), y: p[5], w: Math.abs(q[4] - p[4]), s: Math.hypot(p[2], p[3]) * Math.abs(S.size), bare: bare(S.font, g, fontOf) }); // a line written upwards is decoration
            tm = mul(tm, [1, 0, 0, 1, step, 0]);
          });
        }
      }
    });
    return out;
  }
  /** A PDF's bytes to {pages: [[line]], ok, why}. lib is pdf.js. */
  async function read(lib, bytes) {
    var doc = await lib.getDocument({ data: bytes, verbosity: 0, isEvalSupported: false, disableFontFace: true, fontExtraProperties: true, useSystemFonts: false }).promise, pages = [];
    try { for (var n = 1; n <= Math.min(doc.numPages, 12); n++) { var p = await doc.getPage(n), list = await p.getOperatorList(), rot = p.rotate; pages.push(page(shapesOf(list, lib.OPS, function (id) { try { return p.commonObjs.get(id); } catch (e) { return null; } }))); p.cleanup(); } } finally { await doc.loadingTask.destroy(); }
    return Object.assign({ pages: pages }, reads([].concat.apply([], pages)));
  }
  var api = { read: read, page: page, line: line, reads: reads, plain: plain, shapesOf: shapesOf };
  root.CvPdf = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
