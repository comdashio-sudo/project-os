/* The study as a Word document the owner can go on editing: cover, summary, the verdict and its conditions, assumptions with where each figure came from,
   three years, the first year, what-ifs, limits, risks. Real headings and tables, right to left in Arabic, the cash line as a Word chart. Made on the
   person's own device, no library. Pure: takes blocks of words and figures (app.js writes them) and gives bytes. */
(function (root) {
  'use strict';
  var O = root.FeasOffice, esc = O.esc, XML = O.XML, R = O.R + '/', P = O.P, ACC = '123A63', LRM = '\u200E', RLM = '\u200F';
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="' + O.R + '" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';

  /** o = {lang, note, blocks: [{t: 'title'|'sub'|'h1'|'h2'|'p'|'li'|'small'|'box'|'break'|'table'|'chart', …}]} → bytes of a .docx */
  function word(o) {
    var ar = o.lang !== 'en', bidi = ar ? '<w:bidi/>' : '', W = 9900;
    var font = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    var run = function (t, st, right) { return '<w:r><w:rPr>' + font + (st.b ? '<w:b/><w:bCs/>' : '') + (st.color ? '<w:color w:val="' + st.color + '"/>' : '') + (st.sz ? '<w:sz w:val="' + st.sz + '"/><w:szCs w:val="' + st.sz + '"/>' : '') + (right ? '<w:rtl/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    // Latin words and figures keep their own direction inside an Arabic line (a mark holds a minus on the figure's left, and marks hold a comma between two Latin words, or the two swap places); Arabic words keep theirs inside an English one
    var text = function (s, st) {
      s = String(s).replace(/[\u2066-\u2069]/g, ''); st = st || {};
      return ar ? s.split(/((?:[−-]?[0-9]|[A-Za-z])(?:[0-9A-Za-z+@._%#&'\/,:\-]*[0-9A-Za-z+%#])?(?: +[0-9A-Za-z](?:[0-9A-Za-z+@._%#&'\/,:\-]*[0-9A-Za-z+%#])?)*)/).filter(Boolean).map(function (p) { return /^[−-]?[0-9A-Za-z]/.test(p) ? run((/^[−-]/.test(p) ? LRM : '') + p, st, false) : run(/[،؛•|·]/.test(p) && !/[\u0621-\u064A]/.test(p) ? RLM + p + RLM : p, st, true); }).join('') : s.split(/([\u0600-\u06FF][\u0600-\u06FF\s]*)/).filter(Boolean).map(function (p) { return run(p, st, /[\u0600-\u06FF]/.test(p)); }).join('');
    };
    var para = function (inner, style, more) { return '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (more || '') + '</w:pPr>' + inner + '</w:p>'; };
    // w:pPr keeps its children in the schema's order: keepNext, pageBreakBefore, shd, bidi, spacing, jc
    var flow = function (pre, post) { return (pre || '') + bidi + (post || ''); };
    var cell = function (inner, w, fill) { return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + inner + '</w:tc>'; };
    var TONE = { good: ['D5F5F0', '0B6B5E'], warn: ['FFEFC7', '8A5A00'], bad: ['FFD9E0', '9C0B2E'] }, charts = [];
    function table(b) {
      var n = b.head.length, sum = b.widths ? b.widths.reduce(function (x, y) { return x + y; }, 0) : 0, wd = b.head.map(function (_, i) { return Math.floor(W * (b.widths ? b.widths[i] / sum : i ? 1 / (n + 1) : 2 / (n + 1))); }), sz = b.small ? 15 : 20;
      var row = function (cells, head, strong) { return '<w:tr><w:trPr><w:cantSplit/>' + (b.tall && !head ? '<w:trHeight w:val="' + b.tall + '"/>' : '') + (head ? '<w:tblHeader/>' : '') + '</w:trPr>' + cells.map(function (c, i) {
        var tone = c && c.tone ? TONE[c.tone] : null, v = c && c.v !== undefined ? c.v : c, st = { sz: sz, b: head || strong || Boolean(tone), color: head ? 'FFFFFF' : tone ? tone[1] : /^[\u2066]?−/.test(String(v)) ? '9C0B2E' : null };
        return cell(para(text(v, st), null, flow('', '<w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/>' + (i && !(b.words && b.words.indexOf(i) >= 0) ? '<w:jc w:val="end"/>' : ''))), wd[i], head ? ACC : tone ? tone[0] : strong ? 'E9F7F5' : null); }).join('') + '</w:tr>'; };
      return '<w:tbl><w:tblPr>' + (ar ? '<w:bidiVisual/>' : '') + '<w:tblW w:w="' + W + '" w:type="dxa"/><w:tblBorders><w:bottom w:val="single" w:sz="4" w:space="0" w:color="D3DCE7"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D3DCE7"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="' + (b.small ? 50 : 90) + '" w:type="dxa"/><w:right w:w="' + (b.small ? 50 : 90) + '" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + wd.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join('') + '</w:tblGrid>' + row(b.head, true) + b.rows.map(function (r, i) { return row(r, false, (b.strong || []).indexOf(i) >= 0); }).join('') + '</w:tbl>' + para('', null, '<w:spacing w:before="0" w:after="60" w:line="120" w:lineRule="auto"/>');
    }
    function chart(b) {
      charts.push(b.xml); var n = charts.length, C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
      return para('<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="6286500" cy="2700000"/><wp:docPr id="' + n + '" name="Chart ' + n + '" descr="' + esc(b.words) + '"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="' + C + '"><c:chart xmlns:c="' + C + '" r:id="rChart' + n + '"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', null, '<w:spacing w:before="60" w:after="120"/>');
    }
    var body = o.blocks.map(function (b) {
      switch (b.t) {
        case 'title': return para(text(b.v, { color: ACC }), 'Title', flow());
        case 'sub': return para(text(b.v, { color: '3A4A5E' }), 'Subtitle', flow());
        case 'h1': return para(text(b.v), 'Heading1', flow(b.page ? '<w:pageBreakBefore/>' : ''));
        case 'h2': return para(text(b.v), 'Heading2', flow());
        case 'li': return para((b.lead ? text(b.lead + ' ', { b: true }) : '') + text(b.v), 'ListBullet', flow());
        case 'small': return para(text(b.v, { sz: 18, color: '526175' }), null, flow());
        case 'box': return para(text(b.v, { b: true, sz: 26, color: TONE[b.tone][1] }), null, flow('<w:shd w:val="clear" w:color="auto" w:fill="' + TONE[b.tone][0] + '"/>', '<w:spacing w:before="120" w:after="120"/>'));
        case 'table': return table(b);
        case 'chart': return chart(b);
        case 'bars': return ''; // a picture of the table beside it, on the printed page only
        default: return para((b.lead ? text(b.lead + ' ', { b: true }) : '') + text(b.v), null, flow());
      }
    }).join('');
    var size = function (n) { return '<w:sz w:val="' + n + '"/><w:szCs w:val="' + n + '"/>'; }, sp = function (b, a) { return '<w:spacing w:before="' + b + '" w:after="' + a + '"/>'; };
    var style = function (id, name, p, r) { return '<w:style w:type="paragraph" ' + (id === 'Normal' ? 'w:default="1" ' : '') + 'w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>') + '<w:qFormat/><w:pPr>' + p + '</w:pPr><w:rPr>' + r + '</w:rPr></w:style>'; };
    var files = [], C = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', part = function (path, type) { return '<Override PartName="' + path + '" ContentType="' + type + '"/>'; }, rel = function (id, type, target) { return '<Relationship Id="' + id + '" Type="' + R + type + '" Target="' + target + '"/>'; };
    files.push(['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + part('/word/document.xml', C + 'document.main+xml') + part('/word/styles.xml', C + 'styles+xml') + part('/word/numbering.xml', C + 'numbering+xml') + part('/word/footer1.xml', C + 'footer+xml') + (o.note ? part('/word/header1.xml', C + 'header+xml') : '') + charts.map(function (_, i) { return part('/word/charts/chart' + (i + 1) + '.xml', 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml'); }).join('') + '</Types>']);
    files.push(['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships">' + rel('rId1', 'officeDocument', 'word/document.xml') + '</Relationships>']);
    files.push(['word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships">' + rel('rStyle', 'styles', 'styles.xml') + rel('rNum', 'numbering', 'numbering.xml') + rel('rFoot', 'footer', 'footer1.xml') + (o.note ? rel('rHead', 'header', 'header1.xml') : '') + charts.map(function (_, i) { return rel('rChart' + (i + 1), 'chart', 'charts/chart' + (i + 1) + '.xml'); }).join('') + '</Relationships>']);
    files.push(['word/styles.xml', XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + font + size(22) + '<w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' + style('Normal', 'Normal', '', '') + style('Title', 'Title', sp(0, 40), '<w:b/><w:bCs/>' + size(44)) + style('Subtitle', 'Subtitle', sp(0, 60), size(24)) +
      style('Heading1', 'heading 1', '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="2ED3C6"/></w:pBdr>' + sp(260, 100) + '<w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:color w:val="' + ACC + '"/>' + size(30)) + style('Heading2', 'heading 2', '<w:keepNext/>' + sp(160, 60) + '<w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/>' + size(24)) + style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr>' + sp(0, 50), '') + '</w:styles>']);
    files.push(['word/numbering.xml', XML + '<w:numbering ' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="260"/></w:pPr><w:rPr>' + font + '</w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>']);
    if (o.note) files.push(['word/header1.xml', XML + '<w:hdr ' + NS + '>' + para(text(o.note, { b: true, color: 'B45309', sz: 22 }), null, bidi) + '</w:hdr>']);
    var field = function (code) { return '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ' + code + ' </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'; };
    files.push(['word/footer1.xml', XML + '<w:ftr ' + NS + '>' + para(text(o.foot + '  ', { sz: 16, color: '526175' }) + field('PAGE'), null, bidi) + '</w:ftr>']);
    charts.forEach(function (x, i) { files.push(['word/charts/chart' + (i + 1) + '.xml', x]); });
    files.push(['word/document.xml', XML + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr>' + (o.note ? '<w:headerReference w:type="default" r:id="rHead"/>' : '') + '<w:footerReference w:type="default" r:id="rFoot"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1003" w:bottom="907" w:left="1003" w:header="454" w:footer="454" w:gutter="0"/>' + bidi + '</w:sectPr></w:body></w:document>']);
    return O.zip(files);
  }
  root.FeasStudy = { word: word }; if (typeof module !== 'undefined' && module.exports) module.exports = root.FeasStudy;
})(typeof window !== 'undefined' ? window : globalThis);
