import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../src/lib/core.js";

const D = (y, m, d) => new Date(y, m - 1, d);
const k = L.key;
const card = (o) => ({ id: "c1", bank: "HDFC Bank", name: "Millennia", l4: "1234", net: "Visa", upi: false, due: 5, stmt: 14, rem: 3, limit: 100000, rates: { base: 1 }, createdAt: "2026-01-01", ...o });

test("upcoming due date incl. month-end clamping", () => {
  const c = card({ due: 5 });
  assert.equal(k(L.upcoming(c, D(2026, 12, 1))), "2026-12-05");
  assert.equal(k(L.upcoming(c, D(2026, 12, 5))), "2026-12-05");
  assert.equal(k(L.upcoming(c, D(2026, 12, 6))), "2027-01-05");
  const c31 = card({ due: 31 });
  assert.equal(k(L.upcoming(c31, D(2027, 2, 10))), "2027-02-28");
  assert.equal(k(L.upcoming(c31, D(2028, 2, 10))), "2028-02-29");
  assert.equal(k(L.upcoming(c31, D(2027, 4, 30))), "2027-04-30");
  assert.equal(k(L.upcoming(c31, D(2027, 5, 1))), "2027-05-31");
  // the month after a clamped due goes back to the 31st
  assert.equal(k(L.nextDue(c31, D(2027, 2, 28))), "2027-03-31");
  assert.equal(k(L.prevDue(c31, D(2027, 3, 31))), "2027-02-28");
});

test("statement maths and interest-free days", () => {
  const c = card({ due: 4, stmt: 14 });
  assert.equal(L.freeDays(c, D(2026, 12, 1)), 34);
  assert.equal(L.freeDays(c, D(2026, 12, 14)), 21);
  assert.equal(L.freeDays(c, D(2026, 12, 15)), 51);
  assert.equal(k(L.stmtFor(c, D(2026, 12, 4))), "2026-11-14");
  const c2 = card({ due: 24, stmt: 6 });
  assert.equal(L.freeDays(c2, D(2026, 12, 1)), 23);
  assert.equal(k(L.stmtFor(c2, D(2026, 12, 24))), "2026-12-06");
  assert.equal(k(L.lastStmt(c2, D(2026, 12, 1))), "2026-11-06");
  assert.equal(L.freeDays(card({ stmt: null }), D(2026, 12, 1)), null);
});

test("bill generated or not yet", () => {
  const c2 = card({ due: 24, stmt: 6 });
  assert.equal(L.cardStatus(c2, {}, D(2026, 12, 1)).generated, false); // Dec 6 statement not out yet
  assert.equal(L.cardStatus(c2, {}, D(2026, 12, 7)).generated, true);
  assert.equal(L.cardStatus(card({ stmt: null }), {}, D(2026, 12, 1)).generated, true);
});

