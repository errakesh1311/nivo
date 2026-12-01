import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { CircleUserRound, Gauge as GaugeIcon, Gift, House } from "lucide-react";
import { useStore } from "./store.js";
import { useNav, vibrate } from "./nav.js";
import { useData } from "./hooks.js";
import { key, nick, reminderPlan, reminderSnapshot } from "./lib/core.js";
import { rupee } from "./lib/format.js";
import { autoFillFromSms } from "./lib/smsSync.js";
import { isNative, onBackButton, scheduleReminders, setBarsTheme } from "./lib/native.js";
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
import SmsSheet from "./sheets/SmsSheet.jsx";
import BillForm from "./sheets/BillForm.jsx";
import { Confirm, InstallHelp, PickCard, PinSheet, Receipt, ReminderSheet, ScoreForm, ScratchSheet } from "./sheets/MoreSheets.jsx";

const SHEETS = { card: CardForm, bill: BillForm, pick: PickCard, remind: ReminderSheet, score: ScoreForm, pin: PinSheet, install: InstallHelp, confirm: Confirm, receipt: Receipt, scratch: ScratchSheet, sms: SmsSheet };
const SCREENS = { card: CardDetail, pay: Checkout, jackpot: Jackpot };
const TABS = [
  { id: "home", label: "Home", Icon: House, C: Home },
  { id: "rewards", label: "Rewards", Icon: Gift, C: Rewards },
  { id: "score", label: "Score", Icon: GaugeIcon, C: Score },
  { id: "profile", label: "Profile", Icon: CircleUserRound, C: Profile },
];

// Light, dark or follow the phone. Also keeps the browser bar and Android status bar in step.
function useTheme(theme) {
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      if (theme === "system") root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", theme);
      const dark = theme === "dark" || (theme === "system" && !!mq?.matches);
      const bg = dark ? "#131316" : "#fcf8fd";
      root.style.background = bg;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bg));
      setBarsTheme(dark);
    };
    apply();
    mq?.addEventListener?.("change", apply);
    return () => mq?.removeEventListener?.("change", apply);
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
  const { setTab, open } = useNav.getState();
  const d = useData();
  const [locked, unlock] = useLock(profile.lock);
  const refs = useRef({});
  useTheme(profile.theme);

  // Android back button: close the sheet or screen on top, then go to Home, then leave the app.
  useEffect(() => onBackButton(() => {
    const s = useNav.getState();
    if (s.sheet || s.stack.length) { history.back(); return true; }
    if (s.tab !== "home" && useStore.getState().profile.onboarded) { s.setTab("home"); return true; }
    return false;
  }), []);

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

  // Bills from SMS: on open and whenever the app comes back to the front, add bills the bank sent by SMS.
  useEffect(() => {
    if (!isNative() || !profile.sms || !profile.onboarded || locked) return;
    let last = 0;
    let busy = false;
    const run = async () => {
      if (document.hidden || busy || Date.now() - last < 60000) return;
      busy = true;
      last = Date.now();
      try {
        const added = await autoFillFromSms();
        if (added.length === 1) useNav.getState().say(`Bill added from SMS: ${nick(added[0].card)}, ${rupee(added[0].sms.amount)}`);
        else if (added.length > 1) useNav.getState().say(`${added.length} bills added from SMS`);
      } finally {
        busy = false;
      }
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => document.removeEventListener("visibilitychange", run);
  }, [profile.sms, profile.onboarded, locked]);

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
              <span className="ind"><Icon size={24} strokeWidth={tab === id ? 2.2 : 1.8} /></span>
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
                initial={{ x: 56, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 56, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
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
