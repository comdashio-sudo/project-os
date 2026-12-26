export default async (page, { assert }) => {
  const first = () => page.locator('#ppl button').first().getAttribute('data-person');
  assert(await first() === 'p4', 'the example starts with applicant 4');
  await page.locator('#stps button').nth(9).click(); await page.locator('#stps button').nth(9).click(); // pay limit up twice
  for (let i = 0; i < 4; i++) await page.locator('#stps button').nth(9).click();
  assert(await first() === 'p3', 'a higher pay limit lets applicant 3 in');
  await page.locator('[data-person="p6"]').click();
  assert(await page.locator('#qs li').count() >= 1, 'questions for the one chosen');
};
