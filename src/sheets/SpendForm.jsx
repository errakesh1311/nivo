import { useState } from "react";
import { CATS, isKey, key, num, rank, rateOf, today } from "../lib/core.js";
import { rupeeFine } from "../lib/format.js";
import { useStore, uid } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { CAT_ICON, Field, Money, SheetHead } from "../ui/kit.jsx";

export default function SpendForm({ spend, cardId }) {
  const cards = useStore((s) => s.cards);
  const bills = useStore((s) => s.bills);
  const spends = useStore((s) => s.spends);
  const saveSpend = useStore((s) => s.saveSpend);
  const deleteSpend = useStore((s) => s.deleteSpend);
  const { close, say, open } = useNav.getState();
  const [amt, setAmt] = useState(spend ? String(spend.amount) : "");
  const [cat, setCat] = useState(spend?.cat ?? "online");
  const [card, setCard] = useState(spend?.cardId ?? cardId ?? cards[0]?.id ?? "");
  const [date, setDate] = useState(spend?.date ?? key(today()));
  const [note, setNote] = useState(spend?.note ?? "");
  const [err, setErr] = useState("");
  const [del, setDel] = useState(false);

  if (!cards.length) {
    return (
      <>
        <SheetHead title="Add a spend" />
        <div className="sheet-body">
          <p className="muted">To log a spend, first add the card you paid with.</p>
          <button className="btn block" onClick={() => open("card")}>+ Add card</button>
        </div>
      </>
    );
  }

  const c = cards.find((x) => x.id === card);
  const a = num(amt, 0.01, 1e8);
  const rate = c ? rateOf(c, cat) : null;
  const best = a ? rank(cards, cat, a, today(), bills, spends)[0] : null;
  const better = best && c && best.c.id !== c.id && best.val > (rate ?? 0) * a / 100 + 0.5 ? best : null;

  function save() {
    if (!a) return setErr("Enter an amount.");
    if (!c) return setErr("Choose a card.");
    if (!isKey(date) || date > key(today())) return setErr("Choose a valid date (today or earlier).");
    saveSpend({ id: spend?.id ?? uid(), cardId: c.id, amount: +a.toFixed(2), cat, date, note: note.trim().slice(0, 60), demo: spend?.demo ?? false });
    vibrate();
    close();
    say(spend ? "Spend updated" : `${rupeeFine(a)} added`);
  }

  function remove() {
    if (!del) return setDel(true);
    const snap = spend;
    deleteSpend(spend.id);
    close();
    say("Spend deleted", { label: "Undo", run: () => useStore.getState().saveSpend(snap) });
  }

  return (
    <>
      <SheetHead title={spend ? "Edit spend" : "Add a spend"} />
      <div className="sheet-body">
        <Money id="s-amt" value={amt} onChange={setAmt} autoFocus={!spend} label="Amount spent" />
        <div className="field">
          <span>What was it for?</span>
          <div className="catgrid">
            {CATS.map((x) => {
              const I = CAT_ICON[x.id];
              return (
                <button type="button" key={x.id} className="cat" aria-pressed={cat === x.id} onClick={() => setCat(x.id)}>
                  <I size={20} />
                  {x.short}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <span>Which card?</span>
          <div className="chips">
            {cards.map((x) => (
              <button type="button" key={x.id} className="chip" aria-pressed={card === x.id} onClick={() => setCard(x.id)}>
                {x.name || x.bank} ••{x.l4}
              </button>
            ))}
          </div>
        </div>
        {a && c && (
          <div className={"alert " + (rate == null ? "" : "info")} style={{ margin: 0 }}>
            <span>
              {rate == null
                ? "This card can't be used on UPI. Choose a RuPay card."
                : `You'll earn about ${rupeeFine((a * rate) / 100)} on this card (${rate}%).`}
              {better && rate != null && ` ${better.c.name || better.c.bank} would give ${rupeeFine(better.val)}.`}
            </span>
          </div>
        )}
        <div className="grid2">
          <Field label="Date">
            <input className="input" type="date" id="s-date" value={date} max={key(today())} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note (optional)">
            <input className="input" id="s-note" maxLength={60} placeholder="e.g. Swiggy" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {spend && <button className="btn danger" onClick={remove} style={{ flex: del ? 1.4 : 0.8 }}>{del ? "Sure? Delete" : "Delete"}</button>}
        <button className="btn" onClick={save}>{spend ? "Save" : "Add"}</button>
      </div>
    </>
  );
}
