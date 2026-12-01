// End-to-end smoke test: drives the production build in headless Chrome at phone size.
// Usage: npm run build && npx vite preview --port 4173 & node tests/e2e.mjs
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const URL0 = process.env.URL || "http://localhost:4173/";
const OUT = "tests/out";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const steps = [];
const ok = (m) => { steps.push("ok  " + m); console.log("ok  " + m); };
const fail = (m) => { steps.push("FAIL " + m); console.log("FAIL " + m); process.exitCode = 1; };

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=en-IN"],
});
const page = await browser.newPage();
await page.emulate({
  viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|fonts\.g/.test(m.text())) errors.push("console: " + m.text()); });

const shot = async (name) => { await sleep(450); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const click = async (sel) => { await page.waitForSelector(sel, { visible: true, timeout: 5000 }); await page.click(sel); await sleep(350); };
const text = async () => page.evaluate(() => document.body.innerText);
const has = async (t) => (await text()).includes(t);
const expect = async (t, label) => ((await has(t)) ? ok(label || `sees "${t}"`) : fail(label || `missing "${t}"`));
const typeIn = async (sel, v) => { await page.waitForSelector(sel, { visible: true }); await page.focus(sel); await page.$eval(sel, (el) => el.select()); await page.type(sel, v); };
const select = async (sel, v) => page.select(sel, v);
const scrollTab = async (y) => page.evaluate((y) => { const t = document.querySelector(".tab.on"); if (t) t.scrollTop = y; }, y);
const scrollPushed = async (y) => page.evaluate((y) => { const p = [...document.querySelectorAll(".pushed")].pop(); if (p) p.scrollTop = y; }, y);

try {
  await page.goto(URL0, { waitUntil: "networkidle0" });
  await expect("Saare credit cards, ek jagah", "onboarding slide 1");
  await shot("01-onboarding");
  await click("button::-p-text(Aage)");
  await click("button::-p-text(Aage)");
  await click("button::-p-text(Shuru karein)");
  await typeIn("input.input", "Rakesh Kumar");
  await click("button::-p-text(Aage)");
  await expect("Tumhara data, tumhara phone", "privacy step");
  const disabled = await page.$eval("button.btn.block", (b) => b.disabled);
  disabled ? ok("continue disabled until consent") : fail("consent not enforced");
  await click(".check input");
  await shot("02-privacy");
  await click("button::-p-text(Aage)");
  await expect("App lock lagayein?", "lock step");
  await click("button::-p-text(Baad me)");
  await expect("Sab set hai, Rakesh!", "done step uses first name");
  await click("button::-p-text(Sample data se dekho)");
  await sleep(600);
  await expect("Rakesh Kumar", "home greets by name");
  await expect("Agla bill", "hero shows next bill");
  await shot("03-home");
  await scrollTab(700);
  await shot("04-home-scrolled");
  await scrollTab(1500);
  await shot("05-home-bottom");
  await scrollTab(0);

  // pay the next bill from the hero -> coins burst
  await click(".hero button::-p-text(Bhar diya)");
  await expect("Bill bhar diya?", "pay sheet opens");
  await shot("06-pay-sheet");
  await click("button::-p-text(Haan, bhar diya)");
  await sleep(300);
  (await has("Nivo Coins mile")) ? ok("coins burst after on-time payment") : fail("no coins burst");
  await shot("07-coins");
  await sleep(2200);

  // cards tab + detail
  await click('nav button::-p-text(Cards)');
  await expect("Mere cards", "cards tab");
  await shot("08-cards");
  await click(".tab.on .ccard");
  await sleep(500);
  await expect("Payment history", "card detail");
  await shot("09-card-detail");
  await scrollPushed(800);
  await shot("10-card-detail-2");
  // phone back button closes the pushed screen
  await page.goBack();
  await sleep(600);
  (await page.$(".pushed")) ? fail("back did not close detail") : ok("back button closes detail");

  // add a spend via FAB
  await click(".fab");
  await expect("Kya karna hai?", "add menu");
  await shot("11-add-menu");
  await click(".sheet button::-p-text(Kharcha jodo)");
  await page.waitForSelector("#s-amt");
  await page.type("#s-amt", "1200");
  await click(".cat::-p-text(Khana)");
  await shot("12-spend-form");
  await click(".sheet-foot button::-p-text(Jodo)");
  await sleep(500);
  await expect("₹1,200 jud gaya", "spend saved toast");
  await click('nav button::-p-text(Kharcha)');
  await expect("Kharcha", "spends tab");
  await shot("13-spends");
  await click('nav button::-p-text(Insights)');
  await sleep(500);
  await expect("Salah", "insights tab");
  await shot("14-insights");
  await scrollTab(900);
  await shot("15-insights-2");

  // best card
  await click('nav button::-p-text(Home)');
  await click("button.qa::-p-text(Kaunsa card?)");
  await expect("Ye use karo", "best card picks a winner");
  await shot("16-best-card");
  await click(".cat::-p-text(UPI)");
  (await has("Daily RuPay")) ? ok("UPI shows only RuPay card") : fail("UPI ranking wrong");
  await page.goBack();
  await sleep(500);

  // add a real card -> offer to clear samples
  await click('nav button::-p-text(Cards)');
  await click('.tab.on .top .icon-btn');
  await page.waitForSelector("#c-bank");
  await select("#c-bank", "HDFC Bank");
  await typeIn("#c-name", "Millennia");
  await page.focus("#c-l4"); await page.keyboard.sendCharacter("4111111111111111");
  await sleep(200);
  (await has("Poora card number kabhi mat daalo")) ? ok("full card number rejected") : fail("full card number not rejected");
  await typeIn("#c-l4", "4321");
  await select("#c-due", "5");
  await select("#c-stmt", "20");
  await typeIn("#c-limit", "200000");
  await typeIn("#c-r-online", "5");
  await shot("17-card-form");
  await click(".sheet-foot button::-p-text(Card jodo)");
  await sleep(400);
  const formErr = await page.$eval(".sheet .err", (e) => e.textContent).catch(() => null);
  if (formErr) console.log("form error shown:", formErr);
  await expect("Sample data hata du?", "offer to clear samples");
  await click(".toast button::-p-text(Hatao)");
  await sleep(500);
  const cards = await page.$$eval(".tab.on .ccard", (els) => els.length);
  cards === 1 ? ok("only the real card remains") : fail(`expected 1 card, got ${cards}`);
  await expect("Millennia", "real card listed");
  await shot("18-real-card");

  // profile: theme + PIN
  await click('nav button::-p-text(Home)');
  await click(".avatar");
  await expect("Tumhara data", "profile opens");
  await shot("19-profile");
  await click("button::-p-text(Dark)");
  await sleep(300);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  theme === "dark" ? ok("dark theme applies") : fail("theme not dark");
  await click("button.li::-p-text(App lock)");
  for (const d of "12341234") await click(`.pad button::-p-text(${d})`);
  await sleep(400);
  await expect("App lock on ho gaya", "PIN set");
  await page.goBack();
  await sleep(400);
  await shot("20-home-dark");

  // reload -> lock screen -> wrong then right PIN
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(500);
  await expect("PIN daalo", "lock screen after reload");
  await shot("21-lock");
  for (const d of "9999") await click(`.pad button::-p-text(${d})`);
  await sleep(600);
  (await has("PIN daalo")) ? ok("wrong PIN stays locked") : fail("wrong PIN unlocked");
  for (const d of "1234") await click(`.pad button::-p-text(${d})`);
  await sleep(600);
  (await has("PIN daalo")) ? fail("right PIN did not unlock") : ok("right PIN unlocks");

  // data persisted, no full card number anywhere in storage
  const stored = await page.evaluate(() => localStorage.getItem("nivo:v1"));
  /4111111111111111/.test(stored) ? fail("full number stored") : ok("no full card number in storage");
  JSON.parse(stored).state.cards.length === 1 ? ok("data persisted across reload") : fail("data not persisted");

  // offline: service worker serves the app
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await sleep(800);
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(1200);
  (await has("PIN daalo")) ? ok("app opens offline") : fail("app did not open offline");
  await page.setOfflineMode(false);

  // manifest
  const man = await page.evaluate(async () => (await fetch("/manifest.webmanifest")).json());
  man.display === "standalone" && man.icons.length === 3 ? ok("manifest ok") : fail("manifest");
} catch (e) {
  fail("exception: " + e.message);
  await page.screenshot({ path: `${OUT}/zz-error.png` }).catch(() => {});
} finally {
  if (errors.length) { console.log("JS errors:\n" + errors.join("\n")); process.exitCode = 1; }
  else console.log("no JS errors");
  await browser.close();
}
