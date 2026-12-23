/* Report Factory engine — turns a table into a written management report.
   Pure functions, no DOM: works in Node (require) and in the browser (window.ReportEngine).
   Flow: rows → detect() (what each column means) → suggest() (which report fits) → compute() (numbers)
         → write() (report blocks in Arabic or English, concise or detailed) and reading() (DASHIO panel).
   Everything is rule-based statistics written into sentences. It is not a language model. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../_kit/kit.js'));
  else root.ReportEngine = factory(root.DK);
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var num = DK.num, norm = DK.norm, toDate = DK.toDate;

  /* ---------------- language helpers ---------------- */
  function L(l, ar, en) { return l === 'en' ? en : ar; }
  var ISO_A = '\u2066', ISO_B = '\u2069';
  function iso(s, l) { return l === 'en' ? s : ISO_A + s + ISO_B; }
  function fmt(n, d) { return DK.fmt(n, d); }
  function money(n, l, exact) {
    var a = Math.abs(n), s;
    if (!exact && a >= 1e6) s = fmt(n / 1e6, 2) + L(l, ' مليون', 'M');
    else s = fmt(Math.round(n));
    if (n < 0) { s = s.replace('-', ''); return l === 'en' ? '−SAR ' + s : iso('−' + s, l) + ' ر.س'; }
    return l === 'en' ? 'SAR ' + s : s + ' ر.س';
  }
  function pct(x, dec) { if (!isFinite(x)) return '—'; var a = Math.abs(x) * 100; return fmt(x * 100, dec !== undefined ? dec : (a < 10 && a !== Math.round(a) ? 1 : 0)) + '%'; }
  function spct(x, l) { if (!isFinite(x)) return '—'; return iso((x > 0 ? '+' : x < 0 ? '−' : '') + pct(Math.abs(x)), l); }
  var MON_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthOf(key, l, opt) {
    var y = +key.slice(0, 4), m = +key.slice(5, 7) - 1;
    if (opt === 'short') return l === 'en' ? MON_EN[m].slice(0, 3) : MON_AR[m];
    if (opt === 'noyear') return l === 'en' ? MON_EN[m] : MON_AR[m];
    return (l === 'en' ? MON_EN[m] : MON_AR[m]) + ' ' + y;
  }
  function dateText(d, l) { if (!d) return '—'; return d.getDate() + ' ' + (l === 'en' ? MON_EN[d.getMonth()] : MON_AR[d.getMonth()]) + ' ' + d.getFullYear(); }
  function dateShort(d) { if (!d) return '—'; return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function periodText(keys, l) {
    if (!keys.length) return '';
    var a = keys[0], b = keys[keys.length - 1];
    if (a === b) return monthOf(a, l);
    if (a.slice(0, 4) === b.slice(0, 4)) return monthOf(a, l, 'noyear') + ' – ' + monthOf(b, l);
    return monthOf(a, l) + ' – ' + monthOf(b, l);
  }
  // Arabic counted nouns: [one, two, 3-10, 11-99, 100s]
  var NOUN = {
    row: { ar: ['صف واحد', 'صفّان', 'صفوف', 'صفاً', 'صف', 'صفّين'], en: ['row', 'rows'] },
    task: { ar: ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة', 'مهمة', 'مهمتين'], en: ['task', 'tasks'] },
    txn: { ar: ['عملية واحدة', 'عمليتان', 'عمليات', 'عملية', 'عملية', 'عمليتين'], en: ['transaction', 'transactions'] },
    month: { ar: ['شهر واحد', 'شهران', 'أشهر', 'شهراً', 'شهر', 'شهرين'], en: ['month', 'months'] },
    day: { ar: ['يوم واحد', 'يومان', 'أيام', 'يوماً', 'يوم', 'يومين'], en: ['day', 'days'] },
    entry: { ar: ['قيد واحد', 'قيدان', 'قيود', 'قيداً', 'قيد', 'قيدين'], en: ['entry', 'entries'] },
    value: { ar: ['قيمة واحدة', 'قيمتان', 'قيم', 'قيمة', 'قيمة', 'قيمتين'], en: ['value', 'values'] },
    group: { ar: ['فئة واحدة', 'فئتان', 'فئات', 'فئة', 'فئة', 'فئتين'], en: ['group', 'groups'] },
    column: { ar: ['عمود واحد', 'عمودان', 'أعمدة', 'عموداً', 'عمود', 'عمودين'], en: ['column', 'columns'] }
  };
  /** gen = true after a preposition (من، على، عبر، بعد…): the dual takes its genitive form */
  function count(n, noun, l, gen) {
    var f = NOUN[noun];
    if (l === 'en') return fmt(n) + ' ' + (n === 1 ? f.en[0] : f.en[1]);
    if (n === 1) return f.ar[0];
    if (n === 2) return gen && f.ar[5] ? f.ar[5] : f.ar[1];
    var r = n % 100;
    if (r >= 3 && r <= 10) return fmt(n) + ' ' + f.ar[2];
    if (r >= 11) return fmt(n) + ' ' + f.ar[3];
    return fmt(n) + ' ' + f.ar[4];
  }
  /** count + adjective that agrees: adj = {ar:[one, two, many], en:'word'} */
  function cnta(n, noun, adj, l) {
    if (l === 'en') return count(n, noun, l) + ' ' + adj.en;
    return count(n, noun, l) + ' ' + (n === 1 ? adj.ar[0] : n === 2 ? adj.ar[1] : adj.ar[2]);
  }
  var ADJ = {
    late: { ar: ['متأخرة', 'متأخرتان', 'متأخرة'], en: 'late' }, risk: { ar: ['مهددة بالتأخر', 'مهددتان بالتأخر', 'مهددة بالتأخر'], en: 'at risk' },
    dupRow: { ar: ['مكرر تماماً', 'مكرران تماماً', 'مكررة تماماً'], en: 'exactly duplicated' }, dupRowS: { ar: ['مكرر', 'مكرران', 'مكررة'], en: 'duplicated' },
    missingV: { ar: ['ناقصة', 'ناقصتان', 'ناقصة'], en: 'missing' }, open: { ar: ['مفتوحة', 'مفتوحتان', 'مفتوحة'], en: 'open' }, neg: { ar: ['بالسالب', 'بالسالب', 'بالسالب'], en: 'below zero' }
  };
  function rowsRef(rows, l, off) {
    off = off || 2;
    var list = rows.slice(0, 4).map(function (i) { return fmt(i + off); }).join(L(l, '، ', ', ')) + (rows.length > 4 ? '…' : '');
    return rows.length === 1 ? L(l, 'الصف ', 'row ') + list : L(l, 'الصفوف ', 'rows ') + list;
  }
  function itsSum(n, l) { return l === 'en' ? 'totalling' : (n === 1 ? 'قيمته' : n === 2 ? 'مجموعهما' : 'مجموعها'); }
  function q(s, l) { return l === 'en' ? '“' + s + '”' : '«' + s + '»'; }
  function joinList(arr, l) {
    if (arr.length <= 1) return arr.join('');
    if (l === 'en') return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    return arr.slice(0, -1).join('، ') + ' و' + arr[arr.length - 1];
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* ---------------- reading pasted cells ---------------- */
  /** Cells copied from Excel arrive tab-separated; CSV and semicolons also work. Quoted cells may hold newlines. */
  function parsePaste(text) {
    text = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) return [];
    var first = text.split('\n').slice(0, 5).join('\n');
    var sep = first.indexOf('\t') >= 0 ? '\t' : ((first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',');
    var rows = [], row = [], cell = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += ch;
      } else if (ch === '"' && cell === '') inQ = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    row.push(cell); rows.push(row);
    return rows.map(function (r) { return r.map(function (c) { c = c.trim(); return c === '' ? null : c; }); })
      .filter(function (r) { return r.some(function (c) { return c !== null; }); });
  }

  /* ---------------- understanding columns ---------------- */
  var KINDS = ['date', 'amount', 'category', 'party', 'qty', 'budget', 'task', 'owner', 'status', 'progress', 'start', 'due'];
  var WORDS = {
    progress: ['نسبه الانجاز', 'الانجاز', 'انجاز', 'نسبه الاكتمال', 'الاكتمال', 'نسبه التنفيذ', 'progress', 'complete', 'completion', 'percent complete', 'done'],
    due: ['تاريخ الاستحقاق', 'الاستحقاق', 'تاريخ الانتهاء', 'الانتهاء', 'موعد التسليم', 'التسليم', 'الموعد النهائي', 'due', 'due date', 'deadline', 'end date', 'finish', 'target date'],
    start: ['تاريخ البدء', 'البدء', 'البدايه', 'تاريخ البدايه', 'start', 'start date', 'begin'],
    budget: ['الميزانيه', 'ميزانيه', 'المعتمد', 'المخطط', 'المستهدف', 'الهدف', 'budget', 'planned', 'target', 'plan'],
    task: ['المهمه', 'مهمه', 'النشاط', 'نشاط', 'task', 'activity', 'milestone', 'deliverable', 'work item'],
    owner: ['المسؤول', 'مسؤول', 'المكلف', 'الفريق', 'فريق', 'المنفذ', 'owner', 'assignee', 'responsible', 'team'],
    party: ['المورد', 'مورد', 'الجهه', 'الجهة', 'المستفيد', 'العميل', 'عميل', 'القناه', 'الفرع', 'فرع', 'vendor', 'supplier', 'payee', 'customer', 'client', 'channel', 'branch', 'store'],
    category: ['البند', 'بند', 'نوع المصروف', 'المرحله', 'مرحله', 'الصنف', 'صنف', 'التصنيف', 'الفئه', 'القسم', 'الحساب', 'category', 'phase', 'stage', 'item', 'product', 'type', 'department', 'line', 'expense type', 'account'],
    status: ['الحاله', 'حاله', 'الوضع', 'status', 'state']
  };
  function wordKind(name) {
    var n = ' ' + norm(name) + ' ', best = null, bestLen = 0;
    Object.keys(WORDS).forEach(function (k) {
      WORDS[k].forEach(function (w) { var nw = norm(w); if (nw && n.indexOf(' ' + nw + ' ') >= 0 && nw.length > bestLen) { best = k; bestLen = nw.length; } });
    });
    return best;
  }
  function dateShare(body, ci) {
    var f = 0, d = 0; body.forEach(function (r) { var v = r[ci]; if (v === null || v === undefined || String(v).trim() === '') return; f++; if (toDate(v)) d++; });
    return f ? d / f : 0;
  }
  /** rows: array of arrays (header somewhere in the first rows). Returns a model with a report role ("kind") per column. */
  function detect(rows) {
    var s = DK.sense(rows || []);
    var body = s.rows;
    var cols = s.cols.map(function (c) {
      var wk = wordKind(c.name), k = null;
      // a money column with a few junk cells ("N/A", "غير معروف") is still a money column
      if ((c.type === 'category' || c.type === 'text') && (c.role === 'amount' || c.role === 'cost' || c.role === 'qty' || wk === 'budget' || DK.roleOf(c.name) === 'amount' || DK.roleOf(c.name) === 'cost')) {
        var f0 = 0, n0 = 0; body.forEach(function (r) { var v = r[c.i]; if (blank(v)) return; f0++; if (DK.isNumeric(v)) n0++; });
        if (f0 && n0 / f0 >= 0.6) c = Object.assign({}, c, { type: 'number', role: DK.roleOf(c.name) === 'cost' ? 'cost' : (c.role || DK.roleOf(c.name)) });
      }
      var isNum = c.type === 'number' || c.type === 'percent', isDate = c.type === 'date';
      var datey = !isNum && dateShare(body, c.i) >= 0.8 && c.filled > 0;
      if (wk === 'progress' && isNum) k = 'progress';
      else if (c.type === 'percent') k = 'progress';
      else if ((wk === 'due' || wk === 'start') && (isDate || datey)) k = wk;
      else if (wk === 'budget' && isNum) k = 'budget';
      else if (isDate || (datey && c.role === 'date')) k = 'date';
      else if (isNum && (c.role === 'qty')) k = 'qty';
      else if (isNum && (c.role === 'amount' || c.role === 'cost')) k = 'amount';
      else if (!isNum && !isDate) {
        if (wk === 'task' || wk === 'owner' || wk === 'status' || wk === 'party' || wk === 'category') k = wk;
        else if (c.role === 'person') k = 'owner';
        else if (c.role === 'status') k = 'status';
        else if (c.role === 'customer' || c.role === 'branch') k = 'party';
        else if (c.role === 'category' || c.role === 'product') k = 'category';
      }
      return { i: c.i, name: c.name, type: c.type, kind: k, filled: c.filled, unique: c.unique, sum: c.sum, min: c.min, max: c.max };
    });
    // a "done %" column typed as plain numbers between 0 and 1 or 0 and 100 with a % in its name
    cols.forEach(function (c) { if (!c.kind && c.type === 'number' && /%|٪/.test(c.name) && c.min >= 0 && c.max <= 100) c.kind = 'progress'; });
    // two date columns in a task list: first is start, second is due
    var dates = cols.filter(function (c) { return c.kind === 'date'; });
    var taskish = cols.some(function (c) { return c.kind === 'progress' || c.kind === 'status' || c.kind === 'task'; });
    if (taskish && dates.length >= 2 && !cols.some(function (c) { return c.kind === 'due'; })) { dates[0].kind = cols.some(function (c) { return c.kind === 'start'; }) ? null : 'start'; dates[dates.length - 1].kind = 'due'; }
    else if (taskish && dates.length === 1 && !cols.some(function (c) { return c.kind === 'due'; })) dates[0].kind = 'due';
    // keep one column per kind: the one with the strongest name, then the largest total / most filled
    KINDS.forEach(function (k) {
      var hold = cols.filter(function (c) { return c.kind === k; });
      if (hold.length < 2) return;
      hold.sort(function (a, b) { return (wordKind(b.name) === k) - (wordKind(a.name) === k) || (k === 'amount' ? Math.abs(b.sum) - Math.abs(a.sum) : b.filled - a.filled) || a.i - b.i; });
      hold.slice(1).forEach(function (c) {
        c.kind = null;
        if (k === 'category' && !cols.some(function (x) { return x.kind === 'party'; })) c.kind = 'party';
        else if (k === 'amount' && !cols.some(function (x) { return x.kind === 'qty'; }) && c.sum < hold[0].sum) c.kind = null;
      });
    });
    // fill gaps: a money column, a grouping column, a task label
    var n = body.length || 1;
    if (!cols.some(function (c) { return c.kind === 'amount'; })) {
      var cand = cols.filter(function (c) { return c.type === 'number' && !c.kind; }).sort(function (a, b) { return Math.abs(b.sum) - Math.abs(a.sum); })[0];
      if (cand && !cols.some(function (c) { return c.kind === 'progress'; })) cand.kind = 'amount';
    }
    if (!cols.some(function (c) { return c.kind === 'category'; })) {
      var g = cols.filter(function (c) { return !c.kind && (c.type === 'category' || c.type === 'text') && c.unique >= 2 && c.unique <= Math.max(12, n * 0.5); })[0];
      if (g) g.kind = 'category';
    }
    if (cols.some(function (c) { return c.kind === 'progress' || c.kind === 'status'; }) && !cols.some(function (c) { return c.kind === 'task'; })) {
      var t = cols.filter(function (c) { return !c.kind && c.type === 'text'; }).sort(function (a, b) { return b.unique - a.unique; })[0];
      if (t) t.kind = 'task';
    }
    // where the data starts in the sheet, so notes can say "row 43" the way Excel numbers it
    var clean = (rows || []).filter(function (r) { return r && r.some(function (c) { return !blank(c); }); }), hi = -1;
    for (var k = 0; k < Math.min(clean.length, 10); k++) { if (String(clean[k][0] === null || clean[k][0] === undefined ? '' : clean[k][0]).trim() === s.header[0] && String(clean[k][1] === null || clean[k][1] === undefined ? '' : clean[k][1]).trim() === s.header[1]) { hi = k; break; } }
    return finish({ header: s.header, rows: body, cols: cols, offset: hi + 2 });
  }
  function finish(model) {
    var roles = {}; KINDS.forEach(function (k) { roles[k] = null; });
    model.cols.forEach(function (c) { if (c.kind) roles[c.kind] = c.i; });
    model.roles = roles; return model;
  }
  /** Sets what one column means (kind null = ignore). A kind is held by one column at a time. */
  function setRole(model, colIndex, kind) {
    var cols = model.cols.map(function (c) { var x = Object.assign({}, c); if (kind && x.kind === kind) x.kind = null; if (x.i === colIndex) x.kind = kind || null; return x; });
    return finish({ header: model.header, rows: model.rows, cols: cols, offset: model.offset });
  }

  /* ---------------- which report fits ---------------- */
  var EXP_W = ['مصروف', 'مصاريف', 'مصروفات', 'تكلفه', 'تكاليف', 'نفقات', 'نفقه', 'مورد', 'رواتب', 'ايجار', 'كهرباء', 'صيانه', 'اشتراك', 'expense', 'expenses', 'cost', 'costs', 'spend', 'vendor', 'supplier', 'rent', 'salary', 'salaries', 'utilities', 'payee'];
  var SAL_W = ['مبيعات', 'مبيع', 'ايراد', 'ايرادات', 'دخل', 'عميل', 'طلب', 'طلبات', 'كميه', 'sales', 'sale', 'revenue', 'income', 'customer', 'order', 'orders', 'qty', 'quantity', 'units', 'invoice'];
  function scoreWords(text, words) { var t = ' ' + norm(text) + ' ', s = 0; words.forEach(function (w) { var nw = norm(w); if (t.indexOf(nw) >= 0) s++; }); return s; }
  function suggest(model) {
    var r = model.roles;
    if (r.progress !== null || (r.status !== null && (r.due !== null || r.task !== null))) return { type: 'progress', why: { ar: 'وجدت أعمدة حالة ونسبة إنجاز ومواعيد، فهذا جدول مهام.', en: 'I found status, completion and due-date columns, so this is a task list.' } };
    if (r.amount === null) return { type: 'summary', why: { ar: 'لا يوجد عمود مبالغ واضح، فاخترت ملخصاً عاماً للبيانات.', en: 'There is no clear money column, so a general data summary fits best.' } };
    var head = model.header.join(' ');
    var sample = r.category !== null ? model.rows.slice(0, 60).map(function (x) { return x[r.category]; }).join(' ') : '';
    var e = scoreWords(head, EXP_W) * 2 + Math.min(3, scoreWords(sample, EXP_W)), s = scoreWords(head, SAL_W) * 2 + Math.min(3, scoreWords(sample, SAL_W)) + (r.qty !== null ? 2 : 0);
    if (e > s) return { type: 'expenses', why: { ar: 'أسماء الأعمدة والبنود تدل على مصروفات (موردون، رواتب، تكاليف).', en: 'Column and line names point to expenses (vendors, salaries, costs).' } };
    if (s > 0) return { type: 'sales', why: { ar: 'أسماء الأعمدة تدل على مبيعات (مبيعات، كمية، عملاء).', en: 'Column names point to sales (sales, quantity, customers).' } };
    return { type: 'summary', why: { ar: 'يوجد عمود أرقام لكن لا يتضح أنه مبيعات أو مصروفات، فاخترت ملخصاً عاماً.', en: 'There is a numeric column but it is not clearly sales or expenses, so a general summary fits.' } };
  }

  /* ---------------- data quality ---------------- */
  function blank(v) { return v === null || v === undefined || String(v).trim() === ''; }
  function quality(model, type) {
    var r = model.roles, rows = model.rows, issues = [];
    var used = KINDS.filter(function (k) { return r[k] !== null; });
    used.forEach(function (k) {
      var ci = r[k], miss = []; rows.forEach(function (row, i) { if (blank(row[ci])) miss.push(i); });
      if (miss.length) issues.push({ code: 'missing', kind: k, col: model.header[ci], n: miss.length, rows: miss });
    });
    var seen = {}, dups = [], dupAmt = 0;
    rows.forEach(function (row, i) { var key = row.map(function (c) { return blank(c) ? '' : String(c).trim(); }).join('\u0001'); if (seen[key] !== undefined) { dups.push(i); if (r.amount !== null) dupAmt += num(row[r.amount]); } else seen[key] = i; });
    if (dups.length) issues.push({ code: 'duplicate', n: dups.length, rows: dups, amount: dupAmt });
    if (r.amount !== null) {
      var bad = [], neg = [], negAmt = 0;
      rows.forEach(function (row, i) { var v = row[r.amount]; if (blank(v)) return; if (!DK.isNumeric(v)) bad.push(i); else if (num(v) < 0) { neg.push(i); negAmt += num(v); } });
      if (bad.length) issues.push({ code: 'notNumber', col: model.header[r.amount], n: bad.length, rows: bad });
      if (neg.length && type !== 'summary') issues.push({ code: 'negative', n: neg.length, rows: neg, amount: negAmt });
    }
    ['date', 'due', 'start'].forEach(function (k) {
      if (r[k] === null) return; var bd = [];
      rows.forEach(function (row, i) { var v = row[r[k]]; if (!blank(v) && !toDate(v)) bd.push(i); });
      if (bd.length) issues.push({ code: 'badDate', col: model.header[r[k]], n: bd.length, rows: bd });
    });
    if (r.progress !== null) {
      var scale = progScale(model), out = [];
      rows.forEach(function (row, i) { var v = row[r.progress]; if (blank(v)) return; var p = num(v) / scale; if (p < 0 || p > 1.0001) out.push(i); });
      if (out.length) issues.push({ code: 'progressRange', n: out.length, rows: out });
    }
    var score = 100;
    issues.forEach(function (x) { var share = x.n / Math.max(rows.length, 1); score -= Math.min(30, Math.round(share * 100 * (x.code === 'duplicate' || x.code === 'notNumber' ? 3 : 1.5)) + 3); });
    return { rows: rows.length, issues: issues, score: Math.max(0, Math.min(100, score)), offset: model.offset || 2 };
  }
  function progScale(model) {
    var ci = model.roles.progress, mx = 0; if (ci === null) return 1;
    model.rows.forEach(function (r) { var v = r[ci]; if (!blank(v)) { var x = num(v); if (Math.abs(x) > mx) mx = Math.abs(x); } });
    var pctTyped = model.rows.some(function (r) { return /%|٪/.test(String(r[ci] || '')); });
    return (pctTyped || mx > 1.0001) ? 100 : 1;
  }

  /* ---------------- numbers ---------------- */
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; }
  function str(v) { return blank(v) ? '' : String(v).trim(); }
  function moneyFacts(model, type) {
    var r = model.roles, rows = model.rows;
    var items = rows.map(function (row, i) {
      var a = blank(row[r.amount]) || !DK.isNumeric(row[r.amount]) ? NaN : num(row[r.amount]);
      return { i: i, amt: a, date: r.date !== null ? toDate(row[r.date]) : null, cat: r.category !== null ? str(row[r.category]) : '', party: r.party !== null ? str(row[r.party]) : '',
        budget: r.budget !== null && !blank(row[r.budget]) ? num(row[r.budget]) : NaN, qty: r.qty !== null && !blank(row[r.qty]) ? num(row[r.qty]) : NaN };
    }).filter(function (x) { return isFinite(x.amt); });
    var f = { type: type, n: items.length, rowsIn: rows.length, total: 0, months: [], cats: [], parties: [] };
    items.forEach(function (x) { f.total += x.amt; });
    f.avgTicket = f.n ? f.total / f.n : 0;
    if (r.qty !== null) { f.qty = items.reduce(function (s, x) { return s + (isFinite(x.qty) ? x.qty : 0); }, 0); }
    // months
    var mm = {};
    items.forEach(function (x) { if (!x.date) return; var k = x.date.getFullYear() + '-' + String(x.date.getMonth() + 1).padStart(2, '0'); if (!mm[k]) mm[k] = { key: k, value: 0, count: 0, cats: {} }; mm[k].value += x.amt; mm[k].count++; var c = x.cat || '—'; mm[k].cats[c] = (mm[k].cats[c] || 0) + x.amt; });
    f.months = Object.keys(mm).sort().map(function (k) { return mm[k]; });
    var M = f.months.length;
    if (M) {
      var dated = f.months.reduce(function (s, m) { return s + m.value; }, 0);
      f.avgMonth = dated / M;
      f.best = f.months.reduce(function (a, b) { return b.value > a.value ? b : a; });
      f.worst = f.months.reduce(function (a, b) { return b.value < a.value ? b : a; });
    }
    if (M >= 2) {
      f.last = f.months[M - 1]; f.prev = f.months[M - 2];
      f.lastChange = f.prev.value ? (f.last.value - f.prev.value) / Math.abs(f.prev.value) : 0;
      f.trend = M >= 3 ? DK.trend(f.months.map(function (m) { return m.value; })).growth : f.lastChange;
      f.months.forEach(function (m, i) { m.change = i ? (f.months[i - 1].value ? (m.value - f.months[i - 1].value) / Math.abs(f.months[i - 1].value) : 0) : null; });
    }
    // categories
    var cm = {};
    items.forEach(function (x) { var c = x.cat || (type === 'expenses' ? '—' : '—'); if (!cm[c]) cm[c] = { key: c, value: 0, count: 0, budget: 0, hasBudget: false, byMonth: {} }; cm[c].value += x.amt; cm[c].count++; if (isFinite(x.budget)) { cm[c].budget += x.budget; cm[c].hasBudget = true; } if (x.date) { var k = x.date.getFullYear() + '-' + String(x.date.getMonth() + 1).padStart(2, '0'); cm[c].byMonth[k] = (cm[c].byMonth[k] || 0) + x.amt; } });
    f.cats = Object.keys(cm).map(function (k) { var c = cm[k]; c.share = f.total ? c.value / f.total : 0; return c; }).sort(function (a, b) { return b.value - a.value; });
    if (r.category === null) f.cats = [];
    f.top3Share = f.cats.slice(0, 3).reduce(function (s, c) { return s + c.share; }, 0);
    // category growth: second half of the months vs first half (monthly average)
    if (M >= 4 && f.cats.length) {
      var half = Math.floor(M / 2), firstK = f.months.slice(0, half).map(function (m) { return m.key; }), lastK = f.months.slice(M - half).map(function (m) { return m.key; });
      f.cats.forEach(function (c) {
        // typical month of each half (median), so one unusual month does not pass for growth
        var a = median(firstK.map(function (k) { return c.byMonth[k] || 0; })), b = median(lastK.map(function (k) { return c.byMonth[k] || 0; }));
        c.firstAvg = a; c.lastAvg = b; c.growth = a > 0 ? (b - a) / a : (b > 0 ? Infinity : 0);
        var vals = f.months.map(function (m) { return c.byMonth[m.key] || 0; }), present = vals.filter(function (v) { return v !== 0; }).length;
        var mean = vals.reduce(function (s, v) { return s + v; }, 0) / M, sd = Math.sqrt(vals.reduce(function (s, v) { return s + (v - mean) * (v - mean); }, 0) / M);
        c.cv = mean ? sd / Math.abs(mean) : 0; c.steady = present >= M * 0.75 && c.cv <= 0.12 && c.value > 0;
      });
      var big = f.cats.filter(function (c) { return c.share >= 0.03 && isFinite(c.growth) && c.firstAvg > 0; });
      f.grower = big.slice().sort(function (a, b) { return b.growth - a.growth; })[0];
      if (f.grower && f.grower.growth < 0.15) f.grower = null;
      f.decliner = big.slice().sort(function (a, b) { return a.growth - b.growth; })[0];
      if (f.decliner && f.decliner.growth > -0.15) f.decliner = null;
      f.steadyShare = f.cats.filter(function (c) { return c.steady; }).reduce(function (s, c) { return s + c.share; }, 0);
      f.steadyCats = f.cats.filter(function (c) { return c.steady; });
      f.variableCats = f.cats.filter(function (c) { return !c.steady && c.value > 0; });
    }
    // unusual months: far from the average, with the line that explains most of the gap
    if (M >= 3) {
      var vals2 = f.months.map(function (m) { return m.value; }), avg = f.avgMonth;
      var outs = DK.outliers(vals2, 2.5);
      var hi = f.months.filter(function (m, i) { return m.value > avg * 1.25 && (outs.indexOf(i) >= 0 || m.value > avg * 1.35); }).sort(function (a, b) { return b.value - a.value; })[0];
      var lo = f.months.filter(function (m, i) { return m.value < avg * 0.78 && (outs.indexOf(i) >= 0 || m.value < avg * 0.7); }).sort(function (a, b) { return a.value - b.value; })[0];
      function driver(m) {
        if (!f.cats.length) return null; var best = null;
        f.cats.forEach(function (c) { var cAvg = c.value / M, d = (m.cats[c.key] || 0) - cAvg; if (!best || Math.abs(d) > Math.abs(best.delta)) best = { key: c.key, delta: d }; });
        return best;
      }
      if (hi) f.spike = { key: hi.key, value: hi.value, over: (hi.value - avg) / avg, driver: driver(hi) };
      if (lo) f.dip = { key: lo.key, value: lo.value, under: (avg - lo.value) / avg, driver: driver(lo) };
    }
    // parties (vendor / customer / channel / branch)
    if (r.party !== null) {
      var pm = {}; items.forEach(function (x) { var p = x.party || '—'; if (!pm[p]) pm[p] = { key: p, value: 0, count: 0 }; pm[p].value += x.amt; pm[p].count++; });
      f.parties = Object.keys(pm).map(function (k) { pm[k].share = f.total ? pm[k].value / f.total : 0; return pm[k]; }).sort(function (a, b) { return b.value - a.value; });
      f.partyName = model.header[r.party];
    }
    if (r.budget !== null) {
      f.budget = items.reduce(function (s, x) { return s + (isFinite(x.budget) ? x.budget : 0); }, 0);
      f.budgetVar = f.total - f.budget;
      f.overCats = f.cats.filter(function (c) { return c.hasBudget && c.value > c.budget * 1.02; }).sort(function (a, b) { return (b.value - b.budget) - (a.value - a.budget); });
    }
    f.negatives = items.filter(function (x) { return x.amt < 0; });
    f.catName = r.category !== null ? model.header[r.category] : '';
    return f;
  }
  var DONE = ['مكتمل', 'مكتمله', 'منجز', 'منجزه', 'تم', 'انتهى', 'انتهت', 'مغلق', 'مغلقه', 'منتهي', 'done', 'completed', 'complete', 'closed', 'finished'];
  var DOING = ['جاري', 'جاريه', 'قيد التنفيذ', 'قيد العمل', 'تحت التنفيذ', 'بدات', 'in progress', 'ongoing', 'started', 'active', 'wip'];
  var TODO = ['لم يبدا', 'لم تبدا', 'لم يبدأ', 'جديد', 'جديده', 'مخطط', 'بانتظار', 'not started', 'todo', 'to do', 'pending', 'planned', 'new', 'open'];
  var HOLD = ['متوقف', 'متوقفه', 'معلق', 'معلقه', 'موقوف', 'on hold', 'hold', 'blocked', 'paused', 'stopped'];
  function statusOf(v) {
    var n = ' ' + norm(v) + ' '; if (!n.trim()) return null;
    function has(list) { return list.some(function (w) { return n.indexOf(' ' + norm(w) + ' ') >= 0 || n.trim() === norm(w); }); }
    if (has(HOLD)) return 'hold'; if (has(TODO)) return 'todo'; if (has(DOING)) return 'doing'; if (has(DONE)) return 'done';
    if (/متاخر|late|delay|overdue/.test(n)) return 'doing';
    return null;
  }
  function dayDiff(a, b) { return Math.round((a - b) / 864e5); }
  function progressFacts(model, asOf) {
    var r = model.roles, scale = progScale(model);
    asOf = asOf ? new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12) : new Date();
    var weightCol = r.budget !== null ? r.budget : r.amount;
    var tasks = model.rows.map(function (row, i) {
      var p = r.progress !== null && !blank(row[r.progress]) ? num(row[r.progress]) / scale : null;
      if (p !== null) p = Math.max(0, Math.min(1, p));
      var st = r.status !== null ? statusOf(row[r.status]) : null, flag = null;
      if (st === 'done' && p !== null && p < 0.999) flag = 'doneNot100';
      if (st === null) st = p === null ? 'todo' : (p >= 0.999 ? 'done' : (p > 0 ? 'doing' : 'todo'));
      if (p === null) p = st === 'done' ? 1 : 0;
      var due = r.due !== null ? toDate(row[r.due]) : null, start = r.start !== null ? toDate(row[r.start]) : null;
      var done = st === 'done' || p >= 0.999;
      if (done) p = 1; // a task marked done counts as complete (the mismatch is reported in the quality notes)
      var t = { i: i, name: r.task !== null && str(row[r.task]) ? str(row[r.task]) : '#' + (i + 1), owner: r.owner !== null ? str(row[r.owner]) : '', cat: r.category !== null ? str(row[r.category]) : '',
        st: done ? 'done' : st, p: p, due: due, start: start, done: done, flag: flag, w: weightCol !== null && !blank(row[weightCol]) ? Math.max(0, num(row[weightCol])) : 1 };
      t.late = !done && due && due < asOf ? dayDiff(asOf, due) : 0;
      if (!done && due && !t.late) {
        var left = dayDiff(due, asOf), expected = start && due > start ? Math.max(0, Math.min(1, (asOf - start) / (due - start))) : null;
        t.daysLeft = left;
        t.risk = expected !== null ? (expected - p > 0.2 && left <= 30) : (left <= 14 && p < 0.6);
        t.expected = expected;
      }
      return t;
    });
    var f = { type: 'progress', asOf: asOf, n: tasks.length, tasks: tasks };
    var wsum = tasks.reduce(function (s, t) { return s + t.w; }, 0) || 1;
    f.weighted = weightCol !== null && tasks.some(function (t) { return t.w !== 1; });
    f.avgP = tasks.length ? tasks.reduce(function (s, t) { return s + t.p * t.w; }, 0) / wsum : 0;
    f.done = tasks.filter(function (t) { return t.done; });
    f.doing = tasks.filter(function (t) { return t.st === 'doing'; });
    f.todo = tasks.filter(function (t) { return t.st === 'todo'; });
    f.hold = tasks.filter(function (t) { return t.st === 'hold'; });
    f.late = tasks.filter(function (t) { return t.late > 0; }).sort(function (a, b) { return b.late - a.late; });
    f.risk = tasks.filter(function (t) { return t.risk; }).sort(function (a, b) { return a.daysLeft - b.daysLeft; });
    f.noDue = r.due !== null ? tasks.filter(function (t) { return !t.due && !t.done; }) : [];
    f.flags = tasks.filter(function (t) { return t.flag; });
    var om = {};
    tasks.forEach(function (t) { var o = t.owner || '—'; if (!om[o]) om[o] = { key: o, n: 0, open: 0, late: 0, p: 0 }; om[o].n++; om[o].p += t.p; if (!t.done) om[o].open++; if (t.late) om[o].late++; });
    f.owners = r.owner !== null ? Object.keys(om).map(function (k) { om[k].avg = om[k].p / om[k].n; return om[k]; }).sort(function (a, b) { return b.late - a.late || b.open - a.open; }) : [];
    var gm = {};
    tasks.forEach(function (t) { var g = t.cat || '—'; if (!gm[g]) gm[g] = { key: g, n: 0, p: 0, w: 0, late: 0, first: t.i }; gm[g].n++; gm[g].p += t.p * t.w; gm[g].w += t.w; if (t.late) gm[g].late++; });
    f.phases = r.category !== null ? Object.keys(gm).map(function (k) { gm[k].avg = gm[k].w ? gm[k].p / gm[k].w : 0; return gm[k]; }).sort(function (a, b) { return a.first - b.first; }) : [];
    f.slowPhase = f.phases.filter(function (g) { return g.avg < 1; }).sort(function (a, b) { return b.late - a.late || a.avg - b.avg; })[0];
    f.upcoming = tasks.filter(function (t) { return !t.done && t.due && !t.late && t.daysLeft <= 14; }).sort(function (a, b) { return a.daysLeft - b.daysLeft; });
    f.lastDue = tasks.reduce(function (m, t) { return t.due && (!m || t.due > m) ? t.due : m; }, null);
    f.ownerName = r.owner !== null ? model.header[r.owner] : '';
    f.catName = r.category !== null ? model.header[r.category] : '';
    return f;
  }
  function summaryFacts(model) {
    var r = model.roles, f = moneyFacts(model, 'summary');
    f.numeric = model.cols.filter(function (c) { return c.type === 'number' || c.type === 'percent'; }).map(function (c) {
      var vals = model.rows.map(function (row) { return row[c.i]; }).filter(function (v) { return !blank(v) && DK.isNumeric(v); }).map(num);
      var s = vals.reduce(function (a, b) { return a + b; }, 0);
      return { name: c.name, n: vals.length, sum: s, avg: vals.length ? s / vals.length : 0, min: vals.length ? Math.min.apply(null, vals) : 0, max: vals.length ? Math.max.apply(null, vals) : 0 };
    });
    f.textCols = model.cols.filter(function (c) { return c.type === 'category' || c.type === 'text'; }).map(function (c) { return { name: c.name, unique: c.unique, filled: c.filled }; });
    f.amountName = r.amount !== null ? model.header[r.amount] : '';
    f.colCount = model.cols.length;
    return f;
  }
  /** Numbers behind the report. opts.asOf (Date) is "today" for task lists. */
  function compute(model, type, opts) {
    opts = opts || {};
    var f;
    if (type === 'progress') f = progressFacts(model, opts.asOf);
    else if (type === 'summary' || model.roles.amount === null) { f = summaryFacts(model); f.type = 'summary'; }
    else f = moneyFacts(model, type);
    f.quality = quality(model, f.type);
    f.header = model.header; f.roles = model.roles;
    return f;
  }

  /* ---------------- findings (shared by the document and the DASHIO reading) ---------------- */
  // each: {id, tone, w (importance), title, text (for the report), action}
  function moneyFindings(f, l) {
    var out = [], S = f.type === 'sales', noun = S ? L(l, 'المبيعات', 'sales') : L(l, 'المصروفات', 'spending');
    var M = f.months.length;
    if (M >= 3 && isFinite(f.trend)) {
      var up = f.trend > 0.05, down = f.trend < -0.05;
      var good = S ? up : down, bad = S ? down : up;
      out.push({ id: 'trend', w: Math.abs(f.trend) > 0.15 ? 9 : 5, tone: good ? 'good' : bad ? (S ? 'bad' : 'warn') : 'info',
        title: up ? L(l, cap(noun) + ' في صعود', S ? 'Sales are rising' : 'Spending is rising') : down ? L(l, cap(noun) + ' في تراجع', S ? 'Sales are falling' : 'Spending is falling') : L(l, cap(noun) + ' مستقرة', S ? 'Sales are steady' : 'Spending is steady'),
        text: up || down ? L(l, 'اتجهت ' + noun + ' ' + (up ? 'صعوداً' : 'هبوطاً') + ' بنحو ' + pct(Math.abs(f.trend)) + ' بين بداية الفترة ونهايتها (اتجاه محسوب على ' + count(M, 'month', l, 1) + ').',
          cap(noun) + ' moved ' + (up ? 'up' : 'down') + ' by about ' + pct(Math.abs(f.trend)) + ' from the start to the end of the period (trend fitted over ' + count(M, 'month', l) + ').')
          : L(l, 'بقيت ' + noun + ' في نطاق متقارب طوال ' + count(M, 'month', l, 1) + '، بمتوسط ' + money(f.avgMonth, l) + ' شهرياً.', cap(noun) + ' stayed in a narrow range over ' + count(M, 'month', l) + ', averaging ' + money(f.avgMonth, l) + ' a month.'),
        action: S ? (down ? L(l, 'راجع الأصناف والقنوات التي تراجعت قبل نهاية الشهر القادم.', 'Review the lines and channels that fell before next month ends.') : (f.grower ? '' : L(l, 'ثبّت ما نجح: المخزون والتسويق للأصناف الصاعدة.', 'Lock in what worked: stock and marketing for the rising lines.')))
          : (up ? (f.grower || f.spike ? '' : L(l, 'حدّد البنود المسؤولة عن الزيادة وضع لها سقفاً شهرياً.', 'Find the lines behind the rise and give them a monthly cap.')) : L(l, 'وثّق ما خفّض المصروفات لتكراره.', 'Write down what cut spending so it can be repeated.')) });
    }
    if (f.spike) {
      var d = f.spike.driver, dtxt = d && d.delta > 0 ? L(l, '، وأكبر سبب هو ' + q(d.key, l) + ' بزيادة ' + money(d.delta, l) + ' عن معدله الشهري', '; the biggest driver is ' + q(d.key, l) + ', ' + money(d.delta, l) + ' above its monthly norm') : '';
      out.push({ id: 'spike', w: 10, tone: S ? 'good' : 'bad', title: L(l, monthOf(f.spike.key, l) + ' شهر غير معتاد', monthOf(f.spike.key, l) + ' stands out'),
        text: L(l, 'بلغت ' + noun + ' ' + money(f.spike.value, l) + ' في ' + monthOf(f.spike.key, l) + '، أي أعلى من المتوسط الشهري بـ' + pct(f.spike.over) + dtxt + '.', cap(noun) + ' reached ' + money(f.spike.value, l) + ' in ' + monthOf(f.spike.key, l) + ', ' + pct(f.spike.over) + ' above the monthly average' + dtxt + '.'),
        action: S ? L(l, 'اعرف ما الذي حدث في ' + monthOf(f.spike.key, l, 'noyear') + ' (عرض، موسم، عميل كبير) وخطّط لتكراره.', 'Find out what happened in ' + monthOf(f.spike.key, l, 'noyear') + ' (offer, season, big customer) and plan to repeat it.')
          : L(l, 'تحقّق من فواتير ' + (d ? q(d.key, l) : '') + ' في ذلك الشهر، واشترط موافقة مسبقة لأي صرف يتجاوز ' + money(f.avgMonth * 0.2, l) + ' خارج الخطة.', 'Check the ' + (d ? q(d.key, l) + ' ' : '') + 'invoices for that month and require approval for any unplanned spend above ' + money(f.avgMonth * 0.2, l) + '.') });
    }
    if (f.dip && S) {
      var dd = f.dip.driver;
      out.push({ id: 'dip', w: 8, tone: 'warn', title: L(l, 'تراجع في ' + monthOf(f.dip.key, l), 'A dip in ' + monthOf(f.dip.key, l)),
        text: L(l, 'سجّلت المبيعات ' + money(f.dip.value, l) + ' فقط في ' + monthOf(f.dip.key, l) + '، أقل من المتوسط بـ' + pct(f.dip.under) + (dd && dd.delta < 0 ? '، وأكثر ما نقص ' + q(dd.key, l) + ' (' + money(dd.delta, l) + ')' : '') + '.',
          monthOf(f.dip.key, l) + ' sales were ' + money(f.dip.value, l) + ', ' + pct(f.dip.under) + ' below average' + (dd && dd.delta < 0 ? '; ' + q(dd.key, l) + ' fell the most (' + money(dd.delta, l) + ')' : '') + '.'),
        action: L(l, 'جهّز عرضاً أو حملة قبل هذا الموسم في السنة القادمة.', 'Prepare an offer or campaign before this season next year.') });
    }
    if (f.cats.length >= 2) {
      var top = f.cats[0], conc = top.share >= 0.4 || f.top3Share >= 0.8;
      out.push({ id: 'top', w: conc ? 7 : 4, tone: conc && S ? 'warn' : 'info', title: L(l, q(top.key, l) + ' الأكبر بحصة ' + pct(top.share), q(top.key, l) + ' is the largest at ' + pct(top.share)),
        text: L(l, 'يمثل ' + q(top.key, l) + ' ' + pct(top.share) + ' من ' + noun + ' (' + money(top.value, l) + ')' + (f.cats.length >= 4 ? '، وتجتمع ' + pct(f.top3Share) + ' في أكبر ثلاثة بنود' : '') + '.',
          q(top.key, l) + ' accounts for ' + pct(top.share) + ' of ' + noun + ' (' + money(top.value, l) + ')' + (f.cats.length >= 4 ? ', and the top three lines hold ' + pct(f.top3Share) : '') + '.'),
        action: S ? (conc ? L(l, 'خفّف الاعتماد على بند واحد: ادعم ثاني وثالث أكبر بند بعرض مخصص.', 'Reduce reliance on one line: back the second and third lines with a dedicated offer.') : L(l, 'استمر في متابعة حصص البنود شهرياً.', 'Keep tracking line shares monthly.'))
          : (top.steady ? L(l, q(top.key, l) + ' ثابت شهرياً؛ خفضه قرار هيكلي (عدد الموظفين أو العقود) يحتاج دراسة منفصلة.', q(top.key, l) + ' is fixed month to month; cutting it is a structural decision (headcount or contracts) that needs its own study.') : L(l, 'ابدأ التوفير من هذا البند لأنه الأكبر أثراً.', 'Start savings here: it has the biggest effect.')) });
    }
    if (f.grower) {
      out.push({ id: 'grow', w: 8, tone: S ? 'good' : 'warn', title: L(l, q(f.grower.key, l) + ' الأسرع نمواً', q(f.grower.key, l) + ' is growing fastest'),
        text: L(l, 'ارتفع المستوى الشهري المعتاد لـ' + q(f.grower.key, l) + ' من ' + money(f.grower.firstAvg, l) + ' في النصف الأول إلى ' + money(f.grower.lastAvg, l) + ' في النصف الثاني (' + spct(f.grower.growth, l) + ').',
          'The typical month for ' + q(f.grower.key, l) + ' rose from ' + money(f.grower.firstAvg, l) + ' in the first half to ' + money(f.grower.lastAvg, l) + ' in the second (' + spct(f.grower.growth, l) + ').'),
        action: S ? L(l, 'وفّر مخزوناً كافياً من ' + q(f.grower.key, l) + ' وأبرزه في التسويق.', 'Keep enough ' + q(f.grower.key, l) + ' in stock and feature it in marketing.') : L(l, 'راجع عقد أو تسعير ' + q(f.grower.key, l) + ' واطلب عرضاً بديلاً.', 'Review the contract or pricing for ' + q(f.grower.key, l) + ' and ask for an alternative quote.') });
    }
    if (f.decliner) {
      out.push({ id: 'decl', w: 7, tone: S ? 'bad' : 'good', title: L(l, q(f.decliner.key, l) + ' يتراجع', q(f.decliner.key, l) + ' is falling'),
        text: L(l, 'انخفض المستوى الشهري المعتاد لـ' + q(f.decliner.key, l) + ' من ' + money(f.decliner.firstAvg, l) + ' إلى ' + money(f.decliner.lastAvg, l) + ' (' + spct(f.decliner.growth, l) + ').', 'The typical month for ' + q(f.decliner.key, l) + ' fell from ' + money(f.decliner.firstAvg, l) + ' to ' + money(f.decliner.lastAvg, l) + ' (' + spct(f.decliner.growth, l) + ').'),
        action: S ? L(l, 'راجع سعر ' + q(f.decliner.key, l) + ' وعرضه، أو استبدله بما يطلبه العملاء.', 'Review the price and display of ' + q(f.decliner.key, l) + ', or replace it with what customers ask for.') : L(l, 'اعرف سبب الانخفاض لتعميمه على بنود أخرى.', 'Find out why it fell and apply the same to other lines.') });
    }
    if (!S && f.steadyCats && f.steadyCats.length && f.steadyShare > 0.25) {
      out.push({ id: 'fixed', w: 6, tone: 'info', title: L(l, pct(f.steadyShare) + ' من المصروفات شبه ثابتة', pct(f.steadyShare) + ' of spending is near-fixed'),
        text: L(l, 'البنود ' + joinList(f.steadyCats.slice(0, 3).map(function (c) { return q(c.key, l); }), l) + ' تتكرر كل شهر بتذبذب لا يتجاوز 12%، وتمثل ' + pct(f.steadyShare) + ' من الإجمالي.', joinList(f.steadyCats.slice(0, 3).map(function (c) { return q(c.key, l); }), l) + ' recur every month with swings under 12%, and make up ' + pct(f.steadyShare) + ' of the total.'),
        action: f.variableCats.length ? L(l, 'التوفير السريع يأتي من البنود المتغيرة: ' + joinList(f.variableCats.slice(0, 2).map(function (c) { return q(c.key, l); }), l) + '.', 'Quick savings come from the variable lines: ' + joinList(f.variableCats.slice(0, 2).map(function (c) { return q(c.key, l); }), l) + '.') : '' });
    }
    if (f.parties.length >= 2) {
      var tp = f.parties.filter(function (p) { return !f.cats.some(function (c) { return Math.abs(c.value - p.value) < 0.5 && c.steady; }); })[0];
      var hiP = S ? 0.5 : 0.4;
      if (tp && tp.share >= 0.25) out.push({ id: 'party', w: tp.share >= hiP ? 6 : 3, tone: tp.share >= hiP ? 'warn' : 'info', title: L(l, q(tp.key, l) + ' يستحوذ على ' + pct(tp.share), q(tp.key, l) + ' holds ' + pct(tp.share)),
        text: L(l, 'يتصدّر ' + q(tp.key, l) + ' قائمة ' + q(f.partyName || 'الجهة', l) + ' بمبلغ ' + money(tp.value, l) + ' (' + pct(tp.share) + ' من الإجمالي) عبر ' + count(tp.count, 'txn', l, 1) + '.', q(tp.key, l) + ' tops ' + q(f.partyName || 'party', l) + ' at ' + money(tp.value, l) + ' (' + pct(tp.share) + ' of the total) across ' + count(tp.count, 'txn', l) + '.'),
        action: S ? (tp.share >= 0.5 ? L(l, 'قلّل مخاطر الاعتماد على ' + q(tp.key, l) + ' بتنمية القنوات الأخرى.', 'Lower the risk of relying on ' + q(tp.key, l) + ' by growing other channels.') : '') : (tp.share >= 0.4 ? L(l, 'اطلب عرضي سعر بديلين قبل تجديد التعامل مع ' + q(tp.key, l) + '.', 'Get two alternative quotes before renewing with ' + q(tp.key, l) + '.') : '') });
    }
    if (isFinite(f.budgetVar) && f.budget) {
      var over = f.budgetVar > 0;
      out.push({ id: 'budget', w: 9, tone: S ? (over ? 'good' : 'warn') : (over ? 'bad' : 'good'), title: S ? L(l, over ? 'فوق المستهدف' : 'دون المستهدف', over ? 'Above target' : 'Below target') : L(l, over ? 'تجاوز للميزانية' : 'ضمن الميزانية', over ? 'Over budget' : 'Within budget'),
        text: L(l, 'الفعلي ' + money(f.total, l) + ' مقابل ' + (S ? 'مستهدف' : 'ميزانية') + ' ' + money(f.budget, l) + '، بفرق ' + money(f.budgetVar, l) + ' (' + spct(f.budgetVar / f.budget, l) + ')' + (!S && f.overCats.length ? '. تجاوزت ' + joinList(f.overCats.slice(0, 3).map(function (c) { return q(c.key, l); }), l) + ' المعتمد' : '') + '.',
          'Actual ' + money(f.total, l) + ' against a ' + (S ? 'target' : 'budget') + ' of ' + money(f.budget, l) + ', a gap of ' + money(f.budgetVar, l) + ' (' + spct(f.budgetVar / f.budget, l) + ')' + (!S && f.overCats.length ? '. ' + joinList(f.overCats.slice(0, 3).map(function (c) { return q(c.key, l); }), l) + ' went over budget' : '') + '.'),
        action: !S && over ? L(l, 'اطلب تبريراً مكتوباً لكل بند متجاوز قبل اعتماد الشهر القادم.', 'Ask for a written reason for every line over budget before approving next month.') : '' });
    }
    if (f.last && f.prev && Math.abs(f.lastChange) >= 0.1 && !(f.spike && f.spike.key === f.last.key)) {
      var lu = f.lastChange > 0;
      out.push({ id: 'last', w: 5, tone: (S ? lu : !lu) ? 'good' : 'warn', title: L(l, 'آخر شهر: ' + spct(f.lastChange, l), 'Last month: ' + spct(f.lastChange, l)),
        text: L(l, (lu ? 'ارتفعت ' : 'انخفضت ') + noun + ' في ' + monthOf(f.last.key, l) + ' إلى ' + money(f.last.value, l) + ' مقابل ' + money(f.prev.value, l) + ' في ' + monthOf(f.prev.key, l, 'noyear') + '.', cap(noun) + ' ' + (lu ? 'rose' : 'fell') + ' to ' + money(f.last.value, l) + ' in ' + monthOf(f.last.key, l) + ', against ' + money(f.prev.value, l) + ' in ' + monthOf(f.prev.key, l, 'noyear') + '.'),
        action: '' });
    }
    if (f.negatives && f.negatives.length) {
      var ns = f.negatives.reduce(function (s, x) { return s + x.amt; }, 0);
      out.push({ id: 'neg', w: 3, tone: 'info', title: L(l, 'قيود بالسالب', 'Negative entries'),
        text: L(l, 'يوجد ' + cnta(f.negatives.length, 'entry', ADJ.neg, l) + ' ' + itsSum(f.negatives.length, l) + ' ' + money(ns, l) + ' (مرتجعات أو استردادات على الأرجح)، ' + (f.negatives.length === 1 ? 'وقد خُصم' : 'وقد خُصمت') + ' من الإجمالي.', 'There ' + (f.negatives.length === 1 ? 'is ' : 'are ') + cnta(f.negatives.length, 'entry', ADJ.neg, l) + ' totalling ' + money(ns, l) + ' (likely returns or refunds); ' + (f.negatives.length === 1 ? 'it is' : 'they are') + ' netted off the total.'),
        action: '' });
    }
    return out.sort(function (a, b) { return b.w - a.w; });
  }
  function progressFindings(f, l) {
    var out = [];
    var lateTxt = function (t) { return q(t.name, l) + L(l, ' (' + count(t.late, 'day', l) + ')', ' (' + count(t.late, 'day', l) + ')'); };
    out.push({ id: 'overall', w: 6, tone: f.avgP >= 0.75 ? 'good' : f.avgP >= 0.4 ? 'info' : 'warn', title: L(l, 'الإنجاز العام ' + pct(f.avgP), 'Overall completion ' + pct(f.avgP)),
      text: L(l, 'اكتملت ' + count(f.done.length, 'task', l) + ' من ' + fmt(f.n) + '، و' + count(f.doing.length, 'task', l) + ' قيد التنفيذ، و' + count(f.todo.length, 'task', l) + ' لم تبدأ' + (f.hold.length ? '، و' + count(f.hold.length, 'task', l) + ' متوقفة' : '') + '. متوسط الإنجاز ' + (f.weighted ? 'الموزون ' : '') + pct(f.avgP) + '.',
        fmt(f.done.length) + ' of ' + count(f.n, 'task', l) + ' are done, ' + fmt(f.doing.length) + ' in progress and ' + fmt(f.todo.length) + ' not started' + (f.hold.length ? ', with ' + fmt(f.hold.length) + ' on hold' : '') + '. ' + (f.weighted ? 'Weighted' : 'Average') + ' completion is ' + pct(f.avgP) + '.'),
      action: '' });
    if (f.late.length) {
      out.push({ id: 'late', w: 10, tone: 'bad', title: L(l, cnta(f.late.length, 'task', ADJ.late, l) + ' عن موعدها', cap(count(f.late.length, 'task', l)) + ' past due'),
        text: L(l, 'تجاوزت ' + count(f.late.length, 'task', l) + ' تاريخ الاستحقاق دون اكتمال، ' + (f.late.length === 1 ? 'وهي ' : 'أطولها ') + joinList(f.late.slice(0, 3).map(lateTxt), l) + '.', cap(count(f.late.length, 'task', l)) + ' passed the due date unfinished' + (f.late.length === 1 ? ': ' : '; the longest are ') + joinList(f.late.slice(0, 3).map(lateTxt), l) + '.'),
        action: L(l, 'حدّد موعداً جديداً ومسؤولاً واحداً لكل مهمة متأخرة هذا الأسبوع.', 'Set a new date and a single owner for each late task this week.') });
    } else if (f.roles.due !== null) out.push({ id: 'late', w: 7, tone: 'good', title: L(l, 'لا توجد مهام متأخرة', 'Nothing is past due'), text: L(l, 'كل المهام المفتوحة ما زالت ضمن مواعيدها حتى ' + dateText(f.asOf, l) + '.', 'Every open task is still within its due date as of ' + dateText(f.asOf, l) + '.'), action: '' });
    if (f.risk.length) {
      var rk = f.risk[0];
      out.push({ id: 'risk', w: 9, tone: 'warn', title: L(l, cnta(f.risk.length, 'task', ADJ.risk, l), cap(count(f.risk.length, 'task', l)) + ' at risk'),
        text: L(l, cnta(f.risk.length, 'task', ADJ.risk, l) + (f.risk.length === 1 ? '، وهي ' : '، أقربها ') + q(rk.name, l) + ': إنجازها ' + pct(rk.p) + (rk.expected !== null && rk.expected !== undefined ? ' بينما المتوقع حسب الوقت المنقضي ' + pct(rk.expected) : '') + '، وموعدها بعد ' + count(rk.daysLeft, 'day', l, 1) + '.',
          cap(cnta(f.risk.length, 'task', ADJ.risk, l)) + (f.risk.length === 1 ? ': ' : '; the closest is ') + q(rk.name, l) + ': ' + pct(rk.p) + ' done' + (rk.expected !== null && rk.expected !== undefined ? ' against ' + pct(rk.expected) + ' expected for the time elapsed' : '') + ', due in ' + count(rk.daysLeft, 'day', l) + '.'),
        action: L(l, 'أضف مورداً أو قلّص نطاق ' + q(rk.name, l) + ' قبل ' + dateText(rk.due, l) + '.', 'Add a resource or cut the scope of ' + q(rk.name, l) + ' before ' + dateText(rk.due, l) + '.') });
    }
    if (f.owners.length >= 2 && f.owners[0].late > 0) {
      var o = f.owners[0];
      out.push({ id: 'owner', w: 7, tone: 'warn', title: L(l, q(o.key, l) + ' عليه أكثر التأخير', q(o.key, l) + ' carries most delays'),
        text: L(l, 'لدى ' + q(o.key, l) + ' ' + cnta(o.open, 'task', ADJ.open, l) + '، منها ' + cnta(o.late, 'task', ADJ.late, l) + '، ومتوسط الإنجاز ' + pct(o.avg) + '.', q(o.key, l) + ' has ' + count(o.open, 'task', l) + ' open, ' + fmt(o.late) + ' of them late, at ' + pct(o.avg) + ' average completion.'),
        action: L(l, 'أعد توزيع جزء من مهام ' + q(o.key, l) + ' أو ادعمه قبل مراجعة الأسبوع القادم.', 'Move some of ' + q(o.key, l) + "'s tasks or add support before next week's review.") });
    }
    if (f.slowPhase && f.phases.length >= 2) {
      var g = f.slowPhase;
      out.push({ id: 'phase', w: 5, tone: g.late ? 'warn' : 'info', title: L(l, q(g.key, l) + ' الأبطأ إنجازاً', q(g.key, l) + ' is the slowest'),
        text: L(l, 'إنجاز ' + q(g.key, l) + ' ' + pct(g.avg) + (g.late ? '، وفيه ' + cnta(g.late, 'task', ADJ.late, l) : '') + '، وهو الأقل بين قيم ' + q(f.catName || 'المرحلة', l) + '.', q(g.key, l) + ' is ' + pct(g.avg) + ' complete' + (g.late ? ' with ' + count(g.late, 'task', l) + ' late' : '') + '.'), action: '' });
    }
    if (f.upcoming.length) {
      out.push({ id: 'soon', w: 4, tone: 'info', title: L(l, 'تستحق خلال أسبوعين: ' + fmt(f.upcoming.length), 'Due within two weeks: ' + fmt(f.upcoming.length)),
        text: L(l, 'أقرب المواعيد: ' + joinList(f.upcoming.slice(0, 3).map(function (t) { return q(t.name, l) + ' (' + dateText(t.due, l) + ')'; }), l) + '.', 'Next deadlines: ' + joinList(f.upcoming.slice(0, 3).map(function (t) { return q(t.name, l) + ' (' + dateText(t.due, l) + ')'; }), l) + '.'), action: '' });
    }
    if (f.noDue.length) out.push({ id: 'nodue', w: 4, tone: 'warn', title: L(l, count(f.noDue.length, 'task', l) + ' بلا موعد', cap(count(f.noDue.length, 'task', l)) + ' without a date'),
      text: L(l, 'لا يمكن الحكم على تأخر ' + cnta(f.noDue.length, 'task', ADJ.open, l) + ' لأن' + (f.noDue.length === 1 ? 'ها' : (f.noDue.length === 2 ? 'هما' : 'ها')) + ' بلا تاريخ استحقاق.', cap(cnta(f.noDue.length, 'task', ADJ.open, l)) + (f.noDue.length === 1 ? ' has' : ' have') + ' no due date, so ' + (f.noDue.length === 1 ? 'its' : 'their') + ' delay cannot be judged.'), action: L(l, 'أضف تاريخ استحقاق لكل مهمة مفتوحة.', 'Give every open task a due date.') });
    if (f.flags.length) out.push({ id: 'flag', w: 3, tone: 'warn', title: L(l, 'حالة لا تطابق النسبة', 'Status and % disagree'),
      text: L(l, count(f.flags.length, 'task', l) + ' مسجلة «مكتملة» ونسبتها أقل من 100%، مثل ' + q(f.flags[0].name, l) + '. عُدّت مكتملة في هذا التقرير.', count(f.flags.length, 'task', l) + ' marked done show under 100%, such as ' + q(f.flags[0].name, l) + '. They are counted as done here.'), action: L(l, 'صحّح الحالة أو النسبة في الملف.', 'Fix the status or the % in the file.') });
    return out.sort(function (a, b) { return b.w - a.w; });
  }
  function summaryFindings(f, l) {
    var out = [];
    out.push({ id: 'shape', w: 5, tone: 'info', title: L(l, 'حجم البيانات', 'Data size'), text: L(l, 'يحتوي الجدول على ' + count(f.rowsIn, 'row', l, 1) + ' و' + count(f.colCount, 'column', l, 1) + (f.numeric.length ? '، منها ' + (f.numeric.length === 1 ? 'عمود رقمي واحد' : f.numeric.length === 2 ? 'عمودان رقميان' : fmt(f.numeric.length) + ' أعمدة رقمية') : '') + '.', 'The table has ' + count(f.rowsIn, 'row', l) + ' and ' + count(f.colCount, 'column', l) + ', ' + fmt(f.numeric.length) + ' of them numeric.'), action: '' });
    if (f.amountName && f.n) out.push({ id: 'total', w: 6, tone: 'info', title: L(l, 'مجموع ' + q(f.amountName, l), 'Total ' + q(f.amountName, l)), text: L(l, 'مجموع ' + q(f.amountName, l) + ' ' + fmt(f.total) + ' بمتوسط ' + fmt(f.avgTicket) + ' لكل صف، وأعلى قيمة ' + fmt(Math.max.apply(null, f.numeric.filter(function (c) { return c.name === f.amountName; }).map(function (c) { return c.max; }).concat([0]))) + '.', 'The sum of ' + q(f.amountName, l) + ' is ' + fmt(f.total) + ', ' + fmt(f.avgTicket) + ' per row on average.'), action: '' });
    if (f.cats.length >= 2 && f.total > 0) out.push({ id: 'top', w: 6, tone: f.cats[0].share > 0.5 ? 'warn' : 'info', title: L(l, q(f.cats[0].key, l) + ' الأكبر', q(f.cats[0].key, l) + ' is the largest'), text: L(l, 'يستحوذ ' + q(f.cats[0].key, l) + ' على ' + pct(f.cats[0].share) + ' من مجموع ' + q(f.amountName, l) + '، من أصل ' + count(f.cats.length, 'group', l, 1) + '.', q(f.cats[0].key, l) + ' holds ' + pct(f.cats[0].share) + ' of the ' + q(f.amountName, l) + ' total, out of ' + fmt(f.cats.length) + ' groups.'), action: '' });
    if (f.months.length >= 3 && isFinite(f.trend)) out.push({ id: 'trend', w: 5, tone: 'info', title: L(l, 'الاتجاه الزمني ' + spct(f.trend, l), 'Trend over time ' + spct(f.trend, l)), text: L(l, 'على مدى ' + count(f.months.length, 'month', l, 1) + ' كان الاتجاه ' + (f.trend > 0.05 ? 'صاعداً' : f.trend < -0.05 ? 'هابطاً' : 'مستقراً') + '، وأعلى شهر ' + monthOf(f.best.key, l) + '.', 'Over ' + count(f.months.length, 'month', l) + ' the trend was ' + (f.trend > 0.05 ? 'upward' : f.trend < -0.05 ? 'downward' : 'flat') + ', peaking in ' + monthOf(f.best.key, l) + '.'), action: '' });
    return out.sort(function (a, b) { return b.w - a.w; });
  }
  function findings(f, l) { return f.type === 'progress' ? progressFindings(f, l) : f.type === 'summary' ? summaryFindings(f, l) : moneyFindings(f, l); }

  function qualityNotes(f, l) {
    var out = [];
    (f.quality.issues || []).forEach(function (x) {
      var ref = rowsRef(x.rows, l, f.quality.offset), one = x.n === 1;
      if (x.code === 'missing') out.push({ tone: 'warn', text: L(l, 'العمود ' + q(x.col, l) + ': ' + cnta(x.n, 'value', ADJ.missingV, l) + ' (' + ref + ')' + (x.kind === 'amount' ? '، استُبعد' + (one ? 'ت' : 'ت') + ' من المجاميع.' : '.'), 'Column ' + q(x.col, l) + ': ' + cnta(x.n, 'value', ADJ.missingV, l) + ' (' + ref + ')' + (x.kind === 'amount' ? ', left out of the totals.' : '.')) });
      if (x.code === 'duplicate') out.push({ tone: 'warn', text: L(l, cnta(x.n, 'row', ADJ.dupRow, l) + ' (' + ref + '). ' + (one ? 'لم يُحذف' : 'لم تُحذف') + '؛ إن كان التكرار حقيقياً فالإجمالي الصحيح أقل بـ' + money(x.amount || 0, l) + '.', cap(cnta(x.n, 'row', ADJ.dupRow, l)) + ' (' + ref + '). Kept as entered; if ' + (one ? 'it is a true duplicate' : 'they are true duplicates') + ', the real total is ' + money(x.amount || 0, l) + ' lower.') });
      if (x.code === 'notNumber') out.push({ tone: 'bad', text: L(l, count(x.n, 'value', l) + ' في ' + q(x.col, l) + ' ' + (one ? 'ليست رقماً' : 'ليست أرقاماً') + ' (' + ref + ')، واستُبعد' + (one ? 'ت' : 'ت') + ' من المجاميع.', cap(count(x.n, 'value', l)) + ' in ' + q(x.col, l) + (one ? ' is not a number' : ' are not numbers') + ' (' + ref + ') and ' + (one ? 'was' : 'were') + ' left out.') });
      if (x.code === 'negative') out.push({ tone: 'info', text: L(l, cnta(x.n, 'entry', ADJ.neg, l) + ' ' + itsSum(x.n, l) + ' ' + money(x.amount, l) + ' (' + ref + ')، ' + (one ? 'خُصم' : 'خُصمت') + ' من الإجمالي.', cap(cnta(x.n, 'entry', ADJ.neg, l)) + ' totalling ' + money(x.amount, l) + ' (' + ref + '), netted off the total.') });
      if (x.code === 'badDate') out.push({ tone: 'warn', text: L(l, count(x.n, 'value', l) + ' في ' + q(x.col, l) + ' ' + (one ? 'لم تُقرأ' : 'لم تُقرأ') + ' كتاريخ (' + ref + ').', cap(count(x.n, 'value', l)) + ' in ' + q(x.col, l) + ' could not be read as ' + (one ? 'a date' : 'dates') + ' (' + ref + ').') });
      if (x.code === 'progressRange') out.push({ tone: 'warn', text: L(l, count(x.n, 'value', l) + ' لنسبة الإنجاز خارج 0–100% (' + ref + ')، وعُدّلت إلى أقرب حد.', cap(count(x.n, 'value', l)) + ' of completion fall outside 0–100% (' + ref + ') and were capped.') });
    });
    if (f.type === 'progress' && f.flags && f.flags.length) out.push({ tone: 'warn', text: L(l, cnta(f.flags.length, 'task', { ar: ['مسجلة', 'مسجلتان', 'مسجلة'] }, l) + ' «مكتملة» ونسبتها أقل من 100% (' + rowsRef(f.flags.map(function (t) { return t.i; }), l, f.quality.offset) + ')، وعُدّت مكتملة.', cap(count(f.flags.length, 'task', l)) + ' marked done but under 100% (' + rowsRef(f.flags.map(function (t) { return t.i; }), l, f.quality.offset) + '); counted as done.') });
    if (!out.length) out.push({ tone: 'good', text: L(l, 'لم تُرصد قيم ناقصة أو صفوف مكررة أو قيم غير مقروءة في الأعمدة المستخدمة.', 'No missing values, duplicate rows or unreadable values in the columns used.') });
    return out;
  }
  function cannot(f, l) {
    var r = f.roles, out = [];
    if (f.type === 'sales') {
      out.push(L(l, 'الربح وهامشه: الجدول فيه المبيعات فقط بلا تكلفة.', 'Profit and margin: the table has sales only, no cost.'));
      if (r.budget === null) out.push(L(l, 'الأداء مقابل المستهدف: لا يوجد عمود مستهدف.', 'Performance against target: there is no target column.'));
      if (r.party === null) out.push(L(l, 'تركّز العملاء أو القنوات: لا يوجد عمود عميل أو قناة.', 'Customer or channel concentration: no customer or channel column.'));
    } else if (f.type === 'expenses') {
      if (r.budget === null) out.push(L(l, 'هل المصروفات ضمن الميزانية: لا يوجد عمود ميزانية معتمدة.', 'Whether spending is within budget: there is no budget column.'));
      out.push(L(l, 'نسبة المصروفات إلى الإيرادات: الإيرادات ليست في الجدول.', 'Spending as a share of revenue: revenue is not in the table.'));
      out.push(L(l, 'أي المصروفات ضرورية وأيها يمكن إلغاؤه: هذا قرار إداري لا تكشفه الأرقام.', 'Which costs are necessary and which can go: a management call the numbers cannot make.'));
    } else if (f.type === 'progress') {
      if (r.start === null) out.push(L(l, 'التقدم المتوقع حسب الوقت: لا يوجد تاريخ بدء لكل مهمة.', 'Expected progress for the time elapsed: no start date per task.'));
      if (r.budget === null && r.amount === null) out.push(L(l, 'الإنجاز الموزون بالتكلفة أو الحجم: كل المهام عوملت بوزن واحد.', 'Completion weighted by cost or size: every task was weighted equally.'));
      out.push(L(l, 'تاريخ الإكمال الفعلي للمهام المنجزة، فلا يُعرف هل أُنجزت في وقتها.', 'The actual finish date of done tasks, so on-time delivery is unknown.'));
      if (r.owner === null) out.push(L(l, 'توزيع العمل على الفريق: لا يوجد عمود مسؤول.', 'Workload per person: no owner column.'));
    } else {
      out.push(L(l, 'معنى الأرقام في عملك: اختر نوع تقرير محدداً أو سمِّ الأعمدة لتحليل أعمق.', 'What the numbers mean for your business: pick a specific report type or name the columns for deeper analysis.'));
    }
    if (f.type !== 'progress' && f.months && f.months.length < 3) out.push(L(l, 'الاتجاه عبر الزمن: البيانات تغطي أقل من ثلاثة أشهر.', 'The trend over time: the data covers fewer than three months.'));
    out.push(L(l, 'الأسباب وراء الأرقام: التقرير يبيّن أين حدث التغير وكم، لا لماذا.', 'The reasons behind the numbers: the report shows where and how much things changed, not why.'));
    return out;
  }
  function recommendations(f, l, list) {
    var recs = list.filter(function (x) { return x.action; }).map(function (x) { return { id: 'r-' + x.id, text: x.action }; });
    if (f.quality.issues.some(function (x) { return x.code === 'duplicate' || x.code === 'notNumber'; })) recs.push({ id: 'r-dq', text: L(l, 'صحّح الصفوف المكررة أو غير المقروءة في الملف الأصلي ثم أعد إصدار التقرير.', 'Fix the duplicated or unreadable rows in the source file, then reissue the report.') });
    if (f.type === 'expenses' && f.roles.budget === null) recs.push({ id: 'r-budget', text: L(l, 'أضف عموداً للميزانية المعتمدة ليقارن التقرير القادم الفعلي بالمخطط.', 'Add an approved-budget column so the next report compares actual with plan.') });
    if (f.type === 'sales') recs.push({ id: 'r-cost', text: L(l, 'أضف عمود التكلفة للأصناف ليحسب التقرير القادم الربح وليس المبيعات فقط.', 'Add a cost column so the next report shows profit, not just sales.') });
    if (f.type === 'progress') recs.push({ id: 'r-cadence', text: L(l, 'حدّث نسب الإنجاز أسبوعياً وأعد إصدار التقرير قبل اجتماع المتابعة.', 'Update completion weekly and reissue the report before the progress meeting.') });
    recs.push({ id: 'r-repeat', text: L(l, 'أصدر هذا التقرير من الملف نفسه كل شهر لتصبح المقارنة بين الأشهر تلقائية.', 'Issue this report from the same file each month so month-to-month comparison is automatic.') });
    var seen = {}; return recs.filter(function (r) { if (seen[r.text]) return false; seen[r.text] = 1; return true; });
  }

  /* ---------------- the document ---------------- */
  var TITLES = { sales: ['تقرير المبيعات', 'Sales Report'], expenses: ['تقرير المصروفات', 'Expense Report'], progress: ['تقرير سير العمل والإنجاز', 'Progress Report'], summary: ['تقرير ملخص البيانات', 'Data Summary Report'] };
  function titleOf(type, l, f) { var t = TITLES[type] || TITLES.summary; var base = L(l, t[0], t[1]); if ((type === 'sales' || type === 'expenses') && f && f.months && f.months.length >= 2) base = L(l, base + ' الشهري', 'Monthly ' + base); return base; }
  function subtitleOf(f, l) {
    if (f.type === 'progress') return L(l, 'الوضع حتى ', 'Status as of ') + dateText(f.asOf, l);
    if (f.months && f.months.length) return L(l, 'الفترة: ', 'Period: ') + periodText(f.months.map(function (m) { return m.key; }), l);
    return L(l, 'من ' + count(f.rowsIn || 0, 'row', l, 1), 'From ' + count(f.rowsIn || 0, 'row', l));
  }
  function execSummary(f, l, tone, list) {
    var det = tone === 'detailed', s = [];
    if (f.type === 'sales' || f.type === 'expenses') {
      var S = f.type === 'sales', noun = S ? L(l, 'المبيعات', 'Sales') : L(l, 'المصروفات', 'Spending');
      var per = f.months.length ? periodText(f.months.map(function (m) { return m.key; }), l) : '';
      s.push(L(l, 'بلغ إجمالي ' + noun + ' ' + money(f.total, l) + (per ? ' خلال ' + per : '') + ' من ' + count(f.n, 'txn', l, 1) + (f.months.length >= 2 ? '، بمتوسط شهري ' + money(f.avgMonth, l) : '') + '.',
        noun + ' totalled ' + money(f.total, l) + (per ? ' over ' + per : '') + ' across ' + count(f.n, 'txn', l) + (f.months.length >= 2 ? ', averaging ' + money(f.avgMonth, l) + ' a month' : '') + '.'));
      if (f.months.length >= 3) s.push(L(l, 'كان ' + monthOf(f.best.key, l, 'noyear') + ' الأعلى (' + money(f.best.value, l) + ') و' + monthOf(f.worst.key, l, 'noyear') + ' الأدنى (' + money(f.worst.value, l) + ')، والاتجاه العام ' + (f.trend > 0.05 ? 'صاعد بنحو ' + pct(f.trend) : f.trend < -0.05 ? 'هابط بنحو ' + pct(-f.trend) : 'مستقر تقريباً') + '.',
        monthOf(f.best.key, l, 'noyear') + ' was the highest (' + money(f.best.value, l) + ') and ' + monthOf(f.worst.key, l, 'noyear') + ' the lowest (' + money(f.worst.value, l) + '); the overall trend is ' + (f.trend > 0.05 ? 'up about ' + pct(f.trend) : f.trend < -0.05 ? 'down about ' + pct(-f.trend) : 'roughly flat') + '.'));
      if (f.cats.length >= 2) s.push(L(l, 'يتصدّر ' + q(f.cats[0].key, l) + ' بحصة ' + pct(f.cats[0].share) + (det && f.cats.length >= 4 ? '، وتجتمع ' + pct(f.top3Share) + ' في أكبر ثلاثة بنود' : '') + '.', q(f.cats[0].key, l) + ' leads with ' + pct(f.cats[0].share) + (det && f.cats.length >= 4 ? ', and the top three lines hold ' + pct(f.top3Share) : '') + '.'));
      var key = list.filter(function (x) { return x.id === 'spike' || x.id === 'grow' || x.id === 'budget' || x.id === 'dip'; })[0];
      if (key) s.push(L(l, 'أبرز ما يستحق الانتباه: ', 'The point that most needs attention: ') + key.text);
      if (det) {
        if (S && f.n) s.push(L(l, 'متوسط قيمة العملية ' + money(f.avgTicket, l) + (f.qty ? ' وإجمالي الكمية ' + fmt(f.qty) : '') + '.', 'The average transaction is ' + money(f.avgTicket, l) + (f.qty ? ' and total quantity is ' + fmt(f.qty) : '') + '.'));
        if (!S && f.steadyShare) s.push(L(l, 'نحو ' + pct(f.steadyShare) + ' من المصروفات بنود شبه ثابتة تتكرر شهرياً، والباقي متغير يمكن التحكم فيه.', 'About ' + pct(f.steadyShare) + ' of spending is near-fixed and recurs monthly; the rest is variable and can be managed.'));
        if (f.last && f.prev) s.push(Math.abs(f.lastChange) < 0.02 ? L(l, 'وبقي آخر شهر (' + monthOf(f.last.key, l, 'noyear') + ') قريباً من الشهر الذي سبقه.', 'The last month (' + monthOf(f.last.key, l, 'noyear') + ') stayed close to the one before.')
          : L(l, 'وفي آخر شهر (' + monthOf(f.last.key, l, 'noyear') + ') كان التغير ' + spct(f.lastChange, l) + ' عن الشهر السابق.', 'In the last month (' + monthOf(f.last.key, l, 'noyear') + ') the change was ' + spct(f.lastChange, l) + ' on the month before.'));
      }
    } else if (f.type === 'progress') {
      s.push(L(l, 'حتى ' + dateText(f.asOf, l) + ' بلغ الإنجاز العام ' + pct(f.avgP) + '، إذ اكتملت ' + count(f.done.length, 'task', l) + ' من أصل ' + fmt(f.n) + '.', 'As of ' + dateText(f.asOf, l) + ', overall completion is ' + pct(f.avgP) + ', with ' + fmt(f.done.length) + ' of ' + count(f.n, 'task', l) + ' done.'));
      if (f.late.length || f.risk.length) s.push(L(l, (f.late.length ? 'هناك ' + cnta(f.late.length, 'task', ADJ.late, l) + ' عن موعدها' : 'لا توجد مهام متأخرة') + (f.risk.length ? '، و' + cnta(f.risk.length, 'task', ADJ.risk, l) + ' خلال الأسابيع القادمة' : '') + '.', (f.late.length ? cap(count(f.late.length, 'task', l)) + ' ' + (f.late.length === 1 ? 'is' : 'are') + ' past due' : 'Nothing is past due') + (f.risk.length ? ', and ' + count(f.risk.length, 'task', l) + ' ' + (f.risk.length === 1 ? 'is' : 'are') + ' at risk in the coming weeks' : '') + '.'));
      else s.push(L(l, 'لا توجد مهام متأخرة أو مهددة، والعمل يسير ضمن المواعيد.', 'No task is late or at risk; work is on schedule.'));
      if (f.late.length) s.push(L(l, 'أطول تأخير في ' + q(f.late[0].name, l) + ' بـ' + count(f.late[0].late, 'day', l, 1) + (f.late[0].owner ? ' (' + f.late[0].owner + ')' : '') + '.', 'The longest delay is ' + q(f.late[0].name, l) + ' at ' + count(f.late[0].late, 'day', l) + (f.late[0].owner ? ' (' + f.late[0].owner + ')' : '') + '.'));
      if (det) {
        if (f.slowPhase && f.phases.length >= 2) s.push(L(l, 'والأبطأ إنجازاً في ' + q(f.catName || 'المرحلة', l) + ' هو ' + q(f.slowPhase.key, l) + ' (' + pct(f.slowPhase.avg) + ').', 'The slowest in ' + q(f.catName || 'phase', l) + ' is ' + q(f.slowPhase.key, l) + ' at ' + pct(f.slowPhase.avg) + '.'));
        if (f.lastDue) s.push(L(l, 'آخر موعد استحقاق في الجدول ' + dateText(f.lastDue, l) + '.', 'The last due date in the plan is ' + dateText(f.lastDue, l) + '.'));
        if (f.upcoming.length) s.push(L(l, 'وتستحق خلال الأسبوعين القادمين ' + count(f.upcoming.length, 'task', l) + '.', cap(count(f.upcoming.length, 'task', l)) + (f.upcoming.length === 1 ? ' falls' : ' fall') + ' due in the next two weeks.'));
      }
    } else {
      s.push(L(l, 'يلخّص هذا التقرير جدولاً من ' + count(f.rowsIn, 'row', l, 1) + ' و' + count(f.colCount, 'column', l, 1) + '.', 'This report summarises a table of ' + count(f.rowsIn, 'row', l) + ' and ' + count(f.colCount, 'column', l) + '.'));
      list.slice(0, det ? 3 : 2).forEach(function (x) { if (x.id !== 'shape') s.push(x.text); });
    }
    var dq = f.quality.issues.length;
    if (dq && det) s.push(L(l, 'ورُصدت ملاحظات على جودة البيانات مذكورة في آخر التقرير.', 'Data-quality notes are listed at the end of the report.'));
    return s.join(' ');
  }
  function kpis(f, l) {
    if (f.type === 'sales' || f.type === 'expenses') {
      var S = f.type === 'sales', k = [{ label: S ? L(l, 'إجمالي المبيعات', 'Total sales') : L(l, 'إجمالي المصروفات', 'Total spending'), value: money(f.total, l, true) }];
      if (f.months.length >= 2) k.push({ label: L(l, 'المتوسط الشهري', 'Monthly average'), value: money(f.avgMonth, l, true) });
      k.push({ label: L(l, 'عدد العمليات', 'Transactions'), value: fmt(f.n) });
      if (isFinite(f.budgetVar) && f.budget) k.push({ label: S ? L(l, 'مقابل المستهدف', 'Against target') : L(l, 'مقابل الميزانية', 'Against budget'), value: spct(f.budgetVar / f.budget, l), tone: (f.budgetVar > 0) === S ? 'good' : 'bad' });
      else if (S) k.push({ label: L(l, 'متوسط العملية', 'Average transaction'), value: money(f.avgTicket, l, true) });
      if (f.last && f.prev) k.push({ label: L(l, 'آخر شهر مقابل السابق', 'Last month vs previous'), value: spct(f.lastChange, l), tone: (f.lastChange > 0) === S ? 'good' : 'bad' });
      if (f.cats.length) k.push({ label: L(l, 'الأكبر حصة', 'Largest share'), value: pct(f.cats[0].share), note: f.cats[0].key });
      if (!S && f.steadyShare) k.push({ label: L(l, 'بنود شبه ثابتة', 'Near-fixed lines'), value: pct(f.steadyShare) });
      return k.slice(0, 6);
    }
    if (f.type === 'progress') {
      var p = [{ label: L(l, 'الإنجاز العام', 'Overall completion'), value: pct(f.avgP) }, { label: L(l, 'المهام', 'Tasks'), value: fmt(f.n) }, { label: L(l, 'مكتملة', 'Done'), value: fmt(f.done.length), tone: 'good' },
        { label: L(l, 'متأخرة', 'Late'), value: fmt(f.late.length), tone: f.late.length ? 'bad' : 'good' }, { label: L(l, 'مهددة بالتأخر', 'At risk'), value: fmt(f.risk.length), tone: f.risk.length ? 'warn' : '' }];
      if (f.upcoming.length) p.push({ label: L(l, 'تستحق خلال 14 يوماً', 'Due in 14 days'), value: fmt(f.upcoming.length) });
      else if (f.hold.length) p.push({ label: L(l, 'متوقفة', 'On hold'), value: fmt(f.hold.length) });
      return p;
    }
    var s = [{ label: L(l, 'الصفوف', 'Rows'), value: fmt(f.rowsIn) }, { label: L(l, 'الأعمدة', 'Columns'), value: fmt(f.colCount) }];
    if (f.amountName) { s.push({ label: L(l, 'المجموع', 'Total'), value: DK.compact ? fmt(f.total) : fmt(f.total), note: f.amountName }); s.push({ label: L(l, 'المتوسط لكل صف', 'Average per row'), value: fmt(f.avgTicket) }); }
    if (f.cats.length) s.push({ label: L(l, 'عدد الفئات', 'Groups'), value: fmt(f.cats.length), note: f.catName });
    return s;
  }
  function topWithOther(list, n, l) {
    if (list.length <= n) return list.slice();
    var head = list.slice(0, n - 1), rest = list.slice(n - 1);
    var o = rest.reduce(function (s, c) { s.value += c.value; s.count += c.count; s.share += c.share; return s; }, { key: L(l, 'أخرى (' + fmt(rest.length) + ')', 'Other (' + fmt(rest.length) + ')'), value: 0, count: 0, share: 0, other: true });
    return head.concat([o]);
  }
  function stLabel(st, l) { return { done: L(l, 'مكتملة', 'Done'), doing: L(l, 'قيد التنفيذ', 'In progress'), todo: L(l, 'لم تبدأ', 'Not started'), hold: L(l, 'متوقفة', 'On hold') }[st] || st; }
  /** The report document as blocks. opts: {lang, tone:'concise'|'detailed'} */
  function write(f, opts) {
    opts = opts || {}; var l = opts.lang === 'en' ? 'en' : 'ar', tone = opts.tone === 'detailed' ? 'detailed' : 'concise', det = tone === 'detailed';
    var list = findings(f, l), recs = recommendations(f, l, list), B = [];
    var H = function (id, text) { B.push({ id: id, kind: 'h', text: text }); };
    H('h-sum', L(l, 'الملخص التنفيذي', 'Executive summary'));
    B.push({ id: 'exec', kind: 'p', text: execSummary(f, l, tone, list), lead: true });
    B.push({ id: 'kpis', kind: 'kpis', items: kpis(f, l) });
    if (f.type === 'sales' || f.type === 'expenses' || (f.type === 'summary' && f.amountName)) {
      var S = f.type === 'sales';
      if (f.months.length >= 2) {
        H('h-c1', L(l, (S ? 'المبيعات' : f.type === 'expenses' ? 'المصروفات' : q(f.amountName, l)) + ' حسب الشهر', (S ? 'Sales' : f.type === 'expenses' ? 'Spending' : q(f.amountName, l)) + ' by month'));
        var multiYear = f.months[0].key.slice(0, 4) !== f.months[f.months.length - 1].key.slice(0, 4);
        B.push({ id: 'c1', kind: 'columns', labels: f.months.map(function (m) { return monthOf(m.key, l, 'short') + (multiYear ? ' ' + m.key.slice(2, 4) : ''); }), values: f.months.map(function (m) { return m.value; }),
          tones: f.months.map(function (m) { return f.spike && m.key === f.spike.key ? (S ? 'on' : 'bad') : f.dip && S && m.key === f.dip.key ? 'bad' : (f.best && m.key === f.best.key && S ? 'on' : ''); }),
          avg: f.avgMonth, avgLabel: L(l, 'المتوسط ', 'Average ') + money(f.avgMonth, l),
          caption: f.spike ? L(l, 'العمود المميز: ' + monthOf(f.spike.key, l) + '، أعلى من المتوسط بـ' + pct(f.spike.over) + '.', 'Highlighted: ' + monthOf(f.spike.key, l) + ', ' + pct(f.spike.over) + ' above average.') : L(l, 'الخط المتقطع = المتوسط الشهري.', 'Dashed line = monthly average.') });
      }
      if (f.cats.length >= 2) {
        H('h-c2', L(l, 'التوزيع حسب ' + (f.catName || 'البند'), 'Breakdown by ' + (f.catName || 'line').toLowerCase()));
        B.push({ id: 'c2', kind: 'hbars', items: topWithOther(f.cats, 7, l).map(function (c, i) { return { label: c.key, value: c.value, text: (f.type === 'summary' ? fmt(c.value) : money(c.value, l, true)) + ' · ' + pct(c.share), tone: i === 0 ? 'on' : (c.other ? 'mut' : '') }; }) });
        var hasB = f.cats.some(function (c) { return c.hasBudget; }), hasG = f.cats.some(function (c) { return isFinite(c.growth) && c.firstAvg !== undefined; });
        var head = [f.catName || L(l, 'البند', 'Line'), f.type === 'summary' ? f.amountName : L(l, 'المبلغ', 'Amount'), L(l, 'الحصة', 'Share'), L(l, 'العمليات', 'Count')];
        if (hasB) head.push(L(l, 'المعتمد', 'Budget'), L(l, 'الفرق', 'Variance'));
        else if (hasG) head.push(L(l, 'التغير*', 'Change*'));
        var rows = topWithOther(f.cats, det ? 12 : 8, l).map(function (c) {
          var r = [c.key, f.type === 'summary' ? fmt(c.value) : money(c.value, l, true), pct(c.share), fmt(c.count)];
          if (hasB) r.push(c.hasBudget ? money(c.budget, l, true) : '—', c.hasBudget ? money(c.value - c.budget, l, true) : '—');
          else if (hasG) r.push(c.other || !isFinite(c.growth) || c.firstAvg === undefined ? '—' : spct(c.growth, l));
          return r;
        });
        H('h-t1', L(l, 'التفاصيل حسب ' + (f.catName || 'البند'), 'Detail by ' + (f.catName || 'line').toLowerCase()));
        B.push({ id: 't1', kind: 'table', head: head, rows: rows, num: head.map(function (_, i) { return i > 0; }), foot: [L(l, 'الإجمالي', 'Total'), f.type === 'summary' ? fmt(f.total) : money(f.total, l, true), '100%', fmt(f.n)].concat(hasB ? [money(f.budget, l, true), money(f.budgetVar, l, true)] : hasG ? [''] : []),
          note: !hasB && hasG ? L(l, '* الشهر المعتاد (الوسيط) في النصف الثاني من الفترة مقارنة بالنصف الأول.', '* Typical (median) month in the second half of the period against the first half.') : '' });
      }
      if (det && f.months.length >= 2) {
        H('h-t2', L(l, 'الأداء الشهري', 'Monthly detail'));
        B.push({ id: 't2', kind: 'table', head: [L(l, 'الشهر', 'Month'), L(l, 'المبلغ', 'Amount'), L(l, 'التغير عن السابق', 'Change on previous'), L(l, 'العمليات', 'Count')], num: [false, true, true, true],
          rows: f.months.map(function (m) { return [monthOf(m.key, l), f.type === 'summary' ? fmt(m.value) : money(m.value, l, true), m.change === null || m.change === undefined ? '—' : spct(m.change, l), fmt(m.count)]; }), mark: f.months.map(function (m) { return f.spike && m.key === f.spike.key; }) });
      }
      if (f.type === 'summary' && f.numeric.length) {
        H('h-t3', L(l, 'الأعمدة الرقمية', 'Numeric columns'));
        B.push({ id: 't3', kind: 'table', head: [L(l, 'العمود', 'Column'), L(l, 'المجموع', 'Sum'), L(l, 'المتوسط', 'Average'), L(l, 'الأدنى', 'Min'), L(l, 'الأعلى', 'Max'), L(l, 'المعبأة', 'Filled')], num: [false, true, true, true, true, true],
          rows: f.numeric.map(function (c) { return [c.name, fmt(c.sum), fmt(c.avg, Math.abs(c.avg) < 100 ? 1 : 0), fmt(c.min), fmt(c.max), fmt(c.n)]; }) });
      }
    } else if (f.type === 'summary') {
      if (f.numeric.length) { H('h-t3', L(l, 'الأعمدة الرقمية', 'Numeric columns')); B.push({ id: 't3', kind: 'table', head: [L(l, 'العمود', 'Column'), L(l, 'المجموع', 'Sum'), L(l, 'المتوسط', 'Average'), L(l, 'الأدنى', 'Min'), L(l, 'الأعلى', 'Max')], num: [false, true, true, true, true], rows: f.numeric.map(function (c) { return [c.name, fmt(c.sum), fmt(c.avg, 1), fmt(c.min), fmt(c.max)]; }) }); }
      if (f.textCols.length) { H('h-t4', L(l, 'الأعمدة النصية', 'Text columns')); B.push({ id: 't4', kind: 'table', head: [L(l, 'العمود', 'Column'), L(l, 'قيم مختلفة', 'Distinct values'), L(l, 'المعبأة', 'Filled')], num: [false, true, true], rows: f.textCols.map(function (c) { return [c.name, fmt(c.unique), fmt(c.filled)]; }) }); }
    } else if (f.type === 'progress') {
      H('h-c1', L(l, 'حالة المهام', 'Task status'));
      B.push({ id: 'c1', kind: 'stack', parts: [{ key: 'done', label: stLabel('done', l), value: f.done.length, tone: 'on' }, { key: 'doing', label: stLabel('doing', l), value: f.doing.length - f.late.filter(function (t) { return t.st === 'doing'; }).length, tone: 'mid' }, { key: 'late', label: L(l, 'متأخرة', 'Late'), value: f.late.length, tone: 'bad' }, { key: 'todo', label: stLabel('todo', l), value: f.todo.length - f.late.filter(function (t) { return t.st === 'todo'; }).length, tone: 'mut' }, { key: 'hold', label: stLabel('hold', l), value: f.hold.length - f.late.filter(function (t) { return t.st === 'hold'; }).length, tone: 'warn' }].filter(function (p) { return p.value > 0; }), total: f.n });
      if (f.phases.length >= 2) {
        H('h-c2', L(l, 'الإنجاز حسب ' + (f.catName || 'المرحلة'), 'Completion by ' + (f.catName || 'phase').toLowerCase()));
        B.push({ id: 'c2', kind: 'hbars', max: 1, items: f.phases.map(function (g) { return { label: g.key, value: g.avg, text: pct(g.avg) + (g.late ? L(l, ' · ' + fmt(g.late) + ' متأخرة', ' · ' + fmt(g.late) + ' late') : ''), tone: g.late ? 'bad' : g.avg >= 0.999 ? 'on' : '' }; }) });
      }
      var watch = f.late.concat(f.risk);
      if (watch.length) {
        H('h-t1', L(l, 'مهام تحتاج متابعة', 'Tasks that need attention'));
        B.push({ id: 't1', kind: 'table', head: [L(l, 'المهمة', 'Task'), f.ownerName || L(l, 'المسؤول', 'Owner'), L(l, 'الاستحقاق', 'Due'), L(l, 'الإنجاز', 'Done'), L(l, 'الوضع', 'Situation')], num: [false, false, true, true, false],
          rows: watch.map(function (t) { return [t.name, t.owner || '—', dateShort(t.due), pct(t.p), t.late ? L(l, 'متأخرة ' + count(t.late, 'day', l), count(t.late, 'day', l) + ' late') : L(l, 'مهددة، بعد ' + count(t.daysLeft, 'day', l, 1), 'At risk, due in ' + count(t.daysLeft, 'day', l))]; }),
          tones: watch.map(function (t) { return t.late ? 'bad' : 'warn'; }) });
      }
      if (f.owners.length >= 2) {
        H('h-t2', L(l, 'توزيع العمل حسب ' + (f.ownerName || 'المسؤول'), 'Workload by ' + (f.ownerName || 'owner').toLowerCase()));
        B.push({ id: 't2', kind: 'table', head: [f.ownerName || L(l, 'المسؤول', 'Owner'), L(l, 'المهام', 'Tasks'), L(l, 'مفتوحة', 'Open'), L(l, 'متأخرة', 'Late'), L(l, 'متوسط الإنجاز', 'Avg. done')], num: [false, true, true, true, true],
          rows: f.owners.map(function (o) { return [o.key, fmt(o.n), fmt(o.open), fmt(o.late), pct(o.avg)]; }) });
      }
      if (det) {
        H('h-t3', L(l, 'كل المهام', 'All tasks'));
        B.push({ id: 't3', kind: 'table', head: [L(l, 'المهمة', 'Task'), f.catName || L(l, 'المرحلة', 'Phase'), L(l, 'الحالة', 'Status'), L(l, 'الإنجاز', 'Done'), L(l, 'الاستحقاق', 'Due')], num: [false, false, false, true, true],
          rows: f.tasks.map(function (t) { return [t.name, t.cat || '—', stLabel(t.st, l), pct(t.p), dateShort(t.due)]; }), tones: f.tasks.map(function (t) { return t.late ? 'bad' : ''; }) });
      }
    }
    var fl = list.filter(function (x) { return x.id !== 'shape' || f.type === 'summary'; }).slice(0, det ? 7 : 4);
    H('h-find', L(l, 'أهم النتائج', 'Key findings'));
    B.push({ id: 'find', kind: 'list', items: fl.map(function (x) { return { id: x.id, text: x.text, tone: x.tone }; }) });
    H('h-recs', L(l, 'التوصيات', 'Recommendations'));
    B.push({ id: 'recs', kind: 'list', numbered: true, items: recs.slice(0, det ? 6 : 4).map(function (r) { return { id: r.id, text: r.text }; }) });
    H('h-dq', L(l, 'ملاحظات على جودة البيانات', 'Data-quality notes'));
    B.push({ id: 'dq', kind: 'list', small: true, items: qualityNotes(f, l).map(function (x, i) { return { id: 'dq' + i, text: x.text, tone: x.tone }; }) });
    B.push({ id: 'method', kind: 'p', small: true, text: L(l, 'أُعدّ هذا التقرير آلياً من البيانات المدخلة بقواعد إحصائية تعمل في المتصفح' + (det ? ' (الاتجاه بالمربعات الصغرى، والشهر غير المعتاد بمقارنته بالمتوسط، والبند شبه الثابت ما لا يتجاوز تذبذبه الشهري 12%)' : '') + '. راجِع الأرقام قبل اعتماده.',
      'This report was prepared automatically from the data provided, using statistical rules that run in the browser' + (det ? ' (trend by least squares, an unusual month by comparison with the average, a near-fixed line as one whose monthly swing stays under 12%)' : '') + '. Review the figures before relying on it.') });
    return { lang: l, tone: tone, type: f.type, title: titleOf(f.type, l, f), subtitle: subtitleOf(f, l), blocks: B, findings: list, recs: recs, cannot: cannot(f, l) };
  }

  /** DASHIO reading panel: summary + 3–6 insights, in the visitor's language. */
  function reading(f, l, report) {
    var list = findings(f, l), dq = f.quality;
    var top = list[0];
    var pages = report && report.pages ? report.pages : 0;
    var heads = list.filter(function (x) { return x.id !== 'shape' && x.id !== 'overall'; }).slice(0, 2).map(function (x) { return x.title; });
    var rowsN = f.type === 'progress' ? count(f.n, 'task', l, 1) : count(f.rowsIn || f.n, 'row', l, 1);
    if (l === 'en') heads = heads.map(function (h, i) { return i && /^(Sales|Spending|Nothing|Overall|Last|Status|Above|Below|Over|Within|Negative|Total|Trend|A) /.test(h) ? h.charAt(0).toLowerCase() + h.slice(1) : h; });
    var summary = L(l, 'كتبت تقرير ' + (TITLES[f.type] ? TITLES[f.type][0].replace('تقرير ', '') : '') + (pages ? ' في ' + count(pages, 'page', l, 1) : '') + ' من ' + rowsN + (heads.length ? '. أهم ما فيه: ' + joinList(heads, l) + '.' : '.'),
      'I wrote ' + (f.type === 'expenses' ? 'an ' : 'a ') + (TITLES[f.type] ? TITLES[f.type][1].toLowerCase() : 'report') + (pages ? ' of ' + count(pages, 'page', l) : '') + ' from ' + rowsN + (heads.length ? '. Its headlines: ' + joinList(heads, l) + '.' : '.'));
    var ins = list.filter(function (x) { return x.id !== 'shape'; }).slice(0, 4).map(function (x) { return { tone: x.tone, title: x.title, body: x.text, action: x.action }; });
    var hard = dq.issues.filter(function (x) { return x.code === 'duplicate' || x.code === 'notNumber' || (x.code === 'missing' && (x.kind === 'amount' || x.kind === 'date' || x.kind === 'due')); });
    if (hard.length) {
      var d = hard.filter(function (x) { return x.code === 'duplicate'; })[0], m = hard.filter(function (x) { return x.code !== 'duplicate'; })[0];
      ins.push({ tone: 'warn', title: L(l, 'راجع البيانات قبل الإرسال', 'Check the data before sending'),
        body: [d ? L(l, cnta(d.n, 'row', ADJ.dupRowS, l) + (d.amount ? ' بقيمة ' + money(d.amount, l) : ''), count(d.n, 'row', l) + ' duplicated' + (d.amount ? ' worth ' + money(d.amount, l) : '')) : '', m ? L(l, count(m.n, 'value', l) + ' ناقصة أو غير مقروءة في ' + q(m.col, l), count(m.n, 'value', l) + ' missing or unreadable in ' + q(m.col, l)) : ''].filter(Boolean).join(L(l, '، و', ', and ')) + L(l, '. ذكرتها في ملاحظات الجودة بالتقرير.', '. They are listed in the report’s quality notes.'),
        action: L(l, 'صحّحها في الملف أو اترك الملاحظة ليعرف القارئ.', 'Fix them in the file, or keep the note so the reader knows.') });
    } else ins.push({ tone: 'good', title: L(l, 'البيانات نظيفة', 'The data is clean'), body: L(l, 'لا صفوف مكررة ولا قيم ناقصة في الأعمدة المستخدمة، فالتقرير جاهز للمراجعة والإرسال.', 'No duplicate rows or missing values in the columns used, so the report is ready to review and send.'), action: '' });
    return { summary: summary, insights: ins.slice(0, 6), cannot: cannot(f, l), score: dq.score };
  }
  NOUN.page = { ar: ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة', 'صفحة', 'صفحتين'], en: ['page', 'pages'] };

  return { parsePaste: parsePaste, detect: detect, setRole: setRole, suggest: suggest, quality: quality, compute: compute, findings: findings, write: write, reading: reading, cannot: cannot,
    statusOf: statusOf, KINDS: KINDS, money: money, pct: pct, spct: spct, monthOf: monthOf, dateText: dateText, count: count, titleOf: titleOf };
});
