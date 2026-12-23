import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto("http://127.0.0.1:8792/#playground");
  await p.locator("#key").fill("local");
  await p.locator("#login button").click();
  const orders = p.locator("select[data-mode=orders]");
  const set = async (mode) => {
    const done = p.waitForResponse((r) => r.url().endsWith("/api/mode"));
    await orders.selectOption(mode);
    await done;
  };
  await set("fail");
  try {
    await p.locator("#amount").selectOption("10");
    await p.locator("#send button").click();
    const review = p.locator("[data-review=orders]");
    await review.waitFor();
    await p.screenshot({ path: ".private/incident.png" });
    await review.click();
    await setViaDialog();
    async function setViaDialog() {
      await p.keyboard.press("Escape");
      await set("ok");
      if (await review.isVisible()) {
        await review.click();
        await p.locator("#confirm").click();
      }
    }
    await expect(p.locator("#incidents")).toBeEmpty({ timeout: 25000 });
    console.log(
      "Mobile incident opens, review closes, recovery clears outstanding work",
    );
  } finally {
    await set("ok");
  }
} finally {
  await browser.close();
}
