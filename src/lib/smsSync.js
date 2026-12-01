// Finds card bills in the bank's SMS and adds the ones Nivo doesn't have yet.
import { useStore } from "../store.js";
import { today } from "./core.js";
import { readBillSms } from "./native.js";
import { matchSms, parseAll } from "./sms.js";

export async function scanSms({ ask = false } = {}) {
  const r = await readBillSms({ ask });
  if (r.state !== "granted") return { state: r.state, matches: [] };
  const s = useStore.getState();
  return { state: "granted", matches: matchSms(parseAll(r.messages), s.cards, s.bills, today()) };
}

// Runs quietly when the app opens: only fills bills that have no amount yet, never changes one the user entered.
export async function autoFillFromSms() {
  const { state, matches } = await scanSms();
  const store = useStore.getState();
  if (state === "denied") store.setProfile({ sms: false });
  const fresh = matches.filter((m) => m.status === "new");
  for (const m of fresh) store.setBill(m.card.id, m.due, { amount: m.sms.amount, minDue: m.sms.minDue });
  return fresh;
}
