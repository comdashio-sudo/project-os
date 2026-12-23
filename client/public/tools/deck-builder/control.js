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
    var s = lat(v).replace(/[,٬\s]/g, '').replace('٫', '.').replace(/[%٪]/g, '').replace(/(SAR|ر\.?س|ريال)/gi, '');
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
    m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/); if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    // a month alone («06/2025», «2026-09»): its last day, as «Nov 2027» below
    m = s.match(/^(\d{1,2})[\/.-](\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return new Date(Date.UTC(+m[2], +m[1], 0));
    m = s.match(/^(\d{4})[\/.-](\d{1,2})$/); if (m && +m[2] >= 1 && +m[2] <= 12) return new Date(Date.UTC(+m[1], +m[2], 0));
    m = s.match(/^(?:(\d{1,2})\s+)?([\u0600-\u06FFA-Za-z]+)\.?\s+(\d{4})$/);
    if (m && MON_IDX[m[2].toLowerCase()] !== undefined) { var mi = MON_IDX[m[2].toLowerCase()]; return m[1] ? new Date(Date.UTC(+m[3], mi, +m[1])) : new Date(Date.UTC(+m[3], mi + 1, 0)); }
    return null;
  }
  function fmtDate(d, lang, monthOnly) { if (!d) return ''; var M = MON[lang === 'en' ? 'en' : 'ar'][d.getUTCMonth()]; return monthOnly ? M + ' ' + d.getUTCFullYear() : (lang === 'en' ? d.getUTCDate() + ' ' + M.slice(0, 3) + ' ' + d.getUTCFullYear() : d.getUTCDate() + ' ' + M + ' ' + d.getUTCFullYear()); }
  function days(a, b) { return Math.round((b - a) / 864e5); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function f1(v) { return (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 1 : 0, maximumFractionDigits: 1 }); }

  /* ---------- recognising sheets by their headings ---------- */
  var RE = {
    weight: /(الوزن|وزن|weight)/i, plan: /(مخطط|المخطط|planned|plan\b|baseline)/i, actual: /(فعلي|الفعلي|actual)/i, forecast: /(متوقع|المتوقع|forecast|projected)/i,
    cum: /(تراكمي|التراكمي|cumulative|cum\.?)/i, pv: /(\bPV\b|المخططة|planned value|BCWS)/i, ev: /(\bEV\b|المكتسبة|earned value|BCWP)/i, ac: /(\bAC\b|التكلفة الفعلية|actual cost|ACWP)/i,
    certified: /(المستخلص|مستخلص|certified|invoiced|billed)/i, received: /(المحصّل|المحصل|تحصيل|received|collected)/i,
    milestone: /(المرحلة|مرحلة|milestone)/i, baseline: /(التعاقدي|الأساسي|المخطط|contract|baseline|planned)/i,
    prob: /(الاحتمال|احتمال|probability|likelihood)/i, impact: /(الأثر|أثر|impact|severity)/i,
    co: /(رقم الأمر|أمر التغيير|أوامر التغيير|change order|variation|\bCO\b)/i, option: /(الخيار|خيار|option|scenario)/i,
    sCurve: /(منحنى|S-?curve|progress curve)/i
  };
  var INFO_KEY = /(اسم المشروع|project name|قيمة العقد|contract value|contract sum|الميزانية|budget|\bBAC\b|تاريخ البدء|start date|التسليم التعاقدي|completion|تاريخ البيانات|data date|status date|غرامة|penalt|المحتجزات|retention|^المالك|^owner|^client)/i;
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
  function recognize(book) {
    var roles = {}, used = [];
    (book || []).forEach(function (sh) { var r = classify(sh); if (r && !roles[r]) { roles[r] = sh; used.push(sh.name); } });
    var core = ['disc', 'curve', 'evm', 'miles'].filter(function (k) { return roles[k]; }).length;
    return core >= 2 ? { roles: roles, used: used } : null;
  }

  /* ---------- the figures ---------- */
  function infoMap(sh) {
    var o = { _row: {} }; if (!sh) return o;
    rowsOf(sh).slice(1).forEach(function (r, ri) {
      var k = clean(r[0]), v = r[1];
      var put = function (key, val) { if (o[key] === undefined && val !== null && val !== undefined && val !== '') { o[key] = val; o._row[key] = ri + 2; } };
      if (/(اسم المشروع|project name|^project$)/i.test(k)) put('project', clean(v));
      else if (/(^المالك|العميل|owner|client)/i.test(k)) put('owner', clean(v));
      else if (/(الموقع|location)/i.test(k)) put('location', clean(v));
      else if (/(قيمة العقد|contract value|contract sum)/i.test(k)) put('contract', num(v));
      else if (/(ميزانية التكلفة|الميزانية|budget|\bBAC\b)/i.test(k)) put('bac', num(v));
      else if (/(تاريخ البدء|start date|commencement)/i.test(k)) put('start', dateOf(v));
      else if (/(التسليم التعاقدي|تاريخ الانتهاء التعاقدي|contract completion|completion date)/i.test(k)) put('contractEnd', dateOf(v));
      else if (/(تاريخ البيانات|data date|status date|as of)/i.test(k)) put('dataDate', dateOf(v));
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
  function L(i) { return String.fromCharCode(65 + i); }
  // a failed check reads as what is wrong, not as the claim it tested
  function negAr(t) { return t.replace(/(^| )(و?)(يطابق|تطابق)(?= )/g, '$1$2لا $3').replace(/ ينتهي في /g, ' لا ينتهي في ').replace(/ يصل 100% في ([^،]+)، وهو /, ' يصل 100% في $1، وليس ').replace(/مجموعها/, 'مجموعها'); }
  function negEn(t) { return t.replace(/ matches /g, ' does not match ').replace(/, matching /g, ', not matching ').replace(/ ends on /g, ' does not end on ').replace(/, the forecast handover month/, ', not the forecast handover month'); }
  function riskLevel(s) { return s >= 15 ? 'high' : s >= 8 ? 'med' : 'low'; }
  function analyse(ctl) {
    if (!ctl) return null;
    var R = ctl.roles, I = infoMap(R.info), m = { info: I, checks: [] };
    // keys: the figures a failed check puts in doubt, so no slide states them as fact (m.disputed)
    var check = function (ok, ar, en, keys) { m.checks.push({ ok: ok, ar: ok ? ar : negAr(ar), en: ok ? en : negEn(en), key: en, keys: keys || [] }); };
    // disciplines → weighted progress
    if (R.disc) {
      var rows = rowsOf(R.disc), h = head(rows), cw = col(h, RE.weight), cp = col(h, RE.plan), ca = col(h, RE.actual);
      m.ref = { disc: { n: rows.length, w: L(cw), p: L(cp), a: L(ca) } };
      m.disc = rows.slice(1).map(function (r) { return { name: clean(r[0]), w: num(r[cw]) || 0, p: num(r[cp]) || 0, a: num(r[ca]) || 0, pBlank: num(r[cp]) === null, aBlank: num(r[ca]) === null }; }).filter(function (d) { return d.name && d.w > 0; });
      m.discBlank = m.disc.filter(function (d) { return d.aBlank || d.pBlank; });
      var W = m.disc.reduce(function (s, d) { return s + d.w; }, 0);
      m.weights = r1(W);
      m.planned = r1(m.disc.reduce(function (s, d) { return s + d.w * d.p; }, 0) / W);
      m.actual = r1(m.disc.reduce(function (s, d) { return s + d.w * d.a; }, 0) / W);
      m.disc.forEach(function (d) { d.gapPts = r1(d.w * (d.a - d.p) / W); }); // contribution to the overall gap, in points
      check(Math.abs(W - 100) < 0.05, 'أوزان الأعمال مجموعها ' + f1(W) + '%' + (Math.abs(W - 100) < 0.05 ? '' : '، والمتوقع 100%'), 'Discipline weights add up to ' + f1(W) + '%' + (Math.abs(W - 100) < 0.05 ? '' : ' (expected 100%)'), ['actual', 'planned', 'gap']);
    }
    // S-curve
    if (R.curve) {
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
    }
    if (m.actual !== undefined) m.gap = r1(m.actual - m.planned);
    // earned value
    if (R.evm) {
      var er = rowsOf(R.evm), eh = head(er), last = er[er.length - 1];
      var pv = num(last[col(eh, RE.pv)]), ev = num(last[col(eh, RE.ev)]), ac = num(last[col(eh, RE.ac)]);
      m.evm = { cats: er.slice(1).map(function (r) { var d = dateOf(r[0]); return d || clean(r[0]); }), pv: er.slice(1).map(function (r) { return num(r[col(eh, RE.pv)]); }), ev: er.slice(1).map(function (r) { return num(r[col(eh, RE.ev)]); }), ac: er.slice(1).map(function (r) { return num(r[col(eh, RE.ac)]); }) };
      m.pv = pv; m.ev = ev; m.ac = ac;
      if (pv && ev !== null) m.spi = r2(ev / pv);
      if (ac && ev !== null) m.cpi = r2(ev / ac);
      m.ref = m.ref || {}; m.ref.evm = { row: er.length, pv: L(col(eh, RE.pv)), ev: L(col(eh, RE.ev)), ac: L(col(eh, RE.ac)) };
      if (I.bac && m.cpi) {
        m.eac = r1(I.bac / (ev / ac));
        if (m.actual !== undefined) check(Math.abs(ev / I.bac * 100 - m.actual) <= 0.5, 'القيمة المكتسبة ' + f1(ev) + ' مليون تساوي ' + f1(ev / I.bac * 100) + '% من الميزانية، وتطابق الإنجاز الفعلي', 'Earned value ' + f1(ev) + ' m is ' + f1(ev / I.bac * 100) + '% of budget, matching actual progress', ['ev', 'cpi', 'spi', 'eac', 'margin']);
      }
    } else if (m.actual !== undefined) m.spi = r2(m.actual / m.planned);
    if (I.contract && I.bac) { m.marginBase = r1(I.contract - I.bac); m.marginBasePct = r1((I.contract - I.bac) / I.contract * 100); }
    if (I.contract && m.eac) { m.marginNow = r1(I.contract - m.eac); m.marginNowPct = r1((I.contract - m.eac) / I.contract * 100); }
    // milestones and delay
    if (R.miles) {
      var mr = rowsOf(R.miles), mh = head(mr), cb = col(mh, RE.baseline), cfc = col(mh, /(الفعلي|المتوقع|actual|forecast)/i);
      if (cb < 0) cb = 1; if (cfc < 0 || cfc === cb) cfc = cb + 1;
      var cs = col(mh, /(الحالة|status)/i);
      m.miles = mr.slice(1).map(function (r) { var b = dateOf(r[cb]), f = dateOf(r[cfc]); return { name: clean(r[0]), base: b, fc: f, delay: b && f ? days(b, f) : null, done: cs >= 0 ? /(مكتمل|منجز|done|complete)/i.test(clean(r[cs])) : (I.dataDate && f ? f <= I.dataDate : false) }; }).filter(function (x) { return x.name && x.base; });
      var fin = m.miles[m.miles.length - 1];
      m.ref = m.ref || {}; m.ref.miles = { row: mr.length, b: L(cb), f: L(cfc) };
      if (fin) { m.finish = fin; if (!I.contractEnd) I.contractEnd = fin.base; if (fin.fc) { m.forecastEnd = fin.fc; m.delayDays = Math.max(0, fin.delay); m.earlyDays = Math.max(0, -fin.delay); } }
      m.milesNoForecast = m.miles.filter(function (x) { return !x.fc && !x.done; });
    }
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
    if (R.options) {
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
    }
    // risks
    if (R.risks) {
      var rr = rowsOf(R.risks), rh = head(rr), rp = col(rh, RE.prob) >= 0 ? col(rh, RE.prob) : col(rh, /^(P|L)$/i), ri = col(rh, RE.impact) >= 0 ? col(rh, RE.impact) : col(rh, /^(I|S)$/i), ro = col(rh, /(المسؤول|owner)/i), rs = col(rh, /(المعالجة|الاستجابة|الإجراء|response|mitigation|action)/i);
      m.risks = rr.slice(1).map(function (r) { var p = num(r[rp]), i = num(r[ri]); return { text: clean(r[0]), p: p, i: i, score: p * i, level: riskLevel(p * i), owner: ro >= 0 ? clean(r[ro]) : '', resp: rs >= 0 ? clean(r[rs]) : '' }; })
        .filter(function (x) { return x.text && x.p >= 1 && x.p <= 5 && x.i >= 1 && x.i <= 5; })
        .sort(function (a, b) { return b.score - a.score || b.i - a.i; });
      m.risks.forEach(function (x, k) { x.no = k + 1; });
    }
    // change orders
    if (R.cos) {
      var co = rowsOf(R.cos), ch = head(co), cv = -1;
      for (var c = 1; c < ch.length; c++) if (co.slice(1).every(function (r) { return num(r[c]) !== null; })) { cv = c; break; }
      var cst = col(ch, /(الحالة|status)/i);
      m.cos = { head: ch, rows: co.slice(1), valueCol: cv, statusCol: cst, unit: (ch[cv] || '').match(/\(([^)]+)\)/) ? ch[cv].match(/\(([^)]+)\)/)[1] : '' };
      m.cos.approved = 0; m.cos.pending = 0;
      m.cos.rows.forEach(function (r) { var v = num(r[cv]) || 0; if (cst >= 0 && /(معتمد|approved)/i.test(clean(r[cst]))) m.cos.approved += v; else m.cos.pending += v; });
    }
    // cash
    if (R.cash) {
      var kr = rowsOf(R.cash), kh = head(kr);
      m.cash = { head: kh, cats: kr.slice(1).map(function (r) { var d = dateOf(r[0]); return d || clean(r[0]); }), cols: kh.slice(1).map(function (hh, j) { return { name: hh, values: kr.slice(1).map(function (r) { return num(r[j + 1]); }) }; }) };
      var cc = col(kh, RE.certified) - 1, rc = col(kh, RE.received) - 1, sum = function (a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); };
      m.cash.certified = r1(sum(m.cash.cols[cc].values)); m.cash.received = r1(sum(m.cash.cols[rc].values));
      // the cash sheet against the earned-value sheet: monthly cost adds up to the change in actual cost, and certified to earned value at contract prices less retention
      var kN = kr.length - 1, acI = col(kh, RE.ac);
      if (m.evm && m.evm.ac.length > kN && acI >= 0) {
        var costSum = sum(m.cash.cols[acI - 1].values), acD = m.evm.ac[m.evm.ac.length - 1] - m.evm.ac[m.evm.ac.length - 1 - kN];
        check(Math.abs(costSum - acD) <= 0.3 + 0.05 * kN, 'التكلفة الشهرية في التدفق النقدي ' + f1(costSum) + ' مليون تطابق زيادة التكلفة الفعلية في القيمة المكتسبة ' + f1(acD), 'Monthly cost in the cash sheet ' + f1(costSum) + ' m matches the rise in actual cost on the earned-value sheet ' + f1(acD) + ' m', ['cash', 'cpi', 'eac', 'margin']);
        if (I.contract && I.bac) { var evD = (m.evm.ev[m.evm.ev.length - 1] - m.evm.ev[m.evm.ev.length - 1 - kN]) * I.contract / I.bac * (1 - (I.retention || 0) / 100);
          check(Math.abs(m.cash.certified - evD) <= 0.3 + 0.05 * kN, 'المستخلصات ' + f1(m.cash.certified) + ' مليون تطابق القيمة المكتسبة بسعر العقد بعد المحتجزات ' + f1(evD), 'Certified ' + f1(m.cash.certified) + ' m matches earned value at contract prices after retention ' + f1(evD) + ' m', ['cash', 'contract', 'margin']); }
      }
      m.ref = m.ref || {}; m.ref.cash = { last: kr.length, c: L(cc + 1), r: L(rc + 1), a: L(col(kh, RE.ac)) };
    }
    // a month left empty is named, before any total that it throws off
    var label = function (c) { return c instanceof Date ? fmtDate(c, 'ar', true) : String(c); }, labelEn = function (c) { return c instanceof Date ? fmtDate(c, 'en', true) : String(c); };
    if (m.cash) m.cash.cats.forEach(function (c, i) { if (m.cash.cols.some(function (k) { return k.values[i] === null; })) m.checks.unshift({ ok: false, ar: 'شهر ' + label(c) + ' فارغ في ورقة ' + R.cash.name + '، فمجاميع التدفق النقدي ناقصة', en: labelEn(c) + ' is empty on the ' + R.cash.name + ' sheet, so the cash totals are short', key: 'empty month', keys: ['cash'] }); });
    if (m.curve && m.curve.now > 0) m.curve.actual.slice(0, m.curve.now).forEach(function (v, i) { if (v === null) m.checks.unshift({ ok: false, ar: 'الفعلي فارغ في ' + label(m.curve.cats[i]) + ' في ورقة ' + R.curve.name, en: 'Actual is empty in ' + labelEn(m.curve.cats[i]) + ' on the ' + R.curve.name + ' sheet', key: 'empty month', keys: ['curve'] }); });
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
    var mil = function (v) { return f1(v) + (en ? ' m' : ' مليون'); }, dys = function (v) { return v === 0 ? (en ? 'none' : 'لا تأخر') : en ? v + ' days' : dayWordAr(v); };
    var push = function (ar, enT, v, src, howAr, howEn, chk) { t.push({ ar: ar, en: enT, v: v, src: src, how: { ar: howAr, en: howEn }, chk: chk || '' }); };
    if (ref.disc && m.actual !== undefined) {
      var d = ref.disc, rg = function (c) { return c + '2:' + c + d.n; };
      push('الإنجاز الفعلي', 'Actual progress', f1(m.actual) + '%', at(nm('disc'), rg(d.w) + ', ' + rg(d.a)), 'مجموع (الوزن × الفعلي) ÷ مجموع الأوزان', 'Σ(weight × actual) ÷ Σ weights', ok(/Actual on the S-curve/));
      push('الإنجاز المخطط', 'Planned progress', f1(m.planned) + '%', at(nm('disc'), rg(d.w) + ', ' + rg(d.p)), 'مجموع (الوزن × المخطط) ÷ مجموع الأوزان', 'Σ(weight × planned) ÷ Σ weights', ok(/Planned on the S-curve/));
    }
    if (ref.evm) {
      var e = ref.evm;
      push('مؤشر الجدول SPI', 'Schedule index (SPI)', m.spi.toFixed(2), at(nm('evm'), e.ev + e.row + ', ' + e.pv + e.row), 'القيمة المكتسبة ÷ القيمة المخططة', 'EV ÷ PV', ok(/Earned value/));
      push('مؤشر التكلفة CPI', 'Cost index (CPI)', m.cpi.toFixed(2), at(nm('evm'), e.ev + e.row + ', ' + e.ac + e.row), 'القيمة المكتسبة ÷ التكلفة الفعلية', 'EV ÷ AC', ok(/Earned value/));
      if (m.eac) push('التكلفة المتوقعة عند الإنجاز', 'Estimate at completion', mil(m.eac), at(nm('info'), cell('bac')), 'الميزانية ÷ مؤشر التكلفة', 'Budget ÷ CPI', '');
    }
    if (ref.miles && m.forecastEnd) {
      var q = ref.miles;
      push('التسليم المتوقع', 'Forecast handover', fmtDate(m.forecastEnd, lang0), at(nm('miles'), q.f + q.row), 'آخر مرحلة في سجل المراحل', 'Last milestone in the register', ok(/forecast curve reaches 100%/));
      push('التأخر عن التعاقدي', 'Delay against contract', dys(m.delayDays), at(nm('miles'), q.b + q.row + ', ' + q.f + q.row), 'التاريخ المتوقع − التاريخ التعاقدي، بالأيام', 'Forecast − contract date, in days', ok(/option ends on the forecast/));
    }
    if (m.penalty !== undefined && I.penaltyK) push('غرامة التأخير المتوقعة', 'Expected delay penalty', mil(m.penalty), at(nm('info'), cell('penaltyK')), 'أيام التأخر × الغرامة اليومية', 'Days late × daily penalty', '');
    if (m.overrun !== undefined && I.overheadM) push('مصاريف الموقع للمدة الإضافية', 'Site overheads, extra time', mil(m.overrun), at(nm('info'), cell('overheadM')), 'أشهر التأخر × المصاريف الشهرية', 'Months late × monthly overheads', '');
    if (m.marginAfterPct !== undefined) push('هامش الربح بعد التأخير', 'Margin after delay', m.marginAfterPct.toFixed(1) + '%', at(nm('info'), cell('contract') + ', ' + cell('bac')), '(العقد − التكلفة المتوقعة − الغرامة − المصاريف) ÷ العقد', '(contract − EAC − penalty − overheads) ÷ contract', '');
    if (m.bestOption && m.options && m.bestOption !== m.options[0]) push('توفير ' + m.bestOption.name, 'Saving of the ' + m.bestOption.name, mil(m.options[0].total - m.bestOption.total), at(nm('options'), 'B2:C' + (m.options.length + 1)), 'أثر «دون إجراء» − أثر الخطة (تكلفة + غرامة + مصاريف)', 'No-action total − plan total', '');
    if (ref.cash && m.cash) {
      var c = ref.cash, cost = m.cash.cols[c.a.charCodeAt(0) - 66];
      push('الفجوة النقدية', 'Cash gap', mil((cost ? cost.values.reduce(function (a, v) { return a + (v || 0); }, 0) : 0) - m.cash.received), at(nm('cash'), c.a + '2:' + c.a + c.last + ', ' + c.r + '2:' + c.r + c.last), 'مجموع التكلفة الفعلية − مجموع المحصّل', 'Σ actual cost − Σ collected', ok(/Monthly cost in the cash sheet/));
    }
    return t;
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
    return causes.map(function (c) {
      var d = best(m.disc, c, function (x) { return x.name; });
      var ms = d ? best(m.miles, d.name, function (x) { return x.name; }) : best(m.miles, c, function (x) { return x.name; }), viaEnd = false;
      if (d && !ms && m.finish) { ms = m.finish; viaEnd = true; }
      var rk = best(m.risks, c, function (x) { return x.text; }), st = best(steps, c, function (x) { return x.what || x; });
      var act = rk && rk.resp ? rk.resp : st ? (st.what || st) : '';
      return { cause: c, disc: d ? d.name : '', share: d && gapAbs ? Math.round(-d.gapPts / gapAbs * 100) : null, pts: d ? d.gapPts : null,
        mile: ms ? ms.name : '', days: ms ? ms.delay : null, viaEnd: viaEnd, action: act, owner: rk && rk.owner ? rk.owner : st && st.owner ? st.owner : '', step: st && st.what ? st : null };
    });
  }

  /* ---------- words ---------- */
  function arN(n, f) { return n === 1 ? f[0] : n === 2 ? f[1] : n <= 10 ? n + ' ' + f[2] : n + ' ' + f[3]; }
  function dayWord(n, ar) { return ar ? arN(n, ['يوم واحد', 'يومين', 'أيام', 'يوماً']) : n + (n === 1 ? ' day' : ' days'); }
  function tone(v, good, bad, higherBetter) { return higherBetter ? (v >= good ? 'good' : v <= bad ? 'bad' : 'warn') : (v <= good ? 'good' : v >= bad ? 'bad' : 'warn'); }

  /** Slides for a status deck, in the order an executive reads them. lang 'ar' | 'en'. */
  function slides(m, lang, para, prev) {
    var ar = lang !== 'en', P = para || function (s) { return s; }, out = [], I = m.info;
    var dd = I.dataDate ? fmtDate(I.dataDate, lang) : '';
    var asOf = dd ? (ar ? 'حتى ' + dd : 'As of ' + dd) : '';
    var late = m.delayDays > 0;
    // a figure a failed check put in doubt is never a headline: the slide's title says what disagrees, and its tile says it is unconfirmed
    var DSP = m.disputed || {}, dz = function () { for (var i = 0; i < arguments.length; i++) if (DSP[arguments[i]]) return DSP[arguments[i]]; return null; };
    // a disputed figure is never a headline: the slide says what disagrees, in full the first time, and by name on the slides after
    var warned = [];
    var warnT = function (c, what) {
      if (warned.indexOf(c) >= 0 && what) return ar ? what[0] + ' غير مؤكد: ' + c.ar : what[1] + ' is unconfirmed: ' + c.en.charAt(0).toLowerCase() + c.en.slice(1);
      warned.push(c);
      return ar ? 'راجع قبل العرض: ' + c.ar : 'Check before presenting: ' + c.en.charAt(0).toLowerCase() + c.en.slice(1);
    };
    var unsure = function (tile, c) { if (c) { tile.note = ar ? 'غير مؤكد: انظر الملحق' : 'Unconfirmed: see the appendix'; tile.tone = 'warn'; } return tile; };
    // dashboard
    if (m.actual !== undefined) {
      var tiles = [];
      tiles.push(unsure({ label: ar ? 'الإنجاز الفعلي' : 'Actual progress', value: f1(m.actual) + '%', note: ar ? 'المخطط ' + f1(m.planned) + '%' : 'Planned ' + f1(m.planned) + '%', tone: tone(m.gap, -1, -5, true), bar: { plan: m.planned, actual: m.actual } }, dz('actual', 'planned')));
      if (m.spi !== undefined) tiles.push(unsure({ label: ar ? 'مؤشر الجدول SPI' : 'Schedule index (SPI)', value: m.spi.toFixed(2), note: ar ? (m.spi < 1 ? 'كل يوم عمل ينجز ' + Math.round(m.spi * 100) + '% من المخطط' : 'متقدم على الخطة') : (m.spi < 1 ? 'Each day delivers ' + Math.round(m.spi * 100) + '% of plan' : 'Ahead of plan'), tone: tone(m.spi, 0.97, 0.9, true) }, m.evm ? dz('spi', 'ev') : dz('actual', 'planned')));
      if (m.cpi !== undefined) tiles.push(unsure({ label: ar ? 'مؤشر التكلفة CPI' : 'Cost index (CPI)', value: m.cpi.toFixed(2), note: m.eac ? (ar ? 'متوقعة ' + f1(m.eac) + ' مليون، الميزانية ' + f1(I.bac) : 'Final cost ' + f1(m.eac) + ' m, budget ' + f1(I.bac) + ' m') : '', tone: tone(m.cpi, 0.98, 0.93, true) }, dz('cpi', 'ev')));
      if (m.marginAfterPct !== undefined) tiles.push(unsure({ label: late ? (ar ? 'هامش الربح بعد التأخير' : 'Margin after delay') : (ar ? 'هامش الربح المتوقع' : 'Forecast margin'), value: m.marginAfterPct.toFixed(1) + '%', note: late ? (ar ? f1(m.marginNowPct) + '% قبل الغرامة، و' + f1(m.marginBasePct) + '% عند التعاقد' : f1(m.marginNowPct) + '% before penalty, ' + f1(m.marginBasePct) + '% at contract') : (ar ? f1(m.marginBasePct) + '% عند التعاقد' : f1(m.marginBasePct) + '% at contract'), tone: tone(m.marginAfterPct - m.marginBasePct, -0.5, -2, true) }, dz('margin', 'contract', 'eac')));
      if (m.forecastEnd) tiles.push(unsure({ label: ar ? 'التسليم المتوقع' : 'Forecast handover', value: ar ? fmtDate(m.forecastEnd, lang, true) : MON.en[m.forecastEnd.getUTCMonth()].slice(0, 3) + ' ' + m.forecastEnd.getUTCFullYear(), note: late ? (ar ? 'متأخر ' + dayWord(m.delayDays, true) : m.delayDays + ' days after contract') : m.earlyDays > 0 ? (ar ? 'قبل الموعد التعاقدي بـ' + dayWord(m.earlyDays, true) : m.earlyDays + ' days before contract') : (ar ? 'في الموعد التعاقدي' : 'On the contract date'), tone: late ? (m.delayDays > 30 ? 'bad' : 'warn') : 'good' }, dz('forecastEnd')));
      var side = [];
      (m.risks || []).slice(0, 3).forEach(function (r) { side.push({ no: r.no, text: r.text, score: r.score, level: r.level }); });
      var foot = [];
      if (I.safeHours) foot.push(ar ? f1(I.safeHours / 1e6) + ' مليون ساعة عمل آمنة' + (I.lti === 0 ? ' بلا حوادث مضيعة للوقت' : '') : f1(I.safeHours / 1e6) + ' m safe man-hours' + (I.lti === 0 ? ', no lost-time injury' : ''));
      var t = ar ? 'الإنجاز ' + f1(m.actual) + '% مقابل ' + f1(m.planned) + '% مخطط' + (late ? '، والتسليم المتوقع ' + fmtDate(m.forecastEnd, lang) + ' بتأخر ' + dayWord(m.delayDays, true) : '')
        : 'Progress is ' + f1(m.actual) + '% against ' + f1(m.planned) + '% planned' + (late ? '; handover is forecast on ' + fmtDate(m.forecastEnd, lang) + ', ' + m.delayDays + ' days late' : '');
      if (dz('actual', 'planned', 'gap', 'forecastEnd')) t = warnT(dz('actual', 'planned', 'gap', 'forecastEnd'), ['الإنجاز', 'Progress']);
      out.push({ kind: 'dash', id: 'dash', auto: true, kicker: (ar ? 'لوحة المؤشرات' : 'Dashboard') + (asOf ? ' · ' + asOf : '') + (m.ok ? '' : (ar ? ' · في الملف أرقام لا تتفق، انظر الملحق' : ' · figures in the file disagree, see the appendix')), title: P(t), tiles: tiles, risks: side, foot: foot.map(P),
        curve: m.curve ? curveData(m, lang, true) : null });
    }
    // S-curve
    if (m.curve) {
      var ttl = late ? (ar ? 'بالوتيرة الحالية ينتهي المشروع في ' + fmtDate(m.forecastEnd, lang) + '، بعد الموعد التعاقدي بـ' + dayWord(m.delayDays, true) : 'At the current pace the project finishes on ' + fmtDate(m.forecastEnd, lang) + ', ' + m.delayDays + ' days after the contract date')
        : m.gap > 0.5 ? (ar ? 'التقدم يسبق المنحنى المخطط بـ' + f1(m.gap) + ' نقطة' + (m.earlyDays > 0 ? '، والتسليم المتوقع قبل الموعد بـ' + dayWord(m.earlyDays, true) : '') : 'Progress is ' + f1(m.gap) + ' points ahead of the planned curve' + (m.earlyDays > 0 ? ', and handover is forecast ' + m.earlyDays + ' days early' : ''))
        : (ar ? 'التقدم يسير وفق المنحنى المخطط' : 'Progress is following the planned curve');
      var tk = ar ? 'الفجوة اليوم ' + f1(Math.abs(m.gap)) + ' نقطة' + (m.spi !== undefined ? '، ومؤشر الجدول ' + m.spi.toFixed(2) : '') + '. ' + (late ? 'الخط المتقطع يفترض استمرار التأخر الحالي في كل الأعمال دون معالجة.' : '')
        : 'The gap today is ' + f1(Math.abs(m.gap)) + ' points' + (m.spi !== undefined ? ' and SPI is ' + m.spi.toFixed(2) : '') + '. ' + (late ? 'The dashed line assumes every discipline keeps its current delay.' : '');
      var rec = m.bestOption && m.options && m.bestOption !== m.options[0] && !dz('options') ? m.bestOption : null;
      if (late && m.spi !== undefined && !(m.curve && m.curve.forecast)) tk = ar ? 'مؤشر الجدول ' + m.spi.toFixed(2) + (m.forecastEnd ? '. التسليم المتوقع في ورقة المراحل ' + fmtDate(m.forecastEnd, lang, true) + '.' : '.') : 'SPI is ' + m.spi.toFixed(2) + (m.forecastEnd ? '. The milestones sheet forecasts handover in ' + fmtDate(m.forecastEnd, lang, true) + '.' : '.');
      else if (late && m.spi !== undefined) tk = ar ? 'مؤشر الجدول ' + m.spi.toFixed(2) + '. منحنى «المتوقع» يفترض بقاء التأخر الحالي في كل الأعمال، فيبلغ 100% في ' + fmtDate(m.forecastEnd, lang, true) + '.' + (rec ? ' ' + rec.name + ' تقرّب التسليم إلى ' + fmtDate(rec.end, lang) + '.' : '')
        : 'SPI ' + m.spi.toFixed(2) + '. At today\'s delays the forecast reaches 100% in ' + fmtDate(m.forecastEnd, lang, true) + (rec ? '; the ' + rec.name.toLowerCase() + ' brings handover to ' + fmtDate(rec.end, lang) + '.' : '.');
      var cDz = dz('curve', 'forecastEnd');
      if (cDz) ttl = warnT(cDz, ['المنحنى', 'The S-curve']);
      if (late && !(m.spi !== undefined)) tk = '';
      out.push({ kind: 'scurve', id: 'scurve', auto: true, kicker: (ar ? 'منحنى التقدم' : 'Progress S-curve') + (asOf ? ' · ' + asOf : ''), title: P(ttl), data: curveData(m, lang, false), big: (m.gap > 0 ? '+' : '-') + f1(Math.abs(m.gap)), bigLabel: (ar ? 'نقطة عن المخطط' + (dd ? ' حتى ' + dd : '') : 'points against plan') + (cDz || dz('actual', 'planned', 'gap') ? (ar ? '، غير مؤكدة' : ', unconfirmed') : ''), takeaway: P(tk.trim()) });
    }
    // decision: the options side by side, with what the committee is asked for
    if (m.options && m.options.length >= 2 && m.bestOption && m.bestOption !== m.options[0]) {
      var base = m.options[0], best = m.bestOption, save = r1(base.total - best.total), gain = base.delay - best.delay;
      out.push({ kind: 'decision', id: 'decision', auto: true, kicker: ar ? 'القرار المطلوب' : 'Decision needed',
        title: P(dz('options') ? warnT(dz('options'), ['قرار الخيارات', 'The options decision']) : ar ? 'نطلب اعتماد ' + best.name + ': توفر ' + f1(save) + ' مليون ر.س وتقرّب التسليم ' + dayWord(gain, true) : 'We ask you to approve the ' + best.name.toLowerCase() + ': it saves SAR ' + f1(save) + ' m and brings handover ' + gain + ' days closer'),
        options: m.options.map(function (o) { return { name: P(o.name), note: P(o.note), end: fmtDate(o.end, lang), delay: o.delay, cost: o.cost, penalty: o.penalty, overhead: o.overhead, total: o.total, best: o === best && !dz('options') }; }),
        penaltyK: I.penaltyK, overheadM: I.overheadM, asks: [] });
    }
    else if (m.options && m.options.length >= 2) {
      var b0 = m.options[0], alt = m.options.slice(1).filter(function (o) { return o.delay !== null && b0.delay !== null && o.delay < b0.delay; })[0];
      if (alt) {
        var extra = r1(alt.total - b0.total), gn = b0.delay - alt.delay;
        out.push({ kind: 'decision', id: 'decision', auto: true, kicker: ar ? 'القرار المطلوب · مال مقابل وقت' : 'Decision needed · money against time',
          title: P(dz('options') ? warnT(dz('options'), ['قرار الخيارات', 'The options decision']) : ar ? alt.name + ' تكلف ' + f1(extra) + ' مليون ر.س أكثر وتقرّب التسليم ' + dayWord(gn, true) + ': القرار للجنة' : 'The ' + alt.name.toLowerCase() + ' costs SAR ' + f1(extra) + ' m more and brings handover ' + gn + ' days closer: the committee decides'),
          options: m.options.map(function (o) { return { name: P(o.name), note: P(o.note), end: fmtDate(o.end, lang), delay: o.delay, cost: o.cost, penalty: o.penalty, overhead: o.overhead, total: o.total, best: false }; }),
          penaltyK: I.penaltyK, overheadM: I.overheadM, asks: [], tradeoff: true });
      }
    }
    // risks
    if (m.risks && m.risks.length) {
      var hi = m.risks.filter(function (r) { return r.level === 'high'; }).length, n = m.risks.length;
      var nW = n + ' ' + (n <= 10 ? 'مخاطر' : 'خطراً');
      var rt = ar ? (hi ? (hi === 1 ? 'خطر واحد' : hi === 2 ? 'خطران' : hi + ' مخاطر') + ' من ' + nW + ' في المنطقة الحمراء، أعلاها ' + m.risks[0].text : 'لا خطر في المنطقة الحمراء من ' + nW + ' مسجلة')
        : (hi ? hi + ' of ' + n + ' risks are red; the highest is ' + m.risks[0].text.charAt(0).toLowerCase() + m.risks[0].text.slice(1) : 'None of the ' + n + ' risks is red');
      out.push({ kind: 'risk', id: 'risk', auto: true, kicker: ar ? 'مصفوفة المخاطر' : 'Risk matrix', title: P(rt), risks: m.risks.slice(0, 6).map(function (r) { return { no: r.no, text: P(r.text), owner: P(r.owner), resp: P(r.resp), p: r.p, i: r.i, score: r.score, level: r.level }; }) });
    }
    // cash: last months of certified, received and cost
    if (m.cash) {
      var C = m.cash, cc = C.cols.findIndex(function (x) { return RE.certified.test(x.name); }), rc = C.cols.findIndex(function (x) { return RE.received.test(x.name); }), ac2 = C.cols.findIndex(function (x) { return RE.ac.test(x.name); });
      var sum = function (j) { return r1(C.cols[j].values.reduce(function (s2, v) { return s2 + (v || 0); }, 0)); }, nM = C.cats.length;
      var cert = sum(cc), recv = sum(rc), cost = ac2 >= 0 ? sum(ac2) : null, gapC = cost !== null ? r1(cost - recv) : r1(cert - recv);
      var cats2 = C.cats.map(function (d) { return d instanceof Date ? shortMonth(d, lang) : d; });
      var ttlC = cost !== null && gapC > 0 ? (ar ? 'صرفنا ' + f1(cost) + ' مليون في ' + nM + ' أشهر وحصّلنا ' + f1(recv) + ' مليون: فجوة ' + f1(gapC) + ' مليون يموّلها المقاول' : 'We spent SAR ' + f1(cost) + ' m in ' + nM + ' months and collected ' + f1(recv) + ' m, leaving a gap of SAR ' + f1(gapC) + ' m that we fund ourselves')
        : (ar ? 'حصّلنا ' + f1(recv) + ' مليون من ' + f1(cert) + ' مليون مستخلصات معتمدة في ' + nM + ' أشهر' : 'We collected SAR ' + f1(recv) + ' m of ' + f1(cert) + ' m certified in ' + nM + ' months');
      if (dz('cash')) ttlC = warnT(dz('cash'), ['التدفق النقدي', 'The cash flow']);
      var tkC = ar ? 'المستخلصات المعتمدة ' + f1(cert) + ' مليون' + (I.retention ? ' بعد حجز ' + f1(I.retention) + '% محتجزات' : '') + '، والمحصّل منها ' + f1(recv) + ' مليون.' : 'Certified SAR ' + f1(cert) + ' m' + (I.retention ? ' after ' + f1(I.retention) + '% retention' : '') + ', of which ' + f1(recv) + ' m collected.';
      out.push({ kind: 'scurve', id: 'cash', auto: true, kicker: (ar ? 'التدفق النقدي' : 'Cash flow') + ' · ' + (ar ? 'مليون ر.س في الشهر' : 'SAR m a month'), title: P(ttlC),
        data: { type: 'bar', dir: 'col', catHead: '', cats: cats2, series: C.cols.map(function (x) { return { name: x.name, values: x.values }; }), pct: false, unitText: '', plan: -1, actual: -1, time: true, skip: 1, palette: ['bar2', 'chart2', 'hero'], under: ac2 >= 0 ? { label: ar ? 'الفجوة التراكمية (التكلفة − المحصّل)' : 'Running gap (cost − collected)', values: (function () { var run = 0; return C.cols[ac2].values.map(function (v, i) { run += (v || 0) - (C.cols[rc].values[i] || 0); return r1(run); }); })() } : null },
        big: '-' + f1(gapC), bigLabel: (ar ? 'مليون ر.س فجوة نقدية في ' + nM + ' أشهر' : 'SAR m cash gap in ' + nM + ' months') + (dz('cash') ? (ar ? '، غير مؤكدة' : ', unconfirmed') : ''), takeaway: P(tkC), cashSlide: true });
    }
    // what changed since the last report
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
    // disciplines: who makes up the gap
    if (m.disc) {
      var dsorted = m.disc.slice().sort(function (x, y) { return x.gapPts - y.gapPts; }), t2 = dsorted.slice(0, 2), t2sum = r1(-(t2[0].gapPts + t2[1].gapPts)), lead = dsorted[dsorted.length - 1];
      var discTitle = m.gap < 0 && t2[0].gapPts < 0 && t2[1].gapPts < 0
        ? (ar ? '«' + t2[0].name + '» و«' + t2[1].name + '» وحدهما ' + f1(t2sum) + ' من ' + f1(Math.abs(m.gap)) + ' نقاط الفجوة' : '“' + t2[0].name + '” and “' + t2[1].name + '” alone account for ' + f1(t2sum) + ' of the ' + f1(Math.abs(m.gap)) + '-point gap')
        : m.gap < 0 ? (ar ? '«' + t2[0].name + '» وحدها ' + f1(-t2[0].gapPts) + ' من ' + f1(Math.abs(m.gap)) + ' نقاط الفجوة' : '“' + t2[0].name + '” alone accounts for ' + f1(-t2[0].gapPts) + ' of the ' + f1(Math.abs(m.gap)) + '-point gap')
        : (ar ? 'الإنجاز يسبق المخطط بـ' + f1(m.gap) + ' نقطة، وأكثر ما يتقدم «' + lead.name + '»' : 'Progress is ' + f1(m.gap) + ' points ahead of plan, led by ' + lead.name);
      if (dz('actual', 'planned', 'gap', 'disc')) discTitle = warnT(dz('disc', 'actual', 'planned', 'gap'), ['الإنجاز حسب الأعمال', 'Progress by discipline']);
      out.push({ kind: 'disc', id: 'disc', auto: true, kicker: ar ? 'الإنجاز حسب الأعمال · موزون بقيمتها' : 'Progress by discipline · weighted by value',
        title: P(discTitle),
        rows: m.disc.map(function (d) { return { name: P(d.name), w: d.w, p: d.p, a: d.a, gap: d.aBlank || d.pBlank ? null : d.gapPts, aBlank: d.aBlank, pBlank: d.pBlank }; }), total: { w: m.weights, p: m.planned, a: m.actual, gap: m.gap } });
    }
    // milestones: contract date against forecast
    if (m.miles && m.miles.length) {
      var open1 = m.miles.filter(function (x) { return !x.done && x.delay > 0; }).sort(function (x, y) { return y.delay - x.delay; })[0];
      var nf = m.milesNoForecast || [];
      var tm = ar ? (open1 ? 'أكبر تأخر في «' + open1.name + '»: ' + dayWord(open1.delay, true) : nf.length ? 'لا تأخر في المراحل التي لها تاريخ متوقع' : 'لا تأخر في المراحل') + (m.finish && m.finish !== open1 && m.delayDays > 0 ? '، والتسليم الابتدائي متأخر ' + dayWord(m.delayDays, true) : '')
        : (open1 ? 'The biggest slip is “' + open1.name + '”: ' + open1.delay + ' days' : nf.length ? 'No milestone with a forecast date is late' : 'No milestone is late') + (m.finish && m.finish !== open1 && m.delayDays > 0 ? '; handover is ' + m.delayDays + ' days late' : '');
      if (nf.length) tm += ar ? '، و' + (nf.length === 1 ? '«' + nf[0].name + '» بلا تاريخ متوقع في الملف' : arN(nf.length, ['مرحلة', 'مرحلتان', 'مراحل', 'مرحلة']) + ' بلا تاريخ متوقع في الملف') : (nf.length === 1 ? '; “' + nf[0].name + '” has no forecast date in the file' : '; ' + nf.length + ' milestones have no forecast date in the file');
      out.push({ kind: 'miles', id: 'miles', auto: true, kicker: ar ? 'المراحل الرئيسية · التعاقدي والمتوقع' : 'Key milestones · contract and forecast', title: P(tm), dataDate: I.dataDate, start: I.start,
        rows: m.miles.map(function (x) { return { name: P(x.name), base: x.base, fc: x.fc, baseT: fmtDate(x.base, lang), fcT: fmtDate(x.fc, lang), delay: x.delay, done: x.done, stateT: x.done ? (x.delay > 0 ? (ar ? 'اكتمل متأخراً ' + dayWord(x.delay, true) : 'Done, ' + x.delay + ' days late') : (ar ? 'اكتمل في موعده' : 'Done on time')) : x.delay > 0 ? (ar ? 'متأخر ' + dayWord(x.delay, true) : x.delay + ' days late') : x.delay < 0 ? (ar ? 'قبل الموعد بـ' + dayWord(-x.delay, true) : -x.delay + ' days early') : !x.fc ? (ar ? 'بلا تاريخ متوقع' : 'No forecast') : (ar ? 'في الموعد' : 'On time') }; }) });
    }
    // earned value
    if (m.evm && m.cpi !== undefined) {
      var ecats = m.evm.cats.map(function (d) { return d instanceof Date ? shortMonth(d, lang) : d; });
      out.push({ kind: 'scurve', id: 'evm', auto: true, kicker: ar ? 'القيمة المكتسبة · مليون ر.س تراكمي' : 'Earned value · SAR m, cumulative',
        title: P(dz('ev', 'cpi') ? warnT(dz('ev', 'cpi'), ['مؤشر التكلفة', 'The cost index']) : ar ? 'كل ريال صُرف أنتج ' + m.cpi.toFixed(2) + ' ريال من العمل، والمنجز ' + (m.ev >= m.pv ? 'أكثر' : 'أقل') + ' من المخطط بـ' + f1(Math.abs(m.pv - m.ev)) + ' مليون' : 'Each riyal spent bought ' + m.cpi.toFixed(2) + ' of work, and work done is SAR ' + f1(Math.abs(m.pv - m.ev)) + ' m ' + (m.ev >= m.pv ? 'ahead of' : 'behind') + ' plan'),
        data: { type: 'line', dir: 'col', catHead: '', cats: ecats, series: [{ name: ar ? 'القيمة المخططة PV' : 'Planned value (PV)', values: m.evm.pv }, { name: ar ? 'القيمة المكتسبة EV' : 'Earned value (EV)', values: m.evm.ev }, { name: ar ? 'التكلفة الفعلية AC' : 'Actual cost (AC)', values: m.evm.ac }], pct: false, unitText: '', plan: 0, actual: 1, time: true, skip: 3, palette: ['muted', 'chart2', 'hero'], min: Math.floor(Math.min.apply(null, m.evm.ev) / 20) * 20, marks: [{ s: 0, i: m.evm.pv.length - 1, pos: 't' }, { s: 1, i: m.evm.pv.length - 1, pos: 'b' }] },
        big: m.cpi.toFixed(2), bigLabel: (ar ? 'مؤشر التكلفة CPI' : 'Cost index (CPI)') + (dz('ev', 'cpi') ? (ar ? '، غير مؤكد' : ', unconfirmed') : ''),
        takeaway: P(ar ? 'صرفنا ' + f1(m.ac) + ' مليون على عمل قيمته ' + f1(m.ev) + ' مليون.' + (m.eac !== undefined && isFinite(m.eac) && !dz('eac', 'ev', 'cpi') ? ' إذا بقي المؤشر كما هو تبلغ التكلفة النهائية ' + f1(m.eac) + ' مليون، أي ' + (m.eac >= I.bac ? f1(m.eac - I.bac) + ' مليون فوق الميزانية.' : f1(I.bac - m.eac) + ' مليون تحت الميزانية.') : '')
          : 'Actual cost SAR ' + f1(m.ac) + ' m against earned value ' + f1(m.ev) + ' m and planned ' + f1(m.pv) + ' m.' + (m.eac !== undefined && isFinite(m.eac) && !dz('eac', 'ev', 'cpi') ? ' At this index the final cost is ' + f1(m.eac) + ' m against a ' + f1(I.bac) + ' m budget.' : '')) });
    }
    // change orders
    if (m.cos && m.cos.rows.length) {
      var cu = m.cos.unit, nA = m.cos.rows.filter(function (r) { return /(معتمد|approved)/i.test(clean(r[m.cos.statusCol])); }).length, nP = m.cos.rows.length - nA;
      var toM = function (v) { return /ألف|k\b|thousand/i.test(cu) ? f1(v / 1000) : f1(v); };
      out.push({ kind: 'cos', id: 'cos', auto: true, kicker: ar ? 'أوامر التغيير' : 'Change orders',
        title: P(ar ? arN(nA, ['أمر معتمد', 'أمران معتمدان', 'أوامر معتمدة', 'أمراً معتمداً']) + ' بـ' + toM(m.cos.approved) + ' مليون ضمن العقد، و' + arN(nP, ['أمر', 'أمران', 'أوامر', 'أمراً']) + ' بـ' + toM(m.cos.pending) + ' مليون ' + (nP === 1 ? 'ينتظر' : 'تنتظر') + ' البت' : (nA === 1 ? 'One change order' : nA + ' change orders') + ' approved, worth SAR ' + toM(m.cos.approved) + ' m within the contract; ' + (nP === 1 ? 'one' : nP) + ' worth SAR ' + toM(m.cos.pending) + ' m ' + (nP === 1 ? 'awaits' : 'await') + ' a decision'),
        head: m.cos.head.map(P), rows: m.cos.rows.map(function (r) { return r.map(function (c) { return c === null || c === undefined ? '' : typeof c === 'number' ? c.toLocaleString('en-US') : P(clean(c)); }); }), valueCol: m.cos.valueCol, statusCol: m.cos.statusCol,
        totals: [[ar ? 'المعتمد' : 'Approved', m.cos.approved.toLocaleString('en-US')], [ar ? 'قيد المراجعة' : 'Under review', m.cos.pending.toLocaleString('en-US')]] });
    }
    // where the numbers come from
    var tr = traceOf(m, m._ctl, lang);
    if (tr.length) out.push({ kind: 'trace', id: 'trace', auto: true, kicker: ar ? 'ملحق · مصدر كل رقم' : 'Appendix · where each figure comes from',
      title: P(ar ? 'كل رقم في العرض محسوب من ملف المتابعة' + (m.ok ? '، ونجحت فحوص الاتساق كلها' : '، وفيه ' + arN(m.checks.filter(function (c) { return !c.ok; }).length, ['تعارض واحد يحتاج', 'تعارضان يحتاجان', 'تعارضات تحتاج', 'تعارضاً يحتاج']) + ' مراجعة') : 'Every figure is worked out from the tracking file' + (m.ok ? ', and every consistency check passed' : ', and ' + (function (k) { return k === 1 ? 'one contradiction needs' : k + ' contradictions need'; })(m.checks.filter(function (c) { return !c.ok; }).length) + ' a look')),
      rows: tr.map(function (x) { return [P(ar ? x.ar : x.en), x.v, x.src, P(x.how[ar ? 'ar' : 'en']), x.chk]; }), checks: m.checks.map(function (c) { return { ok: c.ok, text: P(ar ? c.ar : c.en) }; }) });
    // reading order: decision, dashboard, changes | schedule | cost and cash | risks | appendix
    var sec = function (ar1, en1) { return { kind: 'section', auto: true, title: ar ? ar1 : en1 }; };
    var by = {}; out.forEach(function (x) { by[x.id || x.kind] = x; });
    var order = [by.decision, by.dash, by.changes, sec('الجدول الزمني', 'Schedule'), by.scurve, by.disc, by.miles, sec('التكلفة والتدفق النقدي', 'Cost and cash'), by.evm, by.cash, by.cos, sec('المخاطر', 'Risks'), by.risk, by.trace].filter(Boolean);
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

  return { recognize: recognize, analyse: analyse, compare: compare, explain: explain, slides: slides, dateOf: dateOf, fmtDate: fmtDate, classify: classify };
});
