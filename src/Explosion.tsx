const star = Array.from({ length: 30 }, (_, i) => {
  const a = (i * Math.PI) / 15,
    r = i % 2 ? 85 : 120 + (i % 5) * 8;
  return [Math.cos(a) * r, Math.sin(a) * r].join(",");
}).join(" ");
export function Explosion() {
  return (
    <svg className="blast" aria-hidden="true" viewBox="-190 -190 380 380">
      <circle
        className="shock"
        r="140"
        fill="none"
        stroke="#ffbf50"
        strokeWidth="6"
      />
      {Array.from({ length: 20 }, (_, i) => (
        <g key={i} transform={"rotate(" + 18 * i + ")"}>
          <path
            className="debris"
            fill={["#ff7343", "#ffe567", "#fffcea"][i % 3]}
            d={i % 2 ? "M-6 1 L-2 -25 6 -13 4 2Z" : "M-4 0L0 -14 4 0 0 9Z"}
            style={{ animationDuration: 480 + (i % 4) * 76 + "ms" }}
          />
        </g>
      ))}
      <g className="impact">
        <polygon
          points={star}
          fill="#ff6332"
          stroke="#421432"
          strokeWidth="7"
        />
        <polygon
          points={star}
          fill="#ffbf32"
          transform="scale(.84) rotate(9)"
        />
        <polygon
          points={star}
          fill="#fff298"
          transform="scale(.62) rotate(-8)"
        />
        <text
          transform="rotate(-9)"
          y="25"
          textAnchor="middle"
          fill="#fff9df"
          stroke="#461537"
          strokeWidth="13"
          paintOrder="stroke"
        >
          BOOM!
        </text>
      </g>
    </svg>
  );
}
