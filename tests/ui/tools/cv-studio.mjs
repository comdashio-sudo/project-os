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
  // each need not proved has what they have, what is missing and a step or a question; an answer turns the question into a step
  const gaps = page.locator('.gaps li'), open = await page.locator('.gaps .havent').count(); assert(await gaps.count() > 0 && await page.locator('.gaps dt').count() >= await gaps.count() * 2, 'the gaps are listed'); if (open) { await page.locator('.gaps .havent').first().click(); assert(await page.locator('.gaps .havent').count() === open - 1 && await page.locator('.gaps [data-when=time]').count() > 0, 'a no gives an honest step'); }
  await page.locator('[data-set="side"]').click(); await page.locator('[data-set="green"]').click(); assert(await page.locator('#paper').evaluate(p => p.style.getPropertyValue('--a')) === '#1F5C46', 'the colour chosen is the paper\'s');
  // one tap from the top to the person's own CV, and the letter speaks of the job picked
  assert(await page.locator('#begin').evaluate(b => b.getBoundingClientRect().bottom + scrollY < 520), '«Enter your CV» is on the first screen'); assert(/مراجع داخلي|Internal auditor/.test(await page.locator('#letter').inputValue()), 'the letter names the job');
};
