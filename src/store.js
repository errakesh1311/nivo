import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { cleanState } from "./lib/core.js";
import { demoState } from "./lib/demo.js";

export const PROFILE = { name: "", onboarded: false, consentAt: null, theme: "system", notif: false, lock: null, installHidden: false };
const EMPTY = { cards: [], bills: {}, spends: [], scores: [] };

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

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
    (set) => ({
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
          return { cards: s.cards.filter((c) => c.id !== id), bills, spends: s.spends.filter((x) => x.cardId !== id) };
        }),
      restore: (snap) => set(() => snap),

      setBill: (cardId, dueKey, patch) =>
        set((s) => {
          const cb = { ...(s.bills[cardId] || {}) };
          const cur = cb[dueKey] || { amount: null, minDue: null, paid: 0, paidOn: null, full: false };
          cb[dueKey] = { ...cur, ...patch };
          return { bills: { ...s.bills, [cardId]: cb } };
        }),
      clearBill: (cardId, dueKey) =>
        set((s) => {
          const cb = { ...(s.bills[cardId] || {}) };
          delete cb[dueKey];
          return { bills: { ...s.bills, [cardId]: cb } };
        }),

      saveSpend: (x) =>
        set((s) => {
          const i = s.spends.findIndex((y) => y.id === x.id);
          const spends = [...s.spends];
          if (i >= 0) spends[i] = x;
          else spends.push(x);
          return { spends };
        }),
      deleteSpend: (id) => set((s) => ({ spends: s.spends.filter((x) => x.id !== id) })),

      saveScore: (x) => set((s) => ({ scores: [...s.scores.filter((y) => y.id !== x.id), x] })),
      deleteScore: (id) => set((s) => ({ scores: s.scores.filter((x) => x.id !== id) })),

      loadDemo: () =>
        set((s) => {
          const d = demoState();
          return { cards: [...s.cards.filter((c) => !c.demo), ...d.cards], bills: { ...s.bills, ...d.bills }, spends: [...s.spends.filter((x) => !x.demo), ...d.spends], scores: [...s.scores.filter((x) => !x.demo), ...d.scores] };
        }),
      clearDemo: () =>
        set((s) => {
          const demoIds = new Set(s.cards.filter((c) => c.demo).map((c) => c.id));
          return {
            cards: s.cards.filter((c) => !c.demo),
            bills: Object.fromEntries(Object.entries(s.bills).filter(([id]) => !demoIds.has(id))),
            spends: s.spends.filter((x) => !x.demo && !demoIds.has(x.cardId)),
            scores: s.scores.filter((x) => !x.demo),
          };
        }),
      importData: (o) => set(() => cleanState(o)),
      wipe: () => set(() => ({ profile: { ...PROFILE }, ...EMPTY })),
    }),
    {
      name: "nivo:v1",
      version: 1,
      storage: safeStorage,
      partialize: (s) => ({ profile: s.profile, cards: s.cards, bills: s.bills, spends: s.spends, scores: s.scores }),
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
            theme: ["system", "light", "dark"].includes(p.theme) ? p.theme : "system",
            notif: p.notif === true,
            lock,
            installHidden: p.installHidden === true,
          },
        };
      },
    },
  ),
);

export const exportData = () => {
  const s = useStore.getState();
  return { app: "nivo", v: 1, exportedAt: new Date().toISOString(), cards: s.cards, bills: s.bills, spends: s.spends, scores: s.scores };
};
