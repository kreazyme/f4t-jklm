import { useState, useEffect, useRef } from "react";
import { unlockSound, closeSound, muteSound, sound } from "./sound";
import { Explosion } from "./Explosion";
import { createRoot } from "react-dom/client";
import {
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
import { play, type View } from "./room";
import { check, durations } from "./game";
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
function Board({
  v,
  words,
  act,
}: {
  v: View;
  words: Set<string>;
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
  const p = s.players[s.index],
    over = s.phase === "over",
    ready = s.phase === "ready",
    mine = local || p.id === me,
    waiting = s.players.length < 2;
  const watching = !local && !s.players.some((a) => a.id === me && a.hp);
  const name = (i: number) =>
    local ? (
      "Player " + (i + 1)
    ) : s.players[i].id === me ? (
      "You"
    ) : (
      <iframe
        title={"Player " + (i + 1)}
        sandbox="allow-scripts allow-same-origin"
        src={
          "https://www.free4talk.com/external-app-client.html?type=name&textAlign=center&fontSize=12px&fontWeight=bold&color=%23ffffff&id=" +
          encodeURIComponent(s.players[i].id)
        }
      />
    );
  useEffect(() => {
    set("");
    warn("");

    if (mine && !over && !waiting) field.current?.focus();
  }, [v.round, s.turn, mine, waiting, over]);
  const count = s.players.length;
  const startAngle = count === 2 ? 180 : count === 4 ? 225 : -90;
  const target = startAngle + (360 * s.index) / count;
  // Advance clockwise even across the last-to-first boundary.
  const [heading, rotate] = useState(target);
  useEffect(() => {
    rotate((old) => target + 360 * Math.ceil((old - target) / 360));
  }, [target]);
  return (
    <main>
      <article>
        <div className="status">
          <b>
            {over
              ? "Game over"
              : waiting
                ? "Waiting for players"
                : local
                  ? "Player " + (s.index + 1) + "’s turn"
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
                <div className="hearts" aria-label={a.hp + " lives"}>
                  {a.hp ? (
                    count > 8 ? (
                      <>
                        <Heart size={11} fill="#ff6a91" stroke="none" />
                        {a.hp}
                      </>
                    ) : (
                      Array.from({ length: Math.max(3, a.hp) }, (_, j) => (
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
                src="./fuse.svg"
                alt=""
                style={{ transform: "rotate(" + heading + "deg)" }}
              />
              <div
                className="heat"
                style={{ opacity: heat, transition: heat ? undefined : "none" }}
              />
              <span>{over ? "★" : s.prompt}</span>
            </div>
            {!waiting && !over && (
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
        {over ? (
          <>
            <h1>
              {s.turn >= 300 || !s.players.some((a) => a.hp) ? (
                "Draw"
              ) : (
                <>Player {s.index + 1} wins!</>
              )}
            </h1>
            {host === me ? (
              <button className="again" onClick={() => act("!reset")}>
                <RotateCcw />
                Play again
              </button>
            ) : (
              <p>Waiting for the host</p>
            )}
          </>
        ) : (
          <>
            <div className="hint">
              {waiting ? (
                "Invite a friend in Free4Talk"
              ) : mine ? (
                <>
                  Type a word containing <em>{s.prompt}</em>
                </>
              ) : watching ? (
                "Watching · Join next round"
              ) : (
                "Waiting for a word…"
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                unlockSound();
                const msg = check(s, text, words);
                warn(msg);
                if (msg) {
                  sound("wrong");
                  set("");
                  field.current?.focus();
                  if (
                    !window.matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                  ) {
                    e.currentTarget.animate(
                      [0, -8, 7, -5, 4, -2, 0].map((x) => ({
                        transform: "translateX(" + x + "px)",
                      })),
                      { duration: 310 },
                    );
                  }
                } else act(text.trim().toLowerCase());
              }}
            >
              <input
                ref={field}
                aria-invalid={!!error}
                value={text}
                maxLength={32}
                disabled={!mine || waiting}
                onChange={(e) => {
                  set(e.target.value);
                  warn("");
                }}
                aria-label="English word"
                placeholder={mine ? "Type your word…" : "Watching…"}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
              />
              <button aria-label="Submit word" disabled={!mine || waiting}>
                <ArrowRight strokeWidth={3} />
              </button>
            </form>
            <div className={"note " + (error ? "error" : "")} role="status">
              {error ||
                (ready && !waiting
                  ? "First word starts the timer"
                  : s.miss
                    ? "Time’s up! One life lost."
                    : "")}
            </div>
          </>
        )}
      </article>
      <section className="history">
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
    </main>
  );
}
function App() {
  const [v, show] = useState<View | null>(null),
    [settings, openSettings] = useState(false),
    [help, toggle] = useState(false),
    [muted, silence] = useState(false),
    [fail, failed] = useState(false);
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
    fetch("./words.txt")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((raw) => {
        if (!live) return;
        dict.current = new Set(raw.trim().split("\n"));
        game.current = play(dict.current, show, (m) => {
          hidden = m;
          muteSound(hidden || quiet);
        });
      })
      .catch(() => failed(true));
    return () => {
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
          Word<span>Fuse</span>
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
          <button aria-label="How to play" onClick={() => toggle(true)}>
            <CircleHelp />
          </button>
        </div>
      </header>
      {v ? (
        <Board v={v} words={dict.current} act={(w) => game.current?.act(w)} />
      ) : (
        <p className="loading">
          {fail ? "Could not load game. Refresh to retry." : "Connecting…"}
        </p>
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
            <p>Seconds per turn</p>
            <div className="options">
              {durations.map((n) => (
                <button
                  key={n}
                  aria-pressed={v.world.seconds === n}
                  onClick={() =>
                    game.current?.configure(n, v.world.players.length)
                  }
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
                      aria-pressed={v.world.players.length === n}
                      onClick={() =>
                        game.current?.configure(v.world.seconds, n)
                      }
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
              The first valid word starts play. Each following turn lasts{" "}
              {v?.world.seconds ?? 15} seconds. Miss and lose a life. The last
              player standing wins.
            </p>
            <p>
              Each player starts with 3 lives. At 300 turns the game ends in a
              draw.
            </p>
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
