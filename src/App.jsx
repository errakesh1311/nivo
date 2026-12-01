import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ChartPie, CreditCard, House, Plus, Wallet } from "lucide-react";
import { useStore } from "./store.js";
import { useNav, vibrate } from "./nav.js";
import { useData } from "./hooks.js";
import { key, reminderSnapshot } from "./lib/core.js";
import { notifyDue, saveSnapshot } from "./lib/notify.js";
import Home from "./screens/Home.jsx";
import { CardDetail, Cards } from "./screens/Cards.jsx";
import Spends from "./screens/Spends.jsx";
import Insights from "./screens/Insights.jsx";
import { BestCard, Profile, Rewards } from "./screens/More.jsx";
import Onboarding from "./screens/Onboarding.jsx";
import Lock from "./screens/Lock.jsx";
import SheetHost from "./ui/Sheet.jsx";
import { Burst, Toast } from "./ui/Overlays.jsx";
import CardForm from "./sheets/CardForm.jsx";
import SpendForm from "./sheets/SpendForm.jsx";
import { BillForm, PayForm } from "./sheets/BillForms.jsx";
import { AddMenu, Confirm, InstallHelp, PickCard, PinSheet, ReminderSheet, ScoreForm } from "./sheets/MoreSheets.jsx";

const SHEETS = { card: CardForm, spend: SpendForm, bill: BillForm, pay: PayForm, add: AddMenu, pick: PickCard, remind: ReminderSheet, score: ScoreForm, pin: PinSheet, install: InstallHelp, confirm: Confirm };
const SCREENS = { card: CardDetail, best: BestCard, rewards: Rewards, profile: Profile };
const TABS = [
  { id: "home", label: "Home", Icon: House, C: Home },
  { id: "cards", label: "Cards", Icon: CreditCard, C: Cards },
  { id: "add" },
  { id: "spends", label: "Kharcha", Icon: Wallet, C: Spends },
  { id: "insights", label: "Insights", Icon: ChartPie, C: Insights },
];

function useTheme(theme) {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0d0c18" : "#f4f3fa");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}

// Locks on start and again after a minute in the background.
function useLock(lock) {
  const [locked, setLocked] = useState(!!lock);
  useEffect(() => {
    if (!lock) {
      setLocked(false);
      return;
    }
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60000) setLocked(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [lock]);
  return [locked, () => setLocked(false)];
}

export default function App() {
  const profile = useStore((s) => s.profile);
  const tab = useNav((s) => s.tab);
  const stack = useNav((s) => s.stack);
  const { setTab, open, push } = useNav.getState();
  const d = useData();
  const [locked, unlock] = useLock(profile.lock);
  const refs = useRef({});
  useTheme(profile.theme);

  // Keep the service worker's reminder list fresh; show due reminders while the app is open.
  useEffect(() => {
    const items = reminderSnapshot(d.cards, d.bills, d.t);
    saveSnapshot(items);
    if (profile.notif) notifyDue(items, key(d.t));
  }, [d.cards, d.bills, d.t, profile.notif]);

  // Home screen shortcuts: /?action=spend or /?action=best
  useEffect(() => {
    if (!profile.onboarded || locked) return;
    const a = new URLSearchParams(location.search).get("action");
    if (!a) return;
    history.replaceState(history.state, "", location.pathname);
    if (a === "spend") open("spend");
    if (a === "best") push("best");
  }, [profile.onboarded, locked, open, push]);

  function goTab(id) {
    if (id === tab) refs.current[id]?.scrollTo({ top: 0, behavior: "smooth" });
    else setTab(id);
    vibrate(5);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        {TABS.filter((t) => t.C).map(({ id, C }) => (
          <section key={id} ref={(el) => (refs.current[id] = el)} className={"tab" + (tab === id ? " on" : "")} inert={tab !== id} aria-hidden={tab !== id}>
            <C />
          </section>
        ))}

        <nav className="tabbar" aria-label="Main">
          {TABS.map(({ id, label, Icon }) =>
            id === "add" ? (
              <button key="add" className="fab" aria-label="Naya jodo: kharcha, card ya payment" onClick={() => { vibrate(8); open("add"); }}>
                <Plus size={28} strokeWidth={2.6} />
              </button>
            ) : (
              <button key={id} className="tb" aria-current={tab === id ? "page" : undefined} onClick={() => goTab(id)}>
                <Icon size={23} strokeWidth={tab === id ? 2.4 : 2} />
                {label}
              </button>
            ),
          )}
        </nav>

        <AnimatePresence>
          {stack.map((s, i) => {
            const S = SCREENS[s.screen];
            return (
              <motion.div
                key={s.key}
                className="pushed"
                style={{ zIndex: 30 + i }}
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 34, stiffness: 320 }}
              >
                {S ? <S {...s.props} /> : null}
              </motion.div>
            );
          })}
        </AnimatePresence>

        <SheetHost render={(sh) => { const C = SHEETS[sh.type]; return C ? <C {...sh.props} /> : null; }} />
        <Toast />
        <Burst />
        {!profile.onboarded && <Onboarding />}
        {profile.onboarded && locked && <Lock onOpen={unlock} />}
      </div>
    </MotionConfig>
  );
}
