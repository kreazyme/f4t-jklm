import { test } from "node:test";
import assert from "node:assert/strict";
import {
  currentDifficulty,
  init,
  advance,
  check,
  levels,
  pools,
  defaults,
  standings,
  valid,
} from "../src/game";
import { play, type View } from "../src/room";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
const words = new Set(readFileSync("public/words.txt", "utf8").split("\n"));
test("word rules, lives and prompt supply", () => {
  const s = init(["a", "b"]);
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
  for (const level of levels)
    for (const p of pools[level]) {
      const n = counts.get(p) ?? 0;
      assert(
        level === "Easy"
          ? n >= 3500
          : level === "Medium"
            ? n >= 1000 && n < 3500
            : n > 300 && n < 1000,
        p + " " + n,
      );
    }
});
test("one life eliminates immediately and the level determines the prompt", () => {
  for (const difficulty of levels) {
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
    sessions.get("b")!.configure({ lives: 5, difficulty: "Hard" });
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
    assert.equal(world("b").phase, "playing");
    sessions.get("a")!.configure({ lives: 4 });
    assert.equal(world("a").lives, 3);
    sessions.get("b")!.act("!viewer");
    await delay(20);
    assert.equal(world("a").players.length, 3);
    sessions.get("b")!.act("party");
    await delay(30);
    assert.equal(world("a").turn, 0);
    sessions.get("a")!.act("party");
    await delay(30);
    receivers.get("b")!({ cmd: "MESSAGE", from: "a", data: stale });
    assert.equal(world("b").turn, 1);
    sessions
      .get("b")!
      .act(
        [...words].find((w) => w.includes(world("b").prompt.toLowerCase()))!,
      );
    await delay(40);
    receivers.get("a")!({ cmd: "MESSAGE", from: "b", data: replay });
    assert.equal(world("a").turn, 2);
    add("d");
    await delay(50);
    assert.deepEqual(world("d"), world("a"));
    receivers.get("c")!({ cmd: "DISPLAY_MODE", data: "MINIMIZED" });
    assert.ok(muted.get("c"));
    sessions.get("a")!.close();
    sync();
    await delay(1000);
    for (const id of ["b", "c", "d"]) {
      assert.equal(views.get(id)?.host, "b");
      assert.equal(world(id).turn, 2);
      assert.equal(world(id).players[0].hp, 0);
      assert.equal(world(id).log.length, 2);
    }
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

test("difficulty rises every two turns per starting player and caps at Hard", () => {
  for (const difficulty of levels) {
    const s = init(["a", "b", "c"], { ...defaults, difficulty }, ["c"]);
    for (let i = 0; i < 12; i++) {
      assert.equal(
        currentDifficulty(s),
        levels[Math.min(2, levels.indexOf(difficulty) + Math.floor(i / 4))],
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
