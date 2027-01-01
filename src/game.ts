import { turnsPerPlayer } from "./levels.mjs";
import { pools } from "./prompts.generated";
export { pools };
export const durations = [10, 15, 20, 30];
export const lifeOptions = [1, 2, 3, 4, 5];
export const levels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const startingLevels = [1, 3, 6] as const;
export type Settings = {
  seconds: number;
  lives: number;
  difficulty: (typeof startingLevels)[number];
};
export function levelName(level: number) {
  return level <= 2
    ? "Easy"
    : level <= 5
      ? "Medium"
      : level <= 8
        ? "Hard"
        : "Expert";
}
export const defaults: Settings = { seconds: 15, lives: 3, difficulty: 1 };
function draw(level: number, drawn: string[]) {
  const used = new Set(drawn);
  const options = pools[level].filter((x) => !used.has(x));
  // Earlier entries have more familiar or short answers. Every entry can win.
  const pick = () => Math.floor(Math.random() * options.length);
  return options[Math.min(pick(), pick())];
}
export function validSettings(s: Settings) {
  return (
    durations.includes(s.seconds) &&
    lifeOptions.includes(s.lives) &&
    startingLevels.includes(s.difficulty)
  );
}
export type Player = { id: string; hp: number; outAt?: number };
export type World = Settings & {
  phase: "ready" | "countdown" | "playing" | "over";
  players: Player[];
  viewers: string[];
  turn: number;
  index: number;
  prompt: string;
  drawn: string[];
  log: { i: number; w: string }[];
  miss: boolean;
};
export function init(
  ids: string[],
  { seconds, lives, difficulty }: Settings = defaults,
  watching: string[] = [],
): World {
  return {
    seconds,
    lives,
    difficulty,
    phase: "ready",
    viewers: ids.filter((id) => watching.includes(id)),
    players: ids
      .filter((id) => !watching.includes(id))
      .slice(0, 16)
      .map((id) => ({ id, hp: lives })),
    turn: 0,
    index: 0,
    prompt: draw(difficulty, []),
    drawn: [],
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
export function currentDifficulty(s: World, turn = s.turn) {
  const steps = Math.floor(
    turn / (turnsPerPlayer * Math.max(1, s.players.length)),
  );
  return levels[
    Math.min(levels.length - 1, levels.indexOf(s.difficulty) + steps)
  ];
}
export function advance(s: World, word?: string) {
  const p = s.players[s.index];
  s.miss = !word;
  if (word) {
    s.log.push({ w: word, i: s.index });
  } else p.hp = Math.max(0, p.hp - 1);
  if (!p.hp) p.outAt ??= s.turn;
  s.drawn.push(s.prompt);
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
  s.prompt = draw(currentDifficulty(s), s.drawn);
  s.phase = "playing";
}
export function valid(s: any, words: Set<string>): s is World {
  const num = (n: number, max: number) =>
    Number.isInteger(n) && n >= 0 && n <= max;
  return (
    !!s &&
    validSettings(s) &&
    ["playing", "countdown", "ready", "over"].includes(s.phase) &&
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
        num(p.hp, s.lives) &&
        (p.hp ? p.outAt === undefined : num(p.outAt ?? -1, s.turn)),
    ) &&
    new Set([...s.viewers, ...s.players.map((p: Player) => p.id)]).size ===
      s.players.length + s.viewers.length &&
    num(s.turn, 300) &&
    num(s.index, Math.max(0, s.players.length - 1)) &&
    Array.isArray(s.drawn) &&
    s.drawn.length === s.turn &&
    new Set(s.drawn).size === s.turn &&
    s.drawn.every((x: string, i: number) =>
      pools[currentDifficulty(s, i)].includes(x),
    ) &&
    ((s.phase === "over" && s.turn > 0 && s.drawn.at(-1) === s.prompt) ||
      (!s.drawn.includes(s.prompt) &&
        pools[currentDifficulty(s)].includes(s.prompt))) &&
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
