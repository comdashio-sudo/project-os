// The two new service pages on the live store: samples, the file, the quote wording and the form. The form is never sent: it is pressed empty, and the walk answers every write itself.
import { createHash } from "node:crypto";
const walk = (path, id) => async ({ page, open, shot }) => {
  await open(path);
  const text = async sel => (await page.locator(sel).allInnerTexts()).join(" ").replace(/\s+/g, " ");
  const own = await page.evaluate(() => { const m = document.querySelector("main").cloneNode(true); m.querySelector('[data-section="other-services"]')?.remove(); return m.textContent; });
  const pictures = [], faults = page.locator(".st-faults button"), tabs = page.locator(".st-shot .dx-tabs button"), img = page.locator(".st-shot img");
  const look = async () => { await page.waitForFunction(() => { const i = document.querySelector(".st-shot img"); return i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 }); return `${(await img.getAttribute("src")).split("/").pop()} ${await img.evaluate(i => i.naturalWidth)}`; };
  await img.scrollIntoViewIfNeeded();
  for (let i = 0; i < await faults.count(); i++) { await faults.nth(i).click(); for (const v of [0, 1]) { await tabs.nth(v).click(); await page.waitForTimeout(150); pictures.push(`${await look()} pressed=${await tabs.nth(v).getAttribute("aria-pressed")}`); } }
  await shot();
  const links = await page.locator('main a[href$=".pdf"]').evaluateAll(a => [...new Set(a.map(x => x.href))]), files = [];
  for (const l of links) { const r = await page.request.get(l), b = await r.body(); files.push([l.split("/").pop(), r.status(), r.headers()["content-type"], b.length, b.subarray(0, 5).toString(), createHash("sha256").update(b).digest("hex").slice(0, 8)]); }
  await page.locator('[data-cta="order-service"]').first().click(); await page.waitForTimeout(900);
  const top = await page.evaluate(() => Math.round(document.getElementById("order").getBoundingClientRect().top)), chosen = await text("#order .sv-chosen");
  const button = page.locator('[data-cta="order-submit"]'), ready = await button.isEnabled(); await button.click(); await page.waitForTimeout(400);
  const asks = await page.locator('#order [aria-invalid="true"]').count(), sent = await page.locator('[data-order="sent"]').count(); await page.screenshot({ path: `${process.env.OUT_DIR}/${page.viewportSize().width}-order-${id}.png` });
  return { pictures, files, riyal: (own.match(/.{0,30}(ريال|SAR).{0,10}/g) ?? []), digits: ["419", "499", "699", "839"].filter(d => own.includes(d)), days14: /14 يوم/.test(own), prices: (await text("#prices")).slice(0, 700), formTop: top, chosen, ready, asks, sent, wide: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) };
};
export const scenes = { "website-test": walk("/services/website-test", "website-test"), "app-repair": walk("/services/app-repair", "app-repair") };
