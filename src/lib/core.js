// Pure logic: dates, billing cycles, bills, payments, coins, rewards, reminders, backup validation.
// No DOM access here, so everything can be unit-tested in Node.

export const DAY = 864e5;
export const NETS = ["Visa", "Mastercard", "RuPay", "Amex", "Diners Club", "Other"];
export const BANKS = ["HDFC Bank", "SBI Card", "ICICI Bank", "Axis Bank", "Kotak Mahindra Bank", "IndusInd Bank", "American Express", "IDFC FIRST Bank", "AU Small Finance Bank", "Yes Bank", "RBL Bank", "HSBC", "Standard Chartered", "Federal Bank", "BOBCARD", "Other"];
export const COLORS = ["midnight", "indigo", "sun", "mint", "coral", "ocean", "rose", "graphite"];
export const BUREAUS = ["CIBIL", "Experian", "Equifax", "CRIF"];
export const METHODS = { upi: "UPI", card: "Debit card", netbanking: "Net banking", bank: "Paid in bank or UPI app" };

/* ---------- dates ---------- */
export const d0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const on = (y, m, day) => {
  const f = new Date(y, m, 1);
  const last = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
  return new Date(f.getFullYear(), f.getMonth(), Math.min(day, last));
};
export const addM = (d, n, day = d.getDate()) => on(d.getFullYear(), d.getMonth() + n, day);
export const diff = (a, b) => Math.round((d0(b) - d0(a)) / DAY);
export const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseKey = (k) => { const [y, m, dd] = String(k).split("-").map(Number); return new Date(y, m - 1, dd); };
export const isKey = (k) => typeof k === "string" && /^\d{4}-\d\d-\d\d$/.test(k) && !isNaN(parseKey(k));
export const today = () => d0(new Date());
export const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export const round2 = (n) => Math.round(n * 100) / 100;

