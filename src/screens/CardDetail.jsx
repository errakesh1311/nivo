import { BellRing, Check, ChevronRight, Pencil, ReceiptText } from "lucide-react";
import { METHODS, cardStatus, coinsFor, key, nextDue, ord, owed, parseKey, payTarget, round2, sum } from "../lib/core.js";
import { days, fmtD, fmtL, fmtS, leftText, n0, rupee } from "../lib/format.js";
import { useData } from "../hooks.js";
import { useNav } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Back } from "../ui/kit.jsx";

export default function CardDetail({ id }) {
  const d = useData();
  const { open, push } = useNav.getState();
  const c = d.cards.find((x) => x.id === id);
  if (!c) return <Back title="Card not found" sub="It may have been deleted." />;
  const s = cardStatus(c, d.bills, d.t);
  const t = payTarget(s);
  const left = owed(t.bill);
  const minLeft = t.bill?.minDue ? Math.max(0, round2(t.bill.minDue - (t.bill.paid || 0))) : null;
  const pays = d.payments.filter((p) => p.cardId === c.id).sort((a, b) => (a.ts < b.ts ? 1 : -1));
  const pay = () => push("pay", { cardId: c.id, due: key(t.due) });

  let bill;
  if (s.overdue) {
    bill = (
      <>
        <div className="eyebrow red">Overdue bill</div>
        <div className="display num" style={{ margin: "12px 0 8px" }}>{rupee(s.overdue.owed)}</div>
        <p className="small muted">Was due {fmtD(s.overdue.due)}. Pay now to limit late fees and interest.</p>
        <button className="pop red block" style={{ marginTop: 18 }} onClick={pay}>Pay {rupee(s.overdue.owed)}</button>
      </>
    );
  } else if (s.paid) {
    bill = (
      <>
        <div className="eyebrow green">This cycle</div>
        <div className="display" style={{ margin: "12px 0 8px" }}>Paid</div>
        <p className="small muted">
          <span className="tick" style={{ display: "inline-grid", placeItems: "center", width: 20, height: 20, borderRadius: "50%", background: "var(--success)", color: "#04140b", verticalAlign: -4, marginRight: 8 }}><Check size={13} strokeWidth={3} /></span>
          {s.b?.paidOn ? `Paid on ${fmtD(parseKey(s.b.paidOn))}. ` : ""}Next bill due {fmtD(nextDue(c, s.u))}.
        </p>
      </>
    );
  } else if (left != null) {
    bill = (
      <>
        <div className="row between">
          <div className="eyebrow">Current bill</div>
          <span className={"pill " + (s.left <= 3 ? "hot" : "")}>{leftText(s.left)}</span>
        </div>
        <div className="display num" style={{ margin: "12px 0 14px" }}>{rupee(left)}</div>
        <div className="kv"><span>Due date</span><b>{fmtD(s.u)}</b></div>
        {minLeft != null && <div className="kv"><span>Minimum due</span><b className="num">{rupee(minLeft)}</b></div>}
        {t.bill?.paid > 0 && <div className="kv"><span>Already paid</span><b className="num">{rupee(t.bill.paid)}</b></div>}
        <div className="btns" style={{ marginTop: 18 }}>
          <button className="pop" onClick={pay}>Pay {rupee(left)}</button>
        </div>
      </>
    );
  } else {
    bill = (
      <>
        <div className="row between">
          <div className="eyebrow">Current bill</div>
          <span className="pill">{leftText(s.left)}</span>
        </div>
        <div className="serif" style={{ fontSize: 28, margin: "12px 0 6px", lineHeight: 1.15 }}>Add this month's bill</div>
        <p className="small muted">Enter the total due from your statement or the bank's SMS. Due {fmtD(s.u)}.</p>
        <div className="btns" style={{ marginTop: 18 }}>
          <button className="pop" onClick={() => open("bill", { cardId: c.id, due: key(s.u) })}>Add bill</button>
          <button className="btn" onClick={pay}>Already paid</button>
        </div>
      </>
    );
  }

  return (
    <>
      <Back right={<button className="icon-btn" onClick={() => open("card", { card: c })} aria-label="Edit card"><Pencil size={18} /></button>} />
      <CardVisual card={c} />
      <div className="panel" style={{ marginTop: 18 }}>{bill}</div>

      <div className="stats panel" style={{ marginTop: 12 }}>
        <div className="stat"><b className="num">{pays.length}</b><span>Payments</span></div>
        <div className="stat"><b className="num gold">{n0(sum(pays, coinsFor))}</b><span>Coins earned</span></div>
        <div className="stat"><b>{ord(c.due)}</b><span>Due every month</span></div>
      </div>

      <div className="list sec">
        <button className="li" onClick={() => open("remind", { cardId: c.id })}>
          <span className="ic"><BellRing size={19} /></span>
          <div className="grow"><div className="t">Reminder</div><div className="s">{days(c.rem)} before every due date</div></div>
          <ChevronRight className="chev" size={18} />
        </button>
        <button className="li" onClick={() => open("bill", { cardId: c.id, due: key(s.u) })}>
          <span className="ic"><ReceiptText size={19} /></span>
          <div className="grow"><div className="t">This month's bill</div><div className="s">{s.b?.amount != null ? `${rupee(s.b.amount)}${s.b.minDue ? ` · minimum ${rupee(s.b.minDue)}` : ""}` : "Not added yet"}</div></div>
          <ChevronRight className="chev" size={18} />
        </button>
      </div>

      <section className="sec">
        <div className="sec-h"><h2>Payment history</h2></div>
        {pays.length ? (
          <div className="list">
            {pays.map((p) => {
              const coins = coinsFor(p);
              return (
                <button key={p.id} className="li" onClick={() => open("receipt", { id: p.id })}>
                  <div className="grow">
                    <div className="t num">{rupee(p.amount)}</div>
                    <div className="s">{fmtS(parseKey(p.date))} · {p.test ? "Test payment" : METHODS[p.method]}</div>
                  </div>
                  {coins ? <b className="r num gold">+{n0(coins)}</b> : <span className="r pill sun">Late</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="small muted">Payments you make or confirm will show up here.</p>
        )}
      </section>
      <p className="tiny foot">Card added on {c.createdAt ? fmtL(parseKey(c.createdAt)) : "—"}</p>
    </>
  );
}
