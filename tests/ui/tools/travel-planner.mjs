export default async (page, { assert }) => {
  const kpi = i => page.locator('#kpis .kpi b').nth(i).innerText(), road = await kpi(0);
  await page.locator('[data-place="lake"]').click();
  assert(await kpi(0) !== road, 'dropping a far place shortens the road');
  await page.locator('#stps button').first().click(); await page.locator('#stps button').first().click(); // one day
  assert(await page.locator('#pick [data-out]').count() > 0, 'what does not fit in one day is named');
  await page.locator('#stps button').nth(1).click(); await page.locator('#stps button').nth(1).click();
  await page.locator('#tabs [data-day="1"]').click();
  assert(await page.locator('#line li').count() > 2, 'the second day has its timeline');
};