/* ---------- billing cycle ---------- */
// Next due date on or after t.
export const upcoming = (c, t) => { const d = on(t.getFullYear(), t.getMonth(), c.due); return d < t ? addM(d, 1, c.due) : d; };
export const prevDue = (c, u) => addM(u, -1, c.due);
export const nextDue = (c, u) => addM(u, 1, c.due);
// First reminder date (due minus rem days) that is not in the past.
export const remDate = (c, t) => {
  let u = upcoming(c, t), r = addD(u, -c.rem);
  if (r < t) { u = nextDue(c, u); r = addD(u, -c.rem); }
  return r;
};
export const rrule = (c) => {
  const x = c.due - c.rem;
  if (x >= 29) return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: x - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;
  return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${x >= 1 ? x : x - 1}`;
};

/* ---------- bills ---------- */
// bills[cardId][dueKey] = { amount: number|null, minDue: number|null, paid: number, paidOn: key|null, full: bool }
export const billOf = (bills, c, u) => bills?.[c.id]?.[key(u)] || null;
export const isPaid = (b) => !!b && (b.full === true || (b.amount != null && (b.paid || 0) >= b.amount - 0.5));
export const owed = (b) => (b && b.amount != null ? Math.max(0, round2(b.amount - (b.paid || 0))) : null);

export const cardStatus = (c, bills, t) => {
  const u = upcoming(c, t);
  const b = billOf(bills, c, u);
  const left = diff(t, u);
  const p = prevDue(c, u);
  const pb = billOf(bills, c, p);
  const prevCounts = key(p) >= (c.createdAt || "");
  const overdue = prevCounts && pb && pb.amount != null && !isPaid(pb) ? { due: p, bill: pb, owed: owed(pb) } : null;
  const ask = prevCounts && !pb && !c.demo && diff(p, t) <= 5 ? p : null;
  return { c, u, b, left, paid: isPaid(b), overdue, ask };
};

export const duesList = (cards, bills, t) =>
  cards.map((c) => cardStatus(c, bills, t)).sort((a, b) => (!!b.overdue - !!a.overdue) || (a.paid - b.paid) || (a.left - b.left));

// The bill to pay next on a card: an overdue one first, otherwise the current cycle.
export const payTarget = (st) => (st.overdue ? { due: st.overdue.due, bill: st.overdue.bill, late: true } : { due: st.u, bill: st.b, late: false });
// Amount due right now on a card (overdue + current), or null when the current bill amount isn't known yet.
export const dueNow = (st) => {
  const late = st.overdue ? st.overdue.owed : 0;
  if (st.paid) return late;
  const cur = owed(st.b);
  return cur == null ? (late || null) : late + cur;
};
export const totals = (dues) => {
  const open = dues.filter((s) => s.overdue || !s.paid);
  const known = open.filter((s) => dueNow(s) != null);
  const next = open.map((s) => (s.overdue ? s.overdue.due : s.u)).sort((a, b) => a - b)[0] || null;
  return { amount: round2(sum(known, dueNow)), cards: known.length, missing: open.length - known.length, next };
};

/* ---------- payments and coins ---------- */
// payments: [{ id, cardId, due: key, amount, date: key, ts: iso, method, test: bool, ref }]
// Paying on or before the due date earns 1 coin for every rupee paid.
export const coinsFor = (p) => (p.date <= p.due ? Math.round(p.amount) : 0);
export const coinBalance = (payments, log) => Math.max(0, sum(payments, coinsFor) + sum(log, (l) => l.pts));
export const lifetime = (payments, log) => sum(payments, coinsFor) + sum(log.filter((l) => l.pts > 0), (l) => l.pts);

export const TIERS = [
  { id: "member", label: "Member", min: 0 },
  { id: "silver", label: "Silver", min: 25000 },
  { id: "gold", label: "Gold", min: 100000 },
  { id: "black", label: "Black", min: 500000 },
];
export const tierOf = (n) => {
  let i = 0;
  while (i + 1 < TIERS.length && n >= TIERS[i + 1].min) i++;
  const next = TIERS[i + 1] || null;
  return { ...TIERS[i], next, toNext: next ? next.min - n : 0, progress: next ? (n - TIERS[i].min) / (next.min - TIERS[i].min) : 1 };
};

// A bill's paid state rebuilt from the payments still recorded against it (after one is deleted).
export const billWithout = (bill, rest) => ({
  ...bill,
  paid: round2(sum(rest, (p) => p.amount)),
  paidOn: rest.length ? rest.map((p) => p.date).sort().pop() : null,
  full: rest.length ? bill.full : false,
});

export const streak = (cards, bills, t) => {
  const tk = key(t), items = [];
  for (const c of cards) for (const [k, b] of Object.entries(bills[c.id] || {})) {
    if (k < (c.createdAt || "")) continue;
    if (isPaid(b)) items.push({ k, ok: !!b.paidOn && b.paidOn <= k });
    else if (k < tk && b.amount != null) items.push({ k, ok: false });
  }
  items.sort((a, b) => (a.k < b.k ? 1 : -1));
  let n = 0;
  for (const i of items) { if (!i.ok) break; n++; }
  return n;
};
export const onTimeStats = (cards, bills, t) => {
  const tk = key(t);
  let onTime = 0, total = 0;
  for (const c of cards) for (const [k, b] of Object.entries(bills[c.id] || {})) {
    if (k < (c.createdAt || "")) continue;
    if (isPaid(b)) { total++; if (b.paidOn && b.paidOn <= k) onTime++; }
    else if (k < tk && b.amount != null) total++;
  }
  return { onTime, total };
};

/* ---------- rewards: scratch cards and jackpot ---------- */
// [value, weight]
export const SCRATCH_PRIZES = [[10, 25], [25, 25], [50, 20], [100, 15], [250, 10], [500, 5]];
export const pickWeighted = (items, r) => {
  let x = Math.min(0.999999, Math.max(0, r)) * sum(items, (i) => i[1]);
  for (const [v, w] of items) { x -= w; if (x < 0) return v; }
  return items[items.length - 1][0];
};
export const JACKPOT = {
  cost: 1000,
  slots: [0, 200, 500, 1000, 0, 2500, 5000, 10000],
  odds: [[0, 30], [200, 20], [500, 20], [1000, 15], [2500, 9], [5000, 4], [10000, 2]],
};
// Which wheel slot shows a prize (a no-win has two slots).
export const slotFor = (prize, r) => {
  const idx = JACKPOT.slots.map((v, i) => (v === prize ? i : -1)).filter((i) => i >= 0);
  return idx.length ? idx[Math.min(idx.length - 1, Math.floor(r * idx.length))] : 0;
};
// Clockwise wheel rotation (degrees) that brings slot i's centre under the top pointer after `turns` extra spins.
export const spinTo = (from, i, n = 8, turns = 5, jitter = 0) => {
  const seg = 360 / n;
  const want = (((360 - (i * seg + seg / 2) + jitter) % 360) + 360) % 360;
  return Math.ceil(from / 360) * 360 + turns * 360 + want;
};

/* ---------- labels, history ---------- */
export const label = (c) => `${c.bank}${c.name ? " " + c.name : ""} ••${c.l4}`;
export const nick = (c) => `${c.name || shortBank(c.bank)} ••${c.l4}`;
export const shortBank = (b) => (b === "American Express" ? "Amex" : String(b || "").split(" ")[0]);

export const coinHistory = (payments, log, cards) => {
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  const kinds = { spin: "Jackpot spin", jackpot: "Jackpot win", scratch: "Scratch card" };
  return [
    ...payments.map((p) => ({ id: p.id, ts: p.ts || p.date, pts: coinsFor(p), title: coinsFor(p) ? "Bill paid on time" : "Bill paid late", sub: byId[p.cardId] ? nick(byId[p.cardId]) : "Removed card" })),
    ...log.map((l) => ({ id: l.id, ts: l.ts || l.date, pts: l.pts, title: kinds[l.kind] || "Coins", sub: l.note || "" })),
  ].sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
};

/* ---------- reminders ---------- */
const ymd = (d) => key(d).replace(/-/g, "");
const nDays = (n) => `${n} ${n === 1 ? "day" : "days"}`;
export const gcalUrl = (c, t) => {
  const r = remDate(c, t);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `Pay card bill: ${label(c)}`,
    dates: `${ymd(r)}/${ymd(addD(r, 1))}`,
    details: `The ${label(c)} bill is due on the ${ord(c.due)} of every month. This reminder comes ${nDays(c.rem)} early.`,
    recur: rrule(c),
  });
  return "https://calendar.google.com/calendar/render?" + p;
};
const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/[;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
const icsFold = (line) => { const out = []; let s = line; while (s.length > 72) { out.push(s.slice(0, 72)); s = " " + s.slice(72); } out.push(s); return out.join("\r\n"); };
export const icsFile = (cards, t, stamp = new Date()) => {
  const st = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nivo//Reminders//EN", "CALSCALE:GREGORIAN"];
  for (const c of cards) {
    const u = upcoming(c, t);
    lines.push("BEGIN:VEVENT", `UID:${c.id}@carddost`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${ymd(u)}`, `DTEND;VALUE=DATE:${ymd(addD(u, 1))}`,
      c.due >= 29 ? `RRULE:FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: c.due - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1` : `RRULE:FREQ=MONTHLY;BYMONTHDAY=${c.due}`,
      icsFold(`SUMMARY:${icsEsc("Credit card bill due: " + label(c))}`),
      icsFold(`DESCRIPTION:${icsEsc("Pay on time to avoid late fees and interest. (Nivo)")}`),
      "BEGIN:VALARM", "ACTION:DISPLAY", icsFold(`DESCRIPTION:${icsEsc(label(c) + " bill due in " + nDays(c.rem))}`), `TRIGGER:-P${c.rem}D`, "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
};
export const waText = (c, t, fmt) => `Reminder: my ${label(c)} credit card bill is due on the ${ord(c.due)} of every month. Next due: ${fmt(upcoming(c, t))}.`;

