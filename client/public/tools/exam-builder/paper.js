/* The exam as two Word files made on the teacher's own device: the pupils' papers, and the teacher's file (the key and what each wrong choice says). No
   library and nothing sent: a .docx is a zip of a few XML pages. Pure: takes the built versions and gives bytes, so the same exam always gives the same file. */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var LETTERS = { ar: 'أبجد', en: 'ABCD' }, VERSIONS = { ar: 'أبجدهو', en: 'ABCDEF' };
  /** Arabic-Indic digits, when the school writes them. */
  function digits(s, east) { return east ? String(s).replace(/(\d)\.(\d)/g, '$1٫$2').replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }).replace(/%/g, '٪') : String(s); }
  function versionName(i, total, lang) { return (lang === 'en' ? 'Version ' : 'النموذج ') + (total <= 6 ? VERSIONS[lang][i] : i + 1); }
  /** The question cut into words, numbers, fractions (3/4), mixed numbers (2_3/4) and powers (4^3), so each is written in its own direction and shape. */
  function parts(text) {
    return String(text).split(/(\d+_\d+\/\d+|\d+\/\d+|\d+\^\d+|\d+(?:\.\d+)?[%°]?)/).filter(function (p) { return p !== ''; }).map(function (p) {
      var f = p.match(/^(?:(\d+)_)?(\d+)\/(\d+)$/), e = p.match(/^(\d+)\^(\d+)$/); if (f) return f[1] ? { whole: f[1], top: f[2], low: f[3] } : { top: f[2], low: f[3] };
      return e ? { base: e[1], power: e[2] } : /^\d/.test(p) ? { number: p } : { words: p };
    });
  }
  /** Choices too long for four to a line go two by two. */
  function wide(choices) { return choices.some(function (c) { return c.length > 17; }); }

  var LRM = '\u200E', RLM = '\u200F'; // LRM keeps «40%» and a fraction in their written order inside an Arabic line, in every reader
  function doc(o) { // o = {lang, east}
    var ar = o.lang !== 'en', rtl = ar ? '<w:rtl/>' : '', bidi = ar ? '<w:bidi/>' : '', D = function (s) { return digits(s, ar && o.east); };
    var props = function (st, right) { return '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>' + (st.b ? '<w:b/><w:bCs/>' : '') + (st.color ? '<w:color w:val="' + st.color + '"/>' : '') + '<w:sz w:val="' + (st.sz || 26) + '"/><w:szCs w:val="' + (st.sz || 26) + '"/>' + (right ? rtl : '') + '</w:rPr>'; };
    var run = function (t, st, right) { return '<w:r>' + props(st, right) + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    // a fraction is written with a raised top and a lowered bottom: Word's own equations stay blank in phone previews and other readers, and a blank fraction is a wrong paper
    var lift = function (t, st, at) { return '<w:r>' + props(st, false).replace('<w:sz ', '<w:position w:val="' + at + '"/><w:sz ') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    /* Two fractions or two percents side by side in an Arabic line («3/5 ÷ 1/2»، «25%، 40%») are both left-to-right, and a reader takes the sign between them as left-to-right too: the pair
       swaps places, and another choice becomes the right one. A right-to-left mark on both sides holds each in its place in the line. */
    var turn = function (st) { return ar ? run(RLM, st, true) : ''; };
    var frac = function (f, st) { var z = st.sz || 26, s = { b: st.b, color: st.color, sz: Math.round(z * 0.82) }; return lift(LRM + D(f.top), s, Math.round(z * 0.36)) + run('\u2044', st, false) + lift(D(f.low) + LRM, s, -Math.round(z * 0.14)); };
    // what the teacher typed, a date, an exam number: nothing in it is a fraction, and its figures keep their order
    var plain = function (text, st) { return String(text).split(/([0-9A-Za-z\u0660-\u0669][0-9A-Za-z\u0660-\u0669\/.:\-]*)/).filter(Boolean).map(function (p, i) { return /^[0-9A-Za-z\u0660-\u0669]/.test(p) ? run(ar ? LRM + p + LRM : p, st, false) : run(ar && /[،؛•|·]/.test(p) && !/[\u0621-\u064A]/.test(p) ? RLM + p + RLM : p, st, true); }).join(''); };
    // in Arabic the whole of a mixed number stands to the right of its fraction and a power above the left of its base, in English the other way round
    var piece = function (p, st) { return p.base ? run(D(p.base), st, false) + turn(st) + lift(D(p.power), { b: st.b, color: st.color, sz: Math.round((st.sz || 26) * 0.72) }, Math.round((st.sz || 26) * 0.42)) + turn(st) : (p.whole ? run(D(p.whole), st, false) + run(ar ? RLM + '\u00A0' + RLM : '\u00A0', { b: st.b, sz: Math.round((st.sz || 26) * 0.6) }, ar) : turn(st)) + frac(p, st) + turn(st); };
    var rich = function (text, st) { return parts(text).map(function (p) { return p.top || p.base ? piece(p, st) : p.number ? (ar && /[%°]/.test(p.number) && !o.east ? turn(st) + run(LRM + p.number + LRM, st, false) + turn(st) : run(D(p.number), st, false)) : run(p.words, st, true); }).join(''); };
    var para = function (inner, po) { po = po || {}; return '<w:p><w:pPr>' + (po.keep ? '<w:keepNext/>' : '') + (po.breakBefore ? '<w:pageBreakBefore/>' : '') + bidi + '<w:spacing w:before="' + (po.before || 0) + '" w:after="' + (po.after === undefined ? 60 : po.after) + '"/>' + (po.center ? '<w:jc w:val="center"/>' : '') + '</w:pPr>' + inner + '</w:p>'; };
    var cell = function (inner, w, c) { c = c || {}; return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (c.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + c.fill + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + inner + '</w:tc>'; };
    // a drawing of the question, one Word picture in its own line with what it says in words; a table of numbers stays a real table
    var figure = function (f, at) {
      if (f.kind === 'table') { var n = f.rows[0].length, w = Math.min(1500, Math.floor(9000 / n)); return table(f.rows.map(function (r, i) { return r.map(function (c) { c = String(c instanceof Array ? c[ar ? 0 : 1] : c); return cell(para(rich(c, { sz: 24, b: i === 0 }), { center: true, after: 40, before: 40, keep: true }), c.length > 12 ? w + 600 : w, i ? {} : { fill: 'E8EEF5' }); }).join(''); }), f.rows[0].map(function (_, k) { return f.rows.some(function (r) { return String(r[k] instanceof Array ? r[k][ar ? 0 : 1] : r[k]).length > 12; }) ? w + 600 : w; }), true, false) + para('', { after: 20, keep: true }); }
      var p = o.picture && o.picture(f); if (!p) return ''; at.push(p.bytes); var id = at.length, ex = Math.round(p.w * 9525), ey = Math.round(p.h * 9525), A = 'http://schemas.openxmlformats.org/drawingml/2006/', size = '<a:ext cx="' + ex + '" cy="' + ey + '"/>', says = esc(p.alt);
      return para('<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + ex + '" cy="' + ey + '"/><wp:docPr id="' + id + '" name="Figure ' + id + '" descr="' + says + '"/><a:graphic xmlns:a="' + A + 'main"><a:graphicData uri="' + A + 'picture"><pic:pic xmlns:pic="' + A + 'picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="f' + id + '.png" descr="' + says + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rPic' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/>' + size + '</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', { keep: true, center: true, after: 40 });
    };
    var table = function (rows, widths, lined, head) { var b = lined ? 'single' : 'nil', line = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return '<w:' + s + ' w:val="' + b + '" w:sz="4" w:space="0" w:color="9FB0C4"/>'; }).join('');
      return '<w:tbl><w:tblPr>' + (ar ? '<w:bidiVisual/>' : '') + '<w:tblW w:w="' + widths.reduce(function (a, n) { return a + n; }, 0) + '" w:type="dxa"/><w:tblBorders>' + line + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' +
        rows.map(function (r, i) { return '<w:tr><w:trPr><w:cantSplit/>' + (head && i === 0 ? '<w:tblHeader/>' : '') + '</w:trPr>' + r + '</w:tr>'; }).join('') + '</w:tbl>'; };
    return { ar: ar, D: D, run: run, rich: rich, plain: plain, para: para, cell: cell, table: table, figure: figure, bidi: bidi, rtl: rtl };
  }
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function section(d, header, last) { var s = '<w:sectPr><w:headerReference w:type="default" r:id="' + header + '"/><w:footerReference w:type="default" r:id="rFoot"/><w:type w:val="nextPage"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1021" w:bottom="964" w:left="1021" w:header="510" w:footer="454" w:gutter="0"/><w:pgNumType w:start="1"/>' + d.bidi + '</w:sectPr>'; return last ? s : '<w:p><w:pPr>' + d.bidi + '<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>' + s + '</w:pPr></w:p>'; }
  function pack(d, note, sections, pictures) { // sections = [{head, body}]: each has its own line at the top of every page, so papers that get mixed can be sorted again
    var field = function (f) { var p = '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>'; return '<w:r>' + p + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + p + '<w:instrText xml:space="preserve"> ' + f + ' </w:instrText></w:r><w:r>' + p + '<w:fldChar w:fldCharType="separate"/></w:r><w:r>' + p + '<w:t>1</w:t></w:r><w:r>' + p + '<w:fldChar w:fldCharType="end"/></w:r>'; };
    var small = { sz: 18, color: '526175' }, files = [], T = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
    files.push(['[Content_Types].xml', XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + (pictures.length ? '<Default Extension="png" ContentType="image/png"/>' : '') + '<Override PartName="/word/document.xml" ContentType="' + T + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + T + 'styles+xml"/><Override PartName="/word/footer1.xml" ContentType="' + T + 'footer+xml"/>' + sections.map(function (_, i) { return '<Override PartName="/word/header' + (i + 1) + '.xml" ContentType="' + T + 'header+xml"/>'; }).join('') + '</Types>']);
    files.push(['_rels/.rels', XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/></Relationships>']);
    files.push(['word/_rels/document.xml.rels', XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyle" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rFoot" Type="' + R + 'footer" Target="footer1.xml"/>' + sections.map(function (_, i) { return '<Relationship Id="rHead' + (i + 1) + '" Type="' + R + 'header" Target="header' + (i + 1) + '.xml"/>'; }).join('') + pictures.map(function (_, i) { return '<Relationship Id="rPic' + (i + 1) + '" Type="' + R + 'image" Target="media/f' + (i + 1) + '.png"/>'; }).join('') + '</Relationships>']);
    pictures.forEach(function (b, i) { files.push(['word/media/f' + (i + 1) + '.png', b]); });
    files.push(['word/styles.xml', XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="26"/><w:szCs w:val="26"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>']);
    sections.forEach(function (s, i) { files.push(['word/header' + (i + 1) + '.xml', XML + '<w:hdr ' + NS + '>' + (note ? d.para(d.plain(note, { sz: 24, b: true, color: 'B45309' })) : '') + d.para(d.plain(s.head, small)) + '</w:hdr>']); });
    files.push(['word/footer1.xml', XML + '<w:ftr ' + NS + '>' + d.para((d.ar ? d.run('صفحة ', small, true) : d.run('Page ', small)) + field('PAGE'), { center: true }) + '</w:ftr>']);
    files.push(['word/document.xml', XML + '<w:document ' + NS + '><w:body>' + sections.map(function (s, i) { return s.body + section(d, 'rHead' + (i + 1), i === sections.length - 1); }).join('') + '</w:body></w:document>']);
    return zip(files);
  }

  /** The pupils' papers. o = {lang, east, versions, total, code, info: {title, school, teacher, date, minutes}, names, picture: a figure as {bytes, w, h, alt}} */
  function papers(o) {
    var d = doc(o), W = 9864, say = function (a, e) { return d.ar ? a : e; }, info = o.info || {}, blank = '........................', pics = [];
    return pack(d, o.note, o.versions.map(function (paper, v) {
      var name = versionName(v, o.versions.length, o.lang), grey = { sz: 24 }, bold = { sz: 24, b: true, color: '123A63' };
      var field = function (label, value) { return d.para(d.run(label + ': ', bold, true) + (value ? d.plain(value, grey) : d.run(blank, grey, true)), { after: 30, before: 30 }); };
      var third = W / 3, body = d.para(d.plain(info.title, { sz: 32, b: true, color: '123A63' }), { center: true, after: 80 }) +
        d.table([d.cell(field(say('المدرسة', 'School'), info.school), third) + d.cell(field(say('المعلم', 'Teacher'), info.teacher), third) + d.cell(field(say('التاريخ', 'Date'), info.date), third),
          d.cell(field(say('النموذج', 'Version'), name.replace(/^\S+ /, '')), third) + d.cell(field(say('الزمن', 'Time'), info.minutes ? d.D(info.minutes) + say(info.minutes % 100 >= 3 && info.minutes % 100 <= 10 ? ' دقائق' : ' دقيقة', ' minutes') : ''), third) + d.cell(field(say('الدرجة', 'Mark'), '........ ' + say('من ', 'of ') + d.D(o.total)), third)], [third, third, third], true) +
        d.para(d.run(say('اسم الطالب: ', 'Name: '), { sz: 26, b: true }, true) + (o.names && o.names[v] ? d.plain(o.names[v], { sz: 26 }) : d.run('................................................................', { sz: 26 }, true)), { before: 200, after: 60 }) +
        d.para(d.run(say('اختر الإجابة الصحيحة لكل سؤال.', 'Choose the right answer to each question.'), { sz: 24, color: '526175' }, true), { after: 120 }) +
        paper.map(function (q, i) {
          var m = q.mark, two = wide(q.choices[o.lang]), cw = W / (two ? 2 : 4), tag = d.ar ? '  (' + (m === 1 ? 'درجة واحدة' : m === 2 ? 'درجتان' : m + (m > 10 ? ' درجة' : ' درجات')) + ')' : '  (' + m + (m === 1 ? ' mark)' : ' marks)');
          return d.para(d.run(d.D(i + 1), { b: true }, false) + d.run(d.ar ? '. ' : '. ', { b: true }, true) + d.rich(d.ar ? q.ar : q.en, { b: true }) + d.rich(tag, { sz: 20, color: '526175' }), { keep: true, before: 200, after: 60 }) + (q.fig ? d.figure(q.fig, pics) : '') +
            d.table((two ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]]).map(function (row) { return row.map(function (k) { return d.cell(d.para(d.run(LETTERS[o.lang][k] + ')  ', { b: true, color: '123A63' }, true) + d.rich(q.choices[o.lang][k], {}), { after: 40, before: 40 }), cw); }).join(''); }), two ? [cw, cw] : [cw, cw, cw, cw], false);
        }).join('') + d.para('', { after: 0 });
      return { head: name + ' · ' + say('رقم الاختبار ', 'Exam number ') + o.code + (o.names && o.names[v] ? ' · ' + o.names[v] : ''), body: body };
    }), pics);
  }
  /** The teacher's file: every version's key in one table, then what each wrong choice says about the pupil who picked it. */
  function key(o) {
    var d = doc(o), W = 9864, say = function (a, e) { return d.ar ? a : e; }, L = LETTERS[o.lang], info = o.info || {}, n = o.versions[0].length, small = { sz: 20 }, head = { sz: 20, b: true, color: '123A63' }, body, i;
    body = d.para(d.run(say('مفتاح الإجابة: ', 'Answer key: '), { sz: 32, b: true, color: '123A63' }, true) + d.plain(info.title, { sz: 32, b: true, color: '123A63' }), { after: 40 }) + d.para(d.run(say('للمعلم فقط. لإخراج الاختبار نفسه مرة أخرى اكتب رقمه في الأداة.', 'For the teacher only. To bring this exam back, type its number into the tool.'), { sz: 22, color: '526175' }, true), { after: 160 });
    for (i = 0; i < n; i += 15) {
      var to = Math.min(n, i + 15), first = 2364, w = 500, row = function (label, cells, st, fill) { return d.cell(d.para(d.plain(label, st), { after: 30, before: 30 }), first, { fill: fill }) + cells.map(function (c) { return d.cell(d.para(d.run(d.D(c), st, !/\d/.test(c)), { center: true, after: 30, before: 30 }), w, { fill: fill }); }).join(''); };
      var rows = [row(say('السؤال', 'Question'), Array.apply(null, Array(to - i)).map(function (_, k) { return String(i + k + 1); }), head, 'E8EEF5')];
      o.versions.forEach(function (paper, v) { rows.push(row(versionName(v, o.versions.length, o.lang) + (o.names && o.names[v] ? ' · ' + o.names[v] : ''), paper.slice(i, to).map(function (q) { return L[q.key]; }), small)); });
      var widths = [first]; for (var k = i; k < to; k++) widths.push(w); body += d.table(rows, widths, true, true) + d.para('', { after: 160 });
    }
    body += d.para(d.run(say('ماذا يقول كل اختيار خاطئ؟', 'What each wrong choice says'), { sz: 28, b: true, color: '123A63' }, true), { before: 120, after: 40, keep: true }) + d.para(d.run(say('كل خيار خاطئ هو نتيجة غلطة محددة في السؤال نفسه.', 'Each wrong choice is what one particular mistake gives on that very question.'), { sz: 22, color: '526175' }, true), { after: 80 });
    o.versions.forEach(function (paper, v) {
      var col = [564, 1500, 2600, 2600, 2600], cellp = function (inner, w, fill) { return d.cell(d.para(inner, { after: 20, before: 20 }), w, { fill: fill }); };
      var rows = [cellp(d.run('#', head, false), col[0], 'E8EEF5') + cellp(d.run(say('الصحيح', 'Right'), head, true), col[1], 'E8EEF5') + [0, 1, 2].map(function () { return cellp(d.run(say('إن اختار', 'If they chose'), head, true), 2600, 'E8EEF5'); }).join('')];
      paper.forEach(function (q, j) { var wrong = [0, 1, 2, 3].filter(function (k) { return k !== q.key; }); rows.push(cellp(d.run(d.D(j + 1), small, false), col[0]) + cellp(d.run(L[q.key] + ')  ', { sz: 20, b: true }, true) + d.rich(q.choices[o.lang][q.key], { sz: 20, b: true }), col[1]) + wrong.map(function (k) { return cellp(d.run(L[k] + ')  ', { sz: 20, b: true }, true) + d.rich(q.choices[o.lang][k], small) + d.run(': ', small, true) + d.rich(d.ar ? q.why[k].ar : q.why[k].en, small), 2600); }).join('')); });
      body += d.para(d.rich(versionName(v, o.versions.length, o.lang), { sz: 24, b: true, color: '123A63' }) + (o.names && o.names[v] ? d.plain(' · ' + o.names[v], { sz: 24 }) : ''), { before: 240, after: 60, keep: true }) + d.table(rows, col, true, true);
    });
    return pack(d, o.note, [{ head: say('للمعلم فقط · رقم الاختبار ', 'Teacher only · Exam number ') + o.code, body: body + d.para('', { after: 0 }) }], []);
  }

  /* ---------- a zip with nothing squeezed: small files, and the same bytes every time ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { var u = unescape(encodeURIComponent(s)), b = new Uint8Array(u.length); for (var i = 0; i < u.length; i++) b[i] = u.charCodeAt(i); return b; }
  function zip(files) {
    var out = [], dir = [], at = 0, n16 = function (v) { return [v & 255, v >>> 8 & 255]; }, n32 = function (v) { return [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255]; };
    var put = function (list, b) { list.push(b); return b.length; };
    files.forEach(function (f) { var name = utf8(f[0]), data = typeof f[1] === 'string' ? utf8(f[1]) : f[1], mid = [].concat(n16(20), n16(0x800), n16(0), n16(0), n16(0x21), n32(crc(data)), n32(data.length), n32(data.length), n16(name.length), n16(0)), start = at;
      at += put(out, [0x50, 0x4B, 3, 4].concat(mid)); at += put(out, name); at += put(out, data);
      put(dir, [0x50, 0x4B, 1, 2].concat(n16(20), mid, n16(0), n16(0), n16(0), n32(0), n32(start))); put(dir, name); });
    var size = dir.reduce(function (a, b) { return a + b.length; }, 0); dir.push([0x50, 0x4B, 5, 6].concat(n16(0), n16(0), n16(files.length), n16(files.length), n32(size), n32(at), n16(0)));
    var all = out.concat(dir), bytes = new Uint8Array(all.reduce(function (a, b) { return a + b.length; }, 0)), p = 0; all.forEach(function (b) { bytes.set(b, p); p += b.length; }); return bytes;
  }
  var api = { papers: papers, key: key, parts: parts, wide: wide, digits: digits, versionName: versionName, LETTERS: LETTERS };
  root.ExamPaper = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
