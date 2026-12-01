import { useState } from "react";
import { BellRing, CalendarPlus, CreditCard, Download, Gauge, MessageCircle, ReceiptText, Share, SquarePlus, Target, Wallet } from "lucide-react";
import { BUREAUS, cardStatus, gcalUrl, icsFile, isKey, key, nick, num, ord, today, waText } from "../lib/core.js";
import { days, fmtD, rupee } from "../lib/format.js";
import { checkPin, hashPin, newSalt } from "../lib/pin.js";
import { enableNotifs, notifState, testNotif } from "../lib/notify.js";
import { APP } from "../config.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Field, Seg, SheetHead, Toggle } from "../ui/kit.jsx";

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function AddMenu() {
  const { open, swap } = useNav.getState();
  const hasCards = useStore((s) => s.cards.length > 0);
  const items = [
    { icon: Wallet, t: "Add a spend", s: "How much, and on which card", run: () => open("spend") },
    { icon: ReceiptText, t: "Mark a bill paid", s: "Log a payment and earn coins", run: () => open(hasCards ? "pick" : "card") },
    { icon: Target, t: "Which card should I use?", s: "Find the card that earns the most", run: () => swap("best") },
    { icon: CreditCard, t: "Add a new card", s: "Bank, card name and last 4 digits", run: () => open("card") },
    { icon: Gauge, t: "Log credit score", s: "Track your score every month", run: () => open("score") },
  ];
  return (
    <>
      <SheetHead title="What would you like to do?" />
      <div className="sheet-body">
        <div className="list">
          {items.map(({ icon: I, t, s, run }) => (
            <button key={t} className="li" onClick={run}>
              <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><I size={20} /></span>
              <div><div className="t">{t}</div><div className="s">{s}</div></div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function PickCard() {
  const cards = useStore((s) => s.cards);
  const bills = useStore((s) => s.bills);
  const open = useNav((s) => s.open);
  const t = today();
  return (
    <>
      <SheetHead title="Which bill did you pay?" />
      <div className="sheet-body">
        <div className="list">
          {cards.map((c) => {
            const st = cardStatus(c, bills, t);
            const target = st.overdue ? st.overdue.due : st.u;
            return (
              <button key={c.id} className="li" onClick={() => open("pay", { cardId: c.id, due: key(target) })}>
                <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><CreditCard size={20} /></span>
                <div>
                  <div className="t">{nick(c)}</div>
                  <div className="s">{st.overdue ? `Overdue · ${fmtD(st.overdue.due)}` : st.paid ? "Paid for this cycle" : `Due ${fmtD(st.u)}`}</div>
                </div>
                <div className="r amt num">{st.overdue ? rupee(st.overdue.owed) : st.b?.amount != null ? rupee(Math.max(0, st.b.amount - (st.b.paid || 0))) : ""}</div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

export function ReminderSheet({ cardId }) {
  const cards = useStore((s) => s.cards);
  const notif = useStore((s) => s.profile.notif);
  const setProfile = useStore((s) => s.setProfile);
  const say = useNav((s) => s.say);
  const t = today();
  const list = cardId ? cards.filter((c) => c.id === cardId) : cards.filter((c) => !c.demo);
  const [perm, setPerm] = useState(notifState());

  async function toggle(v) {
    if (!v) { setProfile({ notif: false }); return; }
    const p = await enableNotifs();
    setPerm(p);
    if (p === "granted") { setProfile({ notif: true }); say("Notifications turned on"); }
    else say(p === "unsupported" ? "Notifications don't work in this browser" : "Notification permission wasn't given");
  }
  async function copy(c) {
    try { await navigator.clipboard.writeText(waText(c, t, fmtD)); say("Reminder text copied"); } catch { say("Couldn't copy the text"); }
  }

  return (
    <>
      <SheetHead title="Reminders" />
      <div className="sheet-body">
        <div className="panel row" style={{ padding: 16 }}>
          <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><BellRing size={20} /></span>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Phone notifications</div>
            <div className="tiny">{perm === "unsupported" ? "Not supported in this browser. Try installing the app." : perm === "denied" ? "Allow notifications in your browser settings" : "We'll remind you before each due date"}</div>
          </div>
          <Toggle on={notif && perm === "granted"} onChange={toggle} label="Notifications" />
        </div>
        {notif && perm === "granted" && (
          <button className="btn line block sm" onClick={() => testNotif(APP.name).then(() => say("Test notification sent")).catch(() => say("Couldn't send the notification"))}>
            Send a test notification
          </button>
        )}
        <p className="hint">For reminders you can count on, add them to your calendar too. They repeat every month, even when the app is closed.</p>
        {list.map((c) => (
          <div key={c.id} className="panel" style={{ padding: 16 }}>
            <div className="row between">
              <div>
                <div style={{ fontWeight: 800 }}>{nick(c)}</div>
                <div className="tiny">Due on the {ord(c.due)} of every month · reminder {days(c.rem)} before</div>
              </div>
            </div>
            <div className="btns" style={{ marginTop: 12 }}>
              <a className="btn sm ghost" href={gcalUrl(c, t)} target="_blank" rel="noopener noreferrer"><CalendarPlus size={18} /> Google Calendar</a>
              <a className="btn sm ghost" href={"https://wa.me/?text=" + encodeURIComponent(waText(c, t, fmtD))} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> WhatsApp</a>
            </div>
            <button className="link" onClick={() => copy(c)}>Copy text</button>
          </div>
        ))}
        {list.length > 0 && (
          <button className="btn line block" onClick={() => { download(`${APP.name.toLowerCase()}-reminders.ics`, icsFile(list, t), "text/calendar"); say("Calendar file downloaded"); }}>
            <Download size={18} /> Calendar file for all cards (.ics)
          </button>
        )}
      </div>
    </>
  );
}

export function ScoreForm({ score }) {
  const saveScore = useStore((s) => s.saveScore);
  const deleteScore = useStore((s) => s.deleteScore);
  const { close, say } = useNav.getState();
  const [v, setV] = useState(score ? String(score.score) : "");
  const [bureau, setBureau] = useState(score?.bureau ?? "CIBIL");
  const [date, setDate] = useState(score?.date ?? key(today()));
  const [err, setErr] = useState("");
  function save() {
    const n = num(v, 300, 900);
    if (n == null) return setErr("Credit scores range from 300 to 900.");
    if (!isKey(date) || date > key(today())) return setErr("Choose a valid date.");
    saveScore({ id: score?.id ?? uid(), score: Math.round(n), bureau, date, demo: score?.demo ?? false });
    vibrate();
    close();
    say("Credit score saved");
  }
  return (
    <>
      <SheetHead title="Credit score" />
      <div className="sheet-body">
        <Field label="Score (300 to 900)">
          <input className="input num" id="k-score" inputMode="numeric" placeholder="e.g. 765" autoFocus value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
        <div className="field">
          <span>Bureau</span>
          <Seg label="Bureau" value={bureau} onChange={setBureau} options={BUREAUS.map((b) => [b, b])} />
        </div>
        <Field label="When did you check?">
          <input className="input" type="date" id="k-date" value={date} max={key(today())} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <p className="hint">Check your score in your bank app or on the bureau's website, then log it here. {APP.name} doesn't fetch your score itself.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {score && <button className="btn danger" onClick={() => { deleteScore(score.id); close(); say("Entry deleted"); }} style={{ flex: 0.7 }}>Delete</button>}
        <button className="btn" onClick={save}>Save</button>
      </div>
    </>
  );
}

export function PinPad({ value, onChange, max = 4, extra }) {
  const press = (d) => { vibrate(6); if (value.length < max) onChange(value + d); };
  return (
    <div className="pad">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} type="button" onClick={() => press(String(d))}>{d}</button>)}
      <span>{extra}</span>
      <button type="button" onClick={() => press("0")}>0</button>
      <button type="button" className="ghost" onClick={() => onChange(value.slice(0, -1))} aria-label="Delete">Delete</button>
    </div>
  );
}

export function PinSheet() {
  const lock = useStore((s) => s.profile.lock);
  const setProfile = useStore((s) => s.setProfile);
  const { close, say } = useNav.getState();
  const [step, setStep] = useState(lock ? "old" : "new");
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState("");
  const [bad, setBad] = useState(false);
  const titles = { old: "Enter your current PIN", new: "Choose a new 4-digit PIN", again: "Enter the PIN again" };

  async function onChange(v) {
    setPin(v);
    if (v.length < 4) return;
    if (step === "old") {
      if (await checkPin(v, lock)) { setStep("choice"); setPin(""); }
      else { setBad(true); vibrate([20, 40, 20]); setTimeout(() => { setBad(false); setPin(""); }, 400); }
    } else if (step === "new") { setFirst(v); setStep("again"); setPin(""); }
    else if (step === "again") {
      if (v === first) {
        const salt = newSalt();
        setProfile({ lock: { salt, hash: await hashPin(v, salt) } });
        close();
        say("App lock is on");
      } else { setBad(true); vibrate([20, 40, 20]); setTimeout(() => { setBad(false); setPin(""); setStep("new"); }, 450); }
    }
  }

  return (
    <>
      <SheetHead title="App lock" />
      <div className="sheet-body" style={{ paddingBottom: 28 }}>
        {step === "choice" ? (
          <div className="stack">
            <button className="btn block" onClick={() => { setStep("new"); setPin(""); }}>Change PIN</button>
            <button className="btn block danger" onClick={() => { setProfile({ lock: null }); close(); say("App lock is off"); }}>Remove lock</button>
          </div>
        ) : (
          <>
            <p style={{ textAlign: "center", fontWeight: 700 }}>{titles[step]}</p>
            <div className={"pin-dots" + (bad ? " shake" : "")} style={{ marginBottom: 22 }}>
              {[0, 1, 2, 3].map((i) => <i key={i} className={pin.length > i ? "on" : ""} />)}
            </div>
            <PinPad value={pin} onChange={onChange} />
            <p className="hint" style={{ textAlign: "center" }}>Your PIN stays only on this phone. If you forget it, you'll have to reset the app's data.</p>
          </>
        )}
      </div>
    </>
  );
}

export function InstallHelp() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <>
      <SheetHead title={`Install ${APP.name}`} />
      <div className="sheet-body">
        {ios ? (
          <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
            <li>Open this page in Safari.</li>
            <li>Tap the <b>Share</b> button <Share size={16} style={{ verticalAlign: "-3px" }} /> at the bottom.</li>
            <li>Choose <b>Add to Home Screen</b> <SquarePlus size={16} style={{ verticalAlign: "-3px" }} />, then tap <b>Add</b>.</li>
            <li>The {APP.name} icon will appear on your home screen. Open it from there and it runs full screen, like any other app.</li>
          </ol>
        ) : (
          <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
            <li>Open this page in Chrome.</li>
            <li>Tap the <b>⋮</b> menu at the top right.</li>
            <li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li>
            <li>The {APP.name} icon will appear on your home screen. It works offline too.</li>
          </ol>
        )}
        <p className="hint">All your data stays on this phone. If you switch phones, download a backup from Profile and restore it on the new one.</p>
      </div>
    </>
  );
}

export function Confirm({ title, text, yes, danger, run }) {
  const close = useNav((s) => s.close);
  return (
    <>
      <SheetHead title={title} />
      <div className="sheet-body">
        <p className="muted">{text}</p>
      </div>
      <div className="sheet-foot btns">
        <button className="btn ghost" onClick={close}>Cancel</button>
        <button className={"btn" + (danger ? " danger" : "")} onClick={() => { close(); setTimeout(run, 30); }}>{yes}</button>
      </div>
    </>
  );
}
