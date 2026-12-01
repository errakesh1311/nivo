import { useEffect, useRef, useState } from "react";
import { BellRing, ChevronRight, Download, FlaskConical, Info, LockKeyhole, MessageSquareText, Palette, Smartphone, Trash2, Upload, Users } from "lucide-react";
import { isAndroidWeb, isNative } from "../lib/native.js";
import { APP } from "../config.js";
import { key, today } from "../lib/core.js";
import { initials, n0, plural } from "../lib/format.js";
import { useInstall } from "../lib/install.js";
import { clearNotifData } from "../lib/notify.js";
import { useData } from "../hooks.js";
import { exportData, useStore } from "../store.js";
import { useNav } from "../nav.js";
import { download } from "../sheets/MoreSheets.jsx";
import { Seg } from "../ui/kit.jsx";

function Row({ icon: I, t, s, onClick, danger }) {
  return (
    <button className="li" onClick={onClick}>
      <span className="ic" style={danger ? { color: "var(--error)" } : undefined}><I size={19} /></span>
      <div className="grow">
        <div className="t" style={danger ? { color: "var(--error)" } : undefined}>{t}</div>
        <div className="s">{s}</div>
      </div>
      <ChevronRight className="chev" size={18} />
    </button>
  );
}

export default function Profile() {
  const d = useData();
  const profile = useStore((s) => s.profile);
  const { setProfile, loadDemo, clearDemo, importData, wipe } = useStore.getState();
  const { open, say } = useNav.getState();
  const inst = useInstall();
  const file = useRef(null);
  const [name, setName] = useState(profile.name);
  // Profile is a tab that stays mounted, so pick up a name set elsewhere (onboarding, restore).
  useEffect(() => setName(profile.name), [profile.name]);
  const hasDemo = d.cards.some((c) => c.demo);
  const since = profile.since ? new Date(profile.since) : null;

  function backup() {
    download(`${APP.name.toLowerCase()}-backup-${key(today())}.json`, JSON.stringify(exportData(), null, 1), "application/json");
    say(isNative() ? "Choose where to save your backup" : "Backup file downloaded");
  }
  async function restoreFrom(f) {
    try {
      if (f.size > 5e6) throw new Error("big");
      const o = JSON.parse(await f.text());
      if (o?.app !== "nivo") throw new Error("not nivo");
      const n = Array.isArray(o.cards) ? o.cards.length : 0;
      open("confirm", {
        title: "Restore this backup?",
        text: `It has ${plural(n, "card")}. Everything currently in the app will be replaced by the backup.`,
        yes: "Restore",
        run: () => { importData(o); say("Backup restored"); },
      });
    } catch {
      say("This doesn't look like a Nivo backup file");
    }
  }

  return (
    <>
      <div className="bar" style={{ margin: "0 0 8px" }}>
        <h1 className="hello" style={{ fontSize: 24, lineHeight: "32px", fontWeight: 400 }}>Profile</h1>
      </div>
      <div className="row" style={{ margin: "0 0 20px", gap: 16 }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 20 }}>{initials(name)}</span>
        <div className="grow field">
          <label className="lbl" htmlFor="p-name">Your name</label>
          <input className="input" id="p-name" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} onBlur={() => setProfile({ name: name.trim() })} />
        </div>
      </div>

      <div className="panel">
        <div className="row between">
          <span className="pill gold">{d.tier.id === "member" ? "Member" : `${d.tier.label} member`}</span>
          {since && <span className="tiny">Since {since.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span>}
        </div>
        <div className="stats" style={{ marginTop: 18 }}>
          <div className="stat"><b className="num gold">{n0(d.balance)}</b><span>Coins</span></div>
          <div className="stat"><b className="num">{d.payments.length}</b><span>Payments</span></div>
          <div className="stat"><b className="num">{d.streak}</b><span>On-time streak</span></div>
        </div>
      </div>

      <section className="sec">
        <div className="sec-h"><h2>Payments</h2></div>
        <div className="banner info">
          <FlaskConical size={18} />
          <div><b>Test mode</b>Real bill payments start once {APP.name} goes live on Bharat Connect through a licensed partner. Until then, sample cards use test payments, and you pay your own cards in your bank or UPI app and confirm them here.</div>
        </div>
      </section>

      <section className="sec">
        <div className="sec-h"><h2>App</h2></div>
        <div className="list">
          <Row icon={LockKeyhole} t="App lock" s={profile.lock ? "On · 4-digit PIN" : "Off · set a PIN"} onClick={() => open("pin")} />
          <Row icon={BellRing} t="Reminders and notifications" s={profile.notif ? "Notifications on" : "Calendar, WhatsApp, notifications"} onClick={() => open("remind")} />
          {isNative() && <Row icon={MessageSquareText} t="Bills from SMS" s={profile.sms ? "On · bills fill in from your bank's SMS" : "Off · fill bills from your bank's SMS"} onClick={() => open("sms")} />}
          <div className="li" style={{ cursor: "default" }}>
            <span className="ic"><Palette size={19} /></span>
            <div className="grow">
              <div className="t">Theme</div>
              <div style={{ marginTop: 8 }}>
                <Seg label="Theme" value={profile.theme} onChange={(theme) => setProfile({ theme })} options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]} />
              </div>
            </div>
          </div>
          {isAndroidWeb() && (
            <a className="li" href={APP.apk} style={{ textDecoration: "none" }}>
              <span className="ic"><Smartphone size={19} /></span>
              <div className="grow"><div className="t">Get the Android app</div><div className="s">Download the {APP.name} APK and install it on this phone</div></div>
              <ChevronRight className="chev" size={18} />
            </a>
          )}
          {!isNative() && !isAndroidWeb() && !inst.standalone && <Row icon={Smartphone} t="Install on your phone" s="Home screen icon, full screen, works offline" onClick={() => (inst.canPrompt ? inst.prompt() : open("install"))} />}
        </div>
      </section>

      <section className="sec">
        <div className="sec-h"><h2>Your data</h2></div>
        <p className="small muted" style={{ marginBottom: 12 }}>Everything stays on this phone and is never sent to a server. Download a backup before you switch phones.</p>
        <div className="list">
          <Row icon={Download} t="Download backup" s="A file you can restore on a new phone" onClick={backup} />
          <Row icon={Upload} t="Restore from backup" s="Choose a backup file you downloaded earlier" onClick={() => file.current?.click()} />
          <Row
            icon={Users}
            t={hasDemo ? "Remove sample cards" : "Explore with sample cards"}
            s={hasDemo ? "Removes the sample cards, payments and coins" : "3 sample cards with test payments"}
            onClick={() => { if (hasDemo) { clearDemo(); say("Sample cards removed"); } else { loadDemo(); say("Sample cards loaded"); } }}
          />
          <Row
            icon={Trash2}
            danger
            t="Delete all data"
            s="This can't be undone"
            onClick={() => open("confirm", {
              title: "Delete all data?",
              text: "All cards, bills, payments, coins, scores and settings will be permanently deleted from this phone. Download a backup first if you need one.",
              yes: "Yes, delete everything",
              danger: true,
              run: async () => { wipe(); await clearNotifData(); useNav.setState({ stack: [], tab: "home" }); },
            })}
          />
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) restoreFrom(f); }} />
      </section>

      <section className="sec">
        <div className="panel row" style={{ alignItems: "flex-start" }}>
          <span className="ic"><Info size={19} /></span>
          <div className="small muted">
            <b style={{ color: "var(--on-surface)" }}>{APP.name} {APP.version}</b> · MVP. {APP.name} never asks for your full card number, CVV or OTP.
            <div><a className="link" href={APP.board} target="_blank" rel="noopener noreferrer">See the product roadmap</a></div>
          </div>
        </div>
      </section>
    </>
  );
}
