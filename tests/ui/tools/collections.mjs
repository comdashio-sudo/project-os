// The collections agent's example, walked as a visitor: today's list, a message, a payment, then the file with every question answered by a tap.
export default async (page, { lang, assert }) => {
  const t = (ar, en) => (lang === "en" ? en : ar);
  assert((await page.locator("#state").innerText()).includes(t("اليوم", "Today")), "today's line");
  const before = await page.locator("#jobs .job .tag").count();
  assert(before >= 3, `reminders ${before}`);
  await page.getByRole("button", { name: t("اعرض الرسالة", "Show the message") }).first().click();
  assert((await page.locator(".letter pre").innerText()).includes(t("السلام عليكم", "Hello")), "letter");
  await page.locator("#all summary").first().click();
  await page.locator("#all").getByRole("button", { name: t("سُددت", "Paid"), exact: true }).first().click();
  await page.getByRole("button", { name: t("تراجع عن آخر تسجيل", "Undo the last record") }).click();
  await page.locator("[data-view=file]").click();
  await page.getByRole("button", { name: t("ابدأ بملف المثال", "Start with the example file") }).click();
  assert(!(await page.locator("#confirm").count()), "nothing is confirmed before the answers");
  for (let i = 0; i < 12 && await page.locator("#asks .ask").count(); i += 1) { await page.locator("#asks .opts button").first().click(); await page.waitForTimeout(60); }
  assert((await page.locator("#confirm .check[data-tone=good]").count()) === 1, "the lines match the file's own total");
  await page.locator("#yes").click();
  assert((await page.locator("#jobs .job").count()) >= 3, "back to the list");
};
