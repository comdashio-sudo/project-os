export default async (page, { assert }) => {
  const line = () => page.locator('#paper .jb li').first().innerText(), before = await line();
  await page.locator('[data-set="analyst"]').click();
  assert(await line() !== before, 'the line this job asks for comes first');
  assert(/Forecast|التوقعات/.test(await page.locator('#verdict').innerText()), 'the missing main need is named');
  assert(await page.locator('#paper .jb li').count() === 7, 'nothing added, nothing dropped');
  // nothing is proved before a yes: the auditor's need waits as a question, and the answer moves it
  await page.locator('[data-set="auditor"]').click(); const asks = await page.locator('#want .yes').count(), verdict = await page.locator('#verdict').innerText();
  assert(asks === 1, 'a need with a line waits for the person');
  await page.locator('#want .no').first().click(); assert(await page.locator('#want .yes').count() === 0 && await page.locator('#verdict').innerText() !== verdict, 'a no takes the line off the need');
  await page.locator('[data-set="side"]').click();
};
