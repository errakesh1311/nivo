import { ChevronLeft, Fuel, Plane, QrCode, ReceiptText, Shapes, ShoppingBag, ShoppingBasket, UtensilsCrossed, X } from "lucide-react";
import { CAT_COLORS } from "../config.js";
import { useNav } from "../nav.js";
import { useSheet } from "./Sheet.jsx";

export const CAT_ICON = { online: ShoppingBag, dining: UtensilsCrossed, grocery: ShoppingBasket, fuel: Fuel, travel: Plane, bills: ReceiptText, upi: QrCode, other: Shapes };

export function CatIcon({ cat, size = 20 }) {
  const I = CAT_ICON[cat] || Shapes;
  const c = CAT_COLORS[cat] || CAT_COLORS.other;
  return (
    <span className="ic" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, color: c }}>
      <I size={size} strokeWidth={2.2} />
    </span>
  );
}

export function Back({ title, sub, right }) {
  const pop = useNav((s) => s.pop);
  return (
    <>
      <div className="bar">
        <button className="back" onClick={pop} aria-label="Wapas">
          <ChevronLeft size={22} /> Wapas
        </button>
        {right}
      </div>
      {title && (
        <div className="top" style={{ marginTop: 2 }}>
          <div>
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
        <button className="icon-btn" onClick={close} aria-label="Band karo" onPointerDown={(e) => e.stopPropagation()}>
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
      <svg className="art" viewBox="0 0 120 90" aria-hidden="true">
        <rect x="18" y="22" width="78" height="50" rx="9" fill="var(--brand-soft)" />
        <rect x="28" y="12" width="78" height="50" rx="9" fill="var(--brand)" opacity=".9" />
        <rect x="38" y="24" width="14" height="10" rx="2.5" fill="#ffd166" />
        <rect x="38" y="44" width="40" height="5" rx="2.5" fill="#fff" opacity=".7" />
        <circle cx="96" cy="66" r="13" fill="#ffc15a" />
        <circle cx="96" cy="66" r="7" fill="none" stroke="#fff" strokeWidth="2.5" opacity=".8" />
      </svg>
      <h2 style={{ fontSize: 19, fontWeight: 800 }}>{title}</h2>
      {text && <p className="muted small" style={{ maxWidth: 300 }}>{text}</p>}
      {children}
    </div>
  );
}

export function UtilBar({ value }) {
  if (value == null) return null;
  const p = Math.min(100, Math.round(value * 100));
  return (
    <div className="util">
      <div className="row between tiny">
        <span>Limit use</span>
        <b style={{ color: p > 50 ? "var(--coral)" : p > 30 ? "var(--sun)" : "var(--mint)" }}>{p}%</b>
      </div>
      <div className="util-bar">
        <i className={p > 50 ? "bad" : p > 30 ? "warn" : ""} style={{ width: `${Math.max(2, p)}%` }} />
      </div>
    </div>
  );
}
