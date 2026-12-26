export default async (page, { assert }) => {
  const state = () => page.locator('#state').getAttribute('data-tone');
  assert(await state() === 'bad', 'the hand-made week opens with its clashes');
  await page.locator('#fix').click();
  assert(await state() === 'good', 'the filled week has no clash and no empty place');
  assert(await page.locator('.c[data-bad]').count() === 0, 'no clash is marked after the fix');
  await page.locator('.c:visible').first().click();
  assert(await page.locator('#pick button').count() >= 3, 'a box offers its choices');
  await page.locator('#absWho').selectOption('omar');
  assert(await page.locator('#abs button').count() >= 1, 'an absence offers a replacement');
  await page.locator('#abs button').first().click();
  assert(await state() === 'good', 'the replacement keeps the week clean');
  const box = page.locator('#rules input').first();
  assert(await box.getAttribute('readonly') !== null, 'typing stays closed until the tool passes its check');
};
