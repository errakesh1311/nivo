import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { JACKPOT, SCRATCH_PRIZES, billWithout, cleanState, coinsFor, key, pickWeighted, round2, today } from "./lib/core.js";
import { demoState } from "./lib/demo.js";

export const PROFILE = { name: "", onboarded: false, consentAt: null, since: null, theme: "system", notif: false, lock: null, installHidden: false, sms: false };
const EMPTY = { cards: [], bills: {}, payments: [], scratch: [], coinLog: [], scores: [] };
const DATA_KEYS = Object.keys(EMPTY);

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const refCode = () => (Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6)).toUpperCase();
const nowIso = (plus = 0) => new Date(Date.now() + plus).toISOString();

const safeStorage = createJSONStorage(() => {
  try {
    const k = "__nivo_probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  }
});

export const useStore = create(
  persist(
    (set, get) => ({
      profile: PROFILE,
      ...EMPTY,

      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),

      saveCard: (c) =>
        set((s) => {
          const i = s.cards.findIndex((x) => x.id === c.id);
          const cards = [...s.cards];
          if (i >= 0) cards[i] = c;
          else cards.push(c);
          return { cards };
        }),
      deleteCard: (id) =>
        set((s) => {
          const bills = { ...s.bills };
          delete bills[id];
          const gone = new Set(s.payments.filter((p) => p.cardId === id).map((p) => p.id));
          return {
            cards: s.cards.filter((c) => c.id !== id),
            bills,
            payments: s.payments.filter((p) => !gone.has(p.id)),
            scratch: s.scratch.filter((x) => x.done || !gone.has(x.paymentId)),
          };
        }),
      snapshot: () => { const s = get(); return Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])); },
      restore: (snap) => set(() => snap),

      setBill: (cardId, dueKey, patch) =>
        set((s) => {
          const cb = { ...(s.bills[cardId] || {}) };
          const cur = cb[dueKey] || { amount: null, minDue: null, paid: 0, paidOn: null, full: false };
          cb[dueKey] = { ...cur, ...patch };
          return { bills: { ...s.bills, [cardId]: cb } };
        }),

      // Records a payment against one bill and hands out a scratch card. Returns what happened.
      recordPayment: ({ cardId, due, amount, method, test }) => {
        let out = null;
        set((s) => {
          const card = s.cards.find((c) => c.id === cardId);
          if (!card || !(amount > 0)) return {};
          const date = key(today());
          const p = { id: uid(), cardId, due, amount: round2(amount), date, ts: nowIso(), method, test: !!test, ref: (test ? "TEST-" : "NV-") + refCode() };
          const cb = { ...(s.bills[cardId] || {}) };
          const cur = cb[due] || { amount: null, minDue: null, paid: 0, paidOn: null, full: false };
          const paid = round2((cur.paid || 0) + p.amount);
          cb[due] = { ...cur, amount: cur.amount == null ? paid : cur.amount, paid, paidOn: date };
          const sc = p.amount >= 100 ? { id: uid(), paymentId: p.id, date, prize: pickWeighted(SCRATCH_PRIZES, Math.random()), done: false, demo: !!card.demo } : null;
          out = { payment: p, coins: coinsFor(p), scratch: sc };
          return { payments: [...s.payments, p], bills: { ...s.bills, [cardId]: cb }, scratch: sc ? [...s.scratch, sc] : s.scratch };
        });
        return out;
      },
      deletePayment: (id) =>
        set((s) => {
          const p = s.payments.find((x) => x.id === id);
          if (!p) return {};
          const rest = s.payments.filter((x) => x.id !== id);
          const cb = { ...(s.bills[p.cardId] || {}) };
          if (cb[p.due]) cb[p.due] = billWithout(cb[p.due], rest.filter((x) => x.cardId === p.cardId && x.due === p.due));
          return { payments: rest, bills: { ...s.bills, [p.cardId]: cb }, scratch: s.scratch.filter((x) => x.done || x.paymentId !== id) };
        }),

      // Reveals a scratch card and adds its coins. Returns the prize.
      scratchCard: (id) => {
        let prize = 0;
        set((s) => {
          const sc = s.scratch.find((x) => x.id === id);
          if (!sc || sc.done) return {};
          prize = sc.prize;
          return {
            scratch: s.scratch.map((x) => (x.id === id ? { ...x, done: true } : x)),
            coinLog: [...s.coinLog, { id: uid(), date: key(today()), ts: nowIso(), pts: sc.prize, kind: "scratch", note: "", demo: sc.demo }],
          };
        });
        return prize;
      },
      // One jackpot spin: the cost and the prize are written together so a closed screen can't lose either.
      spin: (prize) =>
        set((s) => {
          const demo = s.cards.some((c) => c.demo);
          const date = key(today());
          const add = [{ id: uid(), date, ts: nowIso(), pts: -JACKPOT.cost, kind: "spin", note: "", demo }];
          if (prize > 0) add.push({ id: uid(), date, ts: nowIso(1), pts: prize, kind: "jackpot", note: "", demo });
          return { coinLog: [...s.coinLog, ...add] };
        }),

      saveScore: (x) => set((s) => ({ scores: [...s.scores.filter((y) => y.id !== x.id), x] })),
      deleteScore: (id) => set((s) => ({ scores: s.scores.filter((x) => x.id !== id) })),

      loadDemo: () =>
        set((s) => {
          const d = demoState();
          const keep = (arr) => arr.filter((x) => !x.demo);
          const demoIds = new Set(s.cards.filter((c) => c.demo).map((c) => c.id));
          return {
            cards: [...keep(s.cards), ...d.cards],
            bills: { ...s.bills, ...d.bills },
            payments: [...s.payments.filter((p) => !demoIds.has(p.cardId) && !p.id.startsWith("demo")), ...d.payments],
            scratch: [...keep(s.scratch), ...d.scratch],
            coinLog: [...keep(s.coinLog), ...d.coinLog],
            scores: [...keep(s.scores), ...d.scores],
          };
        }),
      clearDemo: () =>
        set((s) => {
          const demoIds = new Set(s.cards.filter((c) => c.demo).map((c) => c.id));
          const gone = new Set(s.payments.filter((p) => demoIds.has(p.cardId)).map((p) => p.id));
          return {
            cards: s.cards.filter((c) => !c.demo),
            bills: Object.fromEntries(Object.entries(s.bills).filter(([id]) => !demoIds.has(id))),
            payments: s.payments.filter((p) => !gone.has(p.id)),
            scratch: s.scratch.filter((x) => !x.demo && !gone.has(x.paymentId)),
            coinLog: s.coinLog.filter((x) => !x.demo),
            scores: s.scores.filter((x) => !x.demo),
          };
        }),
      importData: (o) => set(() => cleanState(o)),
      wipe: () => set(() => ({ profile: { ...PROFILE }, ...EMPTY })),
    }),
    {
      name: "nivo:v1",
      version: 2,
      storage: safeStorage,
      partialize: (s) => ({ profile: s.profile, ...Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) }),
      migrate: (saved) => saved,
      merge: (saved, current) => {
        const p = saved?.profile && typeof saved.profile === "object" ? saved.profile : {};
        const lock = p.lock && typeof p.lock.salt === "string" && typeof p.lock.hash === "string" ? { salt: p.lock.salt, hash: p.lock.hash } : null;
        return {
          ...current,
          ...cleanState(saved),
          profile: {
            ...PROFILE,
            name: String(p.name || "").slice(0, 30),
            onboarded: p.onboarded === true,
            consentAt: typeof p.consentAt === "string" ? p.consentAt : null,
            since: typeof p.since === "string" ? p.since : typeof p.consentAt === "string" ? p.consentAt : null,
            theme: ["system", "light", "dark"].includes(p.theme) ? p.theme : "system",
            notif: p.notif === true,
            lock,
            installHidden: p.installHidden === true,
            sms: p.sms === true,
          },
        };
      },
    },
  ),
);

export const exportData = () => {
  const s = useStore.getState();
  return { app: "nivo", v: 2, exportedAt: new Date().toISOString(), ...Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) };
};
