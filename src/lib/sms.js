// Turns the bank's credit card bill SMS into bills: card (bank + last 4 digits), total due, minimum due, due date.
// Pure functions, so they run in tests. The SMS themselves are read on the phone (see native.js) and never leave it.
import { billOf, d0, diff, isPaid, key, round2, upcoming } from "./core.js";

const DAY = 864e5;

/* ---------- bank ---------- */
// Sender IDs look like "VM-HDFCBK" or "JD-ICICIT-S"; the bank's name in the text is the fallback.
const BANK_IDS = [
  ["American Express", /AMEX/i, /\bAmerican Express\b|\bAmex\b/i],
  ["HDFC Bank", /HDFC/i, /\bHDFC\b/i],
  ["SBI Card", /SBICRD|SBICARD|SBMSMS|SBICC/i, /\bSBI\s*(?:Credit\s*)?Card\b/i],
  ["ICICI Bank", /ICICI/i, /\bICICI\b/i],
  ["Axis Bank", /AXIS/i, /\bAxis\b/i],
  ["Kotak Mahindra Bank", /KOTAK|KMBL/i, /\bKotak\b/i],
  ["IndusInd Bank", /INDUS|IIBL/i, /\bIndusInd\b/i],
  ["IDFC FIRST Bank", /IDFC/i, /\bIDFC\b/i],
  ["AU Small Finance Bank", /AUBANK|AUBNK|AUSFB/i, /\bAU\s+(?:Small\s+Finance\s+)?Bank\b/i],
  ["Yes Bank", /YESB/i, /\bYES\s*BANK\b/i],
  ["RBL Bank", /RBL/i, /\bRBL\b/i],
  ["HSBC", /HSBC/i, /\bHSBC\b/i],
  ["Standard Chartered", /SCBANK|SCBNK|STANC|SCBL/i, /Standard\s*Chartered|\bStanC\b/i],
  ["Federal Bank", /FEDBNK|FEDFIB|FEDRAL|FEDERAL/i, /\bFederal\s*Bank\b/i],
  ["BOBCARD", /BOBCRD|BOBCARD|BOBFIN|BOBCC/i, /\bBOB\s*CARD\b|\bBOBCARD\b|\bBOB\s*Financial\b/i],
];

export function bankOf(from, body) {
  const id = String(from || "").replace(/^[A-Z]{2}-/i, "");
  for (const [bank, sender] of BANK_IDS) if (sender.test(id)) return bank;
  for (const [bank, , text] of BANK_IDS) if (text.test(body)) return bank;
  return null;
}

/* ---------- card: last 4 digits ---------- */
// "ending 1234", "ending with 1234", "XX1234", "XXXX XXXX XXXX 1234", "**1234", Amex "ending 51234".
const MASKED = /(?:ending(?:\s+(?:with|in))?\s*[:-]?\s*|(?:[x*•]{2,}[\s-]?)+)(\d{4,5})(?!\d)/gi;

export function lastFour(body) {
  const text = String(body);
  const at = text.search(/card/i);
  let best = null;
  for (const m of text.matchAll(MASKED)) {
    const l4 = m[1].slice(-4);
    if (at >= 0 && m.index >= at) return l4; // the first number after the word "card"
    best ??= l4;
  }
  if (best) return best;
  const plain = /card\s*(?:no\.?|number)\s*[:-]?\s*(\d{4})(?!\d)/i.exec(text);
  return plain ? plain[1] : null;
}

/* ---------- amounts ---------- */
const MONEY = /(?:\brs\.?|\binr\b\.?|₹)\s*(-?)\s*(\d[\d,]*(?:\.\d{1,2})?)(\s*(?:cr|dr)\b)?/gi;
const NOT_A_BILL = /spent|debited|credited|received|refund|reversal|cashback|purchase|txn|transaction|\bavl\b|available|limit|reward|\bemi\b|\bloan\b/i;
const SPENT_AFTER = /^\W{0,3}(?:has\s+been\s+|was\s+|is\s+)?(?:spent|debited|credited|received|paid|refunded|reversed)/i;
const TOTAL = /total|closing\s*bal|outstanding|statement\s*(?:bal|amt|amount)|amt\.?\s*due|amount\s*due|\bbill(?:ed)?\b/i;
const MIN = /\bmin(?:imum)?\b|\bmin\.|\bmad\b/i;

export function amounts(body) {
  const text = String(body);
  const ms = [...text.matchAll(MONEY)];
  let total = null;
  let min = null;
  ms.forEach((m, i) => {
    const prevEnd = i ? ms[i - 1].index + ms[i - 1][0].length : 0;
    const pre = text.slice(Math.max(prevEnd, m.index - 60), m.index);
    const end = m.index + m[0].length;
    const post = text.slice(end, Math.min(end + 60, ms[i + 1]?.index ?? Infinity));
    let v = +m[2].replace(/,/g, "");
    if (!Number.isFinite(v)) return;
    if (m[1] === "-" || /cr/i.test(m[3] || "")) v = -v;
    let kind = null;
    if (MIN.test(pre)) kind = "min";
    else if (NOT_A_BILL.test(pre) || SPENT_AFTER.test(post)) kind = null;
    else if (TOTAL.test(pre)) kind = "total";
    else if (/\bdue\b|\bpayable\b/i.test(post)) kind = "total";
    if (kind === "total" && total == null) total = round2(v);
    if (kind === "min" && min == null) min = round2(v);
  });
  return { total, min };
}

