import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { CAT_COLORS } from "../config.js";
import { CATS, byCat, monthKey, monthSpends, on, parseKey, rewardOf, sum } from "../lib/core.js";
import { compact, fmtD, fmtMonth, rupee } from "../lib/format.js";
import { useData } from "../hooks.js";
import { useNav } from "../nav.js";
import { Donut } from "../ui/charts.jsx";
import { CatIcon, Empty } from "../ui/kit.jsx";

const shiftMonth = (mk, n) => {
  const [y, m] = mk.split("-").map(Number);
  return monthKey(on(y, m - 1 + n, 1));
};

export default function Spends() {
  const d = useData();
  const { open } = useNav.getState();
  const cur = monthKey(d.t);
  const [mk, setMk] = useState(cur);
  const [cardF, setCardF] = useState("all");
  const byId = useMemo(() => Object.fromEntries(d.cards.map((c) => [c.id, c])), [d.cards]);
  const pool = cardF === "all" ? d.spends : d.spends.filter((s) => s.cardId === cardF);
  const list = monthSpends(pool, mk).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const total = sum(list, (s) => s.amount);
  const prev = sum(monthSpends(pool, shiftMonth(mk, -1)), (s) => s.amount);
  const change = prev ? (total - prev) / prev : null;
  const cats = byCat(list);
  const reward = sum(list, (s) => rewardOf(s, byId[s.cardId]));
  const groups = [];
  for (const s of list) {
    const g = groups[groups.length - 1];
    if (g && g.date === s.date) g.items.push(s);
    else groups.push({ date: s.date, items: [s] });
  }

  return (
    <>
      <div className="top">
        <div>
          <h1>Kharcha</h1>
          <p className="sub">Har kharcha, har card, ek jagah</p>
        </div>
        <button className="icon-btn" onClick={() => open("spend")} aria-label="Kharcha jodo"><Plus size={22} /></button>
      </div>

      <div className="panel">
        <div className="month">
          <button className="icon-btn" onClick={() => setMk(shiftMonth(mk, -1))} aria-label="Pichhla mahina"><ChevronLeft size={20} /></button>
          <b>{fmtMonth(mk, true)}</b>
          <button className="icon-btn" onClick={() => setMk(shiftMonth(mk, 1))} disabled={mk >= cur} style={{ opacity: mk >= cur ? 0.35 : 1 }} aria-label="Agla mahina"><ChevronRight size={20} /></button>
        </div>
        <div className="donut-wrap" style={{ marginTop: 16 }}>
          <Donut data={cats.map((c) => ({ id: c.id, value: c.total, color: CAT_COLORS[c.id] }))}>
            <b className="num" style={{ fontSize: 18, display: "block" }}>{compact(total)}</b>
            <span className="tiny">{list.length} {list.length === 1 ? "kharcha" : "kharche"}</span>
          </Donut>
          <div className="legend">
            {cats.slice(0, 5).map((c) => (
              <div key={c.id} className="row">
                <span className="dot" style={{ background: CAT_COLORS[c.id] }} />
                <span className="grow">{c.short}</span>
                <b className="num">{Math.round((c.total / total) * 100)}%</b>
              </div>
            ))}
            {!cats.length && <span className="small muted">Is mahine koi kharcha nahi</span>}
          </div>
        </div>
        <div className="divider" />
        <div className="row between small">
          <span className="muted">Pichhle mahine se</span>
          <b className="num" style={{ color: change == null ? "inherit" : change > 0 ? "var(--coral)" : "var(--mint)" }}>
            {change == null ? "—" : `${change > 0 ? "+" : ""}${Math.round(change * 100)}%`}
          </b>
        </div>
        <div className="row between small" style={{ marginTop: 8 }}>
          <span className="muted">Rewards (andaza)</span>
          <b className="num" style={{ color: "var(--mint)" }}>+{rupee(reward)}</b>
        </div>
      </div>

      {d.cards.length > 1 && (
        <div className="chips" style={{ marginTop: 16, flexWrap: "nowrap", overflowX: "auto", paddingBottom: 4 }}>
          <button className="chip" style={{ flex: "none" }} aria-pressed={cardF === "all"} onClick={() => setCardF("all")}>Sab cards</button>
          {d.cards.map((c) => (
            <button key={c.id} className="chip" style={{ flex: "none" }} aria-pressed={cardF === c.id} onClick={() => setCardF(c.id)}>{c.name || c.bank} ••{c.l4}</button>
          ))}
        </div>
      )}

      {!list.length ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <Empty title="Koi kharcha nahi" text={d.cards.length ? "Har kharcha jodo, rewards ka hisaab aur best card ki salah milegi." : "Pehle ek card jodo."}>
            <button className="btn" onClick={() => open(d.cards.length ? "spend" : "card")}><Plus size={18} /> {d.cards.length ? "Kharcha jodo" : "Card jodo"}</button>
          </Empty>
        </div>
      ) : (
        groups.map((g) => (
          <div key={g.date}>
            <div className="day-h">{fmtD(parseKey(g.date))} · {rupee(sum(g.items, (s) => s.amount))}</div>
            <div className="list">
              {g.items.map((s) => {
                const c = byId[s.cardId];
                return (
                  <button key={s.id} className="li" onClick={() => open("spend", { spend: s })}>
                    <CatIcon cat={s.cat} />
                    <div className="grow">
                      <div className="t">{s.note || CATS.find((x) => x.id === s.cat)?.label}</div>
                      <div className="s">{c ? `${c.name || c.bank} ••${c.l4}` : ""}</div>
                    </div>
                    <div className="r">
                      <div className="amt num">{rupee(s.amount)}</div>
                      <div className="tiny" style={{ color: "var(--mint)" }}>+{rupee(rewardOf(s, c))}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </>
  );
}
