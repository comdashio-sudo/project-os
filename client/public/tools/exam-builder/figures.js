/* Exam Builder: the drawings of a question. A figure is a small description (kind and numbers); draw() turns it into lines, shapes and words, and the same
   list is shown on the screen (svg) and put in the Word paper (png), so a pupil's paper never shows anything the screen did not. */
(function (root) {
  'use strict';
  var INK = '#1b2430', SOFT = '#9FB0C4', PALE = '#DCE5EF', BLUE = '#123A63', RAD = Math.PI / 180;
  var is = function (kind) { return function () { return { kind: kind, a: Array.prototype.slice.call(arguments) }; }; };
  var api = { table: function (rows) { return { kind: 'table', rows: rows }; }, bars: is('bars'), lines: is('lines'), dots: is('dots'), ruler: is('ruler'), spinner: is('spinner'), protractor: is('protractor'), crossing: is('crossing'), triangle: is('triangle'), circle: is('circle'), parallelogram: is('parallelogram'), prism: is('prism') };
  function draw(f, lang) {
    var en = lang === 'en', el = [], say = function (p) { return p instanceof Array ? p[en ? 1 : 0] : String(p); }, cm = en ? ' cm' : ' سم', X = en ? 'x' : 'س';
    var line = function (x1, y1, x2, y2, o) { el.push(Object.assign({ p: 'line', x1: x1, y1: y1, x2: x2, y2: y2 }, o)); }, poly = function (pts, o) { el.push(Object.assign({ p: 'poly', pts: pts }, o)); }, text = function (x, y, t, o) { el.push(Object.assign({ p: 'text', x: x, y: y, t: say(t) }, o)); };
    var arc = function (cx, cy, r, a, b, o) { var pts = [], n = Math.max(2, Math.ceil(Math.abs(b - a) / 4)); for (var i = 0; i <= n; i++) { var g = (a + (b - a) * i / n) * RAD; pts.push([cx + r * Math.cos(g), cy - r * Math.sin(g)]); } poly(pts, Object.assign({ open: true }, o)); };
    var K = {
      graph: function (title, names, y, isBars) {
        var top = Math.max.apply(0, y), step = top > 40 ? 10 : 5, max = Math.ceil((top + 1) / step) * step, x0 = 44, y0 = 200, h = 150, w = 68 * names.length, up = function (v) { return y0 - h * v / max; };
        text(x0 + w / 2, 22, title, { size: 15, bold: true });
        for (var v = 0; v <= max; v += step / 5) line(x0 - (v % step ? 4 : 0), up(v), x0 + (v % step && !isBars ? 0 : v % 5 ? 0 : w), up(v), { color: v % step ? PALE : SOFT, tag: 'grid', width: 1 });
        for (v = 0; v <= max; v += step) text(x0 - 10, up(v) + 5, v, { size: 13, end: true, tag: 'scale', value: v });
        names.forEach(function (n, i) { var c = x0 + w * (i + 0.5) / names.length; if (isBars) poly([[c - 21, y0], [c - 21, up(y[i])], [c + 21, up(y[i])], [c + 21, y0]], { fill: SOFT, tag: 'bar', i: i }); else { if (i) line(x0 + w * (i - 0.5) / names.length, up(y[i - 1]), c, up(y[i]), { width: 2.4, color: BLUE }); el.push({ p: 'dot', x: c, y: up(y[i]), r: 5, tag: 'point', i: i }); } text(c, y0 + 20, n, { size: 13 }); });
        line(x0, y0, x0 + w, y0, { width: 2 }); line(x0, y0 - h, x0, y0, { width: 2 }); return [x0 + w + 14, 232];
      },
      bars: function (t, n, y) { return K.graph(t, n, y, true); }, lines: function (t, n, y) { return K.graph(t, n, y, false); },
      dots: function (title, c) { var most = Math.max(3, Math.max.apply(0, c)), h = most * 20, y = 34 + h; text(230, 20, title, { size: 15, bold: true }); line(40, y, 420, y, { width: 2 }); c.forEach(function (n, i) { var x = 70 + i * 64; line(x, y - 5, x, y + 5, { width: 2 }); text(x, y + 24, i + 1, { size: 14, tag: 'scale', value: i + 1 }); for (var k = 0; k < n; k++) el.push({ p: 'dot', x: x, y: y - 14 - k * 20, r: 6, tag: 'point' }); }); return [460, y + 36]; },
      ruler: function (a, b) { var s = 2.8, x0 = 20, at = function (mm) { return x0 + mm * s; }, y = 62, body = at(b) - 16; poly([[at(a), 22], [body, 22], [at(b), 32], [body, 42], [at(a), 42]], { fill: PALE, tag: 'pencil' }); line(body, 22, body, 42); line(at(a), 42, at(a), y, { dash: true, tag: 'from' }); line(at(b), 32, at(b), y, { dash: true, tag: 'to' }); poly([[x0 - 8, y], [at(150) + 8, y], [at(150) + 8, y + 44], [x0 - 8, y + 44]], { fill: '#FFFFFF' }); for (var m = 0; m <= 150; m++) line(at(m), y, at(m), y + (m % 10 ? m % 5 ? 8 : 12 : 18), { width: m % 10 ? 0.8 : 1.4, tag: 'tick', value: m }); for (m = 0; m <= 150; m += 10) text(at(m), y + 36, m / 10, { size: 16, tag: 'scale', value: m / 10 }); return [460, y + 54]; },
      spinner: function (labels, s) { var cx = 105, cy = 105, R = 88, n = s.length, F = ['#FFFFFF', PALE, SOFT]; for (var i = 0; i < n; i++) { var a = 90 - 360 * i / n, b = 90 - 360 * (i + 1) / n, pts = [[cx, cy]]; for (var k = 0; k <= 12; k++) { var g = (a + (b - a) * k / 12) * RAD; pts.push([cx + R * Math.cos(g), cy - R * Math.sin(g)]); } poly(pts, { fill: F[s[i]], tag: 'section' }); var c = (a + b) / 2 * RAD; text(cx + R * 0.72 * Math.cos(c), cy - R * 0.72 * Math.sin(c) + 6, labels[i], { size: 16, bold: true, tag: 'letter' }); } var q = 60 * RAD; line(cx, cy, cx + 40 * Math.cos(q), cy - 40 * Math.sin(q), { width: 4, color: BLUE }); el.push({ p: 'dot', x: cx, y: cy, r: 7 }); return [210, 210]; },
      protractor: function (a, left) { var cx = 180, cy = 182, R = 150, at = function (g, r) { return [cx + r * Math.cos(g * RAD), cy - r * Math.sin(g * RAD)]; }; arc(cx, cy, R, 0, 180, { width: 1.4 }); line(cx - R, cy, cx + R, cy, { width: 1.4 }); for (var g = 0; g <= 180; g += 5) { var p = at(g, R), q = at(g, R - (g % 10 ? 7 : 11)); line(p[0], p[1], q[0], q[1], { width: 1, tag: 'tick' }); } for (g = 0; g <= 180; g += 10) { var o = at(g, R - 21), n = at(g, R - 40); var up = g % 180 ? 4 : -5; text(o[0], o[1] + up, 180 - g, { size: 10.5, tag: 'outer', value: 180 - g, at: g }); text(n[0], n[1] + up, g, { size: 10.5, color: '#526175', tag: 'inner', value: g, at: g }); } [left ? 180 : 0, left ? 180 - a : a].forEach(function (g) { [[0, g % 180 ? R - 50 : R + 18], [R - 13, R + 18]].forEach(function (s) { var p = at(g, s[0]), q = at(g, s[1]); line(p[0], p[1], q[0], q[1], { width: 3, color: BLUE, tag: 'ray' }); }); }); /* the slanted side stops for the figures it would cross out */ el.push({ p: 'dot', x: cx, y: cy, r: 4 }); return [360, 196]; },
      crossing: function (a, opposite) { var cx = 170, cy = 95, R = 88, u = [Math.cos(a * RAD), Math.sin(a * RAD)], L = Math.min(150, R / u[1]), put = function (g, t, tag) { var r = Math.min(g[1], 180 - g[1]) < 40 ? 58 : 38, m = g[0] * RAD; text(cx + r * Math.cos(m), cy - r * Math.sin(m) + 5, t, { size: 16, bold: true, tag: tag, dir: g[0] }); }; line(cx - 155, cy, cx + 155, cy, { width: 2.2, tag: 'arm' }); line(cx - L * u[0], cy + L * u[1], cx + L * u[0], cy - L * u[1], { width: 2.2, tag: 'arm' }); arc(cx, cy, 20, 0, a, { width: 1.6 }); arc(cx, cy, 26, opposite ? 180 : a, opposite ? 180 + a : 180, { width: 1.6 }); put([a / 2, a], a + '°', 'given'); put(opposite ? [180 + a / 2, a] : [(180 + a) / 2, 180 - a], X, 'asked'); return [340, 190]; },
      triangle: function (a, b) {
        // it lies on its longest side, so that no two angles crowd each other whatever they measure
        var g = [[a, a + '°'], [b, b + '°'], [180 - a - b, X]].sort(function (p, q) { return p[0] - q[0]; }), l = g[1], r = g[0], t = g[2], W = 260, side = W * Math.sin(r[0] * RAD) / Math.sin(t[0] * RAD), h = side * Math.sin(l[0] * RAD), oy = 24 + h;
        var A = [30, oy], B = [30 + W, oy], C = [30 + side * Math.cos(l[0] * RAD), 24], unit = function (p, q) { var n = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / n, (q[1] - p[1]) / n]; };
        // each angle's words stand on the line that halves it, further in when the angle is narrow
        var put = function (p, q, s, v) { var u = unit(p, q), w = unit(p, s), m = [u[0] + w[0], u[1] + w[1]], n = Math.hypot(m[0], m[1]), d = v[0] < 28 ? 66 : v[0] < 40 ? 50 : v[0] < 70 ? 38 : 28; text(p[0] + m[0] / n * d, p[1] + m[1] / n * d + 5, v[1], { size: 15, bold: true }); };
        poly([A, B, C], { fill: '#FFFFFF', width: 2.2, tag: 'shape' }); put(A, B, C, l); put(B, A, C, r); put(C, A, B, t); return [W + 60, Math.ceil(oy + 14)];
      },
      circle: function (v, what) { var c = 90, R = 74; arc(c, c, R, 0, 360, { width: 2.2 }); line(what === 'd' ? c - R : c, c, c + R, c, { width: 2, color: BLUE, tag: what }); el.push({ p: 'dot', x: c, y: c, r: 4 }); text(what === 'd' ? c : c + R / 2, c - 9, v + cm, { size: 15, bold: true }); return [180, 180]; },
      parallelogram: function (b, h, s, off) { var k = Math.min(300 / (b + off), 120 / h, 16), x = 36, y = 24 + h * k, P0 = [x, y], P1 = [x + b * k, y], P2 = [x + (b + off) * k, y - h * k], P3 = [x + off * k, y - h * k]; poly([P0, P1, P2, P3], { fill: '#FFFFFF', width: 2.2, tag: 'shape' }); line(P3[0], P3[1], P3[0], y, { dash: true, width: 1.6, tag: 'height' }); poly([[P3[0], y - 9], [P3[0] + 9, y - 9], [P3[0] + 9, y]], { open: true, width: 1.2 }); text((P0[0] + P1[0]) / 2, y + 22, b + cm, { size: 15, bold: true }); text((P0[0] + P3[0]) / 2 - 12, (y + P3[1]) / 2, s + cm, { size: 15, bold: true, end: true, tag: 'slant' }); text(P3[0] + 10, (y + P3[1]) / 2 + 5, h + cm, { size: 15, bold: true, start: true }); return [Math.ceil(P2[0] + 24), Math.ceil(y + 34)]; },
      prism: function (o) { var k = 13, l = 60 + o.l * k * 0.9, w = 20 + o.w * k * 0.35, h = 36 + o.h * k * 0.7, x = 56, y = 20 + w * 0.7 + h, dx = w, dy = w * 0.7; poly([[x, y], [x + l, y], [x + l, y - h], [x, y - h]], { fill: '#FFFFFF', width: 2 }); poly([[x, y - h], [x + dx, y - h - dy], [x + l + dx, y - h - dy], [x + l, y - h]], { fill: PALE, width: 2 }); poly([[x + l, y], [x + l + dx, y - dy], [x + l + dx, y - h - dy], [x + l, y - h]], { fill: SOFT, width: 2 }); text(x + l / 2, y + 22, o.l + cm, { size: 15, bold: true }); text(x + l + dx / 2 + 10, y - dy / 2 + 14, o.w + cm, { size: 15, bold: true, start: true }); text(x - 8, y - h / 2 + 5, o.h + cm, { size: 15, bold: true, end: true }); return [Math.ceil(x + l + dx + 70), Math.ceil(y + 34)]; }
    };
    var size = K[f.kind].apply(null, f.a); return { w: size[0], h: size[1], el: el };
  }
  /** What a graph says in words, for a reader who cannot see it. A measuring question only says what is drawn, never its answer. */
  function alt(f, lang) {
    var en = lang === 'en', a = f.a, s = function (p) { return p[en ? 1 : 0]; }, j = en ? ', ' : '، ';
    if (f.kind === 'bars' || f.kind === 'lines') return s(a[0]) + ': ' + a[1].map(function (n, i) { return s(n) + ' ' + a[2][i]; }).join(j);
    if (f.kind === 'dots') return s(a[0]) + ': ' + a[1].map(function (n, i) { return (i + 1) + ' (' + n + ')'; }).join(j);
    if (f.kind === 'spinner') return (en ? 'Spinner: ' : 'قرص: ') + a[0].map(s).join(j);
    return { ruler: ['قلم فوق مسطرة', 'A pencil above a ruler'], protractor: ['زاوية على منقلة', 'An angle on a protractor'], crossing: ['مستقيمان متقاطعان', 'Two lines that cross'], triangle: ['مثلث', 'A triangle'], circle: ['دائرة', 'A circle'], parallelogram: ['متوازي أضلاع', 'A parallelogram'], prism: ['منشور رباعي', 'A rectangular prism'] }[f.kind][en ? 1 : 0];
  }
  /** On the screen. */
  function svg(f, lang, digits) {
    var g = draw(f, lang), NS = 'http://www.w3.org/2000/svg', doc = root.document, s = doc.createElementNS(NS, 'svg'), make = function (t, o, words) { var e = doc.createElementNS(NS, t); Object.keys(o).forEach(function (k) { if (o[k] !== undefined) e.setAttribute(k, o[k]); }); if (words !== undefined) e.textContent = words; s.appendChild(e); };
    s.setAttribute('viewBox', '0 0 ' + g.w + ' ' + g.h); s.setAttribute('role', 'img'); s.setAttribute('aria-label', alt(f, lang)); s.setAttribute('width', g.w); s.setAttribute('class', 'fig');
    g.el.forEach(function (e) {
      if (e.p === 'line') make('line', { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, stroke: e.color || INK, 'stroke-width': e.width || 1.4, 'stroke-dasharray': e.dash ? '5 4' : undefined });
      if (e.p === 'poly') make(e.open ? 'polyline' : 'polygon', { points: e.pts.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' '), fill: e.open ? 'none' : e.fill || 'none', stroke: INK, 'stroke-width': e.width || 1.4, 'stroke-linejoin': 'round' });
      if (e.p === 'dot') make('circle', { cx: e.x, cy: e.y, r: e.r, fill: BLUE });
      if (e.p === 'text') make('text', { x: e.x, y: e.y, 'font-size': e.size, 'font-weight': e.bold ? 700 : 400, fill: e.color || INK, 'text-anchor': anchor(e, lang), direction: lang === 'en' ? 'ltr' : 'rtl' }, digits(e.t));
    });
    return s;
  }
  // «end» here means the words finish at x (they stand to its left), «start» that they begin at x: in a right-to-left line the two names trade places
  function anchor(e, lang) { return !e.end && !e.start ? 'middle' : (e.end ? lang === 'en' : lang !== 'en') ? 'end' : 'start'; }
  /** In the Word paper: the bytes of a picture three times the size it is shown at, sharp when printed. */
  function png(f, lang, digits) {
    var g = draw(f, lang), c = root.document.createElement('canvas'), k = 3, x; c.width = g.w * k; c.height = g.h * k; x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#fff'; x.fillRect(0, 0, g.w, g.h); x.lineJoin = 'round';
    g.el.forEach(function (e) {
      x.strokeStyle = e.color || INK; x.lineWidth = e.width || 1.4; x.setLineDash(e.dash ? [5, 4] : []);
      if (e.p === 'line') { x.beginPath(); x.moveTo(e.x1, e.y1); x.lineTo(e.x2, e.y2); x.stroke(); }
      if (e.p === 'poly') { x.strokeStyle = INK; x.beginPath(); e.pts.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); if (!e.open) { x.closePath(); if (e.fill) { x.fillStyle = e.fill; x.fill(); } } x.stroke(); }
      if (e.p === 'dot') { x.fillStyle = BLUE; x.beginPath(); x.arc(e.x, e.y, e.r, 0, 7); x.fill(); }
      if (e.p === 'text') { x.fillStyle = e.color || INK; x.font = (e.bold ? '700 ' : '400 ') + e.size + 'px Plex, Arial, sans-serif'; x.direction = lang === 'en' ? 'ltr' : 'rtl'; x.textAlign = e.end ? 'right' : e.start ? 'left' : 'center'; x.fillText(digits(e.t), e.x, e.y); }
    });
    var b = root.atob(c.toDataURL('image/png').split(',')[1]), out = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return { bytes: out, w: g.w, h: g.h };
  }
  api.draw = draw; api.alt = alt; api.svg = svg; api.png = png;
  root.ExamFigures = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
