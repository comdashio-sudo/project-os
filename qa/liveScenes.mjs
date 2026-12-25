// The live store after #996 and #998: what each change promised, read from the page itself.
import { createHash } from "node:crypto";
export const scenes = {
  "profit": async ({ page, open, shot }) => { await open("/products/profit-lens"); const read = () => page.evaluate(() => document.querySelector("main")?.innerText.match(/9\.15|\d+\.\d\d/g)?.slice(0, 6)); await shot(); return { figures: await read() }; },
  "project-list": async ({ page, open }) => { await open("/products/project"); return { elsewhere: await page.locator('[data-section="elsewhere"]').count(), text: (await page.locator("main").innerText()).slice(0, 400), names: await page.locator('[data-section="elsewhere"] a').allInnerTexts() }; },
  "companies": async ({ page, open, shot }) => { await open("/for-companies"); const t = await page.locator("main").innerText(); await shot(); return { prices: ["4,000", "6,000", "9,000"].map(p => [p, t.includes(p)]) }; },
  "vat": async ({ page, open, shot }) => { await open("/free/vat-invoice-check"); const href = await page.locator('[data-cta="download-vat-template"]').getAttribute("href"); const file = await page.request.get(new URL(href, page.url()).href); const hash = createHash("sha256").update(await file.body()).digest("hex").slice(0, 8);
    await page.locator('[data-cta="to-order"]').tap(); await page.waitForLoadState("networkidle"); await page.waitForTimeout(900); await shot(); return { file: file.status(), hash, url: page.url(), form: await page.evaluate(() => Math.round(document.getElementById("order").getBoundingClientRect().top)) }; },
};
