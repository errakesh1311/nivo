import { test } from "node:test";
import assert from "node:assert/strict";
import { key } from "../src/lib/core.js";
import { bankOf, lastFour, matchSms, parseAll, parseSms } from "../src/lib/sms.js";

// Synthetic messages written in the formats Indian card issuers use. Not real customer data.
const at = new Date(2026, 10, 18, 10, 0).getTime();
const sms = (from, body, date = at) => ({ id: String(Math.random()), from, body, date });
const brief = (r) => r && { bank: r.bank, l4: r.l4, amount: r.amount, minDue: r.minDue, due: key(r.due) };

test("reads statement SMS from the main card issuers", () => {
  const cases = [
    [sms("VM-HDFCBK", "Statement for HDFC Bank Credit Card ending 1234 is sent to your email. Total Amt Due: Rs.12,345.67 Min Amt Due: Rs.620.00 Payment Due Date: 05-12-2026."),
      { bank: "HDFC Bank", l4: "1234", amount: 12345.67, minDue: 620, due: "2026-12-05" }],
    [sms("AD-ICICIT-S", "ICICI Bank Credit Card XX4321 Statement is sent to ab***@gmail.com. Total amount of Rs 8,210.00 or minimum amount of Rs 410.00 is due by 07-Dec-26."),
      { bank: "ICICI Bank", l4: "4321", amount: 8210, minDue: 410, due: "2026-12-07" }],
    [sms("CP-SBICRD", "E-statement of SBI Credit Card ending 5678 dated 15/11/2026 has been mailed. Total Amt Due Rs 23456.5; Min Amt Due Rs 1173; Payable by 05/12/2026."),
      { bank: "SBI Card", l4: "5678", amount: 23456.5, minDue: 1173, due: "2026-12-05" }],
    [sms("JD-AXISBK", "Statement for your Axis Bank Credit Card no. XX9012 has been generated. Total Amount Due: INR 4,999.00. Minimum Amount Due: INR 250. Due Date: 10-12-2026"),
      { bank: "Axis Bank", l4: "9012", amount: 4999, minDue: 250, due: "2026-12-10" }],
    [sms("AX-AMEXIN", "Your American Express Card ending 51004 statement is ready. Closing balance: Rs 15,000.00. Minimum payment due: Rs 750.00 by December 06, 2026."),
      { bank: "American Express", l4: "1004", amount: 15000, minDue: 750, due: "2026-12-06" }],
    [sms("VK-KOTAKB", "Your Kotak Credit Card xx3344 statement for Nov-26 has been sent. Total Amount Due Rs.2,100.00, Minimum Amount Due Rs.200.00. Due date 08Dec26."),
      { bank: "Kotak Mahindra Bank", l4: "3344", amount: 2100, minDue: 200, due: "2026-12-08" }],
    [sms("BZ-RBLCRD", "Reminder: Payment of Rs 6,400 towards your RBL Bank Credit Card XX7788 is due on 12 Dec. Pay now to avoid charges."),
      { bank: "RBL Bank", l4: "7788", amount: 6400, minDue: null, due: "2026-12-12" }],
    [sms("TX-NOTICE", "Your Credit Card XXXX XXXX XXXX 2468 bill of INR 1,20,500.50 is payable before 1st Dec 2026. Min. due INR 6,025."),
      { bank: null, l4: "2468", amount: 120500.5, minDue: 6025, due: "2026-12-01" }],
  ];
  for (const [m, want] of cases) assert.deepEqual(brief(parseSms(m)), want, m.body);
});

test("ignores spends, payments, EMIs, OTPs and old or odd dates", () => {
  const no = [
    "Rs 500 spent on HDFC Bank Card XX1234 at AMAZON on 2026-11-17:10:22:11. Avl Limit: INR 1,20,000",
    "Payment of Rs 12,345.67 received on your HDFC Bank Credit Card XX1234 on 03-12-2026. Thank you",
    "EMI of Rs 5,000 for your IDFC FIRST Bank card loan XX4455 is due on 05-Dec-26.",
    "123456 is the OTP for your transaction of Rs 2,000 on card XX1234. Do not share it with anyone.",
    "Total Amt Due on your card XX1234 is Rs 0.00. No payment is due for this statement dated 15-11-2026.",
    "Your card XX1234 statement: Total Amt Due Rs 5,000. Due date 05-12-2025.",
    "Hi! Get a credit card with lifetime free membership. Apply now.",
  ];
  for (const body of no) assert.equal(parseSms(sms("VM-HDFCBK", body)), null, body);
});

