/* Instant Dashboard V7, step 1: file bytes -> grids that keep every cell as the buyer wrote it, with its real row number.
   Why its own step: a spreadsheet library that "helps" by converting text to numbers is how 149,50 became 14,950. Here a CSV is
   split by our own parser and stays text; an Excel cell keeps its stored value; only the shared reader (DK) decides what a text means.
   Pure: no DOM, no network. window.DashRead in the browser, require() in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kit.js'), require('../kit/vendor/xlsx.full.min.js'));
  else root.DashRead = factory(root.DK, root.XLSX);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, XLSX) {
  'use strict';
  const lib = () => (XLSX = XLSX || (typeof window !== 'undefined' && window.XLSX)); // in the page the library arrives with the first Excel file
  const MAX_BYTES = 40 * 1024 * 1024;
  function fail(code, extra) { const e = new Error(code); e.code = code; Object.assign(e, extra || {}); return e; }
  /** A cell whose value exists in the file but can't be read: an Excel error (#REF!) or a formula Excel never calculated. */
  function Unread(kind, text) { this.kind = kind; this.text = text; }
  Unread.prototype.toString = function () { return this.text; };

  /* ---------- what kind of file is it (from the bytes, never from the name) ---------- */
  function sniff(u8) {
    if (!u8.length) return 'empty';
    const h = Array.from(u8.subarray(0, 8)).map(b => b.toString(16).padStart(2, '0')).join('');
    if (/^504b0304|^504b0506/.test(h)) return 'zip';
    if (/^d0cf11e0/.test(h)) return 'cfb';
    if (/^25504446/.test(h)) return 'pdf';
    if (/^(89504e47|ffd8ff|47494638|424d)/.test(h) || (/^52494646/.test(h) && String.fromCharCode.apply(null, u8.subarray(8, 12)) === 'WEBP')) return 'image';
    const head = decode(u8.subarray(0, 4000)).text.trim().slice(0, 600).toLowerCase();
    if (/^(<!doctype html|<html|<table|<head|<meta|<\?xml[^>]*>\s*<(html|table))/.test(head)) return 'html';
    if (/^<\?xml/.test(head)) return 'xml';
    return 'text';
  }
  /** Text of a CSV: UTF-8 (with or without BOM), UTF-16, or the Windows Arabic / Western code pages older systems still export. */
  function decode(u8) {
    if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) return { text: new TextDecoder('utf-8').decode(u8.subarray(3)), enc: 'utf-8' };
    if (u8[0] === 0xFF && u8[1] === 0xFE) return { text: new TextDecoder('utf-16le').decode(u8.subarray(2)), enc: 'utf-16' };
    if (u8[0] === 0xFE && u8[1] === 0xFF) return { text: new TextDecoder('utf-16be').decode(u8.subarray(2)), enc: 'utf-16' };
    let zeros = 0; const n = Math.min(u8.length, 400); for (let i = 1; i < n; i += 2) if (u8[i] === 0) zeros++;
    if (n > 20 && zeros > n / 5) return { text: new TextDecoder('utf-16le').decode(u8), enc: 'utf-16' };
    try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(u8), enc: 'utf-8' }; } catch (e) { /* a cut character at the end of a sniffed slice is not a reason to leave UTF-8 */ }
    const loose = new TextDecoder('utf-8').decode(u8), bad = (loose.match(/\uFFFD/g) || []).length, hi = u8.reduce((s, b) => s + (b > 127 ? 1 : 0), 0);
    if (bad <= 2 && hi > 20) return { text: loose, enc: 'utf-8' };
    const ar = new TextDecoder('windows-1256').decode(u8), letters = (ar.match(/[\u0621-\u064A]/g) || []).length;
    return letters > hi * 0.5 ? { text: ar, enc: 'windows-1256' } : { text: new TextDecoder('windows-1252').decode(u8), enc: 'windows-1252' };
  }

  /* ---------- CSV ---------- */
  function split(text, delim) {
    const rows = []; let row = [], cur = '', q = false, line = 1, start = 1, wasQ = false;
    const endCell = () => { row.push(wasQ ? cur : cur); cur = ''; wasQ = false; };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else { if (ch === '\n') line++; cur += ch; }
        continue;
      }
      if (ch === '"' && cur.trim() === '') { q = true; wasQ = true; cur = ''; continue; }
      if (ch === delim) { endCell(); continue; }
      if (ch === '\r') { if (text[i + 1] !== '\n') { endCell(); rows.push({ r: start, c: row }); row = []; line++; start = line; } continue; }
      if (ch === '\n') { endCell(); rows.push({ r: start, c: row }); row = []; line++; start = line; continue; }
      cur += ch;
    }
    if (cur !== '' || row.length) { endCell(); rows.push({ r: start, c: row }); }
    return rows;
  }
  const lastFilled = c => { let n = c.length; while (n && String(c[n - 1]).trim() === '') n--; return n; };
  /** The delimiter that gives the header and the rows the same number of fields. */
  function pickDelim(text) {
    const cut = text.length > 60000 ? text.slice(0, text.lastIndexOf('\n', 60000)) : text; let best = null;
    const count = (v, ch) => v.split(ch).length - 1;
    [';', '\t', ',', '|'].forEach(d => {
      const rows = split(cut, d).filter(x => lastFilled(x.c)); if (!rows.length) return;
      const cnt = {}; rows.forEach(x => { if (x.c.length > 1) cnt[x.c.length] = (cnt[x.c.length] || 0) + 1; });
      const mode = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || b - a)[0]; if (!mode) return;
      const fit = rows.filter(x => x.c.length === mode), head = rows.filter(x => { const f = x.c.slice(0, lastFilled(x.c)); return f.length > 1 && f.every(v => !isNum(v) || !v.trim()); }).sort((a, b) => b.c.length - a.c.length)[0];
      // a wrong split leaves the real delimiter inside the cells, the same number of times on nearly every line
      const inside = Math.max.apply(null, [';', '\t', '|', ','].filter(o => o !== d && !(o === ',' && d !== '|')).map(o => fit.filter(x => x.c.some(v => count(v, o) >= 1)).length / fit.length));
      const score = fit.length / rows.length * Math.sqrt(mode) * (head && head.c.length === mode ? 1 : head ? 0.7 : 0.5) * (inside > 0.7 ? 0.15 : 1);
      if (!best || score > best.score + 1e-9) best = { d: d, score: score };
    });
    return best ? best.d : ',';
  }
  const isNum = s => { const r = DK.readings(s); return !r.text; };
  /** A comma file whose amounts carry unquoted commas (…,Coffee,1,200.00) has rows with one field too many. The two halves are
      joined only when one single position explains every such row; otherwise the row is marked broken and its figures are not used. */
  function repair(rows, delim) {
    const body = rows.filter(x => lastFilled(x.c) > 1); if (body.length < 2) return { repaired: 0, broken: 0 };
    const head = body.slice(0, 40).filter(x => { const f = x.c.slice(0, lastFilled(x.c)); return f.filter(v => String(v).trim() && !isNum(v)).length >= Math.max(2, f.length * 0.6); }).sort((p, q) => { const t = z => z.c.filter(v => v.trim() && isNum(v)).length; return t(p) - t(q) || lastFilled(q.c) - lastFilled(p.c); })[0] || body[0];
    const W = lastFilled(head.c), over = body.filter(x => lastFilled(x.c) > W && x.c.length > head.c.length); // a last column without a heading is a column, not a broken row
    if (!over.length) return { repaired: 0, broken: 0 };
    if (delim !== ',' || over.some(x => lastFilled(x.c) !== W + 1)) { over.forEach(x => { x.broken = true; }); return { repaired: 0, broken: over.length }; }
    const okAt = (c, i) => { const a = String(c[i]).trim(), b = String(c[i + 1]).trim(); return /(^|\D)\d{1,3}$/.test(a) && /^\d{3}(\.\d+)?\D{0,6}$/.test(b) || /\d$/.test(a) && /^\d{1,2}$/.test(b) && !/[.\-\/]\d+$/.test(a.replace(/^.*\s/, '')); };
    const pos = []; for (let i = 0; i < W; i++) if (over.every(x => okAt(x.c, i))) pos.push(i);
    if (pos.length !== 1) { over.forEach(x => { x.broken = true; }); return { repaired: 0, broken: over.length }; }
    over.forEach(x => { x.c.splice(pos[0], 2, x.c[pos[0]].trim() + ',' + x.c[pos[0] + 1].trim()); x.repaired = true; });
    return { repaired: over.length, broken: 0 };
  }
  function readText(name, text, enc) {
    let t = text.replace(/^\uFEFF/, ''), off = 0, d = null;
    const sep = t.match(/^sep=(.)\r?\n/i); if (sep) { d = sep[1]; t = t.slice(sep[0].length); off = 1; }
    d = d || pickDelim(t);
    const rows = split(t, d); if (off) rows.forEach(x => { x.r += off; });
    const fix = repair(rows, d);
    rows.forEach(x => { x.c = x.c.map(v => (v.trim() === '' ? null : v)); });
    return { file: name, kind: 'csv', enc: enc, delim: d, sheets: [{ file: name, name: '', kind: 'csv', rows: rows, repaired: fix.repaired, broken: fix.broken, cur: {}, calc: 0 }] };
  }

  /* ---------- Excel ---------- */
  const CODE = { 'ر.س': 'SAR', 'ريال': 'SAR', '﷼': 'SAR', 'sar': 'SAR', 'sr': 'SAR', '$': 'USD', 'usd': 'USD', 'us$': 'USD', '€': 'EUR', 'eur': 'EUR', '£': 'GBP', 'gbp': 'GBP', 'aed': 'AED', 'د.إ': 'AED', 'dhs': 'AED', 'dh': 'AED', 'درهم': 'AED', 'kwd': 'KWD', 'kd': 'KWD', 'د.ك': 'KWD', 'bhd': 'BHD', 'bd': 'BHD', 'د.ب': 'BHD', 'qar': 'QAR', 'qr': 'QAR', 'ر.ق': 'QAR', 'omr': 'OMR', 'ر.ع': 'OMR', 'egp': 'EGP', 'ج.م': 'EGP', 'جنيه': 'EGP', 'دولار': 'USD', 'يورو': 'EUR', 'دينار': 'KWD' };
  /** The currency a text or a number format names, or null. */
  function currencyOf(s) {
    const t = String(s || '').toLowerCase().replace(/[\u200e\u200f]/g, ''); let hit = null, len = 0;
    Object.keys(CODE).forEach(k => {
      if (k.length <= len) return;
      const i = t.indexOf(k); if (i < 0) return;
      const letters = /^[a-z]+$/.test(k); // «sr» inside a word is not a currency
      if (letters && (/[a-z]/.test(t[i - 1] || '') || /[a-z]/.test(t[i + k.length] || ''))) return;
      hit = CODE[k]; len = k.length;
    });
    return hit;
  }
  /** Works out a formula the file holds without a stored result (files written by programs, never opened in Excel).
      Only + − × ÷, brackets, SUM, PRODUCT and ROUND on the same sheet; anything else stays unread. */
  function evaluator(ws) {
    const busy = {};
    function val(addr) {
      const c = ws[addr]; if (!c) return 0;
      if (c.v !== undefined && c.v !== null && c.t !== 'z') { if (c.t === 'n') return c.v; if (c.t === 's' && c.v === '') return 0; throw 0; }
      if (!c.f || busy[addr]) throw 0;
      busy[addr] = 1; const v = run(c.f); busy[addr] = 0; return v;
    }
    function range(a, b) { const s = XLSX.utils.decode_range(a + ':' + b), out = []; if ((s.e.r - s.s.r + 1) * (s.e.c - s.s.c + 1) > 200000) throw 0; for (let r = s.s.r; r <= s.e.r; r++) for (let c = s.s.c; c <= s.e.c; c++) { const k = XLSX.utils.encode_cell({ r: r, c: c }), x = ws[k]; if (x && (x.t === 'n' || (x.f && (x.v === undefined || x.t === 'z')))) out.push(val(k)); } return out; }
    function run(f) {
      const tk = f.replace(/\$/g, '').match(/[A-Z]{1,3}\d+|[A-Z]+(?=\()|\d+(?:\.\d+)?|[-+*\/(),:]|\S/gi); let p = 0;
      const eat = x => { if (tk[p] !== x) throw 0; p++; };
      function expr() { let v = term(); while (tk[p] === '+' || tk[p] === '-') { const o = tk[p++], b = term(); v = o === '+' ? v + b : v - b; } return v; }
      function term() { let v = fac(); while (tk[p] === '*' || tk[p] === '/') { const o = tk[p++], b = fac(); if (o === '/' && !b) throw 0; v = o === '*' ? v * b : v / b; } return v; }
      function args() { const a = []; for (;;) { if (/^[A-Z]{1,3}\d+$/i.test(tk[p]) && tk[p + 1] === ':') { a.push(range(tk[p], tk[p + 2])); p += 3; } else a.push([expr()]); if (tk[p] === ',') { p++; continue; } break; } return a; }
      function fac() {
        const t = tk[p++]; if (t === undefined) throw 0;
        if (t === '-') return -fac(); if (t === '+') return fac();
        if (t === '(') { const v = expr(); eat(')'); return v; }
        if (/^\d/.test(t)) return Number(t);
        if (/^[A-Z]{1,3}\d+$/i.test(t)) return val(t.toUpperCase());
        const fn = t.toUpperCase(); if (['SUM', 'PRODUCT', 'ROUND'].indexOf(fn) < 0) throw 0;
        eat('('); const a = args(); eat(')');
        if (fn === 'ROUND') { const m = Math.pow(10, a[1][0]); return Math.round(a[0][0] * m + (a[0][0] < 0 ? -1e-9 : 1e-9)) / m; }
        const flat = [].concat.apply([], a); return fn === 'SUM' ? flat.reduce((x, y) => x + y, 0) : flat.reduce((x, y) => x * y, 1);
      }
      const v = expr(); if (p !== tk.length || !isFinite(v)) throw 0; return v;
    }
    return run;
  }
  function serialDate(v, base1904) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v + (base1904 ? 1462 : 0)) * 864e5);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
  }
  function readBook(name, u8, html) {
    let wb;
    if (!lib()) throw fail('needsLibrary');
    try { wb = XLSX.read(html ? html : u8, { type: html ? 'string' : 'array', cellNF: true, cellFormula: true, cellDates: false, cellStyles: true, sheetStubs: true, raw: !!html }); }
    catch (e) { throw fail(/password|encrypt/i.test(String(e && e.message)) ? 'locked' : 'bad'); }
    const b1904 = !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904), vis = (wb.Workbook && wb.Workbook.Sheets) || [], sheets = [];
    wb.SheetNames.forEach((sn, si) => {
      const ws = wb.Sheets[sn]; if (!ws || !ws['!ref']) return;
      const R = XLSX.utils.decode_range(ws['!ref']), ev = evaluator(ws), rows = [], cur = {}, meta = ws['!rows'] || []; let calc = 0;
      for (let r = R.s.r; r <= R.e.r; r++) {
        const c = []; let any = false;
        for (let k = 0; k <= R.e.c; k++) {
          const addr = XLSX.utils.encode_cell({ r: r, c: k }), x = ws[addr]; let v = null;
          if (x) {
            if (x.t === 'e') v = new Unread('error', x.w || '#ERR');
            else if (x.f && (x.v === undefined || x.v === null || x.t === 'z' || (x.t === 's' && x.v === ''))) { try { v = ev(x.f); calc++; } catch (e) { v = /^"?"?$/.test(x.f) ? null : new Unread('formula', '=' + x.f); } }
            else if (x.t === 'n') {
              const isD = x.z && typeof x.z === 'string' && XLSX.SSF && XLSX.SSF.is_date(x.z);
              if (isD && x.v >= 1) v = serialDate(x.v, b1904);
              else if (isD) v = XLSX.SSF.format('hh:mm', x.v);
              else { v = x.v; if (x.z && /[$€£]|\[\$|"/.test(x.z)) { const cc = currencyOf(x.z); if (cc) cur[r + ':' + k] = cc; } }
            }
            else if (x.t === 'd') { const d = new Date(x.v); v = isNaN(d) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12); }
            else if (x.t === 'b') v = x.v ? 'TRUE' : 'FALSE';
            else if (x.v !== undefined && x.v !== null) v = String(x.v);
            if (typeof v === 'string' && v.trim() === '') v = null;
          }
          if (v !== null) any = true; c.push(v);
        }
        rows.push({ r: r + 1, c: c, hidden: !!(meta[r] && meta[r].hidden), any: any });
      }
      // a cell merged down several rows stands for all of them, except a number, which is one amount and is counted once
      (ws['!merges'] || []).forEach(m => {
        if (m.e.r === m.s.r || m.e.r - m.s.r > 5000) return; const top = rows[m.s.r - R.s.r], v = top && top.c[m.s.c];
        if (v === null || v === undefined || typeof v === 'number' || (typeof v === 'string' && isNum(v))) return;
        for (let r = m.s.r + 1; r <= m.e.r; r++) { const x = rows[r - R.s.r]; if (x && x.c[m.s.c] === null) { x.c[m.s.c] = v; x.filled = (x.filled || 0) + 1; } }
      });
      sheets.push({ file: name, name: sn, kind: 'xlsx', hidden: !!(vis[si] && vis[si].Hidden), rows: rows, cur: cur, calc: calc, repaired: 0, broken: 0, across: (ws['!merges'] || []).filter(m => m.e.c > m.s.c).map(m => ({ r: m.s.r + 1, a: m.s.c, b: m.e.c })) });
    });
    return { file: name, kind: 'xlsx', sheets: sheets };
  }
  /** name + bytes -> {file, kind, sheets:[{file, name, rows:[{r, c:[…], hidden, broken}], cur, …}]}. Throws an error whose .code says why not. */
  function read(name, bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8.length > MAX_BYTES) throw fail('big');
    const k = sniff(u8);
    if (k === 'empty' || k === 'pdf' || k === 'image') throw fail(k);
    if (k === 'text') { const d = decode(u8); if (!d.text.trim()) throw fail('empty'); if (/\u0000/.test(d.text.slice(0, 2000))) throw fail('bad'); return readText(name, d.text, d.enc); }
    if (k === 'html') return readBook(name, u8, decode(u8).text);
    return readBook(name, u8, null);
  }
  /** The same shape from an array of arrays (the built-in examples). */
  function fromRows(aoa, name) { return { file: name || '', kind: 'rows', sheets: [{ file: name || '', name: '', kind: 'rows', rows: aoa.map((c, i) => ({ r: i + 1, c: (c || []).map(v => (v === undefined || v === '' ? null : v)) })), cur: {}, calc: 0, repaired: 0, broken: 0 }] }; }
  return { read: read, fromRows: fromRows, sniff: sniff, decode: decode, Unread: Unread, currencyOf: currencyOf, MAX_BYTES: MAX_BYTES, split: split, pickDelim: pickDelim };
});
