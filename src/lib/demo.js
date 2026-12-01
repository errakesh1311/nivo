import { addD, addM, key, prevDue, today, upcoming } from "./core.js";

// Sample cards, built relative to today so the app always looks mid-use. Every item carries demo: true
// (payments are tied to the sample cards instead) and every payment is a test payment.
export function demoState(t = today()) {
  const dueIn = (n) => addD(t, n).getDate();
  const created = key(addM(t, -4, 1));
  const mk = (id, name, l4, net, color, n) => ({ id, bank: "Sample Bank", name, l4, net, color, due: dueIn(n), rem: 3, createdAt: created, demo: true });
  const cards = [
    mk("demoA", "Signature", "4821", "Visa", "midnight", 2),
    mk("demoB", "Travel Elite", "7730", "Mastercard", "sun", 9),
    mk("demoC", "Everyday", "0619", "RuPay", "mint", 23),
  ];

  const bills = {};
  const payments = [];
  const past = { demoA: [15200, 9870], demoB: [21400, 8800], demoC: [6400, 5100] };
  for (const c of cards) {
    const u = upcoming(c, t);
    const p1 = prevDue(c, u), p2 = prevDue(c, p1);
    bills[c.id] = {};
    [[p2, past[c.id][1], 3, "netbanking"], [p1, past[c.id][0], 2, "upi"]].forEach(([d, amount, early, method], i) => {
      const due = key(d), date = key(addD(d, -early));
      bills[c.id][due] = { amount, minDue: Math.round(amount * 0.05), paid: amount, paidOn: date, full: false };
      const tag = c.id.slice(-1) + i;
      payments.push({ id: `demoP${tag}`, cardId: c.id, due, amount, date, ts: `${date}T10:3${i}:00`, method, test: true, ref: `TEST-SAMPLE${tag}` });
    });
  }
  bills.demoA[key(upcoming(cards[0], t))] = { amount: 18450, minDue: 920, paid: 0, paidOn: null, full: false };
  bills.demoB[key(upcoming(cards[1], t))] = { amount: 12640, minDue: 640, paid: 0, paidOn: null, full: false };

  const last = payments.find((p) => p.id === "demoPA1");
  const scratch = [
    { id: "demoX0", paymentId: "demoPA1", date: last.date, prize: 250, done: false, demo: true },
    { id: "demoX1", paymentId: "demoPB1", date: payments.find((p) => p.id === "demoPB1").date, prize: 50, done: true, demo: true },
  ];
  const coinLog = [{ id: "demoL0", date: scratch[1].date, ts: `${scratch[1].date}T10:40:00`, pts: 50, kind: "scratch", note: "", demo: true }];

  const scores = [[95, 742], [62, 751], [30, 763]].map(([ago, score], i) => ({ id: `demoK${i}`, date: key(addD(t, -ago)), score, bureau: "CIBIL", demo: true }));
  return { cards, bills, payments, scratch, coinLog, scores };
}
