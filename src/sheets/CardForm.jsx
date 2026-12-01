import { useState } from "react";
import { BANKS, COLORS, NETS, key, looksLikePan, ord, today, upcoming } from "../lib/core.js";
import { days } from "../lib/format.js";
import { SKINS } from "../config.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Field, SheetHead } from "../ui/kit.jsx";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const PAN_ERR = "Only the last 4 digits. Never enter your full card number.";

// prefill: a card found in the bank's bill SMS ({ bank, l4, due, dueKey, amount, minDue }).
export default function CardForm({ card, prefill }) {
  const saveCard = useStore((s) => s.saveCard);
  const deleteCard = useStore((s) => s.deleteCard);
  const hasDemo = useStore((s) => s.cards.some((c) => c.demo));
  const clearDemo = useStore((s) => s.clearDemo);
  const setBill = useStore((s) => s.setBill);
  const { close, say, open } = useNav.getState();
  const edit = !!card;
  const [f, setF] = useState(() => ({
    bank: card?.bank ?? prefill?.bank ?? "", name: card?.name ?? "", l4: card?.l4 ?? prefill?.l4 ?? "", net: card?.net ?? (prefill?.bank === "American Express" ? "Amex" : "Visa"),
    color: card?.color ?? COLORS[useStore.getState().cards.filter((c) => !c.demo).length % COLORS.length],
    due: card?.due ? String(card.due) : prefill?.due ? String(prefill.due) : "", rem: String(card?.rem ?? 3),
  }));
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const banks = f.bank && !BANKS.includes(f.bank) ? [f.bank, ...BANKS] : BANKS;
  const preview = { id: "x", bank: f.bank || "Your bank", name: f.name, l4: f.l4.padEnd(4, "•"), net: f.net, color: f.color };

  // A pasted/autofilled full number is cleared, never kept; an extra typed digit is just ignored.
  function onL4(v) {
    const d = v.replace(/\D/g, "");
    if (d.length >= 8) {
      set("l4", "");
      setErr(PAN_ERR);
    } else {
      set("l4", d.slice(0, 4));
      if (err === PAN_ERR) setErr("");
    }
  }

  function save() {
    if (!f.bank) return setErr("Choose a bank.");
    if (looksLikePan(f.name)) return setErr("Don't put a card number in the card name.");
    if (!/^\d{4}$/.test(f.l4)) return setErr("Enter the last 4 digits (exactly 4 numbers).");
    if (!f.due) return setErr("Choose the bill due date.");
    const c = {
      id: card?.id ?? uid(), bank: f.bank, name: f.name.trim().slice(0, 40), l4: f.l4, net: f.net, color: f.color,
      due: +f.due, rem: +f.rem, createdAt: card?.createdAt || key(today()), demo: card?.demo ?? false,
    };
    saveCard(c);
    vibrate();
    if (edit) {
      close();
      say("Card updated");
      return;
    }
    // From SMS: the bill is already known.
    if (prefill?.amount > 0) {
      const dk = +f.due === prefill.due && prefill.dueKey ? prefill.dueKey : key(upcoming(c, today()));
      setBill(c.id, dk, { amount: prefill.amount, minDue: prefill.minDue ?? null });
      close();
      say("Card and bill added");
      return;
    }
    // New card: go straight to this month's bill.
    open("bill", { cardId: c.id, due: key(upcoming(c, today())), fresh: true });
    if (hasDemo) say("Card added. Remove the sample cards?", { label: "Remove", run: clearDemo });
  }

  function remove() {
    if (!confirmDel) return setConfirmDel(true);
    const snap = useStore.getState().snapshot();
    deleteCard(card.id);
    useNav.getState().closeAndPop();
    say("Card deleted", { label: "Undo", run: () => useStore.getState().restore(snap) });
  }

  return (
    <>
      <SheetHead title={edit ? "Edit card" : "Add a card"} />
      <div className="sheet-body">
        <div style={{ maxWidth: 330, margin: "0 auto" }}>
          <CardVisual card={preview} />
        </div>
        <Field label="Bank">
          <select className="select" id="c-bank" value={f.bank} onChange={(e) => set("bank", e.target.value)}>
            <option value="">Choose bank</option>
            {banks.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
        <div className="grid2">
          <Field label="Card name">
            <input className="input" id="c-name" maxLength={40} placeholder="e.g. Millennia" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Last 4 digits">
            <input className="input num" id="c-l4" inputMode="numeric" placeholder="1234" value={f.l4} onChange={(e) => onL4(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <div className="field">
          <span>Network</span>
          <div className="chips">
            {NETS.map((n) => (
              <button type="button" key={n} className="chip" aria-pressed={f.net === n} onClick={() => set("net", n)}>{n}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Card finish</span>
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className="sw" aria-label={SKINS[c][3]} title={SKINS[c][3]} aria-pressed={f.color === c} onClick={() => set("color", c)} style={{ background: `linear-gradient(135deg, ${SKINS[c][0]}, ${SKINS[c][1]})` }} />
            ))}
          </div>
        </div>
        <div className="grid2">
          <Field label="Due date">
            <select className="select" id="c-due" value={f.due} onChange={(e) => set("due", e.target.value)}>
              <option value="">Choose</option>
              {DAYS.map((d) => <option key={d} value={d}>{ord(d)} of the month</option>)}
            </select>
          </Field>
          <Field label="Remind me">
            <select className="select" id="c-rem" value={f.rem} onChange={(e) => set("rem", e.target.value)}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{days(n)} before</option>)}
            </select>
          </Field>
        </div>
        <p className="hint">Only these details are saved, and only on this phone. Never enter your full card number, CVV or OTP.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {edit && (
          <button type="button" className="btn danger" onClick={remove} style={{ flex: confirmDel ? 1.4 : 0.8 }}>
            {confirmDel ? "Sure? Delete" : "Delete"}
          </button>
        )}
        <button type="button" className="pop" onClick={save}>{edit ? "Save" : "Add card"}</button>
      </div>
    </>
  );
}
