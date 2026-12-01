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
        <SheetHead title="Kharcha jodo" />
        <div className="sheet-body">
          <p className="muted">Kharcha kis card pe hua, ye jodne ke liye pehle ek card jodo.</p>
          <button className="btn block" onClick={() => open("card")}>+ Card jodo</button>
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
    if (!a) return setErr("Amount daalo.");
    if (!c) return setErr("Card chuno.");
    if (!isKey(date) || date > key(today())) return setErr("Date sahi chuno (aaj ya pehle ki).");
    saveSpend({ id: spend?.id ?? uid(), cardId: c.id, amount: +a.toFixed(2), cat, date, note: note.trim().slice(0, 60), demo: spend?.demo ?? false });
    vibrate();
    close();
    say(spend ? "Kharcha update ho gaya" : `${rupeeFine(a)} jud gaya`);
  }

  function remove() {
    if (!del) return setDel(true);
    const snap = spend;
    deleteSpend(spend.id);
    close();
    say("Kharcha hata diya", { label: "Undo", run: () => useStore.getState().saveSpend(snap) });
  }

  return (
    <>
      <SheetHead title={spend ? "Kharcha edit karo" : "Kharcha jodo"} />
      <div className="sheet-body">
        <Money id="s-amt" value={amt} onChange={setAmt} autoFocus={!spend} label="Kharche ka amount" />
        <div className="field">
          <span>Kis cheez pe?</span>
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
          <span>Kis card se?</span>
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
                ? "Is card ko UPI pe use nahi kar sakte. RuPay card chuno."
                : `Is card pe lagbhag ${rupeeFine((a * rate) / 100)} reward milega (${rate}%).`}
              {better && rate != null && ` ${better.c.name || better.c.bank} pe ${rupeeFine(better.val)} milta.`}
            </span>
          </div>
        )}
        <div className="grid2">
          <Field label="Date">
            <input className="input" type="date" id="s-date" value={date} max={key(today())} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note (optional)">
            <input className="input" id="s-note" maxLength={60} placeholder="jaise Swiggy" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="sheet-foot btns">
        {spend && <button className="btn danger" onClick={remove} style={{ flex: del ? 1.4 : 0.8 }}>{del ? "Pakka hatao?" : "Hatao"}</button>}
        <button className="btn" onClick={save}>{spend ? "Save karo" : "Jodo"}</button>
      </div>
    </>
  );
}