// What the service worker needs to show reminders while the app is closed.
export const reminderSnapshot = (cards, bills, t) =>
  duesList(cards, bills, t)
    .filter((s) => !s.paid && !s.c.demo)
    .map((s) => ({ id: s.c.id + ":" + key(s.u), kind: "due", title: s.left <= 0 ? "Bill due today" : s.left === 1 ? "Bill due tomorrow" : `Bill due in ${s.left} days`, body: `${label(s.c)} · due ${s.u.getDate()}/${s.u.getMonth() + 1}`, due: key(s.u), from: key(addD(s.u, -s.c.rem)) }))
    .concat(
      cards.map((c) => cardStatus(c, bills, t)).filter((s) => s.overdue && !s.c.demo)
        .map((s) => ({ id: s.c.id + ":" + key(s.overdue.due) + ":late", kind: "late", title: "Bill overdue", body: `${label(s.c)} · pay soon to avoid late fees`, due: key(s.overdue.due), from: key(s.overdue.due) })),
    );

// Reminders the Android app schedules on the phone: for each of your own cards, the next few unpaid
// due dates get one `rem` days before (10:00) and one on the day (09:00); overdue bills get one tomorrow.
const notifId = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 2147483646) + 1; };
const atTime = (d, hh) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, 0, 0, 0); return x; };
const inr = (v) => "₹" + Math.round(v).toLocaleString("en-IN");
export const reminderPlan = (cards, bills, t, now = new Date(), cycles = 3) => {
  const out = [];
  for (const c of cards) {
    if (c.demo) continue;
    const st = cardStatus(c, bills, t);
    if (st.overdue) out.push({ id: notifId(`${c.id}:${key(st.overdue.due)}:late`), at: atTime(addD(t, 1), 10), title: "Bill overdue", body: `${label(c)} · ${inr(st.overdue.owed)} · pay soon to avoid late fees` });
    let u = st.u;
    for (let i = 0; i < cycles; i++, u = nextDue(c, u)) {
      const b = billOf(bills, c, u);
      if (isPaid(b)) continue;
      const amt = owed(b);
      const body = `${label(c)}${amt ? ` · ${inr(amt)}` : ""} · due ${u.getDate()}/${u.getMonth() + 1}`;
      const early = atTime(addD(u, -c.rem), 10), day = atTime(u, 9);
      if (early > now) out.push({ id: notifId(`${c.id}:${key(u)}:r`), at: early, title: `Bill due in ${nDays(c.rem)}`, body });
      if (day > now) out.push({ id: notifId(`${c.id}:${key(u)}:d`), at: day, title: "Bill due today", body });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 60);
};

/* ---------- validation (backup restore, storage) ---------- */
const num = (v, lo, hi) => { if (v === "" || v == null) return null; const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
export { num };
const str = (v, n) => String(v ?? "").slice(0, n);
const id = (v) => (/^[A-Za-z0-9_-]{1,32}$/.test(String(v)) ? String(v) : null);
const ts = (v) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT[\d:.]+Z?$/.test(v) ? v : null);

export const cleanCard = (c) => {
  if (!c || typeof c !== "object") return null;
  const l4 = String(c.l4 ?? ""), due = num(c.due, 1, 31), cid = id(c.id);
  if (!/^\d{4}$/.test(l4) || due == null || !cid) return null;
  return {
    id: cid, bank: str(c.bank || "Other", 40), name: str(c.name, 40), l4,
    net: NETS.includes(c.net) ? c.net : "Other",
    color: COLORS.includes(c.color) ? c.color : "midnight",
    due: Math.round(due), rem: Math.round(num(c.rem, 1, 10) ?? 3),
    createdAt: isKey(c.createdAt) ? c.createdAt : "", demo: c.demo === true,
  };
};

export const cleanState = (o) => {
  const cards = [];
  const seen = new Set();
  for (const c of Array.isArray(o?.cards) ? o.cards.slice(0, 40) : []) { const x = cleanCard(c); if (x && !seen.has(x.id)) { seen.add(x.id); cards.push(x); } }

  const bills = {};
  for (const c of cards) {
    const src = o?.bills?.[c.id];
    if (!src || typeof src !== "object") continue;
    const out = {};
    for (const [k, b] of Object.entries(src).slice(-60)) {
      if (!isKey(k) || !b || typeof b !== "object") continue;
      out[k] = { amount: num(b.amount, 0, 1e8), minDue: num(b.minDue, 0, 1e8), paid: num(b.paid, 0, 1e8) || 0, paidOn: isKey(b.paidOn) ? b.paidOn : null, full: b.full === true };
    }
    bills[c.id] = out;
  }

  let payments;
  if (Array.isArray(o?.payments)) {
    const pids = new Set();
    payments = o.payments.slice(-2000)
      .map((p) => {
        if (!p || !id(p.id) || pids.has(p.id) || !seen.has(p.cardId) || !isKey(p.due) || !isKey(p.date)) return null;
        const amount = num(p.amount, 0.01, 1e8);
        if (amount == null) return null;
        pids.add(p.id);
        return { id: p.id, cardId: p.cardId, due: p.due, amount: round2(amount), date: p.date, ts: ts(p.ts) || p.date + "T12:00:00", method: METHODS[p.method] ? p.method : "bank", test: p.test === true, ref: /^[A-Z0-9-]{4,24}$/.test(String(p.ref)) ? p.ref : "" };
      })
      .filter(Boolean);
  } else {
    // Saved before payments were recorded one by one: rebuild them from the bills.
    payments = [];
    for (const c of cards) for (const [k, b] of Object.entries(bills[c.id] || {})) {
      if (b.paid > 0 && b.paidOn) payments.push({ id: `m${c.id}${k.replace(/-/g, "")}`.slice(0, 32), cardId: c.id, due: k, amount: round2(b.paid), date: b.paidOn, ts: b.paidOn + "T12:00:00", method: "bank", test: c.demo, ref: "" });
    }
  }
  const payIds = new Set(payments.map((p) => p.id));

  const scratch = (Array.isArray(o?.scratch) ? o.scratch.slice(-300) : [])
    .map((s) => (s && id(s.id) && id(s.paymentId) && isKey(s.date) && num(s.prize, 0, 1e6) != null
      ? { id: s.id, paymentId: s.paymentId, date: s.date, prize: Math.round(+s.prize), done: s.done === true, demo: s.demo === true } : null))
    .filter((s) => s && (s.done || payIds.has(s.paymentId)));

  const kinds = ["spin", "jackpot", "scratch"];
  const coinLog = (Array.isArray(o?.coinLog) ? o.coinLog.slice(-3000) : [])
    .map((l) => (l && id(l.id) && isKey(l.date) && kinds.includes(l.kind) && num(l.pts, -1e7, 1e7) != null
      ? { id: l.id, date: l.date, ts: ts(l.ts) || l.date + "T12:00:00", pts: Math.round(+l.pts), kind: l.kind, note: str(l.note, 60), demo: l.demo === true } : null))
    .filter(Boolean);

  const scores = (Array.isArray(o?.scores) ? o.scores.slice(-60) : [])
    .map((s) => (s && id(s.id) && isKey(s.date) && num(s.score, 300, 900) != null ? { id: s.id, date: s.date, score: Math.round(+s.score), bureau: BUREAUS.includes(s.bureau) ? s.bureau : "CIBIL", demo: s.demo === true } : null))
    .filter(Boolean);

  return { cards, bills, payments, scratch, coinLog, scores };
};
// Reject anything that looks like a full card number.
export const looksLikePan = (s) => /\d{8,}/.test(String(s || "").replace(/[\s-]/g, ""));
