import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const words = readFileSync("public/words.txt", "utf8").split("\n");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("console", (m) => console.log(m.text()));
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  page.on("pageerror", (e) => errors.push(e.message));
  // Intercept all parent/profile requests locally. No live room or account.
  await page.route("https://www.free4talk.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await page.route("https://game.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      path: "dist" + (path === "/" ? "/index.html" : path),
    });
  });
  await page.goto("https://www.free4talk.com/test-room");
  await page.evaluate(() => {
    const frames = new Map(),
      live = new Set();
    const origin = "https://game.test";
    function send(id, cmd, data, from) {
      frames.get(id)?.contentWindow.postMessage({ cmd, data, from }, origin);
    }
    const profile = (id) => ({ id, role: id === "a" ? "OWNER" : "GUEST" });
    function sync() {
      for (const id of live)
        send(
          id,
          "PARTICIPANT_LIST",
          [...live].filter((peer) => peer !== id).map(profile),
        );
    }
    window.populate = () => {
      for (let i = live.size; i < 16; i++) live.add("extra" + i);
      sync();
    };
    window.add = (id) => {
      const el = document.createElement("iframe");
      el.id = id;
      // Free4Talk-style embedding without native form submission.
      el.setAttribute("sandbox", "allow-scripts allow-same-origin");
      el.width = "390";
      el.height = "650";
      el.src = origin + "/";
      frames.set(id, el);
      document.body.append(el);
    };
    window.drop = (id) => {
      frames.get(id).remove();
      frames.delete(id);
      live.delete(id);
      sync();
    };
    window.mode = (id, value) => send(id, "DISPLAY_MODE", value);
    window.oldHost = () =>
      send("d", "MESSAGE", { t: "STATE", version: "old" }, "b");
    window.packets = [];
    window.addEventListener("message", (e) => {
      if (e.origin !== origin) return;
      const from = [...frames.keys()].find(
        (id) => frames.get(id).contentWindow === e.source,
      );
      if (!from) return;
      const m = e.data;
      if (m.cmd === "READY") {
        if (live.has(from)) throw Error("READY repeated");
        live.add(from);
        send(from, "ME", profile(from));
        sync();
        window.mode(from, "NORMAL");
        send(from, "READY");
      } else if (m.cmd === "MESSAGE") {
        if (m.protocol !== "TCP" || !live.has(from))
          throw Error("Unexpected sender or protocol");
        window.packets.push(m.data.t);
        for (const to of m.to.split("|")) send(to, "MESSAGE", m.data, from);
      }
    });
  });
  const add = (id) => page.evaluate((id) => window.add(id), id);
  const drop = (id) => page.evaluate((id) => window.drop(id), id);
  const frame = (id) => page.frameLocator("#" + id);
  const ready = (id) =>
    frame(id).getByText("Your turn", { exact: true }).waitFor();
  async function submit(id, word) {
    await ready(id);
    const input = frame(id).locator(".word-entry input");
    await input.fill(word);
    await input.press("Enter");
  }
  for (const id of "abc") {
    await add(id);
    await frame(id).getByText("Game lobby").waitFor();
    if (id === "a") {
      assert.equal(await frame(id).locator("title").textContent(), "JKLM");
      assert.equal(await frame(id).locator(".brand").innerText(), "JKLM");
      await frame(id)
        .locator(".mascot")
        .evaluate(async (img) => img.decode());
      assert(
        await frame(id).getByRole("button", { name: "Start" }).isDisabled(),
      );
      assert.equal(await frame(id).locator(".member").count(), 1);
    }
  }
  await frame("a").getByLabel("How to play").click();
  const credits = frame("a").getByRole("region", { name: "Credits" });
  await credits.getByText("kreazyme", { exact: true }).waitFor();
  assert.deepEqual(
    await credits
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.href)),
    [
      "https://github.com/kreazyme/f4t-jklm",
      "https://github.com/lorenbrichter/Words/blob/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt",
    ],
  );
  await frame("a").getByText("Got it").click();
  await frame("a").getByLabel("Game settings").click();
  await frame("a").getByRole("button", { name: "30s" }).click();
  await frame("a").getByRole("button", { name: "5 lives" }).click();
  const difficulty = frame("a").getByRole("group", { name: "Difficulty" });
  assert.deepEqual(await difficulty.getByRole("button").allTextContents(), [
    "Easy",
    "Medium",
    "Hard",
  ]);
  assert.equal(
    await difficulty.getByText("Easy").getAttribute("aria-pressed"),
    "true",
  );
  await difficulty.getByText("Medium").click();
  await frame("b").getByText("Medium", { exact: true }).waitFor();
  await difficulty.getByText("Hard").click();
  await frame("a").getByText("Done").click();
  await frame("b").getByText("Hard", { exact: true }).waitFor();
  await frame("b").getByText("30s").waitFor();
  assert.equal(await frame("b").getByLabel("Game settings").count(), 0);
  await frame("b").getByRole("button", { name: "Viewer" }).click();
  await frame("a").getByText("1 watching").waitFor();
  await frame("b").getByRole("button", { name: "Player", exact: true }).click();
  await frame("a").getByText("3 players").waitFor();
  await frame("a").getByRole("button", { name: "Start" }).click();
  for (const n of [3, 2, 1])
    await frame("b")
      .locator(".intermission")
      .getByText(String(n), { exact: true })
      .waitFor();
  await ready("a");
  assert.equal(
    await frame("a")
      .getByText(/Type a word containing/)
      .count(),
    0,
  );
  const waiting = frame("b").getByLabel("English word");
  assert(await waiting.isEnabled());
  await waiting.fill("private");
  await waiting.press("Enter");
  assert(await frame("b").getByLabel("Submit word").isDisabled());
  await page.waitForTimeout(220);
  assert(!(await page.evaluate(() => window.packets.includes("DRAFT"))));
  const active = frame("a").getByLabel("English word");
  const firstPrompt = await frame("a").locator(".bomb span").innerText();
  const first = words.find((w) => w.includes(firstPrompt.toLowerCase()));
  const wrong = firstPrompt.includes("Q") ? "zzzz" : "qqqq";
  await active.fill(wrong);
  await frame("b").getByText(wrong, { exact: true }).waitFor();
  assert.equal(await frame("b").locator(".hint").innerText(), wrong);
  assert(
    await frame("b")
      .locator(".live")
      .evaluate(
        (el) =>
          document.querySelector(".word-entry").getBoundingClientRect().top -
            el.getBoundingClientRect().bottom >=
          16,
      ),
  );
  await active.press("Enter");
  await frame("b").getByText("Waiting for a word…").waitFor();
  await frame("a").getByText(`Include ${firstPrompt} in your word`).waitFor();
  assert.equal(await frame("a").locator(".word-entry input").inputValue(), "");
  assert.equal(
    await frame("a").locator(".person.current .hearts svg").count(),
    5,
  );
  await active.fill(first);
  await frame("c").locator(".live mark").first().waitFor();
  for (const [id, cls] of [
    ["a", ".mirror"],
    ["c", ".live"],
  ])
    assert.equal(
      (
        await frame(id)
          .locator(cls + " mark")
          .first()
          .textContent()
      ).toUpperCase(),
      firstPrompt,
    );
  assert.equal(await frame("c").locator(".hint").innerText(), first);
  await active.press("Enter");
  await ready("b");
  assert.equal(await waiting.inputValue(), "private");
  assert(await frame("b").locator(".my-turn input").isEnabled());
  assert.equal(await active.inputValue(), "");
  await page.evaluate(() => window.mode("a", "MINIMIZED"));
  const prompt = await frame("b").locator(".bomb span").innerText();
  const answer = words.find(
    (w) => w !== first && w.includes(prompt.toLowerCase()),
  );
  await submit("b", answer);
  await ready("c");
  await frame("a").getByText(answer, { exact: true }).waitFor();
  const thirdPrompt = await frame("c").locator(".bomb span").innerText();
  const third = words.find(
    (w) => w !== first && w !== answer && w.includes(thirdPrompt.toLowerCase()),
  );
  await frame("c").locator(".word-entry input").fill(third);
  await frame("c").getByRole("button", { name: "Submit word" }).click();
  await ready("a");
  await frame("b").getByText(third, { exact: true }).waitFor();
  assert.equal(await frame("a").locator(".entries .row").count(), 3);
  await page.evaluate(() => window.mode("a", "NORMAL"));
  await add("d");
  await frame("d").getByText(answer, { exact: true }).waitFor();
  assert(await frame("d").locator(".word-entry input").isDisabled());
  await frame("b").getByLabel("Viewers (1)").click();
  await frame("b").locator('.viewerList iframe[src*="id=d"]').waitFor();
  await frame("b").getByLabel("Close viewers").click();
  await frame("d").getByLabel("Viewers (1)").click();
  await frame("d").locator(".viewerList").getByText("You").waitFor();
  await frame("d").getByLabel("Close viewers").click();
  await active.fill("preview");
  await frame("d").locator(".live").filter({ hasText: "preview" }).waitFor();
  const savedPrompt = await frame("a").locator(".bomb span").innerText();
  await drop("a");
  await frame("b").getByText("Waiting for Player 1").waitFor();
  await add("a");
  await ready("a");
  assert.equal(await frame("a").locator(".bomb span").innerText(), savedPrompt);
  assert.equal(
    await frame("a").locator(".person.current .hearts svg").count(),
    5,
  );
  await drop("a");
  await drop("c");
  await frame("b")
    .getByText(/Waiting for Player/)
    .waitFor();
  await frame("b").getByText("You win!").waitFor({ timeout: 25000 });
  await frame("d").getByText("Leaderboard").waitFor();
  assert.equal(await frame("d").locator(".score").count(), 3);
  assert.equal(await frame("b").locator(".fireworks").count(), 1);
  await frame("b").locator("body").screenshot({ path: "/tmp/winner.png" });
  await frame("b").getByText("Back to lobby").click();
  await frame("d").getByText("Game lobby").waitFor();
  await frame("d").getByText("30s").waitFor();
  await frame("d").getByText("Hard", { exact: true }).waitFor();
  await frame("d").getByText("5", { exact: true }).waitFor();
  await frame("d").getByRole("button", { name: "Player", exact: true }).click();
  await page.evaluate(() => window.populate());
  await frame("b").getByText("16 players").waitFor();
  await frame("b").getByRole("button", { name: "Start" }).click();
  await ready("b");
  await frame("b").locator(".person").nth(15).waitFor();
  const seats = await frame("b")
    .locator(".face")
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getBoundingClientRect().toJSON()),
    );
  for (const [index, seat] of seats.entries()) {
    for (const other of seats.slice(index + 1)) {
      assert(Math.hypot(seat.x - other.x, seat.y - other.y) > seat.width);
    }
  }
  await page.waitForTimeout(650);
  const tip = await frame("b").locator(".pointer svg").boundingBox();
  const board = await frame("b").locator(".arena").boundingBox();
  assert(Math.abs(tip.x + tip.width / 2 - board.x - board.width / 2) < 1);
  assert(tip.y < board.y + board.height / 2);
  await frame("b").locator(".arena").screenshot({ path: "/tmp/word16.png" });
  await page.evaluate(() => window.oldHost());
  await frame("d").getByText("Version mismatch").waitFor();
  assert(await frame("d").getByRole("button", { name: "Reload" }).isVisible());
  assert.deepEqual(errors, []);
  console.log(
    "Chrome multiplayer OK",
    await page.evaluate(() => window.packets.join(" ")),
  );
} finally {
  await browser.close();
}
