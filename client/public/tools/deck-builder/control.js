/* DASHIO Deck Builder — project-controls reader (pure, rule-based, no network).
   Recognises a project-control workbook (any of: project data, disciplines with weights, S-curve, earned value,
   cash, milestones, risks, change orders, recovery options) by its column headings, in Arabic or English,
   and works out ONE consistent set of figures from it: weighted progress, SPI, CPI, EAC, delay days,
   exposure, risk scores. It also checks the file against itself and reports where its numbers disagree,
   so a deck never shows 64% overall next to disciplines that average 33%.
   Node: const DeckControl = require('./control.js');  Browser: window.DeckControl */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DeckControl = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var DIG = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  function lat(s) { return String(s === null || s === undefined ? '' : s).replace(/[٠-٩]/g, function (d) { return DIG[d]; }); }
  function clean(s) { return lat(s).replace(/\s+/g, ' ').trim(); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = lat(v).replace(/[,٬\s]/g, '').replace('٫', '.').replace(/[%٪]/g, '').replace(/(SAR|ر\.?س|ريال)/gi, '').replace(/^([-−]?\d*\.?\d+)(m|M|مليون)$/, '$1');
    if (!/^[-−]?\d*\.?\d+$/.test(s)) return null;
    return parseFloat(s.replace('−', '-'));
  }
  var MON = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  var MON_IDX = {}; MON.ar.forEach(function (m, i) { MON_IDX[m] = i; }); MON.en.forEach(function (m, i) { MON_IDX[m.toLowerCase()] = i; MON_IDX[m.slice(0, 3).toLowerCase()] = i; });
  MON_IDX['ابريل'] = 3; MON_IDX['إبريل'] = 3; MON_IDX['اغسطس'] = 7; MON_IDX['اكتوبر'] = 9;
  /** A date cell: Excel serial, ISO text, «30 نوفمبر 2027», «Nov 2027» (→ last day). */
  function dateOf(v) {
    if (v instanceof Date) return isNaN(v) ? null : new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
    if (typeof v === 'number' && v > 30000 && v < 70000) return new Date(Math.round((v - 25569) * 864e5));
    var s = clean(v); if (!s) return null;
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    // a month alone («06/2025», «2026-09»): its last day, as «Nov 2027» below
    m = s.match(/^(\d{1,2})[\/.-](\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return new Date(Date.UTC(+m[2], +m[1], 0));
    m = s.match(/^(\d{4})[\/.-](\d{1,2})$/); if (m && +m[2] >= 1 && +m[2] <= 12) return new Date(Date.UTC(+m[1], +m[2], 0));
    m = s.match(/^(?:(\d{1,2})\s+)?([\u0600-\u06FFA-Za-z]+)\.?\s+(\d{4})$/);
    if (m && MON_IDX[m[2].toLowerCase()] !== undefined) { var mi = MON_IDX[m[2].toLowerCase()]; return m[1] ? new Date(Date.UTC(+m[3], mi, +m[1])) : new Date(Date.UTC(+m[3], mi + 1, 0)); }
    return null;
  }
  function fmtDate(d, lang, monthOnly) { if (!d) return ''; var M = MON[lang === 'en' ? 'en' : 'ar'][d.getUTCMonth()]; return monthOnly ? M + ' ' + d.getUTCFullYear() : (lang === 'en' ? d.getUTCDate() + ' ' + M.slice(0, 3) + ' ' + d.getUTCFullYear() : d.getUTCDate() + ' ' + M + ' ' + d.getUTCFullYear()); }
  function days(a, b) { return Math.round((b - a) / 864e5); }
  // figures are kept at full precision through every sum and difference; they are rounded once, where they are shown (f1, fm).
  // r1 is kept as a name so the arithmetic reads the same, and no longer rounds.
  function r1(v) { return v; }
  // an amount in millions in words of scale: 30,000 → «30 مليار ريال» / «SAR 30 billion»
  function scaleN(v) { return v.toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function scaleAr(m) { var a = Math.abs(m); return a >= 1000 ? scaleN(Math.round(m / 100) / 10) + ' مليار ريال' : a >= 1 ? scaleN(Math.round(m * 10) / 10) + ' مليون ريال' : a >= 0.001 ? scaleN(Math.round(m * 10000) / 10) + ' ألف ريال' : Math.round(m * 1e6).toLocaleString('en-US') + ' ريال'; }
  function scaleEn(m) { var a = Math.abs(m); return a >= 1000 ? 'SAR ' + scaleN(Math.round(m / 100) / 10) + ' billion' : a >= 1 ? 'SAR ' + scaleN(Math.round(m * 10) / 10) + ' million' : a >= 0.001 ? 'SAR ' + scaleN(Math.round(m * 10000) / 10) + ' thousand' : 'SAR ' + Math.round(m * 1e6).toLocaleString('en-US'); }
  function r2(v) { return Math.round(v * 100) / 100; }
  // money in millions as shown: an amount under 0.1 million is shown in thousands so it never reads «0.0 مليون»
  // every money figure printed, with its exact value, while a test listens (one form per figure in the whole deck)
  var PLOG = null; function lg(v, s) { if (PLOG) PLOG.push([v, s]); return s; }
  // one form per figure in the whole deck: while the slides are written, the first format a value is printed in (or its family's format,
  // set before any slide) is the one every later print of that value uses, the sources slide included
  // One form per figure in the whole deck, two passes. The first writes the slides only to learn every money line's figures (each
  // moneyFmt call is one line, or one slide's set); lines that share a figure join, and each joined set gets one format picked from all
  // its figures. The second writes the slides with that format, so a figure reads the same on every slide and a line stays in one unit.
  var REG = null, LEARN = null, rk = function (v) { return Math.round(Math.abs(v) * 1e6); };
  function live(v) { return v !== null && v !== undefined && isFinite(v) && Math.round(Math.abs(v) * 1000) > 0; }
  function dFmt(v) { return v !== 0 && Math.abs(v) < 1 ? { k: true, dec: 0, u: 1000 } : { k: false, dec: 1, u: 10 }; }
  function moneyFmt(vals) {
    if (LEARN) LEARN.push(vals.filter(live));
    else if (REG) for (var i = 0; i < vals.length; i++) if (live(vals[i]) && REG[rk(vals[i])]) return REG[rk(vals[i])];
    return fmt0(vals);
  }
  function learnDone() {
    var up = {}, find = function (x) { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
    LEARN.forEach(function (l) { l.forEach(function (v) { var k = rk(v); if (up[k] === undefined) up[k] = k; up[find(k)] = find(rk(l[0])); }); });
    var all = {}; LEARN.forEach(function (l) { l.forEach(function (v) { var r = find(rk(v)); (all[r] = all[r] || []).push(v); }); });
    var F = {}; Object.keys(all).forEach(function (r) { F[r] = fmt0(all[r]); });
    REG = {}; Object.keys(up).forEach(function (k) { REG[k] = F[find(k)]; }); LEARN = null;
  }
  function fmtOf(v, F) { return REG && isFinite(v) && REG[rk(v)] ? REG[rk(v)] : F || dFmt(v); }
  function family(vals) { return moneyFmt(vals); }
  function fM(v) { var F = fmtOf(v); return lg(v, fNum(v, F) + (F.k ? ' ألف' : ' مليون')); }
  function fMe(v) { var F = fmtOf(v); return lg(v, fNum(v, F) + (F.k ? 'k' : ' m')); }
  function f1(v) { return (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 1 : 0, maximumFractionDigits: 1 }); }
  /** One money format for a line of figures (all in millions): unit and precision from the smallest of them, so every figure of the line
   *  prints alike and none is rounded coarser than the smallest needs. All under a million: thousands. Smallest a million or more: 0.1 m.
   *  Smallest from 0.1 m: 0.01 m. Smaller: thousands. Each figure is rounded once from its exact value and never feeds another. */
  function fmt0(vals) {
    var a = vals.filter(function (v) { return v !== null && v !== undefined && isFinite(v) && Math.round(Math.abs(v) * 1000) > 0; }).map(Math.abs);
    var mn = a.length ? Math.min.apply(null, a) : 1, mx = a.length ? Math.max.apply(null, a) : 1, k = mx < 1 || mn < 0.1, dec = k ? 0 : mn >= 1 ? 1 : 2;
    return { k: k, dec: dec, u: k ? 1000 : Math.pow(10, dec) };
  }
  // the signed count of the format's last digit, and the figure as printed (no sign; the words carry the direction)
  function fI(v, F) { return (v < 0 ? -1 : 1) * Math.round(Math.round(Math.abs(v) * 1e6) / 1e6 * F.u); } // float noise (8.849999…) cleared first, as the chart's values are
  function fNum(v, F) { var i0 = fI(v, F), i = Math.abs(i0), sg = i0 < 0 ? '-' : ''; return sg + (F.k ? i.toLocaleString('en-US') : (i / F.u).toLocaleString('en-US', { minimumFractionDigits: F.dec, maximumFractionDigits: F.dec })); }
  function fA(v, F, lang) { F = fmtOf(v, F); return lg(v, lang !== 'en' ? fNum(v, F) + (F.k ? ' ألف' : ' مليون') : 'SAR ' + fNum(v, F) + (F.k ? 'k' : ' m')); }
  /** The one cash definition: g = out − collected (out = cost, or certified with no cost column). Positive is a gap,
   *  negative a surplus; both are printed as a positive amount with a label that names the direction and the formula. F: the slide's money format. */
  function cashWords(out, recv, hasCost, lang, F) {
    var ar = lang !== 'en', g = out - recv;
    if (Math.round(Math.abs(g) * 1000) === 0) g = 0;
    F = F || moneyFmt([g]);
    var kind = g > 0 ? 'gap' : g < 0 ? 'surplus' : 'none', a = Math.abs(g), k = F.k;
    var num = kind === 'none' ? '0' : fNum(a, F);
    var amt = kind === 'none' ? (ar ? 'صفر' : '0') : fA(a, F, lang);
    var unit = ar ? (k && kind !== 'none' ? 'ألف ر.س ' : 'مليون ر.س ') : (k && kind !== 'none' ? 'SAR k ' : 'SAR m ');
    var label = hasCost === 'net'
      ? (kind === 'gap' ? (ar ? unit + 'لم تُحصَّل من الصافي المستحق (الصافي − المحصّل)' : unit + 'still owed of the net payable (net − collected)') : kind === 'surplus' ? (ar ? unit + 'حُصّلت فوق الصافي المستحق (المحصّل − الصافي)' : unit + 'collected above the net payable (collected − net)') : (ar ? 'حُصّل الصافي المستحق كله' : 'All the net payable is collected'))
      : hasCost
      ? (kind === 'gap' ? (ar ? unit + 'فجوة نقدية (التكلفة − المحصّل)' : unit + 'cash gap (cost − collected)') : kind === 'surplus' ? (ar ? unit + 'فائض نقدي (المحصّل − التكلفة)' : unit + 'cash surplus (collected − cost)') : (ar ? 'لا فجوة نقدية: المحصّل يساوي التكلفة' : 'No cash gap: collected equals cost'))
      : (kind === 'gap' ? (ar ? unit + 'غير محصّلة (المستخلص − المحصّل)' : unit + 'not yet collected (certified − collected)') : kind === 'surplus' ? (ar ? unit + 'محصّلة فوق المستخلصات (المحصّل − المستخلص)' : unit + 'collected above certified (collected − certified)') : (ar ? 'حُصّلت المستخلصات كلها' : 'All certified is collected'));
    return { g: g, kind: kind, big: num, amt: amt, label: label, F: F };
  }
  /** Certified, retention held, advance recovered (where the file gives it), net payable, collected and still owed, each from the exact
   *  values on one basis and rounded once, in the slide's one format F. basis: 'gross' (the column is before retention), 'net' (after retention,
   *  advance not taken off), 'netAll' (after retention and advance recovery). Where the rounded figures do not add up to the last digit, the line
   *  says «بعد التقريب». */
  function retentionChain(cert, recv, rPct, basis, lang, F, adv) {
    var ar = lang !== 'en', r = rPct / 100, A = adv || 0;
    var gross = basis === 'gross' ? cert : basis === 'net' ? cert / (1 - r) : (cert + A) / (1 - r), held = gross * r, net = gross - held - A, owed = net - recv;
    if (Math.round(Math.abs(owed) * 1000) === 0) owed = 0;
    F = F || moneyFmt([gross, held, A, net, recv, owed]);
    var S = function (v) { return fA(v, F, lang); };
    var iG = fI(gross, F), iH = fI(held, F), iA = fI(A, F), iN = fI(net, F), iC = fI(recv, F), iO = fI(owed, F), iK = fI(cert, F);
    // the sums the line asks the reader to do, on the figures as printed: before − retention (− advance) = the file's total and the net, net − collected = owed
    var off = (basis === 'gross' ? iG - iH - iA !== iN : basis === 'net' ? iG - iH !== iK || iK - iA !== iN : iG - iH - iA !== iK) || iN - iC !== iO;
    var rp = f1(rPct) + '%', rd = off ? (ar ? ' (بعد التقريب)' : ' (after rounding)') : '';
    if (!r) { // an advance with no retention
      var tail0 = ar ? '؛ حُصّل منه ' + S(recv) + (iO > 0 ? '، والمتبقي ' + S(owed) : iO < 0 ? '، أي أكثر من الصافي بـ' + S(owed) : '، فلم يبقَ منه شيء') + rd + '.' : ', of which ' + S(recv) + ' collected' + (iO > 0 ? ' and ' + S(owed) + ' still owed' : iO < 0 ? ', ' + S(owed) + ' more than the net' : ', so nothing is left owing') + rd + '.';
      var t0 = basis === 'gross' ? (ar ? 'المستخلصات المعتمدة ' + S(gross) + ' قبل استرداد الدفعة المقدمة، واستُرد منها ' + S(A) + '، فالصافي المستحق ' + S(net) + tail0 : 'Certified ' + S(gross) + ' before the advance is recovered; ' + S(A) + ' advance recovered leaves ' + S(net) + ' net payable' + tail0)
        : (ar ? 'المستخلصات المعتمدة ' + S(cert) + ' بعد استرداد ' + S(A) + ' من الدفعة المقدمة، أي ' + S(gross) + ' قبله، وهي الصافي المستحق' + tail0 : 'Certified ' + S(cert) + ' after ' + S(A) + ' advance recovered, ' + S(gross) + ' before it; this is the net payable' + tail0);
      return { gross: gross, held: 0, adv: A, net: net, owed: owed, F: F, off: off, ints: { u: F.u, g: iG, h: 0, a: iA, n: iN, c: iC, o: iO }, text: t0 };
    }
    var tail = ar ? '؛ حُصّل منه ' + S(recv) + (iO > 0 ? '، والمتبقي ' + S(owed) : iO < 0 ? '، أي أكثر من الصافي بـ' + S(owed) : '، فلم يبقَ منه شيء') + rd + '.'
      : ', of which ' + S(recv) + ' collected' + (iO > 0 ? ' and ' + S(owed) + ' still owed' : iO < 0 ? ', ' + S(owed) + ' more than the net' : ', so nothing is left owing') + rd + '.';
    // the file's own total comes first, with the basis it was entered on
    var text = basis === 'gross'
      ? (ar ? 'المستخلصات المعتمدة ' + S(gross) + ' قبل المحتجزات، حُجز منها ' + rp + ' أي ' + S(held) + (A ? '، واستُرد منها ' + S(A) + ' من الدفعة المقدمة' : '') + '، فالصافي المستحق ' + S(net) + tail
        : 'Certified ' + S(gross) + ' before retention; ' + rp + ' held (' + S(held) + ')' + (A ? ' and ' + S(A) + ' advance recovered' : '') + ' leaves ' + S(net) + ' net payable' + tail)
      : basis === 'net'
      ? (ar ? 'المستخلصات المعتمدة ' + S(cert) + ' بعد حجز ' + rp + ' محتجزات (' + S(held) + ')، أي ' + S(gross) + ' قبلها' + (A ? '، واستُرد منها ' + S(A) + ' من الدفعة المقدمة، فالصافي المستحق ' + S(net) : '، وهي الصافي المستحق') + tail
        : 'Certified ' + S(cert) + ' after ' + rp + ' retention (' + S(held) + '), ' + S(gross) + ' before it' + (A ? '; ' + S(A) + ' advance recovered leaves ' + S(net) + ' net payable' : '; this is the net payable') + tail)
      : (ar ? 'المستخلصات المعتمدة ' + S(cert) + ' بعد حجز ' + rp + ' محتجزات (' + S(held) + ') واسترداد ' + S(A) + ' من الدفعة المقدمة، أي ' + S(gross) + ' قبلهما، وهي الصافي المستحق' + tail
        : 'Certified ' + S(cert) + ' after ' + rp + ' retention (' + S(held) + ') and ' + S(A) + ' advance recovered, ' + S(gross) + ' before both; this is the net payable' + tail);
    return { gross: gross, held: held, adv: A, net: net, owed: owed, F: F, off: off, ints: { u: F.u, g: iG, h: iH, a: iA, n: iN, c: iC, o: iO }, text: text };
  }


  /* ---------- recognising sheets by their headings ---------- */
  // an advance payment and its recovery from the certificates
  var ADV = /(دفعة مقدمة|الدفعة المقدمة|الدفعات المقدمة|الدفعة المقدّمة|دفعة مقدّمة|السلفة|advance payment|advance recovery|advance recovered|\badvance\b|down ?payment|mobili[sz]ation)/i;
  var RE = {
    weight: /(الوزن|وزن|weight|^wt\.?$|^w%?$)/i, plan: /(مخطط|المخطط|planned|plan\b|baseline)/i, actual: /(فعلي|الفعلي|actual)/i, forecast: /(متوقع|المتوقع|forecast|projected)/i,
    cum: /(تراكمي|التراكمي|cumulative|cum\.?)/i, pv: /(\bPV\b|المخططة|planned value|BCWS)/i, ev: /(\bEV\b|المكتسبة|earned value|BCWP)/i, ac: /(\bAC\b|التكلفة الفعلية|actual cost|ACWP)/i,
    certified: /(المستخلص|مستخلص|certified|invoiced|billed)/i, received: /(المحصّل|المحصل|تحصيل|received|collected)/i,
    milestone: /(المرحلة|مرحلة|milestone)/i, baseline: /(التعاقدي|الأساسي|المخطط|contract|baseline|planned)/i,
    prob: /(الاحتمال|احتمال|probability|likelihood|^prob\.?$)/i, impact: /(الأثر|أثر|impact|severity|^imp\.?$)/i,
    co: /(رقم الأمر|أمر التغيير|أوامر التغيير|change order|variation|\bCO\b)/i, option: /(الخيار|خيار|option|scenario)/i,
    sCurve: /(منحنى|S-?curve|progress curve)/i
  };
  var INFO_KEY = /(اسم المشروع|project name|^project$|قيمة العقد|contract value|contract sum|الميزانية|budget|\bBAC\b|تاريخ البدء|start date|^start$|التسليم التعاقدي|completion|planned finish|finish date|تاريخ البيانات|تاريخ التقرير|data date|status date|report date|غرامة|penalt|المحتجزات|retention|^المالك|^العميل|^owner|^client)/i;
  function rowsOf(sh) { return (sh.rows || []).filter(function (r) { return r && r.some(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }); }); }
  function head(rows) { return (rows[0] || []).map(function (c) { return clean(c); }); }
  function col(h, re, not) { for (var i = 0; i < h.length; i++) if (re.test(h[i]) && !(not && not.test(h[i]))) return i; return -1; }
  function classify(sh) {
    var rows = rowsOf(sh); if (rows.length < 2) return null;
    var h = head(rows), name = clean(sh.name), all = h.join(' | ');
    // project data: keys down the first column and their values in the second (a third column of remarks is allowed), named however the sheet is named
    if (h.length >= 2 && h.length <= 4 && rows.length >= 4 && rows.slice(1).every(function (r) { return r[0] !== null && String(r[0]).trim() && !num(r[0]); })) {
      var keys = rows.slice(1).map(function (r) { return clean(r[0]); });
      var known = keys.filter(function (k) { return INFO_KEY.test(k); }).length;
      if (known >= 2 && rows.slice(1).every(function (r) { return r.slice(2).every(function (c) { return c === null || c === undefined || num(c) === null; }); })) return 'info';
    }
    if (col(h, RE.prob) >= 0 && col(h, RE.impact) >= 0) return 'risks';
    // «P» and «I» (or L and S) beside a risk column or on a risk sheet
    if (col(h, /^(P|L)$/i) >= 0 && col(h, /^(I|S)$/i) >= 0 && (/(risk|خطر|مخاطر)/i.test(all) || /(risk|خطر|مخاطر)/i.test(name))) return 'risks';
    if (col(h, RE.weight) >= 0 && col(h, RE.plan) >= 0 && col(h, RE.actual) >= 0) return 'disc';
    if (col(h, RE.pv) >= 0 && col(h, RE.ev) >= 0 && col(h, RE.ac) >= 0) return 'evm';
    if (col(h, RE.certified) >= 0 && col(h, RE.received) >= 0) return 'cash';
    if (col(h, RE.milestone) >= 0 && rows.slice(1).some(function (r) { return r.slice(1).some(function (c) { return dateOf(c); }); })) return 'miles';
    if (col(h, RE.option) === 0) return 'options';
    if (RE.co.test(all) || RE.co.test(name) || rows.slice(1).some(function (r) { return /^(CO|VO)-?\d+/i.test(clean(r[0])); })) return 'cos';
    if ((RE.cum.test(all) || RE.sCurve.test(name)) && col(h, RE.plan) >= 0 && col(h, RE.actual) >= 0) return 'curve';
    return null;
  }
  /** {role: sheet} for the sheets that are project-control data, or null when the book is not a control workbook. */
  /** forced: {sheet name: role or 'none'}, what the buyer said a sheet is when its headings did not say it. */
  function recognize(book, forced) {
    var roles = {}, used = [], F = forced || {};
    (book || []).forEach(function (sh) { var f = F[sh.name]; if (f && f !== 'none' && !roles[f]) { roles[f] = sh; used.push(sh.name); } });
    (book || []).forEach(function (sh) { if (F[sh.name]) return; var r = null; try { r = classify(sh); } catch (e) { r = null; } if (r && !roles[r]) { roles[r] = sh; used.push(sh.name); } });
    var core = ['disc', 'curve', 'evm', 'miles'].filter(function (k) { return roles[k]; }).length;
    // DASHIO's template needs only its project and disciplines sheets; any other file needs two of the four core sheets to be a tracking file
    var tpl = !!(book && book.template);
    return core >= 2 || (tpl && roles.disc) ? { roles: roles, used: used, template: tpl, unit: tpl ? book.template.unit : null, causes: tpl ? book.template.causes || [] : null } : null;
  }

  /* ---------- the figures ---------- */
  function infoMap(sh) {
    var o = { _row: {} }; if (!sh) return o;
    rowsOf(sh).slice(1).forEach(function (r, ri) {
      var k = clean(r[0]), v = r[1];
      var put = function (key, val) { if (o[key] === undefined && val !== null && val !== undefined && val !== '') { o[key] = val; o._row[key] = ri + 2; } };
      if (ADV.test(k)) put('advance', v);
      else if (/(اسم المشروع|project name|^project$)/i.test(k)) put('project', clean(v));
      else if (/(^المالك|العميل|owner|client)/i.test(k)) put('owner', clean(v));
      else if (/(الموقع|location)/i.test(k)) put('location', clean(v));
      else if (/(قيمة العقد|contract value|contract sum)/i.test(k)) put('contract', num(v));
      else if (/(ميزانية التكلفة|الميزانية|budget|\bBAC\b)/i.test(k)) put('bac', num(v));
      else if (/(تاريخ البدء|start date|commencement|^start$)/i.test(k)) put('start', dateOf(v));
      else if (/(التسليم التعاقدي|تاريخ الانتهاء التعاقدي|الانتهاء المخطط|contract completion|completion date|planned finish|finish date|contract end)/i.test(k)) put('contractEnd', dateOf(v));
      else if (/(تاريخ البيانات|تاريخ التقرير|data date|status date|report date|as of)/i.test(k)) put('dataDate', dateOf(v));
      else if (/(غرامة|penalt|liquidated)/i.test(k)) put('penaltyK', num(v));
      else if (/(غير المباشرة|overhead|prolongation)/i.test(k)) put('overheadM', num(v));
      else if (/(ساعات العمل الآمنة|safe man-?hours|safe hours)/i.test(k)) put('safeHours', num(v));
      else if (/(الحوادث|lost.?time|LTI)/i.test(k)) put('lti', num(v));
      else if (/(المحتجزات|retention)/i.test(k)) put('retention', num(v));
      else if (/(عدد الطوابق|floors)/i.test(k) && !/(الحالي|current)/i.test(k)) put('floors', num(v));
      else if (/(الطابق الحالي|current floor)/i.test(k)) put('floorNow', num(v));
    });
    return o;
  }
  /** The buyer's answer to «مبالغ الأشهر في ملفك: قبل خصم المحتجز أم بعده؟»: 'gross', 'net', 'netAll' or 'unknown' (they do not know).
   *  Only an answer among the choices put counts; the answer is kept so the cash slide can say it. */
  function applyBasis(m, ans, who) {
    var C = m && m.cash; if (!C || !C.ask || !ans || C.ask.keys.indexOf(ans) < 0) return;
    C.answer = ans; C.basis = ans === 'unknown' ? 'unknown' : ans; C.basisWhy = ans === 'unknown' ? 'buyerUnknown' : who === 'sample' ? 'sample' : 'buyer';
  }
  function L(i) { return String.fromCharCode(65 + i); }
  // a check whose figures can be printed again in another money format: re(F) gives its line, negated when it failed; vals its figures
  function reOf(c, fn, vals) { c.vals = vals; c.re = function (F) { var t = fn(F); return { ar: c.ok ? t[0] : negAr(t[0]), en: c.ok ? t[1] : negEn(t[1]) }; }; }
  // a failed check reads as what is wrong, not as the claim it tested
  function negAr(t) { return t.replace(/(^| )(و?)(يطابق|تطابق)(?= )/g, '$1$2لا $3').replace(/ ينتهي في /g, ' لا ينتهي في ').replace(/ يصل 100% في ([^،]+)، وهو /, ' يصل 100% في $1، وليس ').replace(/مجموعها/, 'مجموعها'); }
  function negEn(t) { return t.replace(/ matches /g, ' does not match ').replace(/, matching /g, ', not matching ').replace(/ ends on /g, ' does not end on ').replace(/, the forecast handover month/, ', not the forecast handover month'); }

  /* ---------- reading a real file: every cell is checked for what it means before any figure is worked out ---------- */
  var TOTAL_ROW = /^(الإجمالي|الاجمالي|المجموع|الإجمالي العام|المشروع كاملاً|total|totals|grand total|sum|overall)$/i;
  var UNKNOWN = /^(tbc|tba|tbd|n\/?a|na|-|—|–|\?|غير محدد|غير معروف|لاحقاً|يحدد لاحقاً|سيحدد)$/i;
  function A1(ci, ri) { return L(ci) + (ri + 1); }
  /** One sheet's cells, cleaned: total rows left out, percentages put on one scale, unknowns kept unknown, and every
      reading that is not plain reported as a check that names the sheet and the cell. Returns a new {name, rows}; the book is not changed. */
  function prep(ctl, m) {
    var R = ctl.roles, out = {}, flag = function (role, ri, ci, ar, en, keys, kind) {
      var sh = R[role]; m.checks.push({ ok: false, ar: ar + ' (ورقة ' + sh.name + '، الخلية ' + A1(ci, ri) + ')', en: en + ' (' + sh.name + ' sheet, cell ' + A1(ci, ri) + ')', key: 'cell ' + role, keys: keys || [], sheet: sh.name, cell: A1(ci, ri), r: ri, c: ci, kind: kind || 'fault', id: sh.name + '!' + A1(ci, ri) });
    };
    var note = function (ar, en) { (m.notes = m.notes || []).push({ ar: ar, en: en }); };
    Object.keys(R).forEach(function (role) {
      var sh = R[role], raw = (sh.rows || []).map(function (r, ri) { return { r: (r || []).slice(), ri: ri }; }).filter(function (x) { return x.r.some(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }); });
      if (!raw.length) return;
      var hd = raw[0], body = raw.slice(1).filter(function (x) { var t = TOTAL_ROW.test(clean(x.r[0])); if (t) note('تجاهلت صف «' + clean(x.r[0]) + '» في ورقة ' + sh.name + ' لأنه مجموع لا بند', 'I left out the “' + clean(x.r[0]) + '” row on the ' + sh.name + ' sheet: it is a total, not an item'); return !t; });
      out[role] = { name: sh.name, hd: hd, body: body };
    });
    // a percentage column: «80», «80%», «0.8» are the same; a column of fractions is read as percentages; a value above 100 or a word is unknown
    // pair: the column beside it in the same row (planned for actual); seq: a cumulative column, read in date order
    // DASHIO's template was checked cell by cell already (template.js): its figures are taken as typed, never rescaled
    var asTyped = function (S, ci) { S.body.forEach(function (x) { var v = x.r[ci]; x.r[ci] = v === null || v === undefined || clean(v) === '' ? null : num(v); }); };
    var pct = function (role, ci, keys, label, pair, seq) {
      var S = out[role]; if (!S || ci < 0) return;
      if (ctl.template) return asTyped(S, ci);
      var vals = S.body.map(function (x) { var v = x.r[ci]; return { x: x, raw: v, n: num(v), pc: /[%٪]/.test(String(v)) }; });
      var nums = vals.filter(function (v) { return v.n !== null; }), fr = nums.filter(function (v) { return !v.pc && Math.abs(v.n) <= 1.0001 && v.n !== 0; }), big = nums.filter(function (v) { return v.pc || Math.abs(v.n) > 1.0001; });
      var allFrac = nums.length && fr.length === nums.filter(function (v) { return v.n !== 0; }).length && !big.length;
      vals.forEach(function (v) {
        var x = v.x, s0 = clean(v.raw);
        if (v.raw === null || v.raw === undefined || s0 === '') { x.r[ci] = null; return; }
        if (v.n === null) { x.r[ci] = null; flag(role, x.ri, ci, label[0] + ' «' + s0 + '» ليس رقماً، فلم أحسبه', label[1] + ' “' + s0 + '” is not a number, so I did not count it', keys); x.bad = true; return; }
        var n = v.n;
        if (allFrac) n = n * 100;
        else if (!v.pc && Math.abs(n) <= 1.0001 && n !== 0 && big.length && looksFrac(S, x, ci, n, pair, seq)) { flag(role, x.ri, ci, label[0] + ' ' + v.n + ' بين نسب مئوية، فقرأته ' + r1(n * 100) + '%', label[1] + ' ' + v.n + ' sits among percentages, so I read it as ' + r1(n * 100) + '%', keys, 'interp'); n = n * 100; }
        if (n > 100.0001 || n < 0) { x.r[ci] = null; flag(role, x.ri, ci, label[0] + ' ' + f1(n) + '% خارج 0 إلى 100، فلم أحسبه', label[1] + ' ' + f1(n) + '% is outside 0 to 100, so I did not count it', keys); x.bad = true; return; }
        x.r[ci] = n;
      });
    };
    // a money column: one unit for the whole column; a value far from the others (thousands beside millions) is not counted
    // group: the columns of the sheet that share one unit (PV, EV and AC; billed, collected and cost), so the typical size is taken across them
    var money = function (role, ci, keys, label, group) {
      var S = out[role]; if (!S || ci < 0) return;
      if (ctl.template) return asTyped(S, ci);
      var ns = [];
      (group || [ci]).forEach(function (gc) { if (gc >= 0) S.body.forEach(function (x) { var v = num(x.r[gc]); if (v !== null && v !== 0) ns.push(Math.abs(v)); }); });
      ns.sort(function (a, b) { return a - b; });
      if (!ns.length) return;
      var med = ns[Math.floor(ns.length / 2)];
      S.body.forEach(function (x) {
        var v = x.r[ci], s0 = clean(v);
        if (v === null || v === undefined || s0 === '') { x.r[ci] = null; return; }
        var n = num(v);
        if (n === null) { x.r[ci] = null; flag(role, x.ri, ci, label[0] + ' «' + s0 + '» ليس رقماً', label[1] + ' “' + s0 + '” is not a number', keys); return; }
        if (ns.length >= 2 && med > 0 && (Math.abs(n) > med * 30 || (n !== 0 && Math.abs(n) < med / 30))) { x.r[ci] = null; flag(role, x.ri, ci, label[0] + ' ' + n.toLocaleString('en-US') + ' يبدو بوحدة غير بقية أرقام الورقة (نحو ' + f1(med) + ')، فلم أحسبه', label[1] + ' ' + n.toLocaleString('en-US') + ' looks like another unit than the rest of the sheet (about ' + f1(med) + '), so I did not count it', keys); return; }
        x.r[ci] = n;
      });
    };
    // a value of 1 or less among percentages is a fraction only when its row or its neighbours say so: 0.7 beside a planned 80 is 70%, 0.5 at the start of a curve is 0.5%
    var looksFrac = function (S, x, ci, n, pair, seq) {
      if (pair !== undefined && pair >= 0) { var o = num(x.r[pair]); if (o === null) return false; if (Math.abs(o) <= 1.0001 && o !== 0) return true; return Math.abs(n * 100 - o) < Math.abs(n - o) && o > 5; }
      if (seq) { var i = S.body.indexOf(x), prev = null, next = null, j;
        for (j = i - 1; j >= 0 && prev === null; j--) prev = num(S.body[j].r[ci]);
        for (j = i + 1; j < S.body.length && next === null; j++) next = num(S.body[j].r[ci]);
        var fits = function (v) { return (prev === null || v >= prev - 0.01) && (next === null || v <= next + 0.01); };
        return fits(n * 100) && !fits(n); }
      return false;
    };
    var hcol = function (role, re, not) { var S = out[role]; return S ? col(S.hd.r.map(clean), re, not) : -1; };
    try {
      if (out.disc) { var dW = hcol('disc', RE.weight), dP = hcol('disc', RE.plan), dA = hcol('disc', RE.actual);
        pct('disc', dW, ['actual', 'planned', 'gap', 'disc'], ['الوزن', 'Weight']); pct('disc', dP, ['planned', 'gap', 'disc'], ['المخطط', 'Planned'], dA); pct('disc', dA, ['actual', 'gap', 'disc'], ['الفعلي', 'Actual'], dP); }
      if (out.curve) {
        var cP = hcol('curve', RE.plan), cA = hcol('curve', RE.actual), cF = hcol('curve', RE.forecast);
        var S = out.curve, seen = {};
        S.body = S.body.filter(function (x) { var d = dateOf(x.r[0]); if (!d) { flag('curve', x.ri, 0, 'الصف «' + clean(x.r[0]) + '» ليس شهراً، فتركته', 'The row “' + clean(x.r[0]) + '” is not a month, so I left it out', ['curve'], 'interp'); return false; } x.d = d; return true; });
        var sorted = S.body.slice().sort(function (a, b) { return a.d - b.d; });
        if (sorted.some(function (x, i) { return x !== S.body[i]; })) note('رتّبت أشهر ورقة ' + S.name + ' بالتاريخ لأن صفوفها ليست بالترتيب', 'I put the months of the ' + S.name + ' sheet in date order: its rows are not');
        var keep = [];
        sorted.forEach(function (x) { var k = x.d.getUTCFullYear() * 12 + x.d.getUTCMonth(); if (seen[k] !== undefined) { flag('curve', x.ri, 0, 'شهر ' + fmtDate(x.d, 'ar', true) + ' مكرر، فأخذت آخر صف له', fmtDate(x.d, 'en', true) + ' appears twice, so I took its last row', ['curve', 'actual', 'gap']); keep[seen[k]] = x; } else { seen[k] = keep.length; keep.push(x); } });
        S.body = keep;
        pct('curve', cP, ['curve', 'planned', 'gap'], ['المخطط في المنحنى', 'Planned on the curve'], undefined, true); pct('curve', cA, ['curve', 'actual', 'gap'], ['الفعلي في المنحنى', 'Actual on the curve'], undefined, true); if (cF >= 0) pct('curve', cF, ['curve', 'forecastEnd'], ['المتوقع في المنحنى', 'Forecast on the curve'], undefined, true);
      }
      if (out.evm) {
        var E = out.evm, ePV = hcol('evm', RE.pv), eEV = hcol('evm', RE.ev), eAC = hcol('evm', RE.ac);
        if (E.body.every(function (x) { return dateOf(x.r[0]); })) { E.body.forEach(function (x) { x.d = dateOf(x.r[0]); }); E.body.sort(function (a, b) { return a.d - b.d; }); }
        var eG = [ePV, eEV, eAC];
        money('evm', ePV, ['spi', 'ev'], ['القيمة المخططة', 'Planned value'], eG); money('evm', eEV, ['ev', 'cpi', 'spi', 'eac', 'margin'], ['القيمة المكتسبة', 'Earned value'], eG); money('evm', eAC, ['cpi', 'eac', 'margin'], ['التكلفة الفعلية', 'Actual cost'], eG);
        var lastE = E.body[E.body.length - 1];
        if (lastE) [[ePV, ['spi'], 'القيمة المخططة', 'Planned value'], [eEV, ['ev', 'cpi', 'spi', 'eac', 'margin'], 'القيمة المكتسبة', 'Earned value'], [eAC, ['cpi', 'eac', 'margin'], 'التكلفة الفعلية', 'Actual cost']].forEach(function (q) {
          if (q[0] >= 0 && lastE.r[q[0]] === null && !m.checks.some(function (c) { return c.sheet === E.name && c.r === lastE.ri && c.c === q[0]; })) flag('evm', lastE.ri, q[0], q[2] + ' فارغة لآخر شهر في الورقة', q[3] + ' is empty for the last month on the sheet', q[1]);
        });
      }
      if (out.cash) {
        var K = out.cash, kh = K.hd.r.map(clean);
        if (K.body.every(function (x) { return dateOf(x.r[0]); })) { K.body.forEach(function (x) { x.d = dateOf(x.r[0]); }); K.body.sort(function (a, b) { return a.d - b.d; }); }
        var kG = []; for (var kc0 = 1; kc0 < kh.length; kc0++) kG.push(kc0);
        for (var kc = 1; kc < kh.length; kc++) money('cash', kc, ['cash'], [kh[kc] || 'القيمة', kh[kc] || 'Value'], kG);
        var kr = col(kh, RE.received);
        if (kr >= 0) K.body.forEach(function (x) { if (x.r[kr] !== null && x.r[kr] < 0) { flag('cash', x.ri, kr, 'المحصّل سالب (' + x.r[kr] + ')', 'Collected is negative (' + x.r[kr] + ')', ['cash']); x.r[kr] = null; } });
      }
      if (out.miles) {
        var M = out.miles, mh = M.hd.r.map(clean), mb = col(mh, RE.baseline), mf = col(mh, /(الفعلي|المتوقع|actual|forecast)/i), ms = col(mh, /(الحالة|status)/i);
        if (mb < 0) mb = 1; if (mf < 0 || mf === mb) mf = mb + 1;
        M.body.forEach(function (x) {
          var fv = clean(x.r[mf]);
          if (fv && UNKNOWN.test(fv)) { x.r[mf] = null; note('«' + clean(x.r[0]) + '»: التاريخ المتوقع «' + fv + '»، فتركته غير معروف', '“' + clean(x.r[0]) + '”: the forecast date is “' + fv + '”, so I left it unknown'); }
          else if (fv && !dateOf(x.r[mf])) { flag('miles', x.ri, mf, 'التاريخ المتوقع لـ«' + clean(x.r[0]) + '» «' + fv + '» ليس تاريخاً', 'The forecast date for “' + clean(x.r[0]) + '”, “' + fv + '”, is not a date', ['forecastEnd', 'miles']); x.r[mf] = null; }
          var b = dateOf(x.r[mb]), f = dateOf(x.r[mf]), st0 = ms >= 0 ? clean(x.r[ms]) : '';
          if (b && f && st0) {
            var dl = days(b, f);
            if (/(متأخر|late|delayed|behind)/i.test(st0) && dl <= 0) flag('miles', x.ri, ms, 'الحالة تقول «' + st0 + '» لـ«' + clean(x.r[0]) + '» والتاريخ المتوقع لا يتأخر عن التعاقدي', 'The status says “' + st0 + '” for “' + clean(x.r[0]) + '” but its forecast is not after its contract date', ['miles']);
            if (/(في الموعد|on track|on time)/i.test(st0) && dl > 0) flag('miles', x.ri, ms, 'الحالة تقول «' + st0 + '» لـ«' + clean(x.r[0]) + '» والتاريخ المتوقع بعد التعاقدي بـ' + dl + ' يوماً', 'The status says “' + st0 + '” for “' + clean(x.r[0]) + '” but its forecast is ' + dl + ' days after its contract date', ['miles', 'forecastEnd']);
          }
        });
      }
      if (out.risks) {
        var Q = out.risks, qh = Q.hd.r.map(clean), qp = col(qh, RE.prob) >= 0 ? col(qh, RE.prob) : col(qh, /^(P|L)$/i), qi = col(qh, RE.impact) >= 0 ? col(qh, RE.impact) : col(qh, /^(I|S)$/i);
        Q.body.forEach(function (x) { [[qp, 'الاحتمال', 'Probability'], [qi, 'الأثر', 'Impact']].forEach(function (q) { if (q[0] < 0) return; var v = x.r[q[0]], n = num(v); if (v === null || v === undefined || clean(v) === '') return;
          if (n === null || n < 1 || n > 5 || n % 1) { flag('risks', x.ri, q[0], q[1] + ' «' + clean(v) + '» لخطر «' + clean(x.r[0]) + '» خارج المقياس 1 إلى 5، فلم أضعه في المصفوفة', q[2] + ' “' + clean(v) + '” for the risk “' + clean(x.r[0]) + '” is outside the 1 to 5 scale, so it is not on the matrix', ['risks']); x.r[q[0]] = null; } }); });
      }
    } catch (e) { m.checks.push({ ok: false, ar: 'تعذّر عليّ فهم جزء من الملف (' + String(e && e.message || e).slice(0, 80) + ')', en: 'I could not read part of the file (' + String(e && e.message || e).slice(0, 80) + ')', key: 'prep', keys: [] }); }
    // back to sheets the figures below read: header first, then the kept rows in their new order
    var R2 = {};
    Object.keys(R).forEach(function (role) { var S = out[role]; R2[role] = S ? { name: S.name, rows: [S.hd.r].concat(S.body.map(function (x) { return x.r; })), refs: [S.hd.ri].concat(S.body.map(function (x) { return x.ri; })) } : R[role]; });
    return R2;
  }
  function riskLevel(s) { return s >= 15 ? 'high' : s >= 8 ? 'med' : 'low'; }
  function analyse(ctl) {
    if (!ctl) return null;
    var m = { checks: [], notes: [] };
    var R = prep(ctl, m), I = infoMap(R.info); m.info = I; m.roles = R;
    // keys: the figures a failed check puts in doubt, so no slide states them as fact (m.disputed)
    var check = function (ok, ar, en, keys) { m.checks.push({ ok: ok, ar: ok ? ar : negAr(ar), en: ok ? en : negEn(en), key: en, keys: keys || [] }); };
    var infoFlag = function (k, ar, en, keys, kind) { var ri = I._row[k] - 1, refs = R.info && R.info.refs; m.checks.push({ ok: false, ar: ar + ' (ورقة ' + R.info.name + '، الخلية B' + ((refs ? refs[ri] : ri) + 1) + ')', en: en + ' (' + R.info.name + ' sheet, cell B' + ((refs ? refs[ri] : ri) + 1) + ')', key: 'cell info', keys: keys, sheet: R.info.name, cell: 'B' + ((refs ? refs[ri] : ri) + 1), r: refs ? refs[ri] : ri, c: 1, kind: kind || 'fault', id: R.info.name + '!B' + ((refs ? refs[ri] : ri) + 1) }); };
    // one unit for money: millions. A value written in riyals (45,600,000 beside a budget of 41.2) is read as millions and said so
    ['contract', 'bac'].forEach(function (k) {
      var v = I[k]; if (typeof v !== 'number') return;
      var lab = R.info ? clean((rowsOf(R.info)[I._row[k] - 1] || [])[0]) : '';
      if (!ctl.template && Math.abs(v) >= 100000) { I[k] = r1(v / 1e6 * 10) / 10; infoFlag(k, (k === 'contract' ? 'قيمة العقد' : 'الميزانية') + ' مكتوبة بالريال (' + v.toLocaleString('en-US') + ')، فقرأتها ' + fM(I[k]) + '', (k === 'contract' ? 'The contract value' : 'The budget') + ' is written in riyals (' + v.toLocaleString('en-US') + '), so I read it as SAR ' + fMe(I[k]) + '', [k === 'contract' ? 'contract' : 'bac', 'margin'], 'interp'); }
      if (v < 0) infoFlag(k, (k === 'contract' ? 'قيمة العقد' : 'الميزانية') + ' سالبة', (k === 'contract' ? 'The contract value' : 'The budget') + ' is negative', [k, 'margin']);
    });
    var FIELDS = { disc: ['disc', 'discBlank', 'weights', 'planned', 'actual', 'gap'], curve: ['curve'], evm: ['evm', 'pv', 'ev', 'ac', 'spi', 'cpi', 'eac'], miles: ['miles', 'finish', 'forecastEnd', 'delayDays', 'earlyDays', 'milesNoForecast'], options: ['options', 'bestOption'], risks: ['risks'], cos: ['cos'], cash: ['cash'] };
    // a sheet that cannot be read is named, and the deck is built from the rest: never a crash
    var sect = function (role, fn) { try { fn(); } catch (e) { (FIELDS[role] || []).forEach(function (f) { delete m[f]; }); m.failed = m.failed || {}; m.failed[role] = true;
      m.checks.push({ ok: false, ar: 'تعذّرت قراءة ورقة ' + R[role].name + ' كما هي، فتركت شرائحها: راجع ترتيب أعمدتها وصفوفها', en: 'I could not read the ' + R[role].name + ' sheet as it is, so its slides are left out: check its columns and rows', key: 'sheet ' + role, keys: FIELDS[role].concat(role === 'disc' ? ['gap'] : []), sheet: R[role].name, kind: 'fault', id: R[role].name + '!' }); } };
    // disciplines → weighted progress
    if (R.disc) sect('disc', function () {
      var rows = rowsOf(R.disc), h = head(rows), cw = col(h, RE.weight), cp = col(h, RE.plan), ca = col(h, RE.actual);
      m.ref = { disc: { n: rows.length, w: L(cw), p: L(cp), a: L(ca) } };
      var dRefs = R.disc.refs || [];
      m.disc = rows.slice(1).map(function (r, k) { return { name: clean(r[0]), w: num(r[cw]) || 0, p: num(r[cp]) || 0, a: num(r[ca]) || 0, pBlank: num(r[cp]) === null, aBlank: num(r[ca]) === null, ri: dRefs[k + 1] !== undefined ? dRefs[k + 1] : k + 1 }; }).filter(function (d) { return d.name && d.w > 0; });
      if (!m.disc.length) throw new Error('no discipline rows');
      m.disc.forEach(function (d) { d.aBad = d.aBlank && m.checks.some(function (c) { return c.key === 'cell disc' && c.r === d.ri && c.c === ca; }); d.pBad = d.pBlank && m.checks.some(function (c) { return c.key === 'cell disc' && c.r === d.ri && c.c === cp; }); });
      // a cell already reported (a word, a value over 100%) is not reported again as empty
      m.discBlank = m.disc.filter(function (d) { return (d.aBlank || d.pBlank) && !m.checks.some(function (c) { return c.key === 'cell disc' && c.r === d.ri && c.c === (d.aBlank ? ca : cp); }); });
      var W = m.disc.reduce(function (s, d) { return s + d.w; }, 0) || 1;
      m.weights = r1(W);
      m.planned = r1(m.disc.reduce(function (s, d) { return s + d.w * d.p; }, 0) / W);
      m.actual = r1(m.disc.reduce(function (s, d) { return s + d.w * d.a; }, 0) / W);
      m.disc.forEach(function (d) { d.gapPts = r1(d.w * (d.a - d.p) / W); }); // contribution to the overall gap, in points
      check(Math.abs(W - 100) < 0.05, 'أوزان الأعمال مجموعها ' + f1(W) + '%' + (Math.abs(W - 100) < 0.05 ? '' : '، والمتوقع 100%'), 'Discipline weights add up to ' + f1(W) + '%' + (Math.abs(W - 100) < 0.05 ? '' : ' (expected 100%)'), ['actual', 'planned', 'gap']);
    });
    // S-curve
    if (R.curve) sect('curve', function () {
      var cr = rowsOf(R.curve), chh = head(cr), cP = col(chh, RE.plan), cA = col(chh, RE.actual), cF = col(chh, RE.forecast);
      m.ref = m.ref || {}; m.ref.curve = { p: L(cP), a: L(cA) };
      var body = cr.slice(1);
      m.curve = { cats: body.map(function (r) { var d = dateOf(r[0]); return d ? d : clean(r[0]); }), plan: body.map(function (r) { return num(r[cP]); }), actual: body.map(function (r) { return num(r[cA]); }), forecast: cF >= 0 ? body.map(function (r) { return num(r[cF]); }) : null, names: [chh[cP], chh[cA], cF >= 0 ? chh[cF] : ''] };
      var li = -1; m.curve.actual.forEach(function (v, i) { if (v !== null) li = i; });
      m.curve.now = li;
      if (li >= 0) {
        var cAct = m.curve.actual[li], cPl = m.curve.plan[li];
        if (m.actual === undefined) { m.actual = cAct; m.planned = cPl; }
        else {
          check(Math.abs(cAct - m.actual) <= 0.3, 'الفعلي في المنحنى ' + f1(cAct) + '% ويطابق الأعمال الموزونة ' + f1(m.actual) + '%', 'Actual on the S-curve is ' + f1(cAct) + '% against ' + f1(m.actual) + '% from the weighted disciplines', ['actual', 'gap', 'curve']);
          check(Math.abs(cPl - m.planned) <= 0.3, 'المخطط في المنحنى ' + f1(cPl) + '% ويطابق الأعمال الموزونة ' + f1(m.planned) + '%', 'Planned on the S-curve is ' + f1(cPl) + '% against ' + f1(m.planned) + '% from the weighted disciplines', ['planned', 'gap', 'curve']);
        }
        if (!I.dataDate && m.curve.cats[li] instanceof Date) I.dataDate = m.curve.cats[li];
      }
    });
    if (m.actual !== undefined) m.gap = r1(m.actual - m.planned);
    // earned value
    if (R.evm) sect('evm', function () {
      var er = rowsOf(R.evm), eh = head(er), last = er[er.length - 1];
      var pv = num(last[col(eh, RE.pv)]), ev = num(last[col(eh, RE.ev)]), ac = num(last[col(eh, RE.ac)]);
      m.evm = { cats: er.slice(1).map(function (r) { var d = dateOf(r[0]); return d || clean(r[0]); }), pv: er.slice(1).map(function (r) { return num(r[col(eh, RE.pv)]); }), ev: er.slice(1).map(function (r) { return num(r[col(eh, RE.ev)]); }), ac: er.slice(1).map(function (r) { return num(r[col(eh, RE.ac)]); }) };
      m.pv = pv; m.ev = ev; m.ac = ac;
      if (pv && ev !== null) m.spi = r2(ev / pv);
      if (ac && ev !== null) m.cpi = r2(ev / ac);
      m.ref = m.ref || {}; m.ref.evm = { row: er.length, pv: L(col(eh, RE.pv)), ev: L(col(eh, RE.ev)), ac: L(col(eh, RE.ac)) };
      if (I.bac && m.cpi) {
        m.eac = r1(I.bac / (ev / ac));
        if (m.actual !== undefined) check(Math.abs(ev / I.bac * 100 - m.actual) <= 0.5, 'القيمة المكتسبة ' + fM(ev) + ' تساوي ' + f1(ev / I.bac * 100) + '% من الميزانية، وتطابق الإنجاز الفعلي', 'Earned value ' + fMe(ev) + ' is ' + f1(ev / I.bac * 100) + '% of budget, matching actual progress', ['ev', 'cpi', 'spi', 'eac', 'margin']);
      }
    }); if (!R.evm && m.actual !== undefined && m.planned) m.spi = r2(m.actual / m.planned);
    if (I.contract && I.bac) { m.marginBase = r1(I.contract - I.bac); m.marginBasePct = r1((I.contract - I.bac) / I.contract * 100); }
    if (I.contract && m.eac) { m.marginNow = r1(I.contract - m.eac); m.marginNowPct = r1((I.contract - m.eac) / I.contract * 100); }
    // milestones and delay
    if (R.miles) sect('miles', function () {
      var mr = rowsOf(R.miles), mh = head(mr), cb = col(mh, RE.baseline), cfc = col(mh, /(الفعلي|المتوقع|actual|forecast)/i);
      if (cb < 0) cb = 1; if (cfc < 0 || cfc === cb) cfc = cb + 1;
      var cs = col(mh, /(الحالة|status)/i);
      m.miles = mr.slice(1).map(function (r, ri) { var b = dateOf(r[cb]), f = dateOf(r[cfc]); return { row: ri + 2, name: clean(r[0]), base: b, fc: f, delay: b && f ? days(b, f) : null, done: cs >= 0 ? /(مكتمل|منجز|done|complete)/i.test(clean(r[cs])) : (I.dataDate && f ? f <= I.dataDate : false) }; }).filter(function (x) { return x.name && x.base; });
      // the handover is the milestone with the latest contract date, wherever its row is (rows need not be in date order);
      // the register is shown in date order
      var fin = m.miles.reduce(function (best, x) { return !best || (x.base && (!best.base || x.base > best.base || (+x.base === +best.base && x.fc && best.fc && x.fc > best.fc))) ? x : best; }, null);
      m.miles.sort(function (x, y) { return (x.base ? +x.base : Infinity) - (y.base ? +y.base : Infinity); });
      m.ref = m.ref || {}; m.ref.miles = { row: fin ? fin.row : mr.length, b: L(cb), f: L(cfc) };
      if (fin) { m.finish = fin; if (!I.contractEnd) I.contractEnd = fin.base; if (fin.fc) { m.forecastEnd = fin.fc; m.delayDays = Math.max(0, fin.delay); m.earlyDays = Math.max(0, -fin.delay); } }
      m.milesNoForecast = m.miles.filter(function (x) { return !x.fc && !x.done; });
    });
    if (m.curve && m.curve.forecast && m.forecastEnd) {
      var hit = m.curve.forecast.findIndex(function (v) { return v !== null && v >= 99.95; }), hd = hit >= 0 ? m.curve.cats[hit] : null;
      if (hd instanceof Date) check(hd.getUTCFullYear() === m.forecastEnd.getUTCFullYear() && hd.getUTCMonth() === m.forecastEnd.getUTCMonth(), 'المنحنى المتوقع يصل 100% في ' + fmtDate(hd, 'ar', true) + '، وهو شهر التسليم المتوقع', 'The forecast curve reaches 100% in ' + fmtDate(hd, 'en', true) + ', the forecast handover month', ['forecastEnd']);
    }
    if (m.delayDays > 0 && (I.penaltyK || I.overheadM)) {
      m.penalty = r1((I.penaltyK || 0) * m.delayDays / 1000); m.overrun = r1((I.overheadM || 0) * m.delayDays / 30.4);
      m.exposure = r1(m.penalty + m.overrun);
    }
    // margin after the delay: the cost forecast (EAC) does not hold the penalty or the longer site overheads
    if (m.marginNow !== undefined) { m.marginAfter = r1(m.marginNow - (m.exposure || 0)); m.marginAfterPct = r1(m.marginAfter / I.contract * 100); }
    // recovery options
    if (R.options) sect('options', function () {
      var orr = rowsOf(R.options), oh = head(orr), oc = col(oh, /(التكلفة|cost)/i), od = col(oh, /(التسليم|handover|finish|completion)/i), on = col(oh, /(الوصف|description)/i);
      m.options = orr.slice(1).map(function (r) {
        var end = dateOf(r[od]), cost = num(r[oc]) || 0, dl = end && I.contractEnd ? Math.max(0, days(I.contractEnd, end)) : null;
        var pen = dl !== null ? r1((I.penaltyK || 0) * dl / 1000) : null, ovh = dl !== null ? r1((I.overheadM || 0) * dl / 30.4) : null;
        var exp = dl !== null ? r1(cost + pen + ovh) : null;
        return { name: clean(r[0]), cost: cost, end: end, delay: dl, penalty: pen, overhead: ovh, total: exp, note: on >= 0 ? clean(r[on]) : '' };
      }).filter(function (o) { return o.name; });
      var best = m.options.reduce(function (b, o) { return o.total !== null && (b === null || o.total < b.total) ? o : b; }, null);
      m.bestOption = best;
      if (m.options[0] && m.options[0].end && m.forecastEnd) check(days(m.options[0].end, m.forecastEnd) === 0, 'خيار «' + m.options[0].name + '» ينتهي في تاريخ التسليم المتوقع نفسه', 'The “' + m.options[0].name + '” option ends on the forecast handover date', ['options']);
    });
    // risks
    if (R.risks) sect('risks', function () {
      var rr = rowsOf(R.risks), rh = head(rr), rp = col(rh, RE.prob) >= 0 ? col(rh, RE.prob) : col(rh, /^(P|L)$/i), ri = col(rh, RE.impact) >= 0 ? col(rh, RE.impact) : col(rh, /^(I|S)$/i), ro = col(rh, /(المسؤول|owner)/i), rs = col(rh, /(المعالجة|الاستجابة|الإجراء|response|mitigation|action)/i);
      m.risks = rr.slice(1).map(function (r) { var p = num(r[rp]), i = num(r[ri]); return { text: clean(r[0]), p: p, i: i, score: p * i, level: riskLevel(p * i), owner: ro >= 0 ? clean(r[ro]) : '', resp: rs >= 0 ? clean(r[rs]) : '' }; })
        .filter(function (x) { return x.text && x.p >= 1 && x.p <= 5 && x.i >= 1 && x.i <= 5; })
        .sort(function (a, b) { return b.score - a.score || b.i - a.i; });
      m.risks.forEach(function (x, k) { x.no = k + 1; });
    });
    // change orders
    if (R.cos) sect('cos', function () {
      var co = rowsOf(R.cos), ch = head(co), cv = -1;
      for (var c = 1; c < ch.length; c++) if (co.slice(1).every(function (r) { return num(r[c]) !== null; })) { cv = c; break; }
      var cst = col(ch, /(الحالة|status)/i);
      m.cos = { head: ch, rows: co.slice(1), valueCol: cv, statusCol: cst, unit: (ch[cv] || '').match(/\(([^)]+)\)/) ? ch[cv].match(/\(([^)]+)\)/)[1] : '' };
      m.cos.approved = 0; m.cos.pending = 0;
      m.cos.rows.forEach(function (r) { var v = num(r[cv]) || 0; if (cst >= 0 && /(معتمد|approved)/i.test(clean(r[cst]))) m.cos.approved += v; else m.cos.pending += v; });
    });
    // cash
    if (R.cash) sect('cash', function () {
      var kr = rowsOf(R.cash), kh = head(kr);
      m.cash = { head: kh, cats: kr.slice(1).map(function (r) { var d = dateOf(r[0]); return d || clean(r[0]); }), cols: kh.slice(1).map(function (hh, j) { return { name: hh, values: kr.slice(1).map(function (r) { return num(r[j + 1]); }) }; }) };
      var cc = col(kh, RE.certified, ADV) - 1, rc = col(kh, RE.received, ADV) - 1, ai = col(kh, ADV) - 1, sum = function (a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); };
      m.cash.certified = r1(sum(m.cash.cols[cc].values)); m.cash.received = r1(sum(m.cash.cols[rc].values));
      // the cash sheet against the earned-value sheet: monthly cost adds up to the change in actual cost, and certified to earned value at contract prices less retention
      var kN = kr.length - 1, acI = col(kh, RE.ac);
      if (!ctl.template && m.evm && m.evm.ac.length > kN && acI >= 0) {
        var costSum = sum(m.cash.cols[acI - 1].values), acD = m.evm.ac[m.evm.ac.length - 1] - m.evm.ac[m.evm.ac.length - 1 - kN];
        // each check line in one format from its own figures; on the cash slide it is printed again in the slide's format (one form per figure)
        var costT = function (F) { return ['التكلفة الشهرية في التدفق النقدي ' + fA(costSum, F, 'ar') + ' تطابق زيادة التكلفة الفعلية في القيمة المكتسبة ' + fA(acD, F, 'ar'), 'Monthly cost in the cash sheet ' + fA(costSum, F, 'en') + ' matches the rise in actual cost on the earned-value sheet ' + fA(acD, F, 'en')]; };
        var t0 = costT(moneyFmt([costSum, acD])); check(Math.abs(costSum - acD) <= 0.3 + 0.05 * kN, t0[0], t0[1], ['cash', 'cpi', 'eac', 'margin']);
        reOf(m.checks[m.checks.length - 1], costT, [costSum, acD]);
        if (I.contract && I.bac) { var evG = (m.evm.ev[m.evm.ev.length - 1] - m.evm.ev[m.evm.ev.length - 1 - kN]) * I.contract / I.bac, rr = (I.retention || 0) / 100, evNt = evG * (1 - rr), tolC = 0.3 + 0.05 * kN;
          // certified may be entered before retention or after it: either matches, and the line says which
          var okN = Math.abs(m.cash.certified - evNt) <= tolC, okG = rr > 0 && Math.abs(m.cash.certified - evG) <= tolC && Math.abs(m.cash.certified - evG) < Math.abs(m.cash.certified - evNt), cert0 = m.cash.certified;
          var certT = function (F) { var a = function (v) { return fA(v, F, 'ar'); }, e = function (v) { return fA(v, F, 'en'); };
            var evTxt = !rr ? [a(evG), e(evG)] : okG ? ['قبل المحتجزات ' + a(evG), 'before retention ' + e(evG)] : okN ? ['بعد المحتجزات ' + a(evNt), 'after retention ' + e(evNt)] : ['(' + a(evG) + ' قبل المحتجزات و' + a(evNt) + ' بعدها)', '(' + e(evG) + ' before retention, ' + e(evNt) + ' after)'];
            return ['المستخلصات ' + a(cert0) + ' تطابق القيمة المكتسبة بسعر العقد ' + evTxt[0], 'Certified ' + e(cert0) + ' matches earned value at contract prices ' + evTxt[1]]; };
          var t1 = certT(moneyFmt([cert0, evG, rr ? evNt : null])); check(okN || okG, t1[0], t1[1], ['cash', 'contract', 'margin']);
          reOf(m.checks[m.checks.length - 1], certT, [cert0, evG, rr ? evNt : null]); }
      }
      // what the certified column holds, from its numbers where they can tell: earned value at contract prices over the same months (within 2%), less
      // retention (net) or not (gross). Without that evidence the template's own wording decides (its project sheet calls retention a share
      // withheld from the certificates, so they are gross); a free file stays unknown and the deck gives the certified total no basis word
      // an advance recovered from the certificates: its own column gives the amounts; named elsewhere with no amounts, the net payable cannot be worked out
      m.cash.advance = ai >= 0 ? sum(m.cash.cols[ai].values) : null; m.cash.advanceCol = ai;
      var advNamed = ai >= 0 || I.advance !== undefined || kh.some(function (x) { return ADV.test(x); });
      // what the certified column holds, from its numbers where they can tell: earned value at contract prices over the same months (within 2%),
      // with retention (and an advance recovery, where given) taken off or not. The totals pick the basis; a basis that contradicts the template's
      // wording (its project sheet calls retention a share withheld from the certificates, so they are gross), and any basis in a free file, must
      // also hold month by month, else the file cannot say (an over- or under-certified month moves the total without changing the basis).
      // Without that evidence the template's wording decides; a free file stays unknown and the deck gives the certified total no basis word.
      // whether the monthly amounts are before or after retention (and an advance recovered) is never guessed: earned value cannot tell a gross
      // month short by the retention rate from a net one. A basis is printed only when the file says it (the certified column's own heading) or
      // the buyer answers the one question on the confirm screen. What the numbers suggest is shown beside that question as a hint, nothing more.
      var ev0 = null, evWhy0 = '', evTried = false;
      if (I.retention && m.evm && I.contract && I.bac && m.evm.ev.length > kN) {
        evTried = true; var evA = m.evm.ev, e0 = evA.length - 1 - kN, cf = I.contract / I.bac, rr0 = I.retention / 100, A0 = m.cash.advance || 0;
        var evT = (evA[evA.length - 1] - evA[e0]) * cf, tolN = Math.max(0.02 * Math.abs(evT), 0.005), certM = m.cash.cols[cc].values, advM = ai >= 0 ? m.cash.cols[ai].values : null;
        var cand = { gross: evT, net: evT * (1 - rr0) }; if (A0) cand.netAll = evT * (1 - rr0) - A0;
        var best = null, bd = Infinity; Object.keys(cand).forEach(function (b) { var d0 = Math.abs(m.cash.certified - cand[b]); if (d0 <= tolN && d0 < bd) { best = b; bd = d0; } });
        var monthsOK = function (b) { return certM.every(function (v, q) { var e = (evA[e0 + q + 1] - evA[e0 + q]) * cf * (b === 'gross' ? 1 : 1 - rr0) - (b === 'netAll' && advM ? (advM[q] || 0) : 0); return Math.abs((v || 0) - e) <= Math.max(0.02 * Math.abs(e), 0.005); }); };
        if (best && monthsOK(best)) { ev0 = best; evWhy0 = 'months'; } else if (best) { ev0 = best; evWhy0 = 'total'; }
      }
      m.cash.evBasis = ev0; m.cash.evWhy = evWhy0;
      // a cell of the file that says the basis in words (the certified column's heading, a project-sheet line, any heading of the cash sheet) is ticked
      // beforehand, and still confirmed by the buyer: nothing about the basis is taken without their answer
      var GROSS_W = /(قبل\s*(خصم\s*)?(ال)?(محتجز|حجز)|before\s+retention|\bgross\b)/i, NET_W = /(بعد\s*(خصم\s*)?(ال)?(محتجز|حجز)|after\s+retention|net\s+of\s+retention|\bnet\b|صافي|الصافي)/i;
      var sayIn = function (t) { t = String(t || ''); return GROSS_W.test(t) ? 'gross' : NET_W.test(t) ? (ADV.test(t) && m.cash.advance ? 'netAll' : 'net') : null; };
      var says = sayIn(kh[cc + 1]); if (!says && R.info) rowsOf(R.info).forEach(function (r) { if (!says && /(المستخلص|certif|المحتجز|retention)/i.test(String(r[0] || '')) && typeof r[1] === 'string') says = sayIn(String(r[0] || '') + ' ' + r[1]); });
      var hasR = !!I.retention, hasA = m.cash.advance !== null && m.cash.advance !== undefined;
      m.cash.ask = null;
      if (!hasR && !hasA) { m.cash.basis = advNamed ? 'unknown' : 'none'; m.cash.basisWhy = advNamed ? 'advance' : ''; }
      else if (advNamed && !hasA) { m.cash.basis = 'unknown'; m.cash.basisWhy = 'advance'; } // an advance with no amounts: no net payable can be worked out, so nothing to ask
      else { var keys = ['gross'].concat(hasR ? ['net'] : []).concat(hasA ? ['netAll'] : []).concat(['unknown']);
        m.cash.basis = 'unknown'; m.cash.basisWhy = 'ask';
        // the tool's suggestion and its reason, shown beside the question: every month matches, only the total does, nothing matches, or no earned value
        m.cash.ask = { keys: keys, ret: hasR, adv: hasA, pre: says && keys.indexOf(says) >= 0 ? says : null, hint: ev0 && keys.indexOf(ev0) >= 0 ? ev0 : null, hintWhy: ev0 ? evWhy0 : m.evm && I.contract && I.bac ? 'none' : 'noev', pct: hasR ? I.retention : 0 }; }
      m.ref = m.ref || {}; m.ref.cash = { last: kr.length, c: L(cc + 1), r: L(rc + 1), a: L(col(kh, RE.ac)) };
    });
    // sense checks on meaning, whatever the sheet looks like: a figure that cannot be right is flagged, and a flagged figure gives no recommendation
    try {
      if (m.options && m.options.length >= 2) {
        var oc2 = m.options.map(function (o) { return o.cost; }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
        m.options.forEach(function (o) {
          var others = m.options.filter(function (x) { return x !== o && x.cost > 0; }).map(function (x) { return x.cost; });
          if (o.cost < 0) check(false, 'تكلفة «' + o.name + '» سالبة في ورقة ' + R.options.name, 'The cost of “' + o.name + '” is negative on the ' + R.options.name + ' sheet', ['options']);
          else if (o.cost > 0 && others.length && others.every(function (v) { return v >= o.cost * 8; })) check(false, 'تكلفة «' + o.name + '» ' + f1(o.cost) + ' أقل من عُشر بقية الخيارات في ورقة ' + R.options.name + '، فقد تكون بوحدة أخرى', 'The cost of “' + o.name + '”, ' + f1(o.cost) + ', is under a tenth of the other options on the ' + R.options.name + ' sheet, so it may be in another unit', ['options']);
        });
      }
      ['marginBasePct', 'marginNowPct'].forEach(function (k) { if (m[k] !== undefined && (m[k] >= 60 || m[k] <= -60)) check(false, 'هامش الربح ' + f1(m[k]) + '% غير معقول: راجع قيمة العقد والميزانية', 'A margin of ' + f1(m[k]) + '% is not plausible: check the contract value and budget', ['margin', 'contract']); });
      if (I.bac && m.ev && m.ev > I.bac * 1.05) check(false, 'القيمة المكتسبة ' + fM(m.ev) + ' أكبر من الميزانية ' + f1(I.bac), 'Earned value ' + fMe(m.ev) + ' is more than the budget ' + fMe(I.bac) + '', ['ev', 'cpi', 'spi', 'eac', 'margin']);
      if (m.curve && m.curve.now >= 0 && I.dataDate && m.curve.cats[m.curve.now] instanceof Date) {
        var cd0 = m.curve.cats[m.curve.now], mo = (I.dataDate.getUTCFullYear() - cd0.getUTCFullYear()) * 12 + I.dataDate.getUTCMonth() - cd0.getUTCMonth();
        if (Math.abs(mo) >= 2) check(false, 'آخر شهر فيه فعلي في المنحنى ' + fmtDate(cd0, 'ar', true) + '، وتاريخ التقرير ' + fmtDate(I.dataDate, 'ar'), 'The last month with an actual on the S-curve is ' + fmtDate(cd0, 'en', true) + ', but the report date is ' + fmtDate(I.dataDate, 'en'), ['curve', 'actual', 'gap']);
      }
      if (m.actual !== undefined && m.planned !== undefined && (m.actual > 100.5 || m.planned > 100.5)) check(false, 'الإنجاز الموزون أكبر من 100%', 'Weighted progress is above 100%', ['actual', 'planned', 'gap']);
    } catch (e) { /* a sense check never stops the deck */ }
    // a month left empty is named, before any total that it throws off
    var label = function (c) { return c instanceof Date ? fmtDate(c, 'ar', true) : String(c); }, labelEn = function (c) { return c instanceof Date ? fmtDate(c, 'en', true) : String(c); };
    var flaggedRow = function (role, i) { var refs = R[role] && R[role].refs; var ri = refs ? refs[i + 1] : null; return m.checks.some(function (c) { return c.sheet === (R[role] || {}).name && c.r === ri && c.kind; }); };
    if (m.cash) m.cash.cats.forEach(function (c, i) { if (m.cash.cols.some(function (k) { return k.values[i] === null; }) && !flaggedRow('cash', i)) m.checks.unshift({ ok: false, ar: 'شهر ' + label(c) + ' فارغ في ورقة ' + R.cash.name + '، فمجاميع التدفق النقدي ناقصة', en: labelEn(c) + ' is empty on the ' + R.cash.name + ' sheet, so the cash totals are short', key: 'empty month', keys: ['cash'] }); });
    if (m.curve && m.curve.now > 0) m.curve.actual.slice(0, m.curve.now).forEach(function (v, i) { if (v === null && !flaggedRow('curve', i)) m.checks.unshift({ ok: false, ar: 'الفعلي فارغ في ' + label(m.curve.cats[i]) + ' في ورقة ' + R.curve.name, en: 'Actual is empty in ' + labelEn(m.curve.cats[i]) + ' on the ' + R.curve.name + ' sheet', key: 'empty month', keys: ['curve'] }); });
    // what the file does not have, and what the deck therefore leaves out: said plainly, never filled in
    var PART = { info: ['بيانات المشروع', 'project data', 'فلا قيمة عقد ولا هامش ربح ولا تواريخ تعاقدية', 'so no contract value, margin or contract dates'],
      disc: ['الأعمال بأوزانها', 'disciplines with weights', 'فلا إنجاز حسب الأعمال', 'so no progress by discipline'], curve: ['منحنى التقدم', 'the S-curve', 'فلا منحنى تقدم', 'so no S-curve'],
      evm: ['القيمة المكتسبة', 'earned value', 'فلا مؤشر تكلفة CPI ولا تكلفة متوقعة عند الإنجاز', 'so no cost index (CPI) or estimate at completion'],
      cash: ['التدفق النقدي', 'cash flow', 'فلا شريحة تدفق نقدي', 'so no cash-flow slide'], miles: ['المراحل', 'milestones', 'فلا تاريخ تسليم متوقع ولا أيام تأخر', 'so no forecast handover or days late'],
      risks: ['المخاطر', 'risks', 'فلا مصفوفة مخاطر', 'so no risk matrix'], cos: ['أوامر التغيير', 'change orders', 'فلا شريحة أوامر تغيير', 'so no change-order slide'],
      options: ['خيارات المعالجة', 'recovery options', 'فلا مقارنة خيارات ولا قرار محسوب', 'so no option comparison or costed decision'] };
    m.missing = Object.keys(PART).filter(function (k) { return !R[k]; }).map(function (k) { return { id: k, ar: 'ورقة ' + PART[k][0] + '، ' + PART[k][2], en: 'a ' + PART[k][1] + ' sheet, ' + PART[k][3] }; });
    if (R.info && m.delayDays > 0 && !I.penaltyK) m.missing.push({ id: 'penalty', ar: 'غرامة التأخير اليومية، فالأثر المالي للتأخير يشمل مصاريف الموقع وحدها', en: 'the daily delay penalty, so the cost of the delay counts site overheads only' });
    if (R.info && m.delayDays > 0 && !I.overheadM) m.missing.push({ id: 'overhead', ar: 'مصاريف الموقع الشهرية، فالأثر المالي للتأخير يشمل الغرامة وحدها', en: 'monthly site overheads, so the cost of the delay counts the penalty only' });
    if (R.info && !I.contract) m.missing.push({ id: 'contract', ar: 'قيمة العقد، فلا هامش ربح', en: 'the contract value, so no margin' });
    // a blank plan or actual in the disciplines: named first, with what the deck did with it (counted as 0%)
    (m.discBlank || []).slice().reverse().forEach(function (d) { m.checks.unshift({ ok: false, ar: (d.aBlank ? 'الفعلي' : 'المخطط') + ' فارغ لـ«' + d.name + '» في ورقة ' + R.disc.name + '، فحُسب 0% في الإنجاز الموزون', en: (d.aBlank ? 'Actual' : 'Planned') + ' is empty for “' + d.name + '” on the ' + R.disc.name + ' sheet, so it counts as 0% in the weighted progress', key: 'empty cell', keys: ['actual', 'planned', 'gap', 'disc'].filter(function (k) { return k !== (d.aBlank ? 'planned' : 'actual'); }) }); });
    if (m.finish && !m.finish.fc && !m.finish.done) m.missing.push({ id: 'forecast', ar: 'تاريخ متوقع لـ«' + m.finish.name + '» في ورقة ' + R.miles.name + '، فلا تاريخ تسليم متوقع ولا أيام تأخر', en: 'a forecast date for “' + m.finish.name + '” on the ' + R.miles.name + ' sheet, so no forecast handover or days late' });
    // DASHIO's template: one unit for every amount, so a figure far out of line with the rest is a typing slip (riyals typed where millions were chosen).
    // These are the checks a buyer may answer «this figure is right» to (sense: true); every other check is a contradiction the file must fix.
    if (ctl.template) {
      var sense = function (ok, ar, en, keys) { if (!ok) m.checks.push({ ok: false, ar: ar, en: en, key: en, keys: keys || [], sense: true }); };
      if (m.spi !== undefined && R.evm) sense(m.spi >= 0.5 && m.spi <= 2, 'مؤشر الجدول SPI يساوي ' + m.spi + '، وهو بعيد عن المعتاد: راجع القيمة المخططة والمكتسبة في ورقة ' + R.evm.name + ' (هل كُتبت بوحدة أخرى؟)', 'The schedule index SPI is ' + m.spi + ', far from usual: check planned and earned value on the ' + R.evm.name + ' sheet (typed in another unit?)', ['spi']);
      if (m.cpi !== undefined && R.evm) sense(m.cpi >= 0.5 && m.cpi <= 2, 'مؤشر التكلفة CPI يساوي ' + m.cpi + '، وهو بعيد عن المعتاد: راجع التكلفة الفعلية والقيمة المكتسبة في ورقة ' + R.evm.name + ' (هل كُتبت بوحدة أخرى؟)', 'The cost index CPI is ' + m.cpi + ', far from usual: check actual cost and earned value on the ' + R.evm.name + ' sheet (typed in another unit?)', ['cpi', 'eac']);
      if (m.cash && m.cash.cats.length && I.contract) { var mon = m.cash.certified / m.cash.cats.length; sense(mon <= I.contract / 3, 'المستخلص الشهري في ورقة ' + R.cash.name + ' نحو ' + fM(mon) + '، وهو أكبر من ثلث قيمة العقد (هل كُتب بوحدة أخرى؟)', 'The monthly certified amount on the ' + R.cash.name + ' sheet is about ' + fMe(mon) + ', more than a third of the contract value (typed in another unit?)', ['cash']); }
      if (m.cos && I.contract) sense((m.cos.approved + m.cos.pending) / 1000 <= I.contract, 'مجموع أوامر التغيير أكبر من قيمة العقد (هل كُتبت بوحدة أخرى؟)', 'The change orders add up to more than the contract value (typed in another unit?)', ['cos']);
      if (I.penaltyK && I.contract) sense(I.penaltyK * 30 / 1000 <= I.contract, 'غرامة التأخير في الشهر أكبر من قيمة العقد (هل كُتبت بوحدة أخرى؟)', 'The delay penalty for a month is more than the contract value (typed in another unit?)', ['exposure', 'options']);
      if (I.overheadM && I.contract) sense(I.overheadM <= I.contract / 3, 'المصاريف غير المباشرة في الشهر أكبر من ثلث قيمة العقد (هل كُتبت بوحدة أخرى؟)', 'Site overheads for a month are more than a third of the contract value (typed in another unit?)', ['exposure', 'options']);
      if (m.options && I.contract) m.options.forEach(function (o) { if (o.cost !== null && o.cost !== undefined) sense(o.cost <= I.contract / 2, 'التكلفة الإضافية لـ«' + o.name + '» ' + fM(o.cost) + '، أكبر من نصف قيمة العقد (هل كُتبت بوحدة أخرى؟)', 'The extra cost of “' + o.name + '” is ' + fMe(o.cost) + ', more than half the contract value (typed in another unit?)', ['options']); });
      // every amount in one unit, so ratios cannot catch a whole file typed in another unit: the contract value itself is checked
      // progress under 2% while the certified money says the work is well under way: a percent typed or kept as a fraction (0.654 for 65.4%)
      if (m.actual !== undefined && m.actual < 2 && m.cash && I.contract && m.cash.certified / I.contract > 0.1) sense(false, 'الإنجاز الفعلي ' + f1(m.actual) + '% بينما المستخلصات المعتمدة ' + fM(m.cash.certified) + '، أي ' + Math.round(m.cash.certified / I.contract * 100) + '% من قيمة العقد. هل كُتب الإنجاز كسراً، مثل 0.654 بدل 65.4%؟', 'Actual progress is ' + f1(m.actual) + '% while the certified amount is ' + fMe(m.cash.certified) + ', ' + Math.round(m.cash.certified / I.contract * 100) + '% of the contract value. Was progress typed as a fraction, such as 0.654 for 65.4%?', ['actual', 'planned', 'gap']);
      // under the «million» unit, a contract of 1,000 or more (1 billion riyals and up) is asked about: 30,000 riyals typed where millions were chosen reads as 30 billion
      var inMil = ctl.unit === 2, sar = function (v) { return Math.round(v * 1e6).toLocaleString('en-US'); }, typed = function (v) { return v.toLocaleString('en-US', { maximumFractionDigits: 3 }); };
      if (I.contract && inMil) sense(I.contract < 1000, 'قيمة العقد مكتوبة ' + typed(I.contract) + ' بوحدة «مليون ريال»، أي ' + sar(I.contract) + ' ريال (' + scaleAr(I.contract) + '). هل هي ' + typed(I.contract) + ' ريال فقط؟ إن كانت كذلك فغيّر الوحدة في ورقة المشروع، وإن كانت ' + scaleAr(I.contract) + ' فعلاً فأكّد أنها صحيحة.', 'The contract value is typed as ' + typed(I.contract) + ' under the “SAR million” unit, which is SAR ' + sar(I.contract) + ' (' + scaleEn(I.contract) + '). Is it only SAR ' + typed(I.contract) + '? If so, change the unit on the project sheet; if it really is ' + scaleEn(I.contract) + ', confirm it is right.', ['contract']);
      if (I.contract && !inMil) sense(I.contract <= 50000, 'قيمة العقد ' + f1(I.contract).replace(/\.0$/, '') + ' مليون ر.س، أي أكثر من 50 مليار ريال (هل كُتبت الأرقام بالريال أو بالألف والوحدة المختارة غيرها؟)', 'The contract value is SAR ' + f1(I.contract).replace(/\.0$/, '') + ' million, more than SAR 50 billion (were the amounts typed in riyals or thousands under another unit?)', ['contract']);
      if (I.contract) sense(I.contract >= 0.1, 'قيمة العقد ' + Math.round(I.contract * 1e6).toLocaleString('en-US') + ' ريال فقط (هل كُتبت الأرقام بالمليون والوحدة المختارة ريال؟)', 'The contract value is only SAR ' + Math.round(I.contract * 1e6).toLocaleString('en-US') + ' (were the amounts typed in millions under the riyal unit?)', ['contract']);
      m.checks.forEach(function (c) { if (!c.ok && (/^The profit margin|cheaper than a tenth|less than a tenth/i.test(c.en) || /هامش الربح|أقل من عُشر/.test(c.ar))) c.sense = true; });
    }
    if (ctl.causes) m.causeLinks = ctl.causes;
    m.disputed = {};
    m.checks.forEach(function (c) { if (!c.ok) (c.keys || []).forEach(function (k) { if (!m.disputed[k]) m.disputed[k] = c; }); });
    m.ok = m.checks.every(function (c) { return c.ok; });
    m._ctl = ctl;
    return m;
  }

  /** Where every headline figure comes from: sheet and cells, the working, and the cross-check it passed. */
  /** Where every headline figure comes from: sheet and cells, the working, and the cross-check it passed. */
  function dayWordAr(n) { return arN(n, ['يوم واحد', 'يومان', 'أيام', 'يوماً']); }
  function traceOf(m, ctl, lang0) {
    var R = ctl.roles, I = m.info, ref = m.ref || {}, t = [], en = lang0 === 'en';
    var nm = function (k) { return R[k] ? R[k].name : ''; }, cell = function (k) { return 'B' + I._row[k]; };
    var at = function (sheet, cells) { return { sheet: sheet, cells: cells }; };
    var ok = function (re) { var c = m.checks.find(function (x) { return re.test(x.key || x.en); }); return c ? (c.ok ? 'ok' : 'bad') : ''; };
    var mil = function (v) { return en ? fMe(v) : fM(v); }, cF = m.cash && m.cash.fmt, milC = function (v) { return cF ? fNum(v, cF) + (en ? (cF.k ? 'k' : ' m') : (cF.k ? ' ألف' : ' مليون')) : mil(v); }, dys = function (v) { return v === 0 ? (en ? 'none' : 'لا تأخر') : en ? v + ' days' : dayWordAr(v); };
    var push = function (ar, enT, v, src, howAr, howEn, chk) { t.push({ ar: ar, en: enT, v: v, src: src, how: { ar: howAr, en: howEn }, chk: chk || '' }); };
    if (ref.disc && m.actual !== undefined) {
      var d = ref.disc, rg = function (c) { return c + '2:' + c + d.n; };
      push('الإنجاز الفعلي', 'Actual progress', f1(m.actual) + '%', at(nm('disc'), rg(d.w) + ', ' + rg(d.a)), 'مجموع (الوزن × الفعلي) ÷ مجموع الأوزان', 'Σ(weight × actual) ÷ Σ weights', ok(/Actual on the S-curve/));
      push('الإنجاز المخطط', 'Planned progress', f1(m.planned) + '%', at(nm('disc'), rg(d.w) + ', ' + rg(d.p)), 'مجموع (الوزن × المخطط) ÷ مجموع الأوزان', 'Σ(weight × planned) ÷ Σ weights', ok(/Planned on the S-curve/));
    }
    if (ref.evm) {
      var e = ref.evm;
      if (m.spi !== undefined) push('مؤشر الجدول SPI', 'Schedule index (SPI)', m.spi.toFixed(2), at(nm('evm'), e.ev + e.row + ', ' + e.pv + e.row), 'القيمة المكتسبة ÷ القيمة المخططة', 'EV ÷ PV', ok(/Earned value/));
      if (m.cpi !== undefined) push('مؤشر التكلفة CPI', 'Cost index (CPI)', m.cpi.toFixed(2), at(nm('evm'), e.ev + e.row + ', ' + e.ac + e.row), 'القيمة المكتسبة ÷ التكلفة الفعلية', 'EV ÷ AC', ok(/Earned value/));
      if (m.eac) push('التكلفة المتوقعة عند الإنجاز', 'Estimate at completion', mil(m.eac), at(nm('info'), cell('bac')), 'الميزانية ÷ مؤشر التكلفة', 'Budget ÷ CPI', '');
    }
    if (ref.miles && m.forecastEnd) {
      var q = ref.miles;
      push('التسليم المتوقع', 'Forecast handover', fmtDate(m.forecastEnd, lang0), at(nm('miles'), q.f + q.row), 'آخر مرحلة في سجل المراحل', 'Last milestone in the register', ok(/forecast curve reaches 100%/));
      push('التأخر عن التعاقدي', 'Delay against contract', dys(m.delayDays), at(nm('miles'), q.b + q.row + ', ' + q.f + q.row), 'التاريخ المتوقع − التاريخ التعاقدي، بالأيام', 'Forecast − contract date, in days', ok(/option ends on the forecast/));
    }
    if (m.penalty !== undefined && I.penaltyK) push('غرامة التأخير المتوقعة', 'Expected delay penalty', mil(m.penalty), at(nm('info'), cell('penaltyK')), 'أيام التأخر × الغرامة اليومية', 'Days late × daily penalty', '');
    if (m.overrun !== undefined && I.overheadM) push('مصاريف الموقع للمدة الإضافية', 'Site overheads, extra time', mil(m.overrun), at(nm('info'), cell('overheadM')), 'أيام التأخر ÷ 30.4 (متوسط أيام الشهر) × المصاريف الشهرية', 'Days late ÷ 30.4 (the average month) × monthly overheads', '');
    if (m.marginAfterPct !== undefined) push('هامش الربح بعد التأخير', 'Margin after delay', m.marginAfterPct.toFixed(1) + '%', at(nm('info'), cell('contract') + ', ' + cell('bac')), '(العقد − التكلفة المتوقعة − الغرامة − المصاريف) ÷ العقد', '(contract − EAC − penalty − overheads) ÷ contract', '');
    if (m.bestOption && m.options && m.bestOption !== m.options[0]) push('توفير ' + m.bestOption.name, 'Saving of the ' + m.bestOption.name, mil(m.options[0].total - m.bestOption.total), at(nm('options'), 'B2:C' + (m.options.length + 1)), 'أثر «دون إجراء» − أثر الخطة (تكلفة + غرامة + مصاريف)', 'No-action total − plan total', '');
    if (ref.cash && m.cash && /^[B-Z]$/.test(ref.cash.a || '')) {
      var c = ref.cash, cost = m.cash.cols[c.a.charCodeAt(0) - 66];
      var cwF = cashWords(cost ? cost.values.reduce(function (a, v) { return a + (v || 0); }, 0) : 0, m.cash.received, true, en ? 'en' : 'ar');
      push(cwF.kind === 'surplus' ? 'الفائض النقدي' : 'الفجوة النقدية', cwF.kind === 'surplus' ? 'Cash surplus' : 'Cash gap', cwF.kind === 'none' ? (en ? 'none' : 'لا فجوة') : milC(Math.abs(cwF.g)), at(nm('cash'), c.a + '2:' + c.a + c.last + ', ' + c.r + '2:' + c.r + c.last), cwF.kind === 'surplus' ? 'مجموع المحصّل − مجموع التكلفة الفعلية' : 'مجموع التكلفة الفعلية − مجموع المحصّل', cwF.kind === 'surplus' ? 'Σ collected − Σ actual cost' : 'Σ actual cost − Σ collected', ok(/Monthly cost in the cash sheet/));
    }
    if (ref.cash && m.cash && (m.cash.basis === 'gross' || m.cash.basis === 'net' || m.cash.basis === 'netAll') && /^[B-Z]$/.test(ref.cash.c || '')) {
      // each line from the exact values, rounded once where it is shown
      var rc0 = ref.cash, ch0 = retentionChain(m.cash.certified, m.cash.received, I.retention || 0, m.cash.basis, en ? 'en' : 'ar', null, m.cash.advance), rP = f1(I.retention || 0) + '%', hasA = !!ch0.adv, byW = m.cash.basisWhy === 'file' ? ['كما يقول عنوان عمودها', 'as its column heading says'] : m.cash.basisWhy === 'sample' ? ['كما في هذا المثال', 'as in this example'] : ['كما أكّد صاحب الملف', 'as the file\'s owner confirmed'];
      var nW = m.cash.basis === 'gross' ? ['مجموع المستخلصات × (1 − ' + rP + ' محتجزات)' + (hasA ? ' − المسترد من الدفعة المقدمة' : ''), 'Σ certified × (1 − ' + rP + ' retention)' + (hasA ? ' − advance recovered' : '')]
        : m.cash.basis === 'net' ? ['مجموع المستخلصات كما في الملف، وهي بعد ' + rP + ' محتجزات ' + byW[0] + (hasA ? '، ناقص المسترد من الدفعة المقدمة' : ''), 'Σ certified as in the file, after ' + rP + ' retention ' + byW[1] + (hasA ? ', less advance recovered' : '')]
        : ['مجموع المستخلصات كما في الملف، وهي بعد المحتجزات واسترداد الدفعة المقدمة ' + byW[0], 'Σ certified as in the file, after retention and the advance recovered ' + byW[1]];
      push(hasA ? 'الصافي المستحق بعد المحتجزات والدفعة المقدمة' : 'صافي المستخلصات بعد المحتجزات', hasA ? 'Net payable after retention and advance' : 'Net certified after retention', milC(ch0.net), at(nm('cash'), rc0.c + '2:' + rc0.c + rc0.last), nW[0], nW[1], '');
      ch0.ints.o = ch0.owed;
      push(ch0.ints.o >= 0 ? 'المتبقي من الصافي المستحق' : 'المحصّل فوق الصافي المستحق', ch0.ints.o >= 0 ? 'Still owed of the net payable' : 'Collected above the net payable', milC(Math.abs(ch0.owed)), at(nm('cash'), rc0.c + '2:' + rc0.c + rc0.last + ', ' + rc0.r + '2:' + rc0.r + rc0.last), ch0.ints.o >= 0 ? 'الصافي المستحق − مجموع المحصّل' : 'مجموع المحصّل − الصافي المستحق', ch0.ints.o >= 0 ? 'Net payable − Σ collected' : 'Σ collected − net payable', '');
    }
    return t;
  }

  /** What was read from the file, figure by figure, for the buyer to confirm before any of it becomes a headline:
      the value, the sheet and cell it came from, and whether a check put it in doubt. Also the sheets that were not recognised.
      book: the uploaded sheets, to list the ones no role was found for. */
  function readout(m, book, lang) {
    var en = lang === 'en', R = m.roles || (m._ctl && m._ctl.roles) || {}, I = m.info || {}, out = [], ref = m.ref || {};
    var refRow = function (role, i) { var rf = R[role] && R[role].refs; return (rf && rf[i] !== undefined ? rf[i] : i) + 1; };
    var bad = function () { var D = m.disputed || {}; for (var i = 0; i < arguments.length; i++) if (D[arguments[i]]) return D[arguments[i]]; return null; };
    var add = function (id, ar, enT, value, role, cell, keys, edit) { if (value === undefined || value === null || value === '') return; var c = bad.apply(null, keys || []); out.push({ id: id, label: en ? enT : ar, value: value, sheet: R[role] ? R[role].name : '', cell: cell || '', status: c ? 'flag' : 'ok', why: c ? (en ? c.en : c.ar) : '', edit: edit || null }); };
    var mil = function (v) { return en ? fMe(v) : fM(v); }, pc = function (v) { return f1(v) + '%'; };
    var infoCell = function (k) { return I._row && I._row[k] ? 'B' + refRow('info', I._row[k] - 1) : ''; };
    var infoEdit = function (k, kind) { return I._row && I._row[k] ? { sheet: R.info.name, r: refRow('info', I._row[k] - 1) - 1, c: 1, kind: kind } : null; };
    if (I.dataDate) add('dataDate', 'تاريخ البيانات', 'Data date', fmtDate(I.dataDate, lang), I._row && I._row.dataDate ? 'info' : 'curve', infoCell('dataDate'), ['dataDate'], infoEdit('dataDate', 'date'));
    if (m.planned !== undefined) add('planned', 'الإنجاز المخطط', 'Planned progress', pc(m.planned), R.disc ? 'disc' : 'curve', ref.disc ? ref.disc.p + '2:' + ref.disc.p + ref.disc.n : '', ['planned']);
    if (m.actual !== undefined) add('actual', 'الإنجاز الفعلي', 'Actual progress', pc(m.actual), R.disc ? 'disc' : 'curve', ref.disc ? ref.disc.a + '2:' + ref.disc.a + ref.disc.n : '', ['actual']);
    if (I.contract) add('contract', 'قيمة العقد', 'Contract value', mil(I.contract), 'info', infoCell('contract'), ['contract'], infoEdit('contract', 'money'));
    if (I.bac) add('bac', 'الميزانية', 'Budget', mil(I.bac), 'info', infoCell('bac'), ['bac'], infoEdit('bac', 'money'));
    if (m.evm && ref.evm) {
      var er = R.evm.rows.length - 1, row = refRow('evm', er);
      if (m.pv !== null && m.pv !== undefined) add('pv', 'القيمة المخططة (آخر شهر)', 'Planned value (last month)', mil(m.pv), 'evm', ref.evm.pv + row, ['spi'], { sheet: R.evm.name, r: row - 1, c: ref.evm.pv.charCodeAt(0) - 65, kind: 'money' });
      if (m.ev !== null && m.ev !== undefined) add('ev', 'القيمة المكتسبة (آخر شهر)', 'Earned value (last month)', mil(m.ev), 'evm', ref.evm.ev + row, ['ev'], { sheet: R.evm.name, r: row - 1, c: ref.evm.ev.charCodeAt(0) - 65, kind: 'money' });
      if (m.ac !== null && m.ac !== undefined) add('ac', 'التكلفة الفعلية (آخر شهر)', 'Actual cost (last month)', mil(m.ac), 'evm', ref.evm.ac + row, ['cpi'], { sheet: R.evm.name, r: row - 1, c: ref.evm.ac.charCodeAt(0) - 65, kind: 'money' });
      if (m.cpi !== undefined) add('cpi', 'مؤشر التكلفة CPI', 'Cost index (CPI)', m.cpi.toFixed(2), 'evm', '', ['cpi', 'ev']);
      if (m.spi !== undefined) add('spi', 'مؤشر الجدول SPI', 'Schedule index (SPI)', m.spi.toFixed(2), 'evm', '', ['spi', 'ev']);
    }
    if (I.contractEnd) add('contractEnd', 'التسليم التعاقدي', 'Contract handover', fmtDate(I.contractEnd, lang), I._row && I._row.contractEnd ? 'info' : 'miles', I._row && I._row.contractEnd ? infoCell('contractEnd') : (ref.miles ? ref.miles.b + refRow('miles', R.miles.rows.length - 1) : ''), ['contractEnd'], I._row && I._row.contractEnd ? infoEdit('contractEnd', 'date') : null);
    if (m.finish) {
      var mrow = refRow('miles', R.miles.rows.length - 1);
      out.push({ id: 'forecastEnd', label: en ? 'Forecast handover' : 'التسليم المتوقع', value: m.forecastEnd ? fmtDate(m.forecastEnd, lang) : (en ? 'Unknown in the file' : 'غير معروف في الملف'), sheet: R.miles.name, cell: ref.miles ? ref.miles.f + mrow : '', status: !m.forecastEnd ? 'unknown' : bad('forecastEnd') ? 'flag' : 'ok', why: bad('forecastEnd') ? (en ? bad('forecastEnd').en : bad('forecastEnd').ar) : '', edit: ref.miles ? { sheet: R.miles.name, r: mrow - 1, c: ref.miles.f.charCodeAt(0) - 65, kind: 'date' } : null });
    }
    (m.options || []).forEach(function (o, k) { add('option' + k, (en ? 'Cost: ' : 'تكلفة: ') + o.name, (en ? 'Cost: ' : 'تكلفة: ') + o.name, mil(o.cost), 'options', '', ['options']); });
    if (m.risks) add('risks', 'المخاطر في المصفوفة', 'Risks on the matrix', String(m.risks.length), 'risks', '', ['risks']);
    if (m.cash) add('collected', 'المحصّل في ورقة التدفق النقدي', 'Collected on the cash sheet', mil(m.cash.received), 'cash', '', ['cash']);
    var used = Object.keys(R).map(function (k) { return R[k].name; });
    var unknownSheets = (book || []).filter(function (sh) { return used.indexOf(sh.name) < 0 && rowsOf(sh).length >= 2; }).map(function (sh) { return sh.name; });
    var problems = (m.checks || []).filter(function (c) { return !c.ok; }).map(function (c) { return { id: c.id || c.key, text: en ? c.en : c.ar, sheet: c.sheet || '', cell: c.cell || '', kind: c.kind || 'check', edit: c.sheet && c.cell && c.r !== undefined && c.c !== undefined ? { sheet: c.sheet, r: c.r, c: c.c } : null }; });
    return { figures: out, problems: problems, notes: (m.notes || []).map(function (n) { return en ? n.en : n.ar; }), unknownSheets: unknownSheets, roles: Object.keys(R).map(function (k) { return { role: k, sheet: R[k].name }; }) };
  }
  /** What moved since the previous report: two analysed workbooks → the rows a committee asks about first. */
  function compare(a, b) {
    if (!a || !b) return null;
    var rows = [], f = function (v) { return v === undefined || v === null ? null : v; };
    var add = function (id, ar, en, va, vb, unit, better) { if (va === null || vb === null || va === undefined || vb === undefined) return; rows.push({ id: id, ar: ar, en: en, a: va, b: vb, d: typeof va === 'number' ? Math.round((vb - va) * 100) / 100 : null, unit: unit, better: better }); };
    add('actual', 'الإنجاز الفعلي', 'Actual progress', f(a.actual), f(b.actual), '%', 'up');
    add('planned', 'الإنجاز المخطط', 'Planned progress', f(a.planned), f(b.planned), '%', '');
    add('gap', 'الفجوة عن المخطط', 'Gap to plan', f(a.gap), f(b.gap), ' نقطة', 'up');
    add('spi', 'مؤشر الجدول SPI', 'SPI', f(a.spi), f(b.spi), '', 'up');
    add('cpi', 'مؤشر التكلفة CPI', 'CPI', f(a.cpi), f(b.cpi), '', 'up');
    add('delay', 'التأخر المتوقع', 'Forecast delay', f(a.delayDays), f(b.delayDays), ' يوماً', 'down');
    var keyR = function (x) { return x.text; }, ra = {}, events = [];
    (a.risks || []).forEach(function (r) { ra[keyR(r)] = r; });
    (b.risks || []).forEach(function (r) { var o = ra[keyR(r)]; if (!o) events.push({ kind: 'riskNew', text: r.text, score: r.score }); else if (o.score !== r.score) events.push({ kind: r.score > o.score ? 'riskUp' : 'riskDown', text: r.text, from: o.score, to: r.score }); });
    var ca = {}; ((a.cos && a.cos.rows) || []).forEach(function (r) { ca[clean(r[0])] = 1; });
    ((b.cos && b.cos.rows) || []).forEach(function (r) { if (!ca[clean(r[0])]) events.push({ kind: 'coNew', text: clean(r[0]) + ': ' + clean(r[1]), value: num(r[b.cos.valueCol]), unit: b.cos.unit }); });
    return { from: a.info.dataDate, to: b.info.dataDate, rows: rows, events: events };
  }

  /** Ties each cause the notes give to the workbook: the discipline it hits (its share of the gap), the milestone that slips
      (its days), and the treatment already recorded for it in the risk register or the next steps. Nothing is invented:
      a cause with no matching row says so. */
  var STOP = /^(تأخر|تأخير|بسبب|منذ|شهر|أشهر|أسابيع|أسبوع|يوماً|أيام|نقص|اعتماد|delay|delayed|late|since|month|months|weeks|days|shortage|lack)$/i;
  function words(t) {
    return String(t || '').replace(/[0-9٠-٩.,،:;()«»"'%\-]/g, ' ').split(/\s+/).map(function (w) { return /[a-z]/i.test(w) ? w.toLowerCase().replace(/(ing|ings|es|ed|s)$/, '') : w.replace(/^(وال|بال|لل|فال|كال|ال|و)/, '').replace(/^(وب|ف)/, ''); })
      .filter(function (w) { return w.length >= 4 && !STOP.test(w); });
  }
  function overlap(a, b) { var B = words(b); return words(a).filter(function (w) { return B.some(function (x) { return x === w || (w.length > 4 && x.length > 4 && (x.indexOf(w) === 0 || w.indexOf(x) === 0)); }); }).length; }
  function explain(m, causes, steps, lang) {
    var ar = lang !== 'en', best = function (list, txt, key) { var b = null, bs = 0; (list || []).forEach(function (x) { var sc = overlap(txt, key(x)); if (sc > bs) { bs = sc; b = x; } }); return b; };
    var gapAbs = Math.abs(m.gap || 0);
    // DASHIO's template names each cause's discipline, milestone and treatment: used as written, nothing matched by words
    if (m.causeLinks) return causes.map(function (c) {
      var nk = function (t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }, kc = nk(c);
      var k = m.causeLinks.find(function (x) { var kx = nk(x.cause); return kx === kc || (kx.length > 12 && (kc.indexOf(kx) === 0 || kx.indexOf(kc) === 0)); }) || {}, d = (m.disc || []).find(function (x) { return x.name === k.disc; }) || null;
      var ms = (m.miles || []).find(function (x) { return x.name === k.mile; }) || null, viaEnd = false;
      if (d && !ms && m.finish) { ms = m.finish; viaEnd = true; }
      return { cause: c, disc: d ? d.name : '', share: d && gapAbs ? Math.round(-d.gapPts / gapAbs * 100) : null, shareFull: d && gapAbs ? -d.gapPts / gapAbs * 100 : null, pts: d ? d.gapPts : null,
        mile: ms ? ms.name : '', days: ms ? ms.delay : null, viaEnd: viaEnd, action: k.action || '', owner: k.owner || '', step: null };
    });
    return causes.map(function (c) {
      var d = best(m.disc, c, function (x) { return x.name; });
      var ms = d ? best(m.miles, d.name, function (x) { return x.name; }) : best(m.miles, c, function (x) { return x.name; }), viaEnd = false;
      if (d && !ms && m.finish) { ms = m.finish; viaEnd = true; }
      var rk = best(m.risks, c, function (x) { return x.text; }), st = best(steps, c, function (x) { return x.what || x; });
      var act = rk && rk.resp ? rk.resp : st ? (st.what || st) : '';
      return { cause: c, disc: d ? d.name : '', share: d && gapAbs ? Math.round(-d.gapPts / gapAbs * 100) : null, shareFull: d && gapAbs ? -d.gapPts / gapAbs * 100 : null, pts: d ? d.gapPts : null,
        mile: ms ? ms.name : '', days: ms ? ms.delay : null, viaEnd: viaEnd, action: act, owner: rk && rk.owner ? rk.owner : st && st.owner ? st.owner : '', step: st && st.what ? st : null };
    });
  }

  /* ---------- words ---------- */
  function arN(n, f) { return n === 1 ? f[0] : n === 2 ? f[1] : n <= 10 ? n + ' ' + f[2] : n + ' ' + f[3]; }
  function dayWord(n, ar) { return ar ? arN(n, ['يوم واحد', 'يومين', 'أيام', 'يوماً']) : n + (n === 1 ? ' day' : ' days'); }
  // a card's colour follows its finding: green only when the figure is on or better than plan or budget (an overrun or a slip is never green)
  function tone(v, good, bad, higherBetter) { return higherBetter ? (v >= good ? 'good' : v <= bad ? 'bad' : 'warn') : (v <= good ? 'good' : v >= bad ? 'bad' : 'warn'); }

  /** Slides for a status deck, in the order an executive reads them. lang 'ar' | 'en'. */
  function slides(m, lang, para, prev) {
    REG = null; LEARN = [];
    try {
      var I0 = m.info || {}, ok0 = function (v) { return v !== null && v !== undefined && isFinite(v) ? v : null; };
      if (m.evm) family([ok0(m.ac), ok0(m.ev), ok0(m.pv), ok0(m.eac), ok0(I0.bac), ok0(m.eac) !== null && ok0(I0.bac) !== null ? m.eac - I0.bac : null, ok0(m.pv) !== null && ok0(m.ev) !== null ? m.pv - m.ev : null]);
      try { slides0(m, lang, para, prev); } catch (e) {}
      learnDone();
      return slides0(m, lang, para, prev);
    } finally { REG = null; LEARN = null; }
  }
  function slides0(m, lang, para, prev) {
    var ar = lang !== 'en', P = para || function (s) { return s; }, out = [], I = m.info;
    var dd = I.dataDate ? fmtDate(I.dataDate, lang) : '';
    var asOf = dd ? (ar ? 'حتى ' + dd : 'As of ' + dd) : '';
    var late = m.delayDays > 0;
    // a figure a failed check put in doubt is never a headline: the slide's title says what disagrees, and its tile says it is unconfirmed
    // the buyer's own file, before they confirmed what was read from it: no figure is a headline yet
    var UNC = m.unconfirmed ? { ok: false, ar: 'أكّد أرقامها أولاً في «ما قرأناه من ملفك»', en: 'confirm its figures first in “What we read from your file”', unconfirmed: true } : null;
    var DSP = m.disputed || {}, dz = function () { for (var i = 0; i < arguments.length; i++) if (DSP[arguments[i]]) return DSP[arguments[i]]; return UNC; };
    // a disputed figure is never a headline: the slide says what disagrees, in full the first time, and by name on the slides after
    var warned = [];
    var warnT = function (c, what, tx) {
      var cA = tx ? tx.ar : c.ar, cE = tx ? tx.en : c.en; // tx: the same check printed in the slide's money format
      if (warned.indexOf(c) >= 0 && what) return ar ? what[0] + ' غير مؤكد: ' + cA : what[1] + ' is unconfirmed: ' + cE.charAt(0).toLowerCase() + cE.slice(1);
      warned.push(c);
      return ar ? 'راجع قبل العرض: ' + cA : 'Check before presenting: ' + cE.charAt(0).toLowerCase() + cE.slice(1);
    };
    var unsure = function (tile, c) { if (c) { tile.note = ar ? 'غير مؤكد: انظر الملحق' : 'Unconfirmed: see the appendix'; tile.tone = 'warn'; } return tile; };
    // one slide that cannot be built is left out and said, the others are built: never a crash
    var safeS = function (id, fn) { try { fn(); } catch (e) { (m.slideErrors = m.slideErrors || []).push({ id: id, msg: String(e && e.message || e).slice(0, 120) }); } };
    // dashboard
    safeS('dash', function () {
    if (m.actual !== undefined) {
      var tiles = [];
      tiles.push(unsure({ key: 'gap', label: ar ? 'الإنجاز الفعلي' : 'Actual progress', value: f1(m.actual) + '%', note: ar ? 'المخطط ' + f1(m.planned) + '%' : 'Planned ' + f1(m.planned) + '%', tone: tone(m.gap, 0, -5, true), bar: { plan: m.planned, actual: m.actual } }, dz('actual', 'planned')));
      if (m.spi !== undefined) tiles.push(unsure({ key: 'spi', label: ar ? 'مؤشر الجدول SPI' : 'Schedule index (SPI)', value: m.spi.toFixed(2), note: ar ? (m.spi < 1 ? 'كل يوم عمل ينجز ' + Math.round(m.spi * 100) + '% من المخطط' : 'متقدم على الخطة') : (m.spi < 1 ? 'Each day delivers ' + Math.round(m.spi * 100) + '% of plan' : 'Ahead of plan'), tone: tone(m.spi, 1, 0.9, true) }, m.evm ? dz('spi', 'ev') : dz('actual', 'planned')));
      if (m.cpi !== undefined) tiles.push(unsure({ key: 'cpi', label: ar ? 'مؤشر التكلفة CPI' : 'Cost index (CPI)', value: m.cpi.toFixed(2), note: m.eac ? (function () { var FT = family([m.eac, I.bac]), t = function (v) { return fA(v, FT, lang).replace(/^SAR /, ''); }; return ar ? 'متوقعة ' + t(m.eac) + '، الميزانية ' + t(I.bac) : 'Final cost ' + t(m.eac) + ', budget ' + t(I.bac); })() : '', tone: tone(m.cpi, 1, 0.95, true) }, dz('cpi', 'ev')));
      if (m.marginAfterPct !== undefined) tiles.push(unsure({ label: late ? (ar ? 'هامش الربح بعد التأخير' : 'Margin after delay') : (ar ? 'هامش الربح المتوقع' : 'Forecast margin'), value: m.marginAfterPct.toFixed(1) + '%', note: late ? (ar ? f1(m.marginNowPct) + '% قبل ' + (m.overrun > 0 && m.penalty > 0 ? 'الغرامة ومصاريف المدة الإضافية' : m.overrun > 0 ? 'مصاريف المدة الإضافية' : 'الغرامة') + '، و' + f1(m.marginBasePct) + '% عند التعاقد' : f1(m.marginNowPct) + '% before ' + (m.overrun > 0 && m.penalty > 0 ? 'penalty and extra-time overheads' : m.overrun > 0 ? 'extra-time overheads' : 'penalty') + ', ' + f1(m.marginBasePct) + '% at contract') : (ar ? f1(m.marginBasePct) + '% عند التعاقد' : f1(m.marginBasePct) + '% at contract'), tone: tone(m.marginAfterPct - m.marginBasePct, 0, -2, true) }, dz('margin', 'contract', 'eac')));
      if (m.forecastEnd) tiles.push(unsure({ label: ar ? 'التسليم المتوقع' : 'Forecast handover', value: ar ? fmtDate(m.forecastEnd, lang, true) : MON.en[m.forecastEnd.getUTCMonth()].slice(0, 3) + ' ' + m.forecastEnd.getUTCFullYear(), note: late ? (ar ? 'متأخر ' + dayWord(m.delayDays, true) : m.delayDays + ' days after contract') : m.earlyDays > 0 ? (ar ? 'قبل الموعد التعاقدي بـ' + dayWord(m.earlyDays, true) : m.earlyDays + ' days before contract') : (ar ? 'في الموعد التعاقدي' : 'On the contract date'), tone: late ? (m.delayDays > 30 ? 'bad' : 'warn') : 'good' }, dz('forecastEnd')));
      var side = [];
      (m.risks || []).slice(0, 3).forEach(function (r) { side.push({ no: r.no, text: r.text, score: r.score, level: r.level }); });
      var foot = [];
      if (I.safeHours) foot.push(ar ? fM(I.safeHours / 1e6) + ' ساعة عمل آمنة' + (I.lti === 0 ? ' بلا حوادث مضيعة للوقت' : '') : fMe(I.safeHours / 1e6) + ' safe man-hours' + (I.lti === 0 ? ', no lost-time injury' : ''));
      var t = ar ? 'الإنجاز ' + f1(m.actual) + '% مقابل ' + f1(m.planned) + '% مخطط' + (late ? '، والتسليم المتوقع ' + fmtDate(m.forecastEnd, lang) + ' بتأخر ' + dayWord(m.delayDays, true) : '')
        : 'Progress is ' + f1(m.actual) + '% against ' + f1(m.planned) + '% planned' + (late ? '; handover is forecast on ' + fmtDate(m.forecastEnd, lang) + ', ' + m.delayDays + ' days late' : '');
      if (dz('actual', 'planned', 'gap', 'forecastEnd')) t = warnT(dz('actual', 'planned', 'gap', 'forecastEnd'), ['الإنجاز', 'Progress']);
      out.push({ kind: 'dash', id: 'dash', auto: true, kicker: (ar ? 'لوحة المؤشرات' : 'Dashboard') + (asOf ? ' · ' + asOf : '') + (m.ok ? '' : (ar ? ' · في الملف أرقام لا تتفق، انظر الملحق' : ' · figures in the file disagree, see the appendix')), title: P(t), tiles: tiles, risks: side, foot: foot.map(P),
        curve: m.curve ? curveData(m, lang, true) : null });
    }
    });
    // S-curve
    safeS('scurve', function () {
    if (m.curve) {
      var ttl = late ? (ar ? 'بالوتيرة الحالية ينتهي المشروع في ' + fmtDate(m.forecastEnd, lang) + '، بعد الموعد التعاقدي بـ' + dayWord(m.delayDays, true) : 'At the current pace the project finishes on ' + fmtDate(m.forecastEnd, lang) + ', ' + m.delayDays + ' days after the contract date')
        : m.gap > 0.5 ? (ar ? 'التقدم يسبق المنحنى المخطط بـ' + f1(m.gap) + ' نقطة' + (m.earlyDays > 0 ? '، والتسليم المتوقع قبل الموعد بـ' + dayWord(m.earlyDays, true) : '') : 'Progress is ' + f1(m.gap) + ' points ahead of the planned curve' + (m.earlyDays > 0 ? ', and handover is forecast ' + m.earlyDays + ' days early' : ''))
        : (ar ? 'التقدم يسير وفق المنحنى المخطط' : 'Progress is following the planned curve');
      var tk = ar ? 'الفجوة اليوم ' + f1(Math.abs(m.gap)) + ' نقطة' + (m.spi !== undefined ? '، ومؤشر الجدول ' + m.spi.toFixed(2) : '') + '. ' + (late ? 'الخط المتقطع يفترض استمرار التأخر الحالي في كل الأعمال دون معالجة.' : '')
        : 'The gap today is ' + f1(Math.abs(m.gap)) + ' points' + (m.spi !== undefined ? ' and SPI is ' + m.spi.toFixed(2) : '') + '. ' + (late ? 'The dashed line assumes every discipline keeps its current delay.' : '');
      var rec = m.bestOption && m.options && m.bestOption !== m.options[0] && !dz('options', 'forecastEnd', 'contractEnd') ? m.bestOption : null;
      if (late && m.spi !== undefined && !(m.curve && m.curve.forecast)) tk = ar ? 'مؤشر الجدول ' + m.spi.toFixed(2) + (m.forecastEnd ? '. التسليم المتوقع في ورقة المراحل ' + fmtDate(m.forecastEnd, lang, true) + '.' : '.') : 'SPI is ' + m.spi.toFixed(2) + (m.forecastEnd ? '. The milestones sheet forecasts handover in ' + fmtDate(m.forecastEnd, lang, true) + '.' : '.');
      else if (late && m.spi !== undefined) tk = ar ? 'مؤشر الجدول ' + m.spi.toFixed(2) + '. منحنى «المتوقع» يفترض بقاء التأخر الحالي في كل الأعمال، فيبلغ 100% في ' + fmtDate(m.forecastEnd, lang, true) + '.' + (rec ? ' ' + rec.name + ' تقرّب التسليم إلى ' + fmtDate(rec.end, lang) + '.' : '')
        : 'SPI ' + m.spi.toFixed(2) + '. At today\'s delays the forecast reaches 100% in ' + fmtDate(m.forecastEnd, lang, true) + (rec ? '; the ' + rec.name.toLowerCase() + ' brings handover to ' + fmtDate(rec.end, lang) + '.' : '.');
      var cDz = dz('curve', 'forecastEnd');
      if (cDz) ttl = warnT(cDz, ['المنحنى', 'The S-curve']);
      if (late && !(m.spi !== undefined)) tk = '';
      out.push({ kind: 'scurve', id: 'scurve', auto: true, kicker: (ar ? 'منحنى التقدم' : 'Progress S-curve') + (asOf ? ' · ' + asOf : ''), title: P(ttl), data: curveData(m, lang, false), bigKey: 'gap', bigTone: tone(m.gap, 0, -5, true), big: (m.gap > 0 ? '+' : '-') + f1(Math.abs(m.gap)), bigLabel: (ar ? 'نقطة عن المخطط' + (dd ? ' حتى ' + dd : '') : 'points against plan') + (cDz || dz('actual', 'planned', 'gap') ? (ar ? '، غير مؤكدة' : ', unconfirmed') : ''), takeaway: P(tk.trim()) });
    }
    });
    // decision: the options side by side, with what the committee is asked for
    safeS('decision', function () {
    // the engine decided which option the deck asks for (m.decided): the slide is written from that option alone; still undecided, no decision slide
    var chosen = m.decided ? (m.choice && m.showDecision ? m.choice : null) : (m.bestOption && m.options && m.bestOption !== m.options[0] ? m.bestOption : null);
    if (m.options && m.options.length >= 2 && chosen) {
      var base = m.options[0], best = chosen, save = r1(base.total - best.total), gain = base.delay - best.delay, isBase = best === base;
      // beside the option asked for: going on as now, or (when going on as now is asked for) the cheapest other option
      var other = isBase ? m.options.slice(1).reduce(function (b, o) { return o.total !== null && (b === null || o.total < b.total) ? o : b; }, null) || m.options[1] : base;
      var oD = other.delay !== null && best.delay !== null ? other.delay - best.delay : 0, oS = other.total !== null && best.total !== null ? other.total - best.total : 0;
      var ttlD = dz('options', 'forecastEnd', 'contractEnd') ? warnT(dz('options', 'forecastEnd', 'contractEnd'), ['قرار الخيارات', 'The options decision'])
        // the title names the option asked for and no other: the one beside it is on the cards
        : isBase ? (ar ? 'نطلب الموافقة على ' + best.name + ': دون تكلفة تدارك، وأثره المالي ' + fM(best.total) + ' ر.س' + (best.delay > 0 ? ' والتأخر المتوقع ' + dayWord(best.delay, true) : '')
            : 'We ask you to agree to ' + best.name.toLowerCase() + ': no recovery cost, SAR ' + fMe(best.total) + ' in all' + (best.delay > 0 ? ' and ' + best.delay + ' days late' : ''))
        : save > 0 ? (ar ? 'نطلب اعتماد ' + best.name + ': توفر ' + fM(save) + ' ر.س' + (gain > 0 ? ' وتقرّب التسليم ' + dayWord(gain, true) : '') : 'We ask you to approve the ' + best.name.toLowerCase() + ': it saves SAR ' + fMe(save) + (gain > 0 ? ' and brings handover ' + gain + ' days closer' : ''))
        : (ar ? 'نطلب اعتماد ' + best.name + ': أثرها المالي أكبر بـ' + fM(-save) + ' ر.س' + (gain > 0 ? ' وتقرّب التسليم ' + dayWord(gain, true) : '') : 'We ask you to approve the ' + best.name.toLowerCase() + ': it costs SAR ' + fMe(-save) + ' more in all' + (gain > 0 ? ' and brings handover ' + gain + ' days closer' : ''));
      out.push({ kind: 'decision', id: 'decision', auto: true, kicker: ar ? 'القرار المطلوب' + (m.moneyTime ? ' · مال مقابل وقت' : '') : 'Decision needed' + (m.moneyTime ? ' · money against time' : ''),
        title: P(ttlD),
        // the comparison favours another option than the one asked for: said plainly on the slide
        favoured: m.favoured && m.favoured !== best ? { name: P(m.favoured.name), total: m.favoured.total, keptTotal: best.total } : null,
        // the option asked for comes first, with its own figures, then the one beside it; the rest follow (the slide shows the first two)
        options: [best, other].concat(m.options.filter(function (o) { return o !== best && o !== other; })).map(function (o) { return { name: P(o.name), base: o === base, note: P(o.note), end: fmtDate(o.end, lang), delay: o.delay, cost: o.cost, penalty: o.penalty, overhead: o.overhead, total: o.total, best: o === best && !dz('options', 'forecastEnd', 'contractEnd') }; }),
        penaltyK: I.penaltyK, overheadM: I.overheadM, asks: [] });
    }
    else if (m.decided) { /* the buyer has not said which option the deck asks for: no slide asks for one */ }
    else if (m.options && m.options.length >= 2) {
      var b0 = m.options[0], alt = m.options.slice(1).filter(function (o) { return o.delay !== null && b0.delay !== null && o.delay < b0.delay; })[0];
      if (alt) {
        var extra = r1(alt.total - b0.total), gn = b0.delay - alt.delay;
        out.push({ kind: 'decision', id: 'decision', auto: true, kicker: ar ? 'القرار المطلوب · مال مقابل وقت' : 'Decision needed · money against time',
          title: P(dz('options', 'forecastEnd', 'contractEnd') ? warnT(dz('options', 'forecastEnd', 'contractEnd'), ['قرار الخيارات', 'The options decision']) : ar ? alt.name + ' تكلف ' + fM(extra) + ' ر.س أكثر وتقرّب التسليم ' + dayWord(gn, true) + ': القرار للجنة' : 'The ' + alt.name.toLowerCase() + ' costs SAR ' + fMe(extra) + ' more and brings handover ' + gn + ' days closer: the committee decides'),
          options: [alt, b0].concat(m.options.filter(function (o) { return o !== alt && o !== b0; })).map(function (o) { return { name: P(o.name), note: P(o.note), end: fmtDate(o.end, lang), delay: o.delay, cost: o.cost, penalty: o.penalty, overhead: o.overhead, total: o.total, best: false }; }),
          penaltyK: I.penaltyK, overheadM: I.overheadM, asks: [], tradeoff: true });
      }
    }
    });
    // risks
    safeS('risk', function () {
    if (m.risks && m.risks.length) {
      var hi = m.risks.filter(function (r) { return r.level === 'high'; }).length, n = m.risks.length;
      var nW = n + ' ' + (n <= 10 ? 'مخاطر' : 'خطراً');
      var rt = ar ? (hi ? (hi === 1 ? 'خطر واحد' : hi === 2 ? 'خطران' : hi + ' مخاطر') + ' من ' + nW + ' في المنطقة الحمراء، أعلاها ' + m.risks[0].text : 'لا خطر في المنطقة الحمراء من ' + nW + ' مسجلة')
        : (hi ? hi + ' of ' + n + ' risks are red; the highest is ' + m.risks[0].text.charAt(0).toLowerCase() + m.risks[0].text.slice(1) : 'None of the ' + n + ' risks is red');
      if (dz('risks')) rt = warnT(dz('risks'), ['المخاطر', 'The risks']);
      out.push({ kind: 'risk', id: 'risk', auto: true, kicker: ar ? 'مصفوفة المخاطر' : 'Risk matrix', title: P(rt), risks: m.risks.slice(0, 6).map(function (r) { return { no: r.no, text: P(r.text), owner: P(r.owner), resp: P(r.resp), p: r.p, i: r.i, score: r.score, level: r.level }; }) });
    }
    });
    // cash: last months of certified, received and cost
    safeS('cash', function () {
    if (m.cash) {
      var C = m.cash, cc = C.cols.findIndex(function (x) { return RE.certified.test(x.name) && !ADV.test(x.name); }), rc = C.cols.findIndex(function (x) { return RE.received.test(x.name) && !ADV.test(x.name); }), ac2 = C.cols.findIndex(function (x) { return RE.ac.test(x.name); });
      var sum = function (j) { return r1(C.cols[j].values.reduce(function (s2, v) { return s2 + (v || 0); }, 0)); }, nM = C.cats.length;
      var cert = sum(cc), recv = sum(rc), cost = ac2 >= 0 ? sum(ac2) : null;
      // one definition for every figure on the slide: G = Σ cost − Σ collected (or Σ certified − Σ collected with no cost column)
      // one money format for the slide's line of figures (title, big figure, takeaway and chart), from the smallest of them; each figure is
      // worked out from the exact sums and rounded once where it is printed
      var hasB = C.basis === 'gross' || C.basis === 'net' || C.basis === 'netAll';
      var RB0 = hasB ? retentionChain(cert, recv, I.retention || 0, C.basis, lang, null, C.advance) : null;
      var FS = moneyFmt([cert, recv, cost, cost !== null ? cost - recv : null, RB0 ? RB0.gross : null, RB0 ? RB0.held : null, RB0 ? RB0.adv : null, RB0 ? RB0.net : null, RB0 ? RB0.owed : cert - recv].concat(dz('cash') && dz('cash').vals ? dz('cash').vals : []));
      C.fmt = FS;
      var RB = hasB ? retentionChain(cert, recv, I.retention || 0, C.basis, lang, FS, C.advance) : null, Am = function (v) { return fA(v, FS, lang); };
      var CW = cost !== null ? cashWords(cost, recv, true, lang, FS) : RB ? cashWords(RB.net, recv, 'net', lang, FS) : cashWords(cert, recv, false, lang, FS), gapC = CW.g;
      var cats2 = C.cats.map(function (d) { return d instanceof Date ? shortMonth(d, lang) : d; });
      var ttlC = cost !== null && CW.kind === 'gap' ? (ar ? 'صرفنا ' + Am(cost) + ' في ' + nM + ' أشهر وحصّلنا ' + Am(recv) + ': فجوة ' + CW.amt + ' يموّلها المقاول' : 'We spent ' + Am(cost) + ' in ' + nM + ' months and collected ' + Am(recv) + ', leaving a gap of ' + CW.amt + ' that we fund ourselves')
        : cost !== null && CW.kind === 'surplus' ? (ar ? 'صرفنا ' + Am(cost) + ' في ' + nM + ' أشهر وحصّلنا ' + Am(recv) + ': فائض ' + CW.amt + ' فوق التكلفة' : 'We spent ' + Am(cost) + ' in ' + nM + ' months and collected ' + Am(recv) + ', a surplus of ' + CW.amt + ' over cost')
        : cost !== null ? (ar ? 'صرفنا ' + Am(cost) + ' في ' + nM + ' أشهر وحصّلنا مثلها: لا فجوة نقدية' : 'We spent ' + Am(cost) + ' in ' + nM + ' months and collected the same: no cash gap')
        : RB ? (ar ? 'حصّلنا ' + Am(recv) + ' من صافٍ مستحق ' + Am(RB.net) + (RB.adv ? ' بعد المحتجزات والدفعة المقدمة' : ' بعد المحتجزات') + ' في ' + nM + ' أشهر' : 'We collected ' + Am(recv) + ' of ' + Am(RB.net) + ' net payable after retention' + (RB.adv ? ' and advance' : '') + ' in ' + nM + ' months')
        : (ar ? 'حصّلنا ' + Am(recv) + ' من ' + Am(cert) + ' مستخلصات معتمدة في ' + nM + ' أشهر' : 'We collected ' + Am(recv) + ' of ' + Am(cert) + ' certified in ' + nM + ' months');
      if (dz('cash')) { var cz0 = dz('cash'); ttlC = warnT(cz0, ['التدفق النقدي', 'The cash flow'], cz0.re ? cz0.re(FS) : null); }
      // the certified total is never given a basis word it was not computed on: before/after retention only where the file says which
      // who said which basis: the buyer's answer or the column heading, said on the slide; without either the slide names no basis
      var bW = { gross: I.retention ? (RB && RB.adv ? ['قبل خصم المحتجز والدفعة المقدمة', 'before retention and the advance'] : ['قبل خصم المحتجز', 'before retention']) : ['قبل استرداد الدفعة المقدمة', 'before the advance is recovered'], net: [RB && RB.adv ? 'بعد خصم المحتجز وقبل استرداد الدفعة المقدمة' : 'بعد خصم المحتجز', RB && RB.adv ? 'after retention and before the advance is recovered' : 'after retention'], netAll: [I.retention ? 'بعد خصم المحتجز واسترداد الدفعة المقدمة' : 'بعد استرداد الدفعة المقدمة', I.retention ? 'after retention and the advance recovered' : 'after the advance recovered'] }[C.basis];
      // the slide is read by the client or the consultant, not by the person who made it: it states the basis as a fact (the retention line says
      // «قبل المحتجزات» / «بعد حجز») and never addresses the maker; who confirmed the basis, and when, is written in the speaker notes
      var whenB = fmtDate(new Date(), lang);
      var noteB = !bW ? (C.basisWhy === 'buyerUnknown' ? (ar ? 'قال معدّ العرض على شاشة التأكيد في ' + whenB + ' إنه لا يعرف إن كانت مبالغ الأشهر في الملف قبل خصم المحتجز أم بعده، فلا تذكر الشريحة أساساً.' : 'On the confirm screen on ' + whenB + ', the person who made this deck said they do not know whether the monthly amounts in the file are before or after retention, so the slide gives no basis.')
          : C.basisWhy === 'ask' ? (ar ? 'لم يُجب معدّ العرض بعد عن سؤال مبالغ الأشهر (قبل خصم المحتجز أم بعده)، فلا تذكر الشريحة أساساً.' : 'The person who made this deck has not yet answered whether the monthly amounts are before or after retention, so the slide gives no basis.') : '')
        : C.basisWhy === 'buyer' ? (ar ? 'أكّد معدّ العرض على شاشة التأكيد في ' + whenB + ' أن مبالغ الأشهر في الملف ' + bW[0] + (C.ask && C.ask.pre === C.basis ? '، كما يقول الملف نفسه' : '') + '. الأداة لا تستنتج هذا الأساس من الأرقام.' : 'On the confirm screen on ' + whenB + ', the person who made this deck confirmed that the monthly amounts in the file are ' + bW[1] + (C.ask && C.ask.pre === C.basis ? ', as the file itself says' : '') + '. The tool does not infer this basis from the figures.')
        : C.basisWhy === 'sample' ? (ar ? 'هذا مثال مرفق بالأداة، ومبالغ الأشهر فيه ' + bW[0] + '.' : 'This is the example that comes with the tool; its monthly amounts are ' + bW[1] + '.') : '';
      var lostW = I.retention ? ['المحتجزات ' + f1(I.retention) + '%', 'Retention is ' + f1(I.retention) + '%'] : ['في الملف دفعة مقدمة', 'The file has an advance payment'];
      var whyU = C.basisWhy === 'advance' ? (ar ? ' الملف يذكر دفعة مقدمة ولا يبيّن ما استُرد منها من المستخلصات، فلم أحسب الصافي المستحق.' : ' The file names an advance payment but not what was recovered from the certificates, so the net payable is not worked out.')
        : C.basisWhy === 'buyerUnknown' ? (ar ? ' لم يُحدَّد إن كانت مبالغ الأشهر قبل الخصم أم بعده، فلا تذكر الشريحة أساساً.' : ' Whether the monthly amounts are before or after it is not known, so no basis is given.')
        : (ar ? ' لم يتأكد بعد إن كانت مبالغ الأشهر قبل الخصم أم بعده.' : ' Whether the monthly amounts are before or after it is not confirmed yet.');
      var tkC = RB ? RB.text : I.retention || C.basisWhy === 'advance' || C.ask ? (ar ? 'المستخلصات المعتمدة ' + Am(cert) + '، والمحصّل منها ' + Am(recv) + '. ' + lostW[0] + '.' + whyU : 'Certified ' + Am(cert) + ', of which ' + Am(recv) + ' collected. ' + lostW[1] + '.' + whyU)
        : (ar ? 'المستخلصات المعتمدة ' + Am(cert) + '، والمحصّل منها ' + Am(recv) + '.' : 'Certified ' + Am(cert) + ', of which ' + Am(recv) + ' collected.');
      // the title subtracts the full values; if the two rounded figures it shows do not give the rounded difference, the slide says so
      var outC = cost !== null ? cost : RB ? RB.net : cert, roundedC = CW.kind !== 'none' && Math.abs(fI(outC, FS) - fI(recv, FS)) !== Math.abs(fI(gapC, FS));
      // a small project's months are shown in thousands, so no bar or running gap reads 0.1 or -0.0
      var KC = FS.k ? 1000 : 1, sc = function (v) { return v === null || v === undefined ? v : Math.round(v * KC * 1e6) / 1e6; };
      var rowL = ar ? 'التكلفة − المحصّل تراكمياً (السالب فائض)' : 'Cost − collected, running (negative is a surplus)';
      out.push({ kind: 'scurve', id: 'cash', auto: true, rounded: roundedC, roundK: FS.k, roundDec: FS.dec, kicker: (ar ? 'التدفق النقدي' : 'Cash flow') + ' · ' + (KC > 1 ? (ar ? 'ألف ر.س في الشهر' : 'SAR k a month') : (ar ? 'مليون ر.س في الشهر' : 'SAR m a month')), title: P(ttlC),
        data: { type: 'bar', dir: 'col', catHead: '', cats: cats2, series: C.cols.map(function (x) { return { name: x.name, values: x.values.map(sc) }; }), pct: false, unitText: '', plan: -1, actual: -1, time: true, skip: 1, dec: FS.k ? 0 : FS.dec, table: true, tableLabel: ar ? 'القيم الشهرية' + (ac2 >= 0 ? '، و' + rowL + ' بالأحمر' : '') : 'Monthly values' + (ac2 >= 0 ? ', with ' + rowL.charAt(0).toLowerCase() + rowL.slice(1) + ' in red' : ''), palette: ['bar2', 'chart2', 'hero'], under: ac2 >= 0 ? { label: rowL, values: (function () { var run = 0, n0 = C.cols[ac2].values.length; return C.cols[ac2].values.map(function (v, i) { run += (v || 0) - (C.cols[rc].values[i] || 0); return sc(i === n0 - 1 ? gapC : run); }); })() } : null },
        bigKey: 'cash', bigTone: CW.kind === 'gap' ? 'bad' : 'good', big: CW.big, bigLabel: CW.label + (dz('cash') ? (ar ? '، غير مؤكدة' : ', unconfirmed') : ''), takeaway: P(tkC), speaker: noteB, cashSlide: true, cashSign: { g: gapC, kind: CW.kind, basis: C.basis || 'none', chain: RB ? RB.ints : null, fmt: FS } });
    }
    });
    // what changed since the last report
    safeS('changes', function () {
    var comp = prev ? compare(prev, m) : null;
    if (comp && comp.rows.length) {
      var gd = comp.rows.find(function (r) { return r.id === 'delay'; }), da = comp.rows.find(function (r) { return r.id === 'actual'; }), dp = comp.rows.find(function (r) { return r.id === 'planned'; });
      var mon = comp.from ? fmtDate(comp.from, lang, true).split(' ')[0] : (ar ? 'الشهر الماضي' : 'last month');
      var tc = ar ? 'منذ تقرير ' + mon + ': أنجزنا ' + f1(da.d) + ' نقطة مقابل ' + f1(dp.d) + ' مخططة' + (gd && gd.d > 0 ? '، وزاد التأخر المتوقع ' + dayWord(gd.d, true) : gd && gd.d < 0 ? '، وقلّ التأخر المتوقع ' + dayWord(-gd.d, true) : '')
        : 'Since the ' + mon + ' report we gained ' + f1(da.d) + ' points against ' + f1(dp.d) + ' planned' + (gd && gd.d > 0 ? ', and the forecast delay grew by ' + gd.d + ' days' : '');
      out.push({ kind: 'changes', id: 'changes', auto: true, kicker: ar ? 'ما تغيّر منذ التقرير السابق' : 'What changed since the last report', title: P(tc), from: fmtDate(comp.from, lang, true), to: fmtDate(comp.to, lang, true), rows: comp.rows,
        events: comp.events.map(function (e) { return P(ar ? (e.kind === 'riskNew' ? 'خطر جديد: ' + e.text + ' (درجته ' + e.score + ' من 25)' : e.kind === 'riskUp' ? 'ارتفع خطر «' + e.text + '» من ' + e.from + ' إلى ' + e.to : e.kind === 'riskDown' ? 'انخفض خطر «' + e.text + '» من ' + e.from + ' إلى ' + e.to : 'أمر تغيير جديد ' + e.text + (e.value ? ' (' + e.value.toLocaleString('en-US') + ' ' + (e.unit || '') + ')' : ''))
          : (e.kind === 'riskNew' ? 'New risk: ' + e.text + ' (score ' + e.score + ' of 25)' : e.kind === 'riskUp' ? 'Risk “' + e.text + '” rose from ' + e.from + ' to ' + e.to : e.kind === 'riskDown' ? 'Risk “' + e.text + '” fell from ' + e.from + ' to ' + e.to : 'New change order ' + e.text)); }) });
    }
    });
    // disciplines: who makes up the gap
    safeS('disc', function () {
    if (m.disc) {
      var dsorted = m.disc.slice().sort(function (x, y) { return x.gapPts - y.gapPts; }), t2 = dsorted.slice(0, 2), t2sum = r1(-(t2[0].gapPts + t2[1].gapPts)), lead = dsorted[dsorted.length - 1];
      var discTitle = m.gap < 0 && t2[0].gapPts < 0 && t2[1].gapPts < 0
        ? (ar ? '«' + t2[0].name + '» و«' + t2[1].name + '» وحدهما ' + f1(t2sum) + ' من ' + f1(Math.abs(m.gap)) + ' نقاط الفجوة' : '“' + t2[0].name + '” and “' + t2[1].name + '” alone account for ' + f1(t2sum) + ' of the ' + f1(Math.abs(m.gap)) + '-point gap')
        : m.gap < 0 ? (ar ? '«' + t2[0].name + '» وحدها ' + f1(-t2[0].gapPts) + ' من ' + f1(Math.abs(m.gap)) + ' نقاط الفجوة' : '“' + t2[0].name + '” alone accounts for ' + f1(-t2[0].gapPts) + ' of the ' + f1(Math.abs(m.gap)) + '-point gap')
        : (ar ? 'الإنجاز يسبق المخطط بـ' + f1(m.gap) + ' نقطة، وأكثر ما يتقدم «' + lead.name + '»' : 'Progress is ' + f1(m.gap) + ' points ahead of plan, led by ' + lead.name);
      if (dz('actual', 'planned', 'gap', 'disc')) discTitle = warnT(dz('disc', 'actual', 'planned', 'gap'), ['الإنجاز حسب الأعمال', 'Progress by discipline']);
      var r10 = function (v) { return Math.round(v * 10) / 10; }; var roundedD = Math.abs(r10(-t2[0].gapPts) + r10(-t2[1].gapPts) - r10(t2sum)) > 0.001;
      out.push({ kind: 'disc', id: 'disc', auto: true, rounded: roundedD, kicker: ar ? 'الإنجاز حسب الأعمال · موزون بقيمتها' : 'Progress by discipline · weighted by value',
        title: P(discTitle),
        rows: m.disc.map(function (d) { return { name: P(d.name), w: d.w, p: d.p, a: d.a, gap: d.aBlank || d.pBlank ? null : d.gapPts, aBlank: d.aBlank, pBlank: d.pBlank, aBad: d.aBad, pBad: d.pBad }; }), total: { w: m.weights, p: m.planned, a: m.actual, gap: m.gap } });
    }
    });
    // milestones: contract date against forecast
    safeS('miles', function () {
    if (m.miles && m.miles.length) {
      var open1 = m.miles.filter(function (x) { return !x.done && x.delay > 0; }).sort(function (x, y) { return y.delay - x.delay; })[0];
      var nf = m.milesNoForecast || [];
      var tm = ar ? (open1 ? 'أكبر تأخر في «' + open1.name + '»: ' + dayWord(open1.delay, true) : nf.length ? 'لا تأخر في المراحل التي لها تاريخ متوقع' : 'لا تأخر في المراحل') + (m.finish && m.finish !== open1 && m.delayDays > 0 ? '، والتسليم الابتدائي متأخر ' + dayWord(m.delayDays, true) : '')
        : (open1 ? 'The biggest slip is “' + open1.name + '”: ' + open1.delay + ' days' : nf.length ? 'No milestone with a forecast date is late' : 'No milestone is late') + (m.finish && m.finish !== open1 && m.delayDays > 0 ? '; handover is ' + m.delayDays + ' days late' : '');
      if (nf.length) tm += ar ? '، و' + (nf.length === 1 ? '«' + nf[0].name + '» بلا تاريخ متوقع في الملف' : arN(nf.length, ['مرحلة', 'مرحلتان', 'مراحل', 'مرحلة']) + ' بلا تاريخ متوقع في الملف') : (nf.length === 1 ? '; “' + nf[0].name + '” has no forecast date in the file' : '; ' + nf.length + ' milestones have no forecast date in the file');
      if (dz('miles', 'forecastEnd')) tm = warnT(dz('miles', 'forecastEnd'), ['المراحل', 'The milestones']);
      out.push({ kind: 'miles', id: 'miles', auto: true, kicker: ar ? 'المراحل الرئيسية · التعاقدي والمتوقع' : 'Key milestones · contract and forecast', title: P(tm), dataDate: I.dataDate, start: I.start,
        rows: m.miles.map(function (x) { return { name: P(x.name), base: x.base, fc: x.fc, baseT: fmtDate(x.base, lang), fcT: fmtDate(x.fc, lang), delay: x.delay, done: x.done, stateT: x.done ? (x.delay > 0 ? (ar ? 'اكتمل متأخراً ' + dayWord(x.delay, true) : 'Done, ' + x.delay + ' days late') : (ar ? 'اكتمل في موعده' : 'Done on time')) : x.delay > 0 ? (ar ? 'متأخر ' + dayWord(x.delay, true) : x.delay + ' days late') : x.delay < 0 ? (ar ? 'قبل الموعد بـ' + dayWord(-x.delay, true) : -x.delay + ' days early') : !x.fc ? (ar ? 'بلا تاريخ متوقع' : 'No forecast') : (ar ? 'في الموعد' : 'On time') }; }) });
    }
    });
    // earned value
    safeS('evm', function () {
    if (m.evm && m.cpi !== undefined) {
      var ecats = m.evm.cats.map(function (d) { return d instanceof Date ? shortMonth(d, lang) : d; });
      out.push({ kind: 'scurve', id: 'evm', auto: true, kicker: ar ? 'القيمة المكتسبة · مليون ر.س تراكمي' : 'Earned value · SAR m, cumulative',
        title: P(dz('ev', 'cpi') ? warnT(dz('ev', 'cpi'), ['مؤشر التكلفة', 'The cost index']) : ar ? 'كل ريال صُرف أنتج ' + m.cpi.toFixed(2) + ' ريال من العمل، والمنجز ' + (m.ev >= m.pv ? 'أكثر' : 'أقل') + ' من المخطط بـ' + fM(Math.abs(m.pv - m.ev)) + '' : 'Each riyal spent bought ' + m.cpi.toFixed(2) + ' of work, and work done is SAR ' + fMe(Math.abs(m.pv - m.ev)) + ' ' + (m.ev >= m.pv ? 'ahead of' : 'behind') + ' plan'),
        data: { type: 'line', dir: 'col', catHead: '', cats: ecats, series: [{ name: ar ? 'القيمة المخططة PV' : 'Planned value (PV)', values: m.evm.pv }, { name: ar ? 'القيمة المكتسبة EV' : 'Earned value (EV)', values: m.evm.ev }, { name: ar ? 'التكلفة الفعلية AC' : 'Actual cost (AC)', values: m.evm.ac }], pct: false, unitText: '', plan: 0, actual: 1, time: true, skip: 3, palette: ['muted', 'chart2', 'hero'], min: Math.floor(Math.min.apply(null, m.evm.ev) / 20) * 20, marks: [{ s: 0, i: m.evm.pv.length - 1, pos: 't' }, { s: 1, i: m.evm.pv.length - 1, pos: 'b' }] },
        bigKey: 'cpi', bigTone: tone(m.cpi, 1, 0.95, true), big: m.cpi.toFixed(2), bigLabel: (ar ? 'مؤشر التكلفة CPI' : 'Cost index (CPI)') + (dz('ev', 'cpi') ? (ar ? '، غير مؤكد' : ', unconfirmed') : ''),
        takeaway: P((function () { var eacOk = m.eac !== undefined && isFinite(m.eac) && !dz('eac', 'ev', 'cpi'), FE = moneyFmt([m.ac, m.ev, ar ? null : m.pv].concat(eacOk ? [m.eac, I.bac, m.eac - I.bac] : [])), A2 = function (v) { return fA(v, FE, lang); }; // one money line, one unit and precision
            return ar ? 'صرفنا ' + A2(m.ac) + ' على عمل قيمته ' + A2(m.ev) + '.' + (eacOk ? ' إذا بقي المؤشر كما هو تبلغ التكلفة النهائية ' + A2(m.eac) + '، أي ' + (m.eac >= I.bac ? A2(m.eac - I.bac) + ' فوق الميزانية.' : A2(I.bac - m.eac) + ' تحت الميزانية.') : '')
          : 'Actual cost ' + A2(m.ac) + ' against earned value ' + A2(m.ev) + ' and planned ' + A2(m.pv) + '.' + (eacOk ? ' At this index the final cost is ' + A2(m.eac) + ' against a ' + A2(I.bac) + ' budget.' : ''); })()) });
    }
    });
    // change orders
    safeS('cos', function () {
    if (m.cos && m.cos.rows.length) {
      var cu = m.cos.unit, nA = m.cos.rows.filter(function (r) { return /(معتمد|approved)/i.test(clean(r[m.cos.statusCol])); }).length, nP = m.cos.rows.length - nA;
      var coK = /ألف|k\b|thousand/i.test(cu) ? 1000 : 1, FC = family([m.cos.approved / coK, m.cos.pending / coK]), toM = function (v) { return fA(v / coK, FC, lang).replace(/^SAR /, ''); }, k1 = function (v) { return v.toLocaleString('en-US', { maximumFractionDigits: 1 }); };
      var coDz = dz('cos');
      out.push({ kind: 'cos', id: 'cos', auto: true, kicker: ar ? 'أوامر التغيير' : 'Change orders',
        title: coDz ? P(warnT(coDz, ['أوامر التغيير', 'The change orders'])) : P(ar ? arN(nA, ['أمر معتمد', 'أمران معتمدان', 'أوامر معتمدة', 'أمراً معتمداً']) + ' بـ' + toM(m.cos.approved) + ' ضمن العقد، و' + arN(nP, ['أمر', 'أمران', 'أوامر', 'أمراً']) + ' بـ' + toM(m.cos.pending) + ' ' + (nP === 1 ? 'ينتظر' : 'تنتظر') + ' البت' : (nA === 1 ? 'One change order' : nA + ' change orders') + ' approved, worth SAR ' + toM(m.cos.approved) + ' within the contract; ' + (nP === 1 ? 'one' : nP) + ' worth SAR ' + toM(m.cos.pending) + ' ' + (nP === 1 ? 'awaits' : 'await') + ' a decision'),
        head: m.cos.head.map(P), rows: m.cos.rows.map(function (r) { return r.map(function (c) { return c === null || c === undefined ? '' : typeof c === 'number' ? k1(c) : P(clean(c)); }); }), valueCol: m.cos.valueCol, statusCol: m.cos.statusCol,
        totals: [[ar ? 'المعتمد' : 'Approved', k1(m.cos.approved)], [ar ? 'قيد المراجعة' : 'Under review', k1(m.cos.pending)]] });
    }
    });
    // v2 (2026-12-26): before the deck is shown, what a careful reviewer would raise from the file, each point with its sheet and cells. Facts only, in
    // the third person: the slide is read by the audience too. A point appears only when the file shows it (template.js attention()).
    safeS('attention', function () {
      var A = m.attention || [], rows = [], mo = function (d) { return fmtDate(d, lang, true); }, sep = ar ? '، ' : ', ';
      var mN = function (n) { return ar ? arN(n, ['شهر واحد', 'شهران', 'أشهر', 'شهراً']) : n === 1 ? 'one month' : n + ' months'; };
      A.forEach(function (x) {
        var at = x.sheet + ' · ' + x.cells;
        if (x.kind === 'future') {
          var what = x.key === 'miles' ? (ar ? arN(x.n, ['مرحلة واحدة', 'مرحلتان', 'مراحل', 'مرحلة']) + ' «مكتملة» بتاريخ بعد تاريخ البيانات (' + fmtDate(x.dataDate, lang) + ')' : (x.n === 1 ? 'One milestone' : x.n + ' milestones') + ' marked done with a date after the data date (' + fmtDate(x.dataDate, lang) + ')')
            : x.n === 1 ? (ar ? '«' + x.sheet + '» فيها ' + (x.key === 'curve' ? 'إنجاز فعلي لشهر ' : 'أرقام شهر ') + mo(x.first) + '، بعد تاريخ البيانات (' + fmtDate(x.dataDate, lang) + ')' : 'The ' + x.sheet + ' sheet has ' + (x.key === 'curve' ? 'actual progress for ' : 'figures for ') + mo(x.first) + ', after the data date (' + fmtDate(x.dataDate, lang) + ')')
            : (ar ? '«' + x.sheet + '» فيها ' + (x.key === 'curve' ? 'إنجاز فعلي لـ' : 'أرقام ') + mN(x.n) + ' بعد تاريخ البيانات (' + fmtDate(x.dataDate, lang) + ')، أولها ' + mo(x.first) : 'The ' + x.sheet + ' sheet has ' + (x.key === 'curve' ? 'actual progress for ' : 'figures for ') + mN(x.n) + ' after the data date (' + fmtDate(x.dataDate, lang) + '), from ' + mo(x.first));
          rows.push([P(what), P(ar ? 'إن كانت متوقعة فهي ليست فعلية بعد' : 'If they are forecasts, they are not actuals yet'), at + sep + x.dataCell]);
        } else if (x.kind === 'today') {
          rows.push([P(ar ? 'تاريخ البيانات ' + fmtDate(x.dataDate, lang) + ' بعد تاريخ إعداد العرض ' + fmtDate(x.today, lang) : 'The data date, ' + fmtDate(x.dataDate, lang) + ', is after the day the deck was made, ' + fmtDate(x.today, lang)), P(ar ? 'أرقام آخر الأشهر قد تكون متوقعة' : 'The last months may be forecasts'), at]);
        } else if (x.kind === 'stale') {
          rows.push([P(ar ? 'تاريخ البيانات ' + fmtDate(x.dataDate, lang) + '، قبل ' + mN(x.months) + ' من تاريخ إعداد العرض ' + fmtDate(x.today, lang) : 'The data date, ' + fmtDate(x.dataDate, lang) + ', is ' + mN(x.months) + ' before the day the deck was made, ' + fmtDate(x.today, lang)), P(ar ? 'قد تكون الأرقام قديمة' : 'The figures may be out of date'), at]);
        } else if (x.kind === 'pastSteps') {
          var byT = x.byToday ? (ar ? 'تاريخ إعداد العرض' : 'the day the deck was made') : (ar ? 'تاريخ البيانات' : 'the data date');
          // the step's own words are not quoted: the buyer's text may name an option other than the one the deck asks for; its cells say where it is
          rows.push([P(ar ? (x.n === 1 ? 'خطوة تالية مضى موعدها' : x.n === 2 ? 'خطوتان تاليتان مضى موعدهما' : arN(x.n, ['', '', 'خطوات تالية', 'خطوة تالية']) + ' مضى موعدها') + ' قبل ' + byT + ' (' + fmtDate(x.by, lang) + ')' : (x.n === 1 ? 'A next step was' : x.n + ' next steps were') + ' due before ' + byT + ' (' + fmtDate(x.by, lang) + ')'),
            P(ar ? 'الملف لا يقول هل نُفّذت' : x.n === 1 ? 'The file does not say whether it was done' : 'The file does not say whether they were done'), at]);
        } else if (x.kind === 'claim') {
          // two months out of line make one row
          var cl = A.filter(function (z) { return z.kind === 'claim'; }).sort(function (a, b) { return a.month - b.month; });
          if (x !== cl[0]) return;
          var pc = function (v) { return Math.round(v * 100) + '%'; }, up = cl.every(function (z) { return z.share > z.usual; }), dn = cl.every(function (z) { return z.share < z.usual; });
          var cells2 = cl.map(function (z) { return z.cells; }).join(sep) + sep + cl.map(function (z) { return z.evCells.split(' · ')[1]; }).reduce(function (a, c, i) { return i ? a + sep + c : cl[0].evCells; }, '');
          rows.push([P(cl.length === 1 ? (ar ? 'مستخلص ' + mo(x.month) + ' يساوي ' + pc(x.share) + ' من قيمة أعمال الشهر بأسعار العقد، وبقية الأشهر نحو ' + pc(x.usual) : 'The ' + mo(x.month) + ' certificate is ' + pc(x.share) + ' of the month\'s work at contract prices; the other months are about ' + pc(x.usual))
              : (ar ? 'مستخلصا ' + mo(cl[0].month) + ' و' + mo(cl[1].month) + ' يساويان ' + pc(cl[0].share) + ' و' + pc(cl[1].share) + ' من قيمة أعمال الشهر بأسعار العقد، وبقية الأشهر نحو ' + pc(x.usual) : 'The ' + mo(cl[0].month) + ' and ' + mo(cl[1].month) + ' certificates are ' + pc(cl[0].share) + ' and ' + pc(cl[1].share) + ' of the month\'s work at contract prices; the other months are about ' + pc(x.usual))),
            P(ar ? (up ? 'الزيادة غير مفسّرة' : dn ? 'النقص غير مفسّر' : 'الفرق غير مفسّر') + ' في الملف' : 'The file does not explain the ' + (up ? 'rise' : dn ? 'drop' : 'difference')), x.sheet + ' · ' + cells2]);
        } else if (x.kind === 'drop') {
          var fam = family([x.value, x.usual, x.prevValue]);
          rows.push([P(ar ? 'مستخلص ' + mo(x.month) + ' ' + fA(x.value, fam, lang) + '، والمعتاد في الأشهر قبله نحو ' + fA(x.usual, fam, lang) : 'The ' + mo(x.month) + ' certificate is ' + fA(x.value, fam, lang) + '; the usual month before it is about ' + fA(x.usual, fam, lang)),
            P(x.partial ? (ar ? 'شهر تاريخ البيانات، فقد يكون غير مكتمل' : 'It is the data date\'s month, so it may not be complete') : (ar ? 'التراجع غير مفسّر في الملف' : 'The file does not explain the drop')), at]);
        } else if (x.kind === 'cashSpan') {
          rows.push([P(ar ? '«' + x.sheet + '» من ' + mo(x.from) + ' إلى ' + mo(x.to) + '، والمشروع بدأ في ' + mo(x.start) : 'The ' + x.sheet + ' sheet runs from ' + mo(x.from) + ' to ' + mo(x.to) + ', and the project started in ' + mo(x.start)),
            P(ar ? 'أرقام النقد عن ' + mN(x.n) + ' من ' + mN(x.sinceStart) + ' منذ البدء، لا عن المشروع كله' : 'The cash figures cover ' + mN(x.n) + ' of the ' + mN(x.sinceStart) + ' since the start, not the whole project'), at + sep + x.startCell]);
        } else if (x.kind === 'empty') {
          rows.push([P(ar ? (x.sheets.length === 1 ? 'ورقة فارغة: ' : 'أوراق فارغة: ') + x.sheets.map(function (n) { return '«' + n + '»'; }).join('، ') : (x.sheets.length === 1 ? 'An empty sheet: ' : 'Empty sheets: ') + x.sheets.join(', ')),
            P(ar ? (x.sheets.length === 1 ? 'لا شريحة لها في العرض' : 'لا شرائح لها في العرض') : (x.sheets.length === 1 ? 'It has no slide in the deck' : 'They have no slides in the deck')), x.sheets.join(sep) + ' · ' + x.cells]);
        }
      });
      // the option asked for against one the options sheet shows cheaper
      var ch = m.choice, fv = m.favoured;
      if (ch && fv && ch !== fv && ch.total !== null && fv.total !== null && ch.total > fv.total) {
        var FO = family([ch.total, fv.total, ch.total - fv.total]), t = function (v) { return fA(v, FO, lang); };
        var oR = A.optionRows || [], oi = function (o) { var i = (m.options || []).indexOf(o); return i >= 0 && oR[i] !== undefined ? 'A' + (oR[i] + 1) : ''; };
        var cells = [oi(ch), oi(fv)].filter(Boolean).join(sep);
        rows.push([P(ar ? 'القرار المطلوب «' + ch.name + '» أثره المالي ' + t(ch.total) + '، و«' + fv.name + '» أثره ' + t(fv.total) + '، أقل بـ' + t(ch.total - fv.total) : 'The decision asked for, the ' + String(ch.name).toLowerCase() + ', costs ' + t(ch.total) + ' in all, and the ' + String(fv.name).toLowerCase() + ' costs ' + t(fv.total) + ', ' + t(ch.total - fv.total) + ' less'),
          P(ch.delay !== null && fv.delay !== null && ch.delay < fv.delay
            ? (ar ? 'المطلوب يسلّم قبله بـ' + (fv.delay - ch.delay) + ' يوماً، وهذا ما يقابل الفرق' : 'The one asked for hands over ' + (fv.delay - ch.delay) + ' days sooner, which is what the difference buys')
            : (ar ? 'المطلوب لا يسلّم قبله، وسبب طلب الأعلى أثراً غير مكتوب في الملف' : 'The one asked for hands over no sooner, and the file gives no reason for asking for the costlier option')), (A.optionSheet || '') + (cells ? ' · ' + cells : '') + (A.decisionCell ? sep + A.decisionCell.sheet + ' · ' + A.decisionCell.cells : '')]);
      }
      // a recovery option asked for while the forecast handover is on or before the contract date: there is no delay for it to recover
      var c0 = m.options && m.options[0];
      if (ch && c0 && ch !== c0 && ch.cost > 0 && m.forecastEnd && I.contractEnd && !(m.delayDays > 0) && days(m.forecastEnd, I.contractEnd) >= 0) {
        var early = Math.max(0, days(m.forecastEnd, I.contractEnd)), oR2 = A.optionRows || [], i2 = m.options.indexOf(ch);
        rows.push([P(ar ? 'القرار المطلوب «' + ch.name + '» بكلفة ' + fA(ch.cost, family([ch.cost]), lang) + '، والتسليم المتوقع ' + (early ? 'قبل التاريخ التعاقدي بـ' + early + ' يوماً' : 'في التاريخ التعاقدي نفسه') : 'The decision asked for is the ' + String(ch.name).toLowerCase() + ' at ' + fA(ch.cost, family([ch.cost]), lang) + ', and the forecast handover is ' + (early ? early + ' days before the contract date' : 'on the contract date')),
          P(ar ? 'لا تأخير يتداركه هذا الخيار' : 'There is no delay for this option to recover'), (A.optionSheet || '') + (i2 >= 0 && oR2[i2] !== undefined ? ' · A' + (oR2[i2] + 1) : '') + (A.decisionCell ? sep + A.decisionCell.sheet + ' · ' + A.decisionCell.cells : '')]);
      }
      // the message gives causes of delay or a request while the forecast handover is on or before the contract date
      var ra = A.recoveryAsk;
      if (ra && !(ch && c0 && ch !== c0 && ch.cost > 0) && m.forecastEnd && I.contractEnd && !(m.delayDays > 0) && days(m.forecastEnd, I.contractEnd) >= 0) {
        var e2 = days(m.forecastEnd, I.contractEnd), what2 = [];
        if (ra.causes) what2.push(ar ? arN(ra.causes, ['سبب تأخر واحد', 'سببي تأخر', 'أسباب تأخر', 'سبب تأخر']) : ra.causes === 1 ? 'a cause of delay' : ra.causes + ' causes of delay');
        if (ra.requests) what2.push(ar ? arN(ra.requests, ['طلباً واحداً', 'طلبين', 'طلبات', 'طلباً']) : ra.requests === 1 ? 'a request' : ra.requests + ' requests');
        var rr = ra.rows.slice().sort(function (a, b) { return a - b; });
        rows.push([P(ar ? 'رسالة العرض تذكر ' + what2.join(' و') + '، والتسليم المتوقع ' + (e2 ? 'قبل التاريخ التعاقدي بـ' + e2 + ' يوماً' : 'في التاريخ التعاقدي نفسه') : 'The deck\'s message gives ' + what2.join(' and ') + ', and the forecast handover is ' + (e2 ? e2 + ' days before the contract date' : 'on the contract date')),
          P(ar ? 'الرسالة تعالج تأخراً لا تظهره أرقام الملف' : 'The message deals with a delay the file\'s figures do not show'), ra.sheet + ' · ' + (rr.length === 1 ? 'B' + (rr[0] + 1) : 'B' + (rr[0] + 1) + ':B' + (rr[rr.length - 1] + 1))]);
      }
      if (!rows.length) return;
      out.push({ kind: 'table', id: 'attention', auto: true, kicker: ar ? 'قبل العرض' : 'Before the deck is shown',
        title: P(ar ? (rows.length === 1 ? 'نقطة واحدة في الملف تحتاج مراجعة قبل العرض' : rows.length === 2 ? 'نقطتان في الملف تحتاجان مراجعة قبل العرض' : rows.length + ' نقاط في الملف تحتاج مراجعة قبل العرض') : (rows.length === 1 ? 'One point in the file needs a look before the deck is shown' : rows.length + ' points in the file need a look before the deck is shown')),
        head: ar ? ['ما في الملف', 'ما يعنيه', 'الورقة والخلايا'] : ['In the file', 'What it means', 'Sheet and cells'], rows: rows, fit: [0.46, 0.31, 0.23],
        speaker: ar ? 'هذه النقاط من الملف نفسه، ولم يغيّر العرض أي رقم بسببها.' : 'These points come from the file itself; the deck changed no figure because of them.' });
    });
    // where the numbers come from
    safeS('trace', function () {
    var tr = traceOf(m, m._ctl, lang);
    if (tr.length) out.push({ kind: 'trace', id: 'trace', auto: true, kicker: ar ? 'ملحق · مصدر كل رقم' : 'Appendix · where each figure comes from',
      title: P(ar ? 'كل رقم في العرض محسوب من ملف المتابعة' + (m.ok ? '، ونجحت فحوص الاتساق كلها' : '، وفيه ' + arN(m.checks.filter(function (c) { return !c.ok; }).length, ['تعارض واحد يحتاج', 'تعارضان يحتاجان', 'تعارضات تحتاج', 'تعارضاً يحتاج']) + ' مراجعة') : 'Every figure is worked out from the tracking file' + (m.ok ? ', and every consistency check passed' : ', and ' + (function (k) { return k === 1 ? 'one contradiction needs' : k + ' contradictions need'; })(m.checks.filter(function (c) { return !c.ok; }).length) + ' a look')),
      rows: tr.map(function (x) { return [P(ar ? x.ar : x.en), x.v, x.src, P(x.how[ar ? 'ar' : 'en']), x.chk]; }), checks: m.checks.map(function (c) { return { ok: c.ok, text: P(ar ? c.ar : c.en) }; }) });
    });
    // reading order: decision, dashboard, changes | schedule | cost and cash | risks | appendix
    var sec = function (ar1, en1) { return { kind: 'section', auto: true, title: ar ? ar1 : en1 }; };
    var by = {}; out.forEach(function (x) { by[x.id || x.kind] = x; });
    var order = [by.decision, by.attention, by.dash, by.changes, sec('الجدول الزمني', 'Schedule'), by.scurve, by.disc, by.miles, sec('التكلفة والتدفق النقدي', 'Cost and cash'), by.evm, by.cash, by.cos, sec('المخاطر', 'Risks'), by.risk, by.trace].filter(Boolean);
    // a section with nothing after it before the next section is dropped
    return order.filter(function (x, i) { return x.kind !== 'section' || (order[i + 1] && order[i + 1].kind !== 'section' && order[i + 1].kind !== 'trace'); });
  }
  /** The S-curve as chart data: categories, planned/actual/forecast, label marks at the data date and the end. */
  function curveData(m, lang, mini) {
    var c = m.curve, cats = c.cats.map(function (d) { return d instanceof Date ? shortMonth(d, lang) : d; });
    var from = 0, to = cats.length;
    if (mini) { from = Math.max(0, c.now - 11); to = Math.min(cats.length, c.now + 13); }
    var sl = function (a) { return a ? a.slice(from, to) : null; };
    var series = [{ name: lang === 'en' ? 'Planned' : 'المخطط', values: sl(c.plan) }, { name: lang === 'en' ? 'Actual' : 'الفعلي', values: sl(c.actual) }];
    if (c.forecast) series.push({ name: lang === 'en' ? 'Forecast, no action' : 'المتوقع دون إجراء', values: sl(c.forecast) });
    var ce = m.info.contractEnd, ci = ce ? c.cats.findIndex(function (d) { return d instanceof Date && d.getUTCFullYear() === ce.getUTCFullYear() && d.getUTCMonth() === ce.getUTCMonth(); }) : -1;
    var vlines = [{ i: c.now - from, label: lang === 'en' ? 'Data date' : 'تاريخ البيانات', side: 'before', callout: [{ text: (lang === 'en' ? 'Planned ' : 'المخطط ') + f1(c.plan[c.now]) + '%', tone: 'plan' }, { text: (lang === 'en' ? 'Actual ' : 'الفعلي ') + f1(c.actual[c.now]) + '%', tone: 'actual' }] }];
    if (ci >= from && ci < to) vlines.push({ i: ci - from, label: lang === 'en' ? 'Contract handover' : 'التسليم التعاقدي', side: 'before' });
    var now = c.now - from, fEnd = c.forecast ? sl(c.forecast).findIndex(function (v) { return v !== null && v >= 99.95; }) : -1;
    return { type: 'line', dir: 'col', catHead: '', cats: sl(cats), series: series, pct: true, unitText: '', plan: 0, actual: 1, forecast: c.forecast ? 2 : -1, time: true,
      marks: [], vlines: vlines, skip: 6, min: 0, max: 100 };
  }
  function shortMonth(d, lang) { var M = MON[lang === 'en' ? 'en' : 'ar'][d.getUTCMonth()]; return (lang === 'en' ? M.slice(0, 3) : M) + ' ' + String(d.getUTCFullYear()).slice(2); }

  return { logStart: function () { PLOG = []; }, logStop: function () { var l = PLOG; PLOG = null; return l || []; }, applyBasis: applyBasis, readout: readout, recognize: recognize, analyse: analyse, compare: compare, explain: explain, slides: slides, dateOf: dateOf, fmtDate: fmtDate, classify: classify, scaleAr: scaleAr, scaleEn: scaleEn, fM: fM, fMe: fMe };
});
