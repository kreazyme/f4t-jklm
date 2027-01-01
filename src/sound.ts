// Short, local Web Audio effects. No downloaded samples.
let ctx: AudioContext | undefined;
let output: GainNode | undefined;
let muted = false;
let volume = 1;
export function setVolume(level: number) {
  volume = level;
  if (output && !muted) output.gain.value = volume;
}

export function unlockSound() {
  if (muted || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    output = ctx.createGain();
    output.gain.value = volume;
    output.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}
export function muteSound(value: boolean) {
  muted = value;
  if (output) output.gain.value = value ? 0 : volume;
}
export function closeSound() {
  void ctx?.close();
  ctx = undefined;
  output = undefined;
}

export function sound(effect: "tick" | "alert" | "correct" | "wrong" | "boom") {
  if (!ctx || !output || muted || ctx.state === "closed") return;
  const c = ctx,
    bus = output,
    t = c.currentTime;
  function sweep(
    from: number,
    to: number,
    length: number,
    volume: number,
    delay = 0,
    wave: OscillatorType = "sine",
  ) {
    const osc = c.createOscillator(),
      env = c.createGain(),
      start = t + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(volume, start + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(env).connect(bus);
    osc.start(start);
    osc.stop(start + length);
  }
  switch (effect) {
    case "tick":
      sweep(1040, 485, 0.06, 0.065, 0, "triangle");
      break;
    case "alert":
      sweep(1580, 630, 0.09, 0.105, 0, "triangle");
      sweep(280, 90, 0.16, 0.085);
      break;
    case "correct":
      sweep(580, 1380, 0.15, 0.12);
      sweep(1100, 1720, 0.19, 0.06, 0.055);
      break;
    case "wrong":
      sweep(330, 95, 0.22, 0.12, 0, "triangle");
      sweep(225, 75, 0.16, 0.09, 0.065, "triangle");
      break;
    case "boom": {
      sweep(240, 40, 0.32, 0.25);
      sweep(92, 30, 0.82, 0.21, 0.045, "triangle");
      const buffer = c.createBuffer(
        1,
        Math.floor(c.sampleRate * 0.84),
        c.sampleRate,
      );
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const x = i / c.sampleRate;
        const decay =
          0.72 * Math.exp(-9 * x) +
          (x > 0.11 ? 0.26 * Math.exp(-6 * (x - 0.11)) : 0);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      const noise = c.createBufferSource(),
        filter = c.createBiquadFilter();
      noise.buffer = buffer;
      filter.frequency.setValueAtTime(6800, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + 0.56);
      noise.connect(filter).connect(bus);
      noise.start(t);
    }
  }
}
