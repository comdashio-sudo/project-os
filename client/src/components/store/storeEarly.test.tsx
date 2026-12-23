// @vitest-environment jsdom
// client/public/store-early.js: a press on a button of the store page drawn at build time is kept until the app has replaced the drawing, then given
// to the app's own button; a link is left to go where it points.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

const script = readFileSync("client/public/store-early.js", "utf8");
const drawnPage = `
  <div id="root"><main>
    <button type="button" data-need="business">business</button>
    <button type="button" data-need="automation">automation</button>
    <button type="button" data-cta="try-tool">try</button><button type="button" data-cta="try-tool">try</button>
    <a href="/products/invest">invest</a>
  </main></div>
  <div id="store-first-paint">
    <button type="button" data-need="business">business</button>
    <button type="button" data-need="automation">automation</button>
    <button type="button" data-cta="try-tool">try</button><button type="button" data-cta="try-tool">try</button>
    <a href="/products/invest">invest</a>
  </div>`;
const run = () => new Function(script)();
const flush = () => new Promise(resolve => setTimeout(resolve, 5));

describe("a press on the drawn store page before the app has started", () => {
  afterEach(() => { document.body.innerHTML = ""; });

  it("shows at once that it was taken, and reaches the app's same button once the drawing is gone", async () => {
    document.body.innerHTML = drawnPage;
    run();
    const pressed: string[] = [];
    document.querySelectorAll("#root button").forEach((button, index) => button.addEventListener("click", () => pressed.push(`${index}`)));
    const drawnSecondTry = document.querySelectorAll("#store-first-paint [data-cta=try-tool]")[1] as HTMLElement;
    drawnSecondTry.click();
    expect(drawnSecondTry.hasAttribute("data-waiting")).toBe(true);
    expect(drawnSecondTry.getAttribute("aria-busy")).toBe("true");
    expect(pressed).toEqual([]);
    document.getElementById("store-first-paint")!.remove();
    await flush();
    expect(pressed).toEqual(["3"]); // the second try button of the app, not the first
  });

  it("keeps only the last press", async () => {
    document.body.innerHTML = drawnPage;
    run();
    const pressed: string[] = [];
    document.querySelectorAll("#root [data-need]").forEach(button => button.addEventListener("click", () => pressed.push(button.getAttribute("data-need")!)));
    (document.querySelector("#store-first-paint [data-need=business]") as HTMLElement).click();
    (document.querySelector("#store-first-paint [data-need=automation]") as HTMLElement).click();
    expect(document.querySelectorAll("#store-first-paint [data-waiting]")).toHaveLength(1);
    document.getElementById("store-first-paint")!.remove();
    await flush();
    expect(pressed).toEqual(["automation"]);
  });

  it("leaves a link alone and presses nothing when no button was pressed", async () => {
    document.body.innerHTML = drawnPage;
    run();
    const pressed: string[] = [];
    document.querySelectorAll("#root button").forEach(button => button.addEventListener("click", () => pressed.push("x")));
    const link = document.querySelector("#store-first-paint a") as HTMLAnchorElement;
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    document.getElementById("store-first-paint")!.remove();
    await flush();
    expect(pressed).toEqual([]);
  });

  it("answers a section and \"show all\" on the drawn page itself, and leaves the choice for the live list", () => {
    document.body.innerHTML = `
      <div id="root"></div>
      <div id="store-first-paint">
        <button type="button" data-need="business" aria-pressed="false">business</button>
        <button type="button" data-need="careers" data-soon="">careers</button>
        <section id="store-offers">
          <div data-best>best</div>
          <div class="sl-ctas"><button type="button" data-cta="show-all">all</button></div>
          <div data-drawn-view="ALL" hidden>every offer</div>
          <div data-drawn-view="business" hidden>business offers</div>
        </section>
      </div>`;
    run();
    const offers = document.getElementById("store-offers")!;
    const visible = () => Array.from(offers.children).filter(child => !(child as HTMLElement).hidden).map(child => child.textContent!.trim());
    const holder = window as unknown as { __storeDrawnChoice?: unknown };
    (document.querySelector("[data-need=business]") as HTMLElement).click();
    expect(visible()).toEqual(["business offers"]);
    expect(document.querySelector("[data-need=business]")!.getAttribute("aria-pressed")).toBe("true");
    expect(holder.__storeDrawnChoice).toEqual({ need: "business", all: undefined });
    (document.querySelector("[data-need=business]") as HTMLElement).click(); // pressed again: back to the best sellers
    expect(visible()).toEqual(["best", "all"]);
    expect(holder.__storeDrawnChoice).toEqual({ need: undefined, all: undefined });
    (document.querySelector("[data-cta=show-all]") as HTMLElement).click();
    expect(visible()).toEqual(["every offer"]);
    expect(holder.__storeDrawnChoice).toEqual({ need: undefined, all: true });
    // a section with nothing ready has no drawn answer: it waits for the app, as any other button
    const soon = document.querySelector("[data-need=careers]") as HTMLElement;
    soon.click();
    expect(soon.hasAttribute("data-waiting")).toBe(true);
    delete holder.__storeDrawnChoice;
  });

  it("a section pressed before the offers under it have arrived is shown as soon as the page has been read", () => {
    document.body.innerHTML = `<div id="root"></div><div id="store-first-paint"><button type="button" data-need="business" aria-pressed="false">business</button></div>`;
    const state = { value: "loading" };
    Object.defineProperty(document, "readyState", { configurable: true, get: () => state.value });
    run();
    const holder = window as unknown as { __storeDrawnChoice?: unknown };
    (document.querySelector("[data-need=business]") as HTMLElement).click();
    expect(document.querySelector("[data-need=business]")!.getAttribute("aria-pressed")).toBe("true");
    expect(holder.__storeDrawnChoice).toEqual({ need: "business", all: undefined });
    document.getElementById("store-first-paint")!.insertAdjacentHTML("beforeend", `<section id="store-offers"><div>best</div><div data-drawn-view="business" hidden>business offers</div></section>`);
    state.value = "interactive";
    document.dispatchEvent(new Event("readystatechange"));
    const offers = document.getElementById("store-offers")!;
    expect(Array.from(offers.children).filter(child => !(child as HTMLElement).hidden).map(child => child.textContent)).toEqual(["business offers"]);
    delete (document as unknown as { readyState?: string }).readyState;
    delete holder.__storeDrawnChoice;
  });

  it("the language switch keeps the choice as the app does and opens the page in that language", () => {
    document.body.innerHTML = `<div id="root"></div><div id="store-first-paint"><button type="button" lang="en" aria-pressed="false">English</button></div>`;
    run();
    const english = document.querySelector("[lang=en]") as HTMLElement;
    english.click();
    expect(localStorage.getItem("project-os-language")).toBe("en");
    expect(document.cookie).toContain("dashio_lang=en");
    expect(english.hasAttribute("data-waiting")).toBe(true);
    localStorage.clear();
    document.cookie = "dashio_lang=; max-age=0; path=/";
  });

  it("a button that only opens the sign-in page for a visitor goes there at once, keeping the chosen product", () => {
    document.body.innerHTML = `<div id="root"></div><div id="store-first-paint"><button type="button" data-cta="try-tool" data-signed-out-href="/login?next=%2Ftry%2Fzero-data-entry" data-keep="ZERO_DATA_ENTRY">try</button><button type="button" data-signed-out-href="//elsewhere.example">bad</button></div>`;
    run();
    const tryButton = document.querySelector("[data-cta=try-tool]") as HTMLElement;
    tryButton.click();
    expect(sessionStorage.getItem("dashio.chosenProduct")).toBe("ZERO_DATA_ENTRY");
    expect(tryButton.hasAttribute("data-waiting")).toBe(true);
    // an address that leaves the site is never followed: the press waits for the app as any other
    const bad = document.querySelectorAll("#store-first-paint button")[1] as HTMLElement;
    bad.click();
    expect(bad.getAttribute("aria-busy")).toBe("true");
    sessionStorage.clear();
  });

  it("does nothing on a page that was not drawn", () => {
    document.body.innerHTML = `<div id="root"><button type="button">x</button></div>`;
    expect(() => run()).not.toThrow();
  });
});
