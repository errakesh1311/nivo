import { useState } from "react";
import { label, num, parseKey } from "../lib/core.js";
import { fmtD } from "../lib/format.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Field, Money, SheetHead } from "../ui/kit.jsx";

// Adds or edits one cycle's bill: total due and minimum due, from the card statement.
export default function BillForm({ cardId, due, fresh }) {
  const c = useStore((s) => s.cards.find((x) => x.id === cardId));
  const b = useStore((s) => s.bills[cardId]?.[due] || null);
  const setBill = useStore((s) => s.setBill);
  const { close, say } = useNav.getState();
  const [amt, setAmt] = useState(b?.amount != null ? String(b.amount) : "");
  const [min, setMin] = useState(b?.minDue != null ? String(b.minDue) : "");
  const [err, setErr] = useState("");
  if (!c) return null;

  function save() {
    const a = num(amt, 0, 1e8);
    const m = min === "" ? null : num(min, 0, 1e8);
    if (a == null || amt === "") return setErr("Enter the total due on this bill.");
    if (min !== "" && (m == null || m > a)) return setErr("The minimum due can't be more than the total due.");
    // A bill already marked paid in full stays paid when its amount is filled in later.
    setBill(c.id, due, { amount: Math.round(a * 100) / 100, minDue: m, ...(b?.full ? { paid: Math.max(b.paid || 0, a) } : {}) });
    vibrate();
    close();
    say(b?.amount != null ? "Bill updated" : "Bill added");
  }

  return (
    <>
      <SheetHead title={fresh ? "Add this month's bill" : "Bill amount"} />
      <div className="sheet-body">
        <p className="muted small">{label(c)} · due {fmtD(parseKey(due))}</p>
        <Field label="Total due">
          <Money id="b-amt" value={amt} onChange={setAmt} autoFocus label="Total due" />
        </Field>
        <Field label="Minimum due (optional)" hint="Paying only the minimum leaves the rest on heavy interest.">
          <input className="input num" id="b-min" inputMode="decimal" placeholder="e.g. 920" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, "").slice(0, 10))} />
        </Field>
        <p className="hint">Both are on your card statement or in the bank's bill SMS.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {fresh && <button className="btn" onClick={() => { close(); say("Card added"); }}>Later</button>}
        <button className="pop" onClick={save}>Save bill</button>
      </div>
    </>
  );
}
