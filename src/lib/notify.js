// Due-date notifications. The app writes a small snapshot into Cache Storage;
// the service worker reads it on periodic background sync (Android, installed app)
// and the app itself checks it every time it opens.
const DATA = "nivo-data";
const DUES = "/__nivo/dues.json";
const SHOWN = "/__nivo/shown.json";

export const canNotify = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
export const notifState = () => (canNotify() ? Notification.permission : "unsupported");

const ready = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("no service worker")), 4000))]);

export async function registerPeriodic() {
  try {
    const reg = await ready();
    if (!("periodicSync" in reg)) return false;
    const st = await navigator.permissions.query({ name: "periodic-background-sync" });
    if (st.state !== "granted") return false;
    await reg.periodicSync.register("nivo-dues", { minInterval: 12 * 60 * 60 * 1000 });
    return true;
  } catch {
    return false;
  }
}

export async function enableNotifs() {
  if (!canNotify()) return "unsupported";
  const p = await Notification.requestPermission();
  if (p === "granted") registerPeriodic();
  return p;
}

export async function saveSnapshot(items) {
  try {
    const c = await caches.open(DATA);
    await c.put(DUES, new Response(JSON.stringify({ at: Date.now(), items }), { headers: { "content-type": "application/json" } }));
  } catch {
    /* storage not available */
  }
}

export async function notifyDue(items, todayKey) {
  if (!canNotify() || Notification.permission !== "granted") return 0;
  try {
    const reg = await ready();
    const c = await caches.open(DATA);
    const hit = await c.match(SHOWN);
    const shown = hit ? await hit.json() : {};
    let n = 0;
    for (const it of items) {
      if (it.from > todayKey || shown[it.id] === todayKey) continue;
      await reg.showNotification(it.title, { body: it.body, tag: it.id, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { url: "/" } });
      shown[it.id] = todayKey;
      n++;
    }
    await c.put(SHOWN, new Response(JSON.stringify(shown)));
    return n;
  } catch {
    return 0;
  }
}

export async function testNotif(name) {
  const reg = await ready();
  await reg.showNotification(`${name} reminder`, { body: "This is how we'll remind you before a bill is due.", icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: "nivo-test" });
}

export async function clearNotifData() {
  try {
    await caches.delete(DATA);
  } catch {
    /* ignore */
  }
}
