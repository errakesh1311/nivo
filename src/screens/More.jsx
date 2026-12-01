import { useRef, useState } from "react";
import { Award, BellRing, Coins, Database, Download, Flame, Info, LockKeyhole, Medal, Smartphone, Sparkles, Star, Target, Trash2, Trophy, Upload, Users } from "lucide-react";
import { APP } from "../config.js";
import { CATS, badges, coinEvents, key, nick, num, outstanding, parseKey, rank, today } from "../lib/core.js";
import { days, fmtS, initials, pct, plural, rupeeFine } from "../lib/format.js";
import { useInstall } from "../lib/install.js";
import { clearNotifData } from "../lib/notify.js";
import { useCount, useData } from "../hooks.js";
import { exportData, useStore } from "../store.js";
import { useNav } from "../nav.js";
import { download } from "../sheets/MoreSheets.jsx";
import { Back, CAT_ICON, Empty, Money, Seg } from "../ui/kit.jsx";

export function BestCard() {
  const d = useData();
  const { open } = useNav.getState();
  const [cat, setCat] = useState("online");
  const [amt, setAmt] = useState("5000");
  const a = num(amt, 0, 1e8) || 0;
  const r = rank(d.cards, cat, a, d.t, d.bills, d.spends);
  const top = r[0]?.val > 0 ? r[0] : null;
  return (
    <>
      <Back title="Which card should I use?" sub="Check before you spend to earn the most" />
      <Money id="best-amt" value={amt} onChange={setAmt} label="How much are you spending?" />
      <div className="catgrid" style={{ marginTop: 14 }}>
        {CATS.map((x) => {
          const I = CAT_ICON[x.id];
          return (
            <button key={x.id} className="cat" aria-pressed={cat === x.id} onClick={() => setCat(x.id)}>
              <I size={20} />
              {x.short}
            </button>
          );
        })}
      </div>
      <section className="sec" aria-live="polite">
        {!d.cards.length ? (
          <div className="panel"><Empty title="Add a card first" text="Add your cards and their reward rates, and the best card will show up here."><button className="btn" onClick={() => open("card")}>Add card</button></Empty></div>
        ) : !r.length ? (
          <div className="alert info">Only RuPay credit cards work on UPI. Edit your RuPay card and turn on "Linked to a UPI app".</div>
        ) : (
          r.map((x, i) => (
            <div key={x.c.id} className={"rank" + (top && i === 0 ? " best" : "")}>
              <div className="row between">
                <div>
                  <div style={{ fontWeight: 800 }}>{nick(x.c)}</div>
                  <div className="tiny">{pct(x.r)} value back{x.free != null ? ` · ${days(x.free)} interest-free` : ""}</div>
                </div>
                <div className="v num" style={{ color: top && i === 0 ? "var(--brand)" : "inherit" }}>{rupeeFine(x.val)}</div>
              </div>
              {top && i === 0 && <div className="pill brand" style={{ marginTop: 10 }}><Sparkles size={14} /> Use this one</div>}
              {x.after != null && x.after > 0.3 && (
                <p className="tiny" style={{ marginTop: 8, color: x.after > 0.5 ? "var(--coral)" : "var(--sun)" }}>
                  After this spend, you'll be using {Math.round(x.after * 100)}% of the limit.
                </p>
              )}
            </div>
          ))
        )}
        {r.length > 0 && !top && <p className="small muted" style={{ marginTop: 12 }}>None of your cards give rewards in this category. Pick the one with the most interest-free days.</p>}
      </section>
      <p className="tiny" style={{ marginTop: 16 }}>These are the rates you entered. Check monthly caps and exclusions in your card's terms.</p>
    </>
  );
}

