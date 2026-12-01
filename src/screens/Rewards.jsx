import { useState } from "react";
import { ChevronRight, Dices, ScrollText, Ticket } from "lucide-react";
import { APP } from "../config.js";
import { JACKPOT, coinHistory, parseKey, pickWeighted, slotFor, spinTo, sum } from "../lib/core.js";
import { fmtS, n0 } from "../lib/format.js";
import { useCount, useData } from "../hooks.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Wheel } from "../ui/charts.jsx";
import { Back, CoinIcon } from "../ui/kit.jsx";

const TOTAL_W = sum(JACKPOT.odds, (o) => o[1]);
const TOP = Math.max(...JACKPOT.slots);

export function Rewards() {
  const d = useData();
  const { open, push } = useNav.getState();
  const coins = useCount(d.balance, 1000);
  const hist = coinHistory(d.payments, d.coinLog, d.cards).slice(0, 30);
  const scratch = [...d.scratch].sort((a, b) => (a.done - b.done) || (a.date < b.date ? 1 : -1)).slice(0, 6);
  const tier = d.tier;
  return (
    <>
      <div className="top">
        <div>
          <div className="eyebrow">Rewards</div>
          <h1 style={{ marginTop: 8 }}>{APP.coins}</h1>
        </div>
      </div>

      <div className="coinhero">
        <div className="big-coin"><CoinIcon size={128} /></div>
        <div className="eyebrow">Balance</div>
        <div className="display num">{n0(coins)}</div>
        <div className="row" style={{ marginTop: 14, gap: 10, flexWrap: "wrap" }}>
          <span className="pill gold">{tier.id === "member" ? "Member" : `${tier.label} member`}</span>
          <span className="tiny">{tier.next ? `${n0(tier.toNext)} coins to ${tier.next.label}` : "You're at the top tier"}</span>
        </div>
        <div className="progress"><i style={{ width: `${Math.max(2, tier.progress * 100)}%` }} /></div>
      </div>

      <section className="sec">
        <button className="jackpot-tile" onClick={() => push("jackpot")}>
          <div style={{ width: 78, flex: "none" }}><Wheel /></div>
          <div className="grow">
            <div className="eyebrow gold">Jackpot</div>
            <div className="t" style={{ marginTop: 4 }}>Spin to win up to {n0(TOP)} coins</div>
            <div className="tiny" style={{ marginTop: 4 }}>{n0(JACKPOT.cost)} coins a spin</div>
          </div>
          <ChevronRight size={20} />
        </button>
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Scratch cards</h2>
          {d.unscratched.length > 0 && <span className="pill gold">{d.unscratched.length} new</span>}
        </div>
        {scratch.length ? (
          <div className="sgrid">
            {scratch.map((x) =>
              x.done ? (
                <div key={x.id} className="scard done">
                  <span className="v num">+{n0(x.prize)}</span>
                  <span className="tiny">coins · {fmtS(parseKey(x.date))}</span>
                </div>
              ) : (
                <button key={x.id} className="scard" onClick={() => open("scratch", { id: x.id })} aria-label="Scratch card, tap to scratch">
                  <CoinIcon size={46} />
                  <b>Scratch</b>
                </button>
              ),
            )}
          </div>
        ) : (
          <p className="small muted">You get a scratch card with every bill payment of ₹100 or more.</p>
        )}
      </section>

      <section className="sec">
        <div className="sec-h"><h2>How to earn</h2></div>
        <div className="list">
          <div className="li">
            <span className="ic"><CoinIcon size={22} /></span>
            <div><div className="t">Pay bills on time</div><div className="s">1 coin for every ₹1 you pay by the due date</div></div>
          </div>
          <div className="li">
            <span className="ic"><Ticket size={19} /></span>
            <div><div className="t">Scratch cards</div><div className="s">One with every bill payment of ₹100 or more</div></div>
          </div>
          <div className="li">
            <span className="ic"><Dices size={19} /></span>
            <div><div className="t">Jackpot</div><div className="s">Spin with your coins for up to {n0(TOP)} more</div></div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="sec-h"><h2>Coin history</h2></div>
        {hist.length ? (
          <div className="list">
            {hist.map((h) => (
              <div key={h.id} className="li">
                <div className="grow">
                  <div className="t">{h.title}</div>
                  <div className="s">{h.sub ? `${h.sub} · ` : ""}{fmtS(new Date(h.ts))}</div>
                </div>
                <b className={"r num " + (h.pts > 0 ? "gold" : "muted")}>{h.pts > 0 ? "+" : h.pts < 0 ? "−" : ""}{n0(Math.abs(h.pts))}</b>
              </div>
            ))}
          </div>
        ) : (
          <div className="list">
            <div className="li"><span className="ic"><ScrollText size={19} /></span><div className="s">Pay your first bill on time to start earning.</div></div>
          </div>
        )}
      </section>
      <p className="tiny foot">Coins have no cash value yet. Partner rewards are coming soon.</p>
    </>
  );
}

