import { motion } from "framer-motion";
import { BellRing, CalendarClock, Pencil, Plus, Wallet } from "lucide-react";
import { CATS, cardSpends, cardStatus, freeDays, isPaid, key, monthKey, monthSpends, nextDue, ord, outstanding, owed, parseKey, rateOf, rewardOf, sum, unbilled, utilization } from "../lib/core.js";
import { compact, days, fmtD, fmtL, fmtS, leftText, pct, plural, rupee } from "../lib/format.js";
import { useData } from "../hooks.js";
import { useNav } from "../nav.js";
import CardVisual from "../ui/CardVisual.jsx";
import { Ring } from "../ui/charts.jsx";
import { Back, CatIcon, Empty } from "../ui/kit.jsx";

export function Cards() {
  const d = useData();
  const { open, push } = useNav.getState();
  const limit = sum(d.cards, (c) => c.limit || 0);
  const used = sum(d.cards.filter((c) => c.limit > 0), (c) => outstanding(c, d.bills, d.spends, d.t));
  return (
    <>
      <div className="top">
        <div>
          <h1>My cards</h1>
          <p className="sub">{plural(d.cards.length, "card")}{limit ? ` · total limit ${compact(limit)}` : ""}</p>
        </div>
        <button className="icon-btn" onClick={() => open("card")} aria-label="Add a new card"><Plus size={22} /></button>
      </div>
      {!d.cards.length ? (
        <div className="panel">
          <Empty title="No cards yet" text="Add a card to see its due dates, bills and rewards in one place.">
            <button className="btn" onClick={() => open("card")}><Plus size={18} /> Add card</button>
          </Empty>
        </div>
      ) : (
        <>
          {limit > 0 && (
            <div className="panel row" style={{ marginBottom: 18 }}>
              <Ring value={used / limit} size={86} stroke={10} color={used / limit > 0.5 ? "var(--coral)" : used / limit > 0.3 ? "var(--sun)" : "var(--mint)"}>
                <b className="num" style={{ fontSize: 17 }}>{Math.round((used / limit) * 100)}%</b>
              </Ring>
              <div>
                <div style={{ fontWeight: 800 }}>Total limit used</div>
                <div className="small muted">{rupee(used)} of {rupee(limit)}</div>
                <div className="tiny" style={{ marginTop: 4 }}>Keep it under 30% for a healthy credit score</div>
              </div>
            </div>
          )}
          {d.dues.map((s, i) => (
            <motion.div key={s.c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} style={{ marginBottom: 22 }}>
              <CardVisual card={s.c} onClick={() => push("card", { id: s.c.id })} />
              <div className="row between" style={{ padding: "10px 4px 0" }}>
                <span className={"pill " + (s.overdue ? "hot" : s.paid ? "ok" : s.left <= 3 ? "hot" : "")}>
                  {s.overdue ? "Overdue" : s.paid ? "Paid for this cycle" : `${leftText(s.left)} · ${fmtS(s.u)}`}
                </span>
                <span className="small muted num">{owed(s.b) != null && !s.paid ? rupee(owed(s.b)) : ""}</span>
              </div>
            </motion.div>
          ))}
        </>
      )}
    </>
  );
}

