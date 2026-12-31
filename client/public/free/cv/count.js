/* How many people open the free CV page and download from it (coordinator's order, 2026-12-28: the page was missing from the store's visit counter, so nobody could say what the
   launch video brought). The same Vercel Web Analytics as the rest of the store (client/src/lib/visitStats.ts): no cookies, nothing about a person.
   This page has a rule of its own: a CV can stand in its address, after the # («انسخ رابطاً فيه سيرتي»). So an event leaves with the origin, the path and the utm_* tags,
   never the #, any other part of the query or the name of a downloaded file; one whose address can't be read isn't sent. Nothing here reads the form or the saved CV. */
(function () {
  'use strict';
  var SCRIPT = '/_vercel/insights/script.js', LIVE = /^(?:dashio\.tasleemsa\.com|[a-z0-9-]+\.vercel\.app)$/i;
  function address(raw) {
    try {
      var url = new URL(raw), kept = new URLSearchParams();
      url.searchParams.forEach(function (value, key) { if (/^utm_(source|medium|campaign|term|content)$/.test(key) && /^[\w.-]{1,60}$/.test(value)) kept.set(key, value); });
      var query = kept.toString(); return url.origin + url.pathname + (query ? '?' + query : '');
    } catch (e) { return ''; }
  }
  function before(event) { var url = address(event.url), out = {}; if (!url) return null; for (var key in event) out[key] = event[key]; out.url = url; return out; }
  window.FreeCvCount = { address: address, before: before };
  // Vercel serves its script on its own deployments alone; anywhere else the path answers with a page and the browser logs an error
  if (!LIVE.test(location.hostname) || window.va) return;
  window.va = function () { (window.vaq = window.vaq || []).push(Array.prototype.slice.call(arguments)); };
  window.va('beforeSend', before); // first in the queue, so the first page view is covered too
  var script = document.createElement('script'); script.defer = true; script.src = SCRIPT; document.head.appendChild(script);
  document.addEventListener('click', function (event) {
    var at = event.target && event.target.closest ? event.target.closest('[data-cta],a[download]') : null; if (!at) return;
    var name = at.hasAttribute('download') ? 'free-cv-word' : at.getAttribute('data-cta') || ''; // the file's own name holds the visitor's: it is not read
    if (/^[a-z0-9-]{1,40}$/.test(name)) window.va('event', { name: 'cta', data: { cta: name, path: '/free/cv' } });
  }, true);
})();
