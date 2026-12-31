/* Report Factory, the report in words: figures (ledger.js) to blocks of titles, sentences and tables, in Arabic or English. The screen, the Word file and the
   printed page are all made of these blocks, so they can't differ; once a period is closed its blocks are kept and never written again. Pure. */
(function (root) {
  'use strict';
  var R = root.ReportLedger, K = root.ReportTable.K, C = root.CollectReader;
  var MON = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  var CUR = { SAR: ['ر.س', 'SAR'], AED: ['د.إ', 'AED'], KWD: ['د.ك', 'KWD'], BHD: ['د.ب', 'BHD'], QAR: ['ر.ق', 'QAR'], OMR: ['ر.ع', 'OMR'], USD: ['$', 'USD'], EUR: ['€', 'EUR'], EGP: ['ج.م', 'EGP'], JOD: ['د.أ', 'JOD'], GBP: ['£', 'GBP'], YER: ['ر.ي', 'YER'] };
  var iso = function (s) { return '\u2066' + s + '\u2069'; };
  function plain(n, dec) { var a = Math.abs(n), t = a.toFixed(dec).split('.'); return t[0].replace(/\B(?=(\d{3})+$)/g, ',') + (t[1] ? '.' + t[1] : ''); }
  /** A figure as read: 1,250.50, with a true minus that stays on its left. */
  function num(v, dec, plus) { var n = v / K, r = +Math.abs(n).toFixed(dec); return r === 0 ? plain(0, dec) : n < 0 ? iso('−' + plain(n, dec)) : plus ? iso('+' + plain(n, dec)) : plain(n, dec); }
  function day(d, l, noYear) { return +d.slice(8) + ' ' + MON[l][+d.slice(5, 7) - 1] + (noYear ? '' : ' ' + d.slice(0, 4)); }
  function period(id, l) { if (id.length === 7) return MON[l][+id.slice(5) - 1] + ' ' + id.slice(0, 4); var a = R.start(id), b = R.end(id), one = a.slice(0, 7) === b.slice(0, 7); return l === 'en' ? 'week of ' + (one ? +a.slice(8) : day(a, l, a.slice(0, 4) === b.slice(0, 4))) + ' to ' + day(b, l) : 'أسبوع ' + (one ? +a.slice(8) : day(a, l, a.slice(0, 4) === b.slice(0, 4))) + ' إلى ' + day(b, l); }
  function brief(id, l) { return id.length === 7 ? MON[l][+id.slice(5) - 1].slice(0, l === 'en' ? 3 : 9) + ' ' + id.slice(2, 4) : +id.slice(8) + '/' + +id.slice(5, 7); }
  function count(n, l, ar, en) { return l === 'en' ? plain(n, 0) + ' ' + (n === 1 ? en[0] : en[1]) : n === 1 ? ar[0] : n === 2 ? ar[1] : plain(n, 0) + ' ' + (n % 100 >= 3 && n % 100 <= 10 ? ar[2] : n % 100 >= 11 ? ar[3] : ar[4] || ar[0].split(' ')[0]); }
  var LINES = [['سطر واحد', 'سطران', 'أسطر', 'سطراً', 'سطر'], ['line', 'lines']], lines = function (n, l) { return count(n, l, LINES[0], LINES[1]); };
  var share = function (a, b) { return b ? a / b * 100 : null; }, pct = function (x, plus) { if (x === null || !isFinite(x)) return '—'; var t = Math.abs(x) >= 1000 ? plain(x, 0) : plain(x, 1); return t === '0.0' ? '0%' : x < 0 ? iso('−' + t + '%') : plus ? iso('+' + t + '%') : t + '%'; };
  var WHY = { total: ['أسطر إجمالي', 'total lines'], heading: ['عناوين مكررة', 'repeated headings'], note: ['ملاحظات بلا أرقام', 'notes with no figure'], empty: ['بلا رقم', 'no figure'], bad: ['رقم لا يُقرأ', 'a figure that can’t be read'], cur: ['عملة أخرى', 'another currency'], unit: ['وحدة أخرى', 'another unit'], noday: ['بلا تاريخ', 'no date'], badday: ['تاريخ لا يُقرأ', 'a date that can’t be read'], future: ['تاريخ لم يأتِ بعد', 'a date still to come'], twice: ['سطر مكرر', 'a repeated line'], state: ['ملغي أو مسترجع', 'cancelled or returned'], late: ['لم يكتمل بعد', 'not finished yet'], moved: ['رصيد من فترة سابقة', 'a balance from an earlier period'] };
  var cols = function (set, use) { return set.cols.filter(function (c) { return c.use === use; }); };

  /** rep = ReportLedger.report(…); o = {lang, title, company, by, issued, note, left: [{why}], file, used, cur} → [{t, …}] */
  /** «المبيعات (بالألف)», "Sales (SAR '000)": the figures stand for thousands or millions, and are said so. */
  function scale(name) { var t = String(name || '').replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u0652]/g, '').toLowerCase(); return /(^|[^\u0621-\u064a])(ب?ال)?(الاف|الف)(?![\u0621-\u064a])|['’‘,]000|\bthousands?\b|\(\s*(sar|sr|ريال)?\s*k\s*\)|\bk (sar|sr)\b/.test(t) ? 'k' : /(^|[^\u0621-\u064a])(ب?ال)?(مليون|ملايين)(?![\u0621-\u064a])|\bmillions?\b|\(\s*(sar|sr)?\s*mn?\s*\)/.test(t) ? 'm' : ''; }
  function blocks(rep, set, o) {
    var l = o.lang === 'en' ? 'en' : 'ar', L = function (a, e) { return l === 'en' ? e : a; }, B = [], add = function (t, more) { B.push(Object.assign({ t: t }, more)); }, w = rep.w, now = rep.now, was = now.was, P = period(rep.id, l), PP = rep.prev && period(rep.prev.id, l), G = cols(set, 'group');
    var all = [now.s].concat(was ? [was.s] : [], rep.series.map(function (x) { return x.s || []; })), dec = w.map(function (_, k) { return all.some(function (s) { return (s[k] || 0) % K !== 0; }) || now.groups.some(function (g) { return g.some(function (x) { return x.s[k] % K !== 0; }); }) ? 2 : 0; });
    var unit = o.cur ? (CUR[o.cur] || [o.cur, o.cur])[l === 'en' ? 1 : 0] : '', val = function (v, k, plus) { var t = num(v, dec[k], plus), z = scale(w[k].name); t += z ? ' ' + L(z === 'k' ? 'ألف' : 'مليون', z === 'k' ? 'thousand' : 'million') : ''; return w[k].unit === 'cur' && unit ? L(t + ' ' + unit, unit + ' ' + t) : t; }, lab = function (k) { return w[k].label || w[k].name; };
    var tone = function (d, k) { return !d || !w[k].good ? '' : (d > 0) === (w[k].good > 0) ? 'good' : 'bad'; }, name = function (x) { return x || L('غير محدد', 'Not given'); }, apart = function (x) { return '\u2068' + x + '\u2069'; }, moved = function (d) { return d > 0 ? L('أعلى', 'up') : L('أقل', 'down'); };
    var span = rep.upto ? L(' حتى ', ' up to ') + day(rep.upto, l, true) : '', prevSpan = rep.prev && rep.prev.to ? L(' حتى ', ' up to ') + day(rep.prev.to, l, true) : '', d0 = was ? now.s[0] - was.s[0] : null;

    add('title', { v: o.title }); add('sub', { v: [P + span, o.company && apart(o.company)].filter(Boolean).join(' · ') });
    add('small', { v: [o.by ? L('إعداد: ', 'Prepared by: ') + apart(o.by) : '', L('تاريخ الإصدار: ', 'Issued: ') + day(o.issued, l)].filter(Boolean).join(' · ') });
    // the one sentence a manager reads
    var lead = lab(0) + L(': ', ': ') + val(now.s[0], 0) + '. ';
    if (was) lead += d0 === 0 ? L('مثل ' + PP + prevSpan + ' تماماً.', 'Exactly as in ' + PP + prevSpan + '.') : L(moved(d0) + ' من ' + PP + prevSpan + ' بـ' + val(Math.abs(d0), 0), moved(d0) + ' ' + val(Math.abs(d0), 0) + ' on ' + PP + prevSpan).replace(/^\w/, function (c) { return c.toUpperCase(); }) + (was.s[0] ? ' (' + pct(share(d0, Math.abs(was.s[0])), true) + ')' : '') + '.';
    else lead += rep.gap ? L('لا مقارنة: ' + period(R.shift(rep.id, -1), l) + ' ليس مقفلاً هنا، وآخر ما أُقفل هو ' + period(rep.gap, l) + '.', 'Nothing to compare with: ' + period(R.shift(rep.id, -1), l) + ' isn’t closed here; the last one closed is ' + period(rep.gap, l) + '.') : L('هذا أول تقرير، فلا مقارنة بعد.', 'This is the first report, so there is nothing to compare with yet.');
    add('box', { v: lead, tone: tone(d0, 0) || 'plain' });
    if (rep.prev && rep.prev.short && !rep.upto) add('small', { v: L('تنبيه: أُقفل ' + PP + ' على أرقامه حتى ' + day(rep.prev.short, l) + ' فقط، فالمقارنة به ناقصة.', 'Note: ' + PP + ' was closed on its figures up to ' + day(rep.prev.short, l) + ' only, so the comparison is incomplete.') });
    if (o.note) { add('h1', { v: L('تعليقنا', 'Our comment') }); o.note.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { add('p', { v: x }); }); }

    add('h1', { v: L('الأرقام الرئيسية', 'Key figures') });
    var head = ['', P + span].concat(was ? [PP + prevSpan, L('الفرق', 'Change'), '%'] : [], rep.year ? [L('قبل سنة', 'A year ago'), L('الفرق', 'Change')] : [], rep.target.some(Boolean) ? [L('المستهدف', 'Target'), L('الفرق عنه', 'Against it')] : []);
    var rowOf = function (label, v, p, y, t, f, ton) { var d = p === null ? null : v - p; return [label, f(v)].concat(was ? [f(p), { v: f(d, true), tone: ton(d) }, pct(share(d, Math.abs(p)), true)] : [], rep.year ? [f(y), { v: f(v - y, true), tone: ton(v - y) }] : [], rep.target.some(Boolean) ? t ? [f(t.t), { v: f(t.gap, true), tone: ton(t.gap) }] : ['—', '—'] : []); };
    add('table', { as: 'figures', head: head, rows: w.map(function (c, k) { return rowOf(lab(k), now.s[k], was && was.s[k], rep.yearly && rep.yearly.was.s[k], rep.target[k], function (v, plus) { return val(v, k, plus); }, function (d) { return tone(d, k); }); }) });

    G.forEach(function (g, gi) {
      var list = now.groups[gi], gl = g.label || g.name, many = w.length > 1; if (list.length < 2 && !list[0]) return; add('h1', { v: was ? L('الفرق حسب ' + gl, 'The change by ' + gl.toLowerCase()) : L('حسب ' + gl, 'By ' + gl.toLowerCase()) });
      if (was && d0 !== null) {
        var by = list.map(function (x) { return { name: name(x.name), d: x.s[0] - x.was.s[0] }; }).filter(function (x) { return x.d; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }), same = by.filter(function (x) { return d0 === 0 || (x.d > 0) === (d0 > 0); }).slice(0, 2), other = by.filter(function (x) { return d0 !== 0 && (x.d > 0) !== (d0 > 0); })[0];
        if (!by.length) add('p', { v: L('لم يتغير أي منها.', 'None of them changed.') });
        else add('p', { v: (d0 === 0 ? L('المجموع لم يتغير، لكن أكبر حركة كانت في ', 'The total did not move, but the largest movements were in ') : L((d0 < 0 ? 'أكثر النقص' : 'أكثر الزيادة') + ' من ', (d0 < 0 ? 'Most of the fall' : 'Most of the rise') + ' came from ')) + same.map(function (x) { return apart(x.name) + ' (' + val(x.d, 0, true) + ')'; }).join(L(' و', ' and ')) + (other ? L('، وفي الاتجاه الآخر ', '; the other way, ') + apart(other.name) + ' (' + val(other.d, 0, true) + ')' : '') + '.' });
      }
      var top = list.length > 16 ? list.slice(0, 15) : list, rest = list.slice(top.length), zero = w.map(function () { return 0; }), sum = function (x, f) { return x.reduce(function (t, y) { return t.map(function (v, k) { return v + f(y)[k]; }); }, zero); };
      var line = function (n, s, p, note) { return [n + (note ? ' (' + note + ')' : ''), val(s[0], 0), pct(share(s[0], now.s[0]))].concat(p ? [val(p[0], 0), { v: val(s[0] - p[0], 0, true), tone: tone(s[0] - p[0], 0) }] : [], many ? w.slice(1).map(function (_, k) { return val(s[k + 1], k + 1); }) : []); };
      var rows = top.map(function (x) { return line(name(x.name), x.s, x.was && x.was.s, x.fresh ? L('جديد', 'new') : x.left ? L('لم يظهر هذه المرة', 'not there this time') : ''); });
      if (rest.length) rows.push(line(L('الباقون (' + rest.length + ')', 'The others (' + rest.length + ')'), sum(rest, function (x) { return x.s; }), was && sum(rest, function (x) { return x.was.s; })));
      rows.push(line(L('المجموع', 'Total'), now.s, was && was.s)); add('table', { as: 'group', head: [gl, P, L('الحصة', 'Share')].concat(was ? [PP, L('الفرق', 'Change')] : [], many ? w.slice(1).map(function (_, k) { return lab(k + 1) + (was ? ' (' + P.replace(/ \d{4}$/, '') + ')' : ''); }) : []), rows: rows, strong: [rows.length - 1], widths: [2.4].concat([1.4, 0.8], was ? [1.4, 1.4] : [], many ? w.slice(1).map(function () { return 1.3; }) : []) });
    });

    var seen = rep.series.filter(function (x) { return x.s; }); if (seen.length > 2) { add('h1', { v: set.every === 'week' ? L('آخر الأسابيع', 'The last weeks') : L('آخر الأشهر', 'The last months') }); add('chart', { title: lab(0) + (w[0].unit === 'cur' && unit ? ' (' + (scale(w[0].name) ? L(scale(w[0].name) === 'k' ? 'ألف ' : 'مليون ', scale(w[0].name) === 'k' ? 'thousand ' : 'million ') : '') + unit + ')' : ''), cats: rep.series.map(function (x) { return brief(x.id, l); }), vals: rep.series.map(function (x) { return x.s ? x.s[0] / K : null; }), words: rep.series.map(function (x) { return brief(x.id, l) + ': ' + (x.s ? val(x.s[0], 0) : '—'); }).join(L('، ', ', ')) }); if (seen.length < rep.series.length) add('small', { v: L('الفراغ فترة لم تُقفل هنا.', 'A gap is a period not closed here.') }); }
    if (rep.fixes.length) {
      add('h1', { v: L('تصحيحات على فترات سابقة', 'Corrections to earlier periods') });
      rep.fixes.forEach(function (f) { var t = f.told, parts = []; if (t.added.length) parts.push(L('أُضيف ', '') + lines(t.added.length, l) + L('', ' added')); if (t.changed.length) parts.push(L('تغيّر ', '') + lines(t.changed.length, l) + L('', ' changed')); if (t.gone.length) parts.push(L('حُذف ', '') + lines(t.gone.length, l) + L('', ' taken out')); var i = 0, moves = w.map(function (_, k) { return k; }).filter(function (k) { return f.was[k] !== f.now[k]; }); i = moves.length ? moves[0] : 0;
        add('li', { lead: period(f.of, l) + ':', v: lab(i) + L(' كان ', ' was ') + val(f.was[i], i) + L('، وصار ', ', and is now ') + val(f.now[i], i) + ' (' + val(f.now[i] - f.was[i], i, true) + '). ' + parts.join(L('، و', ', ')) + '.' }); });
      add('small', { v: L('التقارير التي أُرسلت لا تتغير. المقارنة أعلاه تأخذ الأرقام المصححة.', 'Reports already sent do not change. The comparison above uses the corrected figures.') });
    }
    add('h1', { v: L('عن هذه الأرقام', 'About these figures') });
    var why = {}; (o.left || []).forEach(function (x) { why[x.why] = (why[x.why] || 0) + 1; }); var ks = Object.keys(why);
    add('small', { v: L('حُسب التقرير من ', 'Worked out from ') + lines(now.n, l) + (was ? L(' (مقابل ' + lines(was.n, l) + ' في ' + PP + prevSpan + ')', ' (' + num(was.n * K, 0) + ' in ' + PP + prevSpan + ')') : '') + (o.file ? L(' في الملف «' + apart(o.file) + '»', ' in the file “' + o.file + '”') : '') + '. ' + (ks.length ? L('ولم يدخل في الحساب من الملف: ', 'Left out of the file: ') + ks.map(function (k) { return (WHY[k] || [k, k])[l === 'en' ? 1 : 0] + ' (' + why[k] + ')'; }).join(L('، ', ', ')) + '. ' : '') + (o.mixed && o.mixed.length ? L('الكميات تجمع وحدات مختلفة: ', 'Quantities add different units together: ') + o.mixed.map(apart).join(L('، ', ', ')) + '. ' : '') + (rep.upto ? L('الأرقام حتى ' + day(rep.upto, l) + '، وقورنت بالأيام نفسها قبلها.', 'Figures run to ' + day(rep.upto, l) + ' and are compared with the same days before.') : '') });
    return B;
  }
  var api = { blocks: blocks, scale: scale, period: period, brief: brief, day: day, num: num, pct: pct, lines: lines, count: count, WHY: WHY, CUR: CUR, MON: MON }; root.ReportWords = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
