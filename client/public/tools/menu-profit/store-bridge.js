/* Menu Profit in the DASHIO store (/tools/menu-profit/). The dish part is open to the owner's own figures. While its
   sale is held (shared/storeCatalog.ts SALE_HELD) the full version's box (Excel, print, saving, more dishes) says so and leads to the
   product page's form; on sale the build writes data-sale="open" (scripts/build-vercel.mjs) and the box keeps the kit's own words, which
   lead to how to buy on that page (#buy). Nothing here is a payment. */
(function () {
  'use strict';
  var held = document.documentElement.getAttribute('data-sale') !== 'open';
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
    ar: function (a, b) { return 'النسخة الكاملة ' + b + ' شامل الضريبة (' + a + ' قبل الضريبة)، تدفعها مرة واحدة: ملفات Excel، وأطباق بلا حد، وحفظ نسخ المنيو، وطباعة بطاقات الوصفات. ' + (held ? 'البيع لم يُفتح بعد، وتجربتها على أرقامك مجانية الآن.' : 'وتجربتها على أرقامك مجانية.'); },
    en: function (a, b) { return 'The full version is ' + b + ' with VAT (' + a + ' before VAT), paid once: Excel files, unlimited dishes, saved menu versions and printed recipe cards. ' + (held ? 'Sale has not opened yet; trying it on your own figures is free now.' : 'Trying it on your own figures is free.'); },
    ur: function (a, b) { return 'مکمل ورژن VAT سمیت ' + b + ' (VAT سے پہلے ' + a + ')، ایک بار ادائیگی: Excel فائلیں، لامحدود ڈشیں، مینو کے محفوظ ورژن اور ترکیب کارڈ پرنٹ۔ ' + (held ? 'فروخت ابھی شروع نہیں ہوئی؛ اپنے اعداد پر آزمانا ابھی مفت ہے۔' : 'اپنے اعداد پر آزمانا مفت ہے۔'); }
  };
  // coordinator, 2026-12-30: under his own figures, the paid work that finishes the job at today's prices from the same list: first the dishes that lose, on his real sales
  // file (its page and sample show profit by item, and it needs the cost of each), then the menu designed with the new prices. The figures above stay whole and free. The
  // link's tags are the store's own post code (shared/postCode.ts), so an order that follows says it came from here; nothing is counted on this page.
  var M = {
    ar: [function (p) { return ['تريدها على مبيعاتك الفعلية؟ ترسل ملف مبيعاتك وتكلفة كل صنف، ونكتب لك صفحة: ربح كل صنف، وأيها يخسر، وثلاثة أشياء تغيّرها. ' + p + '.', 'صفحة عن مبيعاتك']; },
      function (p) { return ['وبعد أن تعدّل أسعارك: منيو مصمم من وجهين، حتى 30 صنفاً. ' + p + '.', 'تصميم المنيو']; }],
    en: [function (p) { return ['Want it on your real sales? You send your sales file and the cost of each item, and we write you one page: the profit of each item, which ones lose, and three things to change. ' + p + '.', 'A page about your sales']; },
      function (p) { return ['And once your prices are corrected: a menu designed on two sides, up to 30 dishes. ' + p + '.', 'Menu design']; }],
    ur: [function (p) { return ['اپنی اصل فروخت پر چاہیے؟ آپ فروخت کی فائل اور ہر چیز کی لاگت بھیجتے ہیں، ہم ایک صفحہ لکھتے ہیں: ہر چیز کا منافع، کون سی نقصان میں ہے، اور تین تبدیلیاں۔ ' + p + '۔', 'آپ کی فروخت پر صفحہ']; },
      function (p) { return ['اور قیمتیں درست کرنے کے بعد: دو طرفہ ڈیزائن شدہ مینو، 30 کھانوں تک۔ ' + p + '۔', 'مینو ڈیزائن']; }]
  };
  var PAID = [['SALES_FILE_ANALYSIS', '/services/sales-analysis', 'free-to-sales'], ['MENU_TWO_SIDES', '/services/menu', 'free-to-menu']];
  var price = null, paid = [null, null];
  // a price with the VAT; while a launch price stands (drizzle/0094), its seats and the price after them are said beside it
  function due(row) {
    var full = sar(row.amountHalalas + row.vatHalalas), l = row.launch;
    if (!l) return { ar: full + ' شامل الضريبة', en: full + ' with VAT', ur: full + ' ٹیکس سمیت' }[lang()];
    var now = sar(l.totalHalalas);
    return { ar: now + ' شامل الضريبة لأول ' + l.seats + ' طلبات، ثم ' + full, en: now + ' with VAT for the first ' + l.seats + ' orders, then ' + full, ur: 'پہلے ' + l.seats + ' آرڈرز کے لیے ' + now + ' ٹیکس سمیت، پھر ' + full }[lang()];
  }
  function sar(h) { var v = h / 100, t = (Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2)); return lang() === 'ar' ? t + ' ر.س' : 'SAR ' + t; }
  function paintPrice() {
    var at = document.getElementById('kpis'); if (!at || !price) return;
    var el = document.getElementById('mpPrice');
    if (!el) { el = document.createElement('p'); el.id = 'mpPrice'; el.className = 'note mp-price'; el.setAttribute('data-price', 'MENU_PROFIT'); at.parentNode.insertBefore(el, at.nextSibling); }
    el.textContent = P[lang()](sar(price.net), sar(price.net + price.vat));
    var after = el;
    PAID.forEach(function (row, i) {
      if (!paid[i]) return;
      var box = document.getElementById(row[2]), say = M[lang()][i](due(paid[i]));
      if (!box) {
        box = document.createElement('p'); box.id = row[2]; box.className = 'note mp-price';
        box.appendChild(document.createElement('span')); box.appendChild(document.createTextNode(' '));
        var go = document.createElement('a'); go.setAttribute('data-cta', row[2]); if (!i) go.className = 'btn'; box.appendChild(go); after.parentNode.insertBefore(box, after.nextSibling);
      }
      box.firstChild.textContent = say[0]; box.lastChild.textContent = say[1]; box.lastChild.setAttribute('href', row[1] + '?' + (lang() === 'ar' ? '' : 'lang=' + lang() + '&') + 'utm_source=free-tool&utm_campaign=menu-profit'); after = box;
    });
  }
  try {
    fetch('/api/trpc/storeCommerce.storefront', { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      var items = b && b.result && b.result.data && b.result.data.json && b.result.data.json.items, row = (items || []).filter(function (i) { return i.sku === 'MENU_PROFIT'; })[0];
      if (!row || !(row.amountHalalas > 0) || !(row.vatHalalas >= 0)) return;
      paid = PAID.map(function (row) { var sold = (items || []).filter(function (i) { return i.sku === row[0]; })[0]; return sold && sold.amountHalalas > 0 && sold.vatHalalas >= 0 ? sold : null; });
      price = { net: row.amountHalalas, vat: row.vatHalalas }; paintPrice();
      new MutationObserver(paintPrice).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }).catch(function () { });
  } catch (e) { }
})();
