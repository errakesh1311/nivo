import { useId } from "react";
import { JACKPOT } from "../lib/core.js";
import { useMounted } from "../hooks.js";

export const BANDS = [
  { lo: 300, hi: 549, color: "#e5484d", label: "Poor" },
  { lo: 550, hi: 649, color: "#f59f00", label: "Fair" },
  { lo: 650, hi: 749, color: "#74b816", label: "Good" },
  { lo: 750, hi: 900, color: "#2f9e44", label: "Excellent" },
];
export const bandOf = (s) => BANDS.find((b) => s >= b.lo && s <= b.hi) || BANDS[0];

// Semicircle credit score gauge, 300 to 900.
export function Gauge({ score }) {
  const m = useMounted();
  const cx = 150, cy = 160, r = 128;
  const f = (v) => (Math.min(900, Math.max(300, v)) - 300) / 600;
  const pt = (fr) => { const a = Math.PI * (1 - fr); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const arc = (f0, f1) => { const [x0, y0] = pt(f0), [x1, y1] = pt(f1); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  const fv = score ? f(score) : 0;
  const band = bandOf(score || 300);
  return (
    <svg viewBox="0 0 300 182" role="img" aria-label={score ? `Credit score ${score}, ${band.label}` : "No credit score yet"}>
      {BANDS.map((b) => (
        <path key={b.lo} d={arc(f(b.lo) + 0.006, f(Math.min(900, b.hi + 1)) - 0.006)} fill="none" stroke={b.color} strokeOpacity=".22" strokeWidth="14" />
      ))}
      {score ? (
        <>
          <path d={arc(0.0001, Math.max(0.001, fv))} fill="none" stroke={band.color} strokeWidth="14" pathLength="1" strokeDasharray="1 1" strokeDashoffset={m ? 0 : 1} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)" }} />
          <g style={{ transform: `rotate(${m ? fv * 180 : 0}deg)`, transformOrigin: `${cx}px ${cy}px`, transition: "transform 1.1s cubic-bezier(.2,.8,.2,1)" }}>
            <circle cx={cx - r} cy={cy} r="10" fill="var(--surface-container)" stroke={band.color} strokeWidth="4" />
          </g>
        </>
      ) : null}
      <text x={cx - r} y={cy + 22} textAnchor="middle" fill="var(--on-surface-variant)" fontSize="12" fontWeight="500">300</text>
      <text x={cx + r} y={cy + 22} textAnchor="middle" fill="var(--on-surface-variant)" fontSize="12" fontWeight="500">900</text>
    </svg>
  );
}

const short = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(v));

// Jackpot wheel; slot 0 starts at the top and slots run clockwise.
export function Wheel() {
  const g = "wg" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const n = JACKPOT.slots.length, cx = 150, cy = 150, R = 142, seg = 360 / n;
  const pt = (deg, rad) => { const a = ((deg - 90) * Math.PI) / 180; return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]; };
  return (
    <svg viewBox="0 0 300 300" aria-hidden="true">
      <defs>
        <radialGradient id={g} cx=".5" cy=".5" r=".6">
          <stop offset="0" stopColor="var(--gold-container)" />
          <stop offset="1" stopColor="var(--gold-container)" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={R + 6} fill="var(--surface-highest)" stroke="var(--gold)" strokeWidth="3" />
      {JACKPOT.slots.map((v, i) => {
        const a0 = i * seg, a1 = (i + 1) * seg, mid = a0 + seg / 2;
        const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [tx, ty] = pt(mid, R * 0.64);
        const top = v === Math.max(...JACKPOT.slots);
        return (
          <g key={i}>
            <path d={`M${cx} ${cy} L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`} fill={top ? `url(#${g})` : i % 2 ? "var(--surface-high)" : "var(--surface-container)"} stroke="var(--surface-highest)" strokeWidth="2" />
            <text x={tx} y={ty} transform={`rotate(${mid > 90 && mid < 270 ? mid + 180 : mid} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle" fill={v ? (top ? "var(--on-gold-container)" : "var(--primary)") : "var(--on-surface-variant)"} fontSize={v ? (top ? 22 : 19) : 11} fontWeight="500" letterSpacing={v ? 0 : 1}>
              {v ? short(v) : "NO WIN"}
            </text>
          </g>
        );
      })}
      {Array.from({ length: 16 }, (_, i) => {
        const [x, y] = pt(i * 22.5, R + 1);
        return <circle key={i} cx={x} cy={y} r="2.6" fill={i % 2 ? "var(--primary)" : "var(--gold)"} />;
      })}
      <circle cx={cx} cy={cy} r="32" fill="var(--primary)" />
      <path d="M140.5 160V140l19 20v-20" fill="none" stroke="var(--on-primary)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Spark({ points, height = 80 }) {
  const g = "sp" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
        <linearGradient id={g} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity=".22" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${X(points.length - 1)},${H} L${X(0)},${H} Z`} fill={`url(#${g})`} />
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {points.map((p, i) => (
        <circle key={i} cx={X(i)} cy={Y(p.y)} r="4" fill="var(--surface-container)" stroke="var(--primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
