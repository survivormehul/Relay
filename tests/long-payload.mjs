import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:8792/";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const type = "<em>synthetic</em>" + "x".repeat(55);
  const res = await p.request.post(base + "api/events", {
    data: { type, note: "a".repeat(15500) },
    headers: { Authorization: "Bearer local" },
  });
  assert.equal(res.status(), 202);
  const { id } = await res.json();
  await p.goto(base + "#events");
  await p.locator("#key").fill("local");
  await p.locator("#login button").click();
  await p.locator("#query").fill(id);
  await expect(p.locator(".row")).toHaveCount(2);
  await p.locator("#destination").selectOption("ledger");
  await expect(p.locator(".row")).toHaveCount(1);
  await p.locator(".row").click();
  await expect(p.locator("dialog h2").first()).toHaveText(type);
  await expect(p.locator("dialog em")).toHaveCount(0);
  assert.ok(
    await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await p.keyboard.press("Escape");
  await p.locator("#query").fill("no-such-event");
  await expect(p.locator("#rows")).toHaveText("No matching deliveries.");
  console.log(
    "360px, 15.5k payload, literal markup, exact ID, target and empty filter passed",
  );
} finally {
  await browser.close();
}
