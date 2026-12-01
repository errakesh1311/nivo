import { motion } from "framer-motion";
import { AlertTriangle, BellRing, Coins, Download, Plus, Sparkles, Target, Trophy, Wallet, X } from "lucide-react";
import { APP, CAT_COLORS } from "../config.js";
import { billedEstimate, byCat, diff, freeDays, key, monthKey, monthSpends, nextDue, nick, owed, sum, unbilled, utilization } from "../lib/core.js";
import { compact, fmtD, fmtS, hello, initials, leftText, rupee } from "../lib/format.js";
import { useInstall } from "../lib/install.js";
import { useCount, useData } from "../hooks.js";
import { useStore } from "../store.js";
import { useNav } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Empty, UtilBar } from "../ui/kit.jsx";

const TIPS = [
  "Statement date ke turant baad swipe karo. Us kharche pe sabse zyada interest-free din milte hain.",
  "Sirf minimum due bharne pe baaki amount pe bhaari interest lagta hai. Hamesha poora bill bharo.",
  "Card ki limit ka 30% se kam use karo. Credit score ke liye ye accha mana jata hai.",
  "Full card number, CVV ya OTP kisi ko mat batao. Bank kabhi nahi maangta.",
  "Kai cards fuel, rent aur wallet load pe reward nahi dete. Apne card ki T&C ek baar padh lo.",
  "Har mahine ek din fix karo jab saare cards ke bills check karo.",
];

