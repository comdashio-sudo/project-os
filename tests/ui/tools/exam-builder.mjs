export default async (page, { assert }) => {
  const paper = () => page.locator('#paper').innerText(), a = await paper();
  await page.locator('[data-version="1"]').click(); assert(await paper() !== a, 'the second version has other numbers');
  await page.locator('#keyb').click(); assert(await page.locator('#paper [data-right]').count() === 11, 'one right answer for each question');
  await page.locator('#mix button').nth(1).click(); assert(await page.locator('#paper li').count() === 12, 'one more question');
  await page.locator('#again').click();
};
