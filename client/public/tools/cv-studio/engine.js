/* CV Studio engine: pure, no document. Checks a CV by written rules and orders it for one job. It never writes a skill the person did not state.
   cv = {phone, mail, summary: {ar, en}, jobs: [{id, from, to (year.month as year * 12 + month, to null = today), points: [{ar, en, tags}]}], study, skills: [{id, tags}]}
   job = {id, wants: [{tag, must}]} */
(function (root) {
  'use strict';
  var hasNumber = function (s) { return /[0-9٠-٩]/.test(s); };
  function tags(cv) { var t = {}; cv.jobs.forEach(function (j) { j.points.forEach(function (p) { p.tags.forEach(function (x) { t[x] = (t[x] || 0) + 1; }); }); }); cv.skills.forEach(function (s) { s.tags.forEach(function (x) { t[x] = (t[x] || 0) + 1; }); }); return t; }
  /** What the job asks for: found (stated somewhere in the CV), shown (an experience line proves it), missing (nowhere: add it only if it is true). */
  function match(cv, job) {
    var t = tags(cv), proof = {}; cv.jobs.forEach(function (j) { j.points.forEach(function (p) { p.tags.forEach(function (x) { proof[x] = true; }); }); });
    var out = { shown: [], said: [], missing: [], must: [] }; job.wants.forEach(function (w) { if (proof[w.tag]) out.shown.push(w.tag); else if (t[w.tag]) out.said.push(w.tag); else { out.missing.push(w.tag); if (w.must) out.must.push(w.tag); } });
    var full = job.wants.reduce(function (a, w) { return a + (w.must ? 2 : 1); }, 0), got = job.wants.reduce(function (a, w) { return a + (w.must ? 2 : 1) * (proof[w.tag] ? 1 : t[w.tag] ? 0.5 : 0); }, 0);
    out.score = full ? got / full : 0; return out;
  }
  function gaps(cv, now) { // months with no work between two jobs, more than three
    var l = cv.jobs.slice().sort(function (a, b) { return a.from - b.from; }), end = null, out = []; l.forEach(function (j) { if (end !== null && j.from - end > 3) out.push({ from: end, to: j.from, months: j.from - end }); end = Math.max(end || 0, j.to === null ? now : j.to); });
    if (end !== null && now - end > 3) out.push({ from: end, to: now, months: now - end }); return out;
  }
  function months(cv, now) { // time at work, a month held in two jobs counted once
    var seen = {}; cv.jobs.forEach(function (j) { for (var m = j.from; m < (j.to === null ? now : j.to); m++) seen[m] = 1; }); return Object.keys(seen).length;
  }
  function check(cv, now) {
    var pts = [].concat.apply([], cv.jobs.map(function (j) { return j.points; })), num = pts.filter(function (p) { return hasNumber(p.en); }).length, g = gaps(cv, now), words = pts.reduce(function (a, p) { return a + p.en.split(/\s+/).length; }, 0) + cv.summary.en.split(/\s+/).length;
    return [{ id: 'contact', ok: !!(cv.phone && cv.mail) }, { id: 'numbers', ok: num >= pts.length / 2, n: num, of: pts.length }, { id: 'gap', ok: !g.length, gap: g[0] || null }, { id: 'long', ok: words <= 350, n: words }, { id: 'summary', ok: cv.summary.en.split(/\s+/).length <= 45 }];
  }
  /** The same CV ordered for one job: the lines and skills it asks for come first. Nothing is added and nothing is dropped. */
  function fit(cv, job) {
    var want = {}; job.wants.forEach(function (w) { want[w.tag] = w.must ? 2 : 1; }); var worth = function (x) { return x.tags.reduce(function (a, t) { return a + (want[t] || 0); }, 0); };
    var sort = function (l) { return l.map(function (x, i) { return { x: x, i: i, v: worth(x) }; }).sort(function (a, b) { return b.v - a.v || a.i - b.i; }).map(function (o) { return Object.assign({}, o.x, { hit: o.v > 0 }); }); };
    return Object.assign({}, cv, { jobs: cv.jobs.map(function (j) { return Object.assign({}, j, { points: sort(j.points) }); }), skills: sort(cv.skills) });
  }
  function sample() {
    var ym = function (y, m) { return y * 12 + m; };
    var cv = { name: ['نايف المثالي', 'Naif Almithali'], role: ['محاسب', 'Accountant'], city: ['الرياض', 'Riyadh'], phone: '05X XXX XXXX', mail: 'naif@example.com',
      summary: { ar: 'محاسب بخبرة في الإقفال الشهري والإقرارات الضريبية، يحوّل ملفات متفرقة إلى تقارير تقرؤها الإدارة في دقيقة.', en: 'Accountant with experience in month-end close and VAT returns, who turns scattered files into reports a manager reads in a minute.' },
      jobs: [
        { id: 'j1', title: ['محاسب أول', 'Senior accountant'], at: ['شركة المثال للتجارة', 'Example Trading'], from: ym(2022, 3), to: null, points: [{ ar: 'أقفلت حسابات 4 فروع كل شهر، وقلّصت مدة الإقفال من 9 أيام إلى 4.', en: 'Closed the books of 4 branches each month and cut the close from 9 days to 4.', tags: ['close'] }, { ar: 'أعددت 19 إقراراً ضريبياً ربعياً بلا غرامات.', en: 'Prepared 19 quarterly VAT returns with no penalty.', tags: ['vat'] }, { ar: 'أشرفت على محاسبين اثنين ودرّبتهما على النظام المحاسبي.', en: 'Supervised 2 accountants and trained them on the accounting system.', tags: ['team', 'erp'] }, { ar: 'بنيت ملف Excel يقارن المصروف بالميزانية لكل فرع.', en: 'Built an Excel file that compares spending with budget for each branch.', tags: ['excel'] }] },
        { id: 'j2', title: ['محاسب', 'Accountant'], at: ['مؤسسة تجارية', 'A trading firm'], from: ym(2019, 6), to: ym(2021, 8), points: [{ ar: 'سجّلت نحو 600 فاتورة شهرياً وطابقتها مع كشوف البنك.', en: 'Recorded about 600 invoices a month and matched them to the bank statements.', tags: ['erp'] }, { ar: 'جهّزت ملفات المراجع الخارجي وأجبت عن ملاحظاته.', en: 'Prepared the external auditor’s files and answered the findings.', tags: ['audit'] }] },
        { id: 'j3', title: ['متدرب', 'Trainee'], at: ['مكتب محاسبة', 'An accounting office'], from: ym(2018, 9), to: ym(2019, 6), points: [{ ar: 'راجعت مستندات 12 عميلاً صغيراً قبل إقرارات الزكاة.', en: 'Reviewed the documents of 12 small clients before their zakat returns.', tags: ['audit'] }] }],
      study: ['بكالوريوس محاسبة، 2018', 'BSc in Accounting, 2018'], skills: [{ id: 'excel', tags: ['excel'] }, { id: 'english', tags: ['english'] }, { id: 'vat', tags: ['vat'] }, { id: 'powerbi', tags: ['powerbi'] }, { id: 'erp', tags: ['erp'] }] };
    var jobs = [{ id: 'senior', n: ['محاسب أول', 'Senior accountant'], wants: [['close', 1], ['vat', 1], ['erp', 0], ['team', 0], ['excel', 0]] }, { id: 'analyst', n: ['محلل مالي', 'Financial analyst'], wants: [['excel', 1], ['powerbi', 1], ['forecast', 1], ['close', 0], ['english', 0]] }, { id: 'auditor', n: ['مراجع داخلي', 'Internal auditor'], wants: [['audit', 1], ['controls', 1], ['excel', 0], ['vat', 0], ['english', 0]] }].map(function (j) { return { id: j.id, n: j.n, wants: j.wants.map(function (w) { return { tag: w[0], must: !!w[1] }; }) }; });
    return { cv: cv, jobs: jobs, now: ym(2026, 12) };
  }
  var api = { match: match, gaps: gaps, months: months, check: check, fit: fit, tags: tags, sample: sample };
  root.CvEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
