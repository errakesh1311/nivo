import { useState } from "react";
import { BANKS, CATS, COLORS, NETS, RATE_KEYS, key, looksLikePan, num, today } from "../lib/core.js";
import { SKINS } from "../config.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Field, SheetHead, Toggle } from "../ui/kit.jsx";

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const LABEL = Object.fromEntries([["base", "Base rate (sab jagah)"], ...CATS.map((c) => [c.id, c.label])]);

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

  const preview = { id: "x", bank: f.bank || "Tumhara bank", name: f.name, l4: f.l4.padEnd(4, "•"), net: f.net, color: f.color };

  // A pasted/autofilled full number is cleared, never kept; an extra typed digit is just ignored.
  function onL4(v) {
    const d = v.replace(/\D/g, "");
    if (d.length >= 8) {
      set("l4", "");
      setErr("Sirf last 4 digits. Poora card number kabhi mat daalo.");
    } else {
      set("l4", d.slice(0, 4));
      if (err.startsWith("Sirf last 4")) setErr("");
    }
  }

  function save() {
    if (!f.bank) return setErr("Bank chuno.");
    if (looksLikePan(f.name)) return setErr("Naam me card number mat daalo.");
    if (!/^\d{4}$/.test(f.l4)) return setErr("Last 4 digits daalo (sirf 4 ank).");
    if (!f.due) return setErr("Bill due date chuno.");
    const rates = {};
    for (const k of RATE_KEYS) {
      if (f.rates[k] === "") continue;
      const v = num(f.rates[k], 0, 100);
      if (v == null) return setErr(`${LABEL[k]}: 0 se 100 ke beech daalo.`);
      rates[k] = v;
    }
    if (rates.base == null) rates.base = 1;
    const limit = f.limit === "" ? 0 : num(f.limit, 0, 1e8);
    if (limit == null) return setErr("Credit limit sahi daalo.");
    const c = {
      id: card?.id ?? uid(), bank: f.bank, name: f.name.trim().slice(0, 40), l4: f.l4, net: f.net, upi: f.net === "RuPay" && f.upi,
      color: f.color, limit, due: +f.due, stmt: f.stmt ? +f.stmt : null, rem: +f.rem, rates,
      createdAt: card?.createdAt || key(today()), demo: card?.demo ?? false,
    };
    saveCard(c);
    vibrate();
    close();
    if (!edit && hasDemo) say("Card jud gaya. Sample data hata du?", { label: "Hatao", run: clearDemo });
    else say(edit ? "Card update ho gaya" : "Card jud gaya");
  }

  function remove() {
    if (!confirmDel) return setConfirmDel(true);
    const s = useStore.getState();
    const snap = { cards: s.cards, bills: s.bills, spends: s.spends };
    deleteCard(card.id);
    useNav.getState().closeAndPop();
    say("Card hata diya", { label: "Undo", run: () => restore(snap) });
  }

  return (
    <>
      <SheetHead title={edit ? "Card edit karo" : "Naya card jodo"} />
      <div className="sheet-body">
        <div style={{ maxWidth: 330, margin: "0 auto" }}>
          <CardVisual card={preview} />
        </div>
        <Field label="Bank">
          <select className="select" id="c-bank" value={f.bank} onChange={(e) => set("bank", e.target.value)}>
            <option value="">Bank chuno</option>
            {banks.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
        <div className="grid2">
          <Field label="Card ka naam">
            <input className="input" id="c-name" maxLength={40} placeholder="jaise Millennia" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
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
              <div style={{ fontWeight: 700 }}>UPI app me linked hai?</div>
              <div className="tiny">Linked ho toh UPI scan & pay me bhi suggest karenge</div>
            </div>
            <Toggle on={f.upi} onChange={(v) => set("upi", v)} label="UPI linked" />
          </div>
        ) : (
          <p className="hint">UPI pe abhi sirf RuPay credit card link hote hain.</p>
        )}
        <div className="field">
          <span>Card ka rang</span>
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className="sw" aria-label={c} aria-pressed={f.color === c} onClick={() => set("color", c)} style={{ background: `linear-gradient(135deg, ${SKINS[c][0]}, ${SKINS[c][1]})` }} />
            ))}
          </div>
        </div>
        <div className="grid3">
          <Field label="Due date">
            <select className="select" id="c-due" value={f.due} onChange={(e) => set("due", e.target.value)}>
              <option value="">Chuno</option>
              {DAYS.map((d) => <option key={d} value={d}>{d} tarikh</option>)}
            </select>
          </Field>
          <Field label="Statement">
            <select className="select" id="c-stmt" value={f.stmt} onChange={(e) => set("stmt", e.target.value)}>
              <option value="">Pata nahi</option>
              {DAYS.map((d) => <option key={d} value={d}>{d} tarikh</option>)}
            </select>
          </Field>
          <Field label="Reminder">
            <select className="select" id="c-rem" value={f.rem} onChange={(e) => set("rem", e.target.value)}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} din pehle</option>)}
            </select>
          </Field>
        </div>
        <Field label="Credit limit (optional)" hint="Limit se pata chalega kitna use ho raha hai. 30% se kam rakhna score ke liye accha hai.">
          <input className="input num" id="c-limit" inputMode="numeric" placeholder="jaise 150000" value={f.limit} onChange={(e) => set("limit", e.target.value.replace(/\D/g, "").slice(0, 9))} />
        </Field>
        <div className="panel" style={{ padding: 16 }}>
          <div className="lbl">Reward rate (% value back)</div>
          <p className="hint" style={{ marginTop: 4 }}>5% cashback ho toh 5 likho. Khali chhodo toh base rate lagega.</p>
          <div className="grid2" style={{ marginTop: 12 }}>
            {RATE_KEYS.map((k) => (
              <Field key={k} label={LABEL[k]}>
                <input className="input num" id={`c-r-${k}`} inputMode="decimal" placeholder={k === "base" ? "1" : "= base"} value={f.rates[k]} onChange={(e) => setRate(k, e.target.value)} />
              </Field>
            ))}
          </div>
          <details className="more" style={{ marginTop: 8 }}>
            <summary>Points wala card? % yahan nikalo</summary>
            <div className="grid3">
              <Field label="Points"><input className="input" inputMode="decimal" placeholder="4" value={calc.p} onChange={(e) => setCalc({ ...calc, p: e.target.value })} /></Field>
              <Field label="Har ₹"><input className="input" inputMode="decimal" placeholder="150" value={calc.s} onChange={(e) => setCalc({ ...calc, s: e.target.value })} /></Field>
              <Field label="1 point = ₹"><input className="input" inputMode="decimal" placeholder="0.25" value={calc.v} onChange={(e) => setCalc({ ...calc, v: e.target.value })} /></Field>
            </div>
            <div className="row between" style={{ marginTop: 10 }}>
              <span className="small muted">{calcPct != null ? `= ${calcPct}% value back` : "Teeno bharo"}</span>
              <button type="button" className="btn sm ghost" disabled={calcPct == null} onClick={() => setRate("base", String(calcPct))}>Base me daalo</button>
            </div>
          </details>
        </div>
        <p className="hint">Sirf ye details tumhare phone me save hoti hain. Full card number, CVV ya OTP kabhi mat daalo.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {edit && (
          <button type="button" className="btn danger" onClick={remove} style={{ flex: confirmDel ? 1.4 : 0.8 }}>
            {confirmDel ? "Pakka hatao?" : "Hatao"}
          </button>
        )}
        <button type="button" className="btn" onClick={save}>{edit ? "Save karo" : "Card jodo"}</button>
      </div>
    </>
  );
}
