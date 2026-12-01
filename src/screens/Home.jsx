import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, BellRing, Check, ChevronRight, Download, Plus, X } from "lucide-react";
import { APP } from "../config.js";
import { dueNow, key, nextDue, nick, owed, payTarget } from "../lib/core.js";
import { fmtD, fmtS, hello, initials, leftText, n0, plural, rupee } from "../lib/format.js";
import { useInstall } from "../lib/install.js";
import { isNative } from "../lib/native.js";
import { useCount, useData } from "../hooks.js";
import { useStore } from "../store.js";
import { useNav } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { bandOf } from "../ui/charts.jsx";
import { CoinIcon, Empty } from "../ui/kit.jsx";

function CardTile({ s, i }) {
  const { push, open } = useNav.getState();
  const t = payTarget(s);
  const amt = dueNow(s);
  const known = owed(t.bill) != null;
  let when, cls = "", action;
  if (s.overdue) {
    when = `Overdue since ${fmtS(s.overdue.due)}`;
    cls = "hot";
  } else if (s.paid) {
    when = `Paid · next bill ${fmtS(nextDue(s.c, s.u))}`;
    cls = "ok";
  } else if (known) {
    when = `Due ${fmtD(s.u)} · ${leftText(s.left)}`;
    cls = s.left <= 3 ? "hot" : "";
  } else {
    when = `Due ${fmtD(s.u)} · bill not added`;
  }
  if (s.overdue || (!s.paid && known)) action = <button className="pop sm" onClick={() => push("pay", { cardId: s.c.id, due: key(t.due) })}>Pay</button>;
  else if (s.paid) action = <span className="pill ok">Paid</span>;
  else action = <button className="btn sm" onClick={() => open("bill", { cardId: s.c.id, due: key(s.u) })}>Add bill</button>;
  return (
    <motion.div className="ctile" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      <CardVisual card={s.c} onClick={() => push("card", { id: s.c.id })} />
      <div className="ctile-bar">
        <div>
          <div className="amt num">{s.paid && !s.overdue ? "₹0" : amt != null ? rupee(amt) : "—"}</div>
          <div className={"when " + cls}>{when}</div>
        </div>
        {action}
      </div>
    </motion.div>
  );
}

