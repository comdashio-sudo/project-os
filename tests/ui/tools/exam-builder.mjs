export default async (page, { assert }) => {
  const paper = () => page.locator('#paper').innerText(), a = await paper(), count = () => page.locator('#paper li').count();
  await page.locator('[data-version="1"]').click(); assert(await paper() !== a, 'the second version has other numbers');
  await page.locator('#keyb').click(); assert(await page.locator('#paper [data-right]').count() === 12, 'one right answer for each question');
  // a paper is drawn by lot, and some have no table or no drawing: look over a few papers
  let svg = 0, table = 0; for (let i = 0; i < 12 && !(svg && table); i++) { if (i) await page.locator('#again').click(); svg += await page.locator('#paper .figbox svg').count(); table += await page.locator('#paper .figbox table').count(); }
  assert(svg && table, 'the papers show their drawings and tables');
  await page.locator('#howmany button').last().click(); assert(await count() === 13, 'one more question over the same lessons');
  await page.locator('#mix summary').nth(6).click(); await page.locator('#mix details[open] button').nth(1).click(); assert(await count() === 14, 'one more question from a lesson the teacher picks');
  await page.selectOption('#scope', 'c10'); assert(await count() >= 12 && (await page.locator('#paper li').evaluateAll(l => l.every(q => q.dataset.lesson.startsWith('10-')))), 'one chapter alone');
  // a teacher on a phone meets the content, the number of questions and the two files before the paper itself
  assert(await page.evaluate(() => ['#scope', '#howmany', '#papers', '#keyfile'].every(q => document.querySelector(q).getBoundingClientRect().top <= document.querySelector('#paper').getBoundingClientRect().top + (innerWidth > 960 ? 400 : 0))), 'the files come before the paper');
  await page.locator('#again').click();
};
