import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, MessageSquareText, ShieldCheck } from "lucide-react";
import { key, nick, ord } from "../lib/core.js";
import { fmtD, fmtS, plural, rupee } from "../lib/format.js";
import { openAppSettings } from "../lib/native.js";
import { scanSms } from "../lib/smsSync.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { SheetHead, Toggle } from "../ui/kit.jsx";

const who = (m) => (m.card ? nick(m.card) : `${m.sms.bank || "Card"} ••${m.sms.l4}`);
const what = (s) => `${rupee(s.amount)} due ${fmtS(s.due)}${s.minDue != null ? ` · min ${rupee(s.minDue)}` : ""}`;

// Turn on bills from SMS, then review what was found: new bills, changed amounts and cards not in Nivo yet.
export default function SmsSheet() {
  const on = useStore((s) => s.profile.sms);
  const bills = useStore((s) => s.bills);
  const { setProfile, setBill, saveCard } = useStore.getState();
  const { close, say, open } = useNav.getState();
  const [step, setStep] = useState(on ? "scan" : "intro");
  const [list, setList] = useState([]);
  const [pick, setPick] = useState({});

  async function scan(ask) {
    setStep("scan");
    const r = await scanSms({ ask });
    if (r.state === "denied" || r.state === "prompt") {
      setProfile({ sms: false });
      setStep(r.state === "denied" ? "denied" : "intro");
      if (r.state === "prompt" && ask) say("SMS access wasn't allowed");
      return;
    }
    if (r.state !== "granted") return setStep("error");
    setProfile({ sms: true });
    setList(r.matches);
    setPick(Object.fromEntries(r.matches.filter((m) => m.status === "new").map((m) => [m.k, true])));
    setStep("list");
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (on) scan(false); }, []);

  const chosen = list.filter((m) => pick[m.k] && ["new", "diff", "day"].includes(m.status));

  function save() {
    for (const m of chosen) {
      const s = m.sms;
      if (m.status === "day") {
        saveCard({ ...m.card, due: s.due.getDate() });
        setBill(m.card.id, key(s.due), { amount: s.amount, minDue: s.minDue });
      } else {
        const b = bills[m.card.id]?.[m.due];
        setBill(m.card.id, m.due, { amount: s.amount, minDue: s.minDue, ...(b?.full ? { paid: Math.max(b.paid || 0, s.amount) } : {}) });
      }
    }
    vibrate();
    close();
    if (chosen.length) say(chosen.length === 1 ? "Bill added from SMS" : `${chosen.length} bills added from SMS`);
  }

  if (step === "intro") {
    return (
      <>
        <SheetHead title="Bills from SMS" />
        <div className="sheet-body">
          <div className="sms-art" aria-hidden="true"><MessageSquareText size={32} /></div>
          <p>Every month your bank sends an SMS with the total due, minimum due and due date. Nivo can read those messages on this phone and fill in your bills for you.</p>
          <div className="list">
            <div className="li"><span className="ic"><MessageSquareText size={19} /></span><div className="grow"><div className="t">Only card bill SMS</div><div className="s">Statements and due date reminders from banks. Nothing else is read.</div></div></div>
            <div className="li"><span className="ic"><ShieldCheck size={19} /></span><div className="grow"><div className="t">Stays on this phone</div><div className="s">Messages are never uploaded or shared.</div></div></div>
            <div className="li"><span className="ic"><BellRing size={19} /></span><div className="grow"><div className="t">Hands-free</div><div className="s">New bills fill in when you open the app. Turn it off any time in Profile.</div></div></div>
          </div>
        </div>
        <div className="sheet-foot btns">
          <button className="btn" onClick={close}>Not now</button>
          <button className="pop" onClick={() => scan(true)}>Allow SMS access</button>
        </div>
      </>
    );
  }

  if (step === "scan") {
    return (
      <>
        <SheetHead title="Bills from SMS" />
        <div className="sheet-body" style={{ display: "grid", justifyItems: "center", gap: 16, padding: "32px 24px 48px" }}>
          <div className="spinner" />
          <p className="muted">Looking for card bills in your SMS…</p>
        </div>
      </>
    );
  }

  if (step === "denied" || step === "error") {
    return (
      <>
        <SheetHead title="Bills from SMS" />
        <div className="sheet-body">
          {step === "denied" ? (
            <p>SMS access is turned off for Nivo. To use this, open Android settings for Nivo, go to <b>Permissions</b>, then <b>SMS</b>, and choose <b>Allow</b>.</p>
          ) : (
            <p>Nivo couldn't read SMS on this phone. You can still add each bill yourself from Home.</p>
          )}
        </div>
        <div className="sheet-foot btns">
          <button className="btn" onClick={close}>Close</button>
          {step === "denied" && <button className="pop" onClick={async () => { await openAppSettings(); close(); }}>Open settings</button>}
        </div>
      </>
    );
  }

  return (
    <>
      <SheetHead title="Bills from SMS" />
      <div className="sheet-body">
        {list.length ? (
          <p className="muted small">Found in your SMS from the last 45 days. Choose what to add.</p>
        ) : (
          <div className="empty" style={{ paddingTop: 8 }}>
            <div className="sms-art" aria-hidden="true"><CheckCircle2 size={32} /></div>
            <h2>No new bills in SMS</h2>
            <p className="muted small" style={{ maxWidth: 310 }}>When your bank sends the next statement SMS, Nivo will add the bill when you open the app.</p>
          </div>
        )}
        {list.length > 0 && (
          <div className="list">
            {list.map((m) => {
              const toggle = ["new", "diff", "day"].includes(m.status);
              return (
                <div key={m.k} className="li sms-row">
                  <div className="grow">
                    <div className="t">{who(m)}</div>
                    <div className="s">{what(m.sms)}</div>
                    {m.status === "diff" && <div className="s note">Nivo has {rupee(bills[m.card.id]?.[m.due]?.amount)} for this bill. Switch on to update it.</div>}
                    {m.status === "day" && <div className="s note">Your card is set to the {ord(m.card.due)}, the SMS says {fmtD(m.sms.due)}. Switch on to change it.</div>}
                    {m.status === "same" && <div className="s ok"><CheckCircle2 size={14} /> Already in Nivo</div>}
                    {m.status === "paid" && <div className="s ok"><CheckCircle2 size={14} /> Already paid</div>}
                  </div>
                  {toggle && <Toggle on={!!pick[m.k]} onChange={(v) => setPick((p) => ({ ...p, [m.k]: v }))} label={`Add ${who(m)} bill`} />}
                  {m.status === "nocard" && (
                    <button className="btn sm" onClick={() => open("card", { prefill: { bank: m.sms.bank, l4: m.sms.l4, due: m.sms.due.getDate(), dueKey: key(m.sms.due), amount: m.sms.amount, minDue: m.sms.minDue } })}>Add card</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="li" style={{ background: "var(--surface-container)", borderRadius: 16 }}>
          <div className="grow">
            <div className="t">Fill bills automatically</div>
            <div className="s">Checks new bank SMS each time you open Nivo</div>
          </div>
          <Toggle on={on} onChange={(v) => setProfile({ sms: v })} label="Fill bills automatically" />
        </div>
      </div>
      <div className="sheet-foot btns">
        {chosen.length ? <button className="pop" onClick={save}>Add {plural(chosen.length, "bill")}</button> : <button className="pop" onClick={close}>Done</button>}
      </div>
    </>
  );
}
