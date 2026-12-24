export default async (page, { assert }) => {
  const v = () => page.locator('#verdict').innerText();
  const plan = await v();
  assert(await page.locator('#map button').count() === 20, 'twenty cases');
  await page.locator('#map button[data-at="-0.1/0"]').click();
  assert(await v() !== plan && await page.locator('#map button[aria-pressed="true"]').getAttribute('data-at') === '-0.1/0', 'a case opens');
  await page.locator('[data-fear="hard"]').click();
  assert(/خسر|lose/.test(await v()), 'everything going wrong loses');
  const land = await page.locator('#land').innerText();
  await page.locator('#margins button').nth(2).click();
  assert(await page.locator('#land').innerText() !== land, 'another margin moves the land price');
  await page.locator('#reset').click();
  assert(await v() === plan, 'the example comes back');
};
