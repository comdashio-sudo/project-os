/* The newer try-outs (owner, 2026-12-24: every product of his list of thirty in the store, each with a live try-out and its honest state). Loaded after
   kit.js by a tool that is not sold yet: it shows no price and no buy button, and what a full version would add leads to the form that takes a number.
   The family's colour (<html data-family>) is set in tryout.css. Nothing here reads or sends anything. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var slug = (location.pathname.match(/\/tools\/([a-z0-9-]+)\//) || [])[1] || '';
  var closed = document.documentElement.getAttribute('data-own') === 'closed';
  window.TRYOUT = { slug: slug, closed: closed, lead: '/products/' + slug + '#lead' };
  if (!closed) return;
  // before the tool's own handler: a locked button (export, print, save) asks for a number, it never opens a purchase sheet for something not on sale
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('.lock, [data-full]');
    if (!button || button.closest('[data-own-file-note]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    location.href = window.TRYOUT.lead;
  }, true);
})();
