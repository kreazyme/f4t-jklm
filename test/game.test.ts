import { levelFor } from "../src/levels.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  currentDifficulty,
  init,
  advance,
  check,
  levels,
  startingLevels,
  pools,
  defaults,
  standings,
  valid,
} from "../src/game";
import { play, type View } from "../src/room";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
const raw = readFileSync("public/words.txt");
const words = new Set(raw.toString().trim().split("\n"));
test("dictionary matches the original Letterpress file without exclusions", () => {
  assert.equal(
    createHash("sha256").update(raw).digest("hex"),
    "b78af5ad2f66bed4e64fd48334af7d5620a91c45e7a578c084b9b72f9abcd5dd",
  );
  const s = init(["a", "b"]);
  s.prompt = "AS";
  assert.equal(check(s, "ass", words), "");
  s.prompt = "GR";
  assert.equal(check(s, "grape", words), "");
});
test("word rules, lives and prompt supply", () => {
  const s = init(["a", "b"]);
  s.prompt = "AR";
  assert.equal(check(s, " Party ", words), "");
  assert.equal(check(s, "ar", words), "");
  assert.ok(check(s, "in", words));
  assert.ok(check(s, "", words));
  assert.ok(check(s, "art-2", words));
  assert.ok(check(s, "banana", words));
  advance(s, "party");
  assert.equal(s.players[0].hp, 3);
  s.prompt = "AR";
  assert.match(check(s, "PARTY", words), /already/);
  s.players[1].hp = 1;
  advance(s);
  assert.equal(s.phase, "over");
  assert.equal(s.index, 0);
  assert(!valid({ ...s, lives: 0 }, words));
  assert(!valid({ ...s, lives: 6 }, words));
  assert(!valid({ ...s, difficulty: "Unknown" }, words));
  assert(!valid({ ...s, difficulty: 10 }, words));
});
test("prompt groups match their dictionary ranges", () => {
  const counts = new Map<string, number>();
  for (const word of words) {
    const w = word.toUpperCase();
    const grams = new Set<string>();
    for (let i = 0; i < w.length - 1; i++) {
      grams.add(w.slice(i, i + 2));
      if (i + 2 < w.length) grams.add(w.slice(i, i + 3));
    }
    for (const g of grams) counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  const generated = levels.flatMap((level) => pools[level]);
  assert.equal(new Set(generated).size, generated.length);
  assert.equal(
    generated.length,
    [...counts.values()].filter((n) => n >= 120).length,
  );
  for (const level of levels)
    for (const prompt of pools[level])
      assert.equal(levelFor(counts.get(prompt)), level, prompt);
});
test("no duplicate prompts in a 300 turn match, including after snapshots", () => {
  for (const difficulty of startingLevels) {
    let s = init(["a", "b"], { ...defaults, difficulty });
    for (let turn = 0; turn < 300; turn++) {
      assert(!s.drawn.includes(s.prompt));
      advance(s, "party");
      if (turn === 99) s = structuredClone(s);
    }
    assert.equal(s.phase, "over");
    assert(valid(s, words));
    s.drawn[1] = s.drawn[0];
    assert(!valid(s, words));
  }
});
test("one life eliminates immediately and the level determines the prompt", () => {
  for (const difficulty of startingLevels) {
    const s = init(["a", "b"], { ...defaults, difficulty, lives: 1 });
    assert(valid(s, words));
    assert(pools[difficulty].includes(s.prompt));
    advance(s);
    assert.equal(s.phase, "over");
    assert.equal(s.players[0].hp, 0);
  }
});
test("Free4Talk handshake, wrong turn, stale state, replay, late join, migration, mute", async () => {
  const sessions = new Map<string, ReturnType<typeof play>>();
  const views = new Map<string, View | null>();
  const receivers = new Map<string, (data: any) => void>();
  const muted = new Map<string, boolean>();
  const players = () =>
    [...receivers.keys()].map((id) => ({
      id,
      role: id === "a" ? "OWNER" : "GUEST",
    }));
  const sync = () =>
    receivers.forEach((send) =>
      send({ cmd: "PARTICIPANT_LIST", data: players() }),
    );
  let stale: any, replay: any;
  function add(id: string) {
    const parent = {
      postMessage(m: any) {
        if (m.cmd === "READY") return;
        assert.equal(m.protocol, "TCP");
        if (!stale && m.data.t === "STATE") stale = structuredClone(m.data);
        if (m.data.t === "ACT") replay = structuredClone(m.data);
        for (const to of m.to.split("|"))
          queueMicrotask(() =>
            receivers.get(to)?.({
              cmd: "MESSAGE",
              from: id,
              data: structuredClone(m.data),
            }),
          );
      },
    };
    const win = {
      parent,
      addEventListener(_: string, fn: Function) {
        receivers.set(id, (data) =>
          fn({ source: parent, origin: "https://www.free4talk.com", data }),
        );
      },
      removeEventListener() {
        receivers.delete(id);
      },
    };
    sessions.set(
      id,
      play(
        words,
        (v) => views.set(id, v),
        (m) => muted.set(id, m),
        win as unknown as typeof window,
      ),
    );
    const send = receivers.get(id)!;
    send({ cmd: "ME", data: players().find((p) => p.id === id) });
    sync();
    send({ cmd: "DISPLAY_MODE", data: "NORMAL" });
    send({ cmd: "READY" });
  }
  const world = (id: string) => views.get(id)!.world;
  try {
    add("a");
    add("b");
    add("c");
    await delay(1850);
    sessions.get("b")!.configure({ lives: 5, difficulty: 6 });
    assert.equal(world("b").lives, 3);
    sessions.get("b")!.act("!start");
    sessions.get("a")!.act("party");
    await delay(30);
    assert.equal(world("a").phase, "ready");
    sessions.get("c")!.act("!viewer");
    sessions.get("b")!.act("!viewer");
    await delay(40);
    sessions.get("a")!.act("!start");
    assert.equal(world("a").phase, "ready");
    sessions.get("a")!.act("!viewer");
    assert.equal(world("a").players.length, 0);
    assert(valid(world("a"), words));
    sessions.get("a")!.act("!player");
    sessions.get("b")!.act("!player");
    sessions.get("c")!.act("!player");
    await delay(40);
    sessions.get("a")!.act("!start");
    await delay(40);
    assert.equal(world("b").phase, "countdown");
    sessions
      .get("a")!
      .act([...words].find((w) => !check(world("a"), w, words))!);
    assert.equal(world("a").turn, 0);
    await delay(3150);
    assert.equal(world("b").phase, "playing");
    sessions.get("a")!.configure({ lives: 4 });
    assert.equal(world("a").lives, 3);
    sessions.get("b")!.act("!viewer");
    await delay(20);
    assert.equal(world("a").players.length, 3);
    sessions.get("b")!.act("party");
    await delay(30);
    assert.equal(world("a").turn, 0);
    sessions
      .get("a")!
      .act([...words].find((w) => !check(world("a"), w, words))!);
    await delay(30);
    receivers.get("b")!({ cmd: "MESSAGE", from: "a", data: stale });
    assert.equal(world("b").turn, 1);
    sessions
      .get("b")!
      .act([...words].find((w) => !check(world("b"), w, words))!);
    await delay(40);
    receivers.get("a")!({ cmd: "MESSAGE", from: "b", data: replay });
    assert.equal(world("a").turn, 2);
    add("d");
    await delay(50);
    assert.deepEqual(world("d"), world("a"));
    assert.deepEqual(world("a").viewers, ["d"]);
    assert(!world("a").players.some((p) => p.id === "d"));
    sessions.get("d")!.act("!player");
    await delay(30);
    assert.deepEqual(world("a").viewers, ["d"]);
    receivers.get("c")!({ cmd: "DISPLAY_MODE", data: "MINIMIZED" });
    assert.ok(muted.get("c"));
    sessions.get("a")!.close();
    sync();
    await delay(1000);
    for (const id of ["b", "c", "d"]) {
      assert.equal(views.get(id)?.host, "b");
      assert.equal(world(id).turn, 2);
      assert.equal(world(id).players[0].hp, 3);
      assert.equal(views.get(id)?.waiting?.seat, 0);
      assert.equal(world(id).log.length, 2);
      assert.deepEqual(world(id).viewers, ["d"]);
    }
    sessions.get("d")!.close();
    sync();
    await delay(40);
    assert.deepEqual(world("c").viewers, []);
  } finally {
    sessions.forEach((s) => s.close());
  }
});

test("five different initials do not award lives", () => {
  const s = init(["a", "b"]);
  for (const w of [
    "art",
    "star",
    "barn",
    "cart",
    "dark",
    "farm",
    "earn",
    "gear",
    "hard",
    "yard",
  ])
    advance(s, w);
  assert.deepEqual(s.players, [
    { id: "a", hp: 3 },
    { id: "b", hp: 3 },
  ]);
});

test("standings exclude viewers and rank by survival before word count", () => {
  const s = init(["a", "b", "c", "d"], { ...defaults, seconds: 10 }, ["d"]);
  s.players[0].hp = 1;
  s.players[1].hp = 1;
  advance(s, "art");
  advance(s);
  advance(s, "tea");
  advance(s);
  assert.deepEqual(
    standings(s).map((p) => [p.id, p.words]),
    [
      ["c", 1],
      ["a", 1],
      ["b", 0],
    ],
  );
});

test("difficulty rises every three turns per starting player and caps at Expert level 10", () => {
  for (const difficulty of startingLevels) {
    const s = init(["a", "b", "c"], { ...defaults, difficulty }, ["c"]);
    for (let i = 0; i < 60; i++) {
      assert.equal(
        currentDifficulty(s),
        levels[Math.min(9, levels.indexOf(difficulty) + Math.floor(i / 6))],
      );
      assert(valid(s, words));
      advance(
        s,
        [...words].find((w) => !check(s, w, words))!,
      );
    }
  }
  const s = init(["a", "b"], { ...defaults, lives: 2 });
  advance(s, "party");
  for (let i = 0; i < 3; i++) advance(s);
  assert.equal(s.phase, "over");
  assert(valid(s, words));
});
