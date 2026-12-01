import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ShieldCheck } from "lucide-react";
import { APP } from "../config.js";
import { hashPin, newSalt } from "../lib/pin.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { PinPad } from "../sheets/MoreSheets.jsx";

function ArtCards() {
  return (
    <svg viewBox="0 0 260 210" width="260" height="210" aria-hidden="true">
      <defs>
        <linearGradient id="oa" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#4F46E5" /><stop offset="1" stopColor="#8B7CFF" /></linearGradient>
        <linearGradient id="ob" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#0B8F72" /><stop offset="1" stopColor="#34D9AE" /></linearGradient>
        <linearGradient id="oc" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#E8434F" /><stop offset="1" stopColor="#FF9B85" /></linearGradient>
      </defs>
      <ellipse cx="130" cy="196" rx="96" ry="9" fill="var(--line)" />
      <g transform="rotate(-12 130 110)"><rect x="40" y="56" width="170" height="107" rx="16" fill="url(#oc)" /></g>
      <g transform="rotate(-4 130 110)"><rect x="44" y="60" width="170" height="107" rx="16" fill="url(#ob)" /></g>
      <rect x="48" y="66" width="170" height="107" rx="16" fill="url(#oa)" />
      <rect x="66" y="104" width="30" height="22" rx="5" fill="#F7E7A8" />
      <rect x="66" y="146" width="74" height="7" rx="3.5" fill="#fff" opacity=".75" />
      <rect x="66" y="82" width="56" height="8" rx="4" fill="#fff" opacity=".9" />
      <circle cx="196" cy="58" r="22" fill="#FFC15A" />
      <path d="M186 58l7 7 13-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ArtBell() {
  return (
    <svg viewBox="0 0 260 210" width="260" height="210" aria-hidden="true">
      <ellipse cx="130" cy="196" rx="90" ry="9" fill="var(--line)" />
      <rect x="54" y="40" width="152" height="140" rx="22" fill="var(--surface)" stroke="var(--line)" strokeWidth="3" />
      <rect x="54" y="40" width="152" height="38" rx="22" fill="#5B4BFF" />
      <rect x="54" y="60" width="152" height="18" fill="#5B4BFF" />
      {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={70 + c * 26} y={92 + r * 26} width="18" height="18" rx="5" fill={c === 3 && r === 1 ? "#E8434F" : "var(--surface-2)"} />))}
      <circle cx="200" cy="52" r="28" fill="#FFC15A" />
      <path d="M200 38c-8 0-13 6-13 13v8l-4 5h34l-4-5v-8c0-7-5-13-13-13z" fill="#fff" />
      <circle cx="200" cy="68" r="4" fill="#fff" />
    </svg>
  );
}
function ArtCoins() {
  return (
    <svg viewBox="0 0 260 210" width="260" height="210" aria-hidden="true">
      <ellipse cx="130" cy="196" rx="90" ry="9" fill="var(--line)" />
      <path d="M96 60h68v34c0 22-15 38-34 38s-34-16-34-38z" fill="#F5A524" />
      <path d="M96 70H78c0 22 10 34 22 36M164 70h18c0 22-10 34-22 36" fill="none" stroke="#F5A524" strokeWidth="8" strokeLinecap="round" />
      <rect x="118" y="130" width="24" height="26" fill="#D98A0B" />
      <rect x="96" y="154" width="68" height="16" rx="6" fill="#B45309" />
      <path d="M130 76l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#fff" opacity=".9" />
      {[[52, 150], [206, 140], [190, 176], [66, 182]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r="13" fill="#FFC15A" /><circle cx={x} cy={y} r="7" fill="none" stroke="#fff" strokeWidth="2.5" opacity=".8" /></g>
      ))}
    </svg>
  );
}

const SLIDES = [
  { art: ArtCards, h: "All your credit cards, in one place", p: "Due dates, bills, limits and spends, all on one screen." },
  { art: ArtBell, h: "Say goodbye to late fees", p: "Reminders before every due date, on your calendar and WhatsApp too." },
  { art: ArtCoins, h: "The right card for every spend", p: `${APP.name} tells you which card earns the most. Pay on time and earn ${APP.coins}.` },
];

