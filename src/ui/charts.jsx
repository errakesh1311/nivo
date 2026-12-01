import { useMounted } from "../hooks.js";

export function Ring({ value, size = 120, stroke = 12, color = "var(--brand)", children }) {
  const m = useMounted();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={m ? c * (1 - v) : c}
          style={{ transition: "stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Donut({ data, size = 140, stroke = 20, children }) {
  const m = useMounted();
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = data.length > 1 ? 3 : 0;
  let off = 0;
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        {data.map((d) => {
          const len = (c * d.value) / total;
          const el = (
            <circle
              key={d.id} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth={stroke}
              strokeDasharray={`${m ? Math.max(0.5, len - gap) : 0} ${c}`} strokeDashoffset={-off}
              style={{ transition: "stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)" }}
            />
          );
          off += len;
          return el;
        })}
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Bars({ data, fmt }) {
  const m = useMounted();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0,1fr))` }}>
      {data.map((d, i) => (
        <div key={d.id} className={"b" + (i === data.length - 1 ? " on" : "")}>
          <em>{d.value ? fmt(d.value) : ""}</em>
          <i style={{ height: m ? `${Math.max(4, (d.value / max) * 104)}px` : "4px" }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Spark({ points, height = 90 }) {
  if (points.length < 2) return null;
  const W = 300, H = height, pad = 10;
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys) - 10, hi = Math.max(...ys) + 10;
  const X = (i) => pad + (i * (W - pad * 2)) / (points.length - 1);
  const Y = (v) => H - pad - ((v - lo) / (hi - lo || 1)) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", height: "auto", overflow: "visible" }} aria-hidden="true">
      <defs>
        <linearGradient id="spk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--brand)" stopOpacity=".25" />
          <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${X(points.length - 1)},${H} L${X(0)},${H} Z`} fill="url(#spk)" />
      <path d={d} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {points.map((p, i) => (
        <circle key={i} cx={X(i)} cy={Y(p.y)} r="4.5" fill="var(--surface)" stroke="var(--brand)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
