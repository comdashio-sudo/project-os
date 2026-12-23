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

  it("does nothing on a page that was not drawn", () => {
    document.body.innerHTML = `<div id="root"><button type="button">x</button></div>`;
    expect(() => run()).not.toThrow();
  });
});
