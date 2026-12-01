import { useEffect, useMemo, useState } from "react";
import { useStore } from "./store.js";
import { coinTotal, duesList, streak, today } from "./lib/core.js";

export function useToday() {
  const [t, setT] = useState(today);
  useEffect(() => {
    const tick = () => {
      const n = today();
      setT((o) => (o.getTime() === n.getTime() ? o : n));
    };
    const id = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return t;
}

export function useData() {
  const cards = useStore((s) => s.cards);
  const bills = useStore((s) => s.bills);
  const spends = useStore((s) => s.spends);
  const scores = useStore((s) => s.scores);
  const t = useToday();
  return useMemo(
    () => ({ cards, bills, spends, scores, t, dues: duesList(cards, bills, t), coins: coinTotal(cards, bills), streak: streak(cards, bills, t) }),
    [cards, bills, spends, scores, t],
  );
}

// Flips to true one frame after mount, so CSS transitions can animate from zero.
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setM(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return m;
}

// Animated number for hero figures.
export function useCount(value, ms = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setV(value);
      return;
    }
    let raf, start;
    const from = 0;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(from + (value - from) * e);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return v;
}
