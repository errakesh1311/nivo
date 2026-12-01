import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../src/lib/core.js";
import { demoState } from "../src/lib/demo.js";

const D = (y, m, d) => new Date(y, m - 1, d);
const k = L.key;
const card = (o) => ({ id: "c1", bank: "HDFC Bank", name: "Millennia", l4: "1234", net: "Visa", color: "midnight", due: 5, rem: 3, createdAt: "2026-01-01", ...o });
const pay = (o) => ({ id: "p1", cardId: "c1", due: "2026-12-05", amount: 1000, date: "2026-12-01", ts: "2026-12-01T10:00:00.000Z", method: "upi", test: true, ref: "TEST-1234", ...o });

test("upcoming due date incl. month-end clamping", () => {
  const c = card({ due: 5 });
  assert.equal(k(L.upcoming(c, D(2026, 12, 1))), "2026-12-05");
  assert.equal(k(L.upcoming(c, D(2026, 12, 5))), "2026-12-05");
  assert.equal(k(L.upcoming(c, D(2026, 12, 6))), "2027-01-05");
  const c31 = card({ due: 31 });
  assert.equal(k(L.upcoming(c31, D(2027, 2, 10))), "2027-02-28");
  assert.equal(k(L.upcoming(c31, D(2028, 2, 10))), "2028-02-29");
  assert.equal(k(L.upcoming(c31, D(2027, 5, 1))), "2027-05-31");
  assert.equal(k(L.nextDue(c31, D(2027, 2, 28))), "2027-03-31");
  assert.equal(k(L.prevDue(c31, D(2027, 3, 31))), "2027-02-28");
});

