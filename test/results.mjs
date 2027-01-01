import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 760 } });
  page.setDefaultTimeout(6000);
  await page.clock.install();
  await page.goto("http://localhost:8080/");
  const start = page.getByRole("button", { name: "Start" });
  await page.getByRole("button", { name: "Viewer" }).first().click();
  assert(await start.isDisabled());
  await page.getByLabel("Game settings").click();
  await page.getByRole("button", { name: "3", exact: true }).click();
  await page.getByText("Done").click();
  await start.click();
  await page.getByText("Player 2’s turn").waitFor();
  for (let i = 0; i < 5; i++) {
    await page.clock.fastForward(15500);
    await page.locator(".blast").waitFor();
    await page.clock.fastForward(850);
  }
  await page.getByText("Player 3 wins!").waitFor();
  assert.equal(await page.locator(".score").count(), 2);
  assert.equal(await page.locator(".champion strong").innerText(), "Player 3");
  await page.waitForTimeout(450);
  await page.screenshot({ path: "/tmp/wf-result.png" });
  await page.getByText("Back to lobby").click();
  await page.getByText("1 watching").waitFor();
  console.log("Local elimination, spectator and replay OK");
} finally {
  await browser.close();
}
