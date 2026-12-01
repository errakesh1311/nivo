// Bills from SMS, end to end, against the dev server (the SMS reader is faked there; the Android app reads the real inbox).
// Usage: npx vite --port 5174 --strictPort & node tests/e2e-sms.mjs
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const URL0 = process.env.URL || "http://localhost:5174/";
const OUT = "tests/out";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const ok = (m) => console.log("ok  " + m);
const fail = (m) => { console.log("FAIL " + m); process.exitCode = 1; };

const day = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dmy = (d) => `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
const A = day(6), B = day(10), C = day(12);
const since = day(-30);

const state = {
  profile: { name: "Rakesh Kumar", onboarded: true, consentAt: since.toISOString(), since: since.toISOString(), theme: "system", notif: false, lock: null, installHidden: true, sms: false },
  cards: [
    { id: "a1", bank: "HDFC Bank", name: "Regalia", l4: "1234", net: "Visa", color: "midnight", due: A.getDate(), rem: 3, createdAt: key(since), demo: false },
    { id: "b1", bank: "ICICI Bank", name: "Amazon Pay", l4: "4321", net: "Visa", color: "sun", due: B.getDate(), rem: 3, createdAt: key(since), demo: false },
  ],
  bills: { b1: { [key(B)]: { amount: 3000, minDue: null, paid: 0, paidOn: null, full: false } } },
  payments: [], scratch: [], coinLog: [], scores: [],
};
const now = Date.now();
const messages = [
  { id: "1", from: "VM-HDFCBK", date: now - 864e5, body: `Statement for HDFC Bank Credit Card ending 1234 is sent to your email. Total Amt Due: Rs.12,345.67 Min Amt Due: Rs.620.00 Payment Due Date: ${dmy(A)}.` },
  { id: "2", from: "AD-ICICIT-S", date: now - 2 * 864e5, body: `ICICI Bank Credit Card XX4321 Statement is sent to ab***@gmail.com. Total amount of Rs 8,210.00 or minimum amount of Rs 410.00 is due by ${dmy(B)}.` },
  { id: "3", from: "JD-AXISBK", date: now - 3 * 864e5, body: `Statement for your Axis Bank Credit Card no. XX9012 has been generated. Total Amount Due: INR 4,999.00. Minimum Amount Due: INR 250. Due Date: ${dmy(C)}` },
  { id: "4", from: "VM-HDFCBK", date: now - 4 * 864e5, body: "Rs 500 spent on HDFC Bank Card XX1234 at AMAZON. Avl Limit: INR 1,20,000" },
];

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=en-IN"] });
const page = await browser.newPage();
await page.emulate({
  viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) errors.push("console: " + m.text()); });
await page.evaluateOnNewDocument((s, msgs) => {
  if (!localStorage.getItem("nivo:v1")) localStorage.setItem("nivo:v1", JSON.stringify({ state: s, version: 2 }));
  window.__nivoFakeSms = msgs;
}, state, messages);

const shot = async (name) => { await sleep(450); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const click = async (sel) => {
  const el = await page.waitForSelector(sel, { visible: true, timeout: 5000 });
  await el.evaluate((e) => e.scrollIntoView({ block: "center", inline: "nearest" }));
  await sleep(150);
  await el.click();
  await sleep(350);
};
const has = async (t) => (await page.evaluate(() => document.body.innerText)).toLowerCase().includes(t.toLowerCase());
const expect = async (t, label) => ((await has(t)) ? ok(label || `sees "${t}"`) : fail(label || `missing "${t}"`));
const store = () => page.evaluate(() => window.__nivo.useStore.getState());

try {
  await page.goto(URL0, { waitUntil: "networkidle0" });
  await sleep(800);
  await expect("Bill not added yet", "HDFC card starts without a bill");
  await page.evaluate(() => window.__nivo.useNav.getState().open("sms"));
  await sleep(500);
  await expect("Stays on this phone", "SMS intro explains privacy");
  await shot("30-sms-intro");
  await click(".sheet-foot button::-p-text(Allow SMS access)");
  await sleep(600);
  await expect("Found in your SMS", "review list");
  await expect("₹12,346 due", "HDFC bill read from SMS");
  await expect("Nivo has ₹3,000 for this bill", "ICICI amount differs");
  await expect("Axis Bank ••9012", "card not in Nivo");
  (await has("₹500")) ? fail("a spend SMS was read as a bill") : ok("spend SMS ignored");
  const toggles = await page.$$eval(".sheet .sms-row .toggle", (els) => els.map((e) => e.getAttribute("aria-checked")));
  toggles.join(",") === "true,false" ? ok("new bill on, changed amount off by default") : fail("toggles " + toggles.join(","));
  await shot("31-sms-review");
  await click(".sheet-foot button::-p-text(Add 1 bill)");
  await sleep(500);
  let s = await store();
  s.bills.a1?.[key(A)]?.amount === 12345.67 && s.bills.a1[key(A)].minDue === 620 ? ok("HDFC bill saved with total and minimum") : fail("HDFC bill not saved");
  s.bills.b1[key(B)].amount === 3000 ? ok("ICICI amount left as the user entered it") : fail("ICICI amount changed");
  s.profile.sms === true ? ok("bills from SMS turned on") : fail("profile.sms not on");
  await expect("Bill added from SMS", "snackbar");
  await sleep(700);
  await expect("₹12,346", "Home shows the SMS bill");
  await shot("32-home-after-sms");

  // A card that isn't in Nivo yet: Add card opens the form filled in, and the bill comes along
  await page.evaluate(() => window.__nivo.useNav.getState().open("sms"));
  await sleep(900);
  await click(".sheet .sms-row button::-p-text(Add card)");
  await sleep(500);
  const form = await page.evaluate(() => ({ bank: document.querySelector("#c-bank").value, l4: document.querySelector("#c-l4").value, due: document.querySelector("#c-due").value }));
  form.bank === "Axis Bank" && form.l4 === "9012" && form.due === String(C.getDate()) ? ok("card form filled from SMS") : fail("prefill " + JSON.stringify(form));
  await shot("33-sms-add-card");
  await click(".sheet-foot button.pop");
  await sleep(600);
  s = await store();
  const axis = s.cards.find((c) => c.l4 === "9012");
  axis && s.bills[axis.id]?.[key(C)]?.amount === 4999 ? ok("new card saved with its SMS bill") : fail("new card bill missing");
} catch (e) {
  fail("exception: " + e.message);
  await page.screenshot({ path: `${OUT}/zz-sms-error.png` }).catch(() => {});
} finally {
  if (errors.length) { console.log("JS errors:\n" + errors.join("\n")); process.exitCode = 1; }
  else console.log("no JS errors");
  await browser.close();
}
