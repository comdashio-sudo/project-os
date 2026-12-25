// The two pictures of the AI services page the report uses, at phone width.
const at = async (page, text) => { const el = page.locator(`text=${text}`).locator("visible=true").first(); await el.evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 260)); await page.waitForTimeout(400); };
export const scenes = {
  "ai-prices": async ({ page, open, shot }) => { await open("/services/ai"); await at(page, "559"); await shot(); return { prices: (await page.locator("main,body").first().innerText()).match(/.{0,40}559.{0,40}/)?.[0] }; },
  "ai-reads": async ({ page, open, shot }) => { await open("/services/ai"); await at(page, "الذكاء يستخرج"); await shot(); return {}; },
};
