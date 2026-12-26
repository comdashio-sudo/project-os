/* Menu Profit in the DASHIO store (/tools/menu-profit/). The dish part is open to the owner's own figures and not on sale yet
   (shared/storeCatalog.ts SALE_HELD, coordinator 2026-12-25): the full version's box (Excel, print, saving, more dishes) says so and
   leads to the product page's form to leave a number. Nothing here is a price or a payment. */
(function () {
  'use strict';
  var held = true;
  var W = {
    ar: { lead: 'أنت الآن في التجربة المجانية على أرقامك. حين يُفتح البيع تُفتح لك:', pay: 'البيع لم يُفتح بعد. اترك رقمك في صفحة المنتج ونخبرك حين يُفتح.', go: 'أخبرني حين يُفتح البيع' },
    en: { lead: 'You are in the free trial, on your own figures. When sale opens, the full version unlocks:', pay: 'Sale has not opened yet. Leave your number on the product page and we will tell you when it opens.', go: 'Tell me when sale opens' },
    ur: { lead: 'آپ اپنے اعداد پر مفت ٹرائل میں ہیں۔ فروخت شروع ہونے پر یہ کھل جاتا ہے:', pay: 'فروخت ابھی شروع نہیں ہوئی۔ پروڈکٹ کے صفحے پر اپنا نمبر چھوڑیں، فروخت شروع ہونے پر ہم آپ کو بتائیں گے۔', go: 'فروخت شروع ہونے پر مجھے بتائیں' }
  };
  function lang() { var l = document.documentElement.lang; return l === 'en' || l === 'ur' ? l : 'ar'; }
  function paint() {
    var m = document.getElementById('dk-modal'); if (!held || !m || m.hidden) return;
    var w = W[lang()], lead = m.querySelector('[data-lead]'), pay = m.querySelector('.pay'), go = m.querySelector('[data-go]');
    if (lead) { var pre = (lead.textContent.split(' · ')[1] !== undefined) ? lead.textContent.split(' · ')[0] + ' · ' : ''; if (lead.textContent !== pre + w.lead) lead.textContent = pre + w.lead; }
    if (pay && pay.textContent !== w.pay) pay.textContent = w.pay;
    if (go) { if (go.textContent !== w.go) go.textContent = w.go; if (go.getAttribute('href') !== '/products/menu-profit#lead') go.setAttribute('href', '/products/menu-profit#lead'); }
  }
  function watch() { var m = document.getElementById('dk-modal'); if (!m) return; new MutationObserver(paint).observe(m, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true }); paint(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  // critic 2026-12-25: the price where the buyer is convinced, under the figures, from the store's own price list (storeCommerce.storefront) and never typed
  // here; while sale is held it says so. Nothing shows if the store does not answer.
  var P = {
    ar: function (a, b) { return 'النسخة الكاملة ' + b + ' شامل الضريبة (' + a + ' قبل الضريبة)، تدفعها مرة واحدة: ملفات Excel، وأطباق بلا حد، وحفظ نسخ المنيو، وطباعة بطاقات الوصفات. البيع لم يُفتح بعد، وتجربتها على أرقامك مجانية الآن.'; },
    en: function (a, b) { return 'The full version is ' + b + ' with VAT (' + a + ' before VAT), paid once: Excel files, unlimited dishes, saved menu versions and printed recipe cards. Sale has not opened yet; trying it on your own figures is free now.'; },
    ur: function (a, b) { return 'مکمل ورژن VAT سمیت ' + b + ' (VAT سے پہلے ' + a + ')، ایک بار ادائیگی: Excel فائلیں، لامحدود ڈشیں، مینو کے محفوظ ورژن اور ترکیب کارڈ پرنٹ۔ فروخت ابھی شروع نہیں ہوئی؛ اپنے اعداد پر آزمانا ابھی مفت ہے۔'; }
  };
  var price = null;
  function sar(h) { var v = h / 100, t = (Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2)); return lang() === 'ar' ? t + ' ر.س' : 'SAR ' + t; }
  function paintPrice() {
    var at = document.getElementById('kpis'); if (!at || !price) return;
    var el = document.getElementById('mpPrice');
    if (!el) { el = document.createElement('p'); el.id = 'mpPrice'; el.className = 'note mp-price'; el.setAttribute('data-price', 'MENU_PROFIT'); at.parentNode.insertBefore(el, at.nextSibling); }
    el.textContent = P[lang()](sar(price.net), sar(price.net + price.vat));
  }
  try {
    fetch('/api/trpc/storeCommerce.storefront', { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      var items = b && b.result && b.result.data && b.result.data.json && b.result.data.json.items, row = (items || []).filter(function (i) { return i.sku === 'MENU_PROFIT'; })[0];
      if (!row || !(row.amountHalalas > 0) || !(row.vatHalalas >= 0)) return;
      price = { net: row.amountHalalas, vat: row.vatHalalas }; paintPrice();
      new MutationObserver(paintPrice).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }).catch(function () { });
  } catch (e) { }
})();
