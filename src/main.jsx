import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import "./lib/install.js";
import App from "./App.jsx";
import { useNav } from "./nav.js";
import { useStore } from "./store.js";
import { isNative, setupNative } from "./lib/native.js";
import { installRipple } from "./ui/ripple.js";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

setupNative();
installRipple();
if (import.meta.env.DEV) window.__nivo = { useNav, useStore };

// Offline support and "new version" prompt (website, production builds only).
if ("serviceWorker" in navigator && import.meta.env.PROD && !isNative()) {
  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const offer = (w) => useNav.getState().say("A new version is available", { label: "Update", run: () => w.postMessage("skipWaiting") });
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) offer(w);
        });
      });
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        location.reload();
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    } catch {
      /* offline support unavailable */
    }
  });
}
