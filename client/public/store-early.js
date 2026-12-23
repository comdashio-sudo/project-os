// Before the store's app has started, the store page on screen is the copy drawn at build time (#store-first-paint, scripts/lib/storePages.mjs).
// - Its links work by themselves.
// - A section or "show all" is answered here, on the drawn page: it carries, hidden, what each of them shows ([data-drawn-view], StoreOffers), and the
//   choice is left in window.__storeDrawnChoice, where the live list starts from it.
// - Any other button (try with sign-in, language, sign in) shows at once that the press was taken, and the same press is given to the app's own button
//   the moment the app has replaced the drawn copy.
(function () {
  var ID = "store-first-paint";
  var drawn = document.getElementById(ID);
  if (!drawn || !window.MutationObserver) return;
  var kept = null;
  var choice = { need: null, all: false };
  var KEYS = ["data-cta", "data-need", "lang", "data-variant"];
  var list = function (root, selector) { return Array.prototype.slice.call(root.querySelectorAll(selector)); };
  function describe(button) {
    var key = null;
    for (var i = 0; i < KEYS.length && !key; i++) if (button.hasAttribute(KEYS[i])) key = KEYS[i];
    var value = key ? button.getAttribute(key) : (button.textContent || "").trim();
    var same = list(drawn, "button").filter(function (other) { return key ? other.getAttribute(key) === value : (other.textContent || "").trim() === value; });
    return { key: key, value: value, index: same.indexOf(button) };
  }
  function find(root, press) {
    var all = list(root, "button").filter(function (other) { return press.key ? other.getAttribute(press.key) === press.value : (other.textContent || "").trim() === press.value; });
    return all[press.index] || all[0] || null;
  }
  // shows on the drawn page what the list shows for this choice: a section, all, or (nothing chosen) the best sellers it opened on
  function show(next) {
    var offers = drawn.querySelector("#store-offers");
    if (!offers) return false;
    var key = next.need || (next.all ? "ALL" : null);
    var view = key ? offers.querySelector('[data-drawn-view="' + key + '"]') : null;
    if (key && !view) return false;
    Array.prototype.forEach.call(offers.children, function (child) {
      if (child.hasAttribute("data-drawn-view")) child.hidden = child !== view;
      else child.hidden = Boolean(view);
    });
    list(drawn, "button[data-need]").forEach(function (button) { button.setAttribute("aria-pressed", String(button.getAttribute("data-need") === next.need)); });
    choice = next;
    window.__storeDrawnChoice = { need: next.need || undefined, all: next.all || undefined };
    if (key && offers.scrollIntoView) setTimeout(function () { offers.scrollIntoView({ behavior: "smooth", block: "start" }); }, 0);
    return true;
  }
  drawn.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!button || !drawn.contains(button)) return; // links go where they point, without the app
    event.preventDefault();
    var need = button.getAttribute("data-need");
    if (need && !button.hasAttribute("data-soon") && show({ need: choice.need === need ? null : need, all: false })) return;
    if (button.getAttribute("data-cta") === "show-all" && show({ need: null, all: true })) return;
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
