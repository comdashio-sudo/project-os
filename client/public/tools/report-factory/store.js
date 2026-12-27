/* Report Factory, the shelf: the reports, their closed periods and the very files that were made, kept in this browser (IndexedDB) and sent nowhere.
   A copy file carries all of it to another device. Every call answers with a promise; when the browser refuses to keep anything, `ok` says so and the page tells the person. */
(function (root) {
  'use strict';
  var NAME = 'dashio-report-factory', db = null, mem = {}, S = { ok: true };
  function open() { return new Promise(function (yes) { if (db) return yes(db); try { var q = root.indexedDB.open(NAME, 1); q.onupgradeneeded = function () { q.result.createObjectStore('kv'); }; q.onsuccess = function () { db = q.result; yes(db); }; q.onerror = q.onblocked = function () { S.ok = false; yes(null); }; } catch (e) { S.ok = false; yes(null); } }); }
  function run(mode, work) { return open().then(function (d) { return new Promise(function (yes, no) { if (!d) return yes(undefined); var t = d.transaction('kv', mode), q = work(t.objectStore('kv')); t.oncomplete = function () { yes(q && q.result); }; t.onerror = t.onabort = function () { no(t.error || new Error('store')); }; }); }); }
  S.get = function (k) { return run('readonly', function (s) { return s.get(k); }).then(function (v) { return S.ok ? v : mem[k]; }); };
  S.put = function (k, v) { mem[k] = v; return run('readwrite', function (s) { return s.put(v, k); }).catch(function (e) { S.ok = false; throw e; }); };
  /** Several things written together or not at all: a closed period is never kept without its files. */
  S.all = function (pairs) { pairs.forEach(function (p) { mem[p[0]] = p[1]; }); return run('readwrite', function (s) { pairs.forEach(function (p) { if (p[1] === undefined) s.delete(p[0]); else s.put(p[1], p[0]); }); }).catch(function (e) { S.ok = false; throw e; }); };
  S.clear = function () { mem = {}; return run('readwrite', function (s) { return s.clear(); }); };
  var to64 = function (b) { var s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }, from64 = function (t) { var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  var fileKey = S.fileKey = function (rep, id) { return 'files:' + rep + ':' + id; };
  /** Everything as one text. */
  S.copy = function (state) {
    var keys = []; state.reports.forEach(function (r) { r.book.closed.forEach(function (p) { if (!p.history) keys.push(fileKey(r.id, p.id)); }); });
    return Promise.all(keys.map(S.get)).then(function (l) { var files = {}; l.forEach(function (f, i) { if (f) files[keys[i]] = { word: to64(f.word), excel: to64(f.excel), name: f.name }; }); return JSON.stringify({ app: NAME, v: 1, state: state, files: files }); });
  };
  /** A copy file brought here. A report that is already here is replaced only by a copy that holds every period closed here; anything else is said, not merged. → {state, files: [[key, value]], took, kept} or null */
  S.merge = function (state, text) {
    var o; try { o = JSON.parse(text); } catch (e) { return null; } if (!o || o.app !== NAME || !o.state || !Array.isArray(o.state.reports)) return null;
    var out = { state: { v: 1, active: o.state.active, reports: state.reports.slice() }, files: [], took: 0, kept: 0 };
    o.state.reports.forEach(function (r) {
      var i = -1; out.state.reports.forEach(function (x, k) { if (x.id === r.id) i = k; }); var here = i >= 0 ? out.state.reports[i] : null, mark = function (p) { return p.id + '|' + p.at + '|' + (p.print || ''); };
      if (here && !here.book.closed.every(function (p) { return r.book.closed.some(function (z) { return mark(z) === mark(p); }); })) { out.kept++; return; }
      if (here) out.state.reports[i] = r; else out.state.reports.push(r); out.took++; r.book.closed.forEach(function (p) { var f = (o.files || {})[fileKey(r.id, p.id)]; if (f) out.files.push([fileKey(r.id, p.id), { word: from64(f.word), excel: from64(f.excel), name: f.name }]); });
    });
    if (!out.state.reports.some(function (r) { return r.id === out.state.active; })) out.state.active = (out.state.reports[0] || {}).id || null; return out;
  };
  root.ReportStore = S; if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
