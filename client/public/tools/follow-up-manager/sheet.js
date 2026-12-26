/* The record as an Excel file: every customer, every movement in and out, and each month worked out by formulas over the movements, so a line added there
   counts at once. Made on the person's own device, no library. Pure: takes the record and gives bytes. */
(function (root) {
  'use strict';
  var E = root.FollowEngine;
  var esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var col = function (n) { return String.fromCharCode(64 + n); };
  // cell styles, in the order of <cellXfs> below
  var S = { plain: 0, title: 1, sub: 2, head: 3, text: 4, typed: 5, typedText: 6, day: 7, count: 8, money: 9, strong: 10, bold: 11, note: 12, total: 13 };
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
    return XML + '<styleSheet xmlns="' + M + '"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]\\-#,##0.00"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="166" formatCode="0"/></numFmts>' +
      '<fonts count="6">' + font({}) + font({ b: 1, sz: 18, c: '123A63' }) + font({ c: '526175' }) + font({ b: 1, c: 'FFFFFF' }) + font({ c: '0B5CAD' }) + font({ b: 1 }) + '</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fill('123A63') + fill('FFF9E5') + fill('E9F7F5') + '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + line + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">' +
      xf(0, 0, 0, 0) + xf(0, 1, 0, 0) + xf(0, 2, 0, 0, ' wrapText="1"') + xf(0, 3, 2, 0, ' wrapText="1"') + xf(0, 0, 0, 1) + xf(164, 4, 3, 1) + xf(0, 4, 3, 1) + xf(165, 0, 0, 1, ' horizontal="center"') + xf(166, 0, 0, 1, ' horizontal="center"') + xf(164, 0, 0, 1) + xf(164, 5, 4, 1) + xf(0, 5, 0, 1) + xf(0, 2, 0, 0, ' wrapText="1"') + xf(166, 5, 4, 1, ' horizontal="center"') +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><font><b/><color rgb="FF9C0B2E"/></font><fill><patternFill><bgColor rgb="FFFFD9E0"/></patternFill></fill></dxf></dxfs></styleSheet>';
  }

  /** o = {led, day, lang, state(x) → words, kind(k) → words, why(w) → words, note} */
  function book(o) {
    var led = o.led, ar = o.lang !== 'en', L = function (a, e) { return ar ? a : e; }, CU = L('العملاء', 'Customers'), MV = L('الحركة', 'Movements'), MO = L('الأشهر', 'Months'), at = function (d) { return d ? Math.round(Date.parse(d + 'T00:00:00Z') / 864e5) + 25569 : ''; }, name = {};
    led.people.forEach(function (p) { name[p.id] = p.name; });
    var top = function (s, title, sub, cols) { s.put(1, 1, title, S.title).put(1, 2, sub, S.sub); s.merges.push('A2:' + col(cols) + '2'); s.tall[2] = 1; if (o.note) { s.put(1, 3, o.note, S.note); s.merges.push('A3:' + col(cols) + '3'); } }, H = 4;
    /* ---- 1. the months ---- */
    var flows = E.flows(led), last = H + Math.max(flows.length, 1) + 200, ref = function (c) { return "'" + MV + "'!$" + c + '$' + (H + 1) + ':$' + c + '$' + last; }, KIND = ['asked', 'brought', 'reopen', 'sold', 'lost', 'stop'], months = E.months(led, o.day);
    var M1 = new Sheet(MO, [12, 19, 11, 20, 11, 11, 18, 15, 19, 16, 13, 11]);
    top(M1, L('مدير المتابعة: الأشهر', 'Follow-up Manager: the months'), L('كل رقم هنا معادلة تعد أسطر ورقة «الحركة». أضف سطراً هناك فيتغير الشهر.', 'Every figure here is a formula counting the lines of “Movements”. Add a line there and the month changes.'), 12);
    [L('الشهر', 'Month'), L('مفتوحون أول الشهر', 'Open at the start'), L('سألوا', 'Asked')].concat([L('أُضيفوا من قائمة سابقة', 'Added from an older list'), L('عادوا', 'Came back'), L('اشتروا', 'Bought'), L('انتهوا بلا شراء', 'Ended, no sale'), L('طلبوا التوقف', 'Asked to stop'), L('مفتوحون آخر الشهر', 'Open at the end'), L('قيمة المبيعات', 'Sales'), L('راسلتهم', 'Written to'), L('ردّوا', 'Answered')]).forEach(function (h, i) { M1.put(i + 1, H, h, S.head); }); M1.tall[H] = 1;
    months.forEach(function (ym, i) {
      var r = H + 1 + i, m = E.ledger(led, ym), n = function (k) { return 'COUNTIFS(' + ref('A') + ',$A' + r + ',' + ref('D') + ',"' + o.kind(k) + '")'; }, c = 3; M1.put(1, r, ym, S.bold);
      if (i) M1.calc(2, r, 'I' + (r - 1), m.start, S.count); else M1.put(2, r, m.start, S.count);
      KIND.forEach(function (k) { M1.calc(c++, r, n(k), m[k].length, S.count); }); M1.calc(9, r, 'B' + r + '+C' + r + '+D' + r + '+E' + r + '-F' + r + '-G' + r + '-H' + r, m.end, S.total);
      M1.calc(10, r, 'SUMIFS(' + ref('E') + ',' + ref('A') + ',$A' + r + ',' + ref('D') + ',"' + o.kind('sold') + '")', m.amount, S.money); M1.put(11, r, m.wrote.length, S.count).put(12, r, m.back.length, S.count);
    });
    /* ---- 2. the movements ---- */
    var M2 = new Sheet(MV, [12, 14, 30, 24, 16, 24]); top(M2, L('الحركة', 'Movements'), L('كل من دخل القائمة وكل من خرج منها، سطر لكل حركة. الشهر يُكتب هكذا: 2027-01.', 'Everyone who came in and everyone who went out, a line each. A month is written like this: 2027-01.'), 6);
    [L('الشهر', 'Month'), L('اليوم', 'Day'), L('العميل', 'Customer'), L('ما حدث', 'What happened'), L('المبلغ', 'Amount'), L('السبب', 'Reason')].forEach(function (h, i) { M2.put(i + 1, H, h, S.head); });
    flows.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function (x, i) { var r = H + 1 + i; M2.put(1, r, x.d.slice(0, 7), S.text).put(2, r, at(x.d), S.day).put(3, r, name[x.id], S.text).put(4, r, o.kind(x.k), S.text).put(5, r, x.k === 'sold' ? x.amount : '', S.money).put(6, r, x.k === 'lost' ? o.why(x.why) : '', S.text); });
    /* ---- 3. the customers ---- */
    var C = new Sheet(CU, [30, 20, 28, 14, 14, 30, 14, 14]); top(C, CU, L('كما هم يوم ', 'As they stand on ') + o.day, 8);
    [L('العميل', 'Customer'), L('الجوال', 'Mobile'), L('سأل عن', 'Asked about'), L('القيمة', 'Value'), L('أول سؤال', 'First asked'), L('الحال', 'State'), L('المتابعة التالية', 'Next follow-up'), L('رسائل بلا رد', 'Messages unanswered')].forEach(function (h, i) { C.put(i + 1, H, h, S.head); }); C.tall[H] = 1;
    E.all(led, o.day).forEach(function (x, i) { var r = H + 1 + i, p = x.person; C.put(1, r, p.name, S.text).put(2, r, p.phone || '', S.text).put(3, r, p.about || '', S.text).put(4, r, p.value || '', S.money).put(5, r, at(p.first), S.day).put(6, r, o.state(x), S.text).put(7, r, x.next ? at(x.next.day) : '', S.day).put(8, r, x.state.done ? '' : x.state.tries, S.count); });

    var sheets = [M1, M2, C], T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', P = 'http://schemas.openxmlformats.org/package/2006/', files = [];
    files.push(['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + T + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + T + 'styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + T + 'worksheet+xml"/>'; }).join('') + '</Types>']);
    files.push(['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
    files.push(['xl/_rels/workbook.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rStyle" Type="' + R + '/styles" Target="styles.xml"/></Relationships>']);
    files.push(['xl/workbook.xml', XML + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>']);
    files.push(['xl/styles.xml', styles(ar)]);
    sheets.forEach(function (s, i) { files.push(['xl/worksheets/sheet' + (i + 1) + '.xml', s.xml(ar, H)]); });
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
  root.FollowSheet = { book: book }; if (typeof module !== 'undefined' && module.exports) module.exports = root.FollowSheet;
})(typeof window !== 'undefined' ? window : globalThis);
