export default async (page, { assert }) => {
  const go = id => page.locator(`[data-go="${id}"]`).click(), q = () => page.locator('#room .q').innerText(), first = await q();
  await go('start'); await page.waitForTimeout(1200); await go('done');
  await page.locator('[data-part="act"]').click(); await page.locator('[data-part="place"]').click(); await go('next');
  assert(await q() !== first, 'it asks about the missing part');
  await go('fixed'); assert(/100/.test(await page.locator('#rep .big').innerText()), 'the report is mine now');
  await go('start'); await go('done');
};
