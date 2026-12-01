// Pure logic: dates, billing cycles, bills, spends, rewards, coins, reminders, backup validation.
// No DOM access here, so everything can be unit-tested in Node.

export const DAY = 864e5;
export const NETS = ["Visa", "Mastercard", "RuPay", "Amex", "Diners Club", "Other"];
export const BANKS = ["HDFC Bank", "SBI Card", "ICICI Bank", "Axis Bank", "Kotak Mahindra Bank", "IndusInd Bank", "American Express", "IDFC FIRST Bank", "AU Small Finance Bank", "Yes Bank", "RBL Bank", "HSBC", "Standard Chartered", "Federal Bank", "BOBCARD", "Other"];
export const CATS = [
  { id: "online", label: "Online shopping", short: "Online" },
  { id: "dining", label: "Dining & food", short: "Dining" },
  { id: "grocery", label: "Groceries", short: "Grocery" },
  { id: "fuel", label: "Fuel", short: "Fuel" },
  { id: "travel", label: "Travel", short: "Travel" },
  { id: "bills", label: "Bills & recharges", short: "Bills" },
  { id: "upi", label: "UPI scan & pay", short: "UPI" },
  { id: "other", label: "Everything else", short: "Other" },
];
export const RATE_KEYS = ["base", "online", "dining", "grocery", "fuel", "travel", "bills", "upi"];
export const COLORS = ["indigo", "midnight", "mint", "coral", "sun", "ocean", "rose", "graphite"];
export const BUREAUS = ["CIBIL", "Experian", "Equifax", "CRIF"];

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
export const monthKey = (d) => key(d).slice(0, 7);
export const today = () => d0(new Date());
export const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

/* ---------- billing cycle ---------- */
// Next due date on or after t.
export const upcoming = (c, t) => { const d = on(t.getFullYear(), t.getMonth(), c.due); return d < t ? addM(d, 1, c.due) : d; };
export const prevDue = (c, u) => addM(u, -1, c.due);
export const nextDue = (c, u) => addM(u, 1, c.due);
// Next statement date on or after t (a purchase today lands on this statement).
export const nextStmt = (c, t) => { const s = on(t.getFullYear(), t.getMonth(), c.stmt); return s < t ? addM(s, 1, c.stmt) : s; };
// Most recent statement date on or before t.
export const lastStmt = (c, t) => { const s = on(t.getFullYear(), t.getMonth(), c.stmt); return s > t ? addM(s, -1, c.stmt) : s; };
// First due date strictly after statement date s.
export const dueAfter = (c, s) => { const d = on(s.getFullYear(), s.getMonth(), c.due); return d <= s ? addM(d, 1, c.due) : d; };
// Statement that produces the bill due on u.
export const stmtFor = (c, u) => { const s = on(u.getFullYear(), u.getMonth(), c.stmt); return s >= u ? addM(s, -1, c.stmt) : s; };
// Days of interest-free credit for a purchase made on t.
export const freeDays = (c, t) => (c.stmt ? diff(t, dueAfter(c, nextStmt(c, t))) : null);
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
export const owed = (b) => (b && b.amount != null ? Math.max(0, b.amount - (b.paid || 0)) : null);

export const cardStatus = (c, bills, t) => {
  const u = upcoming(c, t);
  const b = billOf(bills, c, u);
  const left = diff(t, u);
  const p = prevDue(c, u);
  const pb = billOf(bills, c, p);
  const created = c.createdAt || "";
  const prevCounts = key(p) >= created;
  const overdue = prevCounts && pb && pb.amount != null && !isPaid(pb) ? { due: p, bill: pb, owed: owed(pb) } : null;
  const ask = prevCounts && !pb && !c.demo && diff(p, t) <= 5 ? p : null;
  const sd = c.stmt ? stmtFor(c, u) : null;
  const generated = sd ? sd <= t : true;
  return { c, u, b, left, paid: isPaid(b), overdue, ask, stmtDate: sd, generated };
};

export const duesList = (cards, bills, t) =>
  cards.map((c) => cardStatus(c, bills, t)).sort((a, b) => (!!b.overdue - !!a.overdue) || (a.paid - b.paid) || (a.left - b.left));

/* ---------- spends ---------- */
// spends: [{ id, cardId, amount, cat, date: key, note }]
export const inRange = (k, from, to) => k > key(from) && k <= key(to); // (from, to]
export const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export const cardSpends = (spends, id) => spends.filter((s) => s.cardId === id);
export const rateOf = (c, cat) => {
  if (cat === "upi" && !(c.net === "RuPay" && c.upi)) return null;
  const r = c.rates || {};
  return r[cat] ?? r.base ?? 0;
};
export const rewardOf = (s, c) => { const r = c ? rateOf(c, s.cat) : null; return r == null ? 0 : (s.amount * r) / 100; };

// Spends not yet on a statement (after the last statement date, or this calendar month when unknown).
export const unbilled = (c, spends, t) => {
  const from = c.stmt ? lastStmt(c, t) : addD(on(t.getFullYear(), t.getMonth(), 1), -1);
  return sum(cardSpends(spends, c.id).filter((s) => inRange(s.date, from, t)), (s) => s.amount);
};
// Spends that make up the bill due on u (needs statement date).
export const billedEstimate = (c, spends, u) => {
  if (!c.stmt) return null;
  const s = stmtFor(c, u), ps = addM(s, -1, c.stmt);
  return sum(cardSpends(spends, c.id).filter((x) => inRange(x.date, ps, s)), (x) => x.amount);
};
export const outstanding = (c, bills, spends, t) => {
  const st = cardStatus(c, bills, t);
  const cur = st.generated ? owed(st.b) ?? (st.paid ? 0 : billedEstimate(c, spends, st.u) || 0) : 0;
  return (st.overdue ? st.overdue.owed : 0) + cur + unbilled(c, spends, t);
};
export const utilization = (c, bills, spends, t) => (c.limit > 0 ? outstanding(c, bills, spends, t) / c.limit : null);

