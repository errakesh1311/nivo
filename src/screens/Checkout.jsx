import { useState } from "react";
import { motion } from "framer-motion";
import { Building2, Check, ChevronRight, CreditCard, FlaskConical, Info, Landmark, Smartphone } from "lucide-react";
import { APP, SKINS } from "../config.js";
import { METHODS, isPaid, key, label, num, owed, parseKey, round2 } from "../lib/core.js";
import { fmtD, n0, rupee } from "../lib/format.js";
import { useCount, useData } from "../hooks.js";
import { useStore } from "../store.js";
import { useNav, vibrate } from "../nav.js";
import { Back, CoinIcon, Money } from "../ui/kit.jsx";

const ICON = { upi: Smartphone, card: CreditCard, netbanking: Building2, bank: Landmark };
const SUB = { upi: "Google Pay, PhonePe, Paytm or any UPI app", card: "Visa, Mastercard or RuPay debit card", netbanking: "All major banks" };

export function Skin({ card, w = 44, h = 28 }) {
  const [a, b] = SKINS[card.color] || SKINS.midnight;
  return <span aria-hidden="true" style={{ width: w, height: h, borderRadius: 5, flex: "none", background: `linear-gradient(135deg, ${a}, ${b})`, boxShadow: "inset 0 0 0 1px rgb(255 255 255 / .12)" }} />;
}

function Opt({ on, set, t, s, v, icon: I, disabled }) {
  return (
    <button type="button" className="opt" role="radio" aria-checked={!!on} disabled={disabled} onClick={set}>
      <i />
      {I && <I size={20} style={{ color: "var(--on-surface-variant)", flex: "none" }} />}
      <div className="grow">
        <div className="t">{t}</div>
        {s && <div className="s">{s}</div>}
      </div>
      {v && <div className="v num">{v}</div>}
    </button>
  );
}

function Done({ card, r, test, onDone }) {
  const open = useNav((s) => s.open);
  const scratch = useStore((s) => s.scratch.find((x) => x.id === r.scratch?.id));
  const coins = useCount(r.coins, 1200);
  const p = r.payment;
  return (
    <div className="screen">
      <div className="screen-body done-screen">
        <motion.div className="mark" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 12, stiffness: 220 }}>
          <Check size={42} strokeWidth={3} />
        </motion.div>
        <h1 className="num">{rupee(p.amount)}</h1>
        <p className="to">{test ? "Test payment successful" : "Payment recorded"} · {label(card)}</p>
        <div className="panel" style={{ marginTop: 24, padding: "6px 16px" }}>
          <div className="kv"><span>Reference</span><b className="num">{p.ref}</b></div>
          <div className="kv"><span>For bill due</span><b>{fmtD(parseKey(p.due))}</b></div>
          <div className="kv"><span>Paid with</span><b>{METHODS[p.method]}</b></div>
        </div>
        {test && <p className="hint" style={{ marginTop: 10 }}>Test payment: nothing was charged and no bank was paid.</p>}
        {r.coins > 0 ? (
          <div className="earned">
            <CoinIcon size={42} />
            <div>
              <b className="num">+{n0(coins)}</b>
              <span className="small muted">{APP.coins} for paying on time</span>
            </div>
          </div>
        ) : (
          <p className="hint" style={{ marginTop: 18 }}>Paid after the due date, so no coins this time.</p>
        )}
        {scratch && !scratch.done && (
          <button className="sbanner" onClick={() => open("scratch", { id: scratch.id })}>
            <CoinIcon size={34} />
            <div className="grow">
              <div className="t">You won a scratch card</div>
              <div className="s">Scratch it to reveal your bonus coins</div>
            </div>
            <ChevronRight size={20} />
          </button>
        )}
      </div>
      <div className="screen-foot">
        <button className="pop block" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}

