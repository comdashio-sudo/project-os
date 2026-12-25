export default async (page, { assert }) => {
  await page.locator('[data-skill="percent"]').click();
  assert(await page.locator('#heat tbody tr:not([data-dim])').count() === 12, 'the twelve who need this skill stand out');
  await page.locator('#mins button').last().click();
  assert(/45 - 50/.test(await page.locator('#line').innerText()), 'five more minutes stretch the lesson');
  await page.locator('#many button').first().click(); assert(await page.locator('#grp > div').count() === 4, 'four groups');
};
