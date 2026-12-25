/* Profit Lens has no kit.js: the same lock, loaded by engine.js's page and checked by app.js (it refuses to run without it). */

/* Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): while a tool's page says <html data-own="closed">, a buyer cannot run their own file through it, nor type
   their own numbers or text: the ready example stays, marked as one, with the line (shared/storeCatalog.ts OWN_FILE_CLOSED_LINE) and a link to leave a
   number. The example's own views (a filter, a language, a chart's choices) still work. It lives in the files the tool cannot run without (here, and in
   tools/kit/own-lock.js for Profit Lens), so it cannot be skipped while the tool runs. */
var DashioOwnLock = function () {
  var LINE = { ar: 'نراجع دقة الأداة على ملفات أكثر، ونفتح التجربة على ملفك قريباً. اترك رقمك ونخبرك.', en: 'We are checking the tool\'s accuracy on more files, and will open the trial on your own file soon. Leave your number and we will tell you.', ur: 'ہم ٹول کی درستگی مزید فائلوں پر جانچ رہے ہیں، اور جلد آپ کی اپنی فائل پر ٹرائل کھولیں گے۔ اپنا نمبر چھوڑیں، ہم آپ کو بتائیں گے۔' };

  // the switch is in the tool's own page (<html data-own="closed">), written closed and opened only by the build from shared/storeCatalog.ts
  // OWN_FILE_CLOSED (scripts/build-vercel.mjs): a page that is not rewritten, or a script that fails, leaves the tool closed
  if (!document.documentElement || typeof document.documentElement.getAttribute !== 'function' || document.documentElement.getAttribute('data-own') !== 'closed') return;
  var slug = (location.pathname.match(/\/tools\/([a-z0-9-]+)\//) || [])[1] || '';
  // Owner, 2026-12-24 («اجعله يعمل عندما اسحب الكود انا»): the store owner's own account opens a closed tool with a code of his, to judge it on his own files. The
  // server says so (productTrials.access: experimental); this tab then keeps the answer and asks again on every load. The words below stay on the screen, on
  // paper and in every file.
  var KEY = 'dashio-own-preview:' + slug, OWNER = false;
  try { OWNER = sessionStorage.getItem(KEY) === '1'; } catch (e) { }
  function answer(yes) { if (yes === OWNER) return; try { if (yes) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); if ((sessionStorage.getItem(KEY) === '1') === yes) location.reload(); } catch (e) { } }
  if (slug && /^https?:$/.test(location.protocol) && typeof fetch === 'function') {
    var get = function (u) { return fetch(u, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) { return b && b.result && b.result.data && b.result.data.json; }); };
    get('/api/trpc/auth.me').then(function (me) { return me && me.role === 'admin' ? get('/api/trpc/productTrials.access?input=' + encodeURIComponent(JSON.stringify({ json: { product: slug.toUpperCase().replace(/-/g, '_') } }))) : null; })
      .then(function (access) { answer(!!(access && access.experimental === true)); }).catch(function () { answer(false); });
  }
  if (OWNER) {
    var W = { ar: 'تجريبي، لم يجتز فحص الدقة', en: 'EXPERIMENTAL: not yet passed its accuracy check', ur: 'تجرباتی، درستگی کی جانچ پاس نہیں ہوئی' };
    window.DASHIO_EXPERIMENTAL = W;
    var bar = function () {
      var line = document.createElement('div'); line.setAttribute('role', 'note'); line.id = 'dashio-experimental'; line.setAttribute('data-experimental', '');
      line.style.cssText = 'position:sticky;top:0;z-index:9999;padding:8px 14px;background:#3A2D12;color:#FFDDA6;text-align:center;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact';
      document.body.insertBefore(line, document.body.firstChild);
      var say = function () { var l = document.documentElement.lang; line.textContent = W[l] || W.ar; };
      say(); new MutationObserver(say).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      // on paper a fixed line is drawn on every page (the id twice: menu-profit hides everything but its sheet by an id of its own)
      var css = document.createElement('style'); css.textContent = '@media print{#dashio-experimental#dashio-experimental{position:fixed!important;top:0;left:0;right:0;display:block!important}body{padding-top:44px!important}} .dk-top{top:' + line.offsetHeight + 'px}'; document.head.appendChild(css);
    };
    if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
    return;
  }
  var cfg = { line: LINE };
  var LEAVE = { ar: 'اترك رقمك', en: 'Leave your number', ur: 'اپنا نمبر چھوڑیں' };
  var EXAMPLE = { ar: 'هذا مثال جاهز على بيانات اصطناعية.', en: 'This is a ready example on made-up data.', ur: 'یہ فرضی ڈیٹا پر تیار مثال ہے۔' };
  // one line on a newer try-out (tools/kit/tryout.css), so the tool itself is what a phone shows first
  var SHORT = { ar: 'مثال جاهز ببيانات اصطناعية', en: 'Example, made-up data', ur: 'فرضی ڈیٹا پر تیار مثال' };
  var TYPED = /^(text|number|range|search|tel|email|url|date|month|)$/;
  function lang() { var l = document.documentElement.lang; return l === 'en' || l === 'ur' ? l : 'ar'; }
  // what carries the buyer's own data: a file, a typed figure or text; never a button, a choice list or a box
  function lock(root) {
    Array.prototype.forEach.call(root.querySelectorAll('input, textarea, [contenteditable="true"]'), function (el) {
      if (el.closest && el.closest('[data-own-file-note]')) return;
      if (el.tagName === 'INPUT' && el.type === 'file') { el.disabled = true; var zone = el.closest('.drop, label, [role=button]'); if (zone) zone.hidden = true; return; }
      if (el.tagName === 'TEXTAREA' || el.isContentEditable || TYPED.test(el.getAttribute('type') || '')) { if (el.isContentEditable) el.setAttribute('contenteditable', 'false'); else el.readOnly = true; el.setAttribute('aria-readonly', 'true'); el.setAttribute('data-own-file', 'locked'); }
    });
  }
  function close() {
    document.documentElement.setAttribute('data-own-file', 'closed');
    lock(document);
    new MutationObserver(function () { lock(document); }).observe(document.body, { childList: true, subtree: true });
    var note = document.createElement('div');
    note.className = 'own-file-closed'; note.setAttribute('role', 'note'); note.setAttribute('data-own-file-note', '');
    note.style.cssText = 'margin:12px auto;max-width:1100px;padding:12px 14px;border:1px solid rgba(46,211,198,.55);border-radius:12px;background:rgba(46,211,198,.10);line-height:1.7';
    var after = document.querySelector('.hero, header, h1');
    if (after && after.parentNode) after.parentNode.insertBefore(note, after.nextSibling); else document.body.insertBefore(note, document.body.firstChild);
    function draw() {
      var l = lang();
      note.textContent = '';
      var short = document.documentElement.hasAttribute('data-family');
      var b = document.createElement('strong'); b.textContent = short ? SHORT[l] : EXAMPLE[l] + ' '; note.appendChild(b);
      note.appendChild(document.createTextNode(short ? ' · ' : cfg.line[l] + ' '));
      var a = document.createElement('a'); a.href = '/products/' + slug + '#lead'; a.textContent = LEAVE[l]; a.setAttribute('data-cta', 'own-file-lead'); a.style.fontWeight = '700'; a.style.textDecoration = 'underline'; note.appendChild(a);
    }
    draw();
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', close); else close();
};
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', DashioOwnLock); else DashioOwnLock(); }
