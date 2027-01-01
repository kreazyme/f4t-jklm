export const prompts =
  "AR IN ON EA AT ST OR AN RE OU AI ER TI EN LE CH RA RO SH TR OO ND PA TE AL IC UN TH IT NE ED TO LA SE CA CO LO MA TA BE BR GR PL BL PR CL CR SP OP AD IL ET US IR OW IG IS AP EL LI AC AM OM RI HE OS UR AS GE PE AB EM OT WA DA BA HA ME NO DE SI UT EE IO".split(
    " ",
  );
export const durations = [10, 15, 20, 30];
export const lifeOptions = [1, 2, 3, 4, 5];
export const levels = ["Easy", "Medium", "Hard"] as const;
export type Settings = {
  seconds: number;
  lives: number;
  difficulty: (typeof levels)[number];
};
export const defaults: Settings = { seconds: 15, lives: 3, difficulty: "Easy" };
// Counts against public/words.txt are verified by the dictionary test.
export const pools: Record<Settings["difficulty"], string[]> = {
  Easy: prompts,
  Medium:
    "GO KS WE PS AW WI UP KA AY AK EY PU FA MU EI NK AV FF GU YE OB MB OA SK HU UG FL DU UE UD OK EW NN EG AE UC SL PP YS LT GG RN IK YA UB UI AZ DR FU JA OE EV RK HS NU EX LD AF DD GH EB MM VO BB SY WO EF NY RG YL FR DY PY IB RL BS UA GY WH MY FT SW OF SN".split(
      " ",
    ),
  Hard: "ICE KED AKE GED ELS ASH GLE OKE INK DGE BED EAL ONG UNG UTE ITS ATS ROO UMP EES AIR ANK ROW LLS BAS HOO LOO UFF KES SPA LOW OOT TAS ULE GGE OWS EIN OOL OWE ARK CUR EED UNK OOK URS BUR SHO AMP AMA RUM AMB LIM DLE BRI AFF ULL LON UCK PAL SKE ODE RUS RSE OTT OTS BLA OON OSS WED MUS BES USH APE LEE BOO DIE ADS PES GAS PAS NDS AYS IDS BAL BAN COS EER ILS THS BBE UTS DDE LAM ANN UGH ITH CLO FLA GRI VIN NKE WEE NIE MME NAS ARM LUM RGE BRE OOS ECK EEN WER OIL GAR AGG IKE IPP BEL RAY OLD KIE BRO EDE OWN".split(
    " ",
  ),
};
export function validSettings(s: Settings) {
  return (
    durations.includes(s.seconds) &&
    lifeOptions.includes(s.lives) &&
    levels.includes(s.difficulty)
  );
}
export type Player = { id: string; hp: number; outAt?: number };
export type World = Settings & {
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
    prompt: pools[difficulty][0],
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
  const steps = Math.floor(turn / (2 * Math.max(1, s.players.length)));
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
  const pool = pools[currentDifficulty(s)].filter((x) => x !== s.prompt);
  s.prompt = pool[Math.floor(Math.random() * pool.length)];
  s.phase = "playing";
}
export function valid(s: any, words: Set<string>): s is World {
  const num = (n: number, max: number) =>
    Number.isInteger(n) && n >= 0 && n <= max;
  return (
    !!s &&
    validSettings(s) &&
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
        num(p.hp, s.lives) &&
        (p.hp ? p.outAt === undefined : num(p.outAt ?? -1, s.turn)),
    ) &&
    new Set([...s.viewers, ...s.players.map((p: Player) => p.id)]).size ===
      s.players.length + s.viewers.length &&
    num(s.turn, 300) &&
    num(s.index, Math.max(0, s.players.length - 1)) &&
    (pools[currentDifficulty(s)].includes(s.prompt) ||
      // A final move increments turn without drawing another prompt.
      (s.phase === "over" &&
        s.turn > 0 &&
        pools[currentDifficulty(s, s.turn - 1)].includes(s.prompt))) &&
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