test("reminder dates, RRULEs and calendar file", () => {
  const c = card({ due: 5, rem: 3 });
  assert.equal(k(L.remDate(c, D(2026, 12, 1))), "2026-12-02");
  assert.equal(k(L.remDate(c, D(2026, 12, 3))), "2027-01-02");
  assert.equal(L.rrule({ due: 5, rem: 3 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=2");
  assert.equal(L.rrule({ due: 3, rem: 3 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1");
  assert.equal(L.rrule({ due: 31, rem: 1 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1");
  assert.equal(new URL(L.gcalUrl(c, D(2026, 12, 1))).searchParams.get("dates"), "20261202/20261203");
  const ics = L.icsFile([card({ due: 31, name: "A very long card name, with commas; and semicolons" })], D(2026, 12, 1), new Date("2026-12-01T10:00:00Z"));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/);
  assert.match(ics, /TRIGGER:-P3D/);
  assert.ok(ics.split("\r\n").every((l) => l.length <= 75), "lines folded");
});

test("bills: paid, owed, overdue, ask", () => {
  const c = card({ due: 5, createdAt: "2026-10-01" });
  const t = D(2026, 12, 8);
  const bills = { c1: { "2026-12-05": { amount: 20000, minDue: 1000, paid: 5000, paidOn: "2026-12-04", full: false } } };
  const s = L.cardStatus(c, bills, t);
  assert.equal(k(s.u), "2027-01-05");
  assert.equal(s.overdue.owed, 15000);
  assert.equal(k(L.payTarget(s).due), "2026-12-05");
  assert.equal(L.dueNow(s), 15000); // January bill not known yet, overdue part still counts
  assert.equal(k(L.cardStatus(c, {}, t).ask), "2026-12-05");
  assert.equal(L.cardStatus(c, {}, D(2026, 12, 20)).ask, null);
  assert.equal(L.cardStatus(card({ createdAt: "2026-12-07" }), {}, t).ask, null);
  assert.ok(L.isPaid({ amount: 100, paid: 100 }));
  assert.ok(L.isPaid({ amount: null, paid: 0, full: true }));
  assert.ok(!L.isPaid({ amount: 100, paid: 50 }));
});

test("total due across cards", () => {
  const t = D(2026, 12, 1);
  const a = card({ id: "a", due: 4 }), b = card({ id: "b", due: 10 }), c = card({ id: "c", due: 20 }), p = card({ id: "p", due: 6 });
  const bills = {
    a: { "2026-12-04": { amount: 18450, minDue: 920, paid: 450, paidOn: "2026-11-30" } },
    b: { "2026-12-10": { amount: 12640, paid: 0 } },
    p: { "2026-12-06": { amount: 500, paid: 500, paidOn: "2026-12-01" } },
  };
  const tot = L.totals(L.duesList([a, b, c, p], bills, t));
  assert.equal(tot.amount, 18000 + 12640);
  assert.equal(tot.cards, 2);
  assert.equal(tot.missing, 1); // card c has no bill amount yet
  assert.equal(k(tot.next), "2026-12-04");
});

test("coins: 1 per rupee on time, none when late, balance never negative", () => {
  assert.equal(L.coinsFor(pay({ amount: 18450.4 })), 18450);
  assert.equal(L.coinsFor(pay({ date: "2026-12-05" })), 1000); // on the due date still counts
  assert.equal(L.coinsFor(pay({ date: "2026-12-06" })), 0);
  const log = [{ pts: -1000 }, { pts: 2500 }, { pts: 120 }];
  assert.equal(L.coinBalance([pay()], log), 1000 - 1000 + 2500 + 120);
  assert.equal(L.coinBalance([], [{ pts: -1000 }]), 0);
  assert.equal(L.lifetime([pay()], log), 1000 + 2500 + 120);
});

test("tiers", () => {
  assert.equal(L.tierOf(0).id, "member");
  assert.equal(L.tierOf(24999).toNext, 1);
  const s = L.tierOf(66820);
  assert.equal(s.id, "silver");
  assert.equal(s.next.id, "gold");
  assert.equal(s.toNext, 100000 - 66820);
  assert.ok(s.progress > 0.5 && s.progress < 0.6);
  assert.equal(L.tierOf(900000).id, "black");
  assert.equal(L.tierOf(900000).progress, 1);
});

test("deleting a payment rebuilds the bill", () => {
  const bill = { amount: 5000, minDue: 250, paid: 5000, paidOn: "2026-12-03", full: false };
  assert.deepEqual(L.billWithout(bill, [pay({ amount: 2000, date: "2026-12-01" })]), { ...bill, paid: 2000, paidOn: "2026-12-01" });
  assert.deepEqual(L.billWithout({ ...bill, full: true }, []), { ...bill, paid: 0, paidOn: null, full: false });
});

test("streak and on-time stats come from bills", () => {
  const c = card({ createdAt: "2026-01-01" });
  const bills = { c1: {
    "2026-09-05": { amount: 12000, paid: 12000, paidOn: "2026-09-04" },
    "2026-10-05": { amount: 800, paid: 800, paidOn: "2026-10-06" },
    "2026-11-05": { amount: 25000, paid: 25000, paidOn: "2026-11-01" },
    "2026-12-05": { amount: 5000, paid: 0, paidOn: null },
  } };
  assert.equal(L.streak([c], bills, D(2026, 12, 1)), 1);
  assert.equal(L.streak([c], bills, D(2026, 12, 6)), 0);
  assert.deepEqual(L.onTimeStats([c], bills, D(2026, 12, 1)), { onTime: 2, total: 3 });
  assert.deepEqual(L.onTimeStats([c], bills, D(2026, 12, 6)), { onTime: 2, total: 4 });
});

test("weighted picks, scratch prizes and the jackpot wheel", () => {
  const items = [[0, 30], [200, 20], [10000, 50]];
  assert.equal(L.pickWeighted(items, 0), 0);
  assert.equal(L.pickWeighted(items, 0.299), 0);
  assert.equal(L.pickWeighted(items, 0.3), 200);
  assert.equal(L.pickWeighted(items, 0.999999), 10000);
  assert.equal(L.pickWeighted(items, 1), 10000);
  for (let i = 0; i < 200; i++) assert.ok(L.SCRATCH_PRIZES.some(([v]) => v === L.pickWeighted(L.SCRATCH_PRIZES, i / 200)));
  // the jackpot pays back less than it costs on average
  const ev = L.JACKPOT.odds.reduce((s, [v, w]) => s + v * w, 0) / L.JACKPOT.odds.reduce((s, [, w]) => s + w, 0);
  assert.ok(ev < L.JACKPOT.cost);
  // every prize has a slot, and a no-win can land on either of its two slots
  for (const [v] of L.JACKPOT.odds) assert.equal(L.JACKPOT.slots[L.slotFor(v, 0.5)], v);
  assert.deepEqual([L.slotFor(0, 0), L.slotFor(0, 0.99)], [0, 4]);
  // the chosen slot's centre ends up under the pointer
  for (let i = 0; i < 8; i++) {
    for (const from of [0, 137, 2165]) {
      const r = L.spinTo(from, i, 8, 5, 7);
      assert.ok(r - from >= 5 * 360, "spins forward at least 5 turns");
      assert.equal(Math.round(((i * 45 + 22.5 + r) % 360 + 360) % 360), 7);
    }
  }
});

test("cleanState rejects junk and full card numbers", () => {
  const dirty = {
    cards: [
      { id: "x1", l4: "12345678", due: 5 },
      { id: "x2", l4: "12a4", due: 5 },
      { id: "x3", l4: "4321", due: 0 },
      null, "x",
      { id: "ok", l4: "9876", due: "7", rem: 99, net: "RuPay", color: "nope", limit: "50000", rates: { base: 2 }, stmt: 4, bank: "<b>x</b>" },
      { id: "ok", l4: "1111", due: 3 },
    ],
    bills: { ok: { "2026-12-07": { amount: "100", paid: 100, paidOn: "2026-12-01" }, bad: { amount: 1 } }, ghost: { "2026-12-07": {} } },
    payments: [
      pay({ id: "p1", cardId: "ok", due: "2026-12-07", amount: 100, method: "weird", ref: "<script>" }),
      pay({ id: "p1", cardId: "ok" }), // duplicate id
      pay({ id: "p2", cardId: "ghost" }),
      pay({ id: "p3", cardId: "ok", amount: -5 }),
    ],
    scratch: [{ id: "s1", paymentId: "p1", date: "2026-12-01", prize: 50, done: false }, { id: "s2", paymentId: "gone", date: "2026-12-01", prize: 50, done: false }],
    coinLog: [{ id: "l1", date: "2026-12-01", pts: -1000, kind: "spin" }, { id: "l2", date: "2026-12-01", pts: 5, kind: "free money" }],
    scores: [{ id: "a", date: "2026-11-01", score: 780 }, { id: "b", date: "2026-11-01", score: 1200 }],
  };
  const s = L.cleanState(dirty);
  assert.equal(s.cards.length, 1);
  assert.deepEqual(s.cards[0], { id: "ok", bank: "<b>x</b>", name: "", l4: "9876", net: "RuPay", color: "midnight", due: 7, rem: 3, createdAt: "", demo: false });
  assert.deepEqual(Object.keys(s.bills.ok), ["2026-12-07"]);
  assert.equal(s.bills.ghost, undefined);
  assert.deepEqual(s.payments.map((p) => [p.id, p.method, p.ref]), [["p1", "bank", ""]]);
  assert.deepEqual(s.scratch.map((x) => x.id), ["s1"]);
  assert.deepEqual(s.coinLog.map((x) => x.id), ["l1"]);
  assert.deepEqual(s.scores.map((x) => x.score), [780]);
  assert.deepEqual(L.cleanState(null), { cards: [], bills: {}, payments: [], scratch: [], coinLog: [], scores: [] });
  assert.ok(L.looksLikePan("4111 1111 1111 1111"));
  assert.ok(!L.looksLikePan("Millennia 2"));
});

test("older saves get their payments rebuilt from bills", () => {
  const old = {
    cards: [card({ id: "c1" })],
    bills: { c1: {
      "2026-11-05": { amount: 9000, paid: 9000, paidOn: "2026-11-02" },
      "2026-12-05": { amount: 4000, paid: 0, paidOn: null },
      "2026-10-05": { amount: null, paid: 0, paidOn: "2026-10-01", full: true },
    } },
    spends: [{ id: "s", cardId: "c1", amount: 10, date: "2026-11-01" }],
  };
  const s = L.cleanState(old);
  assert.equal(s.payments.length, 1);
  assert.deepEqual([s.payments[0].due, s.payments[0].amount, s.payments[0].date, s.payments[0].method], ["2026-11-05", 9000, "2026-11-02", "bank"]);
  assert.equal(L.coinBalance(s.payments, s.coinLog), 9000);
  assert.equal(s.spends, undefined);
});

test("reminder snapshot skips paid and sample cards", () => {
  const t = D(2026, 12, 1);
  const a = card({ id: "a", due: 4 }), b = card({ id: "b", due: 10, demo: true }), c = card({ id: "c", due: 6 });
  const bills = { c: { "2026-12-06": { amount: 100, paid: 100, paidOn: "2026-12-01" } } };
  const snap = L.reminderSnapshot([a, b, c], bills, t);
  assert.deepEqual(snap.map((x) => x.id), ["a:2026-12-04"]);
  assert.equal(snap[0].from, "2026-12-01");
});

test("sample data: dues spread, coins and a clean round trip", () => {
  for (let i = 0; i < 731; i++) {
    const t = L.addD(D(2027, 1, 1), i);
    for (const n of [2, 9, 23]) {
      const due = L.addD(t, n).getDate();
      assert.equal(L.diff(t, L.upcoming({ due }, t)), n, `day ${k(t)} +${n}`);
    }
  }
  const t = D(2026, 12, 2);
  const d = demoState(t);
  const tot = L.totals(L.duesList(d.cards, d.bills, t));
  assert.deepEqual([tot.amount, tot.cards, tot.missing], [18450 + 12640, 2, 1]);
  assert.equal(L.coinBalance(d.payments, d.coinLog), 66770 + 50);
  assert.equal(L.tierOf(L.lifetime(d.payments, d.coinLog)).id, "silver");
  assert.deepEqual(L.cleanState(JSON.parse(JSON.stringify(d))), d);
});

test("phone reminder plan for the Android app", () => {
  const t = D(2026, 12, 1), now = new Date(2026, 11, 1, 12, 0);
  const a = card({ id: "a", due: 4, rem: 3 }), s = card({ id: "s", due: 6, demo: true });
  const bills = { a: { "2026-12-04": { amount: 18450, paid: 0 }, "2027-01-04": { amount: 900, paid: 900, paidOn: "2026-12-20" } } };
  const plan = L.reminderPlan([a, s], bills, t, now);
  // Dec 1 10:00 already passed; Dec 4 09:00, then the paid January cycle is skipped, then Feb (Feb 1 10:00, Feb 4 09:00)
  assert.deepEqual(plan.map((x) => [x.title, x.at.getMonth() + 1, x.at.getDate(), x.at.getHours()]), [
    ["Bill due today", 12, 4, 9],
    ["Bill due in 3 days", 2, 1, 10],
    ["Bill due today", 2, 4, 9],
  ]);
  assert.match(plan[0].body, /₹18,450/);
  assert.ok(plan.every((x) => Number.isInteger(x.id) && x.id > 0 && x.id < 2 ** 31));
  assert.equal(new Set(plan.map((x) => x.id)).size, plan.length);
  // an overdue bill gets a nudge tomorrow morning
  const late = L.reminderPlan([a], { a: { "2026-12-04": { amount: 500, paid: 0 } } }, D(2026, 12, 6), new Date(2026, 11, 6, 8));
  assert.equal(late[0].title, "Bill overdue");
  assert.deepEqual([late[0].at.getDate(), late[0].at.getHours()], [7, 10]);
});
