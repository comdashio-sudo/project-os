// The steps the report describes on our own store, repeated at phone width. Nothing is sent: phoneWalk answers every write itself.
export const scenes = {
  "home-profit-tab": async ({ page, open, shot }) => {
    await open("/"); await page.locator('label[data-tab="lens"]').first().tap(); await page.waitForTimeout(400);
    const pane = page.locator('[data-pane="lens"]:visible').first(); await pane.scrollIntoViewIfNeeded();
    await page.evaluate(() => { const el = document.querySelector("#store-window"); scrollTo(0, el.getBoundingClientRect().top + scrollY - 20); }); await page.waitForTimeout(300); await shot();
    return { text: (await pane.innerText()).slice(0, 700) };
  },
  "form-error": async ({ page, open, shot }) => {
    await open("/products/profit-lens"); const form = page.locator("#lead form, [data-lead-form] form").first(); await form.scrollIntoViewIfNeeded(); await page.locator('[data-cta="lead-submit"]').first().tap(); await page.waitForTimeout(400);
    const alert = page.locator('[role="alert"]:visible').first(); await alert.scrollIntoViewIfNeeded(); await shot();
    return { alerts: await page.locator('[role="alert"]:visible').allInnerTexts(), colour: await alert.evaluate(el => getComputedStyle(el).color) };
  },
  "invoice-comma": async ({ page, open, shot }) => {
    await open("/products/zero-data-entry"); const card = page.locator('[data-example="zero-data-entry"]').first(); await card.scrollIntoViewIfNeeded(); await card.locator("input").nth(2).fill("1,380"); await page.waitForTimeout(300);
    await page.evaluate(() => { const el = document.querySelector('[data-example="zero-data-entry"]'); scrollTo(0, el.getBoundingClientRect().top + scrollY - 90); }); await shot();
    return { verdict: await card.locator('[role="status"]').innerText() };
  },
  "profit-tool": async ({ page, open, shot }) => {
    await open("/tools/profit-lens/index.html"); const box = page.locator("#price"); await box.tap(); await page.keyboard.type("5"); const typed = await box.inputValue();
    const more = page.locator("#price + .stp"); const has = await more.count(); if (has) await more.tap(); await page.waitForTimeout(600); await shot();
    return { typed, stepper: has > 0, price: await box.inputValue(), profit: await page.locator("#profit").innerText(), full: await page.locator("#full").getAttribute("href") };
  },
  "profit-tool-link": async ({ page, open, shot }) => {
    await open("/tools/profit-lens/index.html"); await page.locator("#full").scrollIntoViewIfNeeded(); await page.locator("#full").tap(); await page.waitForURL(/\/products\/profit-lens/); await page.waitForLoadState("networkidle").catch(() => undefined); await page.waitForTimeout(1500); await shot();
    return { url: page.url(), scroll: await page.evaluate(() => Math.round(scrollY)), at: await page.evaluate(() => { const el = document.getElementById(location.hash.slice(1)); return el ? Math.round(el.getBoundingClientRect().top) : null; }) };
  },
};
