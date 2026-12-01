import { useState } from "react";
import { BellRing, CalendarPlus, CreditCard, Download, Gauge, MessageCircle, ReceiptText, Share, SquarePlus, Target, Wallet } from "lucide-react";
import { BUREAUS, cardStatus, gcalUrl, icsFile, isKey, key, nick, num, today, waText } from "../lib/core.js";
import { fmtD, rupee } from "../lib/format.js";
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
    { icon: Wallet, t: "Kharcha jodo", s: "Kis card se kitna kharch kiya", run: () => open("spend") },
    { icon: ReceiptText, t: "Bill bhar diya", s: "Payment mark karo, coins kamao", run: () => open(hasCards ? "pick" : "card") },
    { icon: Target, t: "Kaunsa card use karu?", s: "Sabse zyada reward wala card", run: () => swap("best") },
    { icon: CreditCard, t: "Naya card jodo", s: "Bank, naam aur last 4 digits", run: () => open("card") },
    { icon: Gauge, t: "Credit score note karo", s: "Har mahine score track karo", run: () => open("score") },
  ];
  return (
    <>
      <SheetHead title="Kya karna hai?" />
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
      <SheetHead title="Kaunsa bill bhara?" />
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
                  <div className="s">{st.overdue ? `Overdue · ${fmtD(st.overdue.due)}` : st.paid ? "Is cycle ka bhar diya" : `Due ${fmtD(st.u)}`}</div>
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
    if (p === "granted") { setProfile({ notif: true }); say("Notifications on ho gaye"); }
    else say(p === "unsupported" ? "Is browser me notifications nahi chalte" : "Notification ki permission nahi mili");
  }
  async function copy(c) {
    try { await navigator.clipboard.writeText(waText(c, t, fmtD)); say("Reminder text copy ho gaya"); } catch { say("Copy nahi hua"); }
  }

  return (
    <>
      <SheetHead title="Reminders" />
      <div className="sheet-body">
        <div className="panel row" style={{ padding: 16 }}>
          <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><BellRing size={20} /></span>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Phone notifications</div>
            <div className="tiny">{perm === "unsupported" ? "Is browser me nahi chalte. App install karke try karo." : perm === "denied" ? "Browser settings se permission do" : "Due date se pehle yaad dilayenge"}</div>
          </div>
          <Toggle on={notif && perm === "granted"} onChange={toggle} label="Notifications" />
        </div>
        {notif && perm === "granted" && (
          <button className="btn line block sm" onClick={() => testNotif(APP.name).then(() => say("Test notification bheja")).catch(() => say("Notification nahi bhej paye"))}>
            Test notification bhejo
          </button>
        )}
        <p className="hint">Pakka reminder ke liye calendar me bhi daal do. Har mahine apne aap yaad dilayega, app band ho tab bhi.</p>
        {list.map((c) => (
          <div key={c.id} className="panel" style={{ padding: 16 }}>
            <div className="row between">
              <div>
                <div style={{ fontWeight: 800 }}>{nick(c)}</div>
                <div className="tiny">Har mahine {c.due} tarikh · {c.rem} din pehle reminder</div>
              </div>
            </div>
            <div className="btns" style={{ marginTop: 12 }}>
              <a className="btn sm ghost" href={gcalUrl(c, t)} target="_blank" rel="noopener noreferrer"><CalendarPlus size={18} /> Google Calendar</a>
              <a className="btn sm ghost" href={"https://wa.me/?text=" + encodeURIComponent(waText(c, t, fmtD))} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> WhatsApp</a>
            </div>
            <button className="link" onClick={() => copy(c)}>Text copy karo</button>
          </div>
        ))}
        {list.length > 0 && (
          <button className="btn line block" onClick={() => { download(`${APP.name.toLowerCase()}-reminders.ics`, icsFile(list, t), "text/calendar"); say("Calendar file download ho gayi"); }}>
            <Download size={18} /> Sab cards ki calendar file (.ics)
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
    if (n == null) return setErr("Score 300 se 900 ke beech hota hai.");
    if (!isKey(date) || date > key(today())) return setErr("Date sahi chuno.");
    saveScore({ id: score?.id ?? uid(), score: Math.round(n), bureau, date, demo: score?.demo ?? false });
    vibrate();
    close();
    say("Credit score save ho gaya");
  }
  return (
    <>
      <SheetHead title="Credit score" />
      <div className="sheet-body">
        <Field label="Score (300 se 900)">
          <input className="input num" id="k-score" inputMode="numeric" placeholder="jaise 765" autoFocus value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
        <div className="field">
          <span>Bureau</span>
          <Seg label="Bureau" value={bureau} onChange={setBureau} options={BUREAUS.map((b) => [b, b])} />
        </div>
        <Field label="Kab dekha?">
          <input className="input" type="date" id="k-date" value={date} max={key(today())} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <p className="hint">Score apne bank app ya bureau ki site se dekh ke yahan note karo. {APP.name} score khud fetch nahi karta.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {score && <button className="btn danger" onClick={() => { deleteScore(score.id); close(); say("Entry hata di"); }} style={{ flex: 0.7 }}>Hatao</button>}
        <button className="btn" onClick={save}>Save karo</button>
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
      <button type="button" className="ghost" onClick={() => onChange(value.slice(0, -1))} aria-label="Mitao">Mitao</button>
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
  const titles = { old: "Purana PIN daalo", new: "Naya 4-digit PIN", again: "PIN dobara daalo" };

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
        say("App lock on ho gaya");
      } else { setBad(true); vibrate([20, 40, 20]); setTimeout(() => { setBad(false); setPin(""); setStep("new"); }, 450); }
    }
  }

  return (
    <>
      <SheetHead title="App lock" />
      <div className="sheet-body" style={{ paddingBottom: 28 }}>
        {step === "choice" ? (
          <div className="stack">
            <button className="btn block" onClick={() => { setStep("new"); setPin(""); }}>PIN badlo</button>
            <button className="btn block danger" onClick={() => { setProfile({ lock: null }); close(); say("App lock band ho gaya"); }}>Lock hatao</button>
          </div>
        ) : (
          <>
            <p style={{ textAlign: "center", fontWeight: 700 }}>{titles[step]}</p>
            <div className={"pin-dots" + (bad ? " shake" : "")} style={{ marginBottom: 22 }}>
              {[0, 1, 2, 3].map((i) => <i key={i} className={pin.length > i ? "on" : ""} />)}
            </div>
            <PinPad value={pin} onChange={onChange} />
            <p className="hint" style={{ textAlign: "center" }}>PIN sirf is phone me rehta hai. Bhool gaye toh app ka data reset karna padega.</p>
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
      <SheetHead title={`${APP.name} install karo`} />
      <div className="sheet-body">
        {ios ? (
          <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
            <li>Safari me ye page kholo.</li>
            <li>Neeche <b>Share</b> button <Share size={16} style={{ verticalAlign: "-3px" }} /> dabao.</li>
            <li><b>Add to Home Screen</b> <SquarePlus size={16} style={{ verticalAlign: "-3px" }} /> chuno, phir <b>Add</b>.</li>
            <li>Home screen pe {APP.name} ka icon aa jayega. Wahan se kholo, full screen app ki tarah chalega.</li>
          </ol>
        ) : (
          <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
            <li>Chrome me ye page kholo.</li>
            <li>Upar right me <b>⋮</b> menu dabao.</li>
            <li><b>Install app</b> ya <b>Add to Home screen</b> chuno.</li>
            <li>Home screen pe {APP.name} ka icon aa jayega. Offline bhi chalega.</li>
          </ol>
        )}
        <p className="hint">Tumhara saara data isi phone me rehta hai. Phone badlo toh Profile se backup download karke naye phone pe restore karo.</p>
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
        <button className="btn ghost" onClick={close}>Rehne do</button>
        <button className={"btn" + (danger ? " danger" : "")} onClick={() => { close(); setTimeout(run, 30); }}>{yes}</button>
      </div>
    </>
  );
}
