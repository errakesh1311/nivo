import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ShieldCheck } from "lucide-react";
import { APP } from "../config.js";
import { hashPin, newSalt } from "../lib/pin.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { PinPad } from "../sheets/MoreSheets.jsx";
import { Wheel } from "../ui/charts.jsx";
import { CoinIcon } from "../ui/kit.jsx";

function ArtCards() {
  return (
    <svg viewBox="0 0 280 220" width="280" height="220" aria-hidden="true">
      <defs>
        <linearGradient id="oa" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#121215" /><stop offset="1" stopColor="#3a3a44" /></linearGradient>
        <linearGradient id="ob" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#f0d283" /><stop offset="1" stopColor="#9b7426" /></linearGradient>
        <linearGradient id="oc" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#06372a" /><stop offset="1" stopColor="#1f8465" /></linearGradient>
        <linearGradient id="sheen" x1="0" x2="1" y1="0" y2="0"><stop offset=".3" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".16" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <ellipse cx="140" cy="206" rx="104" ry="8" fill="#1a1a1e" />
      <g transform="rotate(-14 140 118)"><rect x="46" y="62" width="180" height="114" rx="14" fill="url(#oc)" /></g>
      <g transform="rotate(-6 140 118)"><rect x="50" y="64" width="180" height="114" rx="14" fill="url(#ob)" /></g>
      <rect x="54" y="70" width="180" height="114" rx="14" fill="url(#oa)" stroke="#3a3a42" />
      <rect x="54" y="70" width="180" height="114" rx="14" fill="url(#sheen)" />
      <rect x="72" y="108" width="30" height="22" rx="4" fill="#d9b45c" />
      <rect x="72" y="88" width="64" height="7" rx="3.5" fill="#f5f4ef" opacity=".85" />
      <rect x="72" y="156" width="88" height="7" rx="3.5" fill="#f5f4ef" opacity=".5" />
      <circle cx="226" cy="66" r="24" fill="#3ddc84" />
      <path d="M215 66l8 8 14-15" fill="none" stroke="#04140b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ArtCoins() {
  return (
    <div style={{ position: "relative", width: 240, height: 220 }} aria-hidden="true">
      <div style={{ position: "absolute", left: 50, top: 20 }}><CoinIcon size={140} /></div>
      <div style={{ position: "absolute", left: 6, top: 136, opacity: 0.85 }}><CoinIcon size={56} /></div>
      <div style={{ position: "absolute", right: 0, top: 150, opacity: 0.7 }}><CoinIcon size={44} /></div>
      <div style={{ position: "absolute", right: 22, top: 8, opacity: 0.6 }}><CoinIcon size={30} /></div>
    </div>
  );
}
function ArtWheel() {
  return <div style={{ width: 220, height: 220 }} aria-hidden="true"><Wheel /></div>;
}

const SLIDES = [
  { art: ArtCards, h: "Every credit card bill, in one place", p: "See every due date and amount on one screen, and stop paying late fees." },
  { art: ArtCoins, h: "Pay on time. Get rewarded.", p: `Earn 1 ${APP.coins.replace(/s$/, "")} for every rupee you pay by the due date.` },
  { art: ArtWheel, h: "Scratch, spin, win", p: "Every payment brings a scratch card. Spin the jackpot for up to 10,000 coins." },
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
    const now = new Date().toISOString();
    setProfile({ onboarded: true, consentAt: now, since: now, name: name.trim().slice(0, 30) });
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
                <b className="serif" style={{ fontSize: 26 }}>{APP.name}</b>
                <button className="link" onClick={() => setStep(1)}>Skip</button>
              </div>
              <div className="ob-art"><S.art /></div>
              <h1>{S.h}</h1>
              <p className="lead">{S.p}</p>
              <div className="dots">{SLIDES.map((_, i) => <i key={i} className={i === slide ? "on" : ""} />)}</div>
              <button className="pop block" onClick={() => (slide < SLIDES.length - 1 ? setSlide(slide + 1) : setStep(1))}>{slide < SLIDES.length - 1 ? "Next" : "Get started"}</button>
            </>
          )}
          {step === 1 && (
            <>
              <div style={{ flex: 1 }}>
                <h1 style={{ marginTop: 40 }}>What should we call you?</h1>
                <p className="lead">Your first name is enough.</p>
                <input className="input" style={{ marginTop: 24, fontSize: 20, minHeight: 60 }} autoFocus maxLength={30} placeholder="e.g. Rakesh" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(2)} />
              </div>
              <button className="pop block" disabled={!name.trim()} onClick={() => setStep(2)}>Next</button>
            </>
          )}
          {step === 2 && (
            <>
              <div style={{ flex: 1 }}>
                <span className="ic" style={{ width: 56, height: 56, marginTop: 24, color: "var(--success)" }}><ShieldCheck size={28} /></span>
                <h1 style={{ marginTop: 18 }}>Your data stays on your phone</h1>
                <div className="stack" style={{ marginTop: 18 }}>
                  {[
                    "We only save the bank name, card name, last 4 digits, due dates, bills and payments.",
                    "We never ask for your full card number, CVV, PIN or OTP.",
                    "Everything stays on this phone. Nothing is sent to a server.",
                    "You can back up or delete everything from Profile at any time.",
                  ].map((t) => (
                    <div key={t} className="row" style={{ alignItems: "flex-start" }}>
                      <Check size={20} color="var(--success)" style={{ flex: "none", marginTop: 2 }} />
                      <span className="muted">{t}</span>
                    </div>
                  ))}
                </div>
                <label className="check" style={{ marginTop: 22 }}>
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>I understand and agree to my data being stored this way.</span>
                </label>
              </div>
              <button className="pop block" disabled={!agree} onClick={() => setStep(3)}>Next</button>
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
              <button className="btn block" style={{ marginTop: 16 }} onClick={() => setStep(4)}>Later</button>
            </>
          )}
          {step === 4 && (
            <>
              <div className="ob-art"><ArtCards /></div>
              <h1>You're all set{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}!</h1>
              <p className="lead">Add your first card, or explore {APP.name} with sample cards and test payments.</p>
              <div className="stack" style={{ marginTop: 24 }}>
                <button className="pop block" onClick={() => finish(false)}>Add my first card</button>
                <button className="btn block" onClick={() => finish(true)}>Explore with sample cards</button>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
