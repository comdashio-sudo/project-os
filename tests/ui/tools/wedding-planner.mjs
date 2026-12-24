export default async (page, { assert }) => {
  const verdict = () => page.locator('#verdict').innerText(), tables = () => page.locator('.tb').count();
  assert(/3,560/.test(await verdict()), 'the example is over by 3,560');
  await page.locator('#stps button').nth(2).click(); await page.locator('#stps button').nth(2).click(); // 20 fewer invited
  assert(!/3,560/.test(await verdict()), 'fewer guests change the verdict');
  const before = await tables(); await page.locator('[data-rule="a0"]').click();
  assert(await tables() <= before, 'one rule less never needs more tables');
  await page.locator('[data-table="1"]').click();
};