/* ---------- dates ---------- */
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const D_NUM = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d|[/.-]\d)/g;
const D_DMY = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s/.-]*${MON}[\\s/.,'-]*(\\d{4}|\\d{2})?(?![\\d:])`, "gi");
const D_MDY = new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})?(?!\\d)`, "gi");
const D_ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g;

function mkDate(y, m, d, at) {
  let yy = y == null || y === "" ? null : +y;
  if (yy != null && yy < 100) yy += 2000;
  const near = at instanceof Date ? at : new Date();
  if (yy == null) {
    yy = near.getFullYear();
    const guess = new Date(yy, m - 1, d);
    if (guess < near - 60 * DAY) yy += 1;
    else if (guess > +near + 300 * DAY) yy -= 1;
  }
  const out = new Date(yy, m - 1, d);
  return out.getFullYear() === yy && out.getMonth() === m - 1 && out.getDate() === +d ? out : null;
}

export function findDates(body, at) {
  const text = String(body);
  const out = [];
  // The first pattern to claim a stretch of text wins, so "05 Dec 26" isn't also read as "Dec 26".
  const add = (m, date) => {
    const end = m.index + m[0].length;
    if (date && !out.some((x) => m.index < x.end && end > x.index)) out.push({ index: m.index, end, date });
  };
  for (const m of text.matchAll(D_ISO)) add(m, mkDate(m[1], +m[2], +m[3], at));
  for (const m of text.matchAll(D_NUM)) add(m, mkDate(m[3], +m[2], +m[1], at));
  for (const m of text.matchAll(D_DMY)) add(m, mkDate(m[3], MONTHS.indexOf(m[2].toLowerCase().slice(0, 3)) + 1, +m[1], at));
  for (const m of text.matchAll(D_MDY)) add(m, mkDate(m[3], MONTHS.indexOf(m[1].toLowerCase().slice(0, 3)) + 1, +m[2], at));
  return out.sort((a, b) => a.index - b.index);
}

// The due date: the date after "due", "pay by" or "payable by", not the statement date.
export function dueDate(body, at) {
  const text = String(body);
  let best = null;
  for (const x of findDates(text, at)) {
    const pre = text.slice(Math.max(0, x.index - 28), x.index);
    let score = 0;
    if (/\bdue\b|due\s*(?:date|dt)/i.test(pre)) score += 2;
    if (/\b(?:by|before|payable|pay)\b/i.test(pre)) score += 1;
    if (/dated|statement\s*(?:date|dt)|stmt\s*(?:date|dt)|generated|as\s+(?:on|of)|for\s+the\s+period/i.test(pre)) score -= 3;
    if (!best || score > best.score || (score === best.score && x.date > best.date)) best = { ...x, score };
  }
  return best && best.score >= 0 ? best.date : null;
}

/* ---------- one SMS ---------- */
export function parseSms(msg) {
  const body = String(msg?.body || "").replace(/\s+/g, " ").trim();
  if (!/card/i.test(body)) return null;
  const at = new Date(Number(msg?.date) || Date.now());
  const l4 = lastFour(body);
  const { total, min } = amounts(body);
  const due = dueDate(body, at);
  if (!l4 || total == null || !due) return null;
  // A due date far from when the SMS came is a misread.
  if (due < d0(at) - 3 * DAY || due > +at + 75 * DAY) return null;
  if (!(total > 0) || total > 1e8) return null;
  return {
    id: String(msg?.id ?? ""),
    bank: bankOf(msg?.from, body),
    l4,
    amount: total,
    minDue: min != null && min >= 0 && min <= total ? min : null,
    due: d0(due),
    at,
  };
}

export const parseAll = (messages) => (Array.isArray(messages) ? messages : []).map(parseSms).filter(Boolean);

/* ---------- match bills to the user's cards ---------- */
// status: new (bill not in Nivo yet), diff (Nivo has another amount), same, paid,
// day (the SMS due date is far from the card's due day), nocard (no card with these digits).
export function matchSms(found, cards, bills, t) {
  const out = [];
  const seen = new Set();
  for (const s of [...found].sort((a, b) => b.at - a.at)) {
    if (s.due < t) continue; // a past bill: the user knows best whether it was paid
    const card = cards.find((c) => !c.demo && c.l4 === s.l4 && (!s.bank || c.bank === s.bank)) ||
      cards.find((c) => !c.demo && c.l4 === s.l4 && c.bank === "Other");
    const k = card ? card.id : `${s.bank || "?"}|${s.l4}`;
    if (seen.has(k)) continue; // the newest SMS for a card wins
    seen.add(k);
    if (!card) { out.push({ sms: s, status: "nocard", k }); continue; }
    const u = upcoming(card, t);
    if (Math.abs(diff(u, s.due)) > 7) { out.push({ sms: s, card, status: "day", k }); continue; }
    const b = billOf(bills, card, u);
    const status = isPaid(b) ? "paid" : b?.amount == null ? "new" : Math.abs(b.amount - s.amount) < 1 ? "same" : "diff";
    out.push({ sms: s, card, due: key(u), status, k });
  }
  const rank = { new: 0, diff: 1, day: 2, nocard: 3, same: 4, paid: 5 };
  return out.sort((a, b) => rank[a.status] - rank[b.status]);
}