export default function Home() {
  const d = useData();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const loadDemo = useStore((s) => s.loadDemo);
  const { open, push, setTab, say } = useNav.getState();
  const inst = useInstall();
  const coins = useCount(d.balance, 900);
  const total = useCount(d.total.amount, 800);

  const overdue = d.dues.filter((s) => s.overdue);
  const asks = d.dues.filter((s) => s.ask && !s.overdue);
  const payable = d.dues.filter((s) => s.overdue || (!s.paid && owed(s.b) != null));
  const noAmount = d.dues.find((s) => !s.overdue && !s.paid && owed(s.b) == null);
  const showInstall = !isNative() && !inst.standalone && !profile.installHidden && (inst.canPrompt || inst.ios);
  const first = String(profile.name || "").trim().split(/\s+/)[0];
  const scores = [...d.scores].sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = scores[scores.length - 1], prev = scores[scores.length - 2];
  const nextAll = d.dues.map((s) => (s.paid ? { c: s.c, u: nextDue(s.c, s.u) } : { c: s.c, u: s.u })).sort((a, b) => a.u - b.u)[0];

  function payNow() {
    if (payable.length === 1) push("pay", { cardId: payable[0].c.id, due: key(payTarget(payable[0]).due) });
    else open("pick");
  }

  return (
    <>
      <div className="bar">
        <div className="hello">
          <div className="eyebrow">{hello()}</div>
          <h1>{first || "Welcome"}</h1>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button className="coinchip num" onClick={() => setTab("rewards")} aria-label={`${APP.coins}: ${n0(d.balance)}`}>
            <CoinIcon size={22} /> {n0(coins)}
          </button>
          <button className="avatar" onClick={() => push("profile")} aria-label="Profile and settings">{initials(profile.name)}</button>
        </div>
      </div>

      {showInstall && (
        <div className="install">
          <Download size={22} />
          <div className="grow">
            <div className="t">Install {APP.name}</div>
            <div className="s">Home screen icon, works offline</div>
          </div>
          <button className="pop sm" onClick={() => (inst.canPrompt ? inst.prompt() : open("install"))}>Install</button>
          <button className="icon-btn" style={{ border: 0, width: 36 }} onClick={() => setProfile({ installHidden: true })} aria-label="Dismiss"><X size={18} /></button>
        </div>
      )}

      {overdue.map((s) => (
        <div key={s.c.id} className="alert" role="alert">
          <AlertTriangle size={20} color="var(--red)" />
          <div className="grow">{nick(s.c)}: {rupee(s.overdue.owed)} overdue since {fmtS(s.overdue.due)}.</div>
          <button className="pop sm red" onClick={() => push("pay", { cardId: s.c.id, due: key(s.overdue.due) })}>Pay</button>
        </div>
      ))}
      {asks.map((s) => (
        <div key={s.c.id} className="alert info">
          <BellRing size={20} color="var(--gold)" />
          <div className="grow">Did you pay your {nick(s.c)} bill due on {fmtS(s.ask)}?</div>
          <button className="pop sm" onClick={() => push("pay", { cardId: s.c.id, due: key(s.ask) })}>Yes</button>
        </div>
      ))}

      {!d.cards.length ? (
        <div className="panel">
          <Empty title="Add your first card" text="Bank, card name, the last 4 digits and the due date. That's all Nivo needs.">
            <div className="stack" style={{ width: "100%", marginTop: 8 }}>
              <button className="pop block" onClick={() => open("card")}><Plus size={18} /> Add card</button>
              <button className="btn block" onClick={() => { loadDemo(); say("Sample cards loaded. Remove them any time from Profile."); }}>Explore with sample cards</button>
            </div>
          </Empty>
        </div>
      ) : d.total.amount > 0 ? (
        <div className={"hero" + (overdue.length ? " hot" : "")}>
          <div className="eyebrow">Total due</div>
          <div className="display num">{rupee(total)}</div>
          <div className="meta">
            across {plural(d.total.cards, "card")}
            {d.total.next ? <> · next due <b>{fmtD(d.total.next)}</b></> : null}
          </div>
          <button className="pop block" onClick={payNow}>Pay now <ArrowRight size={18} /></button>
        </div>
      ) : noAmount ? (
        <div className="hero">
          <div className="eyebrow">Next bill</div>
          <div className="display">{fmtS(noAmount.u)}</div>
          <div className="meta">{nick(noAmount.c)} · add the bill amount from your statement to see what's due</div>
          <button className="pop block" onClick={() => open("bill", { cardId: noAmount.c.id, due: key(noAmount.u) })}>Add bill amount</button>
        </div>
      ) : (
        <div className="hero clear">
          <div className="eyebrow">All clear</div>
          <div className="display">₹0 due</div>
          <div className="meta">
            <span className="tick"><Check size={14} strokeWidth={3} /></span>
            Every bill is paid{d.streak ? ` · ${plural(d.streak, "bill")} on time in a row` : ""}
          </div>
          {nextAll && <div className="meta" style={{ marginTop: 6 }}>Next: {nick(nextAll.c)} on <b>{fmtD(nextAll.u)}</b></div>}
        </div>
      )}

      {d.unscratched.length > 0 && (
        <button className="sbanner" onClick={() => open("scratch", { id: d.unscratched[0].id })}>
          <CoinIcon size={36} />
          <div className="grow">
            <div className="t">{plural(d.unscratched.length, "scratch card")} waiting</div>
            <div className="s">Scratch to reveal up to 500 bonus coins</div>
          </div>
          <ChevronRight size={20} />
        </button>
      )}

      {d.cards.length > 0 && (
        <section className="sec">
          <div className="sec-h">
            <h2>Your cards</h2>
            <button className="link" onClick={() => open("card")}><Plus size={15} /> Add card</button>
          </div>
          {d.dues.map((s, i) => <CardTile key={s.c.id} s={s} i={i} />)}
        </section>
      )}

      <div className="tiles sec">
        <button className="tile" onClick={() => setTab("score")}>
          <div className="eyebrow">Credit score</div>
          {last ? (
            <div>
              <div className="big num">{last.score}</div>
              <div className="s" style={{ color: bandOf(last.score).color }}>
                {bandOf(last.score).label}{prev ? ` · ${last.score >= prev.score ? "+" : "−"}${Math.abs(last.score - prev.score)}` : ""}
              </div>
            </div>
          ) : (
            <div>
              <div className="big">—</div>
              <div className="s">Track your score here</div>
            </div>
          )}
        </button>
        <button className="tile" onClick={() => push("jackpot")}>
          <div className="eyebrow">Jackpot</div>
          <div>
            <div className="big gold">10K</div>
            <div className="s">Spin your coins to win up to 10,000</div>
          </div>
        </button>
      </div>

      <div className="list sec">
        <button className="li" onClick={() => open("remind")}>
          <span className="ic"><BellRing size={19} /></span>
          <div className="grow">
            <div className="t">Bill reminders</div>
            <div className="s">{profile.notif ? "Notifications are on" : "Calendar, WhatsApp or phone notifications"}</div>
          </div>
          <ChevronRight className="chev" size={18} />
        </button>
      </div>

      <p className="tiny foot">Payments run in test mode until {APP.name} goes live on Bharat Connect. Your data stays on this phone.</p>
    </>
  );
}
