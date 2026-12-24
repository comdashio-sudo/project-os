export default async (page, { assert }) => {
  await page.locator('#all').click();
  assert(await page.locator('#out [data-task]').count() === 4, 'four tasks');
  assert(await page.locator('#out [data-lack]').count() === 1, 'one has no day');
  await page.locator('[data-line="n9"] [data-due="2"]').click();
  assert(await page.locator('#out [data-lack]').count() === 0, 'and is complete once a day is picked');
  await page.locator('[data-add="n5"]').click(); await page.locator('[data-line="n5"] [data-kindpick="task"]').click();
};
