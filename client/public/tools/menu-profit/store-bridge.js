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
})();
