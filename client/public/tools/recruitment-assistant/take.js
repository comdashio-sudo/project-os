/* Recruitment Assistant, a file to its lines: PDF (pdf.js, brought in only when one arrives), Word and plain text. Everything happens in this browser; nothing is sent.
   → {lines: [{t, page}]} or {why: 'none' (a picture, or empty) | 'broken' (the file hides its letters) | 'kind' | 'locked' | 'bad' | 'big'} */
(function (root) {
  'use strict';
  var plainXml = function (s) { return s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, function (a, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (a, d) { return String.fromCodePoint(+d); }).replace(/&amp;/g, '&'); };
  /** The paragraphs of a Word part, in order. A table's row is one line when its cells are short, so a date stays with its job. */
  function paragraphs(xml, boxes) {
    boxes = boxes || []; xml = xml.replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/g, '').replace(/<w:(?:del|moveFrom) [\s\S]*?<\/w:(?:del|moveFrom)>/g, '');
    for (var n = -1; n !== boxes.length;) { n = boxes.length; xml = xml.replace(/<w:txbxContent>((?:(?!<w:txbxContent>)[\s\S])*?)<\/w:txbxContent>/g, function (a, inside) { boxes.push(inside); return '\u0002' + (boxes.length - 1) + '\u0003'; }); } // a text box stands inside a paragraph: its lines come after that paragraph's own
    var one = function (p) { // hidden writing is not read: the reader of the paper would not see it either
      p = p.replace(/<w:r[ >](?:(?!<\/w:r>)[\s\S])*?<w:vanish(?: w:val="(?:1|true|on)")?\/>[\s\S]*?<\/w:r>/g, ''); var dot = /<w:numPr>/.test(p) && !/<w:numId w:val="0"\/>/.test(p) ? '• ' : '';
      return plainXml(p.replace(/<w:tab\/>|<w:tab [^>]*\/>(?=[\s\S]*<w:t)/g, '\t').replace(/<w:(?:br|cr)[^>]*\/>/g, '\n').replace(/<w:pPr>[\s\S]*?<\/w:pPr>/g, '').replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '')).split('\n').map(function (t, i) { return (i ? '' : dot) + t.trim(); });
    }, all = function (x) { var out = []; (x.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).forEach(function (p) { one(p).forEach(function (t) { out.push(t.replace(/\u0002\d+\u0003/g, '').trim()); (t.match(/\u0002\d+/g) || []).forEach(function (k) { out = out.concat(paragraphs(boxes[+k.slice(1)], boxes)); }); }); }); return out.filter(function (t) { return t.replace(/•/g, '').trim(); }); };
    var out = [], at = 0, re = /<w:tr[ >](?:(?!<w:tr[ >])[\s\S])*?<\/w:tr>/g, m; while ((m = re.exec(xml))) { out = out.concat(all(xml.slice(at, m.index))); at = m.index + m[0].length; var cells = m[0].split(/<\/w:tc>/).slice(0, -1).map(all).filter(function (c) { return c.length; }); if (cells.length > 1 && cells.every(function (c) { return c.length === 1 && c[0].length < 90; })) out.push(cells.map(function (c) { return c[0]; }).join('\t')); else cells.forEach(function (c) { out = out.concat(c); }); }
    return out.concat(all(xml.slice(at)));
  }
  /** Did every letter of a Word part reach a line? A form of the file we don't know must be refused by name, never read in part. */
  function whole(xml, lines) {
    var seen = xml.replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/g, '').replace(/<w:(?:del|moveFrom) [\s\S]*?<\/w:(?:del|moveFrom)>/g, '').replace(/<w:r[ >](?:(?!<\/w:r>)[\s\S])*?<w:vanish(?: w:val="(?:1|true|on)")?\/>[\s\S]*?<\/w:r>/g, ''), count = function (t) { return (t.match(/[\p{L}\p{N}]/gu) || []).length; };
    return count(lines.join('')) >= count(plainXml((seen.match(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>/g) || []).join('')));
  }
  var script = function (src) { return new Promise(function (yes, no) { var s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = no; document.head.appendChild(s); }); }, pdf = null, zip = null;
  function word(bytes) {
    zip = zip || (root.XLSX ? Promise.resolve() : script('../kit/vendor/xlsx.full.min.js')); return zip.then(function () {
      var box; try { box = root.XLSX.CFB.read(bytes, { type: 'array' }); } catch (e) { return { why: 'bad' }; } var part = function (n) { var f = root.XLSX.CFB.find(box, n); return f ? new TextDecoder().decode(new Uint8Array(f.content)) : ''; };
      if (root.XLSX.CFB.find(box, '/EncryptedPackage')) return { why: 'locked' }; var body = part('/word/document.xml'); if (!body) return { why: 'kind' }; var main = paragraphs(body); if (!whole(body, main)) return { why: 'broken' };
      var heads = [1, 2, 3].map(function (n) { return part('/word/header' + n + '.xml'); }).filter(Boolean).map(paragraphs), lines = [], seen = {}; heads.concat([main]).forEach(function (l, k) { l.forEach(function (t) { if (k < heads.length && seen[t]) return; seen[t] = 1; lines.push({ t: t, page: 0 }); }); });
      return lines.length && lines.map(function (l) { return l.t; }).join('').length >= 40 ? { lines: lines } : { why: 'none' };
    });
  }
  function paper(bytes) {
    pdf = pdf || import(new URL('vendor/pdf.min.mjs', document.baseURI).href).then(function (lib) { lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href; return lib; }); pdf.catch(function () { pdf = null; });
    return pdf.then(function (lib) { return root.CvPdf.read(lib, bytes); }).then(function (r) { if (!r.ok) return { why: r.why }; var lines = []; r.pages.forEach(function (p, i) { p.forEach(function (t) { lines.push({ t: t, page: i + 1 }); }); }); return { lines: lines }; }, function (e) { if (e && e.name === 'PasswordException') return { why: 'locked' }; if (e && /import|fetch|module/i.test(String(e.message))) throw e; return { why: 'bad' }; });
  }
  function text(t) { var l = t.replace(/\r/g, '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { t: x, page: 0 }; }); return l.map(function (x) { return x.t; }).join('').length >= 40 ? { lines: l } : { why: 'none' }; }
  /** One file. A file is known by what is in it, not by its name. */
  function read(file) {
    if (file.size > 12 * 1024 * 1024) return Promise.resolve({ why: 'big' }); return file.arrayBuffer().then(function (b) {
      var u = new Uint8Array(b), at = String.fromCharCode.apply(null, u.subarray(0, 1024)); if (at.indexOf('%PDF') >= 0) return paper(u); if (at.slice(0, 2) === 'PK') return word(u); if (u[0] === 0xd0 && u[1] === 0xcf) return { why: 'kind' };
      if (!/\.(txt|text|md)$/i.test(file.name)) return { why: 'kind' }; var t; try { t = new TextDecoder(u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(u); } catch (e) { t = new TextDecoder('windows-1256').decode(u); } return text(t);
    });
  }
  root.HireTake = { read: read, paragraphs: paragraphs, whole: whole, text: text }; if (typeof module !== 'undefined' && module.exports) module.exports = root.HireTake;
})(typeof window !== 'undefined' ? window : globalThis);
