import { useEffect, useReducer } from "react";

// Android Chrome fires beforeinstallprompt; iPhone needs "Add to Home Screen" from Safari's share menu.
let deferred = null;
const subs = new Set();
const ping = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    ping();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    ping();
  });
}

export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function useInstall() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    subs.add(force);
    return () => subs.delete(force);
  }, []);
  return {
    standalone: isStandalone(),
    ios: isIOS(),
    canPrompt: !!deferred,
    prompt: async () => {
      if (!deferred) return false;
      deferred.prompt();
      const r = await deferred.userChoice.catch(() => null);
      deferred = null;
      ping();
      return r?.outcome === "accepted";
    },
  };
}
