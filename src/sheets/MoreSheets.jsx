import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, CalendarPlus, Download, MessageCircle, Share, SquarePlus } from "lucide-react";
import { BUREAUS, METHODS, coinsFor, gcalUrl, icsFile, isKey, key, label, nick, num, owed, parseKey, payTarget, today, waText } from "../lib/core.js";
import { days, fmtD, fmtS, leftText, n0, ord, rupee } from "../lib/format.js";
import { checkPin, hashPin, newSalt } from "../lib/pin.js";
import { enableNotifs, notifState, testNotif } from "../lib/notify.js";
import { isNative, notifPermission, requestNotif, shareFile, testNativeNotif } from "../lib/native.js";
import { APP } from "../config.js";
import { useData } from "../hooks.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Skin } from "../screens/Checkout.jsx";
import { CoinIcon, Field, Seg, SheetHead, Toggle } from "../ui/kit.jsx";

export function download(name, text, type) {
  if (isNative()) {
    shareFile(name, text).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// "Pay now" with several bills due: pick one, then the sheet turns into the checkout screen.
export function PickCard() {
  const d = useData();
  const swap = useNav((s) => s.swap);
  const list = d.dues.filter((s) => s.overdue || !s.paid);
  return (
    <>
      <SheetHead title="Which bill?" />
      <div className="sheet-body">
        <div className="list">
          {list.map((s) => {
            const t = payTarget(s);
            const amt = s.overdue ? s.overdue.owed : owed(s.b);
            return (
              <button key={s.c.id} className="li" onClick={() => swap("pay", { cardId: s.c.id, due: key(t.due) })}>
                <Skin card={s.c} />
                <div className="grow">
                  <div className="t">{nick(s.c)}</div>
                  <div className="s" style={s.overdue ? { color: "var(--red)" } : undefined}>{s.overdue ? `Overdue since ${fmtS(s.overdue.due)}` : `Due ${fmtD(s.u)} · ${leftText(s.left)}`}</div>
                </div>
                <div className="r amt num">{amt != null ? rupee(amt) : "Enter amount"}</div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

export function Receipt({ id }) {
  const p = useStore((s) => s.payments.find((x) => x.id === id));
  const card = useStore((s) => s.cards.find((c) => c.id === p?.cardId));
  const { close, say } = useNav.getState();
  const [del, setDel] = useState(false);
  if (!p) {
    return (
      <>
        <SheetHead title="Payment" />
        <div className="sheet-body"><p className="muted">This payment was deleted.</p></div>
      </>
    );
  }
  const coins = coinsFor(p);
  function remove() {
    if (!del) return setDel(true);
    const st = useStore.getState();
    const snap = st.snapshot();
    st.deletePayment(p.id);
    close();
    say("Payment deleted", { label: "Undo", run: () => useStore.getState().restore(snap) });
  }
  return (
    <>
      <SheetHead title={rupee(p.amount)} />
      <div className="sheet-body">
        <div><span className={"pill " + (p.test ? "sun" : "ok")}>{p.test ? "Test payment" : "Confirmed by you"}</span></div>
        <div className="panel" style={{ padding: "6px 16px" }}>
          <div className="kv"><span>Card</span><b>{card ? label(card) : "Removed card"}</b></div>
          <div className="kv"><span>For bill due</span><b>{fmtD(parseKey(p.due))}</b></div>
          <div className="kv"><span>Paid on</span><b>{fmtD(parseKey(p.date))}</b></div>
          <div className="kv"><span>Paid with</span><b>{METHODS[p.method]}</b></div>
          {p.ref && <div className="kv"><span>Reference</span><b className="num">{p.ref}</b></div>}
          <div className="kv"><span>Coins</span><b className={coins ? "gold" : ""}>{coins ? `+${n0(coins)}` : "None, paid after the due date"}</b></div>
        </div>
        {p.test && <p className="hint">Test payments move no money. They show how paying in {APP.name} will work.</p>}
      </div>
      <div className="sheet-foot">
        <button className="btn danger block" onClick={remove}>{del ? "Sure? Delete this payment" : "Delete payment"}</button>
      </div>
    </>
  );
}

export function ScratchSheet({ id }) {
  const sc = useStore((s) => s.scratch.find((x) => x.id === id));
  const scratchCard = useStore((s) => s.scratchCard);
  const { close, celebrate } = useNav.getState();
  const ref = useRef(null);
  const [wasDone] = useState(!!sc?.done);
  const [revealed, setRevealed] = useState(!!sc?.done);
  const doneRef = useRef(!!sc?.done);

  const reveal = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setRevealed(true);
    const prize = scratchCard(id);
    vibrate([10, 40, 20]);
    if (prize) setTimeout(() => celebrate(prize, "Scratch card bonus"), 450);
  }, [id, scratchCard, celebrate]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || doneRef.current) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth, H = cv.clientHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#f6dc92");
    g.addColorStop(0.55, "#c9a24a");
    g.addColorStop(1, "#9c7726");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 6;
    for (let x = -H; x < W; x += 18) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
    ctx.fillStyle = "#3a2a08";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 15px 'Plus Jakarta Sans Variable', system-ui, sans-serif";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "4px";
    ctx.fillText("SCRATCH HERE", W / 2, H / 2);

    let drawing = false, last = null, moves = 0;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const check = () => {
      const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let clear = 0, n = 0;
      for (let i = 3; i < data.length; i += 64) { n++; if (data[i] < 40) clear++; }
      if (n && clear / n > 0.45) reveal();
    };
    // Clear a trail of discs between pointer samples, so fast swipes leave no gaps.
    const dot = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.fill(); };
    const draw = (p) => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      if (last) {
        const n = Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 7));
        for (let i = 1; i <= n; i++) dot(last[0] + ((p[0] - last[0]) * i) / n, last[1] + ((p[1] - last[1]) * i) / n);
      } else dot(p[0], p[1]);
      last = p;
      if (++moves % 5 === 0) check();
    };
    const down = (e) => { drawing = true; last = null; cv.setPointerCapture?.(e.pointerId); draw(pos(e)); };
    const move = (e) => { if (drawing) draw(pos(e)); };
    const up = () => { if (!drawing) return; drawing = false; last = null; check(); };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    return () => {
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
    };
  }, [reveal]);

  if (!sc) {
    return (
      <>
        <SheetHead title="Scratch card" />
        <div className="sheet-body"><p className="muted">This scratch card is no longer available.</p></div>
      </>
    );
  }
  return (
    <>
      <SheetHead title={revealed ? "You won!" : "Scratch card"} />
      <div className="sheet-body" style={{ paddingBottom: 28 }}>
        <p className="muted small" style={{ textAlign: "center" }}>{revealed ? `${APP.coins} added to your balance.` : "Scratch the card with your finger to reveal your bonus."}</p>
        <div className="scratch-wrap">
          <div className="scratch-prize">
            <CoinIcon size={56} />
            <span className="v num">+{n0(sc.prize)}</span>
            <span className="eyebrow gold">{APP.coins}</span>
          </div>
          {!wasDone && <canvas ref={ref} aria-hidden="true" style={{ opacity: revealed ? 0 : 1, pointerEvents: revealed ? "none" : "auto" }} />}
        </div>
        {revealed ? <button className="pop block" onClick={close}>Collect</button> : <button className="btn block" onClick={reveal}>Reveal without scratching</button>}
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
  const native = isNative();
  const [perm, setPerm] = useState(native ? "default" : notifState());
  useEffect(() => { if (native) notifPermission().then(setPerm); }, [native]);

  async function toggle(v) {
    if (!v) { setProfile({ notif: false }); return; }
    const p = native ? await requestNotif() : await enableNotifs();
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
          <span className="ic"><BellRing size={19} /></span>
          <div className="grow">
            <div style={{ fontWeight: 700 }}>Phone notifications</div>
            <div className="tiny">{perm === "unsupported" ? "Not supported in this browser. Try installing the app." : perm === "denied" ? (native ? "Allow notifications for Nivo in your phone settings" : "Allow notifications in your browser settings") : "We'll remind you before each due date"}</div>
          </div>
          <Toggle on={notif && perm === "granted"} onChange={toggle} label="Notifications" />
        </div>
        {notif && perm === "granted" && (
          <button className="btn block sm" onClick={() => (native ? testNativeNotif(APP.name) : testNotif(APP.name)).then(() => say("Test notification sent")).catch(() => say("Couldn't send the notification"))}>
            Send a test notification
          </button>
        )}
        <p className="hint">For reminders you can count on, add them to your calendar too. They repeat every month, even when the app is closed.</p>
        {list.map((c) => (
          <div key={c.id} className="panel" style={{ padding: 16 }}>
            <div style={{ fontWeight: 800 }}>{nick(c)}</div>
            <div className="tiny">Due on the {ord(c.due)} of every month · reminder {days(c.rem)} before</div>
            <div className="btns" style={{ marginTop: 12 }}>
              <a className="btn sm" href={gcalUrl(c, t)} target="_blank" rel="noopener noreferrer"><CalendarPlus size={17} /> Calendar</a>
              <a className="btn sm" href={"https://wa.me/?text=" + encodeURIComponent(waText(c, t, fmtD))} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> WhatsApp</a>
            </div>
            <button className="link" onClick={() => copy(c)}>Copy text</button>
          </div>
        ))}
        {list.length > 0 && (
          <button className="btn block" onClick={() => { download(`${APP.name.toLowerCase()}-reminders.ics`, icsFile(list, t), "text/calendar"); say(native ? "Choose where to save the calendar file" : "Calendar file downloaded"); }}>
            <Download size={17} /> Calendar file for all cards (.ics)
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
        <button className="pop" onClick={save}>Save</button>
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
            <button className="pop block" onClick={() => { setStep("new"); setPin(""); }}>Change PIN</button>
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
        <button className="btn" onClick={close}>Cancel</button>
        <button className={danger ? "pop red" : "pop"} onClick={() => { close(); setTimeout(run, 30); }}>{yes}</button>
      </div>
    </>
  );
}