export function Rewards() {
  const d = useData();
  const spendsN = d.spends.length;
  const utilOk = d.cards.some((c) => c.limit > 0) && d.cards.filter((c) => c.limit > 0).every((c) => outstanding(c, d.bills, d.spends, d.t) / c.limit < 0.3);
  const ev = coinEvents(d.cards, d.bills);
  const list = badges({ onTime: ev.length, streak: d.streak, spends: spendsN, utilOk, scores: d.scores.length });
  const coins = useCount(d.coins, 1000);
  const icons = [Star, Medal, Flame, Target, Award, Trophy];
  return (
    <>
      <Back title="Rewards" sub="Pay on time, earn coins" />
      <div className="hero" style={{ background: "radial-gradient(120% 140% at 100% 0%, #ffd166 0%, #f59f00 45%, #b45309 100%)", boxShadow: "0 18px 40px -18px rgb(245 159 0 / .6)" }}>
        <div className="hero-deco" />
        <div className="k">{APP.coins}</div>
        <div className="amt num"><Coins size={34} style={{ verticalAlign: "-4px" }} /> {Math.round(coins)}</div>
        <div className="who"><Flame size={16} style={{ verticalAlign: "-3px" }} /> Streak: {plural(d.streak, "bill")} paid on time</div>
      </div>
      <div className="panel" style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 800 }}>How do I earn coins?</div>
        <p className="small muted" style={{ marginTop: 6 }}>Pay your full bill before the due date: 1 coin for every ₹100, at least 10 per bill. Late or partial payments don't earn coins.</p>
        <p className="tiny" style={{ marginTop: 8 }}>This is a prototype, so coins can't be redeemed yet.</p>
      </div>
      <section className="sec">
        <div className="sec-h"><h2>Badges</h2><span className="tiny">{list.filter((b) => b.got).length}/{list.length}</span></div>
        <div className="badge-grid">
          {list.map((b, i) => {
            const I = icons[i % icons.length];
            return (
              <div key={b.id} className={"bdg" + (b.got ? "" : " off")} title={b.hint}>
                <i><I size={22} /></i>
                {b.label}
                {!b.got && <span className="tiny" style={{ fontWeight: 500 }}>{b.hint}</span>}
              </div>
            );
          })}
        </div>
      </section>
      <section className="sec">
        <div className="sec-h"><h2>Coin history</h2></div>
        {ev.length ? (
          <div className="list">
            {ev.slice(0, 20).map((e) => (
              <div key={e.card.id + e.due} className="li">
                <span className="ic" style={{ background: "var(--sun-soft)", color: "var(--sun)" }}><Coins size={20} /></span>
                <div className="grow"><div className="t">{nick(e.card)}</div><div className="s">Bill due {fmtS(parseKey(e.due))} · paid {fmtS(parseKey(e.date))}</div></div>
                <b className="r num" style={{ color: "var(--sun)" }}>+{e.pts}</b>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted">Pay your first bill on time and your coins will show up here.</p>
        )}
      </section>
    </>
  );
}

export function Profile() {
  const d = useData();
  const profile = useStore((s) => s.profile);
  const { setProfile, loadDemo, clearDemo, importData, wipe } = useStore.getState();
  const { open, say } = useNav.getState();
  const inst = useInstall();
  const file = useRef(null);
  const [name, setName] = useState(profile.name);
  const hasDemo = d.cards.some((c) => c.demo);

  function backup() {
    download(`${APP.name.toLowerCase()}-backup-${key(today())}.json`, JSON.stringify(exportData(), null, 1), "application/json");
    say("Backup file downloaded");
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
      <Back />
      <div className="row" style={{ marginBottom: 18 }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 22 }}>{initials(name)}</span>
        <div className="grow">
          <label className="lbl" htmlFor="p-name">Your name</label>
          <input className="input" id="p-name" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} onBlur={() => setProfile({ name: name.trim() })} />
        </div>
      </div>
      <div className="stats panel">
        <div className="stat"><b className="num">{d.cards.length}</b><span>Cards</span></div>
        <div className="stat"><b className="num" style={{ color: "var(--sun)" }}>{d.coins}</b><span>{APP.coins}</span></div>
        <div className="stat"><b className="num">{d.streak}</b><span>Streak</span></div>
      </div>

      <section className="sec">
        <div className="sec-h"><h2>App</h2></div>
        <div className="panel" style={{ padding: 16 }}>
          <div className="lbl" style={{ marginBottom: 8 }}>Theme</div>
          <Seg label="Theme" value={profile.theme} onChange={(v) => setProfile({ theme: v })} options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]} />
        </div>
        <div className="list" style={{ marginTop: 12 }}>
          <button className="li" onClick={() => open("pin")}>
            <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><LockKeyhole size={20} /></span>
            <div className="grow"><div className="t">App lock</div><div className="s">{profile.lock ? "On · 4-digit PIN" : "Off · set a PIN"}</div></div>
          </button>
          <button className="li" onClick={() => open("remind")}>
            <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><BellRing size={20} /></span>
            <div className="grow"><div className="t">Reminders and notifications</div><div className="s">{profile.notif ? "Notifications on" : "Calendar, WhatsApp, notifications"}</div></div>
          </button>
          {!inst.standalone && (
            <button className="li" onClick={() => (inst.canPrompt ? inst.prompt() : open("install"))}>
              <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><Smartphone size={20} /></span>
              <div className="grow"><div className="t">Install on your phone</div><div className="s">Home screen icon, full screen, works offline</div></div>
            </button>
          )}
        </div>
      </section>

      <section className="sec">
        <div className="sec-h"><h2>Your data</h2></div>
        <div className="alert info" style={{ alignItems: "center" }}>
          <Database size={20} style={{ flex: "none" }} />
          <span className="small">All your data stays on this phone and is never sent to a server. Download a backup before you switch phones.</span>
        </div>
        <div className="list">
          <button className="li" onClick={backup}>
            <span className="ic" style={{ background: "var(--mint-soft)", color: "var(--mint)" }}><Download size={20} /></span>
            <div className="grow"><div className="t">Download backup</div><div className="s">A JSON file you can restore on a new phone</div></div>
          </button>
          <button className="li" onClick={() => file.current?.click()}>
            <span className="ic" style={{ background: "var(--mint-soft)", color: "var(--mint)" }}><Upload size={20} /></span>
            <div className="grow"><div className="t">Restore from backup</div><div className="s">Choose a backup file you downloaded earlier</div></div>
          </button>
          <button className="li" onClick={() => { if (hasDemo) { clearDemo(); say("Sample data removed"); } else { loadDemo(); say("Sample data loaded"); } }}>
            <span className="ic" style={{ background: "var(--sun-soft)", color: "var(--sun)" }}><Users size={20} /></span>
            <div className="grow"><div className="t">{hasDemo ? "Remove sample data" : "Explore with sample data"}</div><div className="s">{hasDemo ? "Only the sample cards and spends are removed" : "3 sample cards to try the app with"}</div></div>
          </button>
          <button
            className="li"
            onClick={() => open("confirm", {
              title: "Delete all data?",
              text: "All cards, bills, spends, scores and settings will be permanently deleted from this phone. Download a backup first if you need one.",
              yes: "Yes, delete everything",
              danger: true,
              run: async () => { wipe(); await clearNotifData(); useNav.setState({ stack: [], tab: "home" }); },
            })}
          >
            <span className="ic" style={{ background: "var(--coral-soft)", color: "var(--coral)" }}><Trash2 size={20} /></span>
            <div className="grow"><div className="t" style={{ color: "var(--coral)" }}>Delete all data</div><div className="s">This can't be undone</div></div>
          </button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) restoreFrom(f); }} />
      </section>

      <section className="sec">
        <div className="panel row" style={{ alignItems: "flex-start" }}>
          <span className="ic" style={{ background: "var(--surface-2)", color: "var(--ink-2)" }}><Info size={20} /></span>
          <div className="small muted">
            <b style={{ color: "var(--ink)" }}>{APP.name} {APP.version}</b> · MVP. This app doesn't make payments and will never ask for your card number, CVV or OTP. Rewards are estimates based on the rates you entered.
            <div style={{ marginTop: 8 }}><a href={APP.board} target="_blank" rel="noopener noreferrer" style={{ color: "var(--brand)", fontWeight: 700 }}>See the product roadmap</a></div>
          </div>
        </div>
      </section>
    </>
  );
}
