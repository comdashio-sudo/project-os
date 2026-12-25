/* Profit Lens in the DASHIO store (/tools/profit-lens/). Adds the full-version button: the buyer's Excel file.
   The store's server decides: a signed-in visitor whose purchase was recorded (productTrials.access → "paid") downloads it;
   anyone else is sent to the product page to buy, where it says how to subscribe now. While the tool is closed to buyers' own data
   (<html data-own="closed">) nothing is on sale, so the button leads to the form that takes a number (#lead) and says that. No price is written here. */
(function () {
  'use strict';
  var row = document.getElementById('copy') && document.getElementById('copy').parentNode;
  if (!row) return;
  var btn = document.createElement('a'); btn.className = 'btn'; btn.id = 'full';
  btn.setAttribute('style', 'display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid #2ED3C6;color:#2ED3C6;text-decoration:none;font-weight:600');
  row.insertBefore(btn, row.children[1] || null);
  var paid = false, closed = document.documentElement.getAttribute('data-own') === 'closed';
  var tell = { ar: 'أخبرني حين تُفتح لأرقامي', en: 'Tell me when it opens to my figures' };
  var words = { ar: ['ملف Excel الكامل (النسخة الكاملة)', 'نزّل ملف Excel'], en: ['Full Excel file (full version)', 'Download the Excel file'] };
  function lang() { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }
  function paint() {
    btn.textContent = closed && !paid ? tell[lang()] : words[lang()][paid ? 1 : 0];
    if (paid) { btn.href = 'ProfitLens-DASHIO.xlsx'; btn.setAttribute('download', 'ProfitLens-DASHIO.xlsx'); }
    else { btn.href = '/products/profit-lens#' + (closed ? 'lead' : 'buy'); btn.removeAttribute('download'); }
  }
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  paint();
  var get = function (u) { return fetch(u, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }); };
  var access = '/api/trpc/productTrials.access?input=' + encodeURIComponent(JSON.stringify({ json: { product: 'PROFIT_LENS' } }));
  try {
    get('/api/trpc/auth.me').then(function (me) { return me && me.result && me.result.data && me.result.data.json ? get(access) : null; })
      .then(function (b) { if (b && b.result && b.result.data && b.result.data.json && b.result.data.json.state === 'paid' && !b.result.data.json.experimental) { paid = true; paint(); } }).catch(function () { });
  } catch (e) { }
})();
