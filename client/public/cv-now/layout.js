/* The instant designed CV (owner, 2026-12-31: «الدفع عن طريق ميسر وربطه بالنتيجة الفورية»): where every line of the page stands. Pure: it gets the CV and a way to measure text, and
   gives back drawing steps in points on A4 paper. The page draws them on a canvas as the preview (client/public/cv-now/app.js); the server draws the same steps into the PDF
   (server/cvNow.ts), so what the buyer sees before paying is what they download. Every word is the visitor's; only the section titles, month names and levels come from here. */
(function (root) {
  'use strict';
  var W = 595.28, H = 841.89;
  var MONTHS = [['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']];
  var LEVEL = [['مبتدئ', 'Basic'], ['متوسط', 'Intermediate'], ['جيد جداً', 'Very good'], ['بطلاقة', 'Fluent'], ['اللغة الأم', 'Native']];
  // acc: the filled area and the headings; gold: lines and marks; dim: the same tone dark enough to read on white; lit: the headings and figures on the filled area; tint: the pale area
  var COLOR = {
    navy: { acc: '#10233F', gold: '#B8893B', dim: '#80591A', lit: '#E3C27E', tint: '#EEF3F8' }, green: { acc: '#17453A', gold: '#A98A3C', dim: '#6F5B1C', lit: '#E2CC8C', tint: '#EDF4F0' }, wine: { acc: '#651D36', gold: '#B07A4B', dim: '#83502A', lit: '#EBC6A2', tint: '#F8EFF2' },
    blue: { acc: '#1E4B8F', gold: '#C98A1B', dim: '#855508', lit: '#FFD37A', tint: '#EDF3FB' }, ink: { acc: '#2A2F38', gold: '#1F8A80', dim: '#17665F', lit: '#7FE0D6', tint: '#F1F2F4' }
  };
  var DESIGNS = ['pillar', 'crown', 'calm'], INK = '#1F2937', SOFT = '#5B6676', DARK = '#111827';
  var SCALES = [1.32, 1.25, 1.18, 1.12, 1.06, 1, .95, .9, .85, .8];
  var one = function (s) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim(); };

  /** The CV in one language: pairs [ar, en] become plain text, and what is empty is left out. */
  function read(o) {
    var k = o.lang === 'en' ? 1 : 0, cv = o.cv, own = function (p) { return one(Array.isArray(p) ? p[k] : p); }, sep = k ? ', ' : '، ';
    var when = function (d) { return d && d.y ? (d.m ? MONTHS[k][d.m - 1] + ' ' : '') + d.y : ''; };
    var time = function (j) { var a = when(j.from), z = j.now ? (k ? 'present' : 'الآن') : when(j.to); if (!a) return ''; if (!z || a === z) return a; return k ? a + ' to ' + z : 'من ' + a + (j.now ? ' حتى ' : ' إلى ') + z; };
    var learnt = function (list) { return (list || []).map(function (s) { return { t: own(s.what), s: [own(s.at), own(s.extra), own(s.year)].filter(Boolean).join(k ? '  ·  ' : '  ·  ') }; }).filter(function (s) { return s.t; }); };
    return {
      name: own(cv.name), role: own(cv.role), summary: own(cv.summary), contact: [own(cv.city), own(cv.phone), own(cv.mail), own(cv.link)].filter(Boolean),
      jobs: (cv.jobs || []).map(function (j) { return { t: own(j.title), at: own(j.at), time: time(j), lines: (j.lines || []).map(own).filter(Boolean) }; }).filter(function (j) { return j.t; }),
      studies: learnt(cv.studies), courses: learnt(cv.courses), skills: (cv.skills || []).map(own).filter(Boolean),
      tongues: (cv.tongues || []).map(function (g) { return own(g.t) && own(g.t) + (LEVEL[g.level] ? ': ' + LEVEL[g.level][k] : ''); }).filter(Boolean),
      figs: (cv.figs || []).map(function (f) { return { n: one(f.n), t: own(f.t) }; }).filter(function (f) { return f.n && f.t; }).slice(0, 3), sep: sep
    };
  }

  /** o = {cv, lang: 'ar'|'en', design, color, heads: {summary, work, study, courses, skills, tongues, contact, figs: [ar, en]}, order: [...], measure(text, size, weight) → points}
      → {pages: [[step, …], …], scale}. A step: {k:'r', x, y, w, h, c, r} a filled area, or {k:'t', s, x, y, z, b, c, a} text with its baseline at y; a: 'l' | 'r' | 'c' says which side x is. */
  function layout(o) {
    var best = null; for (var i = 0; i < SCALES.length; i++) { best = attempt(o, SCALES[i], 0); if (best.pages.length === 1) { if (best.free > 0 && best.gaps) { for (var air = Math.min(34, best.free * .85 / best.gaps); air > 1; air *= .7) { var wide = attempt(o, SCALES[i], air); if (wide.pages.length === 1) { best = wide; break; } } } return best; } }
    return attempt(o, .92, 0); // longer than one page even at its smallest: two readable pages, not one page nobody can read
  }
  function attempt(o, z, air) {
    var c = read(o), en = o.lang === 'en', k = en ? 1 : 0, C = COLOR[o.color] || COLOR.navy, D = DESIGNS.indexOf(o.design) >= 0 ? o.design : 'pillar', pages = [];
    var base = 10.1 * z, lead = en ? 1.5 : 1.62, start = en ? 'l' : 'r';
    var on = function (n) { while (pages.length <= n) { var p = []; pages.push(p); ground(p, pages.length - 1); } return pages[n]; };
    var rect = function (p, x, y, w, h, col, r) { p.push({ k: 'r', x: en ? x : W - x - w, y: y, w: w, h: h, c: col, r: r || 0 }); }; // x is written as in an English page; an Arabic page is its mirror
    // an Arabic line keeps «42%» written one way, the sign after the figure, as the large figures have it
    var text = function (p, s, x, y, size, b, col, a) { p.push({ k: 't', s: en ? s : s.replace(/\d[\d.,]*%/g, '\u200E$&\u200E'), x: en ? x : W - x, y: y, z: size, b: b, c: col, a: a || start }); };
    var wrap = function (s, size, b, w) { var out = [], line = ''; s.split(' ').forEach(function (word) { var next = line ? line + ' ' + word : word; if (line && o.measure(next, size, b) > w) { out.push(line); line = word; } else line = next; }); if (line) out.push(line);
      // one unbroken word wider than its column (an e-mail address): cut where it still reads
      return out.reduce(function (all, l) { while (l.indexOf(' ') < 0 && l.length > 8 && o.measure(l, size, b) > w) { var n = l.length - 1; while (n > 4 && o.measure(l.slice(0, n), size, b) > w) n--; var at = Math.max(l.lastIndexOf('@', n), l.lastIndexOf('/', n), l.lastIndexOf('.', n)); if (at < n * .4) at = n; all.push(l.slice(0, at)); l = l.slice(at); } return all.concat(l); }, []); };
    var SIDE = D === 'crown' ? 168 : 186, PAD = 30, G = D === 'pillar' ? 30 : 26;
    var ground = function (p, n) {
      if (D === 'pillar') rect(p, 0, 0, SIDE, H, C.acc);
      if (D === 'calm') rect(p, 0, 0, SIDE, H, C.tint), rect(p, 0, 0, W, 6, C.acc);
      if (D === 'crown' && n) rect(p, 0, 0, W, 10, C.acc);
    };
    // a column writes down the page and goes on at the top of the next one
    function column(x, w, y, dark) {
      var col = { x: x, w: w, y: y, n: 0, first: true, gaps: 0 }, BOTTOM = H - 34, TOP = 44;
      col.need = function (h) { if (col.y + h > BOTTOM) { col.n++; col.y = TOP; on(col.n); return true; } return false; };
      col.head = function (s, tail) { if (!col.first) { col.y += 15 * z + air; col.gaps++; } if (col.need((40 + (tail || 0)) * z)) col.y = TOP; col.first = false; var size = 12.6 * z, p = on(col.n); while (size > 8 && o.measure(s, size, 600) > w) size -= .2; col.y += size; text(p, s, x, col.y, size, 600, dark ? C.lit : C.acc); col.y += 6.5 * z; rect(p, x, col.y, w, dark ? .5 : 1.1, dark ? C.lit : C.gold); col.y += 5 * z; };
      col.para = function (s, size, b, c2, x2, w2, l) { var h = size * (l || lead); wrap(s, size, b, w2 || w).forEach(function (line) { col.need(h); col.y += h; text(on(col.n), line, x + (x2 || 0), col.y - h * .28, size, b, c2); }); };
      col.dot = function (s, size, c2) { var h = size * lead; col.need(h); var p = on(col.n), y0 = col.y; col.para(s, size, 400, c2, 11 * z, w - 11 * z); if (col.y - y0 < h * 6) rect(on(col.n) === p ? p : on(col.n), x + 1, (col.y < y0 ? 44 : y0) + h * .5, 3 * z, 3 * z, dark ? C.lit : C.gold, 1.5 * z); };
      return col;
    }
    on(0);
    var heads = o.heads, title = function (id) { return one(heads[id][k]); }, LIGHT = '#FFFFFF', PALE = '#C9D3E0', dark = D === 'pillar', sideInk = dark ? LIGHT : INK, sideSoft = dark ? PALE : SOFT;
    var nameSize = function (max, w) { var s = max; while (s > 15 && o.measure(c.name, s, 700) > w) s -= .5; return s; };
    var figs = function (col) { if (!c.figs.length) return; col.head(title('figs')); c.figs.forEach(function (f, i) { if (i) col.y += 5 * z; col.para(f.n, 21 * z, 700, dark ? C.lit : C.dim, 0, 0, 1.28); col.para(f.t, 9.3 * z, 400, sideSoft); }); };
    var contact = function (col) { if (!c.contact.length) return; col.head(title('contact')); c.contact.forEach(function (s) { var size = 9.6 * z; while (size > 7.4 && s.indexOf(' ') < 0 && o.measure(s, size, 400) > col.w) size -= .2; col.para(s, size, 400, sideInk, 0, 0, 1.75); }); };
    var skills = function (col) { if (!c.skills.length) return; col.head(title('skills')); c.skills.forEach(function (s) { col.dot(s, 9.7 * z, sideInk); }); };
    var tongues = function (col) { if (!c.tongues.length) return; col.head(title('tongues')); c.tongues.forEach(function (s) { col.para(s, 9.7 * z, 400, sideInk); }); };
    var learnt = function (col, id, list) { if (!list.length) return; col.head(title(id)); list.forEach(function (s, i) { if (i) col.y += 3 * z; col.para(s.t, base * 1.02, 600, DARK); if (s.s) col.para(s.s, 9.2 * z, 400, SOFT, 0, 0, 1.45); }); };
    var parts = {
      summary: function (col) { if (!c.summary) return; col.head(title('summary')); col.para(c.summary, base, 400, INK); },
      work: function (col) { if (!c.jobs.length) return; col.head(title('work'), 20); c.jobs.forEach(function (j, i) { if (i) { col.y += 8 * z + air * .3; col.gaps += .3; } col.need(50 * z); col.para(j.t, base * 1.1, 600, DARK); if (j.at || j.time) { col.para([j.at, j.time].filter(Boolean).join('  ·  '), 9.4 * z, 400, C.dim, 0, 0, 1.5); } col.y += 1.5 * z; j.lines.forEach(function (l) { col.dot(l, base, INK); }); }); },
      study: function (col) { learnt(col, 'study', c.studies); }, courses: function (col) { learnt(col, 'courses', c.courses); }
    };
    var main, side, order = (o.order || ['summary', 'work', 'study', 'courses']).filter(function (id) { return parts[id]; });
    if (D === 'crown') {
      var size = nameSize(30 * z, W - 2 * PAD - 20), roleLines = c.role ? wrap(c.role, 12.5 * z, 400, W - 2 * PAD) : [], line = c.contact.join('   |   '), rows = line ? (o.measure(line, 9.6 * z, 400) > W - 2 * PAD ? [c.contact.slice(0, 2).join('   |   '), c.contact.slice(2).join('   |   ')].filter(Boolean) : [line]) : [];
      var y = 34 * z + size * .8, tall = y + 21 * z * roleLines.length + 18 * z * rows.length + (c.figs.length ? 44 : 22) * z, p0 = on(0);
      rect(p0, 0, 0, W, tall, C.acc); text(p0, c.name, W / 2, y, size, 700, LIGHT, 'c'); y += 3 * z;
      roleLines.forEach(function (l) { y += 19 * z; text(p0, l, W / 2, y, 12.5 * z, 400, C.lit, 'c'); }); y += 4 * z; rows.forEach(function (l) { y += 17 * z; text(p0, l, W / 2, y, 9.6 * z, 400, '#E6ECF4', 'c'); });
      var from = tall + 20 * z;
      if (c.figs.length) { var n = c.figs.length, gap = 14, bw = Math.min(172, (W - 2 * PAD - gap * (n - 1)) / n), x0 = (W - bw * n - gap * (n - 1)) / 2, lab = c.figs.map(function (f) { return wrap(f.t, 9 * z, 400, bw - 16); }), bh = (36 + 13.5 * Math.max.apply(null, lab.map(function (l) { return l.length; }))) * z, by = tall - 24 * z;
        c.figs.forEach(function (f, i) { var x = x0 + i * (bw + gap); rect(p0, x, by, bw, bh, C.tint); rect(p0, x, by, bw, 2.4, C.gold); text(p0, f.n, x + bw / 2, by + 25 * z, 19 * z, 700, C.acc, 'c'); lab[i].forEach(function (l, m) { text(p0, l, x + bw / 2, by + (39 + 13 * m) * z, 9 * z, 400, SOFT, 'c'); }); }); from = by + bh + 18 * z; }
      main = column(PAD, W - 2 * PAD - SIDE - G, from, false); side = column(W - PAD - SIDE, SIDE, from, false);
      order.filter(function (id) { return id !== 'courses'; }).forEach(function (id) { parts[id](main); }); skills(side); parts.courses(side); tongues(side);
      pages.forEach(function (p, i) { var top = i ? 44 : from, end = Math.max(main.n === i ? main.y : main.n > i ? H - 34 : 0, side.n === i ? side.y : side.n > i ? H - 34 : 0); if (end > top) rect(p, W - PAD - SIDE - G / 2, top, .6, end - top, '#D5DCE5'); });
    } else {
      side = column(24, SIDE - 48, 40, dark); contact(side); figs(side); skills(side); tongues(side);
      main = column(SIDE + G, W - SIDE - G - PAD, 40, false); var big = nameSize(27 * z, main.w); main.y += big * .82; text(on(0), c.name, main.x, main.y, big, 700, C.acc); main.y += 5 * z; if (c.role) main.para(c.role, 13 * z, 400, C.dim, 0, 0, 1.5); main.first = false;
      order.forEach(function (id) { parts[id](main); });
    }
    return { pages: pages, scale: z, gaps: Math.max(main.gaps, side.gaps), free: H - 40 - Math.max(main.y, side.y) };
  }
  root.CvNow = { layout: layout, read: read, COLOR: COLOR, DESIGNS: DESIGNS, PAGE: { w: W, h: H }, MONTHS: MONTHS, LEVEL: LEVEL };
})(typeof window !== 'undefined' ? window : globalThis);
