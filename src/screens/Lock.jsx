import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { APP } from "../config.js";
import { checkPin } from "../lib/pin.js";
import { clearNotifData } from "../lib/notify.js";
import { useStore } from "../store.js";
import { vibrate } from "../nav.js";
import { PinPad } from "../sheets/MoreSheets.jsx";

export default function Lock({ onOpen }) {
  const lock = useStore((s) => s.profile.lock);
  const name = useStore((s) => s.profile.name);
  const wipe = useStore((s) => s.wipe);
  const [pin, setPin] = useState("");
  const [bad, setBad] = useState(false);
  const [forgot, setForgot] = useState(0);

  async function onChange(v) {
    setPin(v);
    if (v.length < 4) return;
    if (await checkPin(v, lock)) {
      vibrate();
      onOpen();
    } else {
      setBad(true);
      vibrate([20, 40, 20]);
      setTimeout(() => { setBad(false); setPin(""); }, 420);
    }
  }

  return (
    <div className="lock" role="dialog" aria-label="App lock">
      <div style={{ textAlign: "center" }}>
        <span className="ic" style={{ width: 64, height: 64, borderRadius: 22, margin: "0 auto", background: "var(--brand-soft)", color: "var(--brand)" }}><LockKeyhole size={30} /></span>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 16 }}>{name ? `Welcome back, ${name.split(" ")[0]}` : APP.name}</h1>
        <p className="muted" style={{ marginTop: 6 }}>Enter your PIN</p>
        <div className={"pin-dots" + (bad ? " shake" : "")}>
          {[0, 1, 2, 3].map((i) => <i key={i} className={pin.length > i ? "on" : ""} />)}
        </div>
      </div>
      <div>
        <PinPad value={pin} onChange={onChange} />
        <div style={{ textAlign: "center", marginTop: 14 }}>
          {forgot === 0 && <button className="link" onClick={() => setForgot(1)}>Forgot PIN?</button>}
          {forgot > 0 && (
            <div className="stack">
              <p className="small muted">Your PIN was saved only on this phone, so it can't be recovered. Resetting will delete all app data.</p>
              <button className="btn block danger" onClick={async () => { if (forgot === 1) return setForgot(2); wipe(); await clearNotifData(); onOpen(); }}>
                {forgot === 1 ? "Reset app data" : "Sure? Delete everything"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
