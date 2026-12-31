/* Report Factory, the reader: a sheet of the customer's own, read by the columns they confirmed. Pure: no document, no storage, no clock (today is passed in).
   It never guesses in silence. What the sheet does not settle becomes a question (asks); a line that can't be counted is listed with its row number and the
   reason (left); no line is given before every question is answered. Lines counted + lines left out = lines in the sheet, always.
   The readers of dates, money and names are those of the Collections agent (../collections/reader.js), which passed its check. */
(function (root) {
  'use strict';
  var C = root.CollectReader, fold = C.fold, west = C.west, K = 1e5; // figures are kept as whole numbers of 1/100,000, so sums are exact
  var full = function (c) { return !!c && c.k !== '' && !(c.k === 's' && !west(c.v).trim()); }, shown = function (c) { return c ? west(c.w || c.v).trim() : ''; };
  var int = function (n) { return Math.round(n * K); };
  var TOTAL = /^(grand total|sub ?total|total|totals|sum|الاجمالي|اجمالي|المجموع|مجموع|الاجمالي العام|الاجمالي الكلي|المجموع الكلي)( |$)/, CUR = /(^| )(currency|curr|ccy|العمله|عمله)( |$)/, UNIT = /(^| )(unit|units|uom|الوحده|وحده|وحده القياس)$/;

  /** Words a store writes on a sale that came to nothing, and the words that say it did not. */
  var OFF = /(^| )(ال)?(ملغي|ملغى|ملغيه|ملغاه|ملغا|الغاء|الغي|الغيت|لاغي|مسترجع|مسترجعه|مسترد|مسترده|مرتجع|مرتجعه|مرجوع|استرجاع|استرداد|ارجاع|مرفوض|مرفوضه|فشل|فاشل|فاشله|منسوخ|منسوخه|ملغيات|ملغاة|مرتجعات|مرجع|مرجعه|معاد|معاده|اعيد|رجيع|رفض)( |$)|(^| )(cancel|canceled|cancelled|cancellation|void|voided|returned|return|refund|refunded|declined|failed|rejected)( |$)/, NOTOFF = /(^| )(غير|بدون|بلا|لم|ليس|not|non|no|never)( |$)/, CARRIED = /^((ال)?رصيد ((ال)?(سابق|افتتاحي|مرحل|منقول)|اول (ال)?(مده|شهر)|ما قبله)|ما قبله|(ال)?مرحل|(ال)?منقول|opening balance|balance (brought|carried) forward|brought forward|carried forward|previous balance|b f|c f)$/, // money of another period under a date of this one
    STATE = /(^| )(ال)?(حاله|وضع|status|state|stage)( |$)/,
    LATE = /(^| )(ال)?(معلق|معلقه|انتظار|تنفيذ|تجهيز|معالجه|مراجعه|مسوده|تجريبي|تجريبيه|متروك|متروكه|تعذر|راجع|محذوف|محذوفه)( |$)|عرض سعر|(^| )(لم|غير|لا) .*(استلام|تسليم|توصيل|شحن|مكتمل|مكتمله|موكد|موكده|منفذ|منفذه|يستلم|تسلم)|(^| )(pending|processing|in progress|on hold|hold|draft|quote|quotation|test|abandoned|expired|deleted|reversed|chargeback|charged back|disputed|rto|undelivered|unfulfilled|incomplete|unconfirmed|awaiting|open)( |$)|(^| )(not|non|un) ?(yet )?(delivered|received|completed?|confirmed|shipped|fulfilled)/, YES = /^(نعم|اي|ايوه|صح|yes|y|true|1|x|✓|✔)$/;
  /** What makes two spellings one name without asking: spaces, case, marks and Arabic letter forms. Everything that can tell two names apart stays in it: a mark
      between two digits («1.5L», «15L»), signs («C», «C++», «C#») and letters of any other script. */
  function key(name) {
    var tag = function (c) { return 'zq' + c.codePointAt(0).toString(36) + 'q'; }, t = west(name).toLowerCase().trim(); if (!t) return '';
    t = t.replace(/(\d)\s+(?=\d)/g, '$1zqsq').replace(/(\d)\s*([^\da-z\u0600-\u06ff\s])\s*(?=\d)/g, function (_, d, c) { return d + tag(c); }).replace(/[+#%&@*=<>~^$!?\u061f]/g, tag).replace(/[^\u0000-\u007f\u0600-\u06ff]/gu, function (c) { return /[\p{L}\p{N}\p{S}]/u.test(c) ? tag(c) : ' '; });
    return C.keyOf(t) || 'zq' + t.replace(/\s+/g, '');
  }

  /* «فرع الرياض» and «الرياض» are close enough to ask about: the word for what a name is (a branch, a department) is set aside first. Two names that differ
     only in a number, or in a letter at their end («Branch A», «Branch B»), are two, and are not asked about. */
  var KIND = /(^| )(فرع|الفرع|معرض|محل|قسم|صاله|مكتب|مستودع|مدينه|branch|store|shop|dept|department|section|warehouse|city)(?= |$)/g;
  function alike(a, b) {
    var cut = function (s) { return fold(s).replace(KIND, ' ').replace(/ +/g, ' ').trim(); }, p = cut(a), q = cut(b), n = function (s) { return (west(s).match(/\d+([.,\/]\d+)*/g) || []).join('|'); }; if (n(a) !== n(b)) return false; if (p && q && p.replace(/ /g, '') === q.replace(/ /g, '')) return true;
    var x = (p || fold(a)).split(' '), y = (q || fold(b)).split(' '), u = x.pop(), v = y.pop(); if (u !== v && x.join(' ') === y.join(' ') && (u.length < 2 || v.length < 2)) return false; return C.close(a, b) || C.close(p, q) || (p.length > 4 && q.length > 4 && p.replace(/\D/g, '') === q.replace(/\D/g, '') && slip(p, q));
  }
  function slip(p, q) { if (Math.abs(p.length - q.length) > 1) return false; var i = 0; while (i < p.length && p[i] === q[i]) i++; return p.slice(i + 1) === q.slice(i + 1) || p.slice(i + 1) === q.slice(i) || p.slice(i) === q.slice(i + 1); } // one letter added, dropped or changed

  /** The heading row: the first of the top 25 where every filled cell is words, at least two of them, with figures or dates somewhere below. For a known report, the row that holds most of its headings. */
  function headOf(grid, set) {
    var best = -1, most = 0, r, i;
    if (set) { var names = {}; set.cols.forEach(function (c) { [c.key].concat(c.was || []).forEach(function (k) { names[k] = 1; }); }); for (r = 0; r < Math.min(grid.length, 25); r++) { var n = 0; (grid[r] || []).forEach(function (c) { if (full(c) && names[fold(shown(c))]) n++; }); if (n > most) { most = n; best = r; } } if (best >= 0 && most >= Math.min(2, set.cols.length)) return best; }
    var hold = function (c) { return c.k === 'n' || c.k === 'd' || (c.k === 's' && (C.money(c.v) || C.dates(c.v))); };
    for (r = 0; r < Math.min(grid.length - 1, 25); r++) { var row = (grid[r] || []).filter(full); if (row.length < 2 || row.some(hold)) continue; var next = (grid[r + 1] || []).filter(full).length ? grid[r + 1] : grid[r + 2] || []; for (i = 0, n = 0; i < next.length; i++) if (full(next[i]) && full((grid[r] || [])[i])) n++; if (n >= 2 && next.some(function (c) { return full(c) && hold(c); })) return r; }
    return -1;
  }
  /** What each column holds: its heading, two examples, how many cells are dates, figures or words, and a suggestion for its use (never a decision). */
  function columns(grid, head) {
    var width = 0, seen = {}, out = []; grid.forEach(function (r) { width = Math.max(width, r ? r.length : 0); });
    for (var i = 0; i < width; i++) {
      var c = { i: i, name: head >= 0 && full((grid[head] || [])[i]) ? shown(grid[head][i]) : '', n: 0, dates: 0, money: 0, text: 0, kinds: 0, show: [] }, one = {};
      for (var r = head + 1; r < grid.length; r++) { var x = (grid[r] || [])[i]; if (!full(x)) continue; c.n++; var s = shown(x); if (c.show.length < 2 && c.show.indexOf(s) < 0) c.show.push(s); one[fold(s)] = 1; if (x.k === 'd' || (x.k === 's' && C.dates(x.v))) c.dates++; else if (x.k === 'n' || (x.k === 's' && C.money(x.v))) c.money++; else c.text++; }
      if (!c.n) continue; c.kinds = Object.keys(one).length; if (!c.name) c.name = '#' + (i + 1); var f = fold(c.name) || c.name; seen[f] = (seen[f] || 0) + 1; if (seen[f] > 1) { c.name += ' (' + seen[f] + ')'; f = fold(c.name); } c.key = f; out.push(c);
    }
    var id = function (c) { return / (no|num|number|id|code|ref|phone|mobile|vat no|رقم|كود|رمز|معرف|جوال|الجوال|هاتف|م) /.test(' ' + c.key + ' '); }, day = out.filter(function (c) { return c.dates >= c.n * 0.6; })[0];
    var sums = out.filter(function (c) { return c.money >= c.n * 0.6 && !id(c) && !/(price|rate|percent|%|سعر|نسبه|معدل)/.test(c.key + ' ' + c.name); }), main = sums.filter(function (c) { return /(total|amount|net|value|sales|cost|المبلغ|الاجمالي|الصافي|القيمه|المبيعات|التكلفه|المصروف)/.test(c.key); });
    var groups = out.filter(function (c) { return c.text >= c.n * 0.6 && !id(c) && !UNIT.test(c.key) && !CUR.test(c.key) && c.kinds > 1 && c.kinds <= Math.max(6, c.n * 0.4); }).sort(function (a, b) { return a.kinds - b.kinds; });
    out.forEach(function (c) { c.hint = c === day ? 'date' : (main[0] || sums[0]) === c || (sums.indexOf(c) >= 0 && /(qty|quantity|الكميه|كميه|العدد)/.test(c.key)) ? 'sum' : groups.slice(0, 2).indexOf(c) >= 0 ? 'group' : 'skip'; });
    return out;
  }

  /** Reads the sheet with a setup: {cols: [{key, name, use: date|sum|group|skip, label, good}], order, mark, empty, fill: {}, twice, alias: [{fold: name}], apart: {}}.
      ans = the answers of this file; what was answered for good is already in the setup. → {asks, left, lines, rows, cols, learn}. lines are empty while anything is asked. */
  function read(grid, set, ans, today, opts) {
    ans = ans || {}; opts = opts || {}; var head = opts.head !== undefined ? opts.head : headOf(grid, set), cols = columns(grid, head), asks = [], left = [], learn = {}, rowNo = function (r) { return (opts.first || 1) + r; };
    var ask = function (id, kind, more) { asks.push(Object.assign({ id: id, kind: kind }, more)); }, got = function (id) { return Object.prototype.hasOwnProperty.call(ans, id) ? ans[id] : undefined; };
    var out = function (more) { return Object.assign({ asks: asks, left: left, lines: [], rows: 0, cols: cols, head: head, learn: learn }, more); };
    if (head < 0) { ask('head', 'head', {}); return out(); }

    /* ---- the columns: known by their headings; a missing one and a new one are asked ---- */
    var at = {}, used = {}; set.cols.forEach(function (c) { var m = cols.filter(function (x) { return x.key === c.key; })[0]; if (m) { at[c.key] = m.i; used[m.i] = 1; } });
    // a heading this column had in an earlier file is still its own, unless another column of the file has it now
    set.cols.forEach(function (c) { if (at[c.key] !== undefined || !c.was) return; var m = cols.filter(function (x) { return !used[x.i] && c.was.indexOf(x.key) >= 0; })[0]; if (m) { at[c.key] = m.i; used[m.i] = 1; if (c.use !== 'skip') (learn.renamed = learn.renamed || {})[c.key] = { key: m.key, name: m.name }; } });
    var stray = cols.filter(function (x) { return !used[x.i]; });
    set.cols.forEach(function (c) { if (c.use === 'skip' || at[c.key] !== undefined) return; var a = got('col:' + c.key), m = stray.filter(function (x) { return x.key === a; })[0]; if (m && !used[m.i]) { at[c.key] = m.i; used[m.i] = 1; (learn.renamed = learn.renamed || {})[c.key] = { key: m.key, name: m.name }; } else if (a === 'gone' && c.use !== 'sum') at[c.key] = -1; else ask('col:' + c.key, 'col', { col: c, from: stray.map(function (x) { return { key: x.key, name: x.name, show: x.show }; }), must: c.use === 'sum' }); });
    if (!asks.length) stray.forEach(function (x) { if (used[x.i]) return; var a = got('new:' + x.key); if (a === undefined) ask('new:' + x.key, 'new', { name: x.name, show: x.show }); else (learn.added = learn.added || []).push({ key: x.key, name: x.name, use: 'skip' }); });
    if (asks.length) return out();
    var day = set.cols.filter(function (c) { return c.use === 'date' && at[c.key] >= 0; })[0], sums = set.cols.filter(function (c) { return c.use === 'sum'; }), groups = set.cols.filter(function (c) { return c.use === 'group'; }), curCol = cols.filter(function (c) { return CUR.test(c.key); })[0];

    /* ---- the lines: every row with something in it ---- */
    var rows = []; for (var r = head + 1; r < grid.length; r++) { var g = grid[r] || []; if (g.some(full)) rows.push({ r: r, row: rowNo(r), g: g }); }
    var cell = function (x, c) { return at[c.key] >= 0 ? x.g[at[c.key]] : null; }, count = rows.length, drop = function (x, why, more) { x.out = true; left.push(Object.assign({ row: x.row, why: why, text: x.g.filter(full).map(shown).slice(0, 5).join(' · ') }, more)); };
    // a heading repeated further down (pages pasted under each other)
    rows.forEach(function (x) { if (cols.every(function (c) { var a = x.g[c.i], b = (grid[head] || [])[c.i]; return !full(b) ? !full(a) : full(a) && fold(shown(a)) === fold(shown(b)); })) drop(x, 'heading'); });
    var live = function () { return rows.filter(function (x) { return !x.out; }); };

    /* ---- figures ---- */
    var proves = { dot: 0, comma: 0 }, open = [], odd = {}, curs = {};
    live().forEach(function (x) {
      x.s = []; x.cur = {};
      sums.forEach(function (c, k) {
        var a = cell(x, c), m; if (!full(a)) { x.s[k] = null; return; }
        if (a.k === 'n') { x.s[k] = int(a.v); C.currencyOf(a.w).forEach(function (q) { x.cur[q] = 1; }); return; }
        m = a.k === 's' ? C.money(a.v) : null; if (!m) { x.s[k] = undefined; x.bad = shown(a); return; }
        m.cur.forEach(function (q) { x.cur[q] = 1; }); if (m.proves) proves[m.proves]++; if (m.dot !== m.comma && !m.proves) open.push(x); x.s[k] = m;
      });
      if (curCol && full(x.g[curCol.i])) { var q = C.currencyOf(shown(x.g[curCol.i])); (q.length ? q : [shown(x.g[curCol.i]).toUpperCase()]).forEach(function (z) { x.cur[z] = 1; }); }
    });
    var mark = proves.dot && proves.comma ? got('mark') : proves.dot ? 'dot' : proves.comma ? 'comma' : open.length ? got('mark') || set.mark : 'dot';
    if (!mark) ask('mark', 'mark', { show: shown(cell(open[0] || live()[0], sums[0])) || shown(cell(open[0], sums[1] || sums[0])), rows: open.map(function (x) { return x.row; }), both: !!(proves.dot && proves.comma) }); else if (open.length && !proves.dot && !proves.comma) learn.mark = mark;
    live().forEach(function (x) { x.s = x.s.map(function (m) { if (!m || typeof m === 'number') return m; var v = m[mark || 'dot']; if (v === null) v = m.dot === null ? m.comma : m.dot; return int(m.neg ? -v : v); }); });

    /* ---- total lines: proven by the sheet's own sums (with or without a line written twice), or asked ---- */
    var zero = function () { return sums.map(function () { return 0; }); }, parts = [zero(), zero(), zero(), zero()], some = 0, met = {}, claims = []; // since the last total and from the top; each as it is, and without repeated lines
    var wordy = function (x) { return x.g.some(function (c) { return c && c.k === 's' && TOTAL.test(fold(c.v)); }); }, carried = function (x) { return x.g.some(function (c) { return c && c.k === 's' && CARRIED.test(fold(c.v)); }); }, filled = function (x) { return x.g.filter(full).length; }, few = function (x) { return x.g.filter(full).map(shown).slice(0, 5).join(' · '); };
    if (mark) live().forEach(function (x) {
      var figs = x.s.filter(function (v) { return typeof v === 'number'; }).length, blank = (!day || !full(cell(x, day)) || TOTAL.test(fold(shown(cell(x, day))))) && groups.every(function (c) { return !full(cell(x, c)) || TOTAL.test(fold(shown(cell(x, c)))); });
      if (!figs && x.bad === undefined && (blank || filled(x) === 1)) { drop(x, 'note'); return; }
      if (figs && (wordy(x) || carried(x) || (blank && (day || groups.length)))) {
        var proven = some > 1 && parts.some(function (t) { return x.s.every(function (v, k) { return typeof v !== 'number' || Math.abs(v - t[k]) <= K * 0.011; }); });
        if (proven) { drop(x, 'total', { proven: true }); parts[0] = zero(); parts[1] = zero(); return; }
        if (wordy(x) && blank) { claims.push({ x: x, row: x.row, text: few(x), says: x.s.slice(), adds: parts[2].slice() }); parts[0] = zero(); parts[1] = zero(); return; }
        var a = got('line:' + x.row); if (a === 'out') { drop(x, carried(x) ? 'moved' : 'total'); return; } if (a !== 'in') { ask('line:' + x.row, 'line', { row: x.row, text: few(x), moved: carried(x) }); x.wait = true; return; }
      }
      var k = x.g.map(shown).join('\u0001'), again = met[k]; met[k] = 1; x.s.forEach(function (v, k) { if (typeof v === 'number') { parts[0][k] += v; parts[2][k] += v; if (!again) { parts[1][k] += v; parts[3][k] += v; } } }); some++;
    });
    if (claims.length) { var ca = got('totals'); if (!ca) { ask('totals', 'totals', { list: claims.map(function (c) { return { row: c.row, text: c.text, says: c.says, adds: c.adds }; }) }); claims.forEach(function (c) { c.x.wait = true; }); } else if (ca === 'out') claims.forEach(function (c) { drop(c.x, 'total'); }); }

    /* ---- a figure that is missing or can't be read ---- */
    var none = live().filter(function (x) { return !x.wait && x.s.some(function (v) { return v === null; }); }), sick = {};
    live().forEach(function (x) { if (!x.wait && x.s.some(function (v) { return v === undefined; })) { var k = fold(x.bad) || x.bad; (sick[k] = sick[k] || { show: x.bad, list: [] }).list.push(x); } });
    if (none.length) { var e = got('empty') || set.empty; if (!e) ask('empty', 'empty', { rows: none.map(function (x) { return x.row; }) }); else { learn.empty = e; none.forEach(function (x) { if (e === 'out') drop(x, 'empty'); else x.s = x.s.map(function (v) { return v === null ? 0 : v; }); }); } }
    Object.keys(sick).forEach(function (k) { var a = got('bad:' + k), list = sick[k].list; if (a === undefined) ask('bad:' + k, 'bad', { show: sick[k].show, rows: list.map(function (x) { return x.row; }) }); else list.forEach(function (x) { if (x.out) return; if (a === 'out') drop(x, 'bad', { show: sick[k].show }); else x.s = x.s.map(function (v) { return v === undefined ? 0 : v; }); }); });

    /* ---- one currency only ---- */
    // a line without a sign is in the report's own currency; where the report has none, signed and unsigned lines are not taken for the same
    var money = function (x) { var q = Object.keys(x.cur || {}); return q.length ? q : [set.cur || '']; }, signs = {}; live().forEach(function (x) { Object.keys(x.cur || {}).forEach(function (q) { signs[q] = 1; }); });
    live().forEach(function (x) { if (x.wait || x.s.some(function (v) { return v === undefined; })) return; var q = money(x); curs[q.length > 1 ? '?' : q[0]] = (curs[q.length > 1 ? '?' : q[0]] || 0) + 1; });
    var many = Object.keys(signs).length ? Object.keys(curs) : [], keep = many.length > 1 ? got('cur') : many[0];
    if (many.length > 1 && keep === undefined) ask('cur', 'cur', { from: many.filter(function (q) { return q !== '?'; }).map(function (q) { return { cur: q, n: curs[q] }; }) }); else if (many.length > 1) live().forEach(function (x) { var q = money(x); if (q.length > 1 || q[0] !== keep) drop(x, 'cur', { cur: q.join(' + ') }); });
    if (keep && set.cur && keep !== set.cur && !got('newcur')) ask('newcur', 'newcur', { was: set.cur, now: keep }); if (keep) learn.cur = keep;

    /* ---- one unit only, when a quantity is added up and a column says each line's unit: asked once, and said in the report when they are added together ---- */
    var unitCol = cols.filter(function (c) { return UNIT.test(c.key); })[0], counts = sums.filter(function (c) { return c.unit === ''; });
    if (unitCol && counts.length) { var kinds = {}, order = [], uk = function (x) { return full(x.g[unitCol.i]) ? key(shown(x.g[unitCol.i])) : ''; }; live().forEach(function (x) { if (x.wait) return; var k = uk(x); if (!kinds[k]) { kinds[k] = { key: k, name: full(x.g[unitCol.i]) ? shown(x.g[unitCol.i]) : '', n: 0 }; order.push(k); } kinds[k].n++; });
      var un = got('unit') || set.unit, other = un && un !== 'all' && order.some(function (k) { return k !== un; }); if (order.length > 1 && (!un || (un !== 'all' && !got('unit') && !kinds[un]))) ask('unit', 'unit', { name: unitCol.name, col: counts[0], from: order.map(function (k) { return kinds[k]; }).sort(function (a, b) { return b.n - a.n; }) }); else if (un === 'all') { learn.unit = 'all'; if (order.length > 1) learn.mixed = order.map(function (k) { return kinds[k].name; }).filter(Boolean); } else if (un) { learn.unit = un; if (other) live().forEach(function (x) { if (uk(x) !== un) drop(x, 'unit'); }); } }

    /* ---- lines the sheet itself marks as cancelled or returned: never counted as a sale in silence. Asked once for each word, and remembered ----
       A returned sale that also has a line of its own taking the amount back stays: the two make nothing together, and leaving one out would take it off twice. */
    var alive = live().filter(function (x) { return !x.wait; }), taken = [day].concat(sums).filter(Boolean).map(function (c) { return at[c.key]; });
    var idCols = cols.filter(function (c) { if (taken.indexOf(c.i) >= 0) return false; var v = {}, n = 0, off = OFF.test(c.key); alive.forEach(function (x) { if (full(x.g[c.i])) { v[key(shown(x.g[c.i]))] = 1; n++; off = off || OFF.test(fold(shown(x.g[c.i]))); } }); return !off && n > 3 && n >= alive.length * 0.6 && Object.keys(v).length >= n * 0.6; });
    var backs = alive.filter(function (x) { return x.s[0] < 0; }), offset = function (x) { for (var i = 0; i < backs.length; i++) { var y = backs[i]; if (y.back || !x.s.every(function (v, k) { return y.s[k] === -v || (v === 0 && !y.s[k]) || (k && y.s[k] === v); })) continue; var same = idCols.length ? idCols.some(function (c) { var a = x.g[c.i], b = y.g[c.i]; return full(a) && full(b) && key(shown(a)) === key(shown(b)); }) : groups.length > 0 && groups.every(function (c) { return key(shown(cell(x, c))) === key(shown(cell(y, c))); }); if (same) { y.back = true; return true; } } return false; };
    /* In a column that is about the state itself, whatever its length («لم يتم الاستلام من العميل لعدم الرد»), a line not finished yet is asked about too, apart from the cancelled ones: the two seldom get one answer. */
    cols.forEach(function (c) {
      if (taken.indexOf(c.i) >= 0 || idCols.indexOf(c) >= 0) return; var flag = OFF.test(c.key) && !NOTOFF.test(c.key), state = STATE.test(c.key), known = (set.state || {})[c.key] || {}, met = 0, sets = [];
      alive.forEach(function (x) {
        if (x.out || !(x.s[0] > 0) || !full(x.g[c.i])) return; var v = shown(x.g[c.i]), f = fold(v), off = !(f.split(' ').length > (state ? 12 : 4) || NOTOFF.test(f)) && (flag ? YES.test(f) || OFF.test(f) : OFF.test(f)), late = !off && state && LATE.test(f); if (!off && !late) return;
        if (off) { if (x.pair === undefined) x.pair = offset(x); if (x.pair) { met++; return; } }
        var n = off ? 0 : 1, g = sets[n] = sets[n] || { w: {}, list: [] }, k = key(v); if (!g.w[k]) { g.w[k] = { key: k, name: flag && YES.test(f) ? c.name : v, n: 0, s: 0, list: [] }; g.list.push(g.w[k]); } g.w[k].n++; g.w[k].s += x.s[0]; g.w[k].list.push(x);
      });
      sets.forEach(function (g, n) {
        var id = (n ? 'late:' : 'state:') + c.key, fresh = g.list.filter(function (q) { return !known[q.key]; }), a = got(id); if (fresh.length && a === undefined) { ask(id, 'state', { name: c.name, col: sums[0], late: !!n, words: fresh.map(function (q) { return { key: q.key, name: q.name, n: q.n, s: q.s }; }), pairs: n ? 0 : met }); return; }
        var mem = (learn.state = learn.state || {})[c.key] = learn.state[c.key] || {}; g.list.forEach(function (q) { var how = known[q.key] || (a === 'out' || a === q.key ? 'out' : 'in'); mem[q.key] = how; if (how === 'out') q.list.forEach(function (x) { if (!x.out) drop(x, n ? 'late' : 'state', { show: q.name }); }); });
      });
    });

    /* ---- blank cells under a filled one: a merged sheet, or really blank ---- */
    [day].concat(groups).forEach(function (c) {
      if (!c || at[c.key] < 0) return; var last = null, gap = [], list = live(); list.forEach(function (x) { var a = cell(x, c); if (full(a)) last = a; else if (!x.wait) gap.push({ x: x, above: last }); }); if (!gap.length) return;
      var id = 'fill:' + c.key, a = got(id) || (set.fill || {})[c.key]; if (!a) { ask(id, 'fill', { col: c, day: c === day, rows: gap.map(function (q) { return q.x.row; }), n: list.length, can: !!gap[0].above }); return; }
      (learn.fill = learn.fill || {})[c.key] = a; gap.forEach(function (q) { if (q.x.out) return; if (a === 'above' && q.above) (q.x.fill = q.x.fill || {})[c.key] = q.above; else if (c === day) drop(q.x, 'noday'); });
    });
    var val = function (x, c) { return (x.fill || {})[c.key] || cell(x, c); };

    /* ---- dates ---- */
    if (day) {
      var p = { dmy: 0, mdy: 0, ymd: 0 }, vague = [], real = [], words = [], junk = [];
      live().forEach(function (x) { if (x.wait) return; var a = val(x, day); if (!full(a)) return; if (a.k === 'd') { x.d = a.v; real.push(x); return; } var d = a.k === 's' ? C.dates(a.v) : a.k === 'n' && a.v > 32874 && a.v < 73051 && a.v % 1 === 0 ? { one: C.addDays('1899-12-30', a.v) } : null; if (!d) { junk.push(x); return; } if (d.one) { x.d = d.one; return; }
        // «26-11-01»: read from the right it is 2001, twenty-five years back; the year stands first
        if (d.ymd && today && [d.dmy, d.mdy].every(function (v) { return !v || Math.abs(+v.slice(0, 4) - +today.slice(0, 4)) > 8; }) && Math.abs(+d.ymd.slice(0, 4) - +today.slice(0, 4)) <= 8) { x.d = d.ymd; return; }
        x.o = d; words.push(x); var can = ['dmy', 'mdy'].filter(function (k) { return d[k]; }); if (can.length === 1) p[can[0]]++; else if (d.dmy !== d.mdy) vague.push(x); });
      // some real dates and some left as text: a sheet opened under the other order turns 3/4 into 4 March and leaves 25/4 as words
      // or, when every day is 12 or less, dates spread over many months that fall into a few days once turned
      var turn = function (d) { return d.slice(0, 5) + d.slice(8) + '-' + d.slice(5, 7); }, span = function (l) { l = l.slice().sort(); return (Date.parse(l[l.length - 1]) - Date.parse(l[0])) / 864e5; }, moved = real.filter(function (x) { return x.d.slice(5, 7) !== x.d.slice(8); }), small = moved.length > 0 && real.every(function (x) { return +x.d.slice(8) <= 12; });
      var mixed = small && words.length && !vague.length && !(p.dmy && p.mdy), spread = small && !words.length && !set.straight && moved.length > 1 && span(real.map(function (x) { return x.d; })) > 45 && span(real.map(function (x) { return turn(x.d); })) < 14;
      // or the same day of the month in month after month: what a week or a month looks like once its day and month have changed places
      if (small && !words.length && !set.straight && !spread && moved.length > 1) { var tally = {}; moved.forEach(function (x) { var k = x.d.slice(8); (tally[k] = tally[k] || []).push(x.d.slice(0, 7)); }); spread = Object.keys(tally).some(function (k) { return tally[k].length >= real.length * 0.7 && tally[k].filter(function (m, i) { return tally[k].indexOf(m) === i; }).length > 2; }); }
      if (mixed || spread) { var sw = got('swap'), s0 = moved[0]; if (!sw) ask('swap', 'swap', { a: s0.d, b: turn(s0.d), row: s0.row, n: real.length, text: words.length ? shown(val(words[0], day)) : '' }); else if (sw === 'yes') real.forEach(function (x) { x.d = turn(x.d); }); else if (spread) learn.straight = true; }
      var ord = p.dmy && !p.mdy ? 'dmy' : p.mdy && !p.dmy ? 'mdy' : vague.length || (p.dmy && p.mdy) ? got('order') || (p.dmy && p.mdy ? null : set.order) : 'dmy';
      if (!ord) ask('order', 'order', { show: shown(val(vague[0] || words[0], day)), a: (vague[0] || words[0]).o.dmy, b: (vague[0] || words[0]).o.mdy, both: !!(p.dmy && p.mdy) }); else if (set.order && ord !== set.order && words.length && !got('order')) ask('order', 'order', { show: shown(val(words[0], day)), a: words[0].o.dmy, b: words[0].o.mdy, was: set.order, proves: ord });
      if (ord && words.length) learn.order = ord; words.forEach(function (x) { var d = x.o; x.d = d[ord || 'dmy'] || d.dmy || d.mdy || d.ymd; });
      junk.forEach(function (x) { var a = got('day:' + x.row); if (a === 'out') drop(x, 'badday'); else ask('day:' + x.row, 'day', { row: x.row, show: shown(val(x, day)) }); });
      var late = asks.some(function (q) { return q.kind === 'swap' || q.kind === 'order'; }) ? [] : live().filter(function (x) { return x.d && today && x.d > today; }); if (late.length) { var fu = got('future'); if (!fu) ask('future', 'future', { rows: late.map(function (x) { return x.row; }), d: late[0].d }); else if (fu === 'out') late.forEach(function (x) { drop(x, 'future', { d: x.d }); }); }
    }

    /* ---- the same line twice, every cell of it ---- */
    var one = {}, twins = []; live().forEach(function (x) { if (x.wait) return; var k = cols.map(function (c) { return full(x.g[c.i]) ? shown(x.g[c.i]) : ''; }).join('\u0001'); if (one[k]) twins.push({ x: x, of: one[k].row }); else one[k] = x; });
    if (twins.length) { var tw = got('twice') || set.twice; if (!tw) ask('twice', 'twice', { pairs: twins.map(function (t) { return [t.of, t.x.row]; }), text: twins[0].x.g.filter(full).map(shown).slice(0, 5).join(' · ') }); else { if (tw === 'always') learn.twice = 'always'; if (tw === 'once') twins.forEach(function (t) { if (!t.x.out) drop(t.x, 'twice', { of: t.of }); }); } }

    /* ---- names: one known by the same letters is the same; a close one is asked, once and for good ---- */
    groups.forEach(function (c, gi) {
      var known = Object.assign({}, (set.alias || [])[gi]), mine = {}, apart = Object.assign({}, set.apart);
      var list = [], names = {}; live().forEach(function (x) { var a = val(x, c), n = full(a) ? shown(a) : ''; if (n && !names[key(n)]) { names[key(n)] = n; list.push(n); } });
      var heads = {}; Object.keys(known).forEach(function (k) { heads[key(known[k])] = known[k]; });
      list.forEach(function (n) { var k = key(n); if (known[k]) return; var near = Object.keys(heads).filter(function (h) { return h !== k && !apart[gi + ':' + [h, k].sort().join('|')] && alike(heads[h], n); }), picked = null;
        near.forEach(function (h) { if (picked) return; var id = 'same:' + gi + ':' + [h, k].sort().join('|'), a = got(id), old = !!((set.alias || [])[gi] || {})[h]; if (a === undefined) ask(id, 'same', { col: c, a: heads[h], b: n, old: old }); else if (a === 'a' || (a === 'b' && old)) picked = heads[h]; else if (a === 'b') { var was = heads[h]; Object.keys(known).forEach(function (q) { if (known[q] === was) { known[q] = n; if (mine[q]) mine[q] = n; } }); picked = n; heads[h] = n; } else (learn.apart = learn.apart || {})[gi + ':' + [h, k].sort().join('|')] = 1; });
        known[k] = mine[k] = picked || n; if (!picked) heads[k] = n; });
      (learn.alias = learn.alias || [])[gi] = mine; live().forEach(function (x) { var a = val(x, c), n = full(a) ? shown(a) : ''; (x.names = x.names || [])[gi] = n ? known[key(n)] || n : ''; });
    });
    if (asks.length) return out({ rows: count });
    var lines = live().map(function (x) { return { row: x.row, d: x.d || null, s: x.s, g: x.names || [] }; });
    return out({ rows: count, lines: lines, cur: keep || '', mixed: learn.mixed || null, dated: !!day });
  }
  /** The setup with what a file taught it (only after its report is closed). */
  function taught(set, learn) {
    var s = JSON.parse(JSON.stringify(set)); ['mark', 'order', 'empty', 'twice', 'straight', 'unit'].forEach(function (k) { if (learn[k]) s[k] = learn[k]; }); if (learn.cur && !s.cur) s.cur = learn.cur; s.fill = Object.assign(s.fill || {}, learn.fill); Object.keys(learn.state || {}).forEach(function (k) { s.state = s.state || {}; s.state[k] = Object.assign(s.state[k] || {}, learn.state[k]); }); s.apart = Object.assign(s.apart || {}, learn.apart);
    s.cols.forEach(function (c) { var n = (learn.renamed || {})[c.key]; if (n) { c.was = [c.key].concat(c.was || []).filter(function (k, i, l) { return k !== n.key && l.indexOf(k) === i; }); c.key = n.key; c.name = n.name; } }); (learn.added || []).forEach(function (c) { if (!s.cols.some(function (x) { return x.key === c.key; })) s.cols.push(c); }); s.alias = s.alias || []; (learn.alias || []).forEach(function (m, i) { s.alias[i] = Object.assign(s.alias[i] || {}, m); }); return s;
  }
  var api = { K: K, int: int, headOf: headOf, columns: columns, read: read, taught: taught, shown: shown, full: full, alike: alike, key: key }; root.ReportTable = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
