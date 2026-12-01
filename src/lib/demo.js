import { addD, addM, key, prevDue, today, upcoming } from "./core.js";

// Sample data, built relative to today so the app always looks mid-use. Every item carries demo: true.
export function demoState(t = today()) {
  const dueIn = (n) => addD(t, n).getDate();
  const stmtDay = (due) => (due > 18 ? due - 18 : due + 10);
  const created = key(addM(t, -4, 1));
  const mk = (id, name, l4, net, upi, color, limit, n, rates) => ({
    id, bank: "Sample Bank", name, l4, net, upi, color, limit, due: dueIn(n), stmt: stmtDay(dueIn(n)), rem: 3, rates, createdAt: created, demo: true,
  });
  const cards = [
    mk("demoA", "Shopper", "4821", "Visa", false, "indigo", 150000, 2, { base: 1, online: 5, dining: 1.5 }),
    mk("demoB", "Traveller", "7730", "Mastercard", false, "midnight", 300000, 9, { base: 1.25, travel: 4, dining: 2.5, fuel: 0 }),
    mk("demoC", "Daily RuPay", "0619", "RuPay", true, "mint", 75000, 23, { base: 1, upi: 1.5, grocery: 2, bills: 2, fuel: 1 }),
  ];
  const [A, B, C] = cards;

  const rows = [
    [1, A, "online", 2499, "Amazon"], [2, C, "upi", 180, "Snacks"], [3, B, "dining", 1840, "Dinner out"], [4, C, "grocery", 1265, "BigBasket"],
    [5, A, "dining", 640, "Swiggy"], [6, C, "bills", 599, "Mobile recharge"], [8, B, "fuel", 2000, "Petrol"], [9, A, "online", 1299, "Myntra"],
    [11, B, "travel", 6850, "Flight"], [12, C, "upi", 420, "Local store"], [14, A, "dining", 780, "Zomato"], [16, C, "grocery", 2140, "Groceries"],
    [18, B, "dining", 1320, "Cafe"], [20, A, "online", 3599, "Electronics"], [22, C, "bills", 1180, "Electricity bill"], [25, B, "travel", 2400, "Hotel"],
    [27, C, "upi", 260, "Auto ride"], [30, A, "online", 899, "Books"], [33, B, "fuel", 1800, "Petrol"], [36, C, "grocery", 1890, "Groceries"],
    [40, A, "dining", 1150, "Dinner"], [44, B, "travel", 4200, "Train and cab"], [48, C, "bills", 450, "DTH"], [52, A, "online", 5499, "Shoes"],
    [57, C, "upi", 150, "Parking"], [60, B, "dining", 2200, "Party"], [75, A, "online", 1899, "Gift"], [90, B, "travel", 5200, "Bus tickets"],
    [105, C, "grocery", 1640, "Groceries"], [120, A, "dining", 920, "Lunch"],
  ];
  const spends = rows.map(([ago, c, cat, amount, note], i) => ({ id: `demoS${i}`, cardId: c.id, amount, cat, date: key(addD(t, -ago)), note, demo: true }));

  const bills = {};
  const past = { demoA: [15200, 9870], demoB: [21400, 8800], demoC: [6400, 5100] };
  for (const c of cards) {
    const u = upcoming(c, t);
    const p1 = prevDue(c, u), p2 = prevDue(c, p1);
    bills[c.id] = {
      [key(p2)]: { amount: past[c.id][1], minDue: null, paid: past[c.id][1], paidOn: key(addD(p2, -3)), full: false },
      [key(p1)]: { amount: past[c.id][0], minDue: null, paid: past[c.id][0], paidOn: key(addD(p1, -2)), full: false },
    };
  }
  bills.demoA[key(upcoming(A, t))] = { amount: 18450, minDue: 920, paid: 0, paidOn: null, full: false };
  bills.demoB[key(upcoming(B, t))] = { amount: 12640, minDue: 640, paid: 0, paidOn: null, full: false };

  const scores = [[95, 742], [62, 751], [30, 763]].map(([ago, score], i) => ({ id: `demoK${i}`, date: key(addD(t, -ago)), score, bureau: "CIBIL", demo: true }));
  return { cards, bills, spends, scores };
}
