// Features of the Android app (Capacitor). On the website every function here does nothing.
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();
export const isAndroidWeb = () => !isNative() && /android/i.test(navigator.userAgent);

export async function setupNative() {
  if (!isNative()) return;
  try { const { SplashScreen } = await import("@capacitor/splash-screen"); await SplashScreen.hide(); } catch { /* no splash plugin */ }
}

// Status bar and gesture bar icons: light icons on the dark theme, dark icons on the light theme.
export function setBarsTheme(dark) {
  if (!isNative()) return;
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

// Calls the handler when the Android back button or gesture is used. If it returns false, the app goes to the background.
export function onBackButton(handler) {
  if (!isNative()) return () => {};
  let sub = null;
  let gone = false;
  import("@capacitor/app")
    .then(({ App }) => App.addListener("backButton", () => { if (!handler()) App.minimizeApp(); }))
    .then((h) => { if (gone) h.remove(); else sub = h; })
    .catch(() => {});
  return () => { gone = true; sub?.remove(); };
}

// Saves a text file to the app's cache and opens the share sheet (Drive, WhatsApp, Files…).
export async function shareFile(name, text) {
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");
  const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, files: [res.uri] });
}

/* ---------- reminder notifications ---------- */
const LN = () => import("@capacitor/local-notifications").then((m) => m.LocalNotifications);
const mapPerm = (p) => (p === "granted" ? "granted" : p === "denied" ? "denied" : "default");

export async function notifPermission() {
  try { return mapPerm((await (await LN()).checkPermissions()).display); } catch { return "unsupported"; }
}
export async function requestNotif() {
  try { return mapPerm((await (await LN()).requestPermissions()).display); } catch { return "unsupported"; }
}

// Replaces every scheduled reminder with the plan (see reminderPlan in core.js).
export async function scheduleReminders(plan) {
  if (!isNative()) return;
  try {
    const ln = await LN();
    const pending = await ln.getPending();
    if (pending.notifications.length) await ln.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (!plan.length || (await ln.checkPermissions()).display !== "granted") return;
    await ln.schedule({
      notifications: plan.map((x) => ({ id: x.id, title: x.title, body: x.body, schedule: { at: x.at, allowWhileIdle: true }, smallIcon: "ic_stat_nivo", iconColor: "#4E3BF3" })),
    });
  } catch { /* plugin missing in an older shell */ }
}

export async function testNativeNotif(name) {
  const ln = await LN();
  await ln.schedule({ notifications: [{ id: 7, title: `${name} reminder`, body: "This is how we'll remind you before a bill is due.", schedule: { at: new Date(Date.now() + 1500) }, smallIcon: "ic_stat_nivo", iconColor: "#4E3BF3" }] });
}

/* ---------- bill SMS (Nivo's own SmsInbox plugin, android/app/src/main/java/.../SmsInboxPlugin.java) ---------- */
const SmsInbox = registerPlugin("SmsInbox");

// Reads card bill SMS from the last `days` days, on the phone. With ask, Android shows its permission dialog first.
// state: granted | prompt (not allowed yet) | denied (turned off, needs Android settings) | unsupported
export async function readBillSms({ ask = false, days = 45 } = {}) {
  if (!isNative()) {
    // Development only (removed from production builds): lets the tests feed sample SMS to the website.
    if (import.meta.env.DEV && Array.isArray(window.__nivoFakeSms)) return { state: "granted", messages: window.__nivoFakeSms };
    return { state: "unsupported", messages: [] };
  }
  try {
    let state = (await SmsInbox.checkPermissions()).sms;
    if (state !== "granted" && ask) state = (await SmsInbox.requestPermissions({ permissions: ["sms"] })).sms;
    if (state !== "granted") return { state: state === "denied" ? "denied" : "prompt", messages: [] };
    const res = await SmsInbox.read({ days });
    return { state: "granted", messages: Array.isArray(res?.messages) ? res.messages : [] };
  } catch {
    return { state: "unsupported", messages: [] };
  }
}

export const openAppSettings = () => SmsInbox.openSettings().catch(() => {});
