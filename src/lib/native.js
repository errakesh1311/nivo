// Features of the Android app (Capacitor). On the website every function here does nothing.
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();
export const isAndroidWeb = () => !isNative() && /android/i.test(navigator.userAgent);

export async function setupNative() {
  if (!isNative()) return;
  try { await SystemBars.setStyle({ style: SystemBarsStyle.Dark }); } catch { /* older shell */ }
  try { const { SplashScreen } = await import("@capacitor/splash-screen"); await SplashScreen.hide(); } catch { /* no splash plugin */ }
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
      notifications: plan.map((x) => ({ id: x.id, title: x.title, body: x.body, schedule: { at: x.at, allowWhileIdle: true }, smallIcon: "ic_stat_nivo", iconColor: "#E9C46A" })),
    });
  } catch { /* plugin missing in an older shell */ }
}

export async function testNativeNotif(name) {
  const ln = await LN();
  await ln.schedule({ notifications: [{ id: 7, title: `${name} reminder`, body: "This is how we'll remind you before a bill is due.", schedule: { at: new Date(Date.now() + 1500) }, smallIcon: "ic_stat_nivo", iconColor: "#E9C46A" }] });
}
