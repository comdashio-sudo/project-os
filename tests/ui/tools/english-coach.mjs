export default async (page, { assert }) => {
  for (let i = 0; i < 6; i++) {
    const choices = page.locator('[data-choice]');
    if (await choices.count()) await choices.last().click();
    else { while (await page.locator('[data-word]').count()) await page.locator('[data-word]').first().click(); await page.locator('[data-check]').click(); }
    assert(await page.locator('.why').count() === 1, 'every answer says why');
    if (i < 5) await page.locator('[data-next]').click();
  }
  assert(await page.locator('#hist i').count() === 6, 'six answers counted');
};
