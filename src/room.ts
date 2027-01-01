import {
  advance,
  init,
  check,
  valid,
  validSettings,
  type Settings,
  type World,
} from "./game";
import { connect, version } from "./session.mjs";
export type View = {
  world: World;
  members: string[];
  me: string;
  host: string;
  end: number;
  round: number;
  local: boolean;
  waiting?: { seat: number; until: number };
  draft?: { text: string };
};
type Room = {
  me: { id: string };
  players: { id: string; role: string }[];
  send: (id: string, d: unknown) => void;
  broadcast: (d: unknown) => void;
  close: () => void;
};
const number = (n: number) => Number.isSafeInteger(n) && n >= 0;
export function play(
  words: Set<string>,
  render: (v: View | null) => void,
  mute: (m: boolean) => void,
  win = window,
  progress: (step: string) => void = () => {},
  mismatch: (blocked: boolean) => void = () => {},
) {
  const local = win.parent === win;
  let room: Room,
    host = "",
    term = 0,
    rev = 0,
    round = 0,
    end = 0,
    last = 0,
    asked = 0,
    elect = 0,
    started = 0;
  let s: World | undefined;
  let previousTick = 0,
    recoveryUntil = 0;
  const now = () => performance.now();
  const me = () => room.me.id;
  const ids = () => room.players.map((p) => p.id);
  const owner = () => room.players.find((p) => p.role === "OWNER")?.id;
  const candidates = new Map<string, number>(),
    seen = new Set<string>();
  const rates = new Map<string, number[]>();
  const grace = 20000;
  let away = new Map<number, number>();
  let frozen: number | undefined;
  let blocked = false;
  const incompatible = new Set<string>();
  const left = () => frozen ?? Math.max(0, Math.round(end - now()));
  let draft: View["draft"],
    pendingDraft: View["draft"],
    sentDraft: View["draft"];
  let draftKey = "",
    sequence = 0;
  const draftRates = new Map<string, number[]>();
  function show() {
    const key =
      host && s?.phase === "playing" ? [term, round, s.turn].join("/") : "";
    if (key !== draftKey) {
      draftKey = key;
      draft = pendingDraft = sentDraft = undefined;
      sequence = 0;
    }
    const earliest = [...away].sort((a, b) => a[1] - b[1])[0];
    render(
      s && host
        ? {
            world: structuredClone(s),
            members: ids(),
            waiting: earliest && { seat: earliest[0], until: earliest[1] },
            host,
            me: me(),
            local,
            draft,
            end,
            round,
          }
        : null,
    );
  }
  function snapshot() {
    return {
      t: "STATE",
      term,
      rev,
      round,
      s,
      ms: left(),
      away: [...away].map(([seat, until]) => [
        seat,
        Math.max(0, Math.round(until - now())),
      ]),
    };
  }
  function publish() {
    rev++;
    last = now();
    show();
    room.broadcast(snapshot());
  }
  function next(w?: string) {
    advance(s!, w);
    end = s!.phase === "playing" ? now() + s!.seconds * 1000 : 0;
  }
  function reconcile() {
    if (!s || host !== me()) return;
    const list = ids();
    if (!list.length) return;
    if (s.phase === "ready") s = init(list, s, s.viewers);
    else {
      s.viewers = list.filter((id) => !s!.players.some((p) => p.id === id));
    }
    if (s.phase === "playing" || s.phase === "countdown") {
      const time = now();
      for (const [seat, p] of s.players.entries()) {
        const until = away.get(seat);
        if (until !== undefined && time >= until) {
          p.hp = 0;
          p.outAt = s.turn;
          away.delete(seat);
        } else if (list.includes(p.id)) away.delete(seat);
        else if (p.hp && until === undefined) away.set(seat, time + grace);
      }
      if (s.players.filter((p) => p.hp).length <= 1) {
        s.phase = "over";
        away.clear();
        frozen = undefined;
        end = 0;
      } else {
        if (!s.players[s.index].hp) {
          if (s.phase === "countdown")
            s.index = s.players.findIndex((p) => p.hp);
          else {
            frozen = undefined;
            next();
            s.miss = false;
          }
        }
        if (end === 0) away.clear();
        if (away.size) frozen ??= left();
        else if (frozen !== undefined) {
          end = time + frozen;
          frozen = undefined;
        }
      }
    }
    publish();
  }
  function electHost() {
    if (!s) return;
    host = "";
    show();
    candidates.clear();
    candidates.set(me(), rev);
    elect = now() + 650;
    room.broadcast({ t: "CAND", term, rev });
  }
  function update(r: Room, cmd: string) {
    if (!room || cmd === "DISPLAY_MODE") return;
    room = r;
    for (const id of incompatible)
      if (!ids().includes(id)) incompatible.delete(id);
    if (!incompatible.size && !blocked) mismatch(false);
    if (host && !ids().includes(host)) electHost();
    else if (host === me()) reconcile();
    else if (s && host) show();
  }
  let pending: Room | undefined;
  function start(r: Room) {
    if (!words.size) {
      pending = r;
      progress("Loading dictionary…");
      return;
    }
    progress("Syncing Free4Talk room…");
    room = r;
    started = asked = now();
    if (local) {
      host = me();
      s = init(ids());
      publish();
    } else room.broadcast({ t: "WHO" });
  }
  function apply(from: string, d: any) {
    if (
      !s ||
      away.size ||
      blocked ||
      host !== me() ||
      !ids().includes(from) ||
      d.term !== term ||
      d.round !== round ||
      d.turn !== s.turn ||
      typeof d.nonce !== "string" ||
      d.nonce.length > 64 ||
      seen.has(from + ":" + d.nonce)
    )
      return;
    if (d.action === "!reset" && from === host && s.phase === "over") {
      s = init(ids(), s, s.viewers);
      round++;
      if (incompatible.size) mismatch(true);
      end = 0;
      seen.clear();
      publish();
      return;
    }
    if (s.phase === "ready") {
      if (d.action === "!start" && from === host && s.players.length >= 2) {
        if (incompatible.size) return;
        s.phase = "countdown";
        end = now() + 3000;
        round++;
        seen.clear();
      } else if (d.action === "!viewer" || d.action === "!player") {
        const id = local ? d.seat : from;
        if (!ids().includes(id)) return;
        const active = s.players.map((p) => p.id);
        if (d.action === "!player" && active.length >= 16) return;
        if (active.includes(id) === (d.action === "!player")) return;
        const playing = new Set(active);
        if (d.action === "!player") playing.add(id);
        else playing.delete(id);
        s = init(
          ids(),
          s,
          ids().filter((x) => !playing.has(x)),
        );
        seen.add(from + ":" + d.nonce);
      } else return;
      publish();
      return;
    }
    if (
      s.phase !== "playing" ||
      s.players.length < 2 ||
      (!local && s.players[s.index].id !== from) ||
      typeof d.action !== "string" ||
      d.action.length > 32
    )
      return;
    if (!left()) {
      next();
      publish();
      return;
    }
    const w = d.action.trim().toLowerCase();
    if (check(s, w, words)) return;
    seen.add(from + ":" + d.nonce);
    next(w);
    publish();
  }
  function receive(from: string, d: any) {
    if (!room || !ids().includes(from) || typeof d.t !== "string") return;
    const bucket = d.t === "DRAFT" ? draftRates : rates;
    const time = now(),
      rate = (bucket.get(from) || []).filter((t) => time - t < 1000);
    // Host snapshots aggregate simultaneous lobby actions from up to 16 seats.
    const limit = from === host && d.t === "STATE" ? 60 : 12;
    if (rate.length >= limit) return;
    rate.push(time);
    bucket.set(from, rate);
    try {
      if (JSON.stringify(d).length > 24000) return;
    } catch {
      return;
    }
    if (blocked) return;
    if (d.version !== version) {
      if (
        (d.t === "STATE" || d.t === "PING") &&
        (from === (host || owner() || ids().sort()[0]) ||
          (!s && d.t === "STATE" && number(d.term) && d.term > 0))
      ) {
        blocked = true;
        mismatch(true);
      } else if (host === me() && d.t === "WHO") {
        incompatible.add(from);
        if (s?.phase === "ready") mismatch(true);
        room.send(from, snapshot());
      }
      return;
    }
    if (d.t === "WHO") {
      if (incompatible.delete(from) && !incompatible.size && !blocked)
        mismatch(false);
      if (host === me()) room.send(from, snapshot());
      // Repeat the active draft for a new viewer after room sync.
      if (sentDraft && !pendingDraft) pendingDraft = sentDraft;
      return;
    }
    if (!number(d.term)) return;
    if (d.t === "DRAFT") {
      if (
        !draftKey ||
        !s ||
        d.term !== term ||
        d.round !== round ||
        d.turn !== s.turn ||
        from !== s.players[s.index].id ||
        !number(d.seq) ||
        d.seq <= sequence ||
        typeof d.text !== "string" ||
        !/^[a-zA-Z]{0,32}$/.test(d.text)
      )
        return;
      sequence = d.seq;
      draft = {
        text: d.text,
      };
      show();
      return;
    }
    if (d.t === "ACT") {
      apply(from, d);
      return;
    }
    if (!number(d.rev)) return;
    if (
      d.t === "CAND" &&
      s &&
      d.term === term &&
      (!host || !ids().includes(host) || time - last > 7500)
    ) {
      if (!elect) electHost();

      candidates.set(from, d.rev);
      return;
    }
    if (!number(d.ms) || d.ms > 30000) return;
    if (d.t === "PING" && s && host === me() && d.term < term) {
      room.send(from, snapshot());
      return;
    }
    if (d.t === "PING" && host === from && term === d.term && s) {
      if (d.rev > rev) room.send(from, { t: "WHO" });
      else if (d.rev === rev) {
        last = time;
        if (!away.size && (s.phase === "playing" || s.phase === "countdown")) {
          end = time + d.ms;
          show();
        }
      }
      return;
    }
    if (
      d.t !== "STATE" ||
      !number(d.round) ||
      !valid(d.s, words) ||
      d.ms > (d.s.phase === "countdown" ? 3000 : d.s.seconds * 1000) ||
      !Array.isArray(d.away) ||
      d.away.length > d.s.players.length ||
      !d.away.every(
        (a: any) =>
          Array.isArray(a) &&
          a.length === 2 &&
          number(a[0]) &&
          d.s.players[a[0]]?.hp &&
          number(a[1]) &&
          a[1] <= grace,
      ) ||
      d.term < term
    )
      return;
    if (!s && d.term === 0 && from !== (owner() || ids().sort()[0])) return;
    // A resumed former host can catch up from the elected successor.
    const resumed =
      (time < recoveryUntil || time - previousTick > 7500) &&
      s &&
      host === me() &&
      d.term === term + 1 &&
      from ===
        ids()
          .filter((id) => id !== me())
          .sort()[0];
    if (
      s &&
      host &&
      from !== host &&
      !resumed &&
      (d.term !== term || from > host || term === 0)
    )
      return;
    if (s && from === host && d.term !== term) return;
    if (
      s &&
      !host &&
      (!candidates.has(from) || d.term !== term + 1 || d.rev < rev)
    )
      return;
    if (s && d.term === term && from === host && d.rev <= rev) {
      if (d.rev === rev) last = time;
      return;
    }
    host = from;
    s = d.s;
    away = new Map(d.away.map(([seat, ms]: number[]) => [seat, time + ms]));
    frozen = away.size ? d.ms : undefined;
    term = d.term;
    round = d.round;
    rev = d.rev;
    last = time;
    end = time + d.ms;
    elect = 0;
    show();
  }
  function tick() {
    if (!room || blocked) return;
    const t = now();
    if (previousTick && t - previousTick > 7500) recoveryUntil = t + 3500;
    previousTick = t;
    if (!s) {
      if (
        (t - asked > 650 && t - started < 2400) ||
        (t - started >= 2400 && t - asked > 4000 && t - started < 30000)
      ) {
        room.broadcast({ t: "WHO" });
        asked = t;
      }
      if (
        t - started > (owner() ? 1500 : 2500) &&
        me() === (owner() || ids().sort()[0])
      ) {
        s = init(ids());
        host = me();
        publish();
      }
      return;
    }
    if (elect) {
      if (t >= elect) {
        const choice = [...candidates.keys()]
          .filter((x) => ids().includes(x))
          .sort()
          .sort((a, b) => candidates.get(b)! - candidates.get(a)!)[0];
        if (choice === me()) {
          term++;
          host = me();
          elect = 0;
          seen.clear();
          reconcile();
        } else if (t > elect + 1600) electHost();
      }
      return;
    }
    if (pendingDraft && draftKey && s.players[s.index].id === me()) {
      room.broadcast({
        t: "DRAFT",
        term,
        round,
        turn: s.turn,
        seq: ++sequence,
        ...pendingDraft,
      });
      sentDraft = pendingDraft;
      pendingDraft = undefined;
    }
    if (host === me()) {
      if ([...away.values()].some((until) => until <= t)) reconcile();
      else if (!away.size && s.phase === "countdown" && !left()) {
        s.phase = "playing";
        end = t + s.seconds * 1000;
        publish();
      } else if (!away.size && s.phase === "playing" && !left()) {
        next();
        publish();
      } else if (t - last > 2500) {
        last = t;
        room.broadcast({ t: "PING", term, rev, ms: left() });
      }
    } else if (t - last > 11000) electHost();
    else if (t - last > 6500 && t - asked > 1500) {
      asked = t;
      room.broadcast({ t: "WHO" });
    }
  }
  const adapter = local
    ? null
    : connect({ start, update, receive, mute, progress }, win);
  if (local)
    start({
      me: { id: "1" },
      players: ["1", "2"].map((id) => ({ id, role: "GUEST" })),
      broadcast() {},
      send() {},
      close() {},
    });
  const timer = setInterval(tick, 100);
  return {
    dictionaryReady() {
      if (!pending) return;
      const r = pending;
      pending = undefined;
      start(r);
    },
    configure(change: Partial<Settings>, count?: number) {
      if (
        !s ||
        host !== me() ||
        s.phase !== "ready" ||
        !validSettings({ ...s, ...change })
      )
        return;
      if (
        local &&
        count !== undefined &&
        Number.isInteger(count) &&
        count >= 2 &&
        count <= 4
      ) {
        room.players = Array.from({ length: count }, (_, i) => ({
          id: String(i + 1),
          role: "GUEST",
        }));
      }
      s = init(ids(), { ...s, ...change }, s.viewers);
      publish();
    },
    preview(text: string) {
      if (local || !draftKey || !s || s.players[s.index].id !== me()) return;
      pendingDraft = {
        text: /^[a-zA-Z]{0,32}$/.test(text) ? text : "",
      };
    },
    act(action: string, seat?: string) {
      if (!s || !host || away.size || blocked) return;
      const d = {
        t: "ACT",
        term,
        round,
        turn: s.turn,
        action,
        seat,
        nonce: crypto.randomUUID(),
      };
      if (host === me()) apply(me(), d);
      else room.send(host, d);
    },
    close() {
      clearInterval(timer);
      adapter?.close();
    },
  };
}
