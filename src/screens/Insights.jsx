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
  if (missed >= 1) notes.push(`Sahi card use karte toh is mahine lagbhag ${rupee(missed)} aur reward milta. Kharcha karne se pehle "Kaunsa card?" dekho.`);
  if (top) notes.push(`Is mahine sabse zyada kharcha ${top.label} pe: ${rupee(top.total)}.`);
  const hi = withLimit.map((c) => ({ c, u: outstanding(c, d.bills, d.spends, d.t) / c.limit })).filter((x) => x.u > 0.3);
  for (const x of hi) notes.push(`${nick(x.c)} ka ${Math.round(x.u * 100)}% limit use ho raha hai. 30% se neeche laao.`);
  if (!notes.length) notes.push("Kharche jodte raho, yahan tumhare liye salah dikhegi.");

  return (
    <>
      <div className="top">
        <div>
          <h1>Insights</h1>
          <p className="sub">Tumhare paise ki kahani</p>
        </div>
      </div>

      <div className="panel">
        <div className="row between">
          <div>
            <div className="lbl">Pichhle 6 mahine</div>
            <div className="num" style={{ fontSize: 26, fontWeight: 800 }}>{rupee(sum(series, (x) => x.value))}</div>
          </div>
          <span className="pill brand">avg {compact(sum(series, (x) => x.value) / 6)}/mahina</span>
        </div>
        <Bars data={series} fmt={compact} />
      </div>

      <section className="sec">
        <div className="sec-h"><h2>Salah</h2></div>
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
          <button className="link" onClick={() => push("rewards")}>Sab dekho</button>
        </div>
        <div className="stats panel">
          <div className="stat"><b className="num" style={{ color: "var(--mint)" }}>{rupee(earned)}</b><span>Is mahine reward (andaza)</span></div>
          <div className="stat"><b className="num" style={{ color: "var(--sun)" }}><Coins size={18} style={{ verticalAlign: "-3px" }} /> {d.coins}</b><span>{APP.coins}</span></div>
          <div className="stat"><b className="num"><Flame size={18} color="var(--coral)" style={{ verticalAlign: "-3px" }} /> {d.streak}</b><span>Time pe bills ki streak</span></div>
        </div>
      </section>

      {withLimit.length > 0 && (
        <section className="sec">
          <div className="sec-h"><h2>Limit use</h2></div>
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
          <button className="link" onClick={() => open("score")}><Plus size={16} style={{ verticalAlign: "-3px" }} /> Note karo</button>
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
                  {last.score >= prevScore.score ? "+" : ""}{last.score - prevScore.score} pichhli baar se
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
              <div style={{ fontWeight: 800 }}>Score track karna shuru karo</div>
              <div className="small muted">Bank app me dikhne wala score har mahine yahan note karo</div>
            </div>
          </button>
        )}
      </section>
      <p className="tiny" style={{ marginTop: 18, textAlign: "center" }}>Rewards andaze hain, tumhare daale hue rates ke hisaab se.</p>
    </>
  );
}
