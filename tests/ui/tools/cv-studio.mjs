export default async (page, { assert }) => {
  const line = () => page.locator('#paper .jb li').first().innerText(), before = await line();
  await page.locator('[data-set="analyst"]').click();
  assert(await line() !== before, 'the line this job asks for comes first');
  assert(/Forecast|التوقعات/.test(await page.locator('#verdict').innerText()), 'the missing main need is named');
  assert(await page.locator('#paper .jb li').count() === 7, 'nothing added, nothing dropped');
  await page.locator('[data-set="side"]').click();
};
