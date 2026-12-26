import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

let failSources = false;
const jobs = ["stripe_test", "shopify_dev", "stripe"].map((provider, i) => ({
  id: `job-${i}`,
  event: `00000000-0000-4000-8000-00000000000${i}`,
  type: `sample.${i}`,
  target: "orders",
  state: "delivered",
  created: Date.now(),
  provider,
}));
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path.startsWith("/api/")) {
    res.setHeader("Content-Type", "application/json");
    if (path === "/api/sources") {
      if (failSources) {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: "unavailable" }));
        return;
      }
      res.end(
        JSON.stringify({
          stripe: { enabled: true },
          shopify: { enabled: false },
        }),
      );
      return;
    }
    if (path === "/api/state") {
      res.end(
        JSON.stringify({
          version: 1,
          jobs,
          open: [],
          targets: [
            { name: "orders", mode: "ok" },
            { name: "ledger", mode: "ok" },
          ],
        }),
      );
      return;
    }
    const job = jobs.find((j) => path === "/api/events/" + j.event);
    if (job) {
      res.end(
        JSON.stringify({
          event: { created: job.created, body: "{}", provider: job.provider },
          attempts: [],
        }),
      );
      return;
    }
    res.statusCode = 404;
    res.end("{}");
    return;
  }
  const files = {
    "/": "index.html",
    "/app.js": "app.js",
    "/style.css": "style.css",
  };
  if (!files[path]) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    path === "/"
      ? "text/html; charset=utf-8"
      : path.endsWith(".js")
        ? "text/javascript"
        : "text/css",
  );
  res.end(await readFile(new URL("../public/" + files[path], import.meta.url)));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const width of [390, 1320]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator("#key").fill("local");
    await page.locator("#login button").click();
    await page.locator("#space").waitFor();
    assert.match(
      await page.locator(".row").nth(0).innerText(),
      /Stripe test.*signature verified/,
    );
    assert.match(
      await page.locator(".row").nth(1).innerText(),
      /Shopify development.*signature verified/,
    );
    assert.match(
      await page.locator(".row").nth(2).innerText(),
      /Synthetic \/ demo/,
    );
    await page.locator(".row").nth(2).click();
    await page.locator("dialog").waitFor({ state: "visible" });
    assert.match(await page.locator("dialog").innerText(), /Synthetic \/ demo/);
    await page.keyboard.press("Escape");
    await page.locator('nav a[href="#sources"]').click();
    await page
      .getByText("Configured for test intake", { exact: true })
      .waitFor();
    assert.equal(
      await page.locator("#shopify-status").textContent(),
      "Disabled",
    );
    assert.equal(await page.locator("#operations").isVisible(), false);
    assert.match(
      await page.locator("#sources").innerText(),
      /delivery has not been verified/,
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    failSources = true;
    await page.locator('nav a[href="#overview"]').click();
    await page.locator('nav a[href="#sources"]').click();
    await page
      .getByText("Could not load source configuration.", { exact: true })
      .waitFor();
    failSources = false;
    await page.locator("#retry-sources").click();
    await page
      .getByText("Configured for test intake", { exact: true })
      .waitFor();
    for (const view of ["overview", "events", "destinations", "playground"]) {
      await page.locator(`nav a[href="#${view}"]`).click();
      assert.equal(await page.locator("#operations").isVisible(), true);
    }
    assert.deepEqual(errors, []);
    console.log(
      `${width}px: mocked sources, unavailable/retry, provenance, existing navigation and layout passed`,
    );
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
