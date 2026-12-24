export default async (page, { assert }) => {
  const verdict = () => page.locator('#verdict').innerText();
  const broke = await verdict();
  await page.locator('[data-month="7"]').click();
  assert(/6,500/.test(await page.locator('#said').innerText()), 'July names the trip and its cost');
  await page.locator('[data-if="trip"]').click(); await page.locator('[data-if="eat"]').click();
  assert(await verdict() !== broke && !/−/.test(await verdict()), 'two changes keep the year above zero');
  await page.locator('#extra button').last().click();
  assert(await page.locator('#debt tbody tr').count() === 3, 'three ways to pay are compared');
};
