/* The CV as a Word file, made on the person's own device: real headings and lists, one column of text in reading order (so a screening system reads it too), right to
   left in Arabic. No library and nothing sent. Pure: every word in it is the person's own, apart from the section titles and the month names below. */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var LABEL = { ar: { summary: 'نبذة', work: 'الخبرة', skills: 'المهارات', study: 'الدراسة', to: ' إلى ', now: 'اليوم', dash: '، ' }, en: { summary: 'Summary', work: 'Experience', skills: 'Skills', study: 'Education', to: ' to ', now: 'present', dash: ', ' } };
  var MONTHS = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  function when(m, lang) { var y = Math.floor((m - 1) / 12); return MONTHS[lang][m - y * 12 - 1] + ' ' + y; }
  var LRM = '\u200E', NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  /** o = {cv (already ordered), lang: 'ar' | 'en', look: 'plain' | 'band' | 'side', note} → bytes of a .docx */
  function word(o) {
    var ar = o.lang !== 'en', k = ar ? 0 : 1, T = LABEL[ar ? 'ar' : 'en'], cv = o.cv, bidi = ar ? '<w:bidi/>' : '', band = o.look === 'band', side = o.look === 'side', ACC = '123A63', own = function (t) { return String(t[k] || '').replace(/\s+/g, ' ').trim(); };
    var font = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    var run = function (t, st, right) { return '<w:r><w:rPr>' + font + (st.b ? '<w:b/><w:bCs/>' : '') + (st.color ? '<w:color w:val="' + st.color + '"/>' : '') + (st.sz ? '<w:sz w:val="' + st.sz + '"/><w:szCs w:val="' + st.sz + '"/>' : '') + (right ? '<w:rtl/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    // Latin words, figures, a phone and an email keep their own direction inside an Arabic line; Arabic words keep theirs inside an English one
    var text = function (s, st) { st = st || {}; return ar ? String(s).split(/([0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*(?: +[0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*)*)/).filter(Boolean).map(function (p) { var t = p.match(/^([0-9A-Za-z+].*?)([.,:]*)$/); return t ? run(LRM + t[1] + LRM, st, false) + (t[2] ? run(t[2], st, true) : '') : run(p, st, true); }).join('') : String(s).split(/([\u0600-\u06FF][\u0600-\u06FF\s]*)/).filter(Boolean).map(function (p) { return run(p, st, /[\u0600-\u06FF]/.test(p)); }).join(''); };
    var para = function (inner, style, po) { po = po || {}; return '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (po.keep ? '<w:keepNext/>' : '') + (po.fill ? '<w:pBdr>' + ['top', 'left', 'bottom', 'right'].map(function (s) { return '<w:' + s + ' w:val="single" w:sz="4" w:space="' + (s === 'top' || s === 'bottom' ? 8 : 6) + '" w:color="' + po.fill + '"/>'; }).join('') + '</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="' + po.fill + '"/>' : '') + bidi + '</w:pPr>' + inner + '</w:p>'; };
    var head = function (t) { return para(text(t), 'Heading1', {}); }, white = band ? 'FFFFFF' : null, fill = band ? ACC : null;
    var top = para(text(own(cv.name), { color: white || ACC }), 'Title', { fill: fill }) + (own(cv.role) ? para(text(own(cv.role), { color: white || '3A4A5E' }), 'Subtitle', { fill: fill }) : '');
    var con = [own(cv.city), String(cv.phone || '').trim(), String(cv.mail || '').trim()].filter(Boolean); if (con.length) top += para(con.map(function (c, i) { return (i ? run('  |  ', { color: white || '526175' }, ar) : '') + text(c, { color: white || '526175' }); }).join(''), 'Contact', { fill: fill });
    var sum = own(cv.summary) ? head(T.summary) + para(text(own(cv.summary)), null) : '';
    var jobs = cv.jobs.filter(function (j) { return own(j.title); }), work = jobs.length ? head(T.work) + jobs.map(function (j) {
      return para(text(own(j.title) + (own(j.at) ? T.dash + own(j.at) : '')), 'Heading2', {}) + para(text(when(j.from, ar ? 'ar' : 'en') + T.to + (j.to === null ? T.now : when(j.to, ar ? 'ar' : 'en'))), 'Dates', { keep: j.points.some(function (p) { return own(p.t); }) }) + j.points.filter(function (p) { return own(p.t); }).map(function (p) { return para(text(own(p.t)), 'ListBullet'); }).join(''); }).join('') : '';
    var sk = cv.skills.filter(function (s) { return own(s.t); }), skills = sk.length ? head(T.skills) + (side ? sk.map(function (s) { return para(text(own(s.t)), 'ListBullet'); }).join('') : para(sk.map(function (s, i) { return (i ? run('  •  ', {}, ar) : '') + text(own(s.t)); }).join(''), null)) : '';
    var st = (cv.studies || []).filter(function (s) { return own(s.what); }), study = st.length ? head(T.study) + st.map(function (s) { return para(text(own(s.what) + (own(s.at) ? T.dash + own(s.at) : '') + (s.year ? T.dash + s.year : '')), null); }).join('') : '';
    var cell = function (inner, w, line) { return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (line ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5FA"/>' : '') + '</w:tcPr>' + (inner || '<w:p/>') + '</w:tc>'; };
    var body = side ? top + '<w:tbl><w:tblPr>' + (ar ? '<w:bidiVisual/>' : '') + '<w:tblW w:w="9864" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="2900"/><w:gridCol w:w="6964"/></w:tblGrid><w:tr>' + cell(skills + study, 2900, true) + cell(sum + work, 6964) + '</w:tr></w:tbl>' + para('', 'Dates') : top + sum + work + skills + study;

    var style = function (id, name, p, r, extra) { return '<w:style w:type="paragraph" ' + (id === 'Normal' ? 'w:default="1" ' : '') + 'w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>') + (extra || '') + '<w:qFormat/><w:pPr>' + p + '</w:pPr><w:rPr>' + r + '</w:rPr></w:style>'; }, size = function (n) { return '<w:sz w:val="' + n + '"/><w:szCs w:val="' + n + '"/>'; }, sp = function (b, a) { return '<w:spacing w:before="' + b + '" w:after="' + a + '"/>'; };
    var files = [], C = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', P = 'http://schemas.openxmlformats.org/package/2006/';
    files.push(['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + C + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + C + 'styles+xml"/><Override PartName="/word/numbering.xml" ContentType="' + C + 'numbering+xml"/>' + (o.note ? '<Override PartName="/word/header1.xml" ContentType="' + C + 'header+xml"/>' : '') + '</Types>']);
    files.push(['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/></Relationships>']);
    files.push(['word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rStyle" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rNum" Type="' + R + 'numbering" Target="numbering.xml"/>' + (o.note ? '<Relationship Id="rHead" Type="' + R + 'header" Target="header1.xml"/>' : '') + '</Relationships>']);
    files.push(['word/styles.xml', XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + font + size(22) + '<w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' + style('Normal', 'Normal', '', '') +
      style('Title', 'Title', sp(0, 20), '<w:b/><w:bCs/>' + size(40)) + style('Subtitle', 'Subtitle', sp(0, 40), '<w:b/><w:bCs/>' + size(24)) + style('Contact', 'Contact', sp(0, 120), size(20)) +
      style('Heading1', 'heading 1', '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="' + ACC + '"/></w:pBdr>' + sp(220, 80) + '<w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:color w:val="' + ACC + '"/>' + size(24)) + style('Heading2', 'heading 2', '<w:keepNext/>' + sp(100, 0) + '<w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/>' + size(22)) +
      style('Dates', 'Dates', sp(0, 40), '<w:color w:val="526175"/>' + size(19)) + style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr>' + sp(0, 30), '') + '</w:styles>']);
    files.push(['word/numbering.xml', XML + '<w:numbering ' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="260"/></w:pPr><w:rPr>' + font + '</w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>']);
    if (o.note) files.push(['word/header1.xml', XML + '<w:hdr ' + NS + '>' + para(text(o.note, { b: true, color: 'B45309', sz: 24 })) + '</w:hdr>']);
    files.push(['word/document.xml', XML + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr>' + (o.note ? '<w:headerReference w:type="default" r:id="rHead"/>' : '') + '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="964" w:right="1021" w:bottom="850" w:left="1021" w:header="454" w:footer="454" w:gutter="0"/>' + bidi + '</w:sectPr></w:body></w:document>']);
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
  var api = { word: word, when: when, LABEL: LABEL, MONTHS: MONTHS };
  root.CvDoc = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
