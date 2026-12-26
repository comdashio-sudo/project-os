/* Deck Builder in the DASHIO store (/tools/deck-builder/). Open to the visitor's own tracking file and not on sale yet (shared/storeCatalog.ts SALE_HELD,
   coordinator 2026-12-25): the full version's box says so and leads to the product page's form to leave a number. Nothing here is a price or a payment.
   It also puts the store's own way back in the header: the tool runs on the kit it was checked with (as instant-dashboard/store-bridge.js does). */
(function () {
  'use strict';
  var held = true, URL = '/products/deck-builder#lead';
  var W = {
    ar: { lead: 'أنت الآن في التجربة المجانية على ملفك: العرض كاملاً على الشاشة، وأول 5 شرائح للتنزيل بعلامة مائية. حين يُفتح البيع تُفتح لك:', pay: 'البيع لم يُفتح بعد. اترك رقمك في صفحة المنتج ونخبرك حين يُفتح.', go: 'أخبرني حين يُفتح البيع', back: 'رجوع للمتجر', short: 'المتجر' },
    en: { lead: 'You are in the free trial on your own file: the whole deck on screen, and the first 5 slides to download, watermarked. When sale opens, the full version unlocks:', pay: 'Sale has not opened yet. Leave your number on the product page and we will tell you when it opens.', go: 'Tell me when sale opens', back: 'Back to the store', short: 'Store' },
    ur: { lead: 'آپ اپنی فائل پر مفت آزمائش میں ہیں: پوری پریزنٹیشن اسکرین پر، اور پہلی 5 سلائیڈیں واٹر مارک کے ساتھ ڈاؤن لوڈ کے لیے۔ فروخت شروع ہونے پر یہ کھل جاتا ہے:', pay: 'فروخت ابھی شروع نہیں ہوئی۔ پروڈکٹ کے صفحے پر اپنا نمبر چھوڑیں، فروخت شروع ہونے پر ہم آپ کو بتائیں گے۔', go: 'فروخت شروع ہونے پر بتائیں', back: 'اسٹور پر واپس', short: 'اسٹور' },
  };
  function lang() { var l = document.documentElement.lang; return l === 'en' || l === 'ur' ? l : 'ar'; }
  function put(el, text) { if (el && el.textContent !== text) el.textContent = text; }
  function paint() {
    var w = W[lang()], m = document.getElementById('dk-modal'); put(document.querySelector('.dk-back-long'), w.back); put(document.querySelector('.dk-back-short'), w.short);
    if (!held || !m || m.hidden) return;
    var lead = m.querySelector('[data-lead]'), go = m.querySelector('[data-go]');
    if (lead) { var at = lead.textContent.split(' · '); put(lead, (at[1] !== undefined ? at[0] + ' · ' : '') + w.lead); }
    put(m.querySelector('.pay'), w.pay); put(go, w.go); if (go && go.getAttribute('href') !== URL) go.setAttribute('href', URL);
  }
  function start() {
    var wrap = document.querySelector('.dk-top .wrap');
    if (wrap && !wrap.querySelector('.dk-back')) {
      var a = document.createElement('a'); a.className = 'dk-back'; a.href = '/products'; a.setAttribute('data-dk-back', '');
      a.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="dk-back-long"></span><span class="dk-back-short"></span>';
      a.addEventListener('click', function () { try { sessionStorage.setItem('dashio.store.restore', '1'); } catch (e) { } }); wrap.insertBefore(a, wrap.firstChild);
    }
    var m = document.getElementById('dk-modal'); if (m) new MutationObserver(paint).observe(m, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true });
    document.addEventListener('dk:lang', paint); paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