function Hero({ s, d }) {
  const { open } = useNav.getState();
  const left = owed(s.b);
  const amount = useCount(s.generated ? left ?? 0 : unbilled(s.c, d.spends, d.t));
  const hot = s.left <= 3 && !s.paid;
  if (!s.generated) {
    return (
      <div className="hero">
        <div className="hero-deco" />
        <span className="chip">{leftText(s.left)}</span>
        <div className="k">Agla bill · {nick(s.c)}</div>
        <div className="amt num">{rupee(amount)}</div>
        <div className="who">ab tak ka kharcha · bill {fmtS(s.stmtDate)} ko banega · due {fmtD(s.u)}</div>
        <div className="btns">
          <button className="btn white" onClick={() => open("spend", { cardId: s.c.id })}>Kharcha jodo</button>
          <button className="btn ghost" onClick={() => open("remind", { cardId: s.c.id })}>Reminder</button>
        </div>
      </div>
    );
  }
  return (
    <div className={"hero" + (hot ? " hot" : "")}>
      <div className="hero-deco" />
      <span className="chip">{leftText(s.left)}</span>
      <div className="k">Agla bill · {nick(s.c)}</div>
      {left != null ? (
        <div className="amt num">{rupee(amount)}</div>
      ) : (
        <div className="amt" style={{ fontSize: 28 }}>Amount daalo</div>
      )}
      <div className="who">
        Due {fmtD(s.u)}
        {s.b?.minDue ? ` · minimum ${rupee(s.b.minDue)}` : ""}
        {left == null && s.c.stmt && billedEstimate(s.c, d.spends, s.u) > 0 ? ` · andaza ${rupee(billedEstimate(s.c, d.spends, s.u))}` : ""}
      </div>
      <div className="btns">
        <button className="btn white" onClick={() => open("pay", { cardId: s.c.id, due: key(s.u) })}>Bhar diya</button>
        {left == null ? (
          <button className="btn ghost" onClick={() => open("bill", { cardId: s.c.id, due: key(s.u) })}>Bill amount daalo</button>
        ) : (
          <button className="btn ghost" onClick={() => open("remind", { cardId: s.c.id })}>Reminder</button>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const d = useData();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const loadDemo = useStore((s) => s.loadDemo);
  const { open, push, setTab, say } = useNav.getState();
  const inst = useInstall();
  const coins = useCount(d.coins, 900);

  const unpaid = d.dues.filter((s) => !s.paid);
  const next = unpaid[0];
  const overdue = d.dues.filter((s) => s.overdue);
  const asks = d.dues.filter((s) => s.ask && !s.overdue);
  const mk = monthKey(d.t);
  const month = monthSpends(d.spends, mk);
  const total = sum(month, (s) => s.amount);
  const cats = byCat(month).slice(0, 3);
  const upcoming = d.dues.filter((s) => s.left <= 35);
  const showInstall = !inst.standalone && !profile.installHidden && (inst.canPrompt || inst.ios);
  const tip = TIPS[diff(new Date(2026, 0, 1), d.t) % TIPS.length];

  return (
    <>
      <div className="bar">
        <div>
          <p className="small muted">{hello()},</p>
          <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em" }}>{profile.name || "Dost"}</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="coinchip num" onClick={() => push("rewards")} aria-label={`${APP.coins}: ${d.coins}`}>
            <Coins size={18} /> {Math.round(coins)}
          </button>
          <button className="avatar" onClick={() => push("profile")} aria-label="Profile aur settings">{initials(profile.name)}</button>
        </div>
      </div>

      {showInstall && (
        <div className="install">
          <Download size={22} />
          <div className="grow">
            <div className="t">{APP.name} install karo</div>
            <div className="s">Home screen pe icon, offline bhi</div>
          </div>
          <button className="btn sm white" onClick={() => (inst.canPrompt ? inst.prompt() : open("install"))}>Install</button>
          <button className="icon-btn" style={{ background: "none", border: 0, color: "inherit", width: 36 }} onClick={() => setProfile({ installHidden: true })} aria-label="Band karo"><X size={18} /></button>
        </div>
      )}

      {overdue.map((s) => (
        <div key={s.c.id} className="alert" role="alert">
          <AlertTriangle size={20} style={{ flex: "none", marginTop: 2 }} />
          <div>
            {nick(s.c)} ka {rupee(s.overdue.owed)} overdue hai ({fmtS(s.overdue.due)} tha). Jaldi bharo, late fee bachao.
          </div>
          <button className="btn sm danger" style={{ background: "var(--coral)", color: "#fff" }} onClick={() => open("pay", { cardId: s.c.id, due: key(s.overdue.due) })}>Bharo</button>
        </div>
      ))}
      {asks.map((s) => (
        <div key={s.c.id} className="alert info">
          <BellRing size={20} style={{ flex: "none", marginTop: 2 }} />
          <div>{nick(s.c)} ka bill {fmtS(s.ask)} ko due tha. Bhar diya?</div>
          <button className="btn sm" onClick={() => open("pay", { cardId: s.c.id, due: key(s.ask) })}>Haan</button>
        </div>
      ))}

      {!d.cards.length ? (
        <div className="panel">
          <Empty title="Swagat hai!" text="Apna pehla credit card jodo. Bas bank, card ka naam, last 4 digits aur due date chahiye.">
            <div className="btns" style={{ width: "100%" }}>
              <button className="btn" onClick={() => open("card")}><Plus size={18} /> Card jodo</button>
              <button className="btn ghost" onClick={() => { loadDemo(); say("Sample data load ho gaya. Profile se hata sakte ho."); }}>Demo dekho</button>
            </div>
          </Empty>
        </div>
      ) : next ? (
        <Hero s={next} d={d} />
      ) : (
        <div className="hero done">
          <div className="hero-deco" />
          <div className="k">Is cycle ke saare bills</div>
          <div className="amt">Bhar diye</div>
          <div className="who">
            Streak: {d.streak} bill time pe · agla due {nick(d.dues[0].c)}, {fmtD(nextDue(d.dues[0].c, d.dues[0].u))}
          </div>
        </div>
      )}

      <div className="quick">
        <button className="qa" onClick={() => open("spend")}><i><Wallet size={22} /></i>Kharcha jodo</button>
        <button className="qa" onClick={() => push("best")}><i><Target size={22} /></i>Kaunsa card?</button>
        <button className="qa" onClick={() => open("remind")}><i><BellRing size={22} /></i>Reminders</button>
        <button className="qa" onClick={() => push("rewards")}><i><Trophy size={22} /></i>Rewards</button>
      </div>

      {d.cards.length > 0 && (
        <section className="sec">
          <div className="sec-h">
            <h2>Mere cards</h2>
            <button className="link" onClick={() => setTab("cards")}>Sab dekho</button>
          </div>
          <div className="carousel">
            {d.dues.map((s, i) => (
              <motion.div key={s.c.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
                <CardVisual card={s.c} small onClick={() => push("card", { id: s.c.id })} />
                <div className="row between" style={{ marginTop: 10, padding: "0 2px" }}>
                  <span className={"pill " + (s.paid ? "ok" : s.left <= 3 ? "hot" : "")}>{s.paid ? "Bhar diya" : leftText(s.left)}</span>
                  {freeDays(s.c, d.t) != null && <span className="tiny">{freeDays(s.c, d.t)} din free</span>}
                </div>
                <UtilBar value={utilization(s.c, d.bills, d.spends, d.t)} />
              </motion.div>
            ))}
            <button className="add-card" onClick={() => open("card")}><Plus size={26} />Naya card</button>
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="sec">
          <div className="sec-h"><h2>Aane wale dues</h2></div>
          <div className="panel tl">
            {upcoming.map((s) => {
              const left = owed(s.b);
              return (
                <button key={s.c.id} className={"tl-item li" + (s.paid ? " ok" : s.left <= 3 ? " hot" : "")} style={{ padding: "10px 0", minHeight: 56 }} onClick={() => push("card", { id: s.c.id })}>
                  <div>
                    <div className="t">{nick(s.c)}</div>
                    <div className="s">{fmtD(s.u)}{left != null && !s.paid ? ` · ${rupee(left)}` : ""}</div>
                  </div>
                  <span className={"r pill " + (s.paid ? "ok" : s.left <= 3 ? "hot" : "")}>{s.paid ? "Bhar diya" : leftText(s.left)}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {d.cards.length > 0 && (
        <section className="sec">
          <div className="sec-h">
            <h2>Is mahine ka kharcha</h2>
            <button className="link" onClick={() => setTab("spends")}>Details</button>
          </div>
          <button className="panel" style={{ width: "100%", border: 0, textAlign: "left", display: "block" }} onClick={() => setTab("spends")}>
            <div className="num" style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em" }}>{rupee(total)}</div>
            <p className="tiny" style={{ marginBottom: cats.length ? 14 : 0 }}>{month.length} {month.length === 1 ? "kharcha" : "kharche"} · {d.t.toLocaleDateString("en-IN", { month: "long" })}</p>
            {cats.map((c) => (
              <div key={c.id} style={{ marginTop: 10 }}>
                <div className="row between small"><span>{c.label}</span><b className="num">{compact(c.total)}</b></div>
                <div className="hbar" style={{ marginTop: 6 }}><i style={{ width: `${(c.total / (cats[0].total || 1)) * 100}%`, background: CAT_COLORS[c.id] }} /></div>
              </div>
            ))}
            {!cats.length && <p className="small muted" style={{ marginTop: 8 }}>Abhi koi kharcha nahi. Neeche + se jodo.</p>}
          </button>
        </section>
      )}

      <section className="sec">
        <div className="panel row" style={{ alignItems: "flex-start" }}>
          <span className="ic" style={{ background: "var(--sun-soft)", color: "var(--sun)" }}><Sparkles size={20} /></span>
          <div>
            <div style={{ fontWeight: 800, marginBottom: 2 }}>Aaj ki tip</div>
            <p className="small muted">{tip}</p>
          </div>
        </div>
      </section>
      <p className="tiny" style={{ textAlign: "center", marginTop: 18 }}>Aaj {fmtD(d.t)} · tumhara data sirf is phone me hai</p>
    </>
  );
}
