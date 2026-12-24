// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { pageSeo } from "./pageSeo";

const words = (text: string) => ({ ar: `${text} ar`, en: `${text} en`, ur: `${text} ur` });
const html = (value: object) => { document.body.innerHTML = `<script type="application/json" id="store-seo">${JSON.stringify(value)}</script>`; };
afterEach(() => { document.body.innerHTML = ""; });

describe("the page's own search words, read from its HTML", () => {
  it("gives this page's words in the visitor's language", () => {
    html({ path: "/products/x", title: words("X"), description: words("X said") });
    expect(pageSeo("en", "/products/x/")).toEqual({ title: "X en", description: "X said en" });
  });
  it("after moving inside the app, gives another product nothing and the store list its own words", () => {
    html({ path: "/products/x", title: words("X"), description: words("X said"), site: { title: words("Store"), description: words("Store said") } });
    expect(pageSeo("ur", "/products/y")).toBeNull();
    expect(pageSeo("ur", "/products")).toEqual({ title: "Store ur", description: "Store said ur" });
    expect(pageSeo("ar", "/")).toEqual({ title: "Store ar", description: "Store said ar" });
  });
  it("the store's own page serves both / and /products; with no words in the HTML there is nothing", () => {
    html({ path: "/", title: words("Store"), description: words("Store said") });
    expect(pageSeo("en", "/products")?.title).toBe("Store en");
    document.body.innerHTML = "";
    expect(pageSeo("en", "/products")).toBeNull();
  });
});
