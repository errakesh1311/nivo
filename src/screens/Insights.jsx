import { Coins, Flame, Gauge, Lightbulb, Plus } from "lucide-react";
import { APP, SKINS } from "../config.js";
import { byCat, lastMonths, monthKey, monthSpends, nick, outstanding, parseKey, rank, rewardOf, sum } from "../lib/core.js";
import { compact, fmtMonth, fmtS, rupee } from "../lib/format.js";
import { useData } from "../hooks.js";
import { useNav } from "../nav.js";
import { Bars, Spark } from "../ui/charts.jsx";

export default function Insights() {
  const d = useData();
  const { open, push } = useNav.getState();
  const months = lastMonths(d.t, 6);
  const series = months.map((mk) => ({ id: mk, label: fmtMonth(mk), value: sum(monthSpends(d.spends, mk), (s) => s.amount) }));
  const mk = monthKey(d.t);
  const month = monthSpends(d.spends, mk);
  const byId = Object.fromEntries(d.cards.map((c) => [c.id, c]));
  const earned = sum(month, (s) => rewardOf(s, byId[s.cardId]));
  const best = sum(month, (s) => rank(d.cards, s.cat, s.amount, d.t)[0]?.val ?? 0);
  const missed = Math.max(0, best - earned);
  const top = byCat(month)[0];
  const scores = [...d.scores].sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = scores[scores.length - 1];
  const prevScore = scores[scores.length - 2];
  const withLimit = d.cards.filter((c) => c.limit > 0);

  const notes = [];
  if (missed >= 1) notes.push(`Using the right card would have earned about ${rupee(missed)} more this month. Check "Best card" before you spend.`);
  if (top) notes.push(`You spent the most on ${top.label.toLowerCase()} this month: ${rupee(top.total)}.`);
  const hi = withLimit.map((c) => ({ c, u: outstanding(c, d.bills, d.spends, d.t) / c.limit })).filter((x) => x.u > 0.3);
  for (const x of hi) notes.push(`${nick(x.c)} is at ${Math.round(x.u * 100)}% of its limit. Try to bring it under 30%.`);
  if (!notes.length) notes.push("Keep logging your spends and personal tips will show up here.");

  return (
    <>
      <div className="top">
        <div>
          <h1>Insights</h1>
          <p className="sub">Where your money goes</p>
        </div>
      </div>

      <div className="panel">
        <div className="row between">
          <div>
            <div className="lbl">Last 6 months</div>
            <div className="num" style={{ fontSize: 26, fontWeight: 800 }}>{rupee(sum(series, (x) => x.value))}</div>
          </div>
          <span className="pill brand">avg {compact(sum(series, (x) => x.value) / 6)}/month</span>
        </div>
        <Bars data={series} fmt={compact} />
      </div>

      <section className="sec">
        <div className="sec-h"><h2>Tips for you</h2></div>
        <div className="list">
          {notes.slice(0, 4).map((n, i) => (
            <div key={i} className="li" style={{ alignItems: "flex-start" }}>
              <span className="ic" style={{ background: "var(--sun-soft)", color: "var(--sun)" }}><Lightbulb size={20} /></span>
              <p className="small" style={{ paddingTop: 2 }}>{n}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Rewards</h2>
          <button className="link" onClick={() => push("rewards")}>See all</button>
        </div>
        <div className="stats panel">
          <div className="stat"><b className="num" style={{ color: "var(--mint)" }}>{rupee(earned)}</b><span>Rewards this month (est.)</span></div>
          <div className="stat"><b className="num" style={{ color: "var(--sun)" }}><Coins size={18} style={{ verticalAlign: "-3px" }} /> {d.coins}</b><span>{APP.coins}</span></div>
          <div className="stat"><b className="num"><Flame size={18} color="var(--coral)" style={{ verticalAlign: "-3px" }} /> {d.streak}</b><span>On-time streak</span></div>
        </div>
      </section>

      {withLimit.length > 0 && (
        <section className="sec">
          <div className="sec-h"><h2>Limit used</h2></div>
          <div className="panel stack">
            {withLimit.map((c) => {
              const u = Math.min(1, outstanding(c, d.bills, d.spends, d.t) / c.limit);
              return (
                <div key={c.id}>
                  <div className="row between small"><span>{nick(c)}</span><b className="num">{Math.round(u * 100)}%</b></div>
                  <div className="hbar" style={{ marginTop: 6 }}>
                    <i style={{ width: `${Math.max(2, u * 100)}%`, background: u > 0.5 ? "var(--coral)" : u > 0.3 ? "var(--sun)" : `linear-gradient(90deg, ${SKINS[c.color][0]}, ${SKINS[c.color][1]})` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="sec">
        <div className="sec-h">
          <h2>Credit score</h2>
          <button className="link" onClick={() => open("score")}><Plus size={16} style={{ verticalAlign: "-3px" }} /> Log score</button>
        </div>
        {last ? (
          <div className="panel">
            <div className="row between">
              <div>
                <div className="num" style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.03em" }}>{last.score}</div>
                <div className="tiny">{last.bureau} · {fmtS(parseKey(last.date))}</div>
              </div>
              {prevScore && (
                <span className={"pill " + (last.score >= prevScore.score ? "ok" : "hot")}>
                  {last.score >= prevScore.score ? "+" : ""}{last.score - prevScore.score} since last time
                </span>
              )}
            </div>
            {scores.length > 1 && <div style={{ marginTop: 14 }}><Spark points={scores.map((s) => ({ y: s.score }))} /></div>}
            <div className="chips" style={{ marginTop: 12 }}>
              {scores.slice(-6).reverse().map((s) => (
                <button key={s.id} className="chip" onClick={() => open("score", { score: s })}>{s.score} · {fmtS(parseKey(s.date))}</button>
              ))}
            </div>
          </div>
        ) : (
          <button className="panel row" style={{ width: "100%", border: 0, textAlign: "left" }} onClick={() => open("score")}>
            <span className="ic" style={{ background: "var(--brand-soft)", color: "var(--brand)" }}><Gauge size={20} /></span>
            <div>
              <div style={{ fontWeight: 800 }}>Start tracking your score</div>
              <div className="small muted">Log the score from your bank app every month</div>
            </div>
          </button>
        )}
      </section>
      <p className="tiny" style={{ marginTop: 18, textAlign: "center" }}>Rewards are estimates based on the rates you entered.</p>
    </>
  );
}
