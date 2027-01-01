export const prompts =
  "AR IN ON EA AT ST OR AN RE OU AI ER TI EN LE CH RA RO SH TR OO ND PA TE AL IC UN TH IT NE ED TO LA SE CA CO LO MA TA BE BR GR PL BL PR CL CR DR SP SK OP AD IL ET US AY IR OW IG IS AP EL LI AC AM OM RI HE OS UR AS GE PE AB EM UP OT WA DA BA HA ME NO DE SI UT EE IO".split(
    " ",
  );
export const durations = [10, 15, 20, 30];
export type Player = { id: string; hp: number; outAt?: number };
export type World = {
  seconds: number;
  phase: "ready" | "playing" | "over";
  players: Player[];
  viewers: string[];
  turn: number;
  index: number;
  prompt: string;
  log: { i: number; w: string }[];
  miss: boolean;
};
export function init(
  ids: string[],
  seconds = 15,
  watching: string[] = [],
): World {
  return {
    seconds,
    phase: "ready",
    viewers: ids.filter((id) => watching.includes(id)),
    players: ids
      .filter((id) => !watching.includes(id))
      .slice(0, 16)
      .map((id) => ({ id, hp: 3 })),
    turn: 0,
    index: 0,
    prompt: "AR",
    log: [],
    miss: false,
  };
}
export function check(s: World, input: string, words: Set<string>) {
  const w = input.trim().toLowerCase();
  if (!/^[a-z]{1,32}$/.test(w)) return "Use English letters only";
  if (!w.includes(s.prompt.toLowerCase()))
    return "Include " + s.prompt + " in your word";
  if (!words.has(w)) return "Word not in the game dictionary";
  if (s.log.some((a) => a.w === w)) return "Word already played";
  return "";
}
export function advance(s: World, word?: string) {
  const p = s.players[s.index];
  s.miss = !word;
  if (word) {
    s.log.push({ w: word, i: s.index });
  } else p.hp = Math.max(0, p.hp - 1);
  if (!p.hp) p.outAt ??= s.turn;
  s.turn++;
  const alive = s.players.filter((p) => p.hp);
  if (alive.length <= 1 || s.turn >= 300) {
    s.phase = "over";
    s.index = Math.max(
      0,
      s.players.findIndex((p) => p.hp > 0),
    );
    return;
  }
  do s.index = (s.index + 1) % s.players.length;
  while (!s.players[s.index].hp);
  const pool = prompts.filter((x) => x !== s.prompt);
  s.prompt = pool[Math.floor(Math.random() * pool.length)];
  s.phase = "playing";
}
export function valid(s: any, words: Set<string>): s is World {
  const num = (n: number, max: number) =>
    Number.isInteger(n) && n >= 0 && n <= max;
  return (
    !!s &&
    durations.includes(s.seconds) &&
    ["playing", "ready", "over"].includes(s.phase) &&
    Array.isArray(s.players) &&
    Array.isArray(s.viewers) &&
    s.viewers.every(
      (id: unknown) => typeof id === "string" && id.length <= 256,
    ) &&
    (s.phase === "ready" || s.players.length >= 2) &&
    s.players.length <= 16 &&
    s.players.every(
      (p: Player) =>
        typeof p?.id === "string" &&
        p.id.length <= 256 &&
        num(p.hp, 3) &&
        (p.hp ? p.outAt === undefined : num(p.outAt ?? -1, s.turn)),
    ) &&
    new Set([...s.viewers, ...s.players.map((p: Player) => p.id)]).size ===
      s.players.length + s.viewers.length &&
    num(s.turn, 300) &&
    num(s.index, Math.max(0, s.players.length - 1)) &&
    prompts.includes(s.prompt) &&
    typeof s.miss === "boolean" &&
    Array.isArray(s.log) &&
    s.log.length <= s.turn &&
    s.log.every((a: any) => num(a?.i, s.players.length - 1) && words.has(a.w))
  );
}

export function standings(s: World) {
  const counts = s.players.map(() => 0);
  for (const entry of s.log) counts[entry.i]++;
  return s.players
    .map((p, i) => ({ ...p, i, words: counts[i] }))
    .sort(
      (a, b) =>
        b.hp - a.hp ||
        (b.outAt ?? 0) - (a.outAt ?? 0) ||
        b.words - a.words ||
        a.i - b.i,
    );
}
