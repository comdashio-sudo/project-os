export default async (page, { assert }) => {
  await page.locator('[data-room="kitchen"]').click();
  assert(/28/.test(await page.locator('#tip').innerText()), 'the kitchen is 7 by 4: 28 m²');
  await page.locator('[data-set="apart"]').click(); await page.waitForTimeout(1200);
  await page.locator('[data-room="master"]').click(); await page.waitForTimeout(1500);
  await page.locator('[data-move="right"]').click(); await page.waitForTimeout(900);
};
