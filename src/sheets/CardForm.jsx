import { useState } from "react";
import { BANKS, CATS, COLORS, NETS, RATE_KEYS, key, looksLikePan, num, ord, today } from "../lib/core.js";
import { days } from "../lib/format.js";
import { SKINS } from "../config.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Field, SheetHead, Toggle } from "../ui/kit.jsx";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const LABEL = Object.fromEntries([["base", "Base rate"], ...CATS.map((c) => [c.id, c.label])]);
const PAN_ERR = "Only the last 4 digits. Never enter your full card number.";

export default function CardForm({ card }) {
  const saveCard = useStore((s) => s.saveCard);
  const deleteCard = useStore((s) => s.deleteCard);
  const restore = useStore((s) => s.restore);
  const hasDemo = useStore((s) => s.cards.some((c) => c.demo));
  const clearDemo = useStore((s) => s.clearDemo);
  const { close, say } = useNav.getState();
  const edit = !!card;
  const [f, setF] = useState(() => ({
    bank: card?.bank ?? "", name: card?.name ?? "", l4: card?.l4 ?? "", net: card?.net ?? "Visa", upi: card?.upi ?? false,
    color: card?.color ?? COLORS[useStore.getState().cards.length % COLORS.length], limit: card?.limit ? String(card.limit) : "",
    due: card?.due ? String(card.due) : "", stmt: card?.stmt ? String(card.stmt) : "", rem: String(card?.rem ?? 3),
    rates: Object.fromEntries(RATE_KEYS.map((k) => [k, card?.rates?.[k] != null ? String(card.rates[k]) : k === "base" ? "1" : ""])),
  }));
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [calc, setCalc] = useState({ p: "", s: "", v: "" });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const setRate = (k, v) => setF((o) => ({ ...o, rates: { ...o.rates, [k]: v.replace(/[^\d.]/g, "").slice(0, 6) } }));
  const banks = f.bank && !BANKS.includes(f.bank) ? [f.bank, ...BANKS] : BANKS;
  const cp = num(calc.p, 0, 1e6), cs = num(calc.s, 0.01, 1e7), cv = num(calc.v, 0, 1e4);
  const calcPct = cp != null && cs != null && cv != null ? +((cp * cv) / cs * 100).toFixed(2) : null;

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
    const rates = {};
    for (const k of RATE_KEYS) {
      if (f.rates[k] === "") continue;
      const v = num(f.rates[k], 0, 100);
      if (v == null) return setErr(`${LABEL[k]}: enter a number from 0 to 100.`);
      rates[k] = v;
    }
    if (rates.base == null) rates.base = 1;
    const limit = f.limit === "" ? 0 : num(f.limit, 0, 1e8);
    if (limit == null) return setErr("Enter a valid credit limit.");
    const c = {
      id: card?.id ?? uid(), bank: f.bank, name: f.name.trim().slice(0, 40), l4: f.l4, net: f.net, upi: f.net === "RuPay" && f.upi,
      color: f.color, limit, due: +f.due, stmt: f.stmt ? +f.stmt : null, rem: +f.rem, rates,
      createdAt: card?.createdAt || key(today()), demo: card?.demo ?? false,
    };
    saveCard(c);
    vibrate();
    close();
    if (!edit && hasDemo) say("Card added. Remove the sample data?", { label: "Remove", run: clearDemo });
    else say(edit ? "Card updated" : "Card added");
  }

  function remove() {
    if (!confirmDel) return setConfirmDel(true);
    const s = useStore.getState();
    const snap = { cards: s.cards, bills: s.bills, spends: s.spends };
    deleteCard(card.id);
    useNav.getState().closeAndPop();
    say("Card deleted", { label: "Undo", run: () => restore(snap) });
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
        {f.net === "RuPay" ? (
          <div className="row between panel" style={{ padding: "12px 16px" }}>
            <div>
              <div style={{ fontWeight: 700 }}>Linked to a UPI app?</div>
              <div className="tiny">If it is, we'll suggest it for UPI scan & pay too</div>
            </div>
            <Toggle on={f.upi} onChange={(v) => set("upi", v)} label="Linked to a UPI app" />
          </div>
        ) : (
          <p className="hint">Right now, only RuPay credit cards can be linked to UPI.</p>
        )}
        <div className="field">
          <span>Card colour</span>
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className="sw" aria-label={c} aria-pressed={f.color === c} onClick={() => set("color", c)} style={{ background: `linear-gradient(135deg, ${SKINS[c][0]}, ${SKINS[c][1]})` }} />
            ))}
          </div>
        </div>
        <div className="grid3">
          <Field label="Due date">
            <select className="select" id="c-due" value={f.due} onChange={(e) => set("due", e.target.value)}>
              <option value="">Choose</option>
              {DAYS.map((d) => <option key={d} value={d}>{ord(d)}</option>)}
            </select>
          </Field>
          <Field label="Statement">
            <select className="select" id="c-stmt" value={f.stmt} onChange={(e) => set("stmt", e.target.value)}>
              <option value="">Don't know</option>
              {DAYS.map((d) => <option key={d} value={d}>{ord(d)}</option>)}
            </select>
          </Field>
          <Field label="Remind before">
            <select className="select" id="c-rem" value={f.rem} onChange={(e) => set("rem", e.target.value)}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{days(n)}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Credit limit (optional)" hint="Shows how much of your limit you're using. Staying under 30% is good for your credit score.">
          <input className="input num" id="c-limit" inputMode="numeric" placeholder="e.g. 150000" value={f.limit} onChange={(e) => set("limit", e.target.value.replace(/\D/g, "").slice(0, 9))} />
        </Field>
        <div className="panel" style={{ padding: 16 }}>
          <div className="lbl">Reward rate (% value back)</div>
          <p className="hint" style={{ marginTop: 4 }}>For 5% cashback, enter 5. The base rate applies to every spend; leave a category blank to use it.</p>
          <div className="grid2" style={{ marginTop: 12 }}>
            {RATE_KEYS.map((k) => (
              <Field key={k} label={LABEL[k]}>
                <input className="input num" id={`c-r-${k}`} inputMode="decimal" placeholder={k === "base" ? "1" : "= base"} value={f.rates[k]} onChange={(e) => setRate(k, e.target.value)} />
              </Field>
            ))}
          </div>
          <details className="more" style={{ marginTop: 8 }}>
            <summary>Points card? Work out the % here</summary>
            <div className="grid3">
              <Field label="Points"><input className="input" inputMode="decimal" placeholder="4" value={calc.p} onChange={(e) => setCalc({ ...calc, p: e.target.value })} /></Field>
              <Field label="Per ₹ spent"><input className="input" inputMode="decimal" placeholder="150" value={calc.s} onChange={(e) => setCalc({ ...calc, s: e.target.value })} /></Field>
              <Field label="1 point = ₹"><input className="input" inputMode="decimal" placeholder="0.25" value={calc.v} onChange={(e) => setCalc({ ...calc, v: e.target.value })} /></Field>
            </div>
            <div className="row between" style={{ marginTop: 10 }}>
              <span className="small muted">{calcPct != null ? `= ${calcPct}% value back` : "Fill in all three"}</span>
              <button type="button" className="btn sm ghost" disabled={calcPct == null} onClick={() => setRate("base", String(calcPct))}>Use as base rate</button>
            </div>
          </details>
        </div>
        <p className="hint">Only these details are saved, and only on your phone. Never enter your full card number, CVV or OTP.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {edit && (
          <button type="button" className="btn danger" onClick={remove} style={{ flex: confirmDel ? 1.4 : 0.8 }}>
            {confirmDel ? "Sure? Delete" : "Delete"}
          </button>
        )}
        <button type="button" className="btn" onClick={save}>{edit ? "Save" : "Add card"}</button>
      </div>
    </>
  );
}
