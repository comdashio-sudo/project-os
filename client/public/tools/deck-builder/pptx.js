/* DASHIO Deck Builder — slide layout and PowerPoint (OOXML) writer. Pure: runs in the browser and in Node.
   1) layout(deck, opts) places every shape on a 960×540 pt grid (16:9) for one of four original themes,
      fits text by estimated width (shrinks within readable limits), and mirrors the grid for Arabic decks.
      opts: {theme, logo:{bytes,ext,w,h,dataUrl,info}, images:{id:{bytes,ext,w,h,dataUrl}}, watermark, maxSlides}
   2) toZip(model, JSZip) writes a real .pptx: theme, master, 4 layouts with editable placeholders, slides,
      pictures, native charts (c:chart parts with an embedded workbook) and native tables.
   3) toHtml(model, i, px) draws the same shapes as an HTML thumbnail, so the preview is the file.
   Node:    const DeckPptx = require('./pptx.js');  Browser: window.DeckPptx */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DeckPptx = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var W = 960, H = 540, MX = 56, CW = W - 2 * MX;
  var G = { kickY: 30, titleY: 50, titleH: 72, ruleY: 130, bodyY: 150, bodyH: 322, footY: 500, footH: 20, lineY: 490 };
  var MIN_BODY = 18, MIN_NOTE = 16, FOOT = 11;

  /* ---------- themes (original designs) ---------- */
  var THEMES = {
    light: { id: 'light', name: { ar: 'DASHIO النهاري', en: 'DASHIO Day' }, motif: 'bars', dark: false, font: 'Arial', fontCs: 'Arial',
      bg: 'FFFFFF', panel: 'F1F5F9', deep: 'E2E9F1', accent: '2ED3C6', accentInk: '0A7C73', chart2: '0F9488', onAccent: '0B1A2E', bar2: 'B4C1CF',
      ink: '0B1A2E', ink2: '34485C', muted: '5B6C7E', line: 'D9E1EA', track: 'E6ECF2', warn: 'C2410C', tile: false,
      hero: '0B1A2E', heroInk: 'FFFFFF', heroAccent: '2ED3C6', heroMuted: 'A9BDD0',
      secBg: '0B1A2E', secInk: 'FFFFFF', secNum: '2ED3C6', secMuted: 'A9BDD0' },
    dashio: { id: 'dashio', name: { ar: 'DASHIO الليلي', en: 'DASHIO Night' }, motif: 'bars', dark: true, font: 'Arial', fontCs: 'Arial',
      bg: '0B1A2E', panel: '102440', deep: '123A63', accent: '2ED3C6', accentInk: '2ED3C6', chart2: '2ED3C6', onAccent: '0B1A2E', bar2: '4E7BA6',
      ink: 'FFFFFF', ink2: 'D5E2EE', muted: 'A3B8CC', line: '1E3A5C', track: '1E3A5C', warn: 'FFC857', tile: true,
      hero: '123A63', heroInk: 'FFFFFF', heroAccent: '2ED3C6', heroMuted: 'B5C8DA',
      secBg: '0B1A2E', secInk: 'FFFFFF', secNum: '2ED3C6', secMuted: 'A3B8CC' },
    quartz: { id: 'quartz', name: { ar: 'كوارتز', en: 'Quartz' }, motif: 'frame', dark: false, font: 'Calibri', fontCs: 'Arial',
      bg: 'FFFFFF', panel: 'F1F4F8', deep: 'E3E9F1', accent: '2F5D8A', accentInk: '2F5D8A', chart2: '2F5D8A', onAccent: 'FFFFFF', bar2: 'B9C8D8',
      ink: '1B2430', ink2: '3A4656', muted: '5F6E7E', line: 'D9E0E8', track: 'E3E9F1', warn: 'B45309', tile: false,
      hero: '2F5D8A', heroInk: 'FFFFFF', heroAccent: 'FFFFFF', heroMuted: 'D6E1EE',
      secBg: '2F5D8A', secInk: 'FFFFFF', secNum: 'FFFFFF', secMuted: 'D6E1EE' },
    dune: { id: 'dune', name: { ar: 'رمال', en: 'Dune' }, motif: 'band', dark: false, font: 'Arial', fontCs: 'Arial',
      bg: 'F7F4EE', panel: 'EEE7DB', deep: 'E2D8C7', accent: 'A0522D', accentInk: '93491F', chart2: 'A0522D', onAccent: 'FFFFFF', bar2: 'D3BFA9',
      ink: '2A2522', ink2: '4A423C', muted: '6E645C', line: 'DDD3C4', track: 'E5DCCD', warn: 'B45309', tile: false,
      hero: '2A2522', heroInk: 'F7F4EE', heroAccent: 'D98A5F', heroMuted: 'CFC5B8',
      secBg: '2A2522', secInk: 'F7F4EE', secNum: 'D98A5F', secMuted: 'CFC5B8' }
  };

  /* ---------- colour: contrast, logo analysis, brand accent ---------- */
  function rgb(hex) { var n = parseInt(hex, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hexOf(c) { return c.map(function (v) { var s = Math.max(0, Math.min(255, Math.round(v))).toString(16); return s.length < 2 ? '0' + s : s; }).join('').toUpperCase(); }
  function lum(hex) { return rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(hex, to, t) { var a = rgb(hex), b = rgb(to); return hexOf(a.map(function (v, i) { return v + (b[i] - v) * t; })); }
  /** Darkens (on a light ground) or lightens (on a dark one) until the colour reaches the ratio; null when the hue would be lost. */
  function ensure(hex, bg, ratio) {
    if (contrast(hex, bg) >= ratio) return hex;
    var to = lum(bg) > 0.4 ? '000000' : 'FFFFFF';
    for (var t = 0.05; t <= 0.6; t += 0.05) { var c = mix(hex, to, t); if (contrast(c, bg) >= ratio) return c; }
    return null;
  }
  function sat(hex) { var c = rgb(hex).map(function (v) { return v / 255; }), mx = Math.max.apply(null, c), mn = Math.min.apply(null, c); return mx === 0 ? 0 : (mx - mn) / mx; }
  /** Reads a logo's pixels (RGBA, any size): dominant saturated colour, mean luminance of its ink, whether it has a transparent ground. */
  function analyzeLogo(px, w, h) {
    var buckets = {}, n = 0, lumSum = 0, opaque = 0, total = w * h;
    for (var i = 0; i < total; i++) {
      var r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], a = px[i * 4 + 3];
      if (a >= 200) opaque++;
      if (a < 128) continue;
      var hx = hexOf([r, g, b]), L = lum(hx);
      if (L > 0.92) continue; // the white ground of an opaque logo is not ink
      lumSum += L; n++;
      if (sat(hx) < 0.28 || L < 0.02) continue;
      var k = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4);
      var e = buckets[k] || (buckets[k] = { c: 0, r: 0, g: 0, b: 0 }); e.c++; e.r += r; e.g += g; e.b += b;
    }
    var best = null; Object.keys(buckets).forEach(function (k) { if (!best || buckets[k].c > best.c) best = buckets[k]; });
    return { color: best && best.c >= n * 0.06 ? hexOf([best.r / best.c, best.g / best.c, best.b / best.c]) : null,
      lum: n ? lumSum / n : 0.5, opaque: opaque / total > 0.98, corner: hexOf([px[0], px[1], px[2]]) };
  }
  /** Theme with the logo's colour as accent; every text use is checked for contrast and falls back per use when it fails. */
  function brandTheme(th, info) {
    var t = {}; Object.keys(th).forEach(function (k) { t[k] = th[k]; });
    t.brand = { from: info && info.color || null, applied: false, fallback: [] };
    if (!info || !info.color) return t;
    var c = info.color;
    var ink = ensure(c, th.bg, 4.5), ch = ensure(c, th.bg, 3), ha = ensure(c, th.hero, 3), sn = ensure(c, th.secBg, 3);
    if (!ink) { t.brand.fallback.push('text'); return t; }
    t.accentInk = ink;
    if (ch) t.chart2 = ch; else t.brand.fallback.push('chart');
    if (ha) t.heroAccent = ha; else t.brand.fallback.push('panel');
    if (sn) t.secNum = sn;
    t.accent = c; t.onAccent = contrast(c, 'FFFFFF') >= contrast(c, th.ink) ? 'FFFFFF' : th.ink;
    t.brand.applied = true;
    return t;
  }
  /** Plate behind the logo when it would not read on this ground: {fill} or null. */
  function logoPlate(logo, bg, th) {
    var info = logo && logo.info;
    if (!info) return th.dark ? { fill: 'FFFFFF' } : null;
    if (info.opaque) return contrast(info.corner, bg) > 1.25 ? { fill: info.corner } : null;
    var g = 255 * Math.pow(info.lum, 1 / 2.2), grey = hexOf([g, g, g]);
    if (contrast(grey, bg) >= 3) return null; // WCAG 3:1 for graphics
    return { fill: info.lum < 0.35 ? 'FFFFFF' : '0B1A2E' };
  }

  /* ---------- text measuring (estimate, conservative) ---------- */
  var AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
  function isRtl(s) {
    var a = (String(s).match(/[\u0600-\u06FF]/g) || []).length, l = (String(s).match(/[A-Za-z]/g) || []).length;
    if (!a) return false; if (!l) return true; return a / (a + l) >= 0.4;
  }
  function charW(ch) {
    if (ch === ' ') return 0.28;
    if (/[\u064B-\u065F\u0670\u200E\u200F]/.test(ch)) return 0;
    // measured: IBM Plex Sans Arabic Bold, the Arabic face the slides fall back to, runs about 0.6 em a letter (0.52 let «مقاول باطن إضافي» wrap at 26 pt)
    if (AR.test(ch)) return 0.6;
    if (/[0-9]/.test(ch)) return 0.56;
    if (/[a-z]/.test(ch)) return /[ijlft]/.test(ch) ? 0.3 : /[mw]/.test(ch) ? 0.84 : 0.53;
    if (/[A-Z]/.test(ch)) return /[MW]/.test(ch) ? 0.86 : /[I]/.test(ch) ? 0.3 : 0.68;
    if (/[.,:;'"!|،؛()\-–]/.test(ch)) return 0.32;
    if (ch === '%') return 0.9;
    return 0.6;
  }
  function textW(s, size, bold) { var w = 0; s = String(s); for (var i = 0; i < s.length; i++) w += charW(s[i]); return w * size * (bold ? 1.07 : 1); }
  /** Lines a paragraph takes in a box `width` pt wide (greedy word wrap). */
  function lines(s, width, size, bold) {
    var words = String(s).split(/\s+/).filter(Boolean), n = 1, cur = 0, sp = 0.28 * size;
    if (!words.length) return 1;
    words.forEach(function (w) {
      var ww = textW(w, size, bold);
      if (ww > width) { n += (cur ? 1 : 0) + Math.floor(ww / width); cur = ww % width; return; }
      if (cur && cur + sp + ww > width) { n++; cur = ww; } else cur += (cur ? sp : 0) + ww;
    });
    return n;
  }
  /** Largest size from max down to min at which the paragraphs fit the box. paras: [{text, indent, scale, bold, gap}] */
  function fit(paras, w, h, max, min, lnSp, gapEm) {
    lnSp = lnSp || 1.1; gapEm = gapEm === undefined ? 0.5 : gapEm;
    function tot(s) { var t = 0; paras.forEach(function (p, i) { var sz = s * (p.scale || 1); t += lines(p.text, w - (p.indent || 0), sz, p.bold) * sz * 1.2 * lnSp + (i ? sz * gapEm * (p.gap === undefined ? 1 : p.gap) : 0); }); return t; }
    for (var s = max; s >= min; s -= 1) { var t = tot(s); if (t <= h) return { size: s, height: t, ok: true }; }
    return { size: min, height: tot(min), ok: false };
  }
  function textH(t, w, size, bold, lnSp) { return lines(t, w, size, bold) * size * 1.2 * (lnSp || 1); }
  /** Narrowest width (not under 55%) that keeps the same number of lines: avoids one word alone on the last line. */
  function balance(t, w, size) {
    var n = lines(t, w, size, true); if (n < 2) return w;
    var lo = w * 0.55, hi = w;
    for (var i = 0; i < 14; i++) { var mid = (lo + hi) / 2; if (lines(t, mid, size, true) > n) lo = mid; else hi = mid; }
    return Math.min(w, hi * 1.1 + size);
  }
  /** Crop (fractions per side) that fills a box with a picture without stretching it. */
  function cover(iw, ih, bw, bh) {
    if (!iw || !ih) return null;
    var r = iw / ih, R = bw / bh;
    if (Math.abs(r - R) < 0.005) return null;
    if (r > R) { var cut = (1 - R / r) / 2; return { l: cut, r: cut, t: 0, b: 0 }; }
    var c2 = (1 - r / R) / 2; return { l: 0, r: 0, t: c2, b: c2 };
  }

  /* ---------- shape helpers (logical coordinates: x from the start side) ---------- */
  function rect(x, y, w, h, fill, o) { o = o || {}; return { t: 'rect', x: x, y: y, w: w, h: h, fill: fill, alpha: o.alpha, radius: o.radius, line: o.line, name: o.name || 'Decoration' }; }
  function oval(x, y, w, h, fill, o) { o = o || {}; return { t: 'ellipse', x: x, y: y, w: w, h: h, fill: fill, alpha: o.alpha, line: o.line, name: o.name || 'Marker' }; }
  function run(text, size, color, o) { o = o || {}; return { text: String(text), size: size, color: color, bold: !!o.bold, alpha: o.alpha, field: o.field }; }
  function para(runs, o) { o = o || {}; var txt = runs.map(function (r) { return r.text; }).join(''); return { runs: runs, align: o.align || 'start', rtl: o.rtl === undefined ? isRtl(txt) : o.rtl, bullet: o.bullet || null, indent: o.indent || 0, lnSp: o.lnSp || 100, spcBef: o.spcBef || 0 }; }
  function text(x, y, w, h, paras, o) { o = o || {}; return { t: 'text', x: x, y: y, w: w, h: h, paras: paras, anchor: o.anchor || 't', ph: o.ph || null, name: o.name || 'Text', autofit: o.autofit !== false, rot: o.rot || 0, fill: o.fill, radius: o.radius, inset: o.inset }; }
  function img(ref, x, y, w, h, media, name) { var m = media[ref]; return { t: 'img', ref: ref, x: x, y: y, w: w, h: h, crop: m ? cover(m.w, m.h, w, h) : null, name: name || 'Picture' }; }
  function lbl(lang) { return LABELS[lang] || LABELS.en; }

  var LABELS = {
    ar: { trial: 'نسخة تجريبية · DASHIO', trialFoot: 'نسخة تجريبية من منشئ العروض DASHIO', clickTitle: 'انقر لتحرير العنوان', clickText: 'انقر لإضافة نص', clickSub: 'انقر لإضافة عنوان فرعي',
      takeaway: 'الخلاصة', causes: 'الأسباب كما وردت في التقرير', actions: 'المعالجة الجارية', plan: 'المخطط', actual: 'الفعلي', gapLbl: 'الفجوة', response: 'المعالجة',
      action: 'الإجراء', owner: 'المسؤول', when: 'الموعد', done: 'مكتمل', late: 'متأخر', now: 'جارٍ', next: 'المرحلة التالية', of: 'من', milestonesDone: 'مراحل مكتملة' },
    en: { trial: 'TRIAL · DASHIO', trialFoot: 'Trial copy from DASHIO Deck Builder', clickTitle: 'Click to edit title', clickText: 'Click to add text', clickSub: 'Click to add subtitle',
      takeaway: 'Takeaway', causes: 'Causes stated in the notes', actions: 'Recovery under way', plan: 'Plan', actual: 'Actual', gapLbl: 'Gap', response: 'Response',
      action: 'Action', owner: 'Owner', when: 'Due', done: 'Done', late: 'Delayed', now: 'In progress', next: 'Next milestone', of: 'of', milestonesDone: 'milestones done' }
  };

  /* ---------- layouts: decoration every slide of a kind shares (also used by new slides in PowerPoint) ---------- */
  /** Logo kept in proportion inside maxW×maxH, flush with the box's start (atStart) or end, on a plate when it would not read. */
  function logoBox(logo, x, y, maxW, maxH, bg, th, atStart, name) {
    if (!logo || !logo.w || !logo.h) return [];
    var plate = logoPlate(logo, bg, th), pad = plate ? Math.round(maxH * 0.16) : 0, r = logo.w / logo.h;
    var w = Math.min(maxW - pad * 2, (maxH - pad * 2) * r), h = w / r, out = [];
    var x0 = atStart ? x : x + maxW - w - pad * 2;
    if (plate) out.push(rect(x0, y, w + pad * 2, h + pad * 2, plate.fill, { radius: 9000, name: 'Logo plate' }));
    out.push({ t: 'img', ref: 'logo', x: x0 + pad, y: y + pad, w: w, h: h, name: name || 'Logo' });
    return out;
  }
  function bars(x, y, th, color, k) {
    var s = [], spec = [[196, 1], [132, 0.5], [236, 0.85], [92, 0.35], [164, 0.65]].slice(0, k || 5);
    spec.forEach(function (b, i) { s.push(rect(x, y + i * 38, b[0], 12, color, { alpha: b[1] < 1 ? b[1] : undefined, radius: 50000, name: 'Data bar' })); });
    return s;
  }
  function titleLayout(th) { return { bg: th.bg, shapes: [] }; }
  function contentLayout(th, company, logo) {
    var s = [];
    s.push(rect(MX, G.ruleY, 48, 4, th.accent, { name: 'Accent rule' }));
    if (th.motif === 'frame') s.push(rect(0, 0, 10, 540, th.accent, { name: 'Edge strip' }));
    else if (!th.dark) s.push(rect(0, 0, W, 6, th.hero, { name: 'Top band' }));
    s.push(rect(MX, G.lineY, CW, 0.75, th.line, { name: 'Footer line' }));
    if (company) s.push(text(MX, G.footY, 520, G.footH, [para([run(company, FOOT, th.muted)], { align: 'start' })], { name: 'Footer', autofit: false }));
    s = s.concat(logoBox(logo, W - MX - 120, 26, 120, 46, th.bg, th, false));
    return { bg: th.bg, shapes: s };
  }
  function sectionLayout(th) {
    var s = [rect(W - 250, 0, 250, 540, th.dark ? th.panel : mix(th.secBg, 'FFFFFF', 0.08), { name: 'Side panel' })];
    s = s.concat(bars(W - 214, 232, th, th.secNum, 3));
    s.push(rect(MX, 262, 64, 5, th.secNum, { name: 'Accent rule' }));
    return { bg: th.secBg, shapes: s };
  }

  /* ---------- slides ---------- */
  function heading(sl, th, ctx, n) {
    var tw = CW - (ctx.logo ? 150 : 0), out = [];
    var ty = sl.kicker ? G.titleY : 36, thh = sl.kicker ? G.titleH : 86;
    if (sl.kicker) out.push(text(MX, G.kickY, tw, 20, [para([run(sl.kicker, 14, th.accentInk, { bold: true })])], { name: 'Kicker', autofit: false }));
    var f = fit([{ text: sl.title, bold: true }], tw, thh, sl.kicker ? 28 : 30, 20, 1.0);
    if (!f.ok) ctx.report.overflow.push(n);
    out.push(text(MX, ty, tw, thh, [para([run(sl.title, f.size, th.ink, { bold: true })], { lnSp: 100 })], { ph: 'title', anchor: 'b', name: 'Title' }));
    return out;
  }
  /** «تحديث حالة المشتريات — مشروع مستشفى الأمل» → [main, rest] when both sides have words; otherwise null. */
  function splitDash(t) { var m = String(t).match(/^(.{6,}?)\s+[—–]\s+(.{3,})$/); return m ? [m[1].trim(), m[2].trim()] : null; }
  /** A free shape from absolute points (one or more paths). closed paths fill; open paths only stroke. Mirrored decks flip it. */
  function poly(paths, fill, o) {
    o = o || {}; if (typeof paths[0][0] === 'number') paths = [paths];
    var xs = [], ys = []; paths.forEach(function (p) { p.forEach(function (q) { xs.push(q[0]); ys.push(q[1]); }); });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys), w = Math.max(0.5, Math.max.apply(null, xs) - x0), h = Math.max(0.5, Math.max.apply(null, ys) - y0);
    return { t: 'poly', x: x0, y: y0, w: w, h: h, paths: paths.map(function (p) { return p.map(function (q) { return [q[0] - x0, q[1] - y0]; }); }), open: !!o.open, fill: fill, alpha: o.alpha, line: o.line, name: o.name || 'Drawing' };
  }
  function lineS(pts, color, wd, o) { o = o || {}; return poly(pts, null, { open: true, line: { w: wd, color: color, alpha: o.alpha }, name: o.name || 'Line' }); }
  /** Cover illustration drawn from the project data: dusk sky, the tower with its built floors, a lattice tower crane. Not a photo. */
  function towerScene(sl, th, bg) {
    var sh = [], SX = 500, SW = 460, HOR = 372, T = sl.tower, nF = Math.min(40, T.floors), built = Math.min(T.now, nF);
    sh.push(Object.assign(rect(SX, 0, SW, HOR, null, { name: 'Sky' }), { grad: [[0, bg], [0.55, '27305A'], [0.85, '8A4B4E'], [1, 'D9824F']] }));
    sh.push(rect(SX, HOR, SW, H - HOR, '0A1322', { name: 'Ground' }));
    sh.push(Object.assign(rect(SX, 0, 90, H, null, { name: 'Fade' }), { grad: [[0, bg, 1], [1, bg, 0]], ang: 0 })); // soft edge into the page
    // distant city
    var sky = [[SX, HOR]], xx = SX, hs = [26, 40, 18, 52, 30, 22, 64, 36, 20, 44, 28, 58, 24, 34, 48, 20, 30], k = 0;
    while (xx < SX + SW) { var bw = 18 + (k * 7) % 16, bh = hs[k % hs.length]; sky.push([xx, HOR - bh], [xx + bw, HOR - bh]); xx += bw + 4; sky.push([xx, HOR]); k++; }
    sky.push([SX + SW, HOR]);
    sh.push(poly(sky, '1A2142', { alpha: 0.9, name: 'Skyline' }));
    // the tower: front face, side face in perspective, one row per floor
    var fx = 640, fw = 128, sd = 40, sk = 14, fh = Math.min(10.5, 250 / nF), base = HOR, top = base - nF * fh;
    for (var f = 0; f < built; f++) {
      var y1 = base - (f + 1) * fh, glazed = f < Math.round(built * 0.62);
      sh.push(rect(fx, y1, fw, fh, glazed ? '3E5F86' : '2A2F3A', { name: 'Floor front' }));
      sh.push(poly([[fx + fw, y1], [fx + fw + sd, y1 - sk], [fx + fw + sd, y1 - sk + fh], [fx + fw, y1 + fh]], glazed ? '2C4565' : '4A4E57', { name: 'Floor side' }));
      if (!glazed) sh.push(lineS([[fx + fw, y1 + fh - 0.8], [fx + fw + sd, y1 - sk + fh - 0.8]], 'C9C2B6', 1.4, { name: 'Slab edge side' }));
      if (glazed) for (var wdx = 0; wdx < 7; wdx++) { var lit = (f * 7 + wdx * 3) % 11 === 0; sh.push(rect(fx + 5 + wdx * 17.4, y1 + 1.8, 13, fh - 3.6, lit ? 'F6C77A' : '7FA3C8', { alpha: lit ? 0.85 : 0.35, name: 'Window' })); }
      else for (var cdx = 0; cdx <= 6; cdx++) sh.push(rect(fx + cdx * (fw - 4) / 6, y1, 4, fh, '9C968C', { name: 'Column' }));
      sh.push(rect(fx - 2, y1 + fh - 1.6, fw + 4, 1.6, glazed ? '9DB7D3' : 'C9C2B6', { alpha: glazed ? 0.5 : 1, name: 'Slab edge' }));
    }
    var yTop = base - built * fh;
    sh.push(poly([[fx - 2, yTop], [fx + fw + 2, yTop], [fx + fw + sd + 2, yTop - sk], [fx + sd, yTop - sk]], 'C9C2B6', { name: 'Top slab' }));
    for (var r = 0; r < 9; r++) sh.push(rect(fx + 8 + r * 14, yTop - 7, 1.2, 7, 'C9C2B6', { name: 'Rebar' }));
    // the tower crane: lattice mast, jib over the building, counter-jib and weight, hook with a load
    var cy = '#E3B341'.slice(1), mx = fx + fw + sd + 34, jy = top - 34, mw = 7;
    var zig = []; for (var yy = base; yy > jy; yy -= 9) zig.push([mx, yy], [mx + mw, yy - 4.5]);
    sh.push(lineS([[mx, base], [mx, jy]], cy, 1.6, { name: 'Mast' }), lineS([[mx + mw, base], [mx + mw, jy]], cy, 1.6, { name: 'Mast' }), lineS(zig, cy, 0.8, { name: 'Mast bracing' }));
    var jx0 = mx - 230, jx1 = mx + mw + 70, jz = []; for (var xj = jx0; xj < mx; xj += 9) jz.push([xj, jy], [xj + 4.5, jy - 6]);
    sh.push(lineS([[jx0, jy], [jx1, jy]], cy, 1.6, { name: 'Jib' }), lineS([[jx0, jy - 6], [mx, jy - 6]], cy, 1.0, { name: 'Jib top chord' }), lineS(jz, cy, 0.7, { name: 'Jib bracing' }));
    sh.push(poly([[mx - 2, jy], [mx + mw / 2, jy - 26], [mx + mw + 2, jy]], null, { open: true, line: { w: 1.2, color: cy }, name: 'Apex' }), lineS([[mx + mw / 2, jy - 26], [jx0 + 20, jy - 6]], cy, 0.7, { name: 'Pendant' }), lineS([[mx + mw / 2, jy - 26], [jx1 - 6, jy]], cy, 0.7, { name: 'Pendant' }));
    sh.push(rect(jx1 - 22, jy + 1, 18, 12, '6B6F78', { name: 'Counterweight' }), rect(mx - 9, jy + 2, 10, 10, cy, { name: 'Cab' }));
    var hx0 = mx - 120; sh.push(lineS([[hx0, jy], [hx0, yTop - 40]], 'B7BCC6', 0.8, { name: 'Hook line' }), rect(hx0 - 9, yTop - 40, 18, 8, '9C968C', { name: 'Load' }));
    sh.push(text(SX + 70, HOR + 4, SW - 90, 16, [para([run(T.label, 11, 'A9BDD0', { bold: true })], { align: 'ctr' })], { name: 'Illustration note', autofit: false }));
    return sh;
  }
  /** Default cover picture when the buyer gives none: the project's own S-curve, drawn large from the file (planned line,
      actual area to the data date). No stock picture and nothing invented: the drawing is the data. */
  function curveScene(sl, th, bg, deck) {
    var sh = [], SX = 500, SW = 460, HOR = 372, C = sl.curve, n = C.plan.length, acc = th.heroAccent || th.accent;
    sh.push(Object.assign(rect(SX, 0, SW, HOR, null, { name: 'Panel' }), { grad: [[0, bg], [1, mix(bg, acc, 0.16)]], ang: 90 }));
    sh.push(Object.assign(rect(SX, 0, 90, HOR, null, { name: 'Fade' }), { grad: [[0, bg, 1], [1, bg, 0]], ang: 0 }));
    // time runs left to right in both languages, as on every chart of the deck: the data shapes are placed in final
    // page positions (abs) so the right-to-left mirroring of an Arabic page leaves their direction alone
    var rtl = deck && deck.dir === 'rtl', x0 = rtl ? W - SX - SW + 34 : SX + 90, x1 = rtl ? W - SX - 90 : SX + SW - 34, y0 = HOR - 34, y1 = 70, X = function (i) { return x0 + (x1 - x0) * i / Math.max(1, n - 1); }, Y = function (v) { return y0 - (y0 - y1) * Math.max(0, Math.min(100, v)) / 100; };
    var A = function (o) { o.abs = true; return o; };
    for (var g = 0; g <= 4; g++) sh.push(A(rect(x0, Y(g * 25), x1 - x0, 0.6, 'FFFFFF', { alpha: 0.08, name: 'Grid' })));
    var now = Math.max(0, Math.min(n - 1, C.now)), act = [];
    for (var i = 0; i <= now; i++) if (C.actual[i] !== null && C.actual[i] !== undefined) act.push([X(i), Y(C.actual[i])]);
    if (act.length > 1) sh.push(A(poly([[act[0][0], y0]].concat(act, [[act[act.length - 1][0], y0]]), acc, { alpha: 0.22, name: 'Actual area' })), A(lineS(act, acc, 3, { name: 'Actual line' })));
    var pl = C.plan.map(function (v, i2) { return [X(i2), Y(v)]; });
    sh.push(A(lineS(pl, 'C9D3E0', 1.6, { name: 'Planned line' })));
    if (act.length) { var e = act[act.length - 1]; sh.push(A(oval(e[0] - 6, e[1] - 6, 12, 12, acc, { name: 'Data date dot' }))); }
    sh.push(text(SX + 70, HOR + 4, SW - 90, 16, [para([run(C.label, 11, 'A9BDD0', { bold: true })], { align: 'ctr' })], { name: 'Illustration note', autofit: false }));
    return sh;
  }
  /** Cover for a status deck with figures: dark full-bleed page, the title, and a strip of the three figures a committee reads first. */
  function statusCover(sl, th, deck, ctx) {
    var sh = [], media = ctx.media, hasImg = sl.image && media[sl.image], logo = ctx.logo, T = tones({ dark: true }), ar = deck.lang === 'ar';
    var bg = th.dark ? th.bg : th.hero, ink = 'FFFFFF', muted = th.dark ? th.muted : th.heroMuted, acc = th.heroAccent || th.accent;
    sh.push(rect(0, 0, W, H, bg, { name: 'Background' }));
    var colW = 520;
    if (hasImg) {
      // the same frame as the drawing: picture on the far side, a soft edge into the page, an optional note under it
      sh.push(img(sl.image, 500, 0, 460, 372, media, 'Cover picture'));
      sh.push(Object.assign(rect(500, 0, 90, 372, null, { name: 'Fade' }), { grad: [[0, bg, 1], [1, bg, 0]], ang: 0 }));
      sh.push(Object.assign(rect(500, 300, 460, 72, null, { name: 'Bottom shade' }), { grad: [[0, bg, 0], [1, bg, 0.85]], ang: 90 }));
      if (sl.imageNote) sh.push(text(570, 376, 370, 16, [para([run(sl.imageNote, 11, 'A9BDD0', { bold: true })], { align: 'ctr' })], { name: 'Picture note', autofit: false }));
      colW = 420;
    } else if (sl.tower) { sh = sh.concat(towerScene(sl, th, bg)); colW = 420; }
    else if (sl.curve && sl.curve.plan && sl.curve.plan.length > 2) { sh = sh.concat(curveScene(sl, th, bg, deck)); colW = 420; }
    if (logo) sh = sh.concat(logoBox(logo, MX, 40, 200, 60, bg, th, true));
    if (sl.kicker || sl.date) sh.push(text(MX, 128, colW, 22, [para([run(sl.kicker || sl.date, 15, acc, { bold: true })])], { name: 'Kicker', autofit: false }));
    var tf = fit([{ text: sl.title, bold: true }], colW, 128, 42, 28, 1.0);
    sh.push(text(MX, 152, colW, 128, [para([run(sl.title, tf.size, ink, { bold: true })], { lnSp: 100 })], { ph: 'ctrTitle', anchor: 't', name: 'Title' }));
    if (sl.subtitle) { var sf = fit([{ text: sl.subtitle }], colW, 52, 19, 15, 1.05); sh.push(text(MX, 290, colW, 52, [para([run(sl.subtitle, sf.size, muted)], { lnSp: 105 })], { ph: 'subTitle', name: 'Subtitle' })); }
    // the figures strip
    var y = 392, h = 96, k = sl.stats.length, cw = CW / k;
    sh.push(rect(MX, y, CW, h, th.dark ? th.panel : mix(bg, 'FFFFFF', 0.08), { radius: 6000, name: 'Figures strip' }));
    sl.stats.forEach(function (s, i) {
      var x = MX + i * cw, pad = 22, iw = cw - pad * 2, col = s.tone === 'accent' ? acc : T[s.tone] || ink;
      if (i) sh.push(rect(x, y + 18, 0.75, h - 36, muted, { alpha: 0.5, name: 'Divider' }));
      sh.push(text(x + pad, y + 14, iw, 18, [para([run(s.label, 13, muted, { bold: true })])], { name: 'Figure label', autofit: false }));
      // sized by its measured width, Arabic as English: one line down to 14 pt, then two lines (a long option name), never over its label
      var vs = 26; while (vs > 14 && textW(s.value, vs, true) > iw) vs -= 1;
      var two = textW(s.value, vs, true) > iw; if (two) { vs = 14; while (vs > 10 && lines(s.value, iw, vs, true) > 2) vs -= 0.5; }
      sh.push(text(x + pad, y + 33, iw, 34, [para([run(s.value, vs, ink, { bold: true })], { rtl: ar && /[\u0600-\u06FF]/.test(s.value), lnSp: two ? 95 : 100 })], { name: 'Figure', autofit: false, anchor: 'b' }));
      sh.push(text(x + pad, y + 68, iw, 18, [para([run(s.note, 13, col, { bold: true })])], { name: 'Figure note', autofit: false }));
    });
    var meta = sl.company || deck.company || '';
    if (meta) sh.push(text(MX, 500, CW, 20, [para([run(meta, 13, muted)])], { name: 'Details', autofit: false }));
    return sh;
  }
  function coverSlide(sl, th, deck, ctx) {
    if (sl.stats && sl.stats.length) return statusCover(sl, th, deck, ctx);
    var sh = [], media = ctx.media, hasImg = sl.image && media[sl.image], logo = ctx.logo;
    var colW = hasImg ? 372 : 500, tx = MX;
    if (hasImg) {
      sh.push(img(sl.image, 472, 0, 488, 540, media, 'Cover picture'));
      sh.push(rect(466, 0, 6, 540, th.accent, { name: 'Picture edge' }));
    } else if (th.motif === 'bars') {
      sh.push(rect(612, 0, 348, 540, th.dark ? th.panel : th.hero, { name: 'Side panel' }));
      sh = sh.concat(bars(660, 196, th, th.heroAccent));
    } else if (th.motif === 'frame') {
      sh.push(rect(0, 0, 16, 540, th.accent, { name: 'Edge strip' }), rect(W - 232, 0, 232, 320, th.accent, { name: 'Corner block' }), rect(W - 288, 264, 112, 112, th.bar2, { name: 'Corner square' }), rect(0, 452, W, 88, th.panel, { name: 'Base band' }));
      tx = MX + 16;
    } else {
      sh.push(rect(612, 0, 348, 540, th.hero, { name: 'Side panel' }), oval(700, 300, 180, 180, th.heroAccent, { alpha: 0.85, name: 'Disc' }));
    }
    if (logo) sh = sh.concat(logoBox(logo, tx, 44, 190, 64, th.bg, th, true));
    else sh.push(rect(tx, 54, 14, 14, th.accent, { name: 'Mark' }));
    var parts = splitDash(sl.title);
    if (parts) {
      var tf2 = fit([{ text: parts[0], bold: true }, { text: parts[1], bold: true, scale: 0.78, gap: 0.2 }], colW, 170, 40, 24, 1.0);
      sh.push(text(tx, 150, colW, 170, [para([run(parts[0], tf2.size, th.ink, { bold: true })], { lnSp: 100 }), para([run(parts[1], Math.round(tf2.size * 0.78), th.ink2, { bold: true })], { lnSp: 100, spcBef: Math.round(tf2.size * 0.2) })], { ph: 'ctrTitle', anchor: 'b', name: 'Title' }));
    } else {
      var tf = fit([{ text: sl.title, bold: true }], colW, 170, 40, 26, 1.0), bw = balance(sl.title, colW, tf.size);
      sh.push(text(tx, 150, bw, 170, [para([run(sl.title, tf.size, th.ink, { bold: true })], { lnSp: 100 })], { ph: 'ctrTitle', anchor: 'b', name: 'Title' }));
    }
    sh.push(rect(tx, 336, 64, 5, th.accent, { name: 'Accent rule' }));
    if (sl.subtitle) {
      var sf = fit([{ text: sl.subtitle }], colW, 62, 20, MIN_NOTE, 1.05);
      sh.push(text(tx, 354, colW, 62, [para([run(sl.subtitle, sf.size, th.ink2)], { lnSp: 105 })], { ph: 'subTitle', name: 'Subtitle' }));
    }
    var meta = [];
    if (sl.company || deck.company) meta.push(para([run(sl.company || deck.company, 17, th.ink, { bold: true })]));
    if (sl.date) meta.push(para([run(sl.date, 15, th.muted)], { spcBef: 2 }));
    if (meta.length) sh.push(text(tx, 440, colW, 56, meta, { name: 'Details', autofit: false }));
    return sh;
  }
  function closingSlide(sl, th, deck, ctx) {
    if (sl.asks) return decisionClose(sl, th, deck, ctx);
    var sh = [], logo = ctx.logo, y = logo ? 196 : 150;
    if (logo) sh = sh.concat(logoBox(logo, (W - 300) / 2, 70, 300, 104, th.bg, th, true, 'Logo'));
    sh.push(text(MX, y, CW, 70, [para([run(sl.title, 44, th.ink, { bold: true })], { align: 'ctr' })], { ph: 'ctrTitle', anchor: 'b', name: 'Title' }));
    sh.push(rect((W - 64) / 2, y + 84, 64, 5, th.accent, { name: 'Accent rule' }));
    var ps = [];
    if (sl.subtitle) ps.push(para([run(sl.subtitle, 20, th.ink2)], { align: 'ctr' }));
    if (sl.contact) ps.push(para([run(sl.contact, 18, th.accentInk, { bold: true })], { align: 'ctr', spcBef: 8, rtl: false }));
    if (ps.length) sh.push(text(MX, y + 104, CW, 80, ps, { ph: 'subTitle', name: 'Subtitle' }));
    sh.push(rect(0, 452, W, 88, th.dark ? th.panel : th.hero, { name: 'Base band' }));
    [[220, 1], [120, 0.5], [300, 0.8], [90, 0.35]].forEach(function (b, i) { sh.push(rect(MX + [0, 236, 372, 688][i], 490, b[0], 10, th.heroAccent, { alpha: b[1] < 1 ? b[1] : undefined, radius: 50000, name: 'Data bar' })); });
    return sh;
  }
  /** The last slide of a deck that asks for a decision: the ask large, the other asks under it, the next step with owner and date in a band. */
  function decisionClose(sl, th, deck, ctx) {
    var sh = [], logo = ctx.logo, y = 120, ar = deck.lang === 'ar';
    if (logo) sh = sh.concat(logoBox(logo, MX, 34, 170, 56, th.bg, th, true, 'Logo'));
    sh.push(text(MX, y - 34, CW, 24, [para([run(sl.kicker, 16, th.accentInk, { bold: true })])], { name: 'Kicker', autofit: false }));
    var tf = fit([{ text: sl.title, bold: true }], CW, 120, 40, 26, 1.05);
    var th0 = Math.min(120, lines(sl.title, CW, tf.size, true) * tf.size * 1.25 + 6), ry = y + th0 + 14;
    sh.push(text(MX, y, CW, th0, [para([run(sl.title, tf.size, th.ink, { bold: true })], { lnSp: 102 })], { ph: 'ctrTitle', anchor: 't', name: 'Title' }));
    sh.push(rect(MX, ry, 64, 5, th.accent, { name: 'Accent rule' }));
    (sl.asks || []).forEach(function (t, i) {
      var yy = ry + 28 + i * 50;
      sh.push(oval(MX + 8, yy + 14, 12, 12, th.accent, { name: 'Ask marker' }));
      var af = fit([{ text: t }], CW - 48, 40, 20, 15, 1.05);
      sh.push(text(MX + 44, yy, CW - 44, 40, [para([run(t, af.size, th.ink2)], { lnSp: 100 })], { anchor: 'ctr', name: 'Ask' }));
    });
    sh.push(rect(0, 432, W, 108, th.dark ? th.panel : th.hero, { name: 'Base band' }));
    if (sl.next) { var nf = fit([{ text: sl.next, bold: true }], CW, 48, 20, 14, 1.05); sh.push(text(MX, 452, CW, 48, [para([run(sl.next, nf.size, th.heroInk || 'FFFFFF', { bold: true })], { lnSp: 100 })], { anchor: 'ctr', name: 'Next step' })); }
    if (sl.subtitle) sh.push(text(MX, 504, CW, 20, [para([run(sl.subtitle, 12, th.heroMuted || th.muted)])], { name: 'Deck name', autofit: false }));
    return sh;
  }
  function agendaSlide(sl, th) {
    var k = sl.items.length, cols = k > 4 ? 2 : 1, rows = Math.ceil(k / cols), gap = 14, gx = 20;
    var cw = (CW - gx * (cols - 1)) / cols, ch = (G.bodyH - gap * (rows - 1)) / rows, sh = [];
    var fs = 24; sl.items.forEach(function (t) { while (fs > MIN_BODY && lines(t, cw - 116, fs, true) > (ch > 70 ? 2 : 1)) fs--; });
    sl.items.forEach(function (t, i) {
      var c = cols === 2 ? Math.floor(i / rows) : 0, r = cols === 2 ? i % rows : i, x = MX + c * (cw + gx), y = G.bodyY + r * (ch + gap);
      sh.push(rect(x, y, cw, ch, th.panel, { radius: 6000, name: 'Agenda card' }));
      sh.push(rect(x, y, 6, ch, th.accent, { name: 'Agenda rule' }));
      sh.push(text(x + 24, y, 64, ch, [para([run(String(i + 1).padStart(2, '0'), 30, th.accentInk, { bold: true })], { rtl: false, align: 'start' })], { anchor: 'ctr', name: 'Agenda number', autofit: false }));
      sh.push(text(x + 96, y, cw - 112, ch, [para([run(t, fs, th.ink, { bold: true })], { lnSp: 100 })], { anchor: 'ctr', name: 'Agenda item' }));
    });
    return sh;
  }
  /** 2–4 short points: columns (3), a 2×2 grid (4) or full-width rows, chosen by length; never the same pick twice in a row. */
  function pointsSlide(sl, th, ctx, n) {
    var k = sl.items.length, maxLen = Math.max.apply(null, sl.items.map(function (i) { return i.text.length; }));
    var pick = k === 3 && maxLen <= 50 ? 'cols' : k === 4 && maxLen <= 70 ? 'grid' : 'rows';
    if (pick !== 'rows' && ctx.lastPoints === pick) pick = 'rows';
    if (pick === 'rows' && ctx.lastPoints === 'rows' && k === 3 && maxLen <= 70) pick = 'cols';
    ctx.lastPoints = pick;
    if (pick === 'rows') return rowsSlide(sl, th, ctx, n);
    var sh = [];
    if (pick === 'cols') {
      var gx = 20, cw = (CW - gx * 2) / 3, pad = 28, inner = cw - pad * 2, room = G.bodyH - pad * 2 - 84;
      var fs = 28; while (fs > MIN_BODY && sl.items.some(function (it) { return textH(it.text, inner, fs, true, 1.1) > room || longestW(it.text, fs, true) > inner; })) fs--;
      // the cards are as tall as the longest point (at least 62% of the body), centred in the body area
      var tH = Math.max.apply(null, sl.items.map(function (it) { return textH(it.text, inner, fs, true, 1.1); }));
      var chC = Math.min(G.bodyH, Math.max(Math.round(G.bodyH * 0.62), pad * 2 + 84 + tH + 8)), yC = G.bodyY + Math.round((G.bodyH - chC) / 2);
      sl.items.forEach(function (it, i) {
        var x = MX + i * (cw + gx), y = yC;
        sh.push(rect(x, y, cw, chC, th.panel, { radius: 5000, name: 'Point card' }), rect(x, y, cw, 6, th.accent, { name: 'Point rule' }));
        sh.push(text(x + pad, y + pad, inner, 60, [para([run(String(i + 1).padStart(2, '0'), 44, th.accentInk, { bold: true })], { rtl: false })], { name: 'Point number', autofit: false }));
        sh.push(rect(x + pad, y + pad + 66, 40, 2, th.line, { name: 'Point divider' }));
        sh.push(text(x + pad, y + pad + 84, inner, room, [para([run(it.text, fs, th.ink, { bold: true })], { lnSp: 110 })], { name: 'Point' }));
      });
      return sh;
    }
    var gx2 = 20, gy = 16, cw2 = (CW - gx2) / 2, ch = (G.bodyH - gy) / 2, tw = cw2 - 104;
    var fs2 = 22; while (fs2 > MIN_BODY && sl.items.some(function (it) { return textH(it.text, tw, fs2, false, 1.08) > ch - 24; })) fs2--;
    sl.items.forEach(function (it, i) {
      var x = MX + (i % 2) * (cw2 + gx2), y = G.bodyY + Math.floor(i / 2) * (ch + gy);
      sh.push(rect(x, y, cw2, ch, th.panel, { radius: 5000, name: 'Point card' }), rect(x, y, 6, ch, th.accent, { name: 'Point rule' }));
      sh.push(text(x + 26, y, 64, ch, [para([run(String(i + 1).padStart(2, '0'), 34, th.accentInk, { bold: true })], { rtl: false })], { anchor: 'ctr', name: 'Point number', autofit: false }));
      sh.push(text(x + 90, y, tw, ch, [para([run(it.text, fs2, th.ink)], { lnSp: 108 })], { anchor: 'ctr', name: 'Point' }));
    });
    return sh;
  }
  function rowsSlide(sl, th, ctx, n) {
    var k = sl.items.length, gap = 12, rh = (G.bodyH - gap * (k - 1)) / k, sh = [], tw = CW - 110;
    var fs = 26; while (fs > MIN_BODY && sl.items.some(function (it) { return textH(it.text, tw, fs, false, 1.08) > rh - 16; })) fs--;
    sl.items.forEach(function (it, i) {
      var y = G.bodyY + i * (rh + gap);
      sh.push(rect(MX, y, CW, rh, th.panel, { radius: 6000, name: 'Point band' }));
      sh.push(rect(MX, y, 6, rh, th.accent, { name: 'Point rule' }));
      sh.push(text(MX + 26, y, 60, rh, [para([run(String(i + 1).padStart(2, '0'), 26, th.accentInk, { bold: true })], { rtl: false })], { anchor: 'ctr', name: 'Point number', autofit: false }));
      sh.push(text(MX + 92, y, tw, rh, [para([run(it.text, fs, th.ink)], { lnSp: 108 })], { anchor: 'ctr', name: 'Point' }));
    });
    return sh;
  }
  function bulletsSlide(sl, th, ctx, n) {
    if (sl.items.length >= 2 && sl.items.length <= 4 && sl.items.every(function (i) { return !i.lvl && i.text.length <= 150; })) return pointsSlide(sl, th, ctx, n);
    var ps = sl.items.map(function (it) { return { text: it.text, indent: it.lvl ? 46 : 28, scale: it.lvl ? 0.86 : 1 }; });
    var f = fit(ps, CW, G.bodyH, sl.items.length <= 4 ? 26 : 24, 20, 1.12, 0.6);
    if (!f.ok) f = fit(ps, CW, G.bodyH, 20, MIN_BODY, 1.08, 0.45);
    if (f.size < 20) ctx.report.shrunk.push({ n: n, size: f.size });
    if (!f.ok) ctx.report.overflow.push(n);
    // spread the bullets over the body so the lower third is not left empty
    var extra = Math.max(0, G.bodyH - f.height), lvl0 = sl.items.filter(function (i) { return !i.lvl; }).length;
    var spread = lvl0 > 1 ? Math.min(48, extra / (lvl0 - 1) * 0.85) : 0;
    var paras = sl.items.map(function (it, i) {
      var sz = Math.max(it.lvl ? MIN_BODY : 0, Math.round(f.size * (it.lvl ? 0.86 : 1)));
      return para([run(it.text, sz, it.lvl ? th.ink2 : th.ink)], { bullet: { char: it.lvl ? '–' : '■', color: it.lvl ? th.muted : th.accent }, indent: it.lvl ? 46 : 28, lnSp: 112, spcBef: i ? Math.round(it.lvl ? 4 : f.size * 0.6 + spread) : 0 });
    });
    return [text(MX, G.bodyY + 4, CW, G.bodyH, paras, { ph: 'body', name: 'Content' })];
  }
  function longestW(t, size, bold) { return String(t || '').split(/\s+/).reduce(function (m, w) { return Math.max(m, textW(w, size, bold)); }, 0); }
  function cardsSlide(sl, th, ctx, n, deck) {
    var k = sl.items.length, gap = 20, cw = (CW - gap * (k - 1)) / k, pad = 22, inner = cw - pad * 2, L = lbl(deck.lang);
    var risk = /(المخاطر|مخاطر|المعوقات|التحديات|risks?|issues)/i.test((sl.kicker || '') + ' ' + sl.title);
    var noBody = sl.items.every(function (c) { return !c.body; }), headTop = pad + 40;
    // headings: largest size (28 for heading-only cards) at which every heading keeps to its line budget and its longest word fits
    var hs = noBody ? 28 : 26; while (hs > MIN_BODY && sl.items.some(function (c) { return lines(c.head, inner, hs, true) > (noBody ? 4 : 2) || longestW(c.head, hs, true) > inner; })) hs--;
    var headH = Math.max.apply(null, sl.items.map(function (c) { return textH(c.head, inner, hs, true); }));
    var divY = headTop + headH + 14, bodyTop = divY + 14 + (risk ? 28 : 0), room = G.bodyH - bodyTop - pad;
    var bs = 26; while (bs > MIN_NOTE && sl.items.some(function (c) { return textH(c.body, inner, bs, false, 1.12) > room || longestW(c.body, bs) > inner; })) bs--;
    if (!noBody && bs < MIN_BODY) ctx.report.shrunk.push({ n: n, size: bs });
    var bodyH = noBody ? 0 : Math.max.apply(null, sl.items.map(function (c) { return textH(c.body, inner, bs, false, 1.12); }));
    // the card is as tall as its content (never a box with an empty lower half); the row sits in the middle of the body area
    var ch = Math.min(G.bodyH, Math.max(Math.round(G.bodyH * 0.56), noBody ? headTop + headH + pad + 10 : bodyTop + bodyH + pad + 6));
    var sh = [], y = G.bodyY + Math.round((G.bodyH - ch) / 2);
    sl.items.forEach(function (c, i) {
      var x = MX + i * (cw + gap);
      sh.push(rect(x, y, cw, ch, th.panel, { radius: 5000, name: 'Card' }));
      sh.push(rect(x, y, cw, 6, th.accent, { name: 'Card rule' }));
      sh.push(text(x + pad, y + pad + 4, inner, 24, [para([run(String(i + 1).padStart(2, '0'), 16, th.accentInk, { bold: true })], { rtl: false })], { name: 'Card number', autofit: false }));
      sh.push(text(x + pad, y + headTop, inner, headH + 4, [para([run(c.head, hs, th.ink, { bold: true })], { lnSp: 100 })], { name: 'Card heading' }));
      if (noBody) return;
      sh.push(rect(x + pad, y + divY, inner, 0.75, th.line, { name: 'Card divider' }));
      if (risk) sh.push(text(x + pad, y + divY + 14, inner, 20, [para([run(L.response, 14, th.accentInk, { bold: true })])], { name: 'Card label', autofit: false }));
      sh.push(text(x + pad, y + bodyTop, inner, ch - bodyTop - pad + 6, [para([run(c.body, bs, th.ink2)], { lnSp: 112 })], { name: 'Card text' }));
    });
    return sh;
  }
  function kpiSlide(sl, th, ctx, n, deck) {
    var k = sl.items.length, tight = sl.callout || sl.items.some(function (m) { return m.note; });
    var cols = k <= 4 ? k : k === 5 && tight ? 5 : 3, rows = Math.ceil(k / cols), gap = 18;
    var callH = sl.callout ? 64 : 0, area = G.bodyH - (callH ? callH + 16 : 0);
    var cw = (CW - gap * (cols - 1)) / cols, ch = (area - gap * (rows - 1)) / rows, pad = cols >= 5 ? 16 : 22, inner = cw - pad * 2, sh = [];
    var maxLblLines = cols >= 5 ? 3 : 2;
    var vs = rows === 1 ? 54 : 40;
    var hasNote0 = sl.items.some(function (m) { return m.note; });
    if (rows > 1 && hasNote0) vs = 34; // two rows of cards with notes: a smaller figure leaves room for label + note
    sl.items.forEach(function (m) { while (vs > 26 && textW(m.main, vs, true) + (m.unit ? textW(' ' + m.unit, Math.max(16, vs * 0.38)) : 0) > inner) vs -= 2; });
    var ls = 19; sl.items.forEach(function (m) { while (ls > MIN_NOTE && (lines(m.label, inner, ls, true) > maxLblLines || longestW(m.label, ls, true) > inner)) ls--; });
    var hasNote = sl.items.some(function (m) { return m.note; });
    var actual = sl.items.find(function (q) { return q.kind === 'pct' && /(فعلي|الفعلية|actual)/i.test(q.label); });
    sl.items.forEach(function (m, i) {
      var r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, k - r * cols), x = MX + c * (cw + gap) + (cols - inRow) * (cw + gap) / 2, y = G.bodyY + r * (ch + gap);
      var behind = m === actual && /(أقل|below)/.test(m.note || '');
      sh.push(rect(x, y, cw, ch, th.panel, { radius: 5000, name: 'KPI card' }));
      sh.push(rect(x, y, cw, 6, behind ? th.warn : th.accent, { name: 'KPI rule' }));
      var runs = [run((deck.lang === 'ar' && /^[+\-−]/.test(m.main) ? '\u200E' : '') + m.main, vs, behind ? th.warn : th.accentInk, { bold: true })];
      if (m.unit) runs.push(run(' ' + m.unit, Math.max(16, Math.round(vs * 0.38)), th.ink2));
      var block = vs * 1.2 + 10 + textH(m.label, inner, ls, true);
      var vy = hasNote ? y + (rows === 1 ? 26 : 16) : y + Math.max(20, (ch - block) / 2);
      sh.push(text(x + pad, vy, inner, vs * 1.2, [para(runs, { rtl: deck.lang === 'ar' })], { name: 'KPI value', autofit: false, anchor: 'b' }));
      sh.push(text(x + pad, vy + vs * 1.2 + 10, inner, ls * (maxLblLines + 0.6), [para([run(m.label, ls, th.ink, { bold: true })], { lnSp: 100 })], { name: 'KPI label' }));
      var labelBottom = vy + vs * 1.2 + 10 + textH(m.label, inner, ls, true);
      var ny = Math.max(y + ch - pad - MIN_NOTE * 2.6, labelBottom + 14);
      if (m.note) {
        sh.push(rect(x + pad, ny - 10, inner, 0.75, th.line, { name: 'KPI divider' }));
        if (ny + textH(m.note, inner, MIN_NOTE, false, 1.05) > y + ch - 4) ctx.report.overflow.push(n);
        sh.push(text(x + pad, ny, inner, Math.max(MIN_NOTE * 1.4, y + ch - 6 - ny), [para([run(m.note, MIN_NOTE, th.ink2)], { lnSp: 105 })], { name: 'KPI note' }));
      } else if (hasNote) sh.push(rect(x + pad, ny - 10, inner, 0.75, th.line, { name: 'KPI divider' }));
    });
    if (callH) {
      var cy = G.bodyY + area + 16;
      sh.push(rect(MX, cy, CW, callH, th.hero, { radius: 6000, name: 'Callout' }));
      sh.push(rect(MX, cy, 6, callH, th.heroAccent, { name: 'Callout rule' }));
      sh.push(text(MX + 28, cy, CW - 56, callH, [para([run(sl.callout, 19, th.heroInk, { bold: true })])], { anchor: 'ctr', name: 'Callout text' }));
    }
    return sh;
  }
  function listBlock(items, x, y, w, h, th, color) {
    var ps = items.map(function (t) { return { text: t, indent: 28 }; }), f = fit(ps, w, h, 20, MIN_NOTE, 1.1, 0.55);
    return { ok: f.ok, shape: text(x, y, w, h, items.map(function (t, i) {
      return para([run(t, f.size, th.ink)], { bullet: { char: '■', color: color }, indent: 28, lnSp: 110, spcBef: i ? Math.round(f.size * 0.55) : 0 });
    }), { name: 'List' }) };
  }
  /** «مرحلة مكتملة / مرحلتان مكتملتان / 3 مراحل مكتملة / 11 مرحلة مكتملة»: the noun agrees with the count shown above it. */
  function stageWord(n, ar, done) {
    if (!ar) return (n === 1 ? 'milestone' : 'milestones') + (done ? ' done' : '');
    var f = n === 1 ? ['مرحلة', 'مكتملة'] : n === 2 ? ['مرحلتان', 'مكتملتان'] : n <= 10 ? ['مراحل', 'مكتملة'] : ['مرحلة', 'مكتملة'];
    return f[0] + (done ? ' ' + f[1] : '');
  }
  function gapSlide(sl, th, ctx, n, deck) {
    var L = lbl(deck.lang), sh = [], pw = 300, px = MX, py = G.bodyY, ph = G.bodyH, unit = sl.pct ? '%' : '';
    sh.push(rect(px, py, pw, ph, th.hero, { radius: 5000, name: 'Gap panel' }));
    sh.push(text(px + 28, py + 22, pw - 56, 22, [para([run(L.gapLbl, 15, th.heroMuted, { bold: true })])], { name: 'Gap label', autofit: false }));
    var big = String(Math.round(Math.abs(sl.gap) * 10) / 10);
    sh.push(text(px + 28, py + 46, pw - 56, 104, [para([run(big, 96, th.heroAccent, { bold: true })], { rtl: false })], { name: 'Gap number', autofit: false, anchor: 'b' }));
    sh.push(text(px + 28, py + 152, pw - 56, 26, [para([run(sl.unitLabel || (deck.lang === 'ar' ? (sl.pct ? 'نقاط دون المخطط' : 'دون المخطط') : (sl.pct ? 'points behind plan' : 'behind plan')), 19, th.heroInk, { bold: true })])], { name: 'Gap unit', autofit: false }));
    var scale = sl.pct ? 100 : Math.max(sl.plan, sl.actual) || 1, bw = pw - 56;
    [[sl.refLabel || L.plan, sl.plan, th.heroMuted], [L.actual, sl.actual, th.heroAccent]].forEach(function (b, i) {
      var y = py + 206 + i * 54;
      sh.push(text(px + 28, y, bw, 22, [para([run(b[0] + '  ', 16, th.heroInk), run(Math.round(b[1] * 10) / 10 + unit, 16, th.heroInk, { bold: true })])], { name: 'Gap bar label', autofit: false }));
      sh.push(rect(px + 28, y + 26, bw, 10, mix(th.hero, 'FFFFFF', 0.15), { radius: 50000, name: 'Gap track' }));
      sh.push(rect(px + 28, y + 26, Math.max(10, bw * b[1] / scale), 10, b[2], { radius: 50000, name: 'Gap bar' }));
    });
    var x2 = MX + pw + 32, w2 = CW - pw - 32, hasC = sl.causes.length, hasA = sl.actions.length;
    var loadC = sl.causes.join(' ').length + 40 * sl.causes.length, loadA = sl.actions.join(' ').length + 40 * sl.actions.length;
    var hC = hasC && hasA ? Math.round(Math.max(0.34, Math.min(0.66, loadC / (loadC + loadA))) * (G.bodyH - 12)) : 280, y = G.bodyY;
    function head(t, yy) { sh.push(text(x2, yy, w2, 22, [para([run(t, 15, th.accentInk, { bold: true })])], { name: 'List heading', autofit: false })); sh.push(rect(x2, yy + 26, w2, 0.75, th.line, { name: 'List rule' })); }
    if (hasC) { head(L.causes, y); var a = listBlock(sl.causes, x2, y + 36, w2, hC - 36, th, th.warn); sh.push(a.shape); if (!a.ok) ctx.report.overflow.push(n); y += hC + 12; }
    else { sh.push(text(x2, y, w2, 110, [para([run(sl.empty, 19, th.warn, { bold: true })])], { name: 'Missing cause' })); y += 122; }
    if (hasA) { head(L.actions, y); var b = listBlock(sl.actions, x2, y + 36, w2, G.bodyY + G.bodyH - y - 36, th, th.accent); sh.push(b.shape); if (!b.ok) ctx.report.overflow.push(n); }
    return sh;
  }
  function takeawayPanel(x, w, sl, th, L, big, bigLabel) {
    var sh = [], y = G.bodyY, h = G.bodyH, pad = 22, iw = w - pad * 2;
    sh.push(rect(x, y, w, h, th.panel, { radius: 5000, name: 'Takeaway panel' }));
    sh.push(rect(x, y, w, 6, th.accent, { name: 'Takeaway rule' }));
    sh.push(text(x + pad, y + 24, iw, 22, [para([run(L.takeaway, 15, th.accentInk, { bold: true })])], { name: 'Takeaway label', autofit: false }));
    var ty = y + 56;
    if (big) {
      var bs = 46; while (bs > 28 && textW(big, bs, true) > iw) bs -= 2;
      // the figure takes the same colour as the same finding on every other slide (good, warn or bad), the accent only when it has no tone
      var bc = sl.bigTone ? tones(th)[sl.bigTone] : th.accentInk;
      sh.push(text(x + pad, ty, iw, bs * 1.2, [para([run(big, bs, bc, { bold: true })], { rtl: false })], { name: 'Takeaway figure', autofit: false }));
      ty += bs * 1.2 + 2;
      if (bigLabel) { sh.push(text(x + pad, ty, iw, 44, [para([run(bigLabel, MIN_NOTE, th.ink2, { bold: true })], { lnSp: 100 })], { name: 'Takeaway figure label' })); ty += Math.min(44, textH(bigLabel, iw, MIN_NOTE, true)) + 14; }
      sh.push(rect(x + pad, ty, iw, 0.75, th.line, { name: 'Takeaway divider' })); ty += 14;
    }
    if (sl.takeaway) { var f = fit([{ text: sl.takeaway }], iw, y + h - pad - ty, 20, MIN_NOTE, 1.12); sh.push(text(x + pad, ty, iw, y + h - pad - ty, [para([run(sl.takeaway, f.size, th.ink)], { lnSp: 112 })], { name: 'Takeaway text' })); }
    return sh;
  }
  function chartSlide(sl, th, ctx, n, deck) {
    var L = lbl(deck.lang), data = sl.data;
    if (!data) { // figures from the notes: one series
      var top = sl.items.reduce(function (b, it) { return it.value > b.value ? it : b; }, sl.items[0]);
      data = { type: 'bar', dir: 'bar', catHead: '', cats: sl.items.map(function (i) { return i.label; }), series: [{ name: sl.kicker || sl.title, values: sl.items.map(function (i) { return i.value; }) }], pct: sl.unit === 'pct', unitText: sl.unitText || '', plan: -1, actual: -1 };
      sl = Object.assign({}, sl, { big: top.display, bigLabel: top.label + (sl.unitText ? ' (' + sl.unitText + ')' : '') });
    }
    var cw = 572, idx = ctx.charts.length + 1;
    if (data.time && data.skip) return timeChart(ctx, data, th, deck, MX, G.bodyY, cw, G.bodyH).concat(takeawayPanel(MX + cw + 20, CW - cw - 20, sl, th, L, sl.big, sl.bigLabel));
    ctx.charts.push({ idx: idx, data: data, theme: th, rtl: deck.dir === 'rtl', lang: deck.lang });
    return [{ t: 'chart', idx: idx, x: MX, y: G.bodyY, w: cw, h: G.bodyH, name: 'Chart ' + idx }].concat(takeawayPanel(MX + cw + 20, CW - cw - 20, sl, th, L, sl.big, sl.bigLabel));
  }
  function tableSlide(sl, th) {
    if (sl.total && !sl._t) { sl = Object.assign({}, sl, { rows: sl.rows.concat([sl.total]), _t: 1 }); }
    var rowsN = sl.rows.length + 1, rh = Math.min(64, G.bodyH / rowsN), fs = rowsN <= 6 ? 19 : 17;
    var want = sl.head.map(function (h, c) { return Math.max(textW(h, fs, true), Math.max.apply(null, sl.rows.map(function (r) { return textW(r[c] || '', fs); }))) + 30; });
    var tot = want.reduce(function (a, b) { return a + b; }, 0), widths = want.map(function (w) { return w / tot * CW; });
    // sentences in cells (sl.fit, the «before the deck is shown» slide): set column shares, then the largest type at which every row, wrapped, fits the body
    if (sl.fit) {
      widths = sl.fit.map(function (f) { return f * CW; });
      // a table row grows to its text in PowerPoint and LibreOffice, so the rows' own heights add up; rowH is the one-line row
      var hOf = function (f) { return sl.rows.concat([sl.head]).reduce(function (a, r, ri) { var L = 1; r.forEach(function (v, c) { L = Math.max(L, lines(String(v || ''), widths[c] - 16, f, ri === sl.rows.length)); }); return a + L * f * 1.22 + 12; }, 0); };
      fs = 17; while (fs > 12 && hOf(fs) > G.bodyH + 30) fs -= 0.5;
      rh = fs * 1.22 + 12;
    }
    var cells = [sl.head].concat(sl.rows).map(function (r, ri) {
      return r.map(function (v, c) {
        var num = sl.numeric && sl.numeric[c], neg = c === sl.variance && /^-/.test(v), pos = c === sl.variance && /^\+/.test(v);
        var tot = sl._t && ri === sl.rows.length;
        return { text: v, bold: ri === 0 || neg || pos || tot, color: ri === 0 ? th.heroInk : neg ? th.warn : pos ? th.accentInk : th.ink, fill: ri === 0 ? th.hero : tot ? th.deep : ri % 2 === 0 ? th.panel : th.bg, align: num ? 'ctr' : 'start', size: ri === 0 ? fs - 1 : fs, num: num };
      });
    });
    return [{ t: 'table', x: MX, y: G.bodyY, w: CW, h: rh * rowsN, rowH: rh, widths: widths, cells: cells, line: th.line, name: 'Table' }];
  }
  function timelineSlide(sl, th, ctx, n, deck) {
    var L = lbl(deck.lang), k = sl.items.length, col = CW / k, lineY = 252, sh = [];
    var ws = 19; sl.items.forEach(function (it) { while (ws > MIN_NOTE && lines(it.when, col - 14, ws, true) > 1) ws--; });
    var ts = MIN_BODY; sl.items.forEach(function (it) { while (ts > 15 && lines(it.what, col - 14, ts) > 3) ts--; });
    if (ts < MIN_NOTE) ctx.report.shrunk.push({ n: n, size: ts });
    var cx = function (i) { return MX + col * i + col / 2; };
    sh.push(rect(cx(0), lineY - 2, cx(k - 1) - cx(0), 4, th.track, { name: 'Timeline' }));
    var lastDone = -1; sl.items.forEach(function (it, i) { if (it.status === 'done' || it.status === 'past') lastDone = i; });
    if (lastDone > 0) sh.push(rect(cx(0), lineY - 2, cx(lastDone) - cx(0), 4, th.accent, { name: 'Timeline progress' }));
    var CAP = { done: L.done, late: L.late, now: L.now };
    sl.items.forEach(function (it, i) {
      var x = MX + col * i + 7, w = col - 14, d = 22, done = it.status !== 'late' && i <= lastDone;
      var fill = it.status === 'late' ? th.warn : done ? th.accent : th.bg;
      sh.push(oval(cx(i) - d / 2, lineY - d / 2, d, d, fill, { line: { color: it.status === 'late' ? th.warn : done ? th.accent : th.bar2, w: 3 }, name: 'Milestone' }));
      sh.push(text(x, lineY - 62, w, 44, [para([run(it.when, ws, done ? th.accentInk : th.ink, { bold: true })], { align: 'ctr', lnSp: 100 })], { anchor: 'b', name: 'Milestone date' }));
      var ps = [para([run(it.what, ts, done ? th.ink2 : th.ink)], { align: 'ctr', lnSp: 108 })];
      if (CAP[it.status]) ps.push(para([run(CAP[it.status], 14, it.status === 'late' ? th.warn : th.accentInk, { bold: true })], { align: 'ctr', spcBef: 4 }));
      sh.push(text(x, lineY + 26, w, 120, ps, { name: 'Milestone text' }));
    });
    var pr = sl.progress || { done: lastDone + 1, total: k, next: sl.items[lastDone + 1] || null }, sy = 406, shh = 66;
    sh.push(rect(MX, sy, CW, shh, th.panel, { radius: 6000, name: 'Progress strip' }));
    var none = !pr.done, ar = deck.lang === 'ar';
    sh.push(text(MX + 24, sy, 170, shh, [para([run(none ? String(pr.total) : pr.done + ' ' + L.of + ' ' + pr.total, 26, th.accentInk, { bold: true })], { rtl: ar }), para([run(stageWord(none ? pr.total : pr.done, ar, !none), 14, th.ink2, { bold: true })])], { anchor: 'ctr', name: 'Progress count', autofit: false }));
    if (none) pr = { next: sl.items[0] }, L = Object.assign({}, L, { next: ar ? 'البداية' : 'Starts with' });
    sh.push(rect(MX + 206, sy + 14, 0.75, shh - 28, th.line, { name: 'Progress divider' }));
    if (pr.next) sh.push(text(MX + 228, sy, CW - 252, shh, [para([run(L.next + ': ', MIN_BODY, th.muted, { bold: true }), run(pr.next.what + ' (' + pr.next.when + ')', MIN_BODY, th.ink, { bold: true })])], { anchor: 'ctr', name: 'Next milestone' }));
    return sh;
  }
  function photosSlide(sl, th, ctx, n, deck) {
    var media = ctx.media, sh = [], items = sl.items.filter(function (i) { return media[i.ref]; });
    if (!items.length) return sh;
    if (sl.layout === 'one' || items.length === 1) {
      var iw = 572, it = items[0], x = MX + iw + 20, w = CW - iw - 20, pad = 22;
      sh.push(img(it.ref, MX, G.bodyY, iw, G.bodyH, media));
      sh.push(rect(x, G.bodyY, w, G.bodyH, th.panel, { radius: 5000, name: 'Caption panel' }), rect(x, G.bodyY, w, 6, th.accent, { name: 'Caption rule' }));
      if (it.caption) { var f = fit([{ text: it.caption }], w - pad * 2, G.bodyH - 60, 22, MIN_BODY, 1.12); sh.push(text(x + pad, G.bodyY + 30, w - pad * 2, G.bodyH - 60, [para([run(it.caption, f.size, th.ink)], { lnSp: 112 })], { name: 'Caption' })); }
      return sh;
    }
    var k = items.length, pair = sl.layout === 'pair', gap = pair ? 56 : 18, cw = (CW - gap * (k - 1)) / k, ih = 240, capY = G.bodyY + ih + 18;
    var cs = MIN_BODY + 2; items.forEach(function (i) { while (cs > MIN_NOTE && lines(i.caption || '', cw, cs) > 2) cs--; });
    items.forEach(function (it, i) {
      var x = MX + i * (cw + gap);
      sh.push(img(it.ref, x, G.bodyY, cw, ih, media));
      if (it.tag) {
        var tw = textW(it.tag, 15, true) + 32;
        sh.push(text(x + 14, G.bodyY + 14, tw, 30, [para([run(it.tag, 15, i ? th.onAccent : th.heroInk, { bold: true })], { align: 'ctr' })], { name: 'Picture tag', autofit: false, anchor: 'ctr', fill: i ? th.accent : th.hero, radius: 50000 }));
      }
      sh.push(rect(x, capY - 6, 40, 4, th.accent, { name: 'Caption rule' }));
      if (it.caption) sh.push(text(x, capY + 6, cw, G.bodyY + G.bodyH - capY - 6, [para([run(it.caption, cs, th.ink)], { lnSp: 108 })], { name: 'Caption' }));
    });
    if (pair) {
      var ax = MX + cw + (gap - 40) / 2, ay = G.bodyY + ih / 2 - 20;
      sh.push(oval(ax, ay, 40, 40, th.accent, { name: 'Arrow disc' }));
      sh.push(text(ax, ay, 40, 40, [para([run(deck.dir === 'rtl' ? '←' : '→', 22, th.onAccent, { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', name: 'Arrow', autofit: false }));
    }
    return sh;
  }
  function stepsSlide(sl, th, ctx, n, deck) {
    var L = lbl(deck.lang), k = sl.items.length, sh = [], hy = G.bodyY, top = hy + 34, rh = Math.min(74, (G.bodyY + G.bodyH - top) / k);
    var hasOwner = sl.items.some(function (i) { return i.owner; }), cA = 56, wD = 150, cD = CW - wD, wO = hasOwner ? 200 : 0, cO = cD - 16 - wO, wA = (hasOwner ? cO : cD) - 20 - cA;
    var head = function (t, x, w, al) { sh.push(text(MX + x, hy, w, 22, [para([run(t, 14, th.muted, { bold: true })], { align: al || 'start' })], { name: 'Column heading', autofit: false })); };
    head(L.action, cA, wA); if (hasOwner) head(L.owner, cO, wO, 'ctr'); head(L.when, cD, wD);
    sh.push(rect(MX, hy + 26, CW, 1.5, th.ink, { alpha: 0.6, name: 'Header rule' }));
    var fs = 21; sl.items.forEach(function (i) { while (fs > MIN_BODY && lines(i.what, wA, fs, true) > (rh > 64 ? 2 : 1)) fs--; });
    sl.items.forEach(function (it, i) {
      var y = top + i * rh;
      if (i % 2 === 0) sh.push(rect(MX, y, CW, rh, th.panel, { name: 'Row band' }));
      sh.push(oval(MX + 12, y + rh / 2 - 15, 30, 30, th.accent, { name: 'Step marker' }));
      sh.push(text(MX + 12, y + rh / 2 - 15, 30, 30, [para([run(String(i + 1), 15, th.onAccent, { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', name: 'Step number', autofit: false }));
      sh.push(text(MX + cA, y, wA, rh, [para([run(it.what, fs, th.ink, { bold: true })], { lnSp: 100 })], { anchor: 'ctr', name: 'Step action' }));
      if (it.owner) { var of = MIN_NOTE; while (of > 13 && lines(it.owner, wO - 24, of, true) > 2) of--; sh.push(text(MX + cO, y + 10, wO, rh - 20, [para([run(it.owner, of, th.ink2, { bold: true })], { align: 'ctr', lnSp: 100 })], { anchor: 'ctr', name: 'Step owner', fill: th.deep, radius: 30000, inset: 8 })); }
      sh.push(text(MX + cD, y, wD, rh, [para([run(it.when, 17, th.accentInk, { bold: true })], { lnSp: 100 })], { anchor: 'ctr', name: 'Step date' }));
    });
    return sh;
  }
  function sectionSlide(sl, th) {
    var sh = [];
    sh.push(text(MX, 118, 420, 128, [para([run(String(sl.index).padStart(2, '0'), 104, th.secNum, { bold: true })], { rtl: false, align: 'start', lnSp: 90 })], { anchor: 'b', name: 'Section number', autofit: false }));
    var f = fit([{ text: sl.title, bold: true }], 600, 120, 38, 26, 1.0), bw = balance(sl.title, 600, f.size);
    sh.push(text(MX, 280, bw, 120, [para([run(sl.title, f.size, th.secInk, { bold: true })], { lnSp: 100 })], { ph: 'title', name: 'Title' }));
    if (sl.label) sh.push(text(MX, 412, 400, 24, [para([run(sl.label, 15, th.secMuted)])], { name: 'Section label', autofit: false }));
    return sh;
  }
  function numberShape(th, n, dark) { return text(W - MX - 60, G.footY, 60, G.footH, [para([run(String(n), FOOT, dark ? th.secMuted : th.muted, { field: 'slidenum' })], { align: 'end', rtl: false })], { name: 'Slide number', autofit: false }); }
  function watermark(th, lang, dark) {
    var L = lbl(lang);
    return [
      text(110, 210, 740, 120, [para([run(L.trial, 60, dark ? 'FFFFFF' : th.ink, { bold: true, alpha: 0.1 })], { align: 'ctr' })], { anchor: 'ctr', rot: -18, name: 'Trial watermark', autofit: false }),
      text(260, G.footY, 440, G.footH, [para([run(L.trialFoot, FOOT, dark ? 'FFFFFF' : th.accentInk, { bold: true })], { align: 'ctr' })], { name: 'Trial notice', autofit: false })
    ];
  }

  /** Lays out a deck. Returns {W,H,theme,dir,lang,layouts,slides:[{layout,shapes,kind,title}],media,charts,report:{shrunk,overflow}}. */
  /* ---------- project-control slides: dashboard, S-curve, risk matrix (figures from control.js) ---------- */
  function tones(th) { return th.dark ? { good: '4ADE80', warn: 'FBBF24', bad: 'F87171', goodBg: '14532D', warnBg: '713F12', badBg: '7F1D1D' } : { good: '15803D', warn: 'B45309', bad: 'B91C1C', goodBg: 'DCFCE7', warnBg: 'FEF3C7', badBg: 'FEE2E2' }; }
  function levelColor(th, lv) { var t = tones(th); return lv === 'high' ? t.bad : lv === 'med' ? t.warn : t.good; }
  function chip(x, y, w, h, label, fill, ink, size, name) { return text(x, y, w, h, [para([run(label, size, ink, { bold: true })], { align: 'ctr', rtl: /[\u0600-\u06FF]/.test(label) })], { anchor: 'ctr', fill: fill, radius: 50000, autofit: false, name: name || 'Score chip' }); }
  /** A time chart: the plot area is placed by hand so the month labels can be set as text under it, one every `skip` months,
      without the renderer squeezing a label into each one-month slot. Returns the label shapes, in final (already mirrored) positions. */
  function timeChart(ctx, data, th, deck, x, y, w, h, name) {
    var rtl = deck.dir === 'rtl', idx = ctx.charts.length + 1, legend = data.series.length > 1 ? (data.small ? 0.2 : 0.13) : 0.04;
    var nv = (data.vlines || []).length, vk = nv ? (data.small ? 0.17 : 0.13) * Math.min(2, nv) / 2 + (data.small ? 0.03 : 0.02) : 0;
    // the cash chart: every value in a table under the months (one row a series, the running gap last), so the bar labels may be
    // dropped where they would touch; the table takes the place of the gap bars
    var TR = 15, tblH = data.table ? (data.series.length + 1) * TR + 20 : 0, underF = data.table ? (tblH + 6) / h : data.under ? 0.14 : 0;
    var L = { x: rtl ? 0.015 : 0.085, y: legend, w: 0.9, h: 1 - legend - (data.small ? 0.15 : 0.11) - underF - vk };
    var d = Object.assign({}, data, { layout: L });
    if (data.table) {
      // a fixed value axis, so each bar's top is known exactly and its label is placed as a text box of its own
      var allV = []; data.series.forEach(function (s0) { s0.values.forEach(function (v) { if (v !== null && v !== undefined && isFinite(v)) allV.push(v); }); });
      var rawMx = Math.max.apply(null, allV.concat([0])), stepV = Math.pow(10, Math.floor(Math.log10(Math.max(rawMx * 1.25, 1e-9)))), niceMx = Math.ceil(rawMx * 1.25 / stepV) * stepV;
      while (niceMx / stepV > 8) stepV *= 2; niceMx = Math.ceil(rawMx * 1.25 / stepV) * stepV;
      d.min = 0; d.max = niceMx || 1; d.majorUnit = stepV; d.ownLabels = true;
    }
    ctx.charts.push({ idx: idx, data: d, theme: th, rtl: rtl, lang: deck.lang });
    var out = [{ t: 'chart', idx: idx, x: x, y: y, w: w, h: h, name: name || ('Chart ' + idx) }];
    var fx = rtl ? W - x - w : x, n = d.cats.length, step = d.skip || 1, fs = d.small ? 11 : 13;
    for (var i = 0; i < n; i += step) {
      var cx = fx + w * (L.x + L.w * (i + 0.5) / n), lw = 70, lx = Math.max(fx, Math.min(fx + w - lw, cx - lw / 2));
      out.push({ t: 'text', abs: true, x: lx, y: y + h * (L.y + L.h) + 4, w: lw, h: fs * 1.4, paras: [para([run(d.cats[i], fs, th.ink2)], { align: 'ctr' })], anchor: 't', name: 'Month label', autofit: false });
      out.push({ t: 'rect', abs: true, x: cx - 0.4, y: y + h * (L.y + L.h), w: 0.8, h: 4, fill: th.muted, name: 'Tick' });
    }
    var vdec = d.dec === undefined ? 1 : d.dec, vfmt = function (v) { var q = Math.pow(10, vdec); return (Math.round(v * q) / q).toLocaleString('en-US', { minimumFractionDigits: vdec, maximumFractionDigits: vdec }); };
    if (d.table) {
      var cols = seriesColors(d, th), T3 = tones(th), nS = d.series.length, top0 = y + h * L.y, bot0 = y + h * (L.y + L.h), catW = w * L.w / n;
      var gw = (nS > 1 ? 70 : 55) / 100, ov = (nS > 1 ? -8 : 0) / 100, bw = catW / (nS - (nS - 1) * ov + gw), clW = bw * (nS - (nS - 1) * ov);
      var lfs = d.small ? 11 : 12, lh = lfs * 1.3, placed = [], lum = function (hex) { var c = parseInt(String(hex).replace('#', ''), 16); return (0.299 * (c >> 16 & 255) + 0.587 * (c >> 8 & 255) + 0.114 * (c & 255)) / 255; };
      var hit = function (b) { return placed.some(function (q) { return b.x < q.x + q.w + 2 && b.x + b.w + 2 > q.x && b.y < q.y + q.h + 1 && b.y + b.h + 1 > q.y; }); };
      // bar labels, tallest bars first: above the bar, else just inside its top, else one line higher; a label that fits nowhere is dropped (its value is in the table)
      var bars = []; d.series.forEach(function (s0, k) { s0.values.forEach(function (v, i) { if (v === null || v === undefined || !isFinite(v)) return; bars.push({ k: k, i: i, v: v }); }); });
      bars.sort(function (a1, b1) { return b1.v - a1.v; });
      d.barLabels = { shown: 0, dropped: 0 };
      bars.forEach(function (b0) {
        var bx = fx + w * L.x + catW * b0.i + (catW - clW) / 2 + b0.k * bw * (1 - ov), bcx = bx + bw / 2, topY = bot0 - (bot0 - top0) * Math.max(0, b0.v) / d.max, t0 = vfmt(b0.v), tw0 = textW(t0, lfs, true) + 4;
        var tries = [{ y: topY - lh - 1, ink: th.ink }, { y: topY + 3, ink: lum(cols[b0.k]) > 0.6 ? th.ink : 'FFFFFF', inside: true }, { y: topY - 2 * lh - 2, ink: th.ink }];
        for (var q = 0; q < tries.length; q++) {
          var tq = tries[q], box = { x: bcx - tw0 / 2, y: tq.y, w: tw0, h: lh };
          if (tq.inside && (bot0 - topY < lh + 6 || tw0 > bw + 6)) continue;
          // inside the plot: never over the value-axis numbers beside it
          if (box.y < top0 - lh * 0.5 || box.y + box.h > bot0 || box.x < fx + w * L.x || box.x + box.w > fx + w * (L.x + L.w) || hit(box)) continue;
          placed.push(box); d.barLabels.shown++;
          out.push({ t: 'text', abs: true, x: box.x, y: box.y, w: box.w, h: box.h, paras: [para([run(t0, lfs, tq.ink, { bold: true })], { align: 'ctr', rtl: false })], anchor: 't', name: 'Bar value', autofit: false });
          return;
        }
        d.barLabels.dropped++;
      });
      // the table: one row a series (its colour as the key), then the running gap in red; columns under the months
      var ty0 = bot0 + fs * 1.4 + 8, ar0 = deck.lang === 'ar';
      out.push({ t: 'text', abs: true, x: fx, y: ty0, w: w, h: 14, paras: [para([run(d.tableLabel || '', 11, th.muted, { bold: true })], { align: 'start', rtl: ar0 })], anchor: 't', name: 'Row label', autofit: false });
      var rowsT = d.series.map(function (s0, k) { return { vals: s0.values, col: cols[k], ink: th.ink2 }; });
      if (d.under) rowsT.push({ vals: d.under.values, col: T3.bad, ink: T3.bad, gap: true });
      var keyX = rtl ? fx + w * (L.x + L.w) + 6 : fx + w * L.x - 16;
      rowsT.forEach(function (rw, ri) {
        var ry = ty0 + 18 + ri * TR;
        out.push({ t: 'rect', abs: true, x: keyX, y: ry + 3, w: 9, h: 9, fill: rw.col, name: 'Table key' });
        rw.vals.forEach(function (v, i) {
          if (v === null || v === undefined || !isFinite(v)) return;
          var cx3 = fx + w * (L.x + L.w * (i + 0.5) / n), t3 = rw.gap ? (v > 0 ? '-' : '') + vfmt(Math.abs(v)) : vfmt(v);
          out.push({ t: 'text', abs: true, x: cx3 - catW / 2, y: ry, w: catW, h: TR, paras: [para([run(t3, 11, rw.ink, { bold: !!rw.gap })], { align: 'ctr', rtl: false })], anchor: 't', name: 'Table value', autofit: false });
        });
      });
    }
    // a row under the months, such as the running cash gap
    if (d.under && !d.table) {
      var uy = y + h * (L.y + L.h) + fs * 1.4 + 8, mxv = Math.max.apply(null, d.under.values.map(Math.abs)) || 1, T2 = tones(th);
      out.push({ t: 'text', abs: true, x: fx, y: uy, w: w, h: 14, paras: [para([run(d.under.label, 11, th.muted, { bold: true })], { align: 'start', rtl: deck.lang === 'ar' })], anchor: 't', name: 'Row label', autofit: false });
      d.under.values.forEach(function (v, i) {
        var cx2 = fx + w * (L.x + L.w * (i + 0.5) / n), bw2 = 26, bh2 = 4 + 18 * Math.abs(v) / mxv;
        out.push({ t: 'rect', abs: true, x: cx2 - bw2 / 2, y: uy + 18 + 22 - bh2, w: bw2, h: bh2, fill: T2.bad, alpha: 0.85, name: 'Gap bar' });
        out.push({ t: 'text', abs: true, x: cx2 - 30, y: uy + 42, w: 60, h: 16, paras: [para([run((v > 0 ? '-' : '') + vfmt(Math.abs(v)), 13, T2.bad, { bold: true })], { align: 'ctr', rtl: false })], anchor: 't', name: 'Gap value', autofit: false });
      });
    }
    // reference lines: the data date and the contract completion. The dashed line is drawn in the plot; its label and values
    // are set in a key under the month labels, centred on the line, so no label can ever sit on a curve whatever shape the data has.
    // Two lines close together go on two rows of the key.
    var fsK = d.small ? 10.5 : 13, rowH = fsK * 1.45, keyY = y + h * (L.y + L.h) + fs * 1.4 + 6 + h * underF, rows = [];
    (d.vlines || []).slice().sort(function (a, b) { return a.i - b.i; }).forEach(function (v) {
      var vx = fx + w * (L.x + L.w * (v.i + 0.5) / n), top = y + h * L.y, bot = y + h * (L.y + L.h), col = v.color || th.muted;
      for (var yy = top; yy < bot; yy += 7) out.push({ t: 'rect', abs: true, x: vx - 0.5, y: yy, w: 1, h: Math.min(4, bot - yy), fill: col, name: 'Reference line' });
      var sep = ' · ', runs = [run('┆ ' + v.label, fsK, col, { bold: true })], txt = '┆ ' + v.label;
      (v.callout || []).forEach(function (c) { runs.push(run(sep + c.text, fsK, c.tone === 'actual' ? th.chart2 : th.ink2, { bold: true })); txt += sep + c.text; });
      var kw = Math.min(w, textW(txt, fsK, true) + 14), kx = Math.max(fx, Math.min(fx + w - kw, vx - kw / 2)), r = 0;
      while ((rows[r] || []).some(function (b) { return kx < b[1] + 8 && kx + kw + 8 > b[0]; })) r++;
      (rows[r] = rows[r] || []).push([kx, kx + kw]);
      out.push({ t: 'text', abs: true, x: kx, y: keyY + r * rowH, w: kw, h: rowH, paras: [para(runs, { align: 'ctr', rtl: deck.lang === 'ar' })], anchor: 't', name: 'Reference key', autofit: false });
    });
    return out;
  }
  function dashSlide(sl, th, ctx, n, deck) {
    var sh = [], T = tones(th), k = sl.tiles.length, gap = 14, tw = (CW - gap * (k - 1)) / k, ty = G.bodyY - 6, tH = 128, ar = deck.lang === 'ar';
    sl.tiles.forEach(function (t, i) {
      var x = MX + i * (tw + gap), col = T[t.tone] || th.accent, pad = 16, iw = tw - pad * 2;
      sh.push(rect(x, ty, tw, tH, th.panel, { radius: 6000, name: 'KPI tile' }));
      sh.push(rect(x, ty, tw, 5, col, { name: 'KPI tone' }));
      var lsz = 14; while (lsz > 11 && textW(t.label, lsz, true) > iw) lsz--;
      sh.push(text(x + pad, ty + 16, iw, 20, [para([run(t.label, lsz, th.muted, { bold: true })])], { name: 'KPI label', autofit: false }));
      var vs = 32; while (vs > 20 && textW(t.value, vs, true) * 1.1 > iw) vs -= 2;
      sh.push(text(x + pad, ty + 38, iw, 40, [para([run(t.value, vs, th.ink, { bold: true })], { rtl: ar && /[\u0600-\u06FF]/.test(t.value) })], { name: 'KPI value', autofit: false, anchor: 'b' }));
      if (t.note) { var ns = 13; while (ns > 11 && lines(t.note, iw, ns, true) > 2) ns--; sh.push(text(x + pad, ty + 84, iw, 36, [para([run(t.note, ns, col, { bold: true })], { lnSp: 100 })], { name: 'KPI note', autofit: false })); }
    });
    var by = ty + tH + 16, bh = G.lineY - 10 - by, cw = 500, rx = MX + cw + 16, rw = CW - cw - 16;
    // mini S-curve
    sh.push(rect(MX, by, cw, bh, th.panel, { radius: 4000, name: 'Chart panel' }));
    sh.push(text(MX + 16, by + 10, cw - 32, 20, [para([run(ar ? 'منحنى التقدم: آخر 12 شهراً والمتوقع' : 'Progress: last 12 months and forecast', 14, th.ink, { bold: true })])], { name: 'Chart title', autofit: false }));
    if (sl.curve) sh = sh.concat(timeChart(ctx, Object.assign({}, sl.curve, { small: true }), th, deck, MX + 6, by + 32, cw - 12, bh - 36));
    // top risks + footer facts
    sh.push(rect(rx, by, rw, bh, th.panel, { radius: 4000, name: 'Risk panel' }));
    sh.push(text(rx + 16, by + 10, rw - 32, 20, [para([run(ar ? 'أعلى المخاطر' : 'Top risks', 14, th.ink, { bold: true })])], { name: 'Risk title', autofit: false }));
    var footH = sl.foot.length ? sl.foot.length * 19 + 18 : 0, ry = by + 40, rowH = Math.min(44, (bh - 48 - footH) / Math.max(1, sl.risks.length));
    sl.risks.forEach(function (r) {
      sh.push(chip(rx + 16, ry + (rowH - 24) / 2, 34, 24, String(r.score), levelColor(th, r.level), 'FFFFFF', 13));
      var ts = 14; while (ts > 12 && lines(r.text, rw - 76, ts, true) > (rowH >= 40 ? 2 : 1)) ts--;
      sh.push(text(rx + 58, ry, rw - 74, rowH - 2, [para([run(r.text, ts, th.ink, { bold: true })], { lnSp: 96 })], { name: 'Risk text', anchor: 'ctr', autofit: false }));
      ry += rowH;
    });
    if (sl.foot.length) {
      var fy = by + bh - 14 - sl.foot.length * 19;
      sh.push(rect(rx + 16, fy - 8, rw - 32, 0.75, th.line, { name: 'Divider' }));
      sh.push(text(rx + 16, fy, rw - 32, sl.foot.length * 19 + 4, sl.foot.map(function (f, i) { return para([run(f, 13, th.ink2)], { spcBef: i ? 2 : 0 }); }), { name: 'Facts', autofit: false }));
    }
    return sh;
  }
  /** The small line «الأرقام مقرّبة»: each figure is rounded once from the full value, so shown parts may differ from the total by 0.1. */
  function roundNote(th, deck, sl) {
    var ar = deck.lang === 'ar', k = sl && sl.roundK, d2 = sl && sl.roundDec === 2;
    var t = k ? (ar ? 'الأرقام مقرّبة إلى أقرب ألف، فقد يختلف مجموع الأجزاء عن الإجمالي بألف' : 'Figures are rounded to the nearest thousand, so the parts may differ from the total by 1k')
      : d2 ? (ar ? 'الأرقام مقرّبة إلى منزلتين عشريتين، فقد يختلف مجموع الأجزاء عن الإجمالي بـ0.01' : 'Figures are rounded to two decimals, so the parts may differ from the total by 0.01')
      : (ar ? 'الأرقام مقرّبة إلى أقرب منزلة عشرية، فقد يختلف مجموع الأجزاء عن الإجمالي بـ0.1' : 'Figures are rounded to one decimal, so the parts may differ from the total by 0.1');
    return text(MX + 40, G.footY, 520, G.footH, [para([run(t, 11, th.muted)])], { name: 'Rounding note', autofit: false });
  }
  function decisionSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', T = tones(th), gap = 20, cw = (CW - gap) / 2, y0 = G.bodyY - 4, ch = sl.asks.length ? 238 : G.bodyH - (sl.favoured ? 32 : 0);
    // one unit on both cards: thousands when every total is under 1 million, so «0.1 million» never stands beside «76 thousand»
    var inK = sl.options.slice(0, 2).every(function (o) { return Math.abs(o.total || 0) < 1; });
    // money with enough digits: under a million in thousands; above it one decimal, or more when two different totals would print the same
    var Md = function (v, dp) { return (inK || (v !== 0 && Math.abs(v) < 1)) ? Math.round(v * 1000).toLocaleString('en-US') + (ar ? ' ألف' : 'k') : v.toFixed(dp) + (ar ? ' مليون' : ' m'); };
    var digits = function (vals) { var dp = 1; vals = vals.filter(function (v) { return typeof v === 'number'; }); while (dp < 3 && vals.some(function (a, i) { return vals.some(function (b, j) { return j > i && Math.abs(a - b) > 1e-9 && Md(a, dp) === Md(b, dp); }); })) dp++; return dp; };
    var tDp = digits(sl.options.slice(0, 2).map(function (o) { return o.total; }).concat(sl.favoured ? [sl.favoured.total, sl.favoured.keptTotal] : []));
    var M = function (v) { return Md(v, 1); }, MT = function (v) { return Md(v, tDp); };
    var dw = function (d) { return ar ? (d === 0 ? 'في الموعد' : d === 1 ? 'يوم واحد' : d === 2 ? 'يومان' : d <= 10 ? d + ' أيام' : d + ' يوماً') : (d === 0 ? 'On time' : d + ' days'); };
    var twoL = sl.options.slice(0, 2).some(function (o) { return o.note && lines(o.note, (cw - 44) * 0.88, 11) > 1; });
    sl.options.slice(0, 2).forEach(function (o, i) {
      var x = MX + i * (cw + gap), pad = 22, iw = cw - pad * 2, best = o.best, col = best ? T.good : T.bad;
      sh.push(rect(x, y0, cw, ch, th.panel, { radius: 5000, line: best ? { w: 2, color: th.accent } : null, name: 'Option card' }));
      // the buyer kept their own request over the comparison's pick: the card reads «requested», never «recommended»
      var chT = sl.favoured ? (ar ? 'المطلوب' : 'Requested') : (ar ? 'الموصى به' : 'Recommended');
      if (best) { var chW = Math.max(96, textW(chT, 13, true) + 28); sh.push(chip(x + cw - pad - chW, y0 + 16, chW, 24, chT, th.accent, th.onAccent || 'FFFFFF', 13, 'Recommended')); }
      sh.push(text(x + pad, y0 + 14, iw - (best ? 104 : 0), 28, [para([run(o.name, 20, th.ink, { bold: true })])], { name: 'Option name', autofit: false }));
      // the note under the option name: one line if it fits at 11 pt, otherwise two lines, and every row moves down on both cards
      var ns = 13; while (ns > 11 && lines(o.note, iw * 0.88, ns) > 1) ns -= 0.5;
      if (o.note) sh.push(text(x + pad, y0 + 44, iw, twoL ? 32 : 18, [para([run(o.note, ns, th.muted)], { lnSp: 100 })], { name: 'Option note', autofit: false }));
      var rows = [[ar ? 'التسليم المتوقع' : 'Forecast handover', o.end], [ar ? 'التأخر عن الموعد التعاقدي' : 'Delay against contract', dw(o.delay)], [ar ? 'تكلفة الخطة' : 'Plan cost', o.cost ? M(o.cost) : (ar ? 'لا شيء' : 'None')],
        [(ar ? 'غرامة التأخير' : 'Delay penalty') + (sl.penaltyK ? (sl.penaltyK < 10 ? (ar ? ' (' + Math.round(sl.penaltyK * 1000).toLocaleString('en-US') + ' ريال في اليوم)' : ' (SAR ' + Math.round(sl.penaltyK * 1000).toLocaleString('en-US') + ' a day)') : (ar ? ' (' + (Math.round(sl.penaltyK * 10) / 10).toLocaleString('en-US') + ' ألف في اليوم)' : ' (SAR ' + (Math.round(sl.penaltyK * 10) / 10).toLocaleString('en-US') + 'k a day)')) : ''), M(o.penalty || 0)], [ar ? 'مصاريف الموقع للمدة الإضافية (الشهر 30.4 يوماً)' : 'Site overheads, extra time (30.4-day month)', M(o.overhead || 0)]];
      var ry = y0 + 68 + (twoL ? 12 : 0);
      rows.forEach(function (r) {
        sh.push(text(x + pad, ry, iw * 0.64, 22, [para([run(r[0], 15, th.ink2)])], { name: 'Row label', autofit: false }));
        sh.push(text(x + pad + iw * 0.64, ry, iw * 0.36, 22, [para([run(r[1], 15, th.ink, { bold: true })], { align: 'end' })], { name: 'Row value', autofit: false }));
        ry += twoL ? 22 : 23;
      });
      sh.push(rect(x + pad, ry + 2, iw, 0.75, th.line, { name: 'Divider' }));
      var tv = MT(o.total) + (ar ? ' ر.س' : ''), tsz = 24; while (tsz > 16 && textW(tv, tsz, true) * 1.15 > iw * 0.48) tsz -= 2;
      sh.push(text(x + pad, ry + 8, iw * 0.52, 34, [para([run(ar ? 'إجمالي الأثر المالي' : 'Total cost to us', 16, th.ink, { bold: true })])], { name: 'Total label', anchor: 'ctr', autofit: false }));
      sh.push(text(x + pad + iw * 0.52, ry + 8, iw * 0.48, 34, [para([run(tv, tsz, col, { bold: true })], { align: 'end' })], { name: 'Total', anchor: 'ctr', autofit: false }));
    });
    // the comparison favours another option than the one asked for: said in one plain line, with both totals
    var favT = sl.favoured ? (ar ? 'المقارنة في ورقة الخيارات ترجّح «' + sl.favoured.name + '»: أثرها المالي ' + MT(sl.favoured.total) + ' ر.س مقابل ' + MT(sl.favoured.keptTotal) + ' ر.س لما نطلبه'
      : 'The options sheet favours the ' + String(sl.favoured.name).toLowerCase() + ': SAR ' + MT(sl.favoured.total) + ' against SAR ' + MT(sl.favoured.keptTotal) + ' for what we ask') : '';
    if (sl.asks.length) {
      var ay = y0 + ch + 14, k = Math.min(3, sl.asks.length), aw = (CW - 16 * (k - 1)) / k, ah = G.lineY - 8 - ay - 22;
      if (favT) { var fs2 = 14; while (fs2 > 11 && textW(favT, fs2, true) > CW - 8) fs2 -= 0.5; var fl = lines(favT, CW - 8, fs2, true), fh = fl * fs2 * 1.25 + 2;
        sh.push(text(MX, ay - 4, CW, fh, [para([run(favT, fs2, T.warn, { bold: true })], { lnSp: 100 })], { name: 'Favoured note', autofit: false })); ay += fh; ah -= fh; }
      sh.push(text(MX, ay, CW, 20, [para([run(ar ? 'المطلوب من اللجنة اليوم' : 'What we ask of the committee today', 14, th.accentInk, { bold: true })])], { name: 'Asks label', autofit: false }));
      sl.asks.slice(0, 3).forEach(function (a, i) {
        var x = MX + i * (aw + 16), y = ay + 24;
        sh.push(rect(x, y, aw, ah, th.bg, { radius: 5000, line: { w: 1, color: th.line }, name: 'Ask' }));
        sh.push(chip(x + 12, y + (ah - 26) / 2, 26, 26, String(i + 1), th.hero, th.heroInk, 13, 'Ask number'));
        var as = 15; while (as > 12 && lines(a, aw - 58, as, true) > 2) as--;
        sh.push(text(x + 48, y + 2, aw - 58, ah - 4, [para([run(a, as, th.ink, { bold: true })], { lnSp: 98 })], { name: 'Ask text', anchor: 'ctr', autofit: false }));
      });
    }
    if (favT && !sl.asks.length) sh.push(text(MX, y0 + ch + 8, CW, 20, [para([run(favT, 13, T.warn, { bold: true })], { align: 'start' })], { name: 'Favoured note', autofit: false }));
    // the parts shown on each card are rounded to 0.1 one by one; where they then do not add up to the total shown, say so
    var r10 = function (v) { return Math.round((v || 0) * 10) / 10; };
    var rr = inK ? function (v) { return Math.round((v || 0) * 1000); } : r10;
    if (sl.options.slice(0, 2).some(function (o) { return Math.abs(rr(o.cost) + rr(o.penalty) + rr(o.overhead) - rr(o.total)) > 0.001; })) sh.push(roundNote(th, deck));
    return sh;
  }
  function signed(v, dec) { var s = Math.abs(v).toFixed(dec === undefined ? 1 : dec); return '\u200E\u2066' + (v > 0 ? '+' : v < 0 ? '-' : '') + s + '\u2069'; }
  function changesSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', T = tones(th), tw = 520, y0 = G.bodyY, rh = 40, c1 = 200, cw2 = (tw - c1) / 3;
    var head = [ar ? 'البند' : 'Item', sl.from, sl.to, ar ? 'التغيّر' : 'Change'];
    head.forEach(function (h, i) { sh.push(text(MX + (i ? c1 + (i - 1) * cw2 : 0), y0, i ? cw2 : c1, 22, [para([run(h, 13, th.muted, { bold: true })], { align: i ? 'ctr' : 'start' })], { name: 'Column head', autofit: false })); });
    sh.push(rect(MX, y0 + 26, tw, 1, th.line, { name: 'Rule' }));
    sl.rows.forEach(function (r, k) {
      var y = y0 + 32 + k * rh, fmt = function (v) { return r.id === 'spi' || r.id === 'cpi' ? v.toFixed(2) : r.id === 'delay' ? (ar ? (v === 1 ? 'يوم واحد' : v === 2 ? 'يومان' : v <= 10 ? v + ' أيام' : v + ' يوماً') : v + ' days') : (Math.round(v * 10) / 10).toFixed(1) + (r.unit === '%' ? '%' : ''); };
      var good = r.better === 'up' ? r.d > 0 : r.better === 'down' ? r.d < 0 : null, col = !r.d || good === null ? th.ink2 : good ? T.good : T.bad;
      var dtxt = r.d === 0 ? (ar ? 'دون تغيير' : 'No change') : signed(r.d, r.id === 'spi' || r.id === 'cpi' ? 2 : r.id === 'delay' ? 0 : 1) + (r.id === 'delay' ? (ar ? ' يوماً' : ' days') : r.unit === '%' || r.id === 'gap' ? (ar ? ' نقطة' : ' pts') : '');
      if (k % 2 === 0) sh.push(rect(MX, y - 4, tw, rh - 2, th.panel, { radius: 4000, name: 'Row band' }));
      sh.push(text(MX + 10, y, c1 - 10, rh - 8, [para([run(r[ar ? 'ar' : 'en'], 15, th.ink, { bold: true })])], { anchor: 'ctr', name: 'Item', autofit: false }));
      sh.push(text(MX + c1, y, cw2, rh - 8, [para([run(fmt(r.a), 15, th.ink2)], { align: 'ctr' })], { anchor: 'ctr', name: 'Before', autofit: false }));
      sh.push(text(MX + c1 + cw2, y, cw2, rh - 8, [para([run(fmt(r.b), 15, th.ink, { bold: true })], { align: 'ctr' })], { anchor: 'ctr', name: 'Now', autofit: false }));
      sh.push(text(MX + c1 + cw2 * 2, y, cw2, rh - 8, [para([run(dtxt, 15, col, { bold: true })], { align: 'ctr' })], { anchor: 'ctr', name: 'Change', autofit: false }));
    });
    var px = MX + tw + 24, pw = CW - tw - 24, ph = G.bodyH;
    sh.push(rect(px, y0, pw, ph, th.panel, { radius: 5000, name: 'Events panel' }), rect(px, y0, pw, 5, th.accent, { name: 'Panel rule' }));
    sh.push(text(px + 20, y0 + 18, pw - 40, 22, [para([run(ar ? 'ما تغيّر في السجلات' : 'What changed in the registers', 15, th.accentInk, { bold: true })])], { name: 'Panel title', autofit: false }));
    var ev = sl.events.length ? sl.events : [ar ? 'لا تغيير في المخاطر أو أوامر التغيير' : 'No change in risks or change orders'];
    var lb = listBlock(ev.slice(0, 5), px + 20, y0 + 52, pw - 40, ph - 70, th, th.warn); sh.push(lb.shape); if (!lb.ok) ctx.report.overflow.push(n);
    return sh;
  }
  function discSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', T = tones(th), y0 = G.bodyY, rows = sl.rows.concat([Object.assign({ name: ar ? 'المشروع كاملاً' : 'Whole project', total: true }, sl.total)]);
    var rh = Math.min(38, (G.bodyH - 28) / rows.length), cN = 230, cW = 64, cB = 300, cV = 130, cG = CW - cN - cW - cB - cV;
    var X = { n: MX, w: MX + cN, b: MX + cN + cW + 10, v: MX + cN + cW + cB + 20, g: MX + cN + cW + cB + cV };
    [[X.n, cN, ar ? 'الأعمال' : 'Discipline', 'start'], [X.w, cW, ar ? 'الوزن' : 'Weight', 'ctr'], [X.b, cB, ar ? 'المخطط (خط) والفعلي (عمود)' : 'Planned (tick) and actual (bar)', 'start'], [X.v, cV - 20, ar ? 'الفعلي / المخطط' : 'Actual / planned', 'ctr'], [X.g, cG, ar ? 'من الفجوة' : 'Of the gap', 'ctr']]
      .forEach(function (h) { sh.push(text(h[0], y0, h[1], 20, [para([run(h[2], 12, th.muted, { bold: true })], { align: h[3] })], { name: 'Column head', autofit: false })); });
    rows.forEach(function (r, k) {
      var y = y0 + 26 + k * rh, tot = r.total, bw = cB - 20;
      if (tot) sh.push(rect(MX, y - 3, CW, rh, th.deep, { radius: 4000, name: 'Total band' }));
      else if (k % 2 === 0) sh.push(rect(MX, y - 3, CW, rh, th.panel, { radius: 4000, name: 'Row band' }));
      sh.push(text(X.n + 8, y, cN - 8, rh - 6, [para([run(r.name, 15, th.ink, { bold: true })])], { anchor: 'ctr', name: 'Discipline', autofit: false }));
      sh.push(text(X.w, y, cW, rh - 6, [para([run((Math.round(r.w * 10) / 10) + '%', 14, th.ink2)], { align: 'ctr' })], { anchor: 'ctr', name: 'Weight', autofit: false }));
      var by = y + (rh - 6) / 2 - 6;
      sh.push(rect(X.b, by, bw, 12, th.track, { radius: 50000, name: 'Track' }));
      if (r.a > 0) sh.push(rect(X.b, by, Math.max(6, bw * r.a / 100), 12, tot ? th.hero : th.chart2, { radius: 50000, name: 'Actual' }));
      sh.push(rect(X.b + bw * r.p / 100 - 1.5, by - 5, 3, 22, th.ink, { name: 'Planned tick' }));
      sh.push(text(X.v, y, cV - 20, rh - 6, [para([run(r.aBlank ? (r.aBad ? (ar ? 'غير صالح' : 'invalid') : (ar ? 'فارغ' : 'blank')) : (Math.round(r.a * 10) / 10).toFixed(1) + '%', 15, r.aBlank ? T.warn || th.ink : th.ink, { bold: true }), run(' / ' + (r.pBlank ? (r.pBad ? (ar ? 'غير صالح' : 'invalid') : (ar ? 'فارغ' : 'blank')) : (Math.round(r.p * 10) / 10).toFixed(1) + '%'), 13, th.muted)], { align: 'ctr' })], { anchor: 'ctr', name: 'Values', autofit: false }));
      var g = r.gap === null || r.gap === undefined ? null : Math.round(r.gap * 10) / 10;
      sh.push(text(X.g, y, cG, rh - 6, [para([run(g === null ? (ar ? '؟' : '?') : g === 0 ? '0' : signed(g, 1), 15, g < -1 ? T.bad : g < 0 ? T.warn : th.ink2, { bold: true })], { align: 'ctr' })], { anchor: 'ctr', name: 'Gap share', autofit: false }));
    });
    return sh;
  }
  function milesSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', rtl = deck.dir === 'rtl', T = tones(th), y0 = G.bodyY, cN = 210, cD = 160, rh = Math.min(46, (G.bodyH - 36) / sl.rows.length);
    var ax0 = rtl ? MX + cD : MX + cN, ax1 = rtl ? W - MX - cN : W - MX - cD; // the time axis, left to right in both languages
    var t0 = sl.start || sl.rows[0].base, tEnd = new Date(Math.max.apply(null, sl.rows.map(function (r) { return Math.max(r.base, r.fc || r.base); })) + 40 * 864e5);
    var X = function (d) { return ax0 + (ax1 - ax0) * (d - t0) / (tEnd - t0); };
    for (var yr = t0.getUTCFullYear(); yr <= tEnd.getUTCFullYear(); yr++) {
      var dY = new Date(Date.UTC(yr, 0, 1)); if (dY < t0 || dY > tEnd) continue;
      var xx = X(dY); sh.push({ t: 'rect', abs: true, x: xx - 0.4, y: y0 + 22, w: 0.8, h: G.bodyH - 26, fill: th.line, name: 'Year line' });
      sh.push({ t: 'text', abs: true, x: xx - 30, y: y0, w: 60, h: 18, paras: [para([run(String(yr), 12, th.muted, { bold: true })], { align: 'ctr', rtl: false })], anchor: 't', name: 'Year', autofit: false });
    }
    if (sl.dataDate) { var xd = X(sl.dataDate); for (var yy = y0 + 22; yy < y0 + G.bodyH; yy += 7) sh.push({ t: 'rect', abs: true, x: xd - 0.6, y: yy, w: 1.2, h: 4, fill: th.ink2, name: 'Data date' }); sh.push({ t: 'text', abs: true, x: xd + 4, y: y0 + G.bodyH - 16, w: 110, h: 16, paras: [para([run(ar ? 'تاريخ البيانات' : 'Data date', 11, th.ink2, { bold: true })], { align: rtl ? 'end' : 'start', rtl: ar })], anchor: 't', name: 'Data date label', autofit: false }); }
    sl.rows.forEach(function (r, k) {
      var y = y0 + 28 + k * rh, cy = y + rh / 2 - 3, late = r.delay > 0, noFc = !r.fc && !r.done, col = r.done ? T.good : late ? T.bad : noFc ? th.muted : th.chart2;
      if (k % 2 === 0) sh.push(rect(MX, y - 2, CW, rh - 4, th.panel, { radius: 4000, alpha: 0.7, name: 'Row band' }));
      sh.push(text(MX + 8, y, cN - 16, rh - 8, [para([run(r.name, 14, th.ink, { bold: true })], { lnSp: 96 }), para([run((ar ? 'التعاقدي ' : 'Contract ') + r.baseT, 11, th.muted)])], { anchor: 'ctr', name: 'Milestone', autofit: false }));
      var xb = X(r.base), xf = X(r.fc || r.base);
      if (Math.abs(xf - xb) > 1) sh.push({ t: 'rect', abs: true, x: Math.min(xb, xf), y: cy - 2.5, w: Math.abs(xf - xb), h: 5, fill: col, alpha: 0.55, name: 'Slip' });
      sh.push({ t: 'rect', abs: true, x: xb - 6, y: cy - 6, w: 12, h: 12, fill: th.bg, line: { w: 1.6, color: th.ink2 }, rot: 45, name: 'Contract date' });
      if (!noFc) sh.push({ t: 'ellipse', abs: true, x: xf - 7, y: cy - 7, w: 14, h: 14, fill: col, name: 'Forecast date' });
      var dT = r.done ? (ar ? 'مكتمل' : 'Done') + (r.delay ? ' (' + signed(r.delay, 0) + ')' : '') : late ? signed(r.delay, 0) + (ar ? ' يوماً' : ' days') : (ar ? 'في الموعد' : 'On time');
      sh.push(text(W - MX - cD - 40, y, cD + 34, rh - 8, [para([run(r.stateT || dT, r.done ? 13 : 15, col, { bold: true })], { align: 'end' }), para([run(r.done ? r.fcT : noFc ? (ar ? 'لا تاريخ متوقع في الملف' : 'No forecast date in the file') : (ar ? 'المتوقع ' : 'Forecast ') + r.fcT, 11, th.muted)], { align: 'end' })], { anchor: 'ctr', name: 'Delay', autofit: false }));
    });
    // legend
    sh.push(text(MX, G.lineY - 4 - 16, 420, 16, [para([run(ar ? '◇ التاريخ التعاقدي   ● الفعلي أو المتوقع' : '◇ contract date   ● actual or forecast', 11, th.muted)])], { name: 'Legend', autofit: false }));
    return sh;
  }
  function cosSlide(sl, th, ctx, n, deck) {
    var ar = deck.lang === 'ar', T = tones(th), nC = sl.head.length, fs = 17;
    var want = sl.head.map(function (h, c) { return Math.max(textW(h, fs, true), Math.max.apply(null, sl.rows.map(function (r) { return textW(r[c] || '', fs); }))) + 34; });
    var tot = want.reduce(function (a, b) { return a + b; }, 0), widths = want.map(function (w) { return w / tot * CW; }), rowsN = sl.rows.length + 1 + sl.totals.length, rh = Math.min(50, (G.bodyH - 10) / rowsN);
    var cells = [sl.head.map(function (h, c) { return { text: h, bold: true, color: th.heroInk, fill: th.hero, align: c === sl.valueCol ? 'ctr' : 'start', size: fs - 1, num: c === sl.valueCol }; })];
    sl.rows.forEach(function (r, ri) { cells.push(r.map(function (v, c) { var st = c === sl.statusCol, ok = /(معتمد|approved)/i.test(v); return { text: v, bold: st || c === 0, color: st ? (ok ? T.good : T.warn) : th.ink, fill: ri % 2 ? th.bg : th.panel, align: c === sl.valueCol ? 'ctr' : 'start', size: fs, num: c === sl.valueCol }; })); });
    sl.totals.forEach(function (t) { cells.push(sl.head.map(function (h, c) { return { text: c === 0 ? t[0] : c === sl.valueCol ? t[1] : '', bold: true, color: th.ink, fill: th.deep, align: c === sl.valueCol ? 'ctr' : 'start', size: fs, num: c === sl.valueCol }; })); });
    return [{ t: 'table', x: MX, y: G.bodyY, w: CW, h: rh * rowsN, rowH: rh, widths: widths, cells: cells, line: th.line, name: 'Change orders' }];
  }
  function traceSlide(sl, th, ctx, n, deck) {
    var ar = deck.lang === 'ar', T = tones(th), fs = 11, head = ar ? ['الرقم', 'القيمة', 'الورقة والخلايا', 'طريقة الحساب', 'مصدر ثانٍ'] : ['Figure', 'Value', 'Sheet and cells', 'Working', 'Checked'];
    var widths = (ar ? [0.21, 0.13, 0.24, 0.32, 0.1] : [0.25, 0.1, 0.22, 0.32, 0.11]).map(function (f) { return f * CW; }), rowsN = sl.rows.length + 1, room = G.bodyH + 28;
    // the table must end above the footer: shrink the type until every row, wrapped as it will be, fits
    var cellText = function (r, c) { return c === 2 ? r[2].sheet + ' · ' + r[2].cells : c === 4 ? (ar ? '✓ مطابق' : '✓ matches') : String(r[c]); };
    var need = function (f) { var lh = f * 1.22, tot = 0; [head].concat(sl.rows).forEach(function (r, ri) { var lines = 1; for (var c = 0; c < 5; c++) lines = Math.max(lines, Math.ceil(textW(ri ? cellText(r, c) : r[c], f, c < 2 || !ri) / (widths[c] - 10))); tot += Math.max(f * 2.3, lines * lh + 9); }); return tot; };
    // a margin for viewers that draw wrapped rows a little taller than the estimate
    while (fs > 8.5 && need(fs) > room - 30) fs -= 0.5;
    var rh = Math.min(30, room / rowsN);
    var cells = [head.map(function (h) { return { text: h, bold: true, color: th.heroInk, fill: th.hero, align: 'start', size: fs, num: false }; })];
    sl.rows.forEach(function (r, ri) { cells.push(r.map(function (v, c) { var chk = c === 4;
      var txt = chk ? (v === 'ok' ? (ar ? '✓ مطابق' : '✓ matches') : v === 'bad' ? (ar ? '✗ تعارض' : '✗ conflict') : (ar ? 'محسوب' : 'worked out')) : c === 2 ? v.sheet + ' \u00B7 \u200E\u2066' + v.cells + '\u2069' : v;
      return { text: txt, bold: c < 2 || (chk && v), color: chk ? (v === 'ok' ? T.good : v === 'bad' ? T.bad : th.muted) : c === 2 ? th.ink2 : th.ink, fill: ri % 2 ? th.bg : th.panel, align: chk ? 'ctr' : 'start', size: fs, num: c === 1 }; })); });
    return [{ t: 'table', x: MX, y: G.bodyY - 8, w: CW, h: rh * rowsN, rowH: rh, widths: widths, cells: cells, line: th.line, name: 'Sources' }];
  }
  function causesSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', T = tones(th), y0 = G.bodyY - 4, gap = 10, k = sl.rows.length, note = sl.rows.some(function (r) { return r.viaEnd; });
    var cols = [[30, ''], [286, ar ? 'السبب كما في الملاحظات' : 'Cause, as in the notes'], [104, ar ? 'من الفجوة' : 'Of the gap'], [132, ar ? 'التأخر' : 'Delay'], [0, ar ? 'المعالجة المسجلة' : 'Treatment on record']];
    var used = cols.reduce(function (a, c) { return a + c[0]; }, 0) + gap * (cols.length - 1); cols[4][0] = CW - used - 32; // 16 inside the card on each side: nothing touches its edge
    var X = [], x = MX + 16; cols.forEach(function (c) { X.push(x); x += c[0] + gap; });
    cols.forEach(function (c, i) { if (c[1]) sh.push(text(X[i], y0, c[0], 18, [para([run(c[1], 12, th.muted, { bold: true })], { align: i === 2 || i === 3 ? 'ctr' : 'start' })], { name: 'Column head', autofit: false })); });
    var rh = Math.min(92, (G.bodyH - 26 - (note ? 18 : 0) - gap * (k - 1)) / k);
    sl.rows.forEach(function (r, i) {
      var y = y0 + 24 + i * (rh + gap), none = !r.action;
      sh.push(rect(MX, y, CW, rh, th.panel, { radius: 5000, name: 'Cause card' }));
      sh.push(oval(X[0] + 2, y + rh / 2 - 13, 26, 26, th.hero, { name: 'Number' }));
      sh.push(text(X[0] + 2, y + rh / 2 - 13, 26, 26, [para([run(String(i + 1), 13, th.heroInk, { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', name: 'Number text', autofit: false }));
      var cf = fit([{ text: r.cause, bold: true }], cols[1][0], rh - 30, 14, 11, 1.1);
      sh.push(text(X[1], y + 8, cols[1][0], rh - 28, [para([run(r.cause, cf.size, th.ink, { bold: true })], { lnSp: 105 })], { anchor: 'ctr', name: 'Cause', autofit: false }));
      if (r.disc) sh.push(text(X[1], y + rh - 22, cols[1][0], 16, [para([run((ar ? 'يمس: ' : 'Hits: ') + r.disc, 11, th.muted)])], { name: 'Discipline', autofit: false }));
      var sc = r.share >= 25 ? T.bad : r.share >= 10 ? T.warn : th.ink2;
      sh.push(text(X[2], y + 10, cols[2][0], 34, [para([run(r.share === null ? '—' : r.share + '%', 24, sc, { bold: true })], { align: 'ctr' })], { anchor: 'ctr', name: 'Share', autofit: false }));
      if (r.pts !== null) sh.push(text(X[2], y + 46, cols[2][0], 16, [para([run((Math.round(-r.pts * 10) / 10) + (ar ? ' من ' + (Math.round(Math.abs(sl.gap) * 10) / 10) + ' نقطة' : ' of ' + (Math.round(Math.abs(sl.gap) * 10) / 10) + ' pts'), 11, th.muted)], { align: 'ctr' })], { name: 'Points', autofit: false }));
      sh.push(text(X[3], y + 10, cols[3][0], 34, [para([run(r.days === null ? '—' : signed(r.days, 0) + (ar ? ' يوماً' : ' days'), 20, r.days > 0 ? T.bad : th.ink2, { bold: true })], { align: 'ctr' })], { anchor: 'ctr', name: 'Days', autofit: false }));
      if (r.mile) sh.push(text(X[3], y + 46, cols[3][0], 30, [para([run((ar ? 'على «' : 'on “') + r.mile + (ar ? '»' : '”') + (r.viaEnd ? ' *' : ''), 11, th.muted)], { align: 'ctr', lnSp: 100 })], { name: 'Milestone', autofit: false }));
      sh.push(rect(X[4] - gap / 2, y + 12, 0.75, rh - 24, th.line, { name: 'Divider' }));
      var ap = none ? [para([run(ar ? 'لا معالجة مسجلة في الملف' : 'No treatment on record', 13, T.warn, { bold: true })]), para([run(ar ? 'تحتاج مالكاً وإجراءً قبل التقرير القادم' : 'Needs an owner and an action before the next report', 11, th.muted)])]
        : [para([run(r.action, 13, th.ink, { bold: true })], { lnSp: 105 })].concat(r.owner ? [para([run(r.owner + (r.step && r.step.when ? ' · ' + r.step.when : ''), 11, th.muted)])] : []);
      sh.push(text(X[4] + 4, y + 8, cols[4][0] - 8, rh - 16, ap, { anchor: 'ctr', name: 'Treatment', autofit: false }));
    });
    if (note) sh.push(text(MX, G.lineY - 20, CW, 16, [para([run(ar ? '* لا مرحلة خاصة لهذه الأعمال في سجل المراحل، فاحتُسبت أيامها على التسليم.' : '* No milestone of its own in the register, so its days are counted on handover.', 11, th.muted)])], { name: 'Note', autofit: false }));
    return sh;
  }
  function riskSlide(sl, th, ctx, n, deck) {
    var sh = [], ar = deck.lang === 'ar', T = tones(th), cell = 52, gx = MX + 30, gy = G.bodyY + 18, gw = cell * 5;
    sh.push(text(MX - 4, gy - 22, 120, 18, [para([run(ar ? 'الاحتمال' : 'Likelihood', 12, th.muted, { bold: true })])], { name: 'Axis title', autofit: false }));
    for (var p = 5; p >= 1; p--) for (var i = 1; i <= 5; i++) {
      var s = p * i, lv = s >= 15 ? 'high' : s >= 8 ? 'med' : 'low', x = gx + (i - 1) * cell, y = gy + (5 - p) * cell;
      sh.push(rect(x + 1, y + 1, cell - 2, cell - 2, T[{ high: 'bad', med: 'warn', low: 'good' }[lv] + 'Bg'], { name: 'Matrix cell' }));
    }
    for (var q = 1; q <= 5; q++) {
      sh.push(text(MX - 4, gy + (5 - q) * cell, 30, cell, [para([run(String(q), 13, th.muted, { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', name: 'Axis label', autofit: false }));
      sh.push(text(gx + (q - 1) * cell, gy + gw + 4, cell, 18, [para([run(String(q), 13, th.muted, { bold: true })], { align: 'ctr', rtl: false })], { name: 'Axis label', autofit: false }));
    }
    sh.push(text(gx, gy + gw + 24, gw, 18, [para([run(ar ? 'الأثر' : 'Impact', 12, th.muted, { bold: true })], { align: 'ctr' })], { name: 'Axis title', autofit: false }));
    var seen = {};
    sl.risks.forEach(function (r) {
      var key = r.p + ':' + r.i, o = seen[key] || 0; seen[key] = o + 1;
      var cx = gx + (r.i - 1) * cell + cell / 2 + (o ? (o % 2 ? 11 : -11) : 0), cy = gy + (5 - r.p) * cell + cell / 2 + (o > 1 ? 11 : 0);
      sh.push(text(cx - 13, cy - 13, 26, 26, [para([run(String(r.no), 13, 'FFFFFF', { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', fill: levelColor(th, r.level), radius: 50000, autofit: false, name: 'Risk marker' }));
    });
    // the list
    var lx = gx + gw + 40, lw = MX + CW - lx, rh = Math.min(54, (G.bodyH - 4) / sl.risks.length), y0 = G.bodyY;
    sl.risks.forEach(function (r, k) {
      var y = y0 + k * rh;
      sh.push(text(lx, y + 6, 26, 26, [para([run(String(r.no), 13, 'FFFFFF', { bold: true })], { align: 'ctr', rtl: false })], { anchor: 'ctr', fill: levelColor(th, r.level), radius: 50000, autofit: false, name: 'Risk number' }));
      var tw = lw - 36 - 56, ts = 16; while (ts > 13 && lines(r.text, tw, ts, true) > 1) ts--;
      sh.push(text(lx + 36, y + 2, tw, 22, [para([run(r.text, ts, th.ink, { bold: true })])], { name: 'Risk', autofit: false }));
      var sub = r.owner && r.resp ? r.owner + ': ' + r.resp : (r.owner || r.resp || ''), ss = 13; while (ss > 11 && lines(sub, tw, ss) > 1) ss--;
      if (sub) sh.push(text(lx + 36, y + 25, tw, 20, [para([run(sub, ss, th.muted)])], { name: 'Risk response', autofit: false }));
      sh.push(chip(lx + lw - 46, y + 8, 46, 24, String(r.score), levelColor(th, r.level), 'FFFFFF', 13));
      if (k < sl.risks.length - 1) sh.push(rect(lx, y + rh - 2, lw, 0.75, th.line, { name: 'Divider' }));
    });
    return sh;
  }
  function layout(deck, opts) {
    opts = opts || {};
    var logo = opts.logo && opts.logo.w ? opts.logo : null;
    var th = brandTheme(THEMES[opts.theme] || THEMES.light, logo && logo.info), report = { shrunk: [], overflow: [] };
    var media = {}; if (logo) media.logo = logo;
    Object.keys(opts.images || {}).forEach(function (k) { var m = opts.images[k]; if (m && m.w && m.h) media[k] = m; });
    var list = deck.slides.slice(0, opts.maxSlides || deck.slides.length);
    var ctx = { logo: logo, media: media, charts: [], report: report };
    var content = contentLayout(th, deck.company, logo);
    var model = { W: W, H: H, theme: th, dir: deck.dir, lang: deck.lang, title: deck.title, company: deck.company, logo: logo, media: media, charts: ctx.charts,
      layouts: { title: titleLayout(th), obj: content, titleOnly: content, secHead: sectionLayout(th) }, slides: [], report: report };
    list.forEach(function (sl, i) {
      var n = i + 1, sh = [], lay;
      if (sl.kind === 'title') { lay = 'title'; sh = coverSlide(sl, th, deck, ctx); }
      else if (sl.kind === 'closing') { lay = 'title'; sh = closingSlide(sl, th, deck, ctx); }
      else if (sl.kind === 'section') { lay = 'secHead'; sh = sectionSlide(sl, th); sh.push(numberShape(th, n, true)); }
      else {
        lay = sl.kind === 'bullets' ? 'obj' : 'titleOnly';
        sh = sh.concat(heading(sl, th, ctx, n));
        var body = { bullets: bulletsSlide, cards: cardsSlide, kpi: kpiSlide, chart: chartSlide, nchart: chartSlide, timeline: timelineSlide, agenda: agendaSlide, gap: gapSlide, table: tableSlide, photos: photosSlide, steps: stepsSlide, dash: dashSlide, scurve: chartSlide, risk: riskSlide, decision: decisionSlide, changes: changesSlide, causes: causesSlide, disc: discSlide, miles: milesSlide, cos: cosSlide, trace: traceSlide }[sl.kind] || bulletsSlide;
        sh = sh.concat(body(sl, th, ctx, n, deck));
        if (sl.rounded && !sh.some(function (x) { return x.name === 'Rounding note'; })) sh.push(roundNote(th, deck, sl));
        sh.push(numberShape(th, n, false));
      }
      if (opts.watermark) sh = sh.concat(watermark(th, deck.lang, th.dark || lay === 'secHead'));
      model.slides.push({ layout: lay, kind: sl.kind, title: sl.title, shapes: sh, speaker: sl.speaker || '' });
    });
    // mirror the grid for right-to-left decks, and turn start/end into left/right
    var rtl = deck.dir === 'rtl';
    function al(a) { return a === 'ctr' ? 'ctr' : (a === 'start') === rtl ? 'r' : 'l'; }
    function fix(s) {
      if (rtl && !s.abs) { s.x = W - s.x - s.w; if (s.t === 'poly' || s.grad) s.flip = !s.flip; }
      if (s.paras) s.paras.forEach(function (p) { p.align = al(p.align); });
      if (s.cells) s.cells.forEach(function (r) { r.forEach(function (c) { c.align = al(c.align); }); });
      return s;
    }
    ['title', 'obj', 'secHead'].forEach(function (k) { model.layouts[k].shapes.forEach(fix); });
    model.slides.forEach(function (s) { s.shapes.forEach(fix); });
    return model;
  }

  /* ---------- OOXML writer ---------- */
  var NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  var NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
  var HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function emu(pt) { return Math.round(pt * 12700); }
  function clr(hex, alpha) { return '<a:srgbClr val="' + hex + '">' + (alpha !== undefined && alpha < 1 ? '<a:alpha val="' + Math.round(alpha * 100000) + '"/>' : '') + '</a:srgbClr>'; }
  function solid(hex, alpha) { return '<a:solidFill>' + clr(hex, alpha) + '</a:solidFill>'; }
  function rPr(r, th, rtl) {
    return '<a:rPr lang="' + (rtl ? 'ar-SA' : 'en-US') + '" altLang="' + (rtl ? 'en-US' : 'ar-SA') + '" sz="' + Math.round(r.size * 100) + '" b="' + (r.bold ? 1 : 0) + '" dirty="0">' +
      solid(r.color, r.alpha) + '<a:latin typeface="' + th.font + '"/><a:cs typeface="' + th.fontCs + '"/></a:rPr>';
  }
  /** «المخطط 73.3%» shows as «%73.3» in a right-to-left paragraph; a left-to-right isolate (with a mark before it for older readers) keeps the figure whole. */
  function pctLtr(t) { return String(t).replace(/(^|[^\u2066\u200E\d.,])([-−+]?\d[\d.,]*\s?[%٪])/g, '$1\u200E\u2066$2\u2069'); }
  function pXml(p, th) {
    var a = ' algn="' + p.align + '" rtl="' + (p.rtl ? 1 : 0) + '"' + (p.bullet ? ' marL="' + emu(p.indent) + '" indent="' + (-emu(p.indent)) + '"' : ' marL="0" indent="0"');
    var pr = '<a:pPr' + a + '><a:lnSpc><a:spcPct val="' + Math.round(p.lnSp * 1000) + '"/></a:lnSpc><a:spcBef><a:spcPts val="' + Math.round(p.spcBef * 100) + '"/></a:spcBef>' +
      (p.bullet ? '<a:buClr>' + clr(p.bullet.color) + '</a:buClr><a:buSzPct val="' + (p.bullet.char === '■' ? 60000 : 100000) + '"/><a:buFont typeface="Arial"/><a:buChar char="' + esc(p.bullet.char) + '"/>' : '<a:buNone/>') + '</a:pPr>';
    var runs = p.runs.map(function (r) {
      // a run is tagged Arabic when it holds Arabic letters, or digits/punctuation inside an Arabic paragraph
      var ar = AR.test(r.text) || (p.rtl && !/[A-Za-z]/.test(r.text));
      if (r.field === 'slidenum') return '<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">' + rPr(r, th, false) + '<a:t>' + esc(r.text) + '</a:t></a:fld>';
      var t = p.rtl ? pctLtr(r.text) : r.text;
      return '<a:r>' + rPr(r, th, ar) + '<a:t>' + esc(t) + '</a:t></a:r>';
    }).join('');
    return '<a:p>' + pr + runs + '</a:p>';
  }
  function phXml(ph) { return { title: '<p:ph type="title"/>', ctrTitle: '<p:ph type="ctrTitle"/>', subTitle: '<p:ph type="subTitle" idx="1"/>', body: '<p:ph idx="1"/>' }[ph] || ''; }
  function xfrm(s, tag) { tag = tag || 'a:xfrm'; return '<' + tag + (s.flip ? ' flipH="1"' : '') + (s.rot ? ' rot="' + Math.round(((s.rot % 360) + 360) % 360 * 60000) + '"' : '') + '><a:off x="' + emu(s.x) + '" y="' + emu(s.y) + '"/><a:ext cx="' + emu(s.w) + '" cy="' + emu(s.h) + '"/></' + tag + '>'; }
  function frame(id, s, uri, inner) {
    return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="' + id + '" name="' + esc(s.name) + '"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>' + xfrm(s, 'p:xfrm') +
      '<a:graphic><a:graphicData uri="' + uri + '">' + inner + '</a:graphicData></a:graphic></p:graphicFrame>';
  }
  function shapeXml(s, id, th, rels, m) {
    if (s.t === 'img') {
      var c = s.crop, src = c ? '<a:srcRect l="' + Math.round(c.l * 100000) + '" t="' + Math.round(c.t * 100000) + '" r="' + Math.round(c.r * 100000) + '" b="' + Math.round(c.b * 100000) + '"/>' : '';
      return '<p:pic><p:nvPicPr><p:cNvPr id="' + id + '" name="' + esc(s.name) + '" descr="' + esc(s.name) + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' +
        '<p:blipFill><a:blip r:embed="' + rels[s.ref] + '"/>' + src + '<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>' + xfrm(s) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
    }
    if (s.t === 'chart') return frame(id, s, NS_C, '<c:chart xmlns:c="' + NS_C + '" r:id="' + rels['chart' + s.idx] + '"/>');
    if (s.t === 'table') return tableXml(s, id, th, m);
    if (s.t === 'poly') {
      var pw = emu(s.w), ph = emu(s.h), path = s.paths.map(function (pp) {
        return '<a:path w="' + pw + '" h="' + ph + '"' + (s.open ? ' fill="none"' : '') + '>' + pp.map(function (q, i) { return '<a:' + (i ? 'lnTo' : 'moveTo') + '><a:pt x="' + emu(q[0]) + '" y="' + emu(q[1]) + '"/></a:' + (i ? 'lnTo' : 'moveTo') + '>'; }).join('') + (s.open ? '' : '<a:close/>') + '</a:path>';
      }).join('');
      var pfill = s.fill && !s.open ? solid(s.fill, s.alpha) : '<a:noFill/>';
      var pln = s.line ? '<a:ln w="' + emu(s.line.w) + '" cap="rnd">' + solid(s.line.color, s.line.alpha) + '<a:round/></a:ln>' : '<a:ln><a:noFill/></a:ln>';
      return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + esc(s.name) + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + xfrm(s) + '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>' + path + '</a:pathLst></a:custGeom>' + pfill + pln + '</p:spPr></p:sp>';
    }
    var geom = s.t === 'ellipse' ? 'ellipse' : s.radius ? 'roundRect' : 'rect';
    var av = s.radius ? '<a:gd name="adj" fmla="val ' + s.radius + '"/>' : '';
    var nv = '<p:nvSpPr><p:cNvPr id="' + id + '" name="' + esc(s.name) + '"/><p:cNvSpPr' + (s.t === 'text' && !s.ph ? ' txBox="1"' : '') + '>' + (s.ph ? '<a:spLocks noGrp="1"/>' : '') + '</p:cNvSpPr><p:nvPr>' + (s.ph ? phXml(s.ph) : '') + '</p:nvPr></p:nvSpPr>';
    var fill = s.grad ? '<a:gradFill rotWithShape="1"><a:gsLst>' + s.grad.map(function (g) { return '<a:gs pos="' + Math.round(g[0] * 100000) + '">' + clr(g[1], g[2]) + '</a:gs>'; }).join('') + '</a:gsLst><a:lin ang="' + (s.ang === undefined ? 5400000 : s.ang * 60000) + '" scaled="0"/></a:gradFill>' : s.fill ? solid(s.fill, s.alpha) : '<a:noFill/>';
    var ln = s.line ? '<a:ln w="' + emu(s.line.w) + '">' + solid(s.line.color) + '</a:ln>' : '<a:ln><a:noFill/></a:ln>';
    var sp = '<p:spPr>' + xfrm(s) + '<a:prstGeom prst="' + geom + '"><a:avLst>' + av + '</a:avLst></a:prstGeom>' + fill + ln + '</p:spPr>';
    var tb = '';
    if (s.t === 'text') {
      var ins = emu(s.inset || 0);
      tb = '<p:txBody><a:bodyPr wrap="square" lIns="' + ins + '" tIns="0" rIns="' + ins + '" bIns="0" rtlCol="0" anchor="' + s.anchor + '">' + (s.autofit ? '<a:normAutofit/>' : '<a:noAutofit/>') + '</a:bodyPr><a:lstStyle/>' +
        s.paras.map(function (p) { return pXml(p, th); }).join('') + '</p:txBody>';
    }
    return '<p:sp>' + nv + sp + tb + '</p:sp>';
  }
  function tableXml(s, id, th, m) {
    var rtl = m.dir === 'rtl', ln = function (tag) { return '<a:' + tag + ' w="9525">' + solid(s.line) + '</a:' + tag + '>'; };
    // Right-to-left tables are written with their columns already in reading order from the right, and no tblPr rtl:
    // PowerPoint honours tblPr rtl but LibreOffice, Google Slides and Keynote ignore it and put the first column on the left.
    // Written this way the first column sits on the right in every viewer.
    var widths = rtl ? s.widths.slice().reverse() : s.widths, cellRows = rtl ? s.cells.map(function (r) { return r.slice().reverse(); }) : s.cells;
    var grid = widths.map(function (w) { return '<a:gridCol w="' + emu(w) + '"/>'; }).join('');
    var rows = cellRows.map(function (r) {
      return '<a:tr h="' + emu(s.rowH) + '">' + r.map(function (c) {
        var p = para([run(c.text || ' ', c.size, c.color, { bold: c.bold })], { rtl: AR.test(c.text) || (!c.num && rtl && !/[A-Za-z]/.test(c.text)) });
        p.align = c.align;
        return '<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>' + pXml(p, th) + '</a:txBody><a:tcPr marL="' + emu(10) + '" marR="' + emu(10) + '" marT="' + emu(4) + '" marB="' + emu(4) + '" anchor="ctr">' +
          ln('lnL') + ln('lnR') + ln('lnT') + ln('lnB') + solid(c.fill) + '</a:tcPr></a:tc>';
      }).join('') + '</a:tr>';
    }).join('');
    return frame(id, s, 'http://schemas.openxmlformats.org/drawingml/2006/table', '<a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>' + grid + '</a:tblGrid>' + rows + '</a:tbl>');
  }
  function tree(shapes, th, rels, startId, m) {
    var id = startId || 2;
    return '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      shapes.map(function (s) { return shapeXml(s, id++, th, rels, m); }).join('') + '</p:spTree>';
  }
  function bgXml(hex) { return '<p:bg><p:bgPr>' + solid(hex) + '<a:effectLst/></p:bgPr></p:bg>'; }
  function lvl(tag, o, th) {
    return '<a:' + tag + ' marL="' + (o.marL || 0) + '" indent="' + (o.indent || 0) + '" algn="' + o.algn + '" defTabSz="914400" rtl="' + (o.rtl ? 1 : 0) + '" eaLnBrk="1" latinLnBrk="0" hangingPunct="1">' +
      (o.lnSp ? '<a:lnSpc><a:spcPct val="' + o.lnSp + '"/></a:lnSpc>' : '') + '<a:spcBef><a:spcPts val="' + (o.spcBef || 0) + '"/></a:spcBef>' +
      (o.bu ? '<a:buClr>' + clr(th.accent) + '</a:buClr><a:buFont typeface="Arial"/><a:buChar char="' + o.bu + '"/>' : '<a:buNone/>') +
      '<a:defRPr sz="' + o.sz + '" b="' + (o.b ? 1 : 0) + '" kern="1200">' + solid(o.color) + '<a:latin typeface="' + th.font + '"/><a:ea typeface="+mn-ea"/><a:cs typeface="' + th.fontCs + '"/></a:defRPr></a:' + tag + '>';
  }
  // placeholders of a layout, positioned on the same grid, so a slide added in PowerPoint matches the deck
  function layoutPh(kind, m) {
    var th = m.theme, rtl = m.dir === 'rtl', L = lbl(m.lang), al = rtl ? 'r' : 'l', out = [];
    function ph(type, s, o) { out.push({ t: 'text', ph: type, name: o.name, x: rtl ? W - s.x - s.w : s.x, y: s.y, w: s.w, h: s.h, anchor: o.anchor || 't', autofit: true, paras: [{ runs: [run(o.prompt, o.sz / 100, o.color, { bold: o.b })], align: al, rtl: rtl, bullet: o.bu ? { char: '■', color: th.accent } : null, indent: o.bu ? 28 : 0, lnSp: 100, spcBef: 0 }] }); }
    if (kind === 'title') {
      ph('ctrTitle', { x: MX, y: 150, w: 500, h: 170 }, { name: 'Title', anchor: 'b', prompt: L.clickTitle, sz: 4000, b: 1, color: th.ink });
      ph('subTitle', { x: MX, y: 354, w: 500, h: 62 }, { name: 'Subtitle', prompt: L.clickSub, sz: 2000, color: th.ink2 });
    } else if (kind === 'secHead') {
      ph('title', { x: MX, y: 280, w: 600, h: 120 }, { name: 'Title', prompt: L.clickTitle, sz: 3800, b: 1, color: th.secInk });
    } else {
      ph('title', { x: MX, y: 36, w: CW - (m.logo ? 150 : 0), h: 86 }, { name: 'Title', anchor: 'b', prompt: L.clickTitle, sz: 2800, b: 1, color: th.ink });
      if (kind === 'obj') ph('body', { x: MX, y: G.bodyY + 4, w: CW, h: G.bodyH }, { name: 'Content', prompt: L.clickText, sz: 2400, color: th.ink, bu: true });
    }
    return out;
  }
  function themeXml(th) {
    var dk = th.dark ? th.bg : th.ink, lt = th.dark ? 'FFFFFF' : th.bg;
    var fonts = function (tag) { return '<a:' + tag + '><a:latin typeface="' + th.font + '"/><a:ea typeface=""/><a:cs typeface="' + th.fontCs + '"/><a:font script="Arab" typeface="' + th.fontCs + '"/></a:' + tag + '>'; };
    var line = function (w) { return '<a:ln w="' + w + '" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>'; };
    return HEAD + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="DASHIO ' + th.id + '"><a:themeElements>' +
      '<a:clrScheme name="DASHIO ' + th.id + '"><a:dk1>' + clr(dk) + '</a:dk1><a:lt1>' + clr(lt) + '</a:lt1><a:dk2>' + clr(th.dark ? th.panel : th.hero) + '</a:dk2><a:lt2>' + clr(th.dark ? th.ink2 : th.panel) + '</a:lt2>' +
      '<a:accent1>' + clr(th.accent) + '</a:accent1><a:accent2>' + clr(th.chart2) + '</a:accent2><a:accent3>' + clr(th.bar2) + '</a:accent3><a:accent4>' + clr(th.warn) + '</a:accent4><a:accent5>' + clr(th.muted) + '</a:accent5><a:accent6>' + clr(th.deep) + '</a:accent6>' +
      '<a:hlink>' + clr(th.accentInk) + '</a:hlink><a:folHlink>' + clr(th.muted) + '</a:folHlink></a:clrScheme>' +
      '<a:fontScheme name="DASHIO">' + fonts('majorFont') + fonts('minorFont') + '</a:fontScheme>' +
      '<a:fmtScheme name="DASHIO"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>' +
      '<a:lnStyleLst>' + line(9525) + line(25400) + line(38100) + '</a:lnStyleLst>' +
      '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
      '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>' +
      '</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
  }
  function masterXml(m) {
    var th = m.theme, rtl = m.dir === 'rtl', al = rtl ? 'r' : 'l';
    var phs = layoutPh('obj', m), body = phs[1];
    var sps = tree([phs[0]], th, {}, 2, m).replace('</p:spTree>', '') +
      '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Text Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr>' + xfrm(body) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
      '<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + pXml(body.paras[0], th) + '</p:txBody></p:sp></p:spTree>';
    var ids = ['title', 'obj', 'titleOnly', 'secHead'].map(function (k, i) { return '<p:sldLayoutId id="' + (2147483649 + i) + '" r:id="rId' + (i + 1) + '"/>'; }).join('');
    var map = th.dark ? 'bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2"' : 'bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2"';
    return HEAD + '<p:sldMaster ' + NS + '><p:cSld>' + bgXml(th.bg) + sps + '</p:cSld>' +
      '<p:clrMap ' + map + ' accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst>' + ids + '</p:sldLayoutIdLst><p:txStyles>' +
      '<p:titleStyle>' + lvl('lvl1pPr', { algn: al, rtl: rtl, sz: 2800, b: 1, color: th.ink, lnSp: 100000 }, th) + '</p:titleStyle>' +
      '<p:bodyStyle>' + lvl('lvl1pPr', { algn: al, rtl: rtl, sz: 2400, color: th.ink, marL: 355600, indent: -355600, bu: '■', spcBef: 1400, lnSp: 112000 }, th) +
      lvl('lvl2pPr', { algn: al, rtl: rtl, sz: 2000, color: th.ink2, marL: 584200, indent: -279400, bu: '–', spcBef: 600, lnSp: 110000 }, th) + '</p:bodyStyle>' +
      '<p:otherStyle><a:defPPr><a:defRPr lang="' + (rtl ? 'ar-SA' : 'en-US') + '"/></a:defPPr>' + lvl('lvl1pPr', { algn: al, rtl: rtl, sz: 1800, color: th.ink }, th) + '</p:otherStyle></p:txStyles></p:sldMaster>';
  }
  var LAYOUT_META = { title: ['title', 'Title Slide'], obj: ['obj', 'Title and Content'], titleOnly: ['titleOnly', 'Title Only'], secHead: ['secHead', 'Section Header'] };
  function layoutXml(kind, m, rels) {
    var L = m.layouts[kind];
    return HEAD + '<p:sldLayout ' + NS + ' type="' + LAYOUT_META[kind][0] + '" preserve="1"><p:cSld name="' + LAYOUT_META[kind][1] + '">' + bgXml(L.bg) + tree(L.shapes.concat(layoutPh(kind, m)), m.theme, rels, 2, m) + '</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
  }
  // speaker notes: the notes master (a slide picture and a notes box) and one notes page
  function notesMasterXml() {
    return HEAD + '<p:notesMaster ' + NS + '><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="381000" y="685800"/><a:ext cx="6096000" cy="3429000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>' +
      '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="4343400"/><a:ext cx="5486400" cy="4114800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>' +
      '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/></p:notesMaster>';
  }
  function notesXml(text, rtl) {
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    return HEAD + '<p:notes ' + NS + '><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp>' +
      '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>' +
      String(text).split(/\n/).map(function (l) { return '<a:p><a:pPr algn="' + (rtl ? 'r' : 'l') + '" rtl="' + (rtl ? 1 : 0) + '"/><a:r><a:rPr lang="' + (rtl ? 'ar-SA' : 'en-US') + '" dirty="0"/><a:t>' + esc(l) + '</a:t></a:r></a:p>'; }).join('') +
      '</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>';
  }
  function rels(list) { return HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(function (r) { return '<Relationship Id="' + r[0] + '" Type="' + (r[1].indexOf('http') === 0 ? r[1] : RT + r[1]) + '" Target="' + r[2] + '"/>'; }).join('') + '</Relationships>'; }

  /* ---------- native charts ---------- */
  function cTx(sz, color, th, lang, bold, flat) {
    return '<c:txPr><a:bodyPr' + (flat ? ' rot="0" vert="horz" wrap="none"' : '') + '/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="' + sz + '" b="' + (bold ? 1 : 0) + '">' + solid(color) + '<a:latin typeface="' + th.font + '"/><a:cs typeface="' + th.fontCs + '"/></a:defRPr></a:pPr><a:endParaRPr lang="' + (lang === 'ar' ? 'ar-SA' : 'en-US') + '"/></a:p></c:txPr>';
  }
  function seriesColors(d, th) { if (d.palette) return d.series.map(function (s, i) { return th[d.palette[i % d.palette.length]]; }); return d.series.map(function (s, i) { return i === d.forecast ? tones(th).bad : d.series.length === 1 || i === d.actual ? th.chart2 : i === d.plan ? (d.time ? th.muted : th.bar2) : [th.bar2, th.chart2, th.warn, th.muted][i % 4]; }); }
  function chartScale(d) {
    var all = []; d.series.forEach(function (s) { s.values.forEach(function (v) { if (v !== null) all.push(v); }); });
    var mx = Math.max.apply(null, all), mn = Math.min.apply(null, all.concat([0])), line = d.type === 'line';
    var hbar = !line && d.dir === 'bar';
    if (d.min !== undefined && d.max !== undefined) return { max: d.max, min: d.min, rawMax: mx };
    if (d.min !== undefined) return { max: null, min: d.min, rawMax: mx };
    return { max: d.pct && mx <= 100 ? (line ? Math.min(100, Math.ceil((mx + 8) / 10) * 10) : hbar ? Math.min(100, Math.ceil(mx * 1.1 / 10) * 10) : 100) : null,
      min: line && d.pct ? Math.max(0, Math.floor((Math.min.apply(null, all) - 8) / 10) * 10) : (mn >= 0 ? 0 : null), rawMax: mx };
  }
  /** Data-label / axis format: thousands separators, and as many decimals (0–2) as the data has, so 6.2 stays 6.2 and 6200000 reads 6,200,000. */
  // Horizontal bars: LibreOffice ignores c:lblOffset, so the cached category label (not the workbook cell) starts with two figure spaces,
  // which keeps the label off the bars; PowerPoint uses lblOffset and refreshes the cache from the clean workbook after "Edit Data".
  var CAT_PAD = '\u2007\u2007';
  function numFmt(d) {
    var dec = 0; if (d.dec !== undefined) { var f0 = '#,##0' + (d.dec ? '.' + '0'.repeat(d.dec) : ''); return d.pct ? f0 + '"%"' : f0; } d.series.forEach(function (s) { s.values.forEach(function (v) { if (v === null || !isFinite(v)) return; var m = String(Math.round(v * 100) / 100).split('.')[1]; if (m) dec = Math.max(dec, m.length); }); });
    var f = '#,##0' + (dec ? '.' + '0'.repeat(Math.min(2, dec)) : '');
    return d.pct ? f + '"%"' : f;
  }
  function chartXml(c) {
    var d = c.data, th = c.theme, rtl = c.rtl, n = d.cats.length, line = d.type === 'line', horiz = !line && d.dir === 'bar';
    var cols = seriesColors(d, th), fmt = numFmt(d), sc = chartScale(d), axFmt = d.time ? (d.pct ? '0"%"' : '#,##0') : fmt;
    var cat = '<c:cat><c:strRef><c:f>Sheet1!$A$2:$A$' + (n + 1) + '</c:f><c:strCache><c:ptCount val="' + n + '"/>' + d.cats.map(function (t) { return horiz ? CAT_PAD + t : t; }).map(function (t, i) { return '<c:pt idx="' + i + '"><c:v>' + esc(t) + '</c:v></c:pt>'; }).join('') + '</c:strCache></c:strRef></c:cat>';
    var sers = d.series.map(function (s, i) {
      var col = String.fromCharCode(66 + i);
      var val = '<c:val><c:numRef><c:f>Sheet1!$' + col + '$2:$' + col + '$' + (n + 1) + '</c:f><c:numCache><c:formatCode>' + esc(fmt) + '</c:formatCode><c:ptCount val="' + n + '"/>' +
        s.values.map(function (v, k) { return v === null ? '' : '<c:pt idx="' + k + '"><c:v>' + v + '</c:v></c:pt>'; }).join('') + '</c:numCache></c:numRef></c:val>';
      var tx = '<c:tx><c:strRef><c:f>Sheet1!$' + col + '$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>' + esc(s.name) + '</c:v></c:pt></c:strCache></c:strRef></c:tx>';
      var showLbl = d.marks || d.ownLabels ? false : line ? (i === d.actual || d.series.length === 1) : true;
      var marks = (d.marks || []).filter(function (mk) { return mk.s === i; }).map(function (mk) { return '<c:dLbl><c:idx val="' + mk.i + '"/><c:numFmt formatCode="' + esc(fmt) + '" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' + cTx(d.small ? 1100 : 1300, i === d.forecast ? th.warn : i === d.plan ? th.muted : th.ink, th, c.lang, true) + '<c:dLblPos val="' + (mk.pos || (i === d.plan ? 'l' : 'r')) + '"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbl>'; }).join('');
      var dl = '<c:dLbls>' + marks + '<c:numFmt formatCode="' + esc(fmt) + '" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' + cTx(line ? 1300 : 1200, i === d.plan && !line ? th.muted : th.ink, th, c.lang, true) +
        (line ? '<c:dLblPos val="t"/>' : '<c:dLblPos val="outEnd"/>') + '<c:showLegendKey val="0"/><c:showVal val="' + (showLbl ? 1 : 0) + '"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>';
      var dashed = i === d.forecast || (i === d.plan && !d.time), many = n > 12;
      if (line) return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/>' + tx + '<c:spPr><a:ln w="' + (i === d.plan && d.time ? 22225 : dashed ? 28575 : (d.small ? 31750 : 41275)) + '" cap="rnd">' + solid(cols[i]) + (dashed ? '<a:prstDash val="' + (i === d.forecast ? 'sysDash' : 'dash') + '"/>' : '') + '<a:round/></a:ln></c:spPr>' +
        (many ? '<c:marker><c:symbol val="none"/></c:marker>' : '<c:marker><c:symbol val="circle"/><c:size val="' + (i === d.plan ? 5 : 8) + '"/><c:spPr>' + solid(cols[i]) + '<a:ln w="9525">' + solid(th.bg) + '</a:ln></c:spPr></c:marker>') + dl + cat + val + '<c:smooth val="0"/></c:ser>';
      return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/>' + tx + '<c:spPr>' + solid(cols[i]) + '<a:ln><a:noFill/></a:ln></c:spPr><c:invertIfNegative val="0"/>' + dl + cat + val + '</c:ser>';
    }).join('');
    var grid = '<c:majorGridlines><c:spPr><a:ln w="6350">' + solid(th.line) + '</a:ln></c:spPr></c:majorGridlines>';
    // right-to-left: categories run from the right (columns, lines) and horizontal bars grow from the right
    // time runs left to right in every language, so a rising line reads as growth; other categories follow the reading direction
    var catOrient = horiz ? 'maxMin' : (rtl && !d.time ? 'maxMin' : 'minMax'), valOrient = horiz && rtl ? 'maxMin' : 'minMax', valAtEnd = rtl && !horiz && d.time;
    var catAx = '<c:catAx><c:axId val="11"/><c:scaling><c:orientation val="' + catOrient + '"/></c:scaling><c:delete val="0"/><c:axPos val="' + (horiz ? (rtl ? 'r' : 'l') : 'b') + '"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="' + (d.layout ? 'none' : 'nextTo') + '"/>' +
      '<c:spPr><a:ln w="9525">' + solid(th.line) + '</a:ln></c:spPr>' + cTx(horiz ? 1400 : d.small ? 1050 : 1300, th.ink, th, c.lang, horiz, d.time) + '<c:crossAx val="22"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="' + (horiz ? 600 : 100) + '"/>' + (d.skip ? '<c:tickLblSkip val="' + d.skip + '"/><c:tickMarkSkip val="' + d.skip + '"/>' : '') + '<c:noMultiLvlLbl val="0"/></c:catAx>';
    var valAx = '<c:valAx><c:axId val="22"/><c:scaling><c:orientation val="' + valOrient + '"/>' + (sc.max !== null ? '<c:max val="' + sc.max + '"/>' : '') + (sc.min !== null ? '<c:min val="' + sc.min + '"/>' : '') + '</c:scaling><c:delete val="' + (horiz ? 1 : 0) + '"/><c:axPos val="' + (horiz ? 'b' : (rtl ? 'r' : 'l')) + '"/>' + (horiz ? '' : grid) +
      '<c:numFmt formatCode="' + esc(axFmt) + '" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>' + cTx(d.small ? 1000 : 1200, th.muted, th, c.lang) +
      '<c:crossAx val="11"/><c:crosses val="' + (valAtEnd ? 'max' : 'autoZero') + '"/><c:crossBetween val="between"/>' + (d.majorUnit ? '<c:majorUnit val="' + d.majorUnit + '"/>' : d.time && d.pct ? '<c:majorUnit val="' + (d.small ? 25 : 20) + '"/>' : '') + '</c:valAx>';
    var plot = line ? '<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + sers + '<c:marker val="1"/><c:axId val="11"/><c:axId val="22"/></c:lineChart>'
      : '<c:barChart><c:barDir val="' + (horiz ? 'bar' : 'col') + '"/><c:grouping val="clustered"/><c:varyColors val="0"/>' + sers + '<c:gapWidth val="' + (d.series.length > 1 ? 70 : 55) + '"/><c:overlap val="' + (d.series.length > 1 ? -8 : 0) + '"/><c:axId val="11"/><c:axId val="22"/></c:barChart>';
    var legend = d.series.length > 1 ? '<c:legend><c:legendPos val="t"/><c:overlay val="0"/>' + cTx(d.small ? 1100 : 1400, th.ink, th, c.lang) + '</c:legend>' : '';
    return HEAD + '<c:chartSpace xmlns:c="' + NS_C + '" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<c:date1904 val="0"/><c:lang val="' + (c.lang === 'ar' ? 'ar-SA' : 'en-US') + '"/><c:roundedCorners val="0"/><c:chart><c:autoTitleDeleted val="1"/><c:plotArea>' + (d.layout ? '<c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="' + d.layout.x + '"/><c:y val="' + d.layout.y + '"/><c:w val="' + d.layout.w + '"/><c:h val="' + d.layout.h + '"/></c:manualLayout></c:layout>' : '<c:layout/>') + plot + catAx + valAx +
      '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>' + legend + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
      '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' + cTx(1300, th.ink, th, c.lang) + '<c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData></c:chartSpace>';
  }
  /** The chart's data as a small .xlsx (inline strings), so "Edit Data" in PowerPoint opens the numbers. */
  function workbook(d, JSZip) {
    var z = new JSZip(), rowsX = [], all = [[d.catHead || ''].concat(d.series.map(function (s) { return s.name; }))];
    d.cats.forEach(function (c, i) { all.push([c].concat(d.series.map(function (s) { return s.values[i]; }))); });
    all.forEach(function (r, ri) {
      rowsX.push('<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
        var ref = String.fromCharCode(65 + ci) + (ri + 1);
        if (typeof v === 'number') return '<c r="' + ref + '"><v>' + v + '</v></c>';
        if (v === null || v === undefined) return '';
        return '<c r="' + ref + '" t="inlineStr"><is><t>' + esc(v) + '</t></is></c>';
      }).join('') + '</row>');
    });
    z.file('[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    z.file('_rels/.rels', rels([['rId1', 'officeDocument', 'xl/workbook.xml']]));
    z.file('xl/workbook.xml', HEAD + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>');
    z.file('xl/_rels/workbook.xml.rels', rels([['rId1', 'worksheet', 'worksheets/sheet1.xml'], ['rId2', 'styles', 'styles.xml']]));
    z.file('xl/styles.xml', HEAD + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    z.file('xl/worksheets/sheet1.xml', HEAD + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"' + (/[\u0600-\u06FF]/.test(JSON.stringify(all)) ? ' rightToLeft="1"' : '') + '/></sheetViews><sheetData>' + rowsX.join('') + '</sheetData></worksheet>');
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  /** Image type and pixel size read from the file's own header (PNG or JPEG). */
  function imageInfo(b) {
    if (!b || b.length < 24) return null;
    if (b[0] === 0x89 && b[1] === 0x50) return { ext: 'png', w: (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, h: (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0 };
    if (b[0] === 0xFF && b[1] === 0xD8) {
      var i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xFF) { i++; continue; }
        var mk = b[i + 1], len = b[i + 2] << 8 | b[i + 3];
        if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) return { ext: 'jpeg', h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8] };
        i += 2 + len;
      }
      return { ext: 'jpeg', w: 0, h: 0 };
    }
    return null;
  }

  /** Writes the model into a JSZip instance and returns it (call .generateAsync on it). */
  function toZip(m, JSZip, opts) {
    opts = opts || {};
    var zip = new JSZip(), th = m.theme, n = m.slides.length, LK = ['title', 'obj', 'titleOnly', 'secHead'];
    var used = {}, exts = {}, mediaName = {}, k2 = 0;
    function scan(shapes) { shapes.forEach(function (s) { if (s.t === 'img' && m.media[s.ref] && m.media[s.ref].bytes) used[s.ref] = 1; }); }
    Object.keys(m.layouts).forEach(function (k) { scan(m.layouts[k].shapes); });
    m.slides.forEach(function (s) { scan(s.shapes); });
    Object.keys(used).forEach(function (ref) {
      var md = m.media[ref], ext = (imageInfo(md.bytes) || {}).ext || (md.ext === 'jpg' ? 'jpeg' : md.ext || 'png');
      mediaName[ref] = ref === 'logo' ? 'logo.' + ext : 'image' + (++k2) + '.' + ext; exts[ext] = 1;
      zip.file('ppt/media/' + mediaName[ref], md.bytes);
    });
    var charts = []; m.slides.forEach(function (s) { s.shapes.forEach(function (sh) { if (sh.t === 'chart') charts.push(sh); }); });
    var ct = '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      Object.keys(exts).map(function (e) { return '<Default Extension="' + e + '" ContentType="image/' + e + '"/>'; }).join('') +
      (charts.length ? '<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>' : '') +
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
      LK.map(function (k, i) { return '<Override PartName="/ppt/slideLayouts/slideLayout' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>'; }).join('') +
      m.slides.map(function (s, i) { return '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>'; }).join('') +
      charts.map(function (c) { return '<Override PartName="/ppt/charts/chart' + c.idx + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>'; }).join('') +
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      (m.slides.some(function (s) { return !!s.speaker; }) ? '<Override PartName="/ppt/theme/theme2.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>' + m.slides.map(function (s, i) { return s.speaker ? '<Override PartName="/ppt/notesSlides/notesSlide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>' : ''; }).join('') : '') +
      '<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>' +
      '<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>' +
      '<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>';
    zip.file('[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + ct + '</Types>');
    zip.file('_rels/.rels', rels([['rId1', 'officeDocument', 'ppt/presentation.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], ['rId3', 'extended-properties', 'docProps/app.xml']]));
    var now = (opts.now || opts.date || new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');
    zip.file('docProps/core.xml', HEAD + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc(m.title || '') + '</dc:title><dc:creator>' + esc(m.company || 'DASHIO') + '</dc:creator><cp:lastModifiedBy>DASHIO Deck Builder</cp:lastModifiedBy><cp:revision>1</cp:revision>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>');
    zip.file('docProps/app.xml', HEAD + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><TotalTime>0</TotalTime><Application>DASHIO Deck Builder</Application><PresentationFormat>Widescreen</PresentationFormat><Slides>' + n + '</Slides><Notes>0</Notes><HiddenSlides>0</HiddenSlides><ScaleCrop>false</ScaleCrop><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion></Properties>');
    var pr = [['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml']], hasNotes = m.slides.some(function (s) { return !!s.speaker; });
    m.slides.forEach(function (s, i) { pr.push(['rId' + (i + 2), 'slide', 'slides/slide' + (i + 1) + '.xml']); });
    var k = n + 2;
    pr.push(['rId' + k++, 'presProps', 'presProps.xml'], ['rId' + k++, 'viewProps', 'viewProps.xml'], ['rId' + k++, 'theme', 'theme/theme1.xml'], ['rId' + k++, 'tableStyles', 'tableStyles.xml']);
    var nmId = hasNotes ? 'rId' + k++ : null; if (nmId) pr.push([nmId, 'notesMaster', 'notesMasters/notesMaster1.xml']);
    zip.file('ppt/_rels/presentation.xml.rels', rels(pr));
    var rtl = m.dir === 'rtl';
    zip.file('ppt/presentation.xml', HEAD + '<p:presentation ' + NS + ' saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' + (nmId ? '<p:notesMasterIdLst><p:notesMasterId r:id="' + nmId + '"/></p:notesMasterIdLst>' : '') + '<p:sldIdLst>' +
      m.slides.map(function (s, i) { return '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 2) + '"/>'; }).join('') + '</p:sldIdLst><p:sldSz cx="' + emu(W) + '" cy="' + emu(H) + '"/><p:notesSz cx="6858000" cy="9144000"/>' +
      '<p:defaultTextStyle><a:defPPr><a:defRPr lang="' + (rtl ? 'ar-SA' : 'en-US') + '"/></a:defPPr>' + lvl('lvl1pPr', { algn: rtl ? 'r' : 'l', rtl: rtl, sz: 1800, color: th.ink }, th) + '</p:defaultTextStyle></p:presentation>');
    zip.file('ppt/presProps.xml', HEAD + '<p:presentationPr ' + NS + '/>');
    zip.file('ppt/viewProps.xml', HEAD + '<p:viewPr ' + NS + '><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>');
    zip.file('ppt/tableStyles.xml', HEAD + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>');
    zip.file('ppt/theme/theme1.xml', themeXml(th));
    zip.file('ppt/slideMasters/slideMaster1.xml', masterXml(m));
    zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels(LK.map(function (kk, i) { return ['rId' + (i + 1), 'slideLayout', '../slideLayouts/slideLayout' + (i + 1) + '.xml']; }).concat([['rId5', 'theme', '../theme/theme1.xml']])));
    function mediaRels(shapes, list, map) {
      shapes.forEach(function (s) { if (s.t === 'img' && mediaName[s.ref] && !map[s.ref]) { var id = 'rId' + (list.length + 1); map[s.ref] = id; list.push([id, 'image', '../media/' + mediaName[s.ref]]); } });
    }
    LK.forEach(function (kk, i) {
      var lr = [['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']], map = {};
      var shapes = m.layouts[kk].shapes.filter(function (x) { return x.t !== 'img' || mediaName[x.ref]; });
      mediaRels(shapes, lr, map);
      zip.file('ppt/slideLayouts/slideLayout' + (i + 1) + '.xml', layoutXml(kk, { layouts: (function () { var o = {}; o[kk] = { bg: m.layouts[kk].bg, shapes: shapes }; return o; })(), theme: th, dir: m.dir, lang: m.lang, logo: m.logo }, map));
      zip.file('ppt/slideLayouts/_rels/slideLayout' + (i + 1) + '.xml.rels', rels(lr));
    });
    m.slides.forEach(function (s, i) {
      var sr = [['rId1', 'slideLayout', '../slideLayouts/slideLayout' + (LK.indexOf(s.layout) + 1) + '.xml']], map = {};
      var shapes = s.shapes.filter(function (x) { return x.t !== 'img' || mediaName[x.ref]; }); // a missing picture is dropped, never left pointing at nothing
      mediaRels(shapes, sr, map);
      shapes.forEach(function (x) { if (x.t === 'chart') { var id = 'rId' + (sr.length + 1); map['chart' + x.idx] = id; sr.push([id, 'chart', '../charts/chart' + x.idx + '.xml']); } });
      zip.file('ppt/slides/slide' + (i + 1) + '.xml', HEAD + '<p:sld ' + NS + '><p:cSld>' + tree(shapes, th, map, 2, m) + '</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
      if (s.speaker) { sr.push(['rId' + (sr.length + 1), 'notesSlide', '../notesSlides/notesSlide' + (i + 1) + '.xml']);
        zip.file('ppt/notesSlides/notesSlide' + (i + 1) + '.xml', notesXml(s.speaker, rtl));
        zip.file('ppt/notesSlides/_rels/notesSlide' + (i + 1) + '.xml.rels', rels([['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'], ['rId2', 'slide', '../slides/slide' + (i + 1) + '.xml']])); }
      zip.file('ppt/slides/_rels/slide' + (i + 1) + '.xml.rels', rels(sr));
    });
    if (hasNotes) { zip.file('ppt/notesMasters/notesMaster1.xml', notesMasterXml()); zip.file('ppt/notesMasters/_rels/notesMaster1.xml.rels', rels([['rId1', 'theme', '../theme/theme2.xml']])); zip.file('ppt/theme/theme2.xml', themeXml(th)); }
    charts.forEach(function (c) {
      var spec = m.charts.find(function (x) { return x.idx === c.idx; });
      zip.file('ppt/charts/chart' + c.idx + '.xml', chartXml(spec));
      zip.file('ppt/charts/_rels/chart' + c.idx + '.xml.rels', rels([['rId1', 'package', '../embeddings/Microsoft_Excel_Worksheet' + c.idx + '.xlsx']]));
      zip.file('ppt/embeddings/Microsoft_Excel_Worksheet' + c.idx + '.xlsx', workbook(spec.data, JSZip), { binary: true });
    });
    return zip;
  }

  /* ---------- HTML preview (same shapes) ---------- */
  function hx(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')'; }
  function hesc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function chartSvg(spec, w, h, k) {
    var d = spec.data, th = spec.theme, rtl = spec.rtl, n = d.cats.length, line = d.type === 'line', horiz = !line && d.dir === 'bar';
    var sc = chartScale(d), mx = sc.max !== null ? sc.max : sc.rawMax * 1.15 || 1, mn = sc.min || 0, cols = seriesColors(d, th);
    // round axis steps (1, 2 or 5 times a power of ten), as the deck's chart shows, never «131.8»
    var tick = d.majorUnit || (d.time && d.pct ? (d.small ? 25 : 20) : 0) || (function () { var r = (mx - mn) / 4, p10 = Math.pow(10, Math.floor(Math.log10(r || 1))), q = r / p10; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p10; })();
    var g0 = Math.ceil(mn / tick - 1e-9) * tick;
    if (sc.max === null) mx = g0 + Math.ceil((mx - g0) / tick) * tick;
    var nT = Math.max(0, Math.round((mx - g0) / tick));
    var top = (d.series.length > 1 ? 34 : 12) * k, bot = 34 * k, pad = 44 * k, fs = 12 * k, o = [], fmt = function (v) { return (Math.round(v * 10) / 10) + (d.pct ? '%' : ''); };
    var anchor = function (start) { return start === rtl ? 'end' : 'start'; };
    if (d.series.length > 1) d.series.forEach(function (s, i) { var lx = rtl ? w - pad - i * 180 * k : pad + i * 180 * k; o.push('<rect x="' + (rtl ? lx - 12 * k : lx) + '" y="' + 6 * k + '" width="' + 12 * k + '" height="' + 12 * k + '" fill="' + hx(cols[i]) + '"/><text x="' + (rtl ? lx - 18 * k : lx + 18 * k) + '" y="' + 17 * k + '" font-size="' + fs + '" fill="' + hx(th.ink) + '" text-anchor="' + (rtl ? 'end' : 'start') + '">' + hesc(s.name) + '</text>'); });
    if (horiz) {
      var lw = 170 * k, pw = w - lw - 50 * k, rowH = (h - top) / n, bh = rowH * 0.55;
      d.cats.forEach(function (c, i) {
        var y = top + i * rowH, v = d.series[0].values[i] || 0, bw = pw * v / mx, x0 = rtl ? w - lw - bw : lw;
        o.push('<text x="' + (rtl ? w - 4 : lw - 8 * k) + '" y="' + (y + rowH / 2 + fs / 3) + '" font-size="' + fs * 1.1 + '" font-weight="700" fill="' + hx(th.ink) + '" text-anchor="end">' + hesc(c) + '</text>');
        o.push('<rect x="' + x0 + '" y="' + (y + (rowH - bh) / 2) + '" width="' + bw + '" height="' + bh + '" fill="' + hx(cols[0]) + '"/>');
        o.push('<text x="' + (rtl ? x0 - 6 * k : x0 + bw + 6 * k) + '" y="' + (y + rowH / 2 + fs / 3) + '" font-size="' + fs + '" font-weight="700" fill="' + hx(th.ink) + '" text-anchor="' + (rtl ? 'end' : 'start') + '">' + fmt(v) + '</text>');
      });
    } else {
      var ph = h - top - bot, step = (w - pad * 2) / n, X = function (i) { var x = pad + step * (i + 0.5); return rtl ? w - x : x; }, Y = function (v) { return top + ph * (1 - (v - mn) / (mx - mn)); };
      // a chart placed by hand (the time charts): the preview draws the plot where the deck does, so the labels set as text line up
      var LL = d.layout; if (LL && d.time) { top = h * LL.y; ph = h * LL.h; pad = w * LL.x; step = w * LL.w / n; X = function (i) { return pad + step * (i + 0.5); }; bot = h - top - ph; };
      var plotR = LL && d.time ? pad + step * n : w - pad;
      for (var g = -1; g <= nT; g++) { var gv = g < 0 ? mn : g0 + tick * g; if (g >= 0 && gv - mn < tick * 0.4) continue; o.push('<line x1="' + pad + '" x2="' + plotR + '" y1="' + Y(gv) + '" y2="' + Y(gv) + '" stroke="' + hx(th.line) + '" stroke-width="1"/><text x="' + (rtl ? plotR + 4 * k : pad - 4 * k) + '" y="' + (Y(gv) + fs / 3) + '" font-size="' + fs * 0.9 + '" fill="' + hx(th.muted) + '" text-anchor="' + anchor(false) + '">' + fmt(gv) + '</text>'); }
      // the hand-placed time charts set their month labels as text shapes of their own
      if (!(LL && d.time)) d.cats.forEach(function (c, i) { o.push('<text x="' + X(i) + '" y="' + (h - bot + fs * 1.4) + '" font-size="' + fs + '" fill="' + hx(th.ink) + '" text-anchor="middle">' + hesc(c) + '</text>'); });
      d.series.forEach(function (s, si) {
        if (line) {
          var pts = s.values.map(function (v, i) { return v === null ? null : X(i) + ',' + Y(v); }).filter(Boolean).join(' ');
          o.push('<polyline points="' + pts + '" fill="none" stroke="' + hx(cols[si]) + '" stroke-width="' + (si === d.plan ? 2.2 : 3) * k + '"' + (si === d.plan ? ' stroke-dasharray="' + 6 * k + ' ' + 4 * k + '"' : '') + '/>');
          s.values.forEach(function (v, i) { if (v === null) return; o.push('<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="' + (si === d.plan ? 2.5 : 4) * k + '" fill="' + hx(cols[si]) + '"/>'); // the deck labels only the points it marks (the earned-value chart: the last planned and earned values), so the preview does the same, on the same side
            var mk = d.marks ? d.marks.find(function (q) { return q.s === si && q.i === i; }) : null;
            if (d.marks ? mk : (si === d.actual || d.series.length === 1)) { var pos = mk ? mk.pos || (si === d.plan ? 'l' : 'r') : 't', lx2 = X(i) + (pos === 'r' ? 8 * k : pos === 'l' ? -8 * k : 0), ly2 = Y(v) + (pos === 'b' ? fs * 1.25 : pos === 't' ? -8 * k : fs / 3);
              o.push('<text x="' + lx2 + '" y="' + ly2 + '" font-size="' + fs + '" font-weight="700" fill="' + hx(si === d.plan ? th.muted : th.ink) + '" text-anchor="' + (pos === 'r' ? 'start' : pos === 'l' ? 'end' : 'middle') + '">' + fmt(v) + '</text>'); } });
        } else {
          var m2 = d.series.length, bw2 = step * 0.7 / m2;
          if (LL && d.time) { var gw2 = (m2 > 1 ? 70 : 55) / 100, ov2 = (m2 > 1 ? -8 : 0) / 100, bwE = step / (m2 - (m2 - 1) * ov2 + gw2), clE = bwE * (m2 - (m2 - 1) * ov2);
            s.values.forEach(function (v, i) { if (v === null) return; var x = X(i) - clE / 2 + si * bwE * (1 - ov2); o.push('<rect x="' + x + '" y="' + Y(Math.max(v, mn)) + '" width="' + bwE + '" height="' + Math.abs(Y(mn) - Y(v)) + '" fill="' + hx(cols[si]) + '"/>' + (d.ownLabels ? '' : '<text x="' + (x + bwE / 2) + '" y="' + (Y(v) - 4 * k) + '" font-size="' + fs * 0.85 + '" font-weight="700" fill="' + hx(th.ink) + '" text-anchor="middle">' + fmt(v) + '</text>')); });
            return; }
          s.values.forEach(function (v, i) { if (v === null) return; var x = X(i) + (si - (m2 - 1) / 2) * bw2 * (rtl ? -1 : 1) - bw2 / 2; o.push('<rect x="' + x + '" y="' + Y(v) + '" width="' + bw2 * 0.92 + '" height="' + (Y(mn) - Y(v)) + '" fill="' + hx(cols[si]) + '"/><text x="' + (x + bw2 / 2) + '" y="' + (Y(v) - 4 * k) + '" font-size="' + fs * 0.85 + '" font-weight="700" fill="' + hx(th.ink) + '" text-anchor="middle">' + fmt(v) + '</text>'); });
        }
      });
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="position:absolute;inset:0;font-family:Arial,sans-serif">' + o.join('') + '</svg>';
  }
  function shapeHtml(s, k, m) {
    var st = 'position:absolute;left:' + (s.x * k).toFixed(2) + 'px;top:' + (s.y * k).toFixed(2) + 'px;width:' + (s.w * k).toFixed(2) + 'px;height:' + (s.h * k).toFixed(2) + 'px;';
    if (s.rot) st += 'transform:rotate(' + s.rot + 'deg);';
    if (s.t === 'img') { var md = m.media[s.ref]; return md && md.dataUrl ? '<img alt="" src="' + hesc(md.dataUrl) + '" style="' + st + 'object-fit:' + (s.ref === 'logo' ? 'contain' : 'cover') + '">' : ''; }
    if (s.t === 'chart') { var spec = m.charts.find(function (c) { return c.idx === s.idx; }); return '<div style="' + st + '">' + (spec ? chartSvg(spec, s.w * k, s.h * k, k) : '') + '</div>'; }
    if (s.t === 'table') {
      var rows = s.cells.map(function (r) { return '<tr>' + r.map(function (c, ci) { return '<td style="width:' + (s.widths[ci] * k).toFixed(1) + 'px;height:' + (s.rowH * k).toFixed(1) + 'px;background:' + hx(c.fill) + ';color:' + hx(c.color) + ';font-weight:' + (c.bold ? 700 : 400) + ';font-size:' + (c.size * k).toFixed(2) + 'px;text-align:' + ({ l: 'left', r: 'right', ctr: 'center' }[c.align]) + ';border:1px solid ' + hx(s.line) + ';padding:0 ' + (10 * k).toFixed(1) + 'px">' + hesc(c.text) + '</td>'; }).join('') + '</tr>'; }).join('');
      return '<table style="' + st + 'border-collapse:collapse;table-layout:fixed" dir="' + (m.dir === 'rtl' ? 'rtl' : 'ltr') + '">' + rows + '</table>';
    }
    if (s.t === 'poly') {
      var d = s.paths.map(function (pp) { return 'M' + pp.map(function (q) { return (q[0] * k).toFixed(1) + ' ' + (q[1] * k).toFixed(1); }).join(' L') + (s.open ? '' : ' Z'); }).join(' ');
      return '<svg style="' + st + 'overflow:visible' + (s.flip ? ';transform:scaleX(-1)' : '') + '" viewBox="0 0 ' + (s.w * k).toFixed(1) + ' ' + (s.h * k).toFixed(1) + '"><path d="' + d + '" fill="' + (s.fill && !s.open ? hx(s.fill, s.alpha) : 'none') + '"' + (s.line ? ' stroke="' + hx(s.line.color, s.line.alpha) + '" stroke-width="' + (s.line.w * k).toFixed(2) + '"' : '') + '/></svg>';
    }
    if (s.grad) return '<i style="' + st + 'background:linear-gradient(' + (s.ang === undefined ? 180 : (s.flip ? 270 : 90) - s.ang) + 'deg,' + s.grad.map(function (g) { return hx(g[1], g[2]) + ' ' + Math.round(g[0] * 100) + '%'; }).join(',') + ')"></i>';
    if (s.t !== 'text' || s.fill) {
      var bgc = 'background:' + hx(s.fill, s.alpha) + ';';
      var rad = s.t === 'ellipse' ? 'border-radius:50%;' : s.radius ? 'border-radius:' + (Math.min(s.w, s.h) * k * s.radius / 100000).toFixed(1) + 'px;' : '';
      var ln = s.line ? 'box-shadow:inset 0 0 0 ' + (s.line.w * k).toFixed(2) + 'px ' + hx(s.line.color) + ';' : '';
      if (s.t !== 'text') return '<i style="' + st + bgc + rad + ln + '"></i>';
      st += bgc + rad;
    }
    st += 'display:flex;flex-direction:column;justify-content:' + ({ t: 'flex-start', ctr: 'center', b: 'flex-end' }[s.anchor]) + ';overflow:hidden;' + (s.inset ? 'padding:0 ' + (s.inset * k).toFixed(1) + 'px;box-sizing:border-box;' : '');
    var ps = s.paras.map(function (p) {
      var sz = p.runs[0] ? p.runs[0].size : 12;
      var ps2 = 'margin:' + (p.spcBef * k).toFixed(2) + 'px 0 0;line-height:' + (1.2 * p.lnSp / 100).toFixed(3) + ';text-align:' + ({ l: 'left', r: 'right', ctr: 'center' }[p.align]) + ';position:relative;' + (p.bullet ? 'padding-inline-start:' + (p.indent * k).toFixed(2) + 'px;' : '');
      var bu = p.bullet ? '<span style="position:absolute;inset-inline-start:0;color:' + hx(p.bullet.color) + ';font-size:' + (p.bullet.char === '■' ? '0.6em;top:0.4em' : '1em') + '">' + hesc(p.bullet.char) + '</span>' : '';
      var rs = p.runs.map(function (r) { return '<span style="font-size:' + (r.size * k).toFixed(2) + 'px;font-weight:' + (r.bold ? 700 : 400) + ';color:' + hx(r.color, r.alpha) + '">' + hesc(p.rtl ? pctLtr(r.text) : r.text) + '</span>'; }).join('');
      return '<div dir="' + (p.rtl ? 'rtl' : 'ltr') + '" style="' + ps2 + 'font-size:' + (sz * k).toFixed(2) + 'px">' + bu + rs + '</div>';
    }).join('');
    return '<div class="tx" style="' + st + '">' + ps + '</div>';
  }
  /** HTML for slide i at a width of px pixels. */
  function toHtml(m, i, px) {
    var s = m.slides[i], L = m.layouts[s.layout], k = px / W;
    var inner = L.shapes.map(function (x) { return shapeHtml(x, k, m); }).join('') + s.shapes.map(function (x) { return shapeHtml(x, k, m); }).join('');
    return '<div class="slide" style="position:relative;width:' + px + 'px;height:' + (px * H / W).toFixed(1) + 'px;overflow:hidden;background:' + hx(L.bg) + ';font-family:Arial,\'Plex\',sans-serif" dir="ltr">' + inner + '</div>';
  }

  return { THEMES: THEMES, layout: layout, toZip: toZip, toHtml: toHtml, fit: fit, lines: lines, textW: textW, W: W, H: H,
    analyzeLogo: analyzeLogo, brandTheme: brandTheme, logoPlate: logoPlate, contrast: contrast, imageInfo: imageInfo, chartXml: chartXml,
    MIME: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
});
