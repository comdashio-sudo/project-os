export default async (page, { assert }) => {
  const jobs = () => page.locator('.job').count(), card = id => page.locator(`.job[data-id="${id}"]`);
  assert(await jobs() === 9, 'eight for the day and one to decide');
  assert(await card('p5').locator('[data-act="sent"]').count() === 0, 'no follow-up message before the owner says there was no reply');
  await card('p5').locator('[data-act="quiet"]').click(); assert(await card('p5').locator('blockquote').count() === 1, 'then the message shows');
  await card('p5').locator('[data-act="sent"]').click(); assert(await card('p5').count() === 0, 'and it leaves the list');
  await page.locator('#undo button').click(); assert(await card('p5').count() === 1, 'undo brings it back');
  assert(await card('p3').locator('blockquote,[data-act="sent"],[data-act="chat"]').count() === 0, 'past the limit there is no message, only a call or closing');
  await card('p1').locator('[data-act="more"]').click(); await card('p1').locator('[data-mode="sold"]').click(); await card('p1').locator('.panel .primary').click();
  await page.locator('[data-view="month"]').click(); assert((await page.locator('[data-sum="sold"] b').innerText()) === '2' && (await page.locator('[data-sum="end"] b').innerText()) === '10', 'the month closes');
  await page.locator('[data-sum="sold"]').click(); assert(await page.locator('.names').count() === 1, 'names behind the number');
  await page.locator('[data-view="rule"]').click(); await page.locator('[data-view="all"]').click(); await page.locator('[data-view="today"]').click();
  await page.locator('#nextday').click(); assert(await jobs() > 0, 'the next day has its own list');
};
