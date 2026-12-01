import { create } from "zustand";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

// UI state: tabs, pushed screens, one sheet at a time, toasts.
// Pushed screens and sheets add a browser history entry so the phone's back button closes them.
let skip = 0;
const pushEntry = () => history.pushState({ nivo: Date.now() }, "");
const popEntry = () => {
  skip++;
  history.back();
};

export const useNav = create((set, get) => ({
  tab: "home",
  stack: [],
  sheet: null,
  toast: null,
  burst: null,
  setTab: (tab) => set({ tab }),
  push: (screen, props = {}) => {
    pushEntry();
    set((s) => ({ stack: [...s.stack, { screen, props, key: Date.now() }] }));
  },
  // Turn the open sheet into a pushed screen, reusing the sheet's history entry.
  swap: (screen, props = {}) => {
    if (!get().sheet) return get().push(screen, props);
    set((s) => ({ sheet: null, stack: [...s.stack, { screen, props, key: Date.now() }] }));
  },
  pop: () => {
    if (!get().stack.length) return;
    set((s) => ({ stack: s.stack.slice(0, -1) }));
    popEntry();
  },
  open: (type, props = {}) => {
    if (!get().sheet) pushEntry();
    set({ sheet: { type, props, key: Date.now() } });
  },
  close: () => {
    if (!get().sheet) return;
    set({ sheet: null });
    popEntry();
  },
  // Close the sheet and the screen under it with one history step (e.g. after deleting a card).
  closeAndPop: () => {
    const s = get();
    const n = (s.sheet ? 1 : 0) + (s.stack.length ? 1 : 0);
    set({ sheet: null, stack: s.stack.slice(0, -1) });
    if (n) {
      skip++;
      history.go(-n);
    }
  },
  say: (text, action) => set({ toast: { text, action, key: Date.now() } }),
  hush: () => set({ toast: null }),
  celebrate: (pts, text) => set({ burst: { pts, text, key: Date.now() } }),
  calm: () => set({ burst: null }),
}));

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (skip > 0) {
      skip--;
      return;
    }
    const s = useNav.getState();
    if (s.sheet) useNav.setState({ sheet: null });
    else if (s.stack.length) useNav.setState({ stack: s.stack.slice(0, -1) });
  });
}

export const vibrate = (ms = 10) => {
  try {
    if (Capacitor.isNativePlatform()) {
      const total = Array.isArray(ms) ? ms.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) : ms;
      if (total <= 12) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      else Haptics.vibrate({ duration: Math.min(total, 120) }).catch(() => {});
      return;
    }
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};
