/* Owner 2026-12-26 («لا يوجد زر العودة للخلف او الصفحة الرئيسية»): the tool pages' «رجوع» (drawn into each page by scripts/build-vercel.mjs, toolWayStrip)
   goes back to the page the buyer came from on this site, so the store front's place and scroll come back with it; opened from a link elsewhere (a post in
   Instagram's browser has no back button), it follows its own address: the tool's product page. */
(function () {
  var back = document.querySelector('[data-way="back"]');
  if (!back) return;
  back.addEventListener('click', function (event) {
    try {
      if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { event.preventDefault(); history.back(); }
    } catch (e) { /* the link's own address still works */ }
  });
})();
