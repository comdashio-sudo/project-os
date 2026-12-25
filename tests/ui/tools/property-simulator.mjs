export default async (page, { assert }) => {
  const irr = () => page.locator('#kpis .kpi b').first().innerText();
  const before = await irr();
  await page.locator('[data-fear="empty"]').click(); await page.locator('[data-fear="flat"]').click();
  assert(await page.locator('[data-fear][aria-pressed="true"]').count() === 2, 'two worries can be put together');
  assert(parseFloat(await irr()) < parseFloat(before), 'the worries lower the return');
  await page.locator('.home').nth(1).click();
  assert(await page.locator('.home').nth(1).getAttribute('aria-pressed') === 'true', 'the second home opens');
  const v = await page.locator('#verdict').innerText();
  await page.locator('#stps .stp').nth(1).locator('button').last().click();
  assert(await page.locator('#verdict').innerText() !== v, 'a higher rent changes the answer');
};
