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
  var ARABIC = /[\u0600-\u06FF]/, GOLD = 'C2A36B', PALE = 'EAD9B5';
  // how roomy the page is: a short CV fills its page, a long one still fits it. sizes in half-points, spaces in twentieths of a point
  var ROOM = [
    { base: 23, small: 21, name: 64, role: 28, head: 27, before: 330, after: 130, entry: 190, li: 60, line: 288 },
    { base: 22, small: 20, name: 60, role: 26, head: 26, before: 270, after: 100, entry: 140, li: 40, line: 276 },
    { base: 21, small: 19, name: 54, role: 25, head: 24, before: 200, after: 80, entry: 100, li: 24, line: 264 },
    { base: 20, small: 18, name: 48, role: 23, head: 22, before: 140, after: 60, entry: 70, li: 10, line: 250 }
  ];
  /** The name's size in half-points: a long name is set smaller, so it stays on one line. */
  function nameSize(name, lang, S) { var fits = (lang === 'en' ? 25 : 31) * 60 / S.name, n = String(name).length; return n > fits ? Math.max(36, Math.floor(S.name * fits / n)) : S.name; }
  // three looks, the same text in the same order: 'band' a coloured name area closed by a gold line; 'classic' the name between two gold lines on white; 'soft' a pale name area and pale strips for the headings
  var TINT = { navy: 'EDF2F8', green: 'EDF4F0', wine: 'F8EFF2', ink: 'F1F2F4' };
  function look(o) {
    var acc = COLOR[o.color] || COLOR.navy, tint = TINT[o.color] || TINT.navy;
    return o.look === 'classic' ? { id: 'classic', fill: '', name: acc, role: '7A5C22', contact: '3A4A5E', line: GOLD, center: true, strip: '', top: 760 } : o.look === 'soft' ? { id: 'soft', fill: tint, name: acc, role: '3A4A5E', contact: '3A4A5E', line: acc, center: false, strip: tint, top: PAGE.top } : { id: 'band', fill: acc, name: 'FFFFFF', role: PALE, contact: 'FFFFFF', line: GOLD, center: true, strip: '', top: PAGE.top };
  }
  // the page: the coloured name area stands 20 points in from the paper's edge on three sides (within what a printer prints), its text on the same edge as the lines below it
  var PAGE = { top: 400, side: 1130, bottom: 620, pad: 31, rim: 5, over: 24, under: 20 };

  /** The CV as a list of blocks, in the order of o.order. o = {cv, lang, heads: {summary, work, study, courses, skills, tongues: [ar, en]}, order: [...]} */
  function blocks(o) {
    var ar = o.lang !== 'en', k = ar ? 0 : 1, cv = o.cv, comma = ar ? '، ' : ', ', out = [];
    var own = function (t) { return String((Array.isArray(t) ? t[k] : t) || '').replace(/\s+/g, ' ').trim(); };
    var month = function (d) { return MONTHS[k][d.m - 1] + ' ' + d.y; };
    out.push({ k: 'name', t: own(cv.name) }); if (own(cv.role)) out.push({ k: 'role', t: own(cv.role) });
    var con = [own(cv.city), own(cv.phone), own(cv.mail), own(cv.link)].filter(Boolean); if (con.length) { if (con.length > 3 && con.join('').length > 56) { out.push({ k: 'contact', parts: con.slice(0, 3) }); con = con.slice(3); } out.push({ k: 'contact', parts: con }); }
    var learnt = function (list) { return (list || []).filter(function (s) { return own(s.what); }).map(function (s) { return { k: 'row', b: own(s.what), t: [own(s.at), own(s.extra), own(s.year)].filter(Boolean).map(function (x) { return comma + x; }).join('') }; }); };
    var part = {
      summary: function () { return own(cv.summary) ? [{ k: 'p', t: own(cv.summary) }] : []; },
      work: function () { var all = []; (cv.jobs || []).filter(function (j) { return own(j.title); }).forEach(function (j) {
        var lines = (j.lines || []).map(own).filter(Boolean), time = j.from && j.to && j.from.y === j.to.y && j.from.m === j.to.m ? month(j.from) : j.from ? (ar ? 'من ' + month(j.from) + (j.to ? ' إلى ' + month(j.to) : ' حتى الآن') : month(j.from) + (j.to ? ' to ' + month(j.to) : ' to present')) : '';
        all.push({ k: 'entry', t: own(j.title) }); if (own(j.at) || time) all.push({ k: 'sub', parts: [own(j.at), time].filter(Boolean), keep: lines.length > 0 }); lines.forEach(function (t) { all.push({ k: 'li', t: t }); }); }); return all; },
      study: function () { return learnt(cv.studies); }, courses: function () { return learnt(cv.courses); },
      skills: function () { var s = (cv.skills || []).map(own).filter(Boolean); return s.length ? [{ k: 'p', t: s.join(comma) }] : []; },
      tongues: function () { var s = (cv.tongues || []).filter(function (g) { return own(g.t); }).map(function (g) { return own(g.t) + (LEVEL[g.level] ? ': ' + LEVEL[g.level][k] : ''); }); return s.length ? [{ k: 'p', t: s.join(comma) }] : []; }
    };
    o.order.forEach(function (id) { var inside = part[id](); if (inside.length) out.push({ k: 'head', t: own(o.heads[id]), id: id }), out = out.concat(inside); });
    return out;
  }

  /** A line cut where the direction of reading changes: Latin words and figures inside an Arabic line, Arabic words inside an English one. Nothing is added to what the visitor wrote: a hidden mark beside
   *  a phone or an email would travel into the job site that reads it. */
  function pieces(s, ar) {
    var out = []; String(s).split(ar ? /([0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*(?: +[0-9A-Za-z+][0-9A-Za-z+@._%#\/,:\-]*)*)/ : /([\u0600-\u06FF][\u0600-\u06FF\s]*)/).filter(Boolean).forEach(function (p) { if (!ar) { out.push({ t: p, rtl: /[\u0600-\u06FF]/.test(p) }); return; } var t = p.match(/^([0-9A-Za-z+].*?)([.,:]*)$/); if (t) { out.push({ t: t[1], rtl: false }); if (t[2]) out.push({ t: t[2], rtl: true }); } else out.push({ t: p, rtl: true }); });
    return out;
  }

  /** o = blocks' o, and color, room: 0..3, air: twentieths of a point added before each section when the CV is short → the bytes of a .docx */
  function word(o) {
    var ar = o.lang !== 'en', ACC = COLOR[o.color] || COLOR.navy, V = look(o), S = ROOM[o.room] || ROOM[1], air = o.air || 0, bidi = ar ? '<w:bidi/>' : '', list = blocks(o), NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var font = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    var run = function (t, st, right) { return '<w:r><w:rPr>' + (st.b ? '<w:b/><w:bCs/>' : '') + (st.color ? '<w:color w:val="' + st.color + '"/>' : '') + (right ? '<w:rtl/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; };
    var text = function (s, st) { return pieces(s, ar).map(function (p) { return run(p.t, st || {}, p.rtl); }).join(''); };
    var para = function (inner, style, keep, first, ltr) { return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/>' + (keep ? '<w:keepNext/>' : '') + (ltr ? '' : bidi) + (first ? '<w:spacing w:before="0"/>' : '') + '</w:pPr>' + inner + '</w:p>'; };
    var body = list.map(function (b, n) {
      if (b.k === 'name') return (V.id === 'classic' ? para('', 'GoldLine') : '') + para(text(b.t), 'Title');
      if (b.k === 'role') return para(text(b.t), 'Subtitle');
      // a phone and an email read left to right, so in Arabic this one line does too, with the city at its right: no hidden mark is needed to hold them in place
      if (b.k === 'contact') return para((ar ? b.parts.slice().reverse() : b.parts).map(function (p, i) { return (i ? run('   |   ', { color: GOLD }) : '') + run(p, {}, ARABIC.test(p)); }).join(''), 'Contact', false, false, true) + (list[n + 1] && list[n + 1].k === 'contact' ? '' : para('', 'GoldLine'));
      if (b.k === 'head') return para(text(b.t), 'Heading1');
      if (b.k === 'entry') return para(text(b.t), 'Heading2', false, list[n - 1].k === 'head');
      if (b.k === 'sub') return para(b.parts.map(function (p, i) { return (i ? run('  |  ', { color: GOLD }, ar) : '') + text(p, b.parts.length > 1 && !i ? { b: true, color: '3A4A5E' } : {}); }).join(''), 'JobFacts', b.keep);
      if (b.k === 'li') return para(text(b.t), 'ListBullet');
      if (b.k === 'row') return para(text(b.b, { b: true, color: '111827' }) + text(b.t), 'Row');
      return para(text(b.t), 'Normal');
    }).join('');
    var size = function (n) { return '<w:sz w:val="' + n + '"/><w:szCs w:val="' + n + '"/>'; }, sp = function (b, a, line) { return '<w:spacing w:before="' + b + '" w:after="' + a + '"' + (line ? ' w:line="' + line + '" w:lineRule="auto"' : '') + '/>'; };
    var style = function (id, name, p, r) { return '<w:style w:type="paragraph" ' + (id === 'Normal' ? 'w:default="1" ' : '') + 'w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>' + (id === 'ListBullet' ? '' : '<w:next w:val="Normal"/>')) + '<w:qFormat/><w:pPr>' + p + '</w:pPr><w:rPr>' + r + '</w:rPr></w:style>'; };
    // the name area is three shaded paragraphs, not a table or a picture. Their borders are the same, so a word processor draws them as one box and shades the space between them
    var edge = function (side, color, sz, space) { return '<w:' + side + ' w:val="single" w:sz="' + sz + '" w:space="' + space + '" w:color="' + color + '"/>'; }, fill = V.fill, band = !fill ? '' : '<w:pBdr>' + edge('top', fill, 8, PAGE.over) + edge('left', fill, PAGE.rim * 8, PAGE.pad) + edge('bottom', fill, 8, PAGE.under) + edge('right', fill, PAGE.rim * 8, PAGE.pad) + '</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>', mid = V.center ? '<w:jc w:val="center"/>' : '', far = V.center ? mid : ar ? '<w:jc w:val="right"/>' : '', strip = V.strip ? '<w:pBdr>' + ['top', 'left', 'bottom', 'right'].map(function (side) { return edge(side, V.strip, 8, 3); }).join('') + '</w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="' + V.strip + '"/>' : '<w:pBdr>' + edge('bottom', GOLD, 8, 4) + '</w:pBdr>';
    var styles = XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + font + '<w:color w:val="1F2937"/>' + size(S.base) + '<w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>' + sp(0, 60, S.line) + '</w:pPr></w:pPrDefault></w:docDefaults>' + style('Normal', 'Normal', '', '') +
      style('Title', 'Title', '<w:keepNext/>' + band + sp(V.id === 'classic' ? 200 : 0, 60, 240) + mid, '<w:b/><w:bCs/><w:color w:val="' + V.name + '"/>' + (ar ? '' : '<w:spacing w:val="20"/>') + size(nameSize(list[0].t, o.lang, S))) +
      style('Subtitle', 'Subtitle', '<w:keepNext/>' + band + sp(0, 120, 240) + mid, '<w:color w:val="' + V.role + '"/>' + size(S.role)) +
      style('Contact', 'Contact', band + sp(0, 0, 252) + far, '<w:color w:val="' + V.contact + '"/>' + size(S.small)) +
      // the gold line under it is an empty paragraph three points high, so it ends exactly where the coloured area does
      style('GoldLine', 'Gold line', (fill ? '<w:pBdr>' + edge('left', V.line, PAGE.rim * 8, PAGE.pad) + edge('right', V.line, PAGE.rim * 8, PAGE.pad) + '</w:pBdr>' : '') + '<w:shd w:val="clear" w:color="auto" w:fill="' + V.line + '"/><w:spacing w:before="' + (V.id === 'classic' ? 160 : 0) + '" w:after="0" w:line="60" w:lineRule="exact"/>', size(2)) +
      style('Heading1', 'heading 1', '<w:keepNext/>' + strip + sp(S.before + air, S.after + (V.strip ? 60 : 0), 240) + (V.id === 'classic' ? mid : '') + '<w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:color w:val="' + ACC + '"/>' + size(S.head)) +
      style('Heading2', 'heading 2', '<w:keepNext/>' + sp(S.entry, 0, 252) + '<w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/><w:color w:val="111827"/>' + size(S.base + 1)) +
      style('JobFacts', 'Job facts', sp(10, 50, 252), '<w:color w:val="526175"/>' + size(S.small)) + style('Row', 'Row', sp(0, S.li + 20), '') +
      style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr>' + sp(0, S.li), '') + '</w:styles>';
    var C = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', P = 'http://schemas.openxmlformats.org/package/2006/', name = list[0].t;
    return zip([
      ['[Content_Types].xml', XML + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + C + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + C + 'styles+xml"/><Override PartName="/word/settings.xml" ContentType="' + C + 'settings+xml"/><Override PartName="/word/numbering.xml" ContentType="' + C + 'numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
      ['_rels/.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="' + P + 'relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
      ['docProps/core.xml', XML + '<cp:coreProperties xmlns:cp="' + P + 'metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(name + (ar ? '، سيرة ذاتية' : ', CV')) + '</dc:title><dc:creator>' + esc(name) + '</dc:creator></cp:coreProperties>'],
      ['word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rStyle" Type="' + R + 'styles" Target="styles.xml"/><Relationship Id="rNum" Type="' + R + 'numbering" Target="numbering.xml"/><Relationship Id="rSet" Type="' + R + 'settings" Target="settings.xml"/></Relationships>'],
      ['word/settings.xml', XML + '<w:settings ' + NS + '><w:zoom w:percent="100"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'],
      ['word/styles.xml', styles],
      ['word/numbering.xml', XML + '<w:numbering ' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="240"/></w:pPr><w:rPr>' + font + '<w:color w:val="' + GOLD + '"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'],
      ['word/document.xml', XML + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + V.top + '" w:right="' + PAGE.side + '" w:bottom="' + PAGE.bottom + '" w:left="' + PAGE.side + '" w:header="300" w:footer="300" w:gutter="0"/>' + bidi + '</w:sectPr></w:body></w:document>']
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
  root.FreeCvWord = { word: word, look: look, LOOKS: ['band', 'classic', 'soft'], blocks: blocks, pieces: pieces, ROOM: ROOM, PAGE: PAGE, nameSize: nameSize, GOLD: GOLD, PALE: PALE, COLOR: COLOR, MONTHS: MONTHS, LEVEL: LEVEL };
})(typeof window !== 'undefined' ? window : globalThis);
