/* The free CV's Word file, made on the visitor's own device (owner, 2026-12-27). One column of real text in reading order, real headings and lists, no table, text box or
   picture, so a job site that reads CVs by machine reads it too. Right to left in Arabic. The reading-direction rules and the zip come from CV Studio's writer
   (client/public/tools/cv-studio/cvdoc.js), which passed the quality check; the layout is this page's own. Pure: every word is the visitor's, apart from the section
   titles and the month names. The page's own preview is drawn from the same blocks, so what they see is what the file holds. */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MONTHS = [['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']];
  var LEVEL = [['مبتدئ', 'Basic'], ['متوسط', 'Intermediate'], ['جيد جداً', 'Very good'], ['بطلاقة', 'Fluent'], ['اللغة الأم', 'Native']];
  var COLOR = { navy: '123A63', green: '1F5C46', wine: '7A2240', ink: '2B2F36' };
  var LRM = '\u200E', RLM = '\u200F';
  // how roomy the page is: a short CV fills its page, a long one still fits it. sizes in half-points, spaces in twentieths of a point
  var ROOM = [
    { base: 23, small: 21, name: 54, role: 28, head: 26, before: 340, after: 110, entry: 170, li: 60, line: 288, top: 1020, side: 1130 },
    { base: 22, small: 20, name: 50, role: 26, head: 25, before: 270, after: 90, entry: 130, li: 40, line: 276, top: 900, side: 1080 },
    { base: 21, small: 19, name: 46, role: 24, head: 23, before: 200, after: 70, entry: 100, li: 24, line: 264, top: 760, side: 1020 },
    { base: 20, small: 18, name: 42, role: 23, head: 22, before: 150, after: 50, entry: 70, li: 12, line: 252, top: 620, side: 960 }
  ];

  /** The CV as a list of blocks, in the order of o.order. o = {cv, lang, heads: {summary, work, study, courses, skills, tongues: [ar, en]}, order: [...]} */
  function blocks(o) {
    var ar = o.lang !== 'en', k = ar ? 0 : 1, cv = o.cv, comma = ar ? '، ' : ', ', out = [];
    var own = function (t) { return String((Array.isArray(t) ? t[k] : t) || '').replace(/\s+/g, ' ').trim(); };
    var month = function (d) { return MONTHS[k][d.m - 1] + ' ' + d.y; };
    out.push({ k: 'name', t: own(cv.name) }); if (own(cv.role)) out.push({ k: 'role', t: own(cv.role) });
    var con = [own(cv.city), own(cv.phone), own(cv.mail), own(cv.link)].filter(Boolean); if (con.length) out.push({ k: 'contact', parts: con });
    var learnt = function (list) { return (list || []).filter(function (s) { return own(s.what); }).map(function (s) { return { k: 'row', b: own(s.what), t: [own(s.at), own(s.extra), own(s.year)].filter(Boolean).map(function (x) { return comma + x; }).join('') }; }); };
    var part = {
      summary: function () { return own(cv.summary) ? [{ k: 'p', t: own(cv.summary) }] : []; },
      work: function () { var all = []; (cv.jobs || []).filter(function (j) { return own(j.title); }).forEach(function (j) {
        var lines = (j.lines || []).map(own).filter(Boolean), time = j.from ? (ar ? 'من ' + month(j.from) + (j.to ? ' إلى ' + month(j.to) : ' حتى الآن') : month(j.from) + (j.to ? ' to ' + month(j.to) : ' to present')) : '';
        all.push({ k: 'entry', t: own(j.title) }); if (own(j.at) || time) all.push({ k: 'sub', parts: [own(j.at), time].filter(Boolean), keep: lines.length > 0 }); lines.forEach(function (t) { all.push({ k: 'li', t: t }); }); }); return all; },
      study: function () { return learnt(cv.studies); }, courses: function () { return learnt(cv.courses); },
      skills: function () { var s = (cv.skills || []).map(own).filter(Boolean); return s.length ? [{ k: 'dots', parts: s }] : []; },
      tongues: function () { var s = (cv.tongues || []).filter(function (g) { return own(g.t); }).map(function (g) { return own(g.t) + (LEVEL[g.level] ? ': ' + LEVEL[g.level][k] : ''); }); return s.length ? [{ k: 'dots', parts: s }] : []; }
    };
    o.order.forEach(function (id) { var inside = part[id](); if (inside.length) out.push({ k: 'head', t: own(o.heads[id]), id: id }), out = out.concat(inside); });
    return out;
  }

  // what stands between two Latin words or two figures of an Arabic line has no direction of its own, so the pair would swap places: these marks hold it (cvdoc.js)
  var apart = function (p, a, b) { return /[\u0621-\u064A]/.test(p) || !(/[،؛•|]/.test(p) || /^\s+[-–]\s+$/.test(p) && /^[\d.,%\/]+$/.test(a || '') && /^[\d.,%\/]+$/.test(b || '')) ? p : RLM + p + RLM; };

  /** A line cut into the pieces that keep a direction of their own: Latin words, figures, a phone and an email inside an Arabic line, Arabic words inside an English one. */
  function pieces(s, ar) {
    var out = []; if (!ar) { String(s).split(/([\u0600-\u06FF][\u0600-\u06FF\s]*)/).filter(Boolean).forEach(function (p) { out.push({ t: p, rtl: /[\u0600-\u06FF]/.test(p) }); }); return out; }
    String(s).split(/([0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*(?: +[0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*)*)/).filter(Boolean).forEach(function (p, i, all) { var t = p.match(/^([0-9A-Za-z+].*?)([.,:]*)$/); if (t) { var bare = /^(\d+|[A-Za-z]\S*[A-Za-z])$/.test(t[1]); out.push({ t: bare ? t[1] : LRM + t[1] + LRM, rtl: false }); /* an email, a link or a phone stays free of hidden marks: a job site copies it as it is */ if (t[2]) out.push({ t: t[2], rtl: true }); } else out.push({ t: apart(p, all[i - 1], all[i + 1]), rtl: true }); });
    return out;
  }

  /** What stands between two items of a line. The mark stays with the item before it, so no line opens with a dot. */
  var gap = function (c, ar) { return (ar ? RLM : '') + '\u00A0\u00A0' + c + '  ' + (ar ? RLM : ''); };

  /** o = blocks' o, and look: 'calm' | 'bold', color, room: 0..3 → the bytes of a .docx */
  function word(o) {
    var ar = o.lang !== 'en', bold = o.look === 'bold', ACC = COLOR[o.color] || COLOR.navy, S = ROOM[o.room] || ROOM[1], bidi = ar ? '<w:bidi/>' : '', list = blocks(o), NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var font = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    var run = function (t, st, right) { return '<w:r><w:rPr>' + (st.b ? '<w:b/><w:bCs/>' : '') + (st.color ? '<w:color w:val="' + st.color + '"/>' : '') + (right ? '<w:rtl/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    var text = function (s, st) { return pieces(s, ar).map(function (p) { return run(p.t, st || {}, p.rtl); }).join(''); };
    var joined = function (parts, c, st, mark) { return parts.map(function (p, i) { return (i ? run(gap(c, ar), mark || st || {}, ar) : '') + text(p, st); }).join(''); };
    var para = function (inner, style, keep, first) { return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/>' + (keep ? '<w:keepNext/>' : '') + bidi + (first ? '<w:spacing w:before="0"/>' : '') + '</w:pPr>' + inner + '</w:p>'; };
    var W = 'FFFFFF', body = list.map(function (b, n) {
      if (b.k === 'name') return para(text(b.t), 'Title');
      if (b.k === 'role') return para(text(b.t), 'Subtitle');
      if (b.k === 'contact') return para(joined(b.parts, '|', {}, bold ? { color: 'B9CBE0' } : { color: '9AA8B8' }), 'Contact');
      if (b.k === 'head') return para(text(b.t), 'Heading1');
      if (b.k === 'entry') return para(text(b.t), 'Heading2', false, list[n - 1].k === 'head');
      if (b.k === 'sub') return para(joined(b.parts, '|', {}, { color: '9AA8B8' }), 'JobFacts', b.keep);
      if (b.k === 'li') return para(text(b.t), 'ListBullet');
      if (b.k === 'row') return para(text(b.b, { b: true }) + text(b.t), 'Row');
      if (b.k === 'dots') return para(joined(b.parts, '•', {}, { color: ACC }), 'Normal');
      return para(text(b.t), 'Normal');
    }).join('');
    var size = function (n) { return '<w:sz w:val="' + n + '"/><w:szCs w:val="' + n + '"/>'; }, sp = function (b, a, line) { return '<w:spacing w:before="' + b + '" w:after="' + a + '"' + (line ? ' w:line="' + line + '" w:lineRule="auto"' : '') + '/>'; };
    var style = function (id, name, p, r) { return '<w:style w:type="paragraph" ' + (id === 'Normal' ? 'w:default="1" ' : '') + 'w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>' + (id === 'ListBullet' ? '' : '<w:next w:val="Normal"/>')) + '<w:qFormat/><w:pPr>' + p + '</w:pPr><w:rPr>' + r + '</w:rPr></w:style>'; };
    // the bold look's band is three shaded paragraphs, not a table or a picture: the borders in its own colour close the gaps between them
    var band = function (top, bottom) { return bold ? '<w:pBdr>' + (top ? '<w:top w:val="single" w:sz="4" w:space="12" w:color="' + ACC + '"/>' : '') + '<w:left w:val="single" w:sz="4" w:space="12" w:color="' + ACC + '"/>' + (bottom ? '<w:bottom w:val="single" w:sz="4" w:space="12" w:color="' + ACC + '"/>' : '') + '<w:right w:val="single" w:sz="4" w:space="12" w:color="' + ACC + '"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="' + ACC + '"/>' : ''; }, inset = bold ? '<w:ind w:left="250" w:right="250"/>' : '', top = list.filter(function (b) { return /^(name|role|contact)$/.test(b.k); }).map(function (b) { return b.k; }), last = top[top.length - 1];
    var styles = XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + font + '<w:color w:val="1F2937"/>' + size(S.base) + '<w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>' + sp(0, 60, S.line) + '</w:pPr></w:pPrDefault></w:docDefaults>' + style('Normal', 'Normal', '', '') +
      style('Title', 'Title', '<w:keepNext/>' + band(true, last === 'name') + sp(bold ? 120 : 0, 60, 240) + inset, '<w:b/><w:bCs/><w:color w:val="' + (bold ? W : ACC) + '"/>' + size(S.name)) +
      style('Subtitle', 'Subtitle', '<w:keepNext/>' + band(false, last === 'role') + sp(20, 60, 240) + inset, (bold ? '' : '<w:b/><w:bCs/>') + '<w:color w:val="' + (bold ? 'DCE7F3' : '3A4A5E') + '"/>' + size(S.role)) +
      style('Contact', 'Contact', band(false, true) + sp(20, bold ? 0 : 60, 252) + inset, '<w:color w:val="' + (bold ? W : '526175') + '"/>' + size(S.small)) +
      style('Heading1', 'heading 1', '<w:keepNext/>' + (bold ? '' : '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="C9D5E2"/></w:pBdr>') + sp(S.before, S.after, 240) + '<w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:color w:val="' + ACC + '"/>' + size(S.head)) +
      style('Heading2', 'heading 2', '<w:keepNext/>' + sp(S.entry, 0, 252) + '<w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/><w:color w:val="111827"/>' + size(S.base + 1)) +
      style('JobFacts', 'Job facts', sp(0, 50, 252), '<w:color w:val="526175"/>' + size(S.small)) + style('Row', 'Row', sp(0, S.li + 20), '') +
      style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr>' + sp(0, S.li), '') + '</w:styles>';
    var C = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', P = 'http://schemas.openxmlformats.org/package/2006/', name = list[0].t;
    return zip([
      ['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + C + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + C + 'styles+xml"/><Override PartName="/word/settings.xml" ContentType="' + C + 'settings+xml"/><Override PartName="/word/numbering.xml" ContentType="' + C + 'numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
      ['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="' + P + 'relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
      ['docProps/core.xml', XML + '<cp:coreProperties xmlns:cp="' + P + 'metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(name + (ar ? '، سيرة ذاتية' : ', CV')) + '</dc:title><dc:creator>' + esc(name) + '</dc:creator></cp:coreProperties>'],
      ['word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rStyle" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rNum" Type="' + R + 'numbering" Target="numbering.xml"/><Relationship Id="rSet" Type="' + R + 'settings" Target="settings.xml"/></Relationships>'],
      ['word/settings.xml', XML + '<w:settings ' + NS + '><w:zoom w:percent="100"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'],
      ['word/styles.xml', styles],
      ['word/numbering.xml', XML + '<w:numbering ' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="240"/></w:pPr><w:rPr>' + font + '<w:color w:val="' + ACC + '"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'],
      ['word/document.xml', XML + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + S.top + '" w:right="' + S.side + '" w:bottom="' + Math.min(S.top, 760) + '" w:left="' + S.side + '" w:header="400" w:footer="400" w:gutter="0"/>' + bidi + '</w:sectPr></w:body></w:document>']
    ]);
  }

  /* ---------- a zip with nothing squeezed: small files, and the same bytes every time (cvdoc.js) ---------- */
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
  root.FreeCvWord = { word: word, blocks: blocks, pieces: pieces, gap: gap, ROOM: ROOM, COLOR: COLOR, MONTHS: MONTHS, LEVEL: LEVEL };
})(typeof window !== 'undefined' ? window : globalThis);
