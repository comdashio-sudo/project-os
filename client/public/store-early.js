// Before the store's app has started, the store page on screen is the copy drawn at build time (#store-first-paint, scripts/lib/storePages.mjs).
// - Its links work by themselves.
// - A section or "show all" is answered here, on the drawn page: it carries, hidden, what each of them shows ([data-drawn-view], StoreOffers), and the
//   choice is left in window.__storeDrawnChoice, where the live list starts from it.
// - The language switch opens the same page drawn in the chosen language (the CDN serves it on ?lang= and the cookie), keeping the choice as the app does.
// - A button that, for a visitor, only opens the sign-in page (try with an account, sign in) goes there at once (data-signed-out-href).
// - Any other button shows at once that the press was taken, and the same press is given to the app's own button
//   the moment the app has replaced the drawn copy.
// It is loaded async in the head, so it listens before the drawn page has finished arriving on a slow line: a press is never lost (a first test had it
// run after the whole page was read, and on a strained phone the first press, at 0.6 s, came before it).
(function () {
  var ID = "store-first-paint";
  var drawn = null;
  var watching = false;
  var kept = null;
  var waiting = null;
  document.addEventListener("readystatechange", function () {
    if (!waiting || document.readyState === "loading") return;
    drawn = document.getElementById(ID);
    var next = waiting; waiting = null;
    if (drawn) show(next);
  });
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
  document.addEventListener("click", function (event) {
    drawn = document.getElementById(ID);
    var button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!drawn || !button || !drawn.contains(button)) return; // links go where they point, without the app; the live page is the app's
    watch();
    event.preventDefault();
    // the language switch works as a link: the choice is kept (as the app keeps it) and the same page opens drawn in that language
    var language = button.getAttribute("lang");
    if (language && !button.hasAttribute("data-cta") && /^(ar|en|ur)$/.test(language)) {
      try { localStorage.setItem("project-os-language", language); } catch (error) { /* storage blocked: the cookie and the address still carry it */ }
      document.cookie = "dashio_lang=" + language + "; path=/; max-age=31536000; samesite=lax" + (location.protocol === "https:" ? "; secure" : "");
      var address = new URL(location.href);
      address.searchParams.set("lang", language);
      button.setAttribute("data-waiting", "");
      location.assign(address.pathname + address.search + address.hash);
      return;
    }
    // a button that, for a visitor, only opens the sign-in page goes there at once (the drawn page is always a visitor's), keeping the chosen product
    var signIn = button.getAttribute("data-signed-out-href");
    if (signIn && signIn.charAt(0) === "/" && signIn.charAt(1) !== "/") {
      var keep = button.getAttribute("data-keep");
      if (keep) { try { sessionStorage.setItem("dashio.chosenProduct", keep); } catch (error) { /* no storage: the choice is only a convenience */ } }
      button.setAttribute("data-waiting", "");
      location.assign(signIn);
      return;
    }
    var need = button.getAttribute("data-need");
    var next = need && !button.hasAttribute("data-soon") ? { need: choice.need === need ? null : need, all: false } : button.getAttribute("data-cta") === "show-all" ? { need: null, all: true } : null;
    if (next && show(next)) return;
    // on a slow line the section buttons can arrive before the offers under them: the choice is taken now and shown once the page has been read
    if (next && document.readyState === "loading") {
      waiting = next;
      window.__storeDrawnChoice = { need: next.need || undefined, all: next.all || undefined };
      list(drawn, "button[data-need]").forEach(function (other) { other.setAttribute("aria-pressed", String(other.getAttribute("data-need") === next.need)); });
      return;
    }
    var before = drawn.querySelector("[data-waiting]");
    if (before) { before.removeAttribute("data-waiting"); before.removeAttribute("aria-busy"); }
    button.setAttribute("data-waiting", "");
    button.setAttribute("aria-busy", "true");
    kept = describe(button);
  }, true);
  // once the app has taken the drawing away, the kept press is given to the app's own button
  function watch() {
    if (watching || !window.MutationObserver || !drawn.parentNode) return;
    watching = true;
    var observer = new MutationObserver(function () {
      if (document.getElementById(ID)) return;
      observer.disconnect();
      if (!kept) return;
      var press = kept; kept = null;
      var root = document.getElementById("root");
      var target = root && find(root, press);
      if (target) setTimeout(function () { target.click(); }, 0);
    });
    observer.observe(drawn.parentNode, { childList: true });
  }
})();
