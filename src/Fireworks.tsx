import { useEffect, useRef } from "react";

export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ratio = Math.min(2, devicePixelRatio);
    function resize() {
      canvas.width = innerWidth * ratio;
      canvas.height = innerHeight * ratio;
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);
    const colors = ["#ffc94c", "#9c89ff", "#60fce0", "#ff779c", "#ffffae"];
    const bursts = Array.from({ length: 12 }, (_, i) => ({
      x: i % 2 ? 0.73 + Math.random() * 0.2 : 0.07 + Math.random() * 0.2,
      y: 0.08 + Math.random() * 0.42,
      delay: i * 0.32,
      color: colors[i % colors.length],
      sparks: Array.from({ length: 54 }, (_, j) => {
        const a = (j * 2 * Math.PI) / 54,
          v = 80 + Math.random() * 195;
        return {
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0.7 + Math.random() * 0.6,
        };
      }),
    }));
    let frame = 0;
    const start = performance.now();
    function draw(now: number) {
      const time = (now - start) / 1000;
      ctx!.clearRect(0, 0, innerWidth, innerHeight);
      ctx!.lineCap = "round";
      for (const b of bursts) {
        const age = time - b.delay;
        if (age < 0 || age > 1.3) continue;
        for (const p of b.sparks) {
          if (age > p.life) continue;
          const x = b.x * innerWidth,
            y = b.y * innerHeight;
          const previous = Math.max(0, age - 0.052);
          const distance = (t: number) => (1 - Math.exp(-1.5 * t)) / 1.5;
          ctx!.globalAlpha = 1 - (age / p.life) ** 2;
          ctx!.strokeStyle = age < 0.08 ? "#fff" : b.color;
          ctx!.lineWidth = 2.7 * (1 - age / p.life) + 0.6;
          ctx!.beginPath();
          ctx!.moveTo(
            x + p.vx * distance(previous),
            y + p.vy * distance(previous) + 105 * previous ** 2,
          );
          ctx!.lineTo(
            x + p.vx * distance(age),
            y + p.vy * distance(age) + 105 * age ** 2,
          );
          ctx!.stroke();
        }
      }
      if (time < 5) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas className="fireworks" ref={ref} aria-hidden="true" />;
}
