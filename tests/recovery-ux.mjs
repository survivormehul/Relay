import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { setup } from "../local.js";

const { server } = setup();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1320]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await page.locator("#key").fill("local");
    await page.locator("#login button").click();
    await page.locator("#space").waitFor();
    await page.locator('nav a[href="#playground"]').click();
    await page.locator("[data-mode=orders]").selectOption("fail");
    await page.locator("#send button").click();
    await page.getByText("1 of 1 acknowledged").waitFor();
    await page.locator("[data-review=orders]").first().waitFor();
    await page.locator("[data-mode=orders]").selectOption("ok");
    await page.locator("[data-review=orders]").first().click();
    assert.match(
      await page.locator("dialog").innerText(),
      /rechecks their status/,
    );
    assert.equal(
      await page.locator("dialog").getAttribute("aria-labelledby"),
      "dialog-title",
    );
    await page.locator("#confirm").click();
    await page.getByText("1 delivery queued.").waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    assert.deepEqual(errors, []);
    console.log(
      `${width}px: real local login, failure, recovery and no horizontal overflow passed`,
    );
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  const jobs = Array.from({ length: 405 }, (_, i) => ({
    id: `job-${i}`,
    event: `event-${i}`,
    type: "example.event",
    target: "orders",
    state: "retry",
    created: Date.now() + i,
  }));
  let queued = 399;
  let submitted;
  let releaseReplay;
  let requestStarted;
  const started = new Promise((resolve) => {
    requestStarted = resolve;
  });
  await page.route("**/api/state**", (route) =>
    route.fulfill({
      json: {
        version: 1,
        jobs,
        open: jobs,
        targets: [{ name: "orders", mode: "ok" }],
      },
    }),
  );
  await page.route("**/api/replay", async (route) => {
    submitted = route.request().postDataJSON().ids;
    if (queued === "wait") {
      requestStarted();
      await new Promise((resolve) => {
        releaseReplay = resolve;
      });
      return route.fulfill({ json: { queued: 400 } });
    }
    return queued === null
      ? route.fulfill({ status: 503, json: { error: "Storage unavailable" } })
      : route.fulfill({ json: { queued } });
  });
  await page.goto(url);
  await page.locator("#key").fill("local");
  await page.locator("#login button").click();
  await page.locator("[data-review=orders]").click();
  assert.match(await page.locator("dialog").innerText(), /oldest 400/);
  assert.match(await page.locator("dialog").innerText(), /5 more deliveries/);
  await page.locator("#confirm").click();
  assert.equal(submitted.length, 400);
  await page
    .getByText("399 deliveries queued. 1 no longer eligible; check history.")
    .waitFor();
  queued = null;
  await page.locator("[data-review=orders]").click();
  await page.locator("#confirm").click();
  await page.getByText(/Could not confirm recovery/).waitFor();
  assert.equal(await page.locator("#confirm").isDisabled(), true);
  assert.equal(await page.locator("dialog").isVisible(), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  queued = "wait";
  await page.locator("[data-review=orders]").click();
  await page.locator("#confirm").click();
  await started;
  await page.keyboard.press("Escape");
  await page.locator("[data-review=orders]").click();
  releaseReplay();
  await page.getByText("400 deliveries queued.").waitFor();
  assert.equal(await page.locator("dialog").isVisible(), true);
  assert.equal(await page.locator("#confirm").isEnabled(), true);
  console.log(
    "Mocked 405-delivery preview, stale count, uncertain error, Escape and delayed-response race passed",
  );
  await page.close();
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