export const monthSpends = (spends, mk) => spends.filter((s) => s.date.startsWith(mk));
export const byCat = (list) => {
  const m = {};
  for (const s of list) m[s.cat] = (m[s.cat] || 0) + s.amount;
  return CATS.map((c) => ({ ...c, total: m[c.id] || 0 })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
};
export const lastMonths = (t, n) => Array.from({ length: n }, (_, i) => monthKey(on(t.getFullYear(), t.getMonth() - (n - 1 - i), 1)));

/* ---------- best card ---------- */
export const rank = (cards, cat, amt, t, bills = {}, spends = []) =>
  cards
    .map((c) => {
      const r = rateOf(c, cat);
      if (r == null) return null;
      const u = utilization(c, bills, spends, t);
      return { c, r, val: (amt * r) / 100, free: freeDays(c, t), util: u, after: c.limit > 0 ? (outstanding(c, bills, spends, t) + amt) / c.limit : null };
    })
    .filter(Boolean)
    .sort((a, b) => b.val - a.val || (b.free ?? -1) - (a.free ?? -1));

/* ---------- coins, streak, badges (all derived) ---------- */
export const coinsFor = (b, dueK) => (isPaid(b) && b.paidOn && b.paidOn <= dueK ? Math.max(10, Math.round((b.amount ?? b.paid ?? 0) / 100)) : 0);
export const coinEvents = (cards, bills) => {
  const ev = [];
  for (const c of cards) for (const [k, b] of Object.entries(bills[c.id] || {})) {
    const pts = coinsFor(b, k);
    if (pts) ev.push({ card: c, due: k, date: b.paidOn, pts });
  }
  return ev.sort((a, b) => (a.date < b.date ? 1 : -1));
};
export const coinTotal = (cards, bills) => sum(coinEvents(cards, bills), (e) => e.pts);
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
export const badges = (st) => [
  { id: "first", label: "First on-time bill", hint: "Pay a bill before its due date", got: st.onTime >= 1 },
  { id: "five", label: "5 bills on time", hint: "Pay 5 bills on time", got: st.onTime >= 5 },
  { id: "streak3", label: "3-bill streak", hint: "Pay 3 bills on time in a row", got: st.streak >= 3 },
  { id: "tracker", label: "Spend tracker", hint: "Log 10 spends", got: st.spends >= 10 },
  { id: "util", label: "Limit champ", hint: "Keep every card under 30%", got: st.utilOk },
  { id: "score", label: "Score watcher", hint: "Log your credit score", got: st.scores >= 1 },
];

/* ---------- reminders ---------- */
export const label = (c) => `${c.bank}${c.name ? " " + c.name : ""} ••${c.l4}`;
export const nick = (c) => `${c.name || shortBank(c.bank)} ••${c.l4}`;
export const shortBank = (b) => (b === "American Express" ? "Amex" : String(b || "").split(" ")[0]);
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

/* ---------- validation (backup restore, storage) ---------- */
const num = (v, lo, hi) => { if (v === "" || v == null) return null; const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
export { num };
const str = (v, n) => String(v ?? "").slice(0, n);
const id = (v) => (/^[A-Za-z0-9_-]{1,32}$/.test(String(v)) ? String(v) : null);
export const cleanCard = (c) => {
  if (!c || typeof c !== "object") return null;
  const l4 = String(c.l4 ?? ""), due = num(c.due, 1, 31), cid = id(c.id);
  if (!/^\d{4}$/.test(l4) || due == null || !cid) return null;
  const rates = {};
  for (const k of RATE_KEYS) { const v = num(c.rates?.[k], 0, 100); if (v != null) rates[k] = v; }
  if (rates.base == null) rates.base = 1;
  const st = num(c.stmt, 1, 31);
  return {
    id: cid, bank: str(c.bank || "Other", 40), name: str(c.name, 40), l4,
    net: NETS.includes(c.net) ? c.net : "Other", upi: c.upi === true && c.net === "RuPay",
    color: COLORS.includes(c.color) ? c.color : "indigo", limit: num(c.limit, 0, 1e8) || 0,
    due: Math.round(due), stmt: st == null ? null : Math.round(st), rem: Math.round(num(c.rem, 1, 10) ?? 3),
    rates, createdAt: isKey(c.createdAt) ? c.createdAt : "", demo: c.demo === true,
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
  const spends = (Array.isArray(o?.spends) ? o.spends.slice(-5000) : [])
    .map((s) => (s && id(s.id) && seen.has(s.cardId) && isKey(s.date) && num(s.amount, 0.01, 1e8) != null
      ? { id: s.id, cardId: s.cardId, amount: +s.amount, cat: CATS.some((c) => c.id === s.cat) ? s.cat : "other", date: s.date, note: str(s.note, 60), demo: s.demo === true } : null))
    .filter(Boolean);
  const scores = (Array.isArray(o?.scores) ? o.scores.slice(-60) : [])
    .map((s) => (s && id(s.id) && isKey(s.date) && num(s.score, 300, 900) != null ? { id: s.id, date: s.date, score: Math.round(+s.score), bureau: BUREAUS.includes(s.bureau) ? s.bureau : "CIBIL", demo: s.demo === true } : null))
    .filter(Boolean);
  return { cards, bills, spends, scores };
};
// Reject anything that looks like a full card number.
export const looksLikePan = (s) => /\d{8,}/.test(String(s || "").replace(/[\s-]/g, ""));
