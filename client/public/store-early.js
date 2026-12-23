// Before the store's app has started, the store page on screen is the copy drawn at build time (#store-first-paint, scripts/lib/storePages.mjs).
// Its links work by themselves; its buttons (a section, "show all", try with sign-in, language) need the app. A press on one is kept here: the
// button shows at once that it was taken, and the same press is given to the app's own button the moment the app has replaced the drawn copy.
(function () {
  var ID = "store-first-paint";
  var drawn = document.getElementById(ID);
  if (!drawn || !window.MutationObserver) return;
  var kept = null;
  var KEYS = ["data-cta", "data-need", "lang", "data-variant"];
  function describe(button) {
    var key = null;
    for (var i = 0; i < KEYS.length && !key; i++) if (button.hasAttribute(KEYS[i])) key = KEYS[i];
    var value = key ? button.getAttribute(key) : (button.textContent || "").trim();
    var same = Array.prototype.filter.call(drawn.querySelectorAll("button"), function (other) { return key ? other.getAttribute(key) === value : (other.textContent || "").trim() === value; });
    return { key: key, value: value, index: same.indexOf(button) };
  }
  function find(root, press) {
    var all = Array.prototype.filter.call(root.querySelectorAll("button"), function (other) { return press.key ? other.getAttribute(press.key) === press.value : (other.textContent || "").trim() === press.value; });
    return all[press.index] || all[0] || null;
  }
  drawn.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!button || !drawn.contains(button)) return; // links go where they point, without the app
    event.preventDefault();
    var before = drawn.querySelector("[data-waiting]");
    if (before) { before.removeAttribute("data-waiting"); before.removeAttribute("aria-busy"); }
    button.setAttribute("data-waiting", "");
    button.setAttribute("aria-busy", "true");
    kept = describe(button);
  }, true);
  var watch = new MutationObserver(function () {
    if (document.getElementById(ID)) return;
    watch.disconnect();
    if (!kept) return;
    var press = kept; kept = null;
    var root = document.getElementById("root");
    var target = root && find(root, press);
    if (target) setTimeout(function () { target.click(); }, 0);
  });
  watch.observe(document.body, { childList: true });
})();
