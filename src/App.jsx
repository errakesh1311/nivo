import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Gauge as GaugeIcon, Gift, House } from "lucide-react";
import { useStore } from "./store.js";
import { useNav, vibrate } from "./nav.js";
import { useData } from "./hooks.js";
import { key, reminderPlan, reminderSnapshot } from "./lib/core.js";
import { isNative, scheduleReminders } from "./lib/native.js";
import { notifyDue, saveSnapshot } from "./lib/notify.js";
import Home from "./screens/Home.jsx";
import CardDetail from "./screens/CardDetail.jsx";
import Checkout from "./screens/Checkout.jsx";
import { Jackpot, Rewards } from "./screens/Rewards.jsx";
import Score from "./screens/Score.jsx";
import Profile from "./screens/Profile.jsx";
import Onboarding from "./screens/Onboarding.jsx";
import Lock from "./screens/Lock.jsx";
import SheetHost from "./ui/Sheet.jsx";
import { Burst, Toast } from "./ui/Overlays.jsx";
import CardForm from "./sheets/CardForm.jsx";
import BillForm from "./sheets/BillForm.jsx";
import { Confirm, InstallHelp, PickCard, PinSheet, Receipt, ReminderSheet, ScoreForm, ScratchSheet } from "./sheets/MoreSheets.jsx";

const SHEETS = { card: CardForm, bill: BillForm, pick: PickCard, remind: ReminderSheet, score: ScoreForm, pin: PinSheet, install: InstallHelp, confirm: Confirm, receipt: Receipt, scratch: ScratchSheet };
const SCREENS = { card: CardDetail, pay: Checkout, jackpot: Jackpot, profile: Profile };
const TABS = [
  { id: "home", label: "Home", Icon: House, C: Home },
  { id: "rewards", label: "Rewards", Icon: Gift, C: Rewards },
  { id: "score", label: "Score", Icon: GaugeIcon, C: Score },
];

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
  const { setTab, open } = useNav.getState();
  const d = useData();
  const [locked, unlock] = useLock(profile.lock);
  const refs = useRef({});

  // Keep the service worker's reminder list fresh; show due reminders while the app is open.
  useEffect(() => {
    const items = reminderSnapshot(d.cards, d.bills, d.t);
    if (isNative()) {
      scheduleReminders(profile.notif ? reminderPlan(d.cards, d.bills, d.t) : []);
      return;
    }
    saveSnapshot(items);
    if (profile.notif) notifyDue(items, key(d.t));
  }, [d.cards, d.bills, d.t, profile.notif]);

  // Home screen shortcuts: /?action=pay or /?action=rewards
  useEffect(() => {
    if (!profile.onboarded || locked) return;
    const a = new URLSearchParams(location.search).get("action");
    if (!a) return;
    history.replaceState(history.state, "", location.pathname);
    if (a === "pay" && useStore.getState().cards.length) open("pick");
    if (a === "rewards") setTab("rewards");
  }, [profile.onboarded, locked, open, setTab]);

  function goTab(id) {
    if (id === tab) refs.current[id]?.scrollTo({ top: 0, behavior: "smooth" });
    else setTab(id);
    vibrate(5);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        {TABS.map(({ id, C }) => (
          <section key={id} ref={(el) => (refs.current[id] = el)} className={"tab" + (tab === id ? " on" : "")} inert={tab !== id} aria-hidden={tab !== id}>
            <C />
          </section>
        ))}

        <nav className="tabbar" aria-label="Main">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} className="tb" aria-current={tab === id ? "page" : undefined} onClick={() => goTab(id)}>
              <Icon size={22} strokeWidth={tab === id ? 2.3 : 1.9} />
              {label}
            </button>
          ))}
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