export default function Onboarding() {
  const setProfile = useStore((s) => s.setProfile);
  const loadDemo = useStore((s) => s.loadDemo);
  const profile = useStore((s) => s.profile);
  const [step, setStep] = useState(0);
  const [slide, setSlide] = useState(0);
  const [name, setName] = useState(profile.name || "");
  const [agree, setAgree] = useState(false);
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState("");
  const [bad, setBad] = useState(false);

  async function onPin(v) {
    setPin(v);
    if (v.length < 4) return;
    if (!first) { setFirst(v); setPin(""); return; }
    if (v === first) {
      const salt = newSalt();
      setProfile({ lock: { salt, hash: await hashPin(v, salt) } });
      vibrate();
      setStep(4);
    } else {
      setBad(true);
      vibrate([20, 40, 20]);
      setTimeout(() => { setBad(false); setPin(""); setFirst(""); }, 450);
    }
  }
  function finish(demo) {
    setProfile({ onboarded: true, consentAt: new Date().toISOString(), name: name.trim().slice(0, 30) });
    if (demo) loadDemo();
    else setTimeout(() => useNav.getState().open("card"), 350);
  }

  const S = SLIDES[slide];
  return (
    <div className="ob">
      <AnimatePresence mode="wait">
        <motion.div key={step === 0 ? `s${slide}` : `st${step}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          {step === 0 && (
            <>
              <div className="row between">
                <b style={{ fontSize: 20, letterSpacing: "-0.02em" }}>{APP.name}</b>
                <button className="link" onClick={() => setStep(1)}>Skip</button>
              </div>
              <div className="ob-art"><S.art /></div>
              <h1>{S.h}</h1>
              <p className="lead">{S.p}</p>
              <div className="dots">{SLIDES.map((_, i) => <i key={i} className={i === slide ? "on" : ""} />)}</div>
              <button className="btn block" onClick={() => (slide < SLIDES.length - 1 ? setSlide(slide + 1) : setStep(1))}>{slide < SLIDES.length - 1 ? "Next" : "Get started"}</button>
            </>
          )}
          {step === 1 && (
            <>
              <div style={{ flex: 1 }}>
                <h1 style={{ marginTop: 40 }}>What should we call you?</h1>
                <p className="lead">Your first name is enough.</p>
                <input className="input" style={{ marginTop: 24, fontSize: 20, minHeight: 60 }} autoFocus maxLength={30} placeholder="e.g. Rakesh" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(2)} />
              </div>
              <button className="btn block" disabled={!name.trim()} onClick={() => setStep(2)}>Next</button>
            </>
          )}
          {step === 2 && (
            <>
              <div style={{ flex: 1 }}>
                <span className="ic" style={{ width: 56, height: 56, borderRadius: 18, background: "var(--mint-soft)", color: "var(--mint)", marginTop: 24 }}><ShieldCheck size={28} /></span>
                <h1 style={{ marginTop: 16 }}>Your data stays on your phone</h1>
                <div className="stack" style={{ marginTop: 18 }}>
                  {[
                    "We only save the bank name, card name, last 4 digits, dates, spends and reward rates.",
                    "We never ask for your full card number, CVV, PIN or OTP.",
                    "Everything stays on this phone. Nothing is sent to a server.",
                    "You can back up or delete everything from Profile at any time.",
                  ].map((t) => (
                    <div key={t} className="row" style={{ alignItems: "flex-start" }}>
                      <Check size={20} color="var(--mint)" style={{ flex: "none", marginTop: 2 }} />
                      <span className="muted">{t}</span>
                    </div>
                  ))}
                </div>
                <label className="check" style={{ marginTop: 22 }}>
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>I understand and agree to my data being stored this way.</span>
                </label>
              </div>
              <button className="btn block" disabled={!agree} onClick={() => setStep(3)}>Next</button>
            </>
          )}
          {step === 3 && (
            <>
              <div style={{ flex: 1, display: "grid", alignContent: "start" }}>
                <h1 style={{ marginTop: 24 }}>Set an app lock?</h1>
                <p className="lead">{first ? "Enter the same PIN again" : "A 4-digit PIN, just for this phone"}</p>
                <div className={"pin-dots" + (bad ? " shake" : "")} style={{ margin: "26px 0" }}>
                  {[0, 1, 2, 3].map((i) => <i key={i} className={pin.length > i ? "on" : ""} />)}
                </div>
                <PinPad value={pin} onChange={onPin} />
              </div>
              <button className="btn block ghost" style={{ marginTop: 16 }} onClick={() => setStep(4)}>Later</button>
            </>
          )}
          {step === 4 && (
            <>
              <div className="ob-art"><ArtCards /></div>
              <h1>You're all set{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}!</h1>
              <p className="lead">Add your first card, or explore the app with sample data.</p>
              <div className="stack" style={{ marginTop: 24 }}>
                <button className="btn block" onClick={() => finish(false)}>Add my first card</button>
                <button className="btn block ghost" onClick={() => finish(true)}>Explore with sample data</button>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
