/* The year as an Excel file that goes on working after it is saved: every figure is a formula over the first sheet, so a new salary, a new cost in a spare
   row or the balance the person really had recalculates the rest. Made on the person's own device, no library. Pure: takes the budget and gives bytes. */
(function (root) {
  'use strict';
  var E = root.BudgetEngine, MONTHS = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  var esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var col = function (n) { return String.fromCharCode(64 + n); };
  // cell styles, in the order of <cellXfs> below
  var S = { plain: 0, title: 1, sub: 2, head: 3, text: 4, typed: 5, typedText: 6, typedRate: 7, typedMonth: 8, money: 9, strong: 10, month: 11, note: 12 };
  function Sheet(name, widths) { this.name = name; this.widths = widths; this.rows = {}; this.extra = ''; this.rules = ''; this.merges = []; this.tall = {}; }
  Sheet.prototype.put = function (c, r, v, s) { (this.rows[r] = this.rows[r] || {})[c] = { v: v, s: s || 0 }; return this; };
  /** A formula with the value it has now, so a reader that does not calculate (a phone's preview) shows the right figure too. */
  Sheet.prototype.calc = function (c, r, f, v, s, array) { (this.rows[r] = this.rows[r] || {})[c] = { f: f, v: v, s: s || 0, array: array }; return this; };
  Sheet.prototype.xml = function (rtl, freeze) {
    var rows = this.rows, tall = this.tall, body = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; }).map(function (r) {
      return '<row r="' + r + '"' + (tall[r] ? ' ht="36" customHeight="1"' : '') + '>' + Object.keys(rows[r]).map(Number).sort(function (a, b) { return a - b; }).map(function (c) {
        var x = rows[r][c], at = col(c) + r, text = typeof x.v === 'string', open = '<c r="' + at + '" s="' + x.s + '"';
        if (x.f !== undefined) return open + (text ? ' t="str"' : '') + '><f' + (x.array ? ' t="array" ref="' + at + '"' : '') + '>' + esc(x.f) + '</f><v>' + esc(x.v) + '</v></c>';
        return x.v === null || x.v === undefined || x.v === '' ? open + '/>' : text ? open + ' t="inlineStr"><is><t xml:space="preserve">' + esc(x.v) + '</t></is></c>' : open + '><v>' + x.v + '</v></c>';
      }).join('') + '</row>';
    }).join('');
    return XML + '<worksheet xmlns="' + M + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"' + (rtl ? ' rightToLeft="1"' : '') + ' workbookViewId="0">' + (freeze ? '<pane ySplit="' + freeze + '" topLeftCell="A' + (freeze + 1) + '" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>' +
      this.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + body + '</sheetData>' + (this.merges.length ? '<mergeCells count="' + this.merges.length + '">' + this.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') + this.rules + this.extra + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  };
  var M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function styles(ar) {
    var font = function (x) { return '<font>' + (x.b ? '<b/>' : '') + '<sz val="' + (x.sz || 11) + '"/><color rgb="FF' + (x.c || '1B2430') + '"/><name val="Arial"/></font>'; }, fill = function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/><bgColor indexed="64"/></patternFill></fill>'; };
    var line = '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD3DCE7"/></bottom><diagonal/></border>';
    var xf = function (num, f, l, b, al) { return '<xf numFmtId="' + num + '" fontId="' + f + '" fillId="' + l + '" borderId="' + b + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" readingOrder="' + (ar ? 2 : 1) + '"' + (al || '') + '/></xf>'; };
    return XML + '<styleSheet xmlns="' + M + '"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]\\-#,##0.00"/><numFmt numFmtId="165" formatCode="0.00&quot;%&quot;"/><numFmt numFmtId="166" formatCode="0"/></numFmts>' +
      '<fonts count="6">' + font({}) + font({ b: 1, sz: 18, c: '123A63' }) + font({ c: '526175' }) + font({ b: 1, c: 'FFFFFF' }) + font({ c: '0B5CAD' }) + font({ b: 1 }) + '</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fill('123A63') + fill('FFF9E5') + fill('E9F7F5') + '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + line + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13">' +
      xf(0, 0, 0, 0) + xf(0, 1, 0, 0) + xf(0, 2, 0, 0, ' wrapText="1"') + xf(0, 3, 2, 0, ' wrapText="1"') + xf(0, 0, 0, 1) + xf(164, 4, 3, 1) + xf(0, 4, 3, 1) + xf(165, 4, 3, 1) + xf(166, 4, 3, 1, ' horizontal="center"') + xf(164, 0, 0, 1) + xf(164, 5, 4, 1) + xf(0, 5, 0, 1) + xf(0, 2, 0, 0, ' wrapText="1"') +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><font><b/><color rgb="FF9C0B2E"/></font><fill><patternFill><bgColor rgb="FFFFD9E0"/></patternFill></fill></dxf></dxfs></styleSheet>';
  }

  /** o = {b, year (of the first month), lang, word(id) → name, extra (a month, on the debts), note} */
  function book(o) {
    var b = o.b, ar = o.lang !== 'en', L = function (a, e) { return ar ? a : e; }, r = E.run(b), floor = b.floor || 0, names = {}, name = function (x) { return x.name || o.word(x.id); }, mon = MONTHS[ar ? 'ar' : 'en'];
    var FLAT = L('الفائدة هنا على الباقي من الدين. إن كان قرضك بفائدة ثابتة على أصل المبلغ فسيختلف الرقم عن كشف البنك.', 'Interest here is on what is still owed. If your loan charges a flat rate on the original amount, the figure will differ from the bank’s statement.');
    var IN = L('ميزانيتي', 'My budget'), YR = L('السنة', 'The year'), DB = L('الديون', 'Debts'), FU = L('المتابعة', 'Follow-up'), q = function (s) { return "'" + s + "'!"; };
    /* ---- 1. what the person fills in ---- */
    var A = new Sheet(IN, [34, 16, 16, 16]), at = 1, months = [];
    A.put(1, at, L('ميزانية حياتك', 'Life Budget'), S.title); at++;
    A.put(1, at, L('غيّر الخانات الصفراء فقط، وكل الأوراق الأخرى تُحسب من جديد. المبالغ بالريال.', 'Change the yellow cells only; every other sheet is worked out again. Amounts are in riyals.'), S.sub); A.merges.push('A2:D2'); at++;
    if (o.note) { A.put(1, at, o.note, S.strong); A.merges.push('A' + at + ':D' + at); } at++;
    var one = function (key, label, v, s) { A.put(1, at, label, S.text).put(2, at, v, s); names[key] = q(IN) + '$B$' + at; at++; };
    one('StartMonth', L('أول شهر في الحساب (رقمه)', 'First month counted (its number)'), b.start, S.typedMonth); months.push('B' + (at - 1)); one('StartYear', L('سنته', 'Its year'), o.year, S.typedMonth); one('Savings', L('رصيدك قبل راتب هذا الشهر', 'Your balance before that month’s salary'), b.savings, S.typed); one('LeastBalance', L('أقل رصيد تريد أن يبقى معك', 'The least you want to be left with'), floor, S.typed);
    var list = function (key, title, rows, heads, spare) { // heads: what each column after the name holds
      at++; A.put(1, at, title, S.head); heads.forEach(function (h, i) { A.put(i + 2, at, h[0], S.head); }); var from = at + 1, size = spare ? rows.length + spare : Math.max(rows.length + 3, 4);
      for (var i = 0; i < size; i++) { at++; var x = rows[i]; A.put(1, at, x ? name(x) : '', S.typedText); heads.forEach(function (h, k) { A.put(k + 2, at, x ? h[1](x) : '', h[2]); if (h[2] === S.typedMonth) months.push(col(k + 2) + at); }); }
      heads.forEach(function (h, k) { names[key + (h[3] || '')] = q(IN) + '$' + col(k + 2) + '$' + from + ':$' + col(k + 2) + '$' + at; }); at++; return { from: from, size: size };
    };
    var sum = L('المبلغ', 'Amount'), amt = [sum, function (x) { return x.amount; }, S.typed, 'Amount'], when = [L('رقم الشهر', 'Month number'), function (x) { return x.month; }, S.typedMonth, 'Month'];
    list('Income', L('الدخل كل شهر', 'Income every month'), [{ name: L('الراتب', 'Salary'), amount: b.income }], [amt]);
    list('Extra', L('دخل يأتي في شهر واحد', 'Money that comes in one month'), b.plus || [], [amt, when]);
    list('Fixed', L('ثابت كل شهر', 'Fixed every month'), b.fixed, [amt]);
    list('Living', L('معيشة كل شهر', 'Living costs every month'), b.spend, [amt]);
    list('Yearly', L('مصروف كبير في شهر واحد', 'Big costs in one month'), b.once, [amt, when]);
    var debt = list('Debt', L('الأقساط والديون', 'Instalments and debts'), b.debts, [[L('الباقي من الدين', 'Still owed'), function (d) { return d.balance; }, S.typed, 'Balance'], [L('الفائدة سنوياً %', 'Interest a year %'), function (d) { return E.r2(d.rate * 100); }, S.typedRate, 'Rate'], [L('القسط الشهري', 'Monthly instalment'), function (d) { return d.pay; }, S.typed, 'Pay']], 1);
    A.tall[at] = 1; A.put(1, at, FLAT, S.sub); A.merges.push('A' + at + ':D' + at);
    A.extra = '<dataValidations count="1"><dataValidation type="whole" allowBlank="1" showErrorMessage="1" errorTitle="' + L('رقم الشهر', 'Month number') + '" error="' + L('اكتب رقماً من 1 إلى 12', 'Type a number from 1 to 12') + '" sqref="' + months.join(' ') + '"><formula1>1</formula1><formula2>12</formula2></dataValidation></dataValidations>';

    /* ---- 3. the debts, one block each (made first: the year reads its payments) ---- */
    var D = new Sheet(DB, [22, 16, 16, 16, 16]), row = 1, pays = [], c = function (n) { return names[n].replace(/:.*/, ''); };
    D.put(1, row, L('الديون شهراً بشهر', 'Debts, month by month'), S.title); row++;
    D.tall[row] = 1; D.put(1, row, FLAT, S.sub); D.merges.push('A2:E2'); row += 2;
    if (b.debts.length) {
      var as = E.payoff(b, 0, 'as_is'), av = E.payoff(b, o.extra || 0, 'avalanche'), sn = E.payoff(b, o.extra || 0, 'snowball'), never = L('لا تنتهي', 'Never');
      D.put(1, row, L('متى تنتهي؟ (محسوبة يوم التصدير)', 'When are they gone? (as of the export)'), S.head).put(2, row, L('عدد الأشهر', 'Months'), S.head).put(3, row, L('كل الفوائد', 'All the interest'), S.head); row++;
      [[L('كما هي', 'As they are'), as]].concat(o.extra > 0 ? [[L('مع ' + o.extra + ' شهرياً، الأغلى أولاً', 'With ' + o.extra + ' a month, dearest first'), av], [L('مع ' + o.extra + ' شهرياً، الأصغر أولاً', 'With ' + o.extra + ' a month, smallest first'), sn]] : []).forEach(function (x) { D.put(1, row, x[0], S.text).put(2, row, x[1].months === null ? never : x[1].months, S.text).put(3, row, x[1].interest === null ? '' : x[1].interest, S.money); row++; });
      row++;
    }
    var label = function (i) { return { f: 'INDEX({' + mon.map(function (m) { return '"' + m + '"'; }).join(',') + '},MOD(StartMonth+' + (i - 2) + ',12)+1)&" "&(StartYear+INT((StartMonth+' + (i - 2) + ')/12))', v: mon[(b.start + i - 2) % 12] + ' ' + (o.year + Math.floor((b.start + i - 2) / 12)) }; };
    for (var d = 0; d < debt.size; d++) {
      var src = debt.from + d, x = b.debts[d];
      D.calc(1, row, 'IF(' + q(IN) + 'A' + src + '="","' + L('سطر فارغ', 'Spare row') + '",' + q(IN) + 'A' + src + ')', x ? name(x) : L('سطر فارغ', 'Spare row'), S.head);
      [L('الباقي أول الشهر', 'Owed at the start'), L('الفائدة', 'Interest'), L('المدفوع', 'Paid'), L('الباقي آخر الشهر', 'Owed at the end')].forEach(function (h, i) { D.put(i + 2, row, h, S.head); });
      pays.push([]);
      for (var i = 1; i <= 12; i++) { row++; var e = x ? r.months[i - 1].each[d] : { start: 0, interest: 0, pay: 0, end: 0 }, l = label(i);
        D.calc(1, row, l.f, l.v, S.month).calc(2, row, i === 1 ? 'N(' + q(IN) + 'B' + src + ')' : 'E' + (row - 1), e.start, S.money).calc(3, row, 'ROUND(B' + row + '*N(' + q(IN) + 'C' + src + ')/1200,2)', e.interest, S.money).calc(4, row, 'MIN(N(' + q(IN) + 'D' + src + '),ROUND(B' + row + '+C' + row + ',2))', e.pay, S.money).calc(5, row, 'ROUND(B' + row + '+C' + row + '-D' + row + ',2)', e.end, S.money); pays[d].push(q(DB) + 'D' + row); }
      row += 2;
    }

    /* ---- 2. the year ---- */
    // a living cost under zero is no answer: the words say so
    var none = L('لا يكفي أي مبلغ', 'No amount is enough'), down2 = function (x) { return 'IF(ROUND(' + x + ',6)<0,"' + none + '",ROUNDDOWN(ROUND(' + x + ',6),2))'; };
    var Y = new Sheet(YR, [34, 14, 14, 14, 14, 14, 14, 14, 15]), H = 9, first = H + 1, last = H + 12, rng = function (k) { return k + first + ':' + k + last; }, cum = 0, worst = -Infinity;
    Y.put(1, 1, L('سنتك شهراً بشهر', 'Your year, month by month'), S.title);
    var facts = [[L('أدنى رصيد في السنة', 'Lowest balance of the year'), 'MIN(' + rng('I') + ')', r.low.balance, false], [L('في شهر', 'In'), 'INDEX(' + rng('A') + ',MATCH(MIN(' + rng('I') + '),' + rng('I') + ',0))', label(r.months.indexOf(r.low) + 1).v, false],
      [L('وفّر إضافةً كل شهر من الآن', 'Set aside extra each month from now'), 'MAX(0,ROUNDUP(ROUND(MAX((LeastBalance-' + rng('I') + ')/' + rng('K') + '),6),2))', 0, true], [L('أقصى معيشة شهرية بلا شهر أحمر', 'Most living cost with no red month'), down2('SUM(LivingAmount)-MAX((LeastBalance-' + rng('I') + ')/' + rng('K') + ')'), 0, true], [L('أي في اليوم', 'That is, a day'), 'ROUNDDOWN(N(B6)*12/365,2)', 0, false]];
    r.months.forEach(function (m, i) { worst = Math.max(worst, (floor - m.balance) / (i + 1)); });
    var clean = function (v) { return Math.round(v * 1e6) / 1e6; }, up = function (v) { return Math.ceil(Math.round(clean(v) * 1e6) / 1e4) / 100; }, down = function (v) { return Math.floor(Math.round(clean(v) * 1e6) / 1e4) / 100; };
    facts[2][2] = Math.max(0, up(worst)); facts[3][2] = clean(r.spend - worst) < 0 ? none : down(r.spend - worst); facts[4][2] = down((facts[3][2] === none ? 0 : facts[3][2]) * 12 / 365);
    facts.forEach(function (f, i) { Y.put(1, i + 3, f[0], S.text).calc(2, i + 3, f[1], f[2], S.strong, f[3]); });
    [L('الشهر', 'Month'), L('الدخل', 'Income'), L('دخل إضافي', 'Extra income'), L('الثابت', 'Fixed'), L('الأقساط', 'Instalments'), L('المعيشة', 'Living'), L('مصروف كبير', 'Big costs'), L('زاد أو نقص', 'Up or down'), L('الرصيد آخر الشهر', 'Balance at the end')].forEach(function (h, i) { Y.put(i + 1, H, h, S.head); });
    Y.put(11, H, L('رقم', 'No.'), S.sub).put(12, H, L('ما قبل المعيشة', 'Before living costs'), S.sub);
    var t = function (l) { return E.r2(l.reduce(function (a, z) { return a + z.amount; }, 0)); };
    r.months.forEach(function (m, i) {
      var w = first + i, l = label(i + 1), num = 'MOD(StartMonth+' + (i - 1) + ',12)+1'; cum = E.r2(cum + m.net + r.spend);
      Y.calc(1, w, l.f, l.v, S.month).calc(2, w, 'SUM(IncomeAmount)', b.income, S.money).calc(3, w, 'SUMIF(ExtraMonth,' + num + ',ExtraAmount)', t(m.plus), S.money).calc(4, w, 'SUM(FixedAmount)', r.fixed, S.money).calc(5, w, pays.map(function (p) { return p[i]; }).join('+'), m.debts, S.money).calc(6, w, 'SUM(LivingAmount)', r.spend, S.money).calc(7, w, 'SUMIF(YearlyMonth,' + num + ',YearlyAmount)', t(m.once), S.money)
        .calc(8, w, 'ROUND(B' + w + '+C' + w + '-D' + w + '-E' + w + '-F' + w + '-G' + w + ',2)', m.net, S.money).calc(9, w, 'ROUND(' + (i ? 'I' + (w - 1) : 'Savings') + '+H' + w + ',2)', m.balance, S.strong).put(11, w, i + 1, S.sub).calc(12, w, 'ROUND(' + (i ? 'L' + (w - 1) + '+' : '') + 'H' + w + '+F' + w + ',2)', cum, S.sub);
    });
    Y.widths.push(3, 6, 16); Y.rules = '<conditionalFormatting sqref="' + rng('I') + '"><cfRule type="expression" dxfId="0" priority="1"><formula>I' + first + '&lt;LeastBalance</formula></cfRule></conditionalFormatting>';
    Y.put(1, last + 2, L('الشهر الأحمر هو الذي ينزل فيه رصيدك تحت أقل رصيد كتبته. هذا حساب لأرقامك أنت، وليس نصيحة مالية.', 'A red month is one where your balance falls under the least you set. This is arithmetic on your own figures, not financial advice.'), S.note); Y.merges.push('A' + (last + 2) + ':I' + (last + 2));

    /* ---- 4. month after month: the balance the person really had ---- */
    var F = new Sheet(FU, [20, 18, 18, 18, 26]), h = 5;
    F.put(1, 1, L('المتابعة', 'Follow-up'), S.title).put(1, 2, L('آخر كل شهر اكتب رصيدك الفعلي في الخانة الصفراء. العمود الأخير يقول كم تصرف على المعيشة في كل شهر بعده حتى لا ينزل أي شهر تحت أقل رصيد.', 'At the end of each month type your real balance in the yellow cell. The last column says how much to spend on living in each month after it so that no month falls under your least.'), S.sub); F.merges.push('A2:E3');
    [L('الشهر', 'Month'), L('المتوقع آخره', 'Expected at its end'), L('رصيدك الفعلي', 'Your real balance'), L('الفرق', 'Difference'), L('معيشة كل شهر بعده', 'Living, each month after it')].forEach(function (x, i) { F.put(i + 1, h, x, S.head); });
    for (var n = 1; n <= 12; n++) { var f = h + n, y = H + n, z = label(n); F.calc(1, f, z.f, z.v, S.month).calc(2, f, q(YR) + 'I' + y, r.months[n - 1].balance, S.money).put(3, f, '', S.typed).calc(4, f, 'IF(C' + f + '="","",ROUND(C' + f + '-B' + f + ',2))', '', S.money);
      if (n < 12) { var rest = function (k) { return q(YR) + '$' + k + '$' + (y + 1) + ':$' + k + '$' + last; }; F.calc(5, f, 'IF(C' + f + '="","",' + down2('MIN((C' + f + '-LeastBalance+' + rest('L') + '-' + q(YR) + 'L' + y + ')/(' + rest('K') + '-' + q(YR) + 'K' + y + '))') + ')', '', S.strong, true); } else F.put(5, f, '', S.money); }

    var sheets = [A, Y, D, F], T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', P = 'http://schemas.openxmlformats.org/package/2006/', files = [];
    files.push(['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + T + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + T + 'styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + T + 'worksheet+xml"/>'; }).join('') + '</Types>']);
    files.push(['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
    files.push(['xl/_rels/workbook.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rStyle" Type="' + R + '/styles" Target="styles.xml"/></Relationships>']);
    files.push(['xl/workbook.xml', XML + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><bookViews><workbookView activeTab="1"/></bookViews><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><definedNames>' + Object.keys(names).sort().map(function (k) { return '<definedName name="' + k + '">' + esc(names[k]) + '</definedName>'; }).join('') + '</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>']);
    files.push(['xl/styles.xml', styles(ar)]);
    sheets.forEach(function (s, i) { files.push(['xl/worksheets/sheet' + (i + 1) + '.xml', s.xml(ar, i === 1 ? H : i === 3 ? h : 0)]); });
    return zip(files);
  }

  /* ---------- a zip with nothing squeezed: small files, and the same bytes every time (as in exam-builder/paper.js) ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { var u = unescape(encodeURIComponent(s)), b = new Uint8Array(u.length); for (var i = 0; i < u.length; i++) b[i] = u.charCodeAt(i); return b; }
  function zip(files) {
    var out = [], dir = [], at = 0, n16 = function (v) { return [v & 255, v >>> 8 & 255]; }, n32 = function (v) { return [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255]; };
    var put = function (list, b) { list.push(b); return b.length; };
    files.forEach(function (f) { var name = utf8(f[0]), data = utf8(f[1]), mid = [].concat(n16(20), n16(0x800), n16(0), n16(0), n16(0x21), n32(crc(data)), n32(data.length), n32(data.length), n16(name.length), n16(0)), start = at;
      at += put(out, [0x50, 0x4B, 3, 4].concat(mid)); at += put(out, name); at += put(out, data);
      put(dir, [0x50, 0x4B, 1, 2].concat(n16(20), mid, n16(0), n16(0), n16(0), n32(0), n32(start))); put(dir, name); });
    var size = dir.reduce(function (a, b) { return a + b.length; }, 0); dir.push([0x50, 0x4B, 5, 6].concat(n16(0), n16(0), n16(files.length), n16(files.length), n32(size), n32(at), n16(0)));
    var all = out.concat(dir), bytes = new Uint8Array(all.reduce(function (a, b) { return a + b.length; }, 0)), p = 0; all.forEach(function (b) { bytes.set(b, p); p += b.length; }); return bytes;
  }
  var api = { book: book, MONTHS: MONTHS };
  root.BudgetSheet = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