export default function Checkout({ cardId, due }) {
  const d = useData();
  const recordPayment = useStore((s) => s.recordPayment);
  const pop = useNav((s) => s.pop);
  const c = d.cards.find((x) => x.id === cardId);
  const bill = c ? d.bills[c.id]?.[due] || null : null;
  const left = owed(bill);
  const known = left != null && left > 0;
  const minLeft = known && bill.minDue ? Math.min(left, Math.max(0, round2(bill.minDue - (bill.paid || 0)))) : 0;
  const test = !!c?.demo;
  const [mode, setMode] = useState(known ? "full" : "custom");
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState(test ? "upi" : "bank");
  const [stage, setStage] = useState("form");
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");

  if (!c) return <Back title="Card not found" sub="It may have been deleted." />;
  if (stage === "done" && result) return <Done card={c} r={result} test={test} onDone={pop} />;
  if (stage === "form" && bill && isPaid(bill) && !result) {
    return (
      <>
        <Back title="Already paid" sub={`The ${label(c)} bill due ${fmtD(parseKey(due))} is fully paid.`} />
        <button className="pop block" onClick={pop}>Back</button>
      </>
    );
  }

  const amount = mode === "full" ? left : mode === "min" ? minLeft : num(custom, 1, known ? left : 1e8);
  const onTime = key(d.t) <= due;
  const coins = amount && onTime ? Math.round(amount) : 0;

  function submit() {
    if (!amount) return setErr(known ? `Enter an amount from ₹1 to ${rupee(left)}.` : "Enter the amount you paid.");
    setErr("");
    const r = recordPayment({ cardId: c.id, due, amount, method, test });
    if (!r) return setErr("Couldn't record this payment. Try again.");
    setResult(r);
    vibrate(8);
    if (test) {
      setStage("processing");
      setTimeout(() => { setStage("done"); vibrate([10, 40, 20]); }, 1800);
    } else {
      setStage("done");
      vibrate([10, 40, 20]);
    }
  }

  return (
    <div className="screen">
      <div className="screen-body">
        <Back />
        <div className="eyebrow">Pay bill</div>
        <div className="row" style={{ margin: "14px 0 20px", gap: 14 }}>
          <Skin card={c} w={58} h={37} />
          <div className="grow">
            <div style={{ fontWeight: 500 }}>{label(c)}</div>
            <div className="tiny">{onTime ? "Due" : "Was due"} {fmtD(parseKey(due))}</div>
          </div>
        </div>

        {test ? (
          <div className="banner">
            <FlaskConical size={18} />
            <div><b>Test mode</b>This is a sample card, so no real money moves. Try the full payment flow.</div>
          </div>
        ) : (
          <div className="banner info">
            <Info size={18} />
            <div><b>Live payments coming soon</b>For now, pay this bill in your bank or UPI app, then confirm it here to earn coins.</div>
          </div>
        )}

        <section className="sec" style={{ marginTop: 26 }}>
          <div className="sec-h"><h2>Amount</h2></div>
          <div className="opts" role="radiogroup" aria-label="Amount">
            {known && <Opt on={mode === "full"} set={() => setMode("full")} t="Total due" s="Clears the bill, no interest" v={rupee(left)} />}
            {minLeft > 0 && minLeft < left && <Opt on={mode === "min"} set={() => setMode("min")} t="Minimum due" s="Interest is charged on the rest" v={rupee(minLeft)} />}
            <Opt on={mode === "custom"} set={() => setMode("custom")} t={known ? "Other amount" : "Amount"} s={known ? `Up to ${rupee(left)}` : "As on your statement or bank app"} />
          </div>
          {mode === "custom" && (
            <div style={{ marginTop: 12 }}>
              <Money id="p-amt" value={custom} onChange={setCustom} autoFocus label="Amount to pay" />
            </div>
          )}
        </section>

        <section className="sec">
          <div className="sec-h"><h2>{test ? "Pay with" : "How did you pay?"}</h2></div>
          <div className="opts" role="radiogroup" aria-label="Payment method">
            {test ? (
              ["upi", "card", "netbanking"].map((m) => <Opt key={m} on={method === m} set={() => setMethod(m)} icon={ICON[m]} t={METHODS[m]} s={SUB[m]} />)
            ) : (
              <>
                <Opt on set={() => setMethod("bank")} icon={Landmark} t="In my bank or UPI app" s="Confirm a payment you've already made" />
                {["upi", "card", "netbanking"].map((m) => <Opt key={m} disabled icon={ICON[m]} t={`${METHODS[m]} in ${APP.name}`} s="Live soon" />)}
              </>
            )}
          </div>
        </section>
        {!onTime && <p className="hint" style={{ marginTop: 14 }}>The due date has passed, so this payment won't earn coins.</p>}
        {err && <p className="err" role="alert" style={{ marginTop: 14 }}>{err}</p>}
      </div>

      <div className="screen-foot">
        <div>
          <div className="amt num">{rupee(amount || 0)}</div>
          <div className="tiny" style={{ color: coins ? "var(--gold)" : undefined }}>{coins ? `+${n0(coins)} coins` : onTime ? "1 coin for every ₹1" : "No coins after the due date"}</div>
        </div>
        <button className="pop" onClick={submit} disabled={!amount}>{test ? "Pay now" : "Confirm"}</button>
      </div>

      {stage === "processing" && (
        <div className="proc" role="status">
          <div className="spinner" />
          <div>
            <div className="serif" style={{ fontSize: 28 }}>Processing test payment</div>
            <p className="muted small" style={{ marginTop: 8 }}>No real money is moving.</p>
          </div>
        </div>
      )}
    </div>
  );
}
