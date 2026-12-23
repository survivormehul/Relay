import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".private", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1320, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    await p.goto("http://127.0.0.1:8792/");
    await p.locator("#key").fill("local");
    await p.locator("#login button").click();
    await p.locator("#space").waitFor();
    await p.locator('nav a[href="#playground"]').click();
    await p.locator("#send button").click();
    await p.getByText("1 of 1 acknowledged").waitFor();
    await p.locator(".row").first().click();
    await p.locator("dialog pre").first().waitFor();
    await p.keyboard.press("Escape");
    for (const section of [
      "overview",
      "events",
      "destinations",
      "playground",
    ]) {
      await p.locator('nav a[href="#' + section + '"]').click();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        section + " overflows at " + width,
      );
      if (section === "overview")
        await p.screenshot({ path: ".private/overview-" + width + ".png" });
    }
    assert.deepEqual(errors, []);
    console.log(
      width,
      "login, send, inspect, keyboard Escape and 4 views passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