export function CardDetail({ id }) {
  const d = useData();
  const { open } = useNav.getState();
  const c = d.cards.find((x) => x.id === id);
  if (!c) return <Back title="Card not found" sub="It may have been deleted." />;
  const s = cardStatus(c, d.bills, d.t);
  const util = utilization(c, d.bills, d.spends, d.t);
  const free = freeDays(c, d.t);
  const ub = unbilled(c, d.spends, d.t);
  const month = monthSpends(cardSpends(d.spends, c.id), monthKey(d.t));
  const reward = sum(month, (x) => rewardOf(x, c));
  const left = owed(s.b);
  const hist = Object.entries(d.bills[c.id] || {}).filter(([, b]) => b.paidOn || b.amount != null).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 12);
  const recent = cardSpends(d.spends, c.id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const rateCats = CATS.filter((x) => x.id !== "other" && c.rates[x.id] != null);

  return (
    <>
      <Back right={<button className="icon-btn" onClick={() => open("card", { card: c })} aria-label="Edit card"><Pencil size={20} /></button>} />
      <CardVisual card={c} />

      {s.overdue && (
        <div className="alert" role="alert" style={{ marginTop: 16 }}>
          <div>{rupee(s.overdue.owed)} is overdue (was due {fmtS(s.overdue.due)}).</div>
          <button className="btn sm" style={{ background: "var(--coral)", color: "#fff" }} onClick={() => open("pay", { cardId: c.id, due: key(s.overdue.due) })}>Pay</button>
        </div>
      )}

      <div className="panel" style={{ marginTop: 16 }}>
        {s.paid ? (
          <>
            <span className="pill ok">Bill paid for this cycle</span>
            <p className="small muted" style={{ marginTop: 10 }}>{s.b.paidOn ? `Paid ${fmtD(parseKey(s.b.paidOn))}. ` : ""}Next due {fmtD(nextDue(c, s.u))}.</p>
          </>
        ) : !s.generated ? (
          <>
            <div className="row between"><span className="lbl">Next bill</span><span className="pill">{leftText(s.left)}</span></div>
            <div className="num" style={{ fontSize: 30, fontWeight: 800, margin: "6px 0 2px" }}>{rupee(ub)}</div>
            <p className="small muted">Spent so far. The bill generates on {fmtS(s.stmtDate)}, due {fmtD(s.u)}.</p>
          </>
        ) : (
          <>
            <div className="row between"><span className="lbl">This cycle's bill</span><span className={"pill " + (s.left <= 3 ? "hot" : "")}>{leftText(s.left)}</span></div>
            <div className="num" style={{ fontSize: 32, fontWeight: 800, margin: "6px 0 2px" }}>{left != null ? rupee(left) : "Add amount"}</div>
            <p className="small muted">Due {fmtD(s.u)}{s.b?.minDue ? ` · minimum ${rupee(s.b.minDue)}` : ""}{s.b?.paid ? ` · ${rupee(s.b.paid)} paid` : ""}</p>
            <div className="btns" style={{ marginTop: 14 }}>
              <button className="btn" onClick={() => open("pay", { cardId: c.id, due: key(s.u) })}>Mark paid</button>
              <button className="btn ghost" onClick={() => open("bill", { cardId: c.id, due: key(s.u) })}>{left != null ? "Edit amount" : "Add amount"}</button>
            </div>
          </>
        )}
      </div>

      <div className="stats panel" style={{ marginTop: 12 }}>
        <div className="stat">
          {util != null ? (
            <Ring value={util} size={62} stroke={8} color={util > 0.5 ? "var(--coral)" : util > 0.3 ? "var(--sun)" : "var(--mint)"}>
              <b className="num" style={{ fontSize: 14 }}>{Math.round(util * 100)}%</b>
            </Ring>
          ) : <b>—</b>}
          <span>Limit used</span>
        </div>
        <div className="stat"><b className="num">{free != null ? days(free) : "—"}</b><span>Interest-free if you swipe today</span></div>
        <div className="stat"><b className="num">{rupee(reward)}</b><span>Rewards this month (est.)</span></div>
      </div>

      <div className="list" style={{ marginTop: 12 }}>
        <button className="li" onClick={() => open("remind", { cardId: c.id })}>
          <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><BellRing size={20} /></span>
          <div><div className="t">Set a reminder</div><div className="s">Calendar, WhatsApp or notification</div></div>
        </button>
        <button className="li" onClick={() => open("spend", { cardId: c.id })}>
          <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><Wallet size={20} /></span>
          <div><div className="t">Add a spend on this card</div><div className="s">Rewards are calculated automatically</div></div>
        </button>
        <div className="li">
          <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><CalendarClock size={20} /></span>
          <div><div className="t">Due on the {ord(c.due)} of every month</div><div className="s">{c.stmt ? `Statement on the ${ord(c.stmt)}` : "No statement date added"} · reminder {days(c.rem)} before</div></div>
        </div>
      </div>

      <section className="sec">
        <div className="sec-h"><h2>Rewards</h2></div>
        <div className="chips">
          <span className="pill brand">Base {pct(c.rates.base)}</span>
          {rateCats.map((x) => <span key={x.id} className="pill">{x.short} {pct(c.rates[x.id])}</span>)}
          {c.net === "RuPay" && c.upi && c.rates.upi == null && <span className="pill">UPI {pct(rateOf(c, "upi"))}</span>}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="sec">
          <div className="sec-h"><h2>Recent spends</h2></div>
          <div className="list">
            {recent.map((x) => (
              <button key={x.id} className="li" onClick={() => open("spend", { spend: x })}>
                <CatIcon cat={x.cat} />
                <div><div className="t">{x.note || CATS.find((k) => k.id === x.cat)?.label}</div><div className="s">{fmtD(parseKey(x.date))}</div></div>
                <div className="r"><div className="amt num">{rupee(x.amount)}</div><div className="tiny">+{rupee(rewardOf(x, c))}</div></div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="sec">
        <div className="sec-h"><h2>Payment history</h2></div>
        {hist.length ? (
          <div className="list">
            {hist.map(([k, b]) => {
              const late = b.paidOn && b.paidOn > k;
              return (
                <div key={k} className="li">
                  <div>
                    <div className="t">Due {fmtL(parseKey(k))}</div>
                    <div className="s">{b.paidOn ? `Paid ${fmtS(parseKey(b.paidOn))}` : "Not paid yet"}{b.amount != null ? ` · bill ${rupee(b.amount)}` : ""}</div>
                  </div>
                  <span className={"r pill " + (isPaid(b) ? (late ? "sun" : "ok") : "hot")}>{isPaid(b) ? (late ? "Late" : "On time") : b.paid ? "Part paid" : "Unpaid"}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="small muted">Your payments will show up here.</p>
        )}
      </section>
      <p className="tiny" style={{ marginTop: 18 }}>Card added on {c.createdAt ? fmtL(parseKey(c.createdAt)) : "—"}</p>
    </>
  );
}
