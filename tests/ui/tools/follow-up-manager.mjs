export default async (page, { assert }) => {
  const jobs = () => page.locator('.job').count();
  assert(await jobs() === 5, 'five for the day');
  await page.locator('[data-lead="l3"] [data-act="won"]').click();
  assert(/9,400/.test(await page.locator('#kpis .kpi').nth(2).innerText()), 'a sale is added up');
  assert(await page.locator('[data-lead="l3"]').count() === 0, 'and leaves the list');
  await page.locator('#nextday').click();
  assert(await jobs() > 0, 'the next day has its own list');
};