test("reminder dates and RRULEs", () => {
  const c = card({ due: 5, rem: 3 });
  assert.equal(k(L.remDate(c, D(2026, 12, 1))), "2026-12-02");
  assert.equal(k(L.remDate(c, D(2026, 12, 3))), "2027-01-02");
  assert.equal(L.rrule({ due: 5, rem: 3 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=2");
  assert.equal(L.rrule({ due: 3, rem: 3 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1");
  assert.equal(L.rrule({ due: 2, rem: 3 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=-2");
  assert.equal(L.rrule({ due: 31, rem: 1 }), "RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1");
  const g = new URL(L.gcalUrl(c, D(2026, 12, 1)));
  assert.equal(g.searchParams.get("dates"), "20261202/20261203");
});

test("ics file is valid-looking and folded", () => {
  const ics = L.icsFile([card({ due: 31, name: "A very long card name, with commas; and semicolons" })], D(2026, 12, 1), new Date("2026-12-01T10:00:00Z"));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/);
  assert.match(ics, /RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1/);
  assert.match(ics, /TRIGGER:-P3D/);
  assert.ok(ics.split("\r\n").every((l) => l.length <= 75), "lines folded");
  assert.match(ics, /\\,/);
});

test("bills: paid, owed, overdue, ask", () => {
  const c = card({ due: 5, createdAt: "2026-10-01" });
  const t = D(2026, 12, 8); // Dec 5 due passed
  const bills = { c1: { "2026-12-05": { amount: 20000, minDue: 1000, paid: 5000, paidOn: "2026-12-04", full: false } } };
  const s = L.cardStatus(c, bills, t);
  assert.equal(k(s.u), "2027-01-05");
  assert.equal(s.overdue.owed, 15000);
  assert.equal(L.cardStatus(c, {}, t).ask && k(L.cardStatus(c, {}, t).ask), "2026-12-05");
  assert.equal(L.cardStatus(c, {}, D(2026, 12, 20)).ask, null); // more than 5 days later
  assert.equal(L.cardStatus(card({ createdAt: "2026-12-07" }), {}, t).ask, null); // card added after that due
  assert.ok(L.isPaid({ amount: 100, paid: 100 }));
  assert.ok(L.isPaid({ amount: null, paid: 0, full: true }));
  assert.ok(!L.isPaid({ amount: 100, paid: 50 }));
});

test("spends: unbilled, billed estimate, utilization, rewards", () => {
  const c = card({ due: 4, stmt: 14, limit: 50000, rates: { base: 1, online: 5 } });
  const spends = [
    { id: "a", cardId: "c1", amount: 3000, cat: "online", date: "2026-11-10" }, // on Nov 14 statement -> due Dec 4
    { id: "b", cardId: "c1", amount: 2000, cat: "dining", date: "2026-11-20" }, // unbilled on Dec 1
    { id: "c", cardId: "c2", amount: 9999, cat: "dining", date: "2026-11-20" },
  ];
  const t = D(2026, 12, 1);
  assert.equal(L.unbilled(c, spends, t), 2000);
  assert.equal(L.billedEstimate(c, spends, D(2026, 12, 4)), 3000);
  assert.equal(L.outstanding(c, {}, spends, t), 5000); // estimate + unbilled
  assert.equal(L.outstanding(c, { c1: { "2026-12-04": { amount: 3500, paid: 0 } } }, spends, t), 5500);
  assert.equal(L.outstanding(c, { c1: { "2026-12-04": { amount: 3500, paid: 3500, paidOn: "2026-12-01" } } }, spends, t), 2000);
  assert.equal(L.utilization(c, {}, spends, t), 0.1);
  assert.equal(L.rewardOf(spends[0], c), 150);
  assert.equal(L.rewardOf(spends[1], c), 20);
});

test("best card ranking", () => {
  const t = D(2026, 12, 1);
  const a = card({ id: "a", name: "Shopper", rates: { base: 1, online: 5 }, stmt: 14, due: 4 });
  const b = card({ id: "b", name: "Traveller", rates: { base: 1.25, travel: 4 }, stmt: 22, due: 12 });
  const r = card({ id: "r", name: "Daily", net: "RuPay", upi: true, rates: { base: 1, upi: 1.5 }, stmt: 7, due: 25 });
  assert.deepEqual(L.rank([a, b, r], "online", 5000, t).map((x) => x.c.name), ["Shopper", "Traveller", "Daily"]);
  assert.deepEqual(L.rank([a, b, r], "upi", 1000, t).map((x) => x.c.name), ["Daily"]);
  const other = L.rank([a, b, r], "other", 1000, t);
  assert.deepEqual(other.map((x) => x.c.name), ["Traveller", "Shopper", "Daily"]); // tie broken by interest-free days
});

test("coins and streak are derived from bills", () => {
  const c = card({ createdAt: "2026-01-01" });
  const bills = { c1: {
    "2026-09-05": { amount: 12000, paid: 12000, paidOn: "2026-09-04" },
    "2026-10-05": { amount: 800, paid: 800, paidOn: "2026-10-06" }, // late
    "2026-11-05": { amount: 25000, paid: 25000, paidOn: "2026-11-01" },
    "2026-12-05": { amount: 5000, paid: 0, paidOn: null },
  } };
  assert.equal(L.coinTotal([c], bills), 120 + 250);
  assert.equal(L.streak([c], bills, D(2026, 12, 1)), 1); // Nov on time, Oct late breaks
  assert.equal(L.streak([c], bills, D(2026, 12, 6)), 0); // Dec now overdue
});

test("month helpers", () => {
  assert.deepEqual(L.lastMonths(D(2026, 2, 15), 3), ["2025-12", "2026-01", "2026-02"]);
  const list = [{ cat: "online", amount: 10 }, { cat: "dining", amount: 30 }, { cat: "online", amount: 5 }];
  assert.deepEqual(L.byCat(list).map((x) => [x.id, x.total]), [["dining", 30], ["online", 15]]);
});

test("cleanState rejects junk and full card numbers", () => {
  const dirty = {
    cards: [
      { id: "x1", l4: "12345678", due: 5 },
      { id: "x2", l4: "12a4", due: 5 },
      { id: "x3", l4: "4321", due: 0 },
      null, "x",
      { id: "ok", l4: "9876", due: "7", stmt: "40", rem: 99, net: "RuPay", upi: true, color: "nope", limit: "50000", rates: { base: "2", online: "abc", fuel: -1, travel: 150, upi: "3" }, bank: "<b>x</b>" },
      { id: "ok", l4: "1111", due: 3 },
    ],
    bills: { ok: { "2026-12-07": { amount: "100", paid: 100, paidOn: "2026-12-01" }, bad: { amount: 1 } }, ghost: { "2026-12-07": {} } },
    spends: [{ id: "s1", cardId: "ok", amount: 10, cat: "weird", date: "2026-12-01" }, { id: "s2", cardId: "ghost", amount: 10, cat: "online", date: "2026-12-01" }, { id: "s3", cardId: "ok", amount: -5, cat: "online", date: "2026-12-01" }],
    scores: [{ id: "a", date: "2026-11-01", score: 780 }, { id: "b", date: "2026-11-01", score: 1200 }],
  };
  const s = L.cleanState(dirty);
  assert.equal(s.cards.length, 1);
  const c = s.cards[0];
  assert.deepEqual([c.l4, c.due, c.stmt, c.rem, c.net, c.upi, c.color, c.limit], ["9876", 7, null, 3, "RuPay", true, "indigo", 50000]);
  assert.deepEqual(c.rates, { base: 2, upi: 3 });
  assert.equal(c.bank, "<b>x</b>"); // kept as text; UI renders text, never HTML
  assert.deepEqual(Object.keys(s.bills.ok), ["2026-12-07"]);
  assert.equal(s.bills.ghost, undefined);
  assert.deepEqual(s.spends.map((x) => [x.id, x.cat]), [["s1", "other"]]);
  assert.deepEqual(s.scores.map((x) => x.score), [780]);
  assert.deepEqual(L.cleanState(null), { cards: [], bills: {}, spends: [], scores: [] });
  assert.ok(L.looksLikePan("4111 1111 1111 1111"));
  assert.ok(!L.looksLikePan("Millennia 2"));
});

test("reminder snapshot skips paid and demo cards", () => {
  const t = D(2026, 12, 1);
  const a = card({ id: "a", due: 4 }), b = card({ id: "b", due: 10, demo: true }), c = card({ id: "c", due: 6 });
  const bills = { c: { "2026-12-06": { amount: 100, paid: 100, paidOn: "2026-12-01" } } };
  const snap = L.reminderSnapshot([a, b, c], bills, t);
  assert.deepEqual(snap.map((x) => x.id), ["a:2026-12-04"]);
  assert.equal(snap[0].from, "2026-12-01");
});

test("sample due spread holds on every day for two years", () => {
  for (let i = 0; i < 731; i++) {
    const t = L.addD(D(2027, 1, 1), i);
    for (const n of [2, 9, 23]) {
      const due = L.addD(t, n).getDate();
      assert.equal(L.diff(t, L.upcoming({ due }, t)), n, `day ${k(t)} +${n}`);
    }
  }
});
