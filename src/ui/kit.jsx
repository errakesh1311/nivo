import { useId } from "react";
import { ChevronLeft, X } from "lucide-react";
import { useNav } from "../nav.js";
import { useSheet } from "./Sheet.jsx";

const useSvgId = (p) => p + useId().replace(/[^a-zA-Z0-9_-]/g, "");

export function CoinIcon({ size = 20 }) {
  const g = useSvgId("coin");
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flex: "none", display: "block" }}>
      <defs>
        <radialGradient id={g} cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#fff1c2" />
          <stop offset=".55" stopColor="#e9c46a" />
          <stop offset="1" stopColor="#9c7726" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill={`url(#${g})`} />
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="#7a5b12" strokeOpacity=".45" strokeWidth="1.5" />
      <path d="M14.8 25.6V14.4l10.4 11.2V14.4" fill="none" stroke="#5c430c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Back({ title, sub, eyebrow, right }) {
  const pop = useNav((s) => s.pop);
  return (
    <>
      <div className="bar">
        <button className="back" onClick={pop} aria-label="Back">
          <ChevronLeft size={20} /> Back
        </button>
        {right}
      </div>
      {title && (
        <div className="top">
          <div>
            {eyebrow && <div className="eyebrow" style={{ marginBottom: 8 }}>{eyebrow}</div>}
            <h1>{title}</h1>
            {sub && <p className="sub">{sub}</p>}
          </div>
        </div>
      )}
    </>
  );
}

export function SheetHead({ title }) {
  const { controls, close } = useSheet();
  return (
    <div onPointerDown={(e) => controls?.start(e)} style={{ touchAction: "none" }}>
      <div className="sheet-grab"><i /></div>
      <div className="sheet-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={close} aria-label="Close" onPointerDown={(e) => e.stopPropagation()}>
          <X size={20} />
        </button>
      </div>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
}

export function Money({ value, onChange, autoFocus, label = "Amount", id }) {
  return (
    <div className="money">
      <span aria-hidden="true">₹</span>
      <input
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 10))}
      />
    </div>
  );
}

export function Seg({ value, options, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }) {
  return <button type="button" className="toggle" role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Empty({ title, text, children }) {
  return (
    <div className="empty">
      <svg className="art" viewBox="0 0 150 110" aria-hidden="true">
        <rect x="22" y="30" width="96" height="60" rx="9" fill="#1f8465" transform="rotate(-8 70 60)" />
        <rect x="30" y="24" width="96" height="60" rx="9" fill="#34343d" transform="rotate(-2 78 54)" />
        <rect x="36" y="22" width="96" height="60" rx="9" fill="#121215" stroke="#3a3a42" />
        <rect x="48" y="44" width="16" height="12" rx="2.5" fill="#d9b45c" />
        <rect x="48" y="66" width="44" height="4" rx="2" fill="#f5f4ef" opacity=".55" />
        <circle cx="128" cy="84" r="15" fill="#e9c46a" />
        <path d="M122.5 89.5v-11l11 11v-11" fill="none" stroke="#5c430c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h2>{title}</h2>
      {text && <p className="muted small" style={{ maxWidth: 310 }}>{text}</p>}
      {children}
    </div>
  );
}
