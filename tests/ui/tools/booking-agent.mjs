export default async (page, { assert }) => {
  const n = () => page.locator('.bk').count(), before = await n(), pick = id => page.locator(`[data-pick="${id}"]`).click();
  await pick('cut'); await pick('d4'); await pick('p2'); await pick('s0');
  assert(await n() === before + 1, 'the visit lands in the calendar');
  await page.locator('[data-away="maha"]').click();
  assert(await page.locator('#log li').count() >= 4, 'each of her bookings gets its message');
  assert(await page.locator('#kpis .kpi b').last().innerText() === '0', 'no booking clashes');
};
