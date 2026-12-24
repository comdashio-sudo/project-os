export default async (page, { assert }) => {
  const tag = () => page.locator('#chat .tag').innerText(), before = await tag();
  for (let i = 0; i < 3; i++) await page.locator('#stps button').first().click(); // returns: 7 days down to 4, and the dress came 5 days ago
  assert(await tag() !== before, 'a tighter rule changes the answer');
  await page.locator('[data-ask="broken"]').click(); assert(/1041/.test(await page.locator('#desk').innerText()), 'a faulty item reaches a person with its order');
  await page.locator('[data-order="1033"]').click(); await page.locator('[data-ask="where"]').click();
};
