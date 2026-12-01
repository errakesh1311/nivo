import { Award, CalendarClock, CreditCard, Gauge as GaugeIcon, Search } from "lucide-react";
import { onTimeStats, parseKey } from "../lib/core.js";
import { fmtS } from "../lib/format.js";
import { useCount, useData } from "../hooks.js";
import { useNav } from "../nav.js";
import { Gauge, Spark, bandOf } from "../ui/charts.jsx";

function Factor({ icon: I, t, s, lvl, color }) {
  return (
    <div className="li factor">
      <span className="ic"><I size={19} /></span>
      <div className="grow">
        <div className="t">{t}</div>
        <div className="s">{s}</div>
      </div>
      <span className="r lvl" style={{ color }}>{lvl}</span>
    </div>
  );
}

export default function Score() {
  const d = useData();
  const open = useNav((s) => s.open);
  const scores = [...d.scores].sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = scores[scores.length - 1];
  const prev = scores[scores.length - 2];
  const band = last ? bandOf(last.score) : null;
  const st = onTimeStats(d.cards, d.bills, d.t);
  const shown = useCount(last?.score || 0, 1100);

  return (
    <>
      <div className="top">
        <div>
          <div className="eyebrow">Credit health</div>
          <h1 style={{ marginTop: 8 }}>Credit score</h1>
        </div>
      </div>

      <div className="panel" style={{ paddingTop: 26 }}>
        <div className="gauge">
          <Gauge score={last?.score} />
          <div className="read">
            {last ? (
              <>
                <div className="display num">{Math.round(shown)}</div>
                <div className="eyebrow" style={{ color: band.color, marginTop: 6 }}>{band.label}</div>
              </>
            ) : (
              <>
                <div className="display">—</div>
                <div className="eyebrow" style={{ marginTop: 6 }}>No score yet</div>
              </>
            )}
          </div>
        </div>
        {last && (
          <div className="row between" style={{ marginTop: 20, flexWrap: "wrap" }}>
            <span className="tiny">{last.bureau} · updated {fmtS(parseKey(last.date))}</span>
            {prev && (
              <span className={"pill " + (last.score >= prev.score ? "ok" : "hot")}>
                {last.score >= prev.score ? "▲" : "▼"} {Math.abs(last.score - prev.score)} since last time
              </span>
            )}
          </div>
        )}
        <button className="pop block" style={{ marginTop: 20 }} onClick={() => open("score")}>{last ? "Update score" : "Add your score"}</button>
      </div>

      {last && (
        last.score >= 750 ? (
          <div className="sbanner" style={{ marginTop: 14 }}>
            <Award size={30} color="var(--gold)" />
            <div className="grow">
              <div className="t">You're in the 750+ club</div>
              <div className="s">Lenders see you as low risk. Keep paying every bill on time.</div>
            </div>
          </div>
        ) : (
          <div className="banner info" style={{ marginTop: 14 }}>
            <Award size={18} />
            <div><b>{750 - last.score} points to the 750+ club</b>Paying every bill in full and on time is the biggest lever.</div>
          </div>
        )
      )}

      <section className="sec">
        <div className="sec-h"><h2>History</h2></div>
        {scores.length > 1 ? (
          <div className="panel">
            <Spark points={scores.slice(-8).map((s) => ({ y: s.score }))} />
            <div className="chips" style={{ marginTop: 16 }}>
              {scores.slice(-6).reverse().map((s) => (
                <button key={s.id} className="chip num" onClick={() => open("score", { score: s })}>{s.score} · {fmtS(parseKey(s.date))}</button>
              ))}
            </div>
          </div>
        ) : (
          <p className="small muted">Log your score every month to see how it moves.</p>
        )}
      </section>

      <section className="sec">
        <div className="sec-h"><h2>What moves your score</h2></div>
        <div className="list">
          <Factor icon={CalendarClock} t="Payment history" s={st.total ? `${st.onTime} of ${st.total} bills paid on time in Nivo` : "Pay every bill by its due date"} lvl="High" color="var(--error)" />
          <Factor icon={CreditCard} t="Credit utilisation" s="Use less than 30% of your total limit" lvl="High" color="var(--error)" />
          <Factor icon={GaugeIcon} t="Credit age" s="Keep your oldest cards open" lvl="Medium" color="var(--gold)" />
          <Factor icon={Search} t="Hard enquiries" s="Apply for new credit only when you need it" lvl="Low" color="var(--success)" />
        </div>
      </section>
      <p className="tiny foot">Nivo doesn't fetch your score. Check it free in your bank app or on a bureau's website, then log it here.</p>
    </>
  );
}
