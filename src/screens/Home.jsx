import { useEffect, useRef, useState } from "react";
import { AlertTriangle, BellRing, ChevronRight, CreditCard, Download, Gauge as GaugeIcon, MessageSquareText, Plus, Wallet, X } from "lucide-react";
import { APP } from "../config.js";
import { key, nextDue, nick, owed, parseKey, payTarget, round2 } from "../lib/core.js";
import { fmtD, fmtS, hello, initials, leftText, n0, plural, rupee } from "../lib/format.js";
import { useInstall } from "../lib/install.js";
import { isAndroidWeb, isNative } from "../lib/native.js";
import { useCount, useData } from "../hooks.js";
import { useStore } from "../store.js";
import { useNav } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { CoinIcon, Empty } from "../ui/kit.jsx";

// The bill of the card in focus: what's due, when, and one big action.
function BillPanel({ s }) {
  const { push, open } = useNav.getState();
  const t = payTarget(s);
  const left = owed(t.bill);
  const amount = useCount(s.overdue ? s.overdue.owed : left || 0, 500);
  const pay = () => push("pay", { cardId: s.c.id, due: key(t.due) });
  if (s.overdue) {
    return (
      <div className="billcard" style={{ background: "var(--error-container)", color: "var(--on-error-container)" }}>
        <div className="row between"><span className="eyebrow" style={{ color: "inherit" }}>Overdue since {fmtS(s.overdue.due)}</span><AlertTriangle size={20} /></div>
        <div className="display num" style={{ marginTop: 8 }}>{rupee(amount)}</div>
        <p className="small" style={{ marginTop: 4 }}>Pay now to limit late fees and interest.</p>
        <button className="pop red lg block" onClick={pay}>Pay {rupee(s.overdue.owed)}</button>
      </div>
    );
  }
  if (s.paid) {
    return (
      <div className="billcard" style={{ background: "var(--success-container)", color: "var(--on-success-container)" }}>
        <span className="eyebrow" style={{ color: "inherit" }}>This cycle</span>
        <div className="display" style={{ marginTop: 8 }}>Paid</div>
        <p className="small" style={{ marginTop: 4 }}>Next bill due {fmtD(nextDue(s.c, s.u))}.</p>
        <button className="btn block" style={{ marginTop: 16, color: "inherit", borderColor: "currentColor" }} onClick={() => push("card", { id: s.c.id })}>View card</button>
      </div>
    );
  }
  if (left != null) {
    const min = t.bill?.minDue ? Math.max(0, round2(t.bill.minDue - (t.bill.paid || 0))) : null;
    return (
      <div className="billcard">
        <div className="row between">
          <span className="eyebrow">Due {fmtD(s.u)}</span>
          <span className={"pill " + (s.left <= 3 ? "hot" : "")}>{leftText(s.left)}</span>
        </div>
        <div className="display num" style={{ marginTop: 8 }}>{rupee(amount)}</div>
        {min != null && <p className="small muted" style={{ marginTop: 4 }}>Minimum due {rupee(min)}</p>}
        <button className="pop lg block" onClick={pay}>Pay {rupee(left)}</button>
      </div>
    );
  }
  return (
    <div className="billcard">
      <div className="row between">
        <span className="eyebrow">Due {fmtD(s.u)}</span>
        <span className="pill">{leftText(s.left)}</span>
      </div>
      <div className="title" style={{ marginTop: 8 }}>Bill not added yet</div>
      <p className="small muted" style={{ marginTop: 4 }}>Add the total due from your statement or the bank's SMS.</p>
      <div className="btns" style={{ marginTop: 16 }}>
        <button className="pop" onClick={() => open("bill", { cardId: s.c.id, due: key(s.u) })}>Add bill</button>
        <button className="btn" onClick={pay}>Already paid</button>
      </div>
      {isNative() && (
        <button className="link find-sms" onClick={() => open("sms")}><MessageSquareText size={18} /> Find this bill in SMS</button>
      )}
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
  const coins = useCount(d.balance, 900);
  const deck = useRef(null);
  const [idx, setIdx] = useState(0);
  const dues = d.dues;
  const at = Math.min(idx, dues.length);

  // The stack follows a card, not a position: when cards are added, removed or re-sorted (a bill gets paid),
  // the same card stays in focus, and a newly added card comes into focus.
  const ids = dues.map((s) => s.c.id).join(",");
  const focusId = useRef(null);
  const prevIds = useRef(null);
  useEffect(() => {
    const list = ids ? ids.split(",") : [];
    const before = prevIds.current;
    prevIds.current = list;
    const el = deck.current;
    if (!el || !before) {
      focusId.current ??= list[0] ?? null;
      return;
    }
    const added = list.find((id) => !before.includes(id));
    let i = added ? list.indexOf(added) : focusId.current === "+" ? list.length : list.indexOf(focusId.current);
    if (i < 0) i = 0;
    el.scrollTo({ left: i * ((el.firstElementChild?.offsetWidth || 0) + 8), behavior: added ? "smooth" : "auto" });
    focusId.current = list[i] ?? "+";
    setIdx(i);
  }, [ids]);

  function onScroll() {
    const el = deck.current;
    const first = el?.firstElementChild;
    if (!first) return;
    const i = Math.max(0, Math.min(Math.round(el.scrollLeft / (first.offsetWidth + 8)), dues.length));
    focusId.current = dues[i]?.c.id ?? "+";
    if (i !== idx) setIdx(i);
  }
  const focus = (i) => deck.current?.children[i]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });

  const overdue = dues.filter((s) => s.overdue);
  const asks = dues.filter((s) => s.ask && !s.overdue);
  // Android phones get the real app (bills from SMS need it); iPhones and computers can install the website.
  const getApk = isAndroidWeb() && !inst.standalone && !profile.installHidden;
  const showInstall = !getApk && !isNative() && !inst.standalone && !profile.installHidden && (inst.canPrompt || inst.ios);
  const first = String(profile.name || "").trim().split(/\s+/)[0];
  const scores = [...d.scores].sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = scores[scores.length - 1];

  return (
    <>
      <div className="bar" style={{ margin: "0 0 4px" }}>
        <div className="hello">
          <div className="eyebrow">{hello()}</div>
          <h1>{first || "Welcome"}</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="coinchip num" onClick={() => setTab("rewards")} aria-label={`${APP.coins}: ${n0(d.balance)}`}>
            <CoinIcon size={24} /> {n0(coins)}
          </button>
          <button className="avatar" onClick={() => setTab("profile")} aria-label="Profile and settings">{initials(profile.name)}</button>
        </div>
      </div>

      {getApk && (
        <div className="install">
          <Download size={22} />
          <div className="grow">
            <div className="t">Get the {APP.name} app</div>
            <div className="s">Bills fill in from your bank's SMS</div>
          </div>
          <a className="pop sm" href={APP.apk}>Download</a>
          <button className="icon-btn" onClick={() => setProfile({ installHidden: true })} aria-label="Dismiss"><X size={20} /></button>
        </div>
      )}
      {showInstall && (
        <div className="install">
          <Download size={22} />
          <div className="grow">
            <div className="t">Install {APP.name}</div>
            <div className="s">Home screen icon, works offline</div>
          </div>
          <button className="pop sm" onClick={() => (inst.canPrompt ? inst.prompt() : open("install"))}>Install</button>
          <button className="icon-btn" onClick={() => setProfile({ installHidden: true })} aria-label="Dismiss"><X size={20} /></button>
        </div>
      )}

      {overdue.length > 1 && (
        <div className="alert" role="alert">
          <AlertTriangle size={20} />
          <div className="grow">{plural(overdue.length, "bill")} overdue. Swipe through your cards to pay them.</div>
        </div>
      )}
      {asks.map((s) => (
        <div key={s.c.id} className="alert info">
          <BellRing size={20} />
          <div className="grow">Did you pay your {nick(s.c)} bill due on {fmtS(s.ask)}?</div>
          <button className="pop sm" onClick={() => push("pay", { cardId: s.c.id, due: key(s.ask) })}>Yes</button>
        </div>
      ))}

      {!dues.length ? (
        <div className="panel" style={{ borderRadius: 28 }}>
          <Empty title="Add your first card" text="Bank, card name, the last 4 digits and the due date. That's all Nivo needs.">
            <div className="stack" style={{ width: "100%", marginTop: 8 }}>
              <button className="pop lg block" onClick={() => open("card")}><Plus size={20} /> Add card</button>
              <button className="btn block" onClick={() => { loadDemo(); say("Sample cards loaded. Remove them any time from Profile."); }}>Explore with sample cards</button>
            </div>
          </Empty>
        </div>
      ) : (
        <>
          <p className="small muted" style={{ margin: "0 4px 12px" }}>
            {d.total.amount > 0 ? <><b className="num" style={{ color: "var(--on-surface)", fontWeight: 500 }}>{rupee(d.total.amount)}</b> due across {plural(d.total.cards, "card")}{d.total.next ? ` · next on ${fmtS(d.total.next)}` : ""}</> : "Nothing due right now"}
          </p>
          <div className="deck" ref={deck} onScroll={onScroll} role="listbox" aria-label="Your cards">
            {dues.map((s, i) => (
              <div key={s.c.id} className={i === at ? "" : "off"} role="option" aria-selected={i === at}>
                <CardVisual card={s.c} onClick={() => (i === at ? push("card", { id: s.c.id }) : focus(i))} />
              </div>
            ))}
            <button className={"add-card" + (at === dues.length ? "" : " off")} onClick={() => (at === dues.length ? open("card") : focus(dues.length))} role="option" aria-selected={at === dues.length}>
              <Plus size={28} />
              Add a card
            </button>
          </div>
          <div className="dots" aria-hidden="true">{[...dues, null].map((_, i) => <i key={i} className={i === at ? "on" : ""} />)}</div>
          {at < dues.length ? (
            <BillPanel key={dues[at].c.id} s={dues[at]} />
          ) : (
            <div className="billcard">
              <div className="title">Add another card</div>
              <p className="small muted" style={{ marginTop: 4 }}>Keep every credit card bill in one place.</p>
              <button className="pop lg block" onClick={() => open("card")}><Plus size={20} /> Add card</button>
            </div>
          )}
        </>
      )}

      <div className="quick" role="toolbar" aria-label="Shortcuts">
        {dues.length > 0 && <button className="assist" onClick={() => open("pick")}><Wallet size={18} /> Pay a bill</button>}
        {isNative() && <button className="assist" onClick={() => open("sms")}><MessageSquareText size={18} /> {profile.sms ? "Bills from SMS" : "Fill bills from SMS"}</button>}
        <button className="assist" onClick={() => open("card")}><CreditCard size={18} /> Add card</button>
        <button className="assist" onClick={() => open("remind")}><BellRing size={18} /> Reminders</button>
        <button className="assist" onClick={() => setTab("score")}><GaugeIcon size={18} /> Credit score</button>
      </div>

      {d.unscratched.length > 0 && (
        <button className="sbanner" onClick={() => open("scratch", { id: d.unscratched[0].id })}>
          <CoinIcon size={40} />
          <div className="grow">
            <div className="t">{plural(d.unscratched.length, "scratch card")} waiting</div>
            <div className="s">Scratch to reveal up to 500 bonus coins</div>
          </div>
          <ChevronRight size={20} />
        </button>
      )}

      <div className="tiles sec">
        <button className="tile" onClick={() => setTab("rewards")}>
          <div className="eyebrow">{APP.coins}</div>
          <div>
            <div className="big num" style={{ color: "var(--gold)" }}>{n0(d.balance)}</div>
            <div className="s">{d.tier.id === "member" ? "Member" : `${d.tier.label} member`}</div>
          </div>
        </button>
        <button className="tile" onClick={() => push("jackpot")}>
          <div className="eyebrow">Jackpot</div>
          <div>
            <div className="big">10K</div>
            <div className="s">Spin your coins to win up to 10,000</div>
          </div>
        </button>
      </div>
      {last && <p className="tiny" style={{ margin: "12px 4px 0" }}>Credit score {last.score}, updated {fmtS(parseKey(last.date))}</p>}

      <p className="tiny foot">Payments run in test mode until {APP.name} goes live on Bharat Connect. Your data stays on this phone.</p>
    </>
  );
}
