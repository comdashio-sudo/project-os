// the example answers to its activity buttons and its limits show; open to the owner's own figures: no verdict and no file on a gap, then both (called by shoot.mjs and the store's journeys)
export default async function (page, { assert }) {
  assert(await page.locator("#lims li").count() === 4, "four limits");
  const verdict = () => page.locator("#vText").innerText(), before = await verdict(); await page.locator("[data-act=coffee]").click(); assert(await verdict() !== before, "another example, another verdict");
  await page.locator("[data-tab=fixed]").click(); assert(await page.locator("#rentEvery").isVisible(), "how the rent is paid"); await page.locator("[data-tab=sales]").click(); assert(await page.locator("#mixSeg").isVisible(), "one product or several");
  await page.locator("[data-act=carwash]").click(); assert(await verdict() === before, "back to the first example");
  if (await page.locator("html[data-own=closed]").count()) return;
  await page.locator("#btnOwn").click(); const held = () => page.locator("#btnExcel").isDisabled(), put = async (path, value) => { const box = page.locator(`[data-p="${path}"]`); await box.fill(value); await box.blur(); };
  assert(await held() && await page.locator("#needL button").count() === 6, "six figures are asked for before a verdict");
  await put("items.0.amount", "60000"); await page.locator("[data-tab=fixed]").click(); await put("fixed.rent", "5000"); await put("fixed.salaries", "9000"); await page.locator("[data-tab=sales]").click(); await put("unit.ticket", "40"); await put("unit.perDay", "35");
  assert(await held() && await page.locator("#needL button").count() === 1, "one figure short: still no file"); await put("unit.varPct", "30"); assert(!await held() && await page.locator("#kpis .kpi").count() === 6, "six figures: a verdict and the files");
  assert(await page.locator("#skipNote").isVisible(), "what was not typed is named"); const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#btnExcel").click()]); assert(/\.xlsx$/.test(file.suggestedFilename()), "the Excel file");
  await page.locator("[data-act=carwash]").click();
}
