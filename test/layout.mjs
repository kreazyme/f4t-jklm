import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 1000 },
  });
  await page.route("https://www.free4talk.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<body style="margin:0;color:white;font:bold 15px Arial">Guest</body>',
    }),
  );
  await page.route("https://game.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      path: "dist" + (path === "/" ? "/index.html" : path),
    });
  });
  await page.goto("https://www.free4talk.com/test-room");
  await page.evaluate(() => {
    document.body.replaceChildren();
    const el = document.createElement("iframe");
    el.id = "game";
    el.setAttribute("sandbox", "allow-scripts allow-same-origin");
    const origin = "https://game.test";
    const send = (cmd, data) =>
      el.contentWindow.postMessage({ cmd, data }, origin);
    window.populate = (count) =>
      send(
        "PARTICIPANT_LIST",
        Array.from({ length: count - 1 }, (_, i) => ({
          id: "g" + i,
          role: "GUEST",
        })),
      );
    window.addEventListener("message", (e) => {
      if (e.source === el.contentWindow && e.data.cmd === "READY") {
        send("ME", { id: "host", role: "OWNER" });
        window.populate(2);
        send("DISPLAY_MODE", "NORMAL");
        send("READY");
      }
    });
    el.src = origin;
    document.body.append(el);
  });
  const frame = page.frameLocator("#game");
  const start = frame.getByRole("button", { name: "Start" });
  await start.waitFor({ timeout: 7000 });
  assert.equal(
    new URL(
      await frame.locator("iframe").first().getAttribute("src"),
    ).searchParams.get("textAlign"),
    "left",
  );
  const sizes = [
    [1311, 595],
    [1024, 500],
    [1440, 900],
    [768, 480],
    [900, 410],
    [1024, 640],
    [690, 630],
    [600, 520],
    [510, 500],
    [512, 590],
    [390, 650],
    [320, 568],
  ];
  const issues = [];
  async function check(stage, locator) {
    for (const [width, height] of sizes) {
      await page.locator("#game").evaluate(
        (el, [w, h]) => {
          el.width = w;
          el.height = h;
        },
        [width, height],
      );
      await frame.locator("main").evaluate(async () => {
        await document.fonts.ready;
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
      });
      const metrics = await locator.evaluate((el) => [
        el.getBoundingClientRect().bottom,
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]);
      if (metrics[0] > height || metrics[1] > width || metrics[2] > height)
        issues.push({ stage, width, height, metrics });
      if ([1311, 512].includes(width))
        await page
          .locator("#game")
          .screenshot({ path: "/tmp/" + stage + width + ".png" });
    }
  }
  await check("lobby", start);
  await page.evaluate(() => window.populate(16));
  await frame.locator(".member").nth(15).waitFor();
  await check("crowded", start);
  await page.evaluate(() => window.populate(4));
  await frame.getByText("4 players").waitFor();
  await start.click();
  await check("arena", frame.locator(".word-entry input"));
  assert.deepEqual(issues, []);
  console.log("Lobby and game layout OK");
} finally {
  await browser.close();
}
