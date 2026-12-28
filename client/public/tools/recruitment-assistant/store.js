/* Recruitment Assistant, the drawer: the job and the text of the CVs, kept in this browser (IndexedDB) and sent nowhere, so closing the page loses no work.
   What was not touched for thirty days is thrown away when the page is next opened: these are other people's CVs. `ok` says whether this browser keeps anything. */
(function (root) {
  'use strict';
  var NAME = 'dashio-recruitment', DAYS = 30, db = null, S = { ok: true, days: DAYS };
  function open() { return new Promise(function (yes) { if (db) return yes(db); try { var q = root.indexedDB.open(NAME, 1); q.onupgradeneeded = function () { q.result.createObjectStore('kv'); }; q.onsuccess = function () { db = q.result; yes(db); }; q.onerror = q.onblocked = function () { S.ok = false; yes(null); }; } catch (e) { S.ok = false; yes(null); } }); }
  function run(mode, work) { return open().then(function (d) { return new Promise(function (yes, no) { if (!d) return yes(undefined); var t = d.transaction('kv', mode), q = work(t.objectStore('kv')); t.oncomplete = function () { yes(q && q.result); }; t.onerror = t.onabort = function () { no(t.error || new Error('store')); }; }); }); }
  S.fresh = function (kept, now) { return !!kept && kept.v === 1 && now - kept.at < DAYS * 864e5 && now >= kept.at - 864e5; };
  S.load = function () { return run('readonly', function (s) { return s.get('work'); }).then(function (v) { if (!v) return null; if (S.fresh(v, Date.now())) return v; return S.wipe().then(function () { return null; }); }).catch(function () { S.ok = false; return null; }); };
  S.save = function (work) { return run('readwrite', function (s) { return s.put(Object.assign({ v: 1, at: Date.now() }, work), 'work'); }).catch(function () { S.ok = false; }); };
  S.wipe = function () { return run('readwrite', function (s) { return s.clear(); }).catch(function () { S.ok = false; }); };
  root.HireStore = S; if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
