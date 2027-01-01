import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.addInitScript(() => {
    window.tones = 0;
    window.ticks = [];
    window.shakes = 0;
    document.addEventListener("animationstart", (e) => {
      if (e.animationName === "screenShake" && e.target.id === "root")
        window.shakes++;
    });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.tones++;
      if (this.type === "triangle" && args[0] <= this.context.currentTime)
        window.ticks.push(performance.now());
      return start.apply(this, args);
    };
  });
  await page.goto("http://localhost:8080");
  await page.getByText("Game lobby").waitFor();
  for (const [width, height] of [
    [1280, 800],
    [375, 770],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "/tmp/word" + width + ".png" });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await page.getByLabel("Game settings").click();
  await page.getByRole("button", { name: "10s" }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByText("Done").click();
  await page
    .getByRole("button", { name: "Viewer", exact: true })
    .first()
    .click();
  await page.getByText("3 players").waitFor();
  await page
    .getByRole("button", { name: "Player", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByText("Get ready!").waitFor();
  await page.locator(".person").first().waitFor();
  assert.equal(await page.locator(".person").count(), 4);
  await page.getByText("10s").waitFor();
  const prompt = await page.locator(".bomb span").innerText();
  const answer = readFileSync("public/words.txt", "utf8")
    .split("\n")
    .find((w) => w.includes(prompt.toLowerCase()));
  await page.fill(".word-entry input", "qqqq");
  await page.press(".word-entry input", "Enter");
  await page.getByText(`Include ${prompt} in your word`).waitFor();
  assert.equal(await page.locator(".word-entry input").inputValue(), "");
  assert(
    await page
      .locator(".word-entry input")
      .evaluate((el) => el === document.activeElement),
  );
  await page.screenshot({ path: "/tmp/word4.png" });
  await page.fill(".word-entry input", answer);
  await page.press(".word-entry input", "Enter");
  await page.getByText("Player 2’s turn").waitFor();
  await page.waitForFunction(
    () =>
      document.querySelector(".pointer").style.transform === "rotate(315deg)",
  );
  await page.waitForTimeout(600);
  const aligned = await page.evaluate(() => {
    const active = document
      .querySelector(".person.current")
      .getBoundingClientRect();
    const ring = document.querySelector(".arena").getBoundingClientRect();
    const arrow = document
      .querySelector(".pointer svg")
      .getBoundingClientRect();
    const angle = (box) =>
      Math.atan2(
        box.y + box.height / 2 - ring.y - ring.height / 2,
        box.x + box.width / 2 - ring.x - ring.width / 2,
      );
    return Math.abs(angle(active) - angle(arrow)) < 0.02;
  });
  assert(aligned);
  const heat = () =>
    page.locator(".heat").evaluate((el) => Number(el.style.opacity));
  const tones = () => page.evaluate(() => window.tones);
  const before = await tones();
  await page.getByText("9s", { exact: true }).waitFor();
  await page.waitForFunction(
    () => document.querySelector(".bomb").getAnimations().length > 0,
  );
  assert((await tones()) > before);
  const early = await heat();
  const slider = page.getByRole("slider");
  await slider.fill("35");
  await page.getByLabel("Toggle sound").click();
  assert.equal(await slider.inputValue(), "0");
  const muted = await tones();
  await page.getByText("7s", { exact: true }).waitFor();
  assert.equal(await tones(), muted);
  await page.getByLabel("Toggle sound").click();
  assert.equal(await slider.inputValue(), "35");
  await page.getByText("2s", { exact: true }).waitFor();
  assert((await heat()) > early);
  await page.waitForTimeout(460);
  await page.screenshot({ path: "/tmp/word-red.png" });
  assert.equal(await page.locator(".bonus").count(), 0);
  assert((await tones()) > muted);
  await page.getByText("Time’s up! One life lost.").waitFor();
  await page.locator(".blast").waitFor();
  const ticks = await page.evaluate(() => window.ticks);
  const gaps = ticks
    .slice(-6)
    .slice(1)
    .map((t, i) => t - ticks.at(i - 6));
  console.log("Final tick gaps (ms)", gaps);
  assert(gaps.length === 5 && gaps.every((g) => g > 80 && g < 260));
  assert.equal(await heat(), 0);
  await page.waitForTimeout(230);
  assert.equal(await page.evaluate(() => window.shakes), 1);
  await page.screenshot({ path: "/tmp/wordblast.png" });
  await page.locator(".blast").waitFor({ state: "detached" });
  assert(await page.locator(".word-entry input").isEnabled());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".blast").waitFor();
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.shakes), 1);
  console.log("Browser OK");
} finally {
  await browser.close();
}
