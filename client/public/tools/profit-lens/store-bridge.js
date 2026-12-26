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
  // not on sale yet (shared/storeCatalog.ts SALE_HELD, coordinator 2026-12-25): the page works on typed figures, free; the full version's button leads to the form
  var held = true;
  var tell = { ar: 'أخبرني حين تُفتح لأرقامي', en: 'Tell me when it opens to my figures', ur: 'جب یہ میرے اعداد کے لیے کھلے تو مجھے بتائیں' };
  var soon = { ar: 'ملف Excel الكامل: أخبرني حين يُفتح البيع', en: 'Full Excel file: tell me when sale opens', ur: 'مکمل Excel فائل: فروخت شروع ہونے پر مجھے بتائیں' };
  var words = { ar: ['ملف Excel الكامل (النسخة الكاملة)', 'نزّل ملف Excel'], en: ['Full Excel file (full version)', 'Download the Excel file'], ur: ['مکمل Excel فائل (مکمل ورژن)', 'Excel فائل ڈاؤن لوڈ کریں'] };
  var file = { ar: 'ProfitLens-DASHIO.xlsx', en: 'ProfitLens-DASHIO-en.xlsx', ur: 'ProfitLens-DASHIO-ur.xlsx' };
  function lang() { var l = document.documentElement.lang; return l === 'en' || l === 'ur' ? l : 'ar'; }
  function paint() {
    btn.textContent = paid ? words[lang()][1] : closed ? tell[lang()] : held ? soon[lang()] : words[lang()][0];
    if (paid) { btn.href = file[lang()]; btn.setAttribute('download', file[lang()]); }
    else { btn.href = '/products/profit-lens#' + (closed || held ? 'lead' : 'buy'); btn.removeAttribute('download'); }
  }
  // the paid file's first download tells the store's server once (productTrials.usedFullVersion, the payment thread's first-use record for the 7-day
  // refund rule): fire and forget, a failure changes nothing for the buyer
  var told = false;
  btn.addEventListener('click', function () {
    if (!paid || told) return; told = true;
    try { fetch('/api/trpc/productTrials.usedFullVersion', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ json: { product: 'PROFIT_LENS' } }) }).catch(function () { }); } catch (e) { }
  });
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  paint();
  // critic 2026-12-25: the price where the buyer is convinced, under the result, from the store's own price list (storeCommerce.storefront) and never typed
  // here; while sale is held it says so. Nothing shows if the store does not answer.
  var PRICE = {
    ar: function (a, b) { return 'النسخة الكاملة ' + b + ' شامل الضريبة (' + a + ' قبل الضريبة)، تدفعها مرة واحدة: ملف Excel الكامل بكل الأرقام. البيع لم يُفتح بعد، وتجربتها على أرقامك مجانية الآن.'; },
    en: function (a, b) { return 'The full version is ' + b + ' with VAT (' + a + ' before VAT), paid once: the full Excel file with every figure. Sale has not opened yet; trying it on your own figures is free now.'; },
    ur: function (a, b) { return 'مکمل ورژن VAT سمیت ' + b + ' (VAT سے پہلے ' + a + ')، ایک بار ادائیگی: ہر عدد کے ساتھ مکمل Excel فائل۔ فروخت ابھی شروع نہیں ہوئی؛ اپنے اعداد پر آزمانا ابھی مفت ہے۔'; }
  };
  var price = null;
  function sar(h) { var v = h / 100, t = (Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2)); return lang() === 'ar' ? t + ' ر.س' : 'SAR ' + t; }
  function paintPrice() {
    var res = document.querySelector('section.card.res'); if (!res || !price) return;
    var el = document.getElementById('plPrice');
    if (!el) { el = document.createElement('p'); el.id = 'plPrice'; el.className = 'pl-price'; el.setAttribute('data-price', 'PROFIT_LENS'); res.appendChild(el); }
    el.textContent = PRICE[lang()](sar(price.net), sar(price.net + price.vat));
  }
  new MutationObserver(paintPrice).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  try {
    fetch('/api/trpc/storeCommerce.storefront', { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      var items = b && b.result && b.result.data && b.result.data.json && b.result.data.json.items, row = (items || []).filter(function (i) { return i.sku === 'PROFIT_LENS'; })[0];
      if (!row || !(row.amountHalalas > 0) || !(row.vatHalalas >= 0)) return;
      price = { net: row.amountHalalas, vat: row.vatHalalas }; paintPrice();
    }).catch(function () { });
  } catch (e) { }
  var get = function (u) { return fetch(u, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }); };
  var access = '/api/trpc/productTrials.access?input=' + encodeURIComponent(JSON.stringify({ json: { product: 'PROFIT_LENS' } }));
  try {
    get('/api/trpc/auth.me').then(function (me) { return me && me.result && me.result.data && me.result.data.json ? get(access) : null; })
      .then(function (b) { if (b && b.result && b.result.data && b.result.data.json && b.result.data.json.state === 'paid' && !b.result.data.json.experimental) { paid = true; paint(); } }).catch(function () { });
  } catch (e) { }
})();
