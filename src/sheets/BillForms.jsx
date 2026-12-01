import { useState } from "react";
import { billedEstimate, coinsFor, isKey, isPaid, key, label, num, owed, parseKey, today } from "../lib/core.js";
import { fmtD, rupee } from "../lib/format.js";
import { APP } from "../config.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Field, Money, Seg, SheetHead } from "../ui/kit.jsx";

const useCard = (id) => useStore((s) => s.cards.find((c) => c.id === id));
const useBill = (id, dk) => useStore((s) => s.bills[id]?.[dk] || null);

export function BillForm({ cardId, due }) {
  const c = useCard(cardId);
  const b = useBill(cardId, due);
  const spends = useStore((s) => s.spends);
  const setBill = useStore((s) => s.setBill);
  const { close, say } = useNav.getState();
  const est = c ? billedEstimate(c, spends, parseKey(due)) : null;
  const [amt, setAmt] = useState(b?.amount != null ? String(b.amount) : est ? String(Math.round(est)) : "");
  const [min, setMin] = useState(b?.minDue != null ? String(b.minDue) : "");
  const [err, setErr] = useState("");
  if (!c) return null;

  function save() {
    const a = num(amt, 0, 1e8);
    const m = min === "" ? null : num(min, 0, 1e8);
    if (a == null) return setErr("Enter the bill amount.");
    if (min !== "" && (m == null || m > a)) return setErr("The minimum due can't be more than the bill amount.");
    // A bill already marked "paid in full" stays paid when its amount is filled in later.
    setBill(c.id, due, { amount: +a.toFixed(2), minDue: m, ...(b?.full ? { paid: Math.max(b.paid || 0, +a.toFixed(2)) } : {}) });
    vibrate();
    close();
    say("Bill amount saved");
  }

  return (
    <>
      <SheetHead title="Bill amount" />
      <div className="sheet-body">
        <p className="muted small">{label(c)} · due {fmtD(parseKey(due))}</p>
        <Money id="b-amt" value={amt} onChange={setAmt} autoFocus label="Total bill amount" />
        {est ? <p className="hint">Based on the spends you logged, this bill should be about {rupee(est)}. Enter the exact amount from your statement.</p> : null}
        <Field label="Minimum due (optional)" hint="If you pay only the minimum, the rest is charged heavy interest.">
          <input className="input num" id="b-min" inputMode="decimal" placeholder="e.g. 920" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, "").slice(0, 10))} />
        </Field>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot">
        <button className="btn block" onClick={save}>Save</button>
      </div>
    </>
  );
}

export function PayForm({ cardId, due }) {
  const c = useCard(cardId);
  const b = useBill(cardId, due);
  const setBill = useStore((s) => s.setBill);
  const { close, say, celebrate } = useNav.getState();
  const left = owed(b);
  const known = b?.amount != null;
  const [mode, setMode] = useState("full");
  const [custom, setCustom] = useState("");
  const [billAmt, setBillAmt] = useState("");
  const [date, setDate] = useState(key(today()));
  const [err, setErr] = useState("");
  if (!c) return null;
  const dueDate = parseKey(due);

  function save() {
    if (!isKey(date) || date > key(today())) return setErr("The payment date must be today or earlier.");
    let patch;
    if (known) {
      const pay = mode === "full" ? left : mode === "min" ? Math.min(left, Math.max(0, (b.minDue ?? 0) - (b.paid || 0))) : num(custom, 0.01, 1e8);
      if (!pay) return setErr(mode === "min" ? "The minimum due is already paid." : "Enter an amount.");
      patch = { paid: +((b.paid || 0) + pay).toFixed(2), paidOn: date };
    } else {
      const a = billAmt === "" ? null : num(billAmt, 0, 1e8);
      if (billAmt !== "" && a == null) return setErr("Enter a valid amount.");
      patch = a != null ? { amount: a, paid: a, paidOn: date, full: true } : { paid: b?.paid || 0, paidOn: date, full: true };
    }
    setBill(c.id, due, patch);
    const nb = { ...(b || { amount: null, minDue: null, paid: 0 }), ...patch };
    const pts = isPaid(nb) && !isPaid(b) ? coinsFor(nb, due) : 0;
    vibrate(pts ? [10, 40, 20] : 10);
    close();
    if (pts) celebrate(pts);
    else if (isPaid(nb)) say(date <= due ? "Bill paid" : "Bill paid. Try to pay before the due date next time.");
    else say(`Paid ${rupee(patch.paid)} · ${rupee(nb.amount - patch.paid)} left`);
  }

  return (
    <>
      <SheetHead title="Mark bill as paid" />
      <div className="sheet-body">
        <p className="muted small">{label(c)} · due {fmtD(dueDate)}</p>
        {known ? (
          <>
            <div className="panel" style={{ padding: 16 }}>
              <div className="kv"><span>Bill amount</span><b className="num">{rupee(b.amount)}</b></div>
              {b.paid > 0 && <div className="kv"><span>Already paid</span><b className="num">{rupee(b.paid)}</b></div>}
              <div className="kv"><span>Left to pay</span><b className="num">{rupee(left)}</b></div>
              {b.minDue != null && <div className="kv"><span>Minimum due</span><b className="num">{rupee(b.minDue)}</b></div>}
            </div>
            <Seg
              label="How much did you pay?"
              value={mode}
              onChange={setMode}
              options={[["full", "Full"], ...(b.minDue ? [["min", "Minimum"]] : []), ["custom", "Other amount"]]}
            />
            {mode === "custom" && <Money id="p-amt" value={custom} onChange={setCustom} autoFocus label="Amount paid" />}
            {mode === "min" && <p className="alert" style={{ margin: 0 }}>If you pay only the minimum, interest will be charged on the remaining {rupee(left - Math.max(0, (b.minDue ?? 0) - (b.paid || 0)))}.</p>}
          </>
        ) : (
          <Field label="How much did you pay? (optional)" hint="Adding the amount keeps your Insights accurate.">
            <input className="input num" id="p-bill" inputMode="decimal" placeholder="e.g. 18450" value={billAmt} onChange={(e) => setBillAmt(e.target.value.replace(/[^\d.]/g, "").slice(0, 10))} />
          </Field>
        )}
        <Field label="When did you pay?">
          <input className="input" type="date" id="p-date" value={date} max={key(today())} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {date <= due ? <p className="hint">Pay the full bill by the due date to earn {APP.coins}.</p> : <p className="hint">This payment is after the due date.</p>}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot">
        <button className="btn block" onClick={save}>{known && mode !== "full" ? "Save payment" : "Yes, I paid it"}</button>
      </div>
    </>
  );
}
