import { useState, useEffect, useRef } from "react";
import { unlockSound, closeSound, setVolume, muteSound, sound } from "./sound";
import { Explosion } from "./Explosion";
import { createRoot } from "react-dom/client";
import {
  ExternalLink,
  Volume2,
  VolumeX,
  CircleHelp,
  Heart,
  ArrowRight,
  History,
  X,
  Timer,
  RotateCcw,
  Gamepad2,
  Zap,
  SlidersHorizontal,
} from "lucide-react";
import "@fontsource/fredoka/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import "./style.css";
import { minimum, turnsPerPlayer } from "./levels.mjs";
import { play, type View } from "./room";
import { Fireworks } from "./Fireworks";
import { Play, Eye, Crown, Trophy, Users } from "lucide-react";
import {
  levelName,
  currentDifficulty,
  check,
  durations,
  standings,
  startingLevels,
  lifeOptions,
} from "./game";
const colors = ["#aa8aff", "#61dfcc", "#ffac70", "#fb80ae"];
let quiet = false,
  hidden = false;
function Avatar({ i }: { i: number }) {
  return (
    <svg width="42" height="42" viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="21" fill={colors[i % 4]} />
      <g stroke="#24163f" strokeWidth="3.2" fill="none" strokeLinecap="round">
        {i % 2 ? (
          <path d="M11 20q3-6 6 0m10 0q3-6 6 0M17 26q5 7 10 0" />
        ) : (
          <path d="M14 16v4m16-4v4M17 26q5 6 10 0" />
        )}
      </g>
      <path
        stroke="#ff759d"
        strokeWidth="3"
        strokeLinecap="round"
        d="M9 24h4m18 0h4"
      />
    </svg>
  );
}
function useCountdown(v: View) {
  const {
    end,
    world: { phase, seconds, turn },
  } = v;
  const [, update] = useState(0);
  const active = phase === "playing";
  const left = active
    ? Math.max(
        0,
        Math.min(seconds, Math.ceil((end - performance.now()) / 1000)),
      )
    : seconds;
  useEffect(() => {
    if (!active || !left) return;
    // Recalculate at the next displayed second, even after a host correction.
    const timer = setTimeout(
      () => update((n) => n + 1),
      Math.max(1, end - performance.now() - (left - 1) * 1000 + 1),
    );
    return () => clearTimeout(timer);
  }, [end, active, left, turn]);
  // Keep the visual pulse on whole seconds. Fit extra ticks between those beats.
  useEffect(() => {
    if (!active || left < 1 || left > 6) return;
    const beats = left === 1 ? 6 : left === 2 ? 4 : left <= 4 ? 3 : 2;
    const start = end - left * 1000;
    const timers: number[] = [];
    for (let i = 1; i < beats; i++) {
      const at = start + (i * 1000) / beats;
      const delay = at - performance.now();
      if (delay <= 0) continue;
      timers.push(
        window.setTimeout(() => {
          // Skip stale clicks after a throttled tab wakes up.
          if (performance.now() - at < 90 && !hidden)
            sound(left <= 4 ? "alert" : "tick");
        }, delay),
      );
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [active, end, left, turn]);
  const last = useRef({ turn, left });
  const bomb = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (last.current.turn !== turn) last.current = { turn, left };
    if (!active || left >= last.current.left) return;
    last.current.left = left;
    if (!left || hidden) return;
    sound(left <= 4 ? "alert" : "tick");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bomb.current?.animate(
        [
          { scale: 1, filter: "brightness(1)" },
          {
            scale: left <= 4 ? 1.105 : 1.06,
            filter: "brightness(1.42)",
            offset: 0.28,
          },
          { scale: 1, filter: "brightness(1)" },
        ],
        { duration: 400, easing: "ease-out" },
      );
    }
  }, [active, left, turn]);
  return {
    bomb,
    left,
    heat: active ? Math.min(1, (seconds - left) / (seconds - 1)) : 0,
  };
}
function Name({
  id,
  v,
  centered = false,
}: {
  id: string;
  v: View;
  centered?: boolean;
}) {
  if (v.local) return <>Player {id}</>;
  if (v.me === id) return <>You</>;
  if (!v.members.includes(id))
    return (
      <>Player {v.world.players.findIndex((p) => p.id === id) + 1} · Left</>
    );
  return (
    <iframe
      title="Participant"
      sandbox="allow-scripts allow-same-origin"
      src={
        "https://www.free4talk.com/external-app-client.html?" +
        new URLSearchParams({
          type: "name",
          textAlign: centered ? "center" : "left",
          fontFamily: "Arial, sans-serif",
          fontWeight: "bold",
          fontSize: centered ? "13px" : "15px",
          lineHeight: centered ? "17px" : "21px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          width: "100%",
          color: "#ffffff",
          id,
        }).toString()
      }
    />
  );
}
function Lobby({
  v,
  act,
}: {
  v: View;
  act: (command: string, seat?: string) => void;
}) {
  const { host, me, local, world: s, members } = v;
  const count = s.players.length;
  const isPlaying = (id: string) => s.players.some((p) => p.id === id);
  function roles(id: string) {
    const player = isPlaying(id);
    return (
      <div
        className="roles"
        role="group"
        aria-label={local ? "Player " + id + " role" : "Your role"}
      >
        <button
          aria-pressed={player}
          disabled={!player && count >= 16}
          onClick={() => act("!player", id)}
        >
          <Users size={15} />
          Player
        </button>
        <button aria-pressed={!player} onClick={() => act("!viewer", id)}>
          <Eye size={15} />
          Viewer
        </button>
      </div>
    );
  }
  return (
    <main className="prelude lobby">
      <section className="roomCard">
        <div className="lobbyIntro">
          <img className="mascot" src="./bomb.svg" alt="" />
          <h1>Game lobby</h1>
          <div className="facts">
            <span>
              <Users size={16} />
              {count} {count === 1 ? "player" : "players"}
            </span>
            <span>
              <Eye size={16} />
              {members.length - count} watching
            </span>
            <span>
              <Timer size={16} />
              {s.seconds}s
            </span>
            <span>
              <Heart fill="#ff6a91" stroke="none" size={16} />
              {s.lives}
            </span>
            <span className="difficulty">{levelName(s.difficulty)}</span>
          </div>
        </div>
        <div className="lobbyControls">
          {!local && roles(me)}
          <div className="roster">
            {members.map((id, i) => (
              <div key={id} className="member">
                <Avatar i={i} />
                <strong>
                  <Name id={id} v={v} />
                </strong>
                {!local && id === host && (
                  <Crown aria-label="Host" color="#ffcf55" size={18} />
                )}
                {local ? (
                  roles(id)
                ) : (
                  <span className={isPlaying(id) ? "playingTag" : "watchTag"}>
                    {isPlaying(id) ? "Player" : "Viewer"}
                  </span>
                )}
              </div>
            ))}
          </div>
          <p role="status">
            {count < 2
              ? "At least 2 players are needed to start."
              : host === me
                ? "Start begins a 3-second countdown."
                : "Waiting for the host to start…"}
          </p>
          {host === me && (
            <button
              className="again primary"
              disabled={count < 2}
              onClick={() => act("!start")}
            >
              <Play fill="currentColor" size={19} />
              Start
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
function Results({ v, reset }: { v: View; reset: () => void }) {
  const ranks = standings(v.world);
  const winner = v.world.turn < 300 && ranks[0].hp ? ranks[0] : null;
  return (
    <main className="prelude">
      {winner && !hidden && <Fireworks />}
      <section className="roomCard results">
        <Trophy className="cup" size={76} fill="#ffce54" />
        <h1>
          {winner
            ? v.local
              ? "Player " + winner.id + " wins!"
              : winner.id === v.me
                ? "You win!"
                : "Player " + (winner.i + 1) + " wins!"
            : "Draw"}
        </h1>
        <h2>Leaderboard</h2>
        <div className="rank">
          <span>#</span>
          <span>Player</span>
          <span>Words</span>
          <span>Lives</span>
        </div>
        {ranks.map((p, i) => (
          <div
            className={"rank score" + (p === winner ? " champion" : "")}
            key={p.id}
          >
            <span>{i + 1}</span>
            <strong>
              <Avatar i={p.i} />
              <Name id={p.id} v={v} />
            </strong>
            <span>{p.words}</span>
            <span>{p.hp}</span>
          </div>
        ))}
        {v.host === v.me ? (
          <button className="again primary" onClick={reset}>
            <RotateCcw size={18} />
            Back to lobby
          </button>
        ) : (
          <p>Waiting for the host to reopen the lobby…</p>
        )}
      </section>
    </main>
  );
}
function Viewers({ v }: { v: View }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewers = v.members.filter(
    (id) => !v.world.players.some((p) => p.id === id && p.hp > 0),
  );
  return (
    <>
      <button
        className="viewerCount"
        aria-label={`Viewers (${viewers.length})`}
        onClick={() => dialog.current?.showModal()}
      >
        <Eye size={16} />
        {viewers.length}
      </button>
      <dialog ref={dialog} className="viewerList" aria-label="Viewers">
        <button
          aria-label="Close viewers"
          onClick={() => dialog.current?.close()}
        >
          <X size={18} />
        </button>
        <h2>Viewers · {viewers.length}</h2>
        {viewers.length === 0 && <p>No one is watching yet.</p>}
        {viewers.map((id, i) => (
          <div key={id} className="member">
            <Avatar i={i} />
            <strong>
              <Name id={id} v={v} />
            </strong>
            {id === v.host && <Crown aria-label="Host" size={17} />}
            <span className="watchTag">Viewer</span>
          </div>
        ))}
      </dialog>
    </>
  );
}
function Intermission({ v }: { v: View }) {
  const until = v.waiting?.until ?? v.end;
  const [, refresh] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => refresh((n) => n + 1), 100);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(1, Math.ceil((until - performance.now()) / 1000));
  return (
    <main className="prelude intermission">
      <div role="status">
        <h1>
          {v.waiting
            ? `Waiting for Player ${v.waiting.seat + 1}`
            : "Get ready!"}
        </h1>
        <strong key={seconds}>
          {seconds}
          {v.waiting && "s"}
        </strong>
        <p>
          {v.waiting
            ? "Game paused · Reconnecting…"
            : "First turn starts after the countdown."}
        </p>
      </div>
    </main>
  );
}
function Highlight({ text, prompt }: { text: string; prompt: string }) {
  return (
    <>
      {text
        .split(new RegExp("(" + prompt + ")", "gi"))
        .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
    </>
  );
}
function Board({
  preview,
  v,
  words,
  act,
}: {
  v: View;
  words: Set<string>;
  preview: (text: string) => void;
  act: (w: string) => void;
}) {
  const { world: s, me, host, local } = v;
  const { bomb, left, heat } = useCountdown(v);
  const [text, set] = useState(""),
    [error, warn] = useState("");
  const previous = useRef({
    round: v.round,
    turn: s.turn,
    words: s.log.length,
  });
  const [blast, setBlast] = useState(false);
  useEffect(() => {
    const last = previous.current;
    previous.current = { round: v.round, turn: s.turn, words: s.log.length };
    setBlast(false);
    if (last.round !== v.round || s.turn !== last.turn + 1 || hidden) return;
    if (s.miss) {
      setBlast(true);
      sound("boom");
      const timer = setTimeout(() => setBlast(false), 760);
      return () => clearTimeout(timer);
    }
    if (s.log.length > last.words) sound("correct");
  }, [s.turn, v.round]);
  const field = useRef<HTMLInputElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const p = s.players[s.index],
    over = s.phase === "over",
    mine = local || p.id === me;

  // Embedded apps can run without sandbox allow-forms. Send through the
  // game protocol directly for both keyboard and pointer input.
  const entry = useRef<HTMLDivElement>(null);
  function submitWord() {
    if (!mine || over) return;
    unlockSound();
    const msg = check(s, text, words);
    warn(msg);
    if (msg) {
      preview("");
      sound("wrong");
      set("");
      field.current?.focus();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        entry.current?.animate(
          [0, -8, 7, -5, 4, -2, 0].map((x) => ({
            transform: "translateX(" + x + "px)",
          })),
          { duration: 310 },
        );
      }
    } else act(text.trim().toLowerCase());
  }
  const watching = !local && !s.players.some((a) => a.id === me && a.hp);
  const name = (i: number) => <Name id={s.players[i].id} v={v} centered />;
  const wasMine = useRef(mine);
  useEffect(() => {
    if (wasMine.current || over) set("");
    else if (mine && text) preview(text);
    wasMine.current = mine;
    warn("");

    if (mine && !over) field.current?.focus();
  }, [v.round, s.turn, mine, over]);
  const live = v.draft;
  const count = s.players.length;
  const startAngle = count === 2 ? 180 : count === 4 ? 225 : -90;
  const target = startAngle + (360 * s.index) / count;
  // Advance clockwise even across the last-to-first boundary.
  const [heading, rotate] = useState(target);
  useEffect(() => {
    rotate((old) => target + 360 * Math.ceil((old - target) / 360));
  }, [target]);
  if (
    over &&
    !blast &&
    !(s.miss && !hidden && previous.current.turn !== s.turn)
  )
    return <Results v={v} reset={() => act("!reset")} />;
  return (
    <main className="game">
      <article>
        <div className="status">
          <b>
            {over
              ? "Game over"
              : local
                ? "Player " + p.id + "’s turn"
                : mine
                  ? "Your turn"
                  : "Player " + (s.index + 1) + "’s turn"}
          </b>
          {count > 8 && !mine && (
            <div className="active-name">{name(s.index)}</div>
          )}
          {!over && (
            <span className={"clock " + (left < 5 ? "urgent" : "")}>
              <Timer size={18} />
              {left}s
            </span>
          )}
        </div>
        <section
          className={"arena" + (count > 8 ? " dense" : "")}
          aria-label="Players"
        >
          <div className="orbit" />
          {s.players.map((a, i) => {
            const angle = ((startAngle + (360 * i) / count) * Math.PI) / 180;
            return (
              <div
                key={a.id}
                className={
                  "person" +
                  (i === s.index ? " current" : "") +
                  (!a.hp ? " out" : "")
                }
                aria-current={i === s.index ? "true" : undefined}
                style={{
                  left: 50 + 39 * Math.cos(angle) + "%",
                  top: 50 + 39 * Math.sin(angle) + "%",
                }}
              >
                <div className="face">
                  <Avatar i={i} />
                  {!local && (
                    <b className="number">{a.id === me ? "You" : i + 1}</b>
                  )}
                </div>
                {count <= 8 && <strong>{name(i)}</strong>}
                <div
                  className="hearts"
                  aria-label={a.hp + (a.hp === 1 ? " life" : " lives")}
                >
                  {a.hp ? (
                    count > 8 ? (
                      <>
                        <Heart size={11} fill="#ff6a91" stroke="none" />
                        {a.hp}
                      </>
                    ) : (
                      Array.from({ length: s.lives }, (_, j) => (
                        <Heart
                          key={j}
                          fill={j < a.hp ? "#ff6a91" : "#514475"}
                          stroke="none"
                        />
                      ))
                    )
                  ) : (
                    "Out"
                  )}
                </div>
              </div>
            );
          })}
          <div className="stage">
            <div className="halo" />
            <div className="bomb" ref={bomb}>
              <img
                src="./bomb.svg"
                alt=""
                style={{ transform: "rotate(" + heading + "deg)" }}
              />
              <div
                className="heat"
                style={{ opacity: heat, transition: heat ? undefined : "none" }}
              />
              <span className={s.prompt.length === 3 ? "triple" : undefined}>
                {over ? "★" : s.prompt}
              </span>
            </div>
            {!over && (
              <div
                className="pointer"
                aria-hidden="true"
                style={{ transform: "rotate(" + heading + "deg)" }}
              >
                <svg viewBox="0 0 50 46">
                  <path
                    d="M4 14H22V5L46 23 22 41V32H4Z"
                    fill="#ffda58"
                    stroke="#2a1633"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            )}
            {blast && <Explosion />}
          </div>
        </section>
        {!over && (
          <>
            {!mine && (
              <div className="hint remote">
                {live?.text ? (
                  <span className="live">
                    <Highlight text={live.text} prompt={s.prompt} />
                  </span>
                ) : watching ? (
                  "Watching · Join next round"
                ) : (
                  "Waiting for a word…"
                )}
              </div>
            )}
            <div
              ref={entry}
              className={"word-entry" + (mine ? " my-turn" : "")}
              role="group"
              aria-label="Answer"
            >
              <div className="word-field">
                {mine && (
                  <div className="mirror" aria-hidden="true" ref={mirror}>
                    <Highlight text={text} prompt={s.prompt} />
                  </div>
                )}
                <input
                  onScroll={(event) => {
                    if (mirror.current)
                      mirror.current.scrollLeft =
                        event.currentTarget.scrollLeft;
                  }}
                  ref={field}
                  enterKeyHint="send"
                  onKeyDown={(event) => {
                    if (
                      event.key !== "Enter" ||
                      event.nativeEvent.isComposing ||
                      event.nativeEvent.keyCode === 229
                    )
                      return;
                    event.preventDefault();
                    if (!event.repeat) submitWord();
                  }}
                  aria-invalid={!!error}
                  value={text}
                  maxLength={32}
                  disabled={watching}
                  onChange={(e) => {
                    if (mine) preview(e.target.value);
                    set(e.target.value);
                    warn("");
                  }}
                  aria-label="English word"
                  placeholder={
                    mine
                      ? "Type your word…"
                      : watching
                        ? "Watching…"
                        : "Prepare a word…"
                  }
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                />
              </div>
              <button
                type="button"
                onClick={submitWord}
                aria-label="Submit word"
                disabled={!mine}
              >
                <ArrowRight strokeWidth={3} />
              </button>
            </div>
            <div className={"note " + (error ? "error" : "")} role="status">
              {error ||
                (blast ? (
                  "Time’s up! One life lost."
                ) : (
                  <>
                    Lv {currentDifficulty(s)} ·{" "}
                    {levelName(currentDifficulty(s))}
                    {!local &&
                      !watching &&
                      (mine ? " · Typing is public" : " · Private draft")}
                  </>
                ))}
            </div>
          </>
        )}
        <section className="history">
          <Viewers v={v} />
          <h2>
            <History size={16} />
            Word log <small>{s.log.length}</small>
          </h2>
          <div className="entries">
            {s.log.length ? (
              s.log
                .slice()
                .reverse()
                .map((a) => (
                  <div className="row" key={a.w}>
                    <i style={{ background: colors[a.i % 4] }} />
                    {a.w}
                  </div>
                ))
            ) : (
              <span>No words yet</span>
            )}
          </div>
        </section>
      </article>
    </main>
  );
}
function App() {
  const [v, show] = useState<View | null>(null),
    [settings, openSettings] = useState(false),
    [help, toggle] = useState(false),
    [volume, changeVolume] = useState(100),
    [muted, silence] = useState(false),
    [step, progress] = useState("Loading dictionary…"),
    [slow, setSlow] = useState(false),
    [incompatible, mismatch] = useState(false),
    [fail, failed] = useState(false);
  useEffect(() => {
    if (v) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [!!v]);
  useEffect(() => {
    if (v?.world.phase !== "ready" || v.host !== v.me) openSettings(false);
  }, [v?.world.phase, v?.host, v?.me]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        toggle(false);
        openSettings(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const dict = useRef(new Set<string>()),
    game = useRef<ReturnType<typeof play> | null>(null);
  useEffect(() => {
    let live = true;
    window.addEventListener("pointerdown", unlockSound);
    window.addEventListener("keydown", unlockSound);
    game.current = play(
      dict.current,
      show,
      (m) => {
        hidden = m;
        muteSound(hidden || quiet);
      },
      window,
      progress,
      mismatch,
    );
    const controller = new AbortController();
    fetch("./words.txt?v=b78af5ad", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((raw) => {
        if (!live) return;
        for (const word of raw.trim().split(/\r?\n/)) dict.current.add(word);
        if (!dict.current.has("party")) throw Error("Dictionary unavailable");
        game.current?.dictionaryReady();
      })
      .catch(() => {
        if (live) failed(true);
      });
    return () => {
      controller.abort();
      live = false;
      window.removeEventListener("pointerdown", unlockSound);
      window.removeEventListener("keydown", unlockSound);
      game.current?.close();
      closeSound();
    };
  }, []);
  return (
    <>
      <header>
        <div className="brand">
          <Zap fill="#ffcf55" strokeWidth={2.6} />
          <div>
            JK<span>LM</span>
          </div>
        </div>
        <div className="tools">
          <div className="mode">
            <Gamepad2 size={19} />
            {window === parent ? "Local play" : "Free4Talk"}
          </div>
          {v && v.host === v.me && v.world.phase === "ready" && (
            <button
              aria-label="Game settings"
              onClick={() => openSettings(true)}
            >
              <SlidersHorizontal />
            </button>
          )}
          <button
            aria-label="Toggle sound"
            onClick={() => {
              quiet = !quiet;
              silence(quiet);
              muteSound(quiet || hidden);
              unlockSound();
            }}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <input
            className="volume"
            type="range"
            aria-label="Volume"
            min="0"
            max="100"
            value={muted ? 0 : volume}
            aria-valuetext={(muted ? 0 : volume) + "%"}
            onChange={(e) => {
              const value = e.currentTarget.valueAsNumber;
              quiet = value === 0;
              silence(quiet);
              if (value) {
                changeVolume(value);
                setVolume(value / 100);
              }
              muteSound(quiet || hidden);
              unlockSound();
            }}
          />
          <button aria-label="How to play" onClick={() => toggle(true)}>
            <CircleHelp />
          </button>
        </div>
      </header>
      {incompatible && (
        <div className="overlay mismatch" role="alert">
          <section>
            <h1>Version mismatch</h1>
            <p>
              Everyone in this room needs the same game version. Reload JKLM on
              all devices.
            </p>
            <button className="again" onClick={() => window.location.reload()}>
              Reload
            </button>
          </section>
        </div>
      )}
      {v ? (
        v.waiting || v.world.phase === "countdown" ? (
          <Intermission v={v} />
        ) : v.world.phase === "ready" ? (
          <Lobby
            v={v}
            act={(command, seat) => game.current?.act(command, seat)}
          />
        ) : (
          <Board
            preview={(text) => game.current?.preview(text)}
            v={v}
            words={dict.current}
            act={(w) => game.current?.act(w)}
          />
        )
      ) : (
        <div className="loading" role="status">
          <p>{fail ? "Could not load the dictionary." : step}</p>
          {(slow || fail) && (
            <>
              <p>Close JKLM and open it again from the App Store.</p>
              <button
                className="again"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </>
          )}
        </div>
      )}
      {settings && v && (
        <div className="overlay" onClick={() => openSettings(false)}>
          <section
            role="dialog"
            aria-label="Game settings"
            onClick={(e) => e.stopPropagation()}
          >
            <button aria-label="Close" onClick={() => openSettings(false)}>
              <X />
            </button>
            <h1>Game settings</h1>
            <p>Starting lives</p>
            <div
              className="options lives"
              role="group"
              aria-label="Starting lives"
            >
              {lifeOptions.map((n) => (
                <button
                  key={n}
                  aria-label={n + (n === 1 ? " life" : " lives")}
                  aria-pressed={v.world.lives === n}
                  onClick={() => game.current?.configure({ lives: n })}
                >
                  {n}
                </button>
              ))}
            </div>
            <p>Starting difficulty</p>
            <div className="options" role="group" aria-label="Difficulty">
              {startingLevels.map((level) => (
                <button
                  key={level}
                  aria-pressed={v.world.difficulty === level}
                  onClick={() => game.current?.configure({ difficulty: level })}
                >
                  {levelName(level)}
                </button>
              ))}
            </div>
            <div className="levelInfo" role="status">
              {minimum[v.world.difficulty].toLocaleString("en-US")}
              {v.world.difficulty === 1
                ? "+"
                : "–" +
                  (minimum[v.world.difficulty - 1] - 1).toLocaleString(
                    "en-US",
                  )}{" "}
              possible words
            </div>
            <p>Seconds per turn</p>
            <div className="options">
              {durations.map((n) => (
                <button
                  key={n}
                  aria-pressed={v.world.seconds === n}
                  onClick={() => game.current?.configure({ seconds: n })}
                >
                  {n}s
                </button>
              ))}
            </div>
            {v.local && (
              <>
                <p>Players on this device</p>
                <div className="options">
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      aria-pressed={v.members.length === n}
                      onClick={() => game.current?.configure({}, n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button className="again" onClick={() => openSettings(false)}>
              Done
            </button>
          </section>
        </div>
      )}
      {help && (
        <div className="overlay" onClick={() => toggle(false)}>
          <section
            role="dialog"
            aria-label="How to play"
            onClick={(e) => e.stopPropagation()}
          >
            <button aria-label="Close" onClick={() => toggle(false)}>
              <X />
            </button>
            <h1>How to play</h1>
            <p>
              {window === parent
                ? "Share this device and take turns."
                : "Play with others who have opened this app. Late arrivals watch until the next match."}
            </p>
            <p>
              Use the letters in order, side by side. For AR, try <em>pARty</em>
              . Short English words like <em>in</em> count for IN. No repeats.
            </p>
            <p>
              Difficulty increases every{" "}
              {turnsPerPlayer * (v?.world.players.length || 2)} turns up to
              level 10 (Expert).
              {window !== parent &&
                " Everyone sees the active player’s typing. Prepare your word privately until your turn."}
            </p>
            <p>
              Choose Player to compete or Viewer to watch. The host starts the
              3-second countdown. Each turn lasts {v?.world.seconds ?? 15}{" "}
              seconds. Miss and lose a life. The last player standing wins.
            </p>
            <p>
              Each player starts with {v?.world.lives ?? 3}{" "}
              {v?.world.lives === 1 ? "life" : "lives"}. At 300 turns the game
              ends in a draw.
            </p>
            <div className="credits" role="region" aria-label="Credits">
              <h2>Credits</h2>
              <div>
                Developed by <strong>kreazyme</strong>
              </div>
              <a
                href="https://github.com/kreazyme/f4t-jklm"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub · kreazyme/f4t-jklm{" "}
                <ExternalLink size={14} aria-hidden="true" />
              </a>
              <a
                href="https://github.com/lorenbrichter/Words/blob/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt"
                target="_blank"
                rel="noopener noreferrer"
              >
                Letterpress dictionary · CC0{" "}
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
            <button className="again" onClick={() => toggle(false)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(<App />);
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) root.unmount();
});
