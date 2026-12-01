import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store.js";
import { coinBalance, duesList, lifetime, streak, tierOf, today, totals } from "./lib/core.js";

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
  const payments = useStore((s) => s.payments);
  const scratch = useStore((s) => s.scratch);
  const coinLog = useStore((s) => s.coinLog);
  const scores = useStore((s) => s.scores);
  const t = useToday();
  return useMemo(() => {
    const dues = duesList(cards, bills, t);
    const life = lifetime(payments, coinLog);
    return {
      cards, bills, payments, scratch, coinLog, scores, t, dues,
      total: totals(dues),
      balance: coinBalance(payments, coinLog),
      life,
      tier: tierOf(life),
      streak: streak(cards, bills, t),
      unscratched: scratch.filter((x) => !x.done),
    };
  }, [cards, bills, payments, scratch, coinLog, scores, t]);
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

// Animated number for hero figures. Counts from the value it last showed, so updates roll instead of restarting.
export function useCount(value, ms = 700) {
  const [v, setV] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      shown.current = value;
      setV(value);
      return;
    }
    let raf, start;
    const from = shown.current;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / ms);
      const nv = from + (value - from) * (1 - Math.pow(1 - p, 3));
      shown.current = nv;
      setV(nv);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return v;
}