test("due dates without a year roll into the next year in December", () => {
  const r = parseSms(sms("VM-HDFCBK", "HDFC Bank Card XX1234: Total Amt Due Rs 9,000. Min Amt Due Rs 450. Pay by 05 Jan.", new Date(2026, 11, 20).getTime()));
  assert.equal(key(r.due), "2027-01-05");
});

test("bank and last 4 digits", () => {
  assert.equal(bankOf("JD-ICICIB-S", ""), "ICICI Bank");
  assert.equal(bankOf("12345", "Your SBI Card ending 1111"), "SBI Card");
  assert.equal(bankOf("VM-UNKNWN", "Your card"), null);
  assert.equal(lastFour("Ref no. 998877 for card ending with 4455"), "4455");
  assert.equal(lastFour("A/c XX9999 debited for card XX1234 bill"), "1234");
});

test("matches bills to cards and never touches past or paid bills", () => {
  const t = new Date(2026, 11, 1);
  const cards = [
    { id: "a", bank: "HDFC Bank", name: "Regalia", l4: "1234", due: 5, demo: false },
    { id: "b", bank: "ICICI Bank", name: "Amazon Pay", l4: "4321", due: 7, demo: false },
    { id: "c", bank: "Axis Bank", name: "Ace", l4: "9012", due: 10, demo: false },
    { id: "d", bank: "SBI Card", name: "SimplyCLICK", l4: "5678", due: 20, demo: false },
    { id: "e", bank: "Kotak Mahindra Bank", name: "League", l4: "3344", due: 8, demo: false },
    { id: "x", bank: "Yes Bank", name: "Sample", l4: "7788", due: 12, demo: true },
  ];
  const bills = {
    b: { "2026-12-07": { amount: 8210, minDue: 410, paid: 0, paidOn: null, full: false } },
    c: { "2026-12-10": { amount: 3000, minDue: null, paid: 0, paidOn: null, full: false } },
    e: { "2026-12-08": { amount: 2100, minDue: 200, paid: 2100, paidOn: "2026-11-30", full: true } },
  };
  const found = parseAll([
    sms("VM-HDFCBK", "HDFC Bank Credit Card ending 1234: Total Amt Due Rs 12,345.67. Min Amt Due Rs 620. Due Date 05-12-2026."),
    sms("VM-HDFCBK", "HDFC Bank Credit Card ending 1234: Total Amt Due Rs 11,000. Min Amt Due Rs 550. Due Date 05-11-2026.", new Date(2026, 9, 18).getTime()),
    sms("AD-ICICIT", "ICICI Bank Credit Card XX4321: Total amount of Rs 8,210.00 or minimum amount of Rs 410.00 is due by 07-Dec-26."),
    sms("JD-AXISBK", "Axis Bank Credit Card no. XX9012: Total Amount Due INR 4,999.00. Due Date: 10-12-2026"),
    sms("CP-SBICRD", "SBI Credit Card ending 5678: Total Amt Due Rs 23456.5; Payable by 05/12/2026."),
    sms("VK-KOTAKB", "Kotak Credit Card xx3344: Total Amount Due Rs.2,100.00. Due date 08Dec26."),
    sms("BZ-RBLCRD", "Payment of Rs 6,400 towards your RBL Bank Credit Card XX7788 is due on 12 Dec."),
    sms("VM-HDFCBK", "HDFC Bank Credit Card ending 4321: Total Amt Due Rs 999. Due Date 07-12-2026."),
  ]);
  const got = Object.fromEntries(matchSms(found, cards, bills, t).map((m) => [m.k, [m.status, m.due ?? null, m.sms.amount]]));
  assert.deepEqual(got, {
    a: ["new", "2026-12-05", 12345.67],
    b: ["same", "2026-12-07", 8210],
    c: ["diff", "2026-12-10", 4999],
    d: ["day", null, 23456.5],
    e: ["paid", "2026-12-08", 2100],
    "RBL Bank|7788": ["nocard", null, 6400],
    "HDFC Bank|4321": ["nocard", null, 999],
  });
});
