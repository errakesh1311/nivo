import { useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { APP } from "../config.js";
import { useNav } from "../nav.js";
import { CoinIcon } from "./kit.jsx";

export function Toast() {
  const toast = useNav((s) => s.toast);
  const hush = useNav((s) => s.hush);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(hush, toast.action ? 6000 : 3200);
    return () => clearTimeout(id);
  }, [toast, hush]);
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.key}
          className="toast"
          role="status"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ type: "spring", damping: 26, stiffness: 380 }}
        >
          <span>{toast.text}</span>
          {toast.action && (
            <button
              className="link"
              onClick={() => {
                toast.action.run();
                hush();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Coin({ i }) {
  const x = useMemo(() => (Math.random() - 0.5) * 280, []);
  const r = useMemo(() => (Math.random() - 0.5) * 540, []);
  const y = useMemo(() => -180 - Math.random() * 140, []);
  return (
    <motion.i
      className="coin"
      initial={{ y: 260, x: 0, opacity: 0, scale: 0.6 }}
      animate={{ y, x, opacity: [0, 1, 1, 0], scale: 1, rotate: r }}
      transition={{ duration: 1.4, delay: i * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
    />
  );
}

// Coins flying up with a "+N" card. celebrate(pts, text) shows it.
export function Burst() {
  const burst = useNav((s) => s.burst);
  const calm = useNav((s) => s.calm);
  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(calm, 2100);
    return () => clearTimeout(id);
  }, [burst, calm]);
  return (
    <AnimatePresence>
      {burst && (
        <motion.div key={burst.key} className="burst" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {Array.from({ length: 16 }, (_, i) => (
            <Coin key={i} i={i} />
          ))}
          <motion.div className="burst-card" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 14, stiffness: 260 }}>
            <CoinIcon size={34} />
            <b className="num">+{burst.pts.toLocaleString("en-IN")}</b>
            <span className="small muted">{burst.text || `${APP.coins} added`}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
