import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";
const base = "http://127.0.0.1:8792/";
const call = async (path, data) => {
  const r = await fetch(base + "api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer local",
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  assert.ok(r.ok, String(r.status));
  return r.json();
};
const mode = (mode) => call("mode", { target: "orders", mode });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(base);
  await p.locator("#key").fill("local");
  await p.locator("#login button").click();
  await p.locator("#space").waitFor();
  await mode("fail");
  const start = Date.now();
  const { id } = await call("events", { type: "endurance.check" });
  console.log("Started", new Date().toISOString(), id);
  let latest = 0;
  for (let i = 0; i < 120; i++) {
    const { attempts } = await call("events/" + id);
    if (attempts.length !== latest) {
      latest = attempts.length;
      console.log(
        "at",
        Math.round((Date.now() - start) / 1000),
        "s attempts",
        latest,
      );
    }
    if (
      attempts.filter((a) => a.target === "orders" && a.code === 503).length ===
      5
    )
      break;
    await wait(2000);
  }
  await expect(p.locator("#attention")).toContainText(
    "Automatic attempts stopped",
    { timeout: 12000 },
  );
  await p.screenshot({ path: ".private/exhausted.png" });
  const jobs = (await call("state")).jobs.filter((j) => j.event === id);
  assert.equal(jobs.find((j) => j.target === "orders").state, "failed");
  await mode("ok");
  const results = await Promise.all(
    [1, 2].map(() => call("replay", { ids: jobs.map((j) => j.id) })),
  );
  assert.equal(results[0].queued + results[1].queued, 1);
  await expect(p.locator("#attention")).toBeEmpty({ timeout: 12000 });
  await wait(2500);
  const { attempts } = await call("events/" + id);
  assert.equal(
    attempts.filter((a) => a.target === "ledger" && a.code === 200).length,
    1,
  );
  assert.equal(
    attempts.filter((a) => a.target === "orders" && a.code === 200).length,
    1,
  );
  assert.equal(attempts.length, 7);
  console.log(
    "Exhaustion, mobile alert and simultaneous replay passed",
    results,
  );
} finally {
  await mode("ok");
  await browser.close();
}
