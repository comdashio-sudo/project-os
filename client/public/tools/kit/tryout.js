/* The newer try-outs (owner, 2026-12-24: every product of his list of thirty in the store, each with a live try-out and its honest state). Loaded after
   kit.js by a tool that is not sold yet: it shows no price and no buy button, and what a full version would add leads to the form that takes a number.
   The family's colour (<html data-family>) is set in tryout.css. Nothing here reads or sends anything. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var slug = (location.pathname.match(/\/tools\/([a-z0-9-]+)\//) || [])[1] || '';
  var closed = document.documentElement.getAttribute('data-own') === 'closed';
  window.TRYOUT = { slug: slug, closed: closed, lead: '/products/' + slug + '#lead' };
  /** A figure with − and + beside it: the ready example answers to the two buttons while the tool is closed to typed figures (kit.js locks the box), and to
      typing as well once it is open. o = {label, value, step, min, max, dec, unit, on(value)} */
  window.TRYOUT.stepper = function (o) {
    var box = document.createElement('div'); box.className = 'stp';
    var id = 'stp' + (window.TRYOUT.n = (window.TRYOUT.n || 0) + 1), v = o.value;
    var lab = document.createElement('label'); lab.htmlFor = id; lab.textContent = o.label; box.appendChild(lab);
    var row = document.createElement('div'); row.className = 'stp-row'; box.appendChild(row);
    var input = document.createElement('input'); input.id = id; input.type = 'text'; input.inputMode = 'decimal'; input.dir = 'ltr';
    function show() { input.value = DK.fmt(v, o.dec || 0); less.disabled = o.min !== undefined && v <= o.min; more.disabled = o.max !== undefined && v >= o.max; }
    function set(next) { next = Math.round(next * 1e6) / 1e6; if (o.min !== undefined) next = Math.max(o.min, next); if (o.max !== undefined) next = Math.min(o.max, next); if (next === v) { show(); return; } v = next; show(); o.on(v); }
    function button(sign, word) { var b = document.createElement('button'); b.type = 'button'; b.textContent = sign; b.setAttribute('aria-label', word + ' ' + o.label); return b; }
    var less = button('−', DK.lang === 'en' ? 'Less' : 'أنقص'), more = button('+', DK.lang === 'en' ? 'More' : 'زد');
    less.addEventListener('click', function () { set(v - o.step); }); more.addEventListener('click', function () { set(v + o.step); });
    input.addEventListener('change', function () { if (!input.readOnly) set(DK.num(input.value, v)); });
    row.appendChild(less); row.appendChild(input); if (o.unit) { var u = document.createElement('span'); u.textContent = o.unit; row.appendChild(u); } row.appendChild(more); show();
    return box;
  };
  /** Whole riyals with the sign kept on the figure's own side in Arabic. */
  window.TRYOUT.money = function (n) { var r = Math.round(n), t = DK.fmt(Math.abs(r), 0); if (r < 0) t = '\u2066\u2212' + t + '\u2069'; return DK.lang === 'en' ? 'SAR ' + t : t + ' ر.س'; };
  window.TRYOUT.el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  // open for a free try with its files (Tryout.open): nothing is held back and nothing is on sale, so there is no «full version» to ask for (tryout.css)
  if (!closed) { document.documentElement.setAttribute('data-free', ''); return; }
  // before the tool's own handler: a locked button (export, print, save) asks for a number, it never opens a purchase sheet for something not on sale
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('.lock, [data-full]');
    if (!button || button.closest('[data-own-file-note]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    location.href = window.TRYOUT.lead;
  }, true);
})();