export function Jackpot() {
  const d = useData();
  const spin = useStore((s) => s.spin);
  const celebrate = useNav((s) => s.celebrate);
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [held, setHeld] = useState(0);
  const shown = useCount(Math.max(0, d.balance - held), 600);
  const can = d.balance >= JACKPOT.cost && !busy;

  function go() {
    if (!can) return;
    const prize = pickWeighted(JACKPOT.odds, Math.random());
    const slot = slotFor(prize, Math.random());
    const jitter = (Math.random() - 0.5) * 28;
    setResult(null);
    setHeld(prize);
    spin(prize);
    setBusy(true);
    vibrate(12);
    setRot((r) => spinTo(r, slot, JACKPOT.slots.length, 5, jitter));
    const wait = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 300 : 4600;
    setTimeout(() => {
      setBusy(false);
      setHeld(0);
      setResult({ prize });
      vibrate(prize ? [10, 40, 20, 40, 30] : 30);
      if (prize) celebrate(prize, "Jackpot win!");
    }, wait);
  }

  return (
    <>
      <Back right={<span className="coinchip num"><CoinIcon size={22} /> {n0(shown)}</span>} />
      <div className="eyebrow gold" style={{ textAlign: "center" }}>Jackpot</div>
      <h1 className="serif" style={{ fontSize: 32, lineHeight: 1.1, textAlign: "center", marginTop: 10 }}>Spin to win up to {n0(TOP)} coins</h1>
      <div className="wheel-wrap">
        <svg className="wheel-pin" width="34" height="42" viewBox="0 0 34 42" aria-hidden="true">
          <path d="M17 40 L3 8 Q17 -2 31 8 Z" fill="#e9c46a" stroke="#09090b" strokeWidth="2" />
        </svg>
        <div className="rot" style={{ transform: `rotate(${rot}deg)` }}><Wheel /></div>
      </div>
      <div style={{ textAlign: "center", minHeight: 70, marginTop: 18 }} aria-live="polite">
        {result ? (
          result.prize ? (
            <div className="serif gold" style={{ fontSize: 30 }}>You won {n0(result.prize)} coins!</div>
          ) : (
            <>
              <div className="serif" style={{ fontSize: 26 }}>No win this time</div>
              <p className="small muted">Better luck on the next spin.</p>
            </>
          )
        ) : busy ? (
          <p className="muted">Spinning…</p>
        ) : (
          <p className="muted small">{n0(JACKPOT.cost)} coins per spin</p>
        )}
      </div>
      <button className="pop gold block" onClick={go} disabled={!can}>{busy ? "Spinning" : `Spin · ${n0(JACKPOT.cost)} coins`}</button>
      {d.balance < JACKPOT.cost && !busy && <p className="hint" style={{ textAlign: "center", marginTop: 12 }}>You need {n0(JACKPOT.cost)} coins to spin. Pay a bill on time to earn more.</p>}

      <section className="sec">
        <div className="sec-h"><h2>Odds per spin</h2></div>
        <div className="panel" style={{ padding: "6px 16px" }}>
          {JACKPOT.odds.map(([v, w]) => (
            <div key={v} className="kv"><span>{v ? `${n0(v)} coins` : "No win"}</span><b className="num">{Math.round((w / TOTAL_W) * 100)}%</b></div>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 10 }}>Prizes are {APP.coins} only, with no cash value. On average a spin pays back less than it costs.</p>
      </section>
    </>
  );
}
