// End-to-end smoke test: drives the production build in headless Chrome at phone size.
// Usage: npm run build && npx vite preview --port 4173 & node tests/e2e.mjs
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const URL0 = process.env.URL || "http://localhost:4173/";
const OUT = "tests/out";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const ok = (m) => console.log("ok  " + m);
const fail = (m) => { console.log("FAIL " + m); process.exitCode = 1; };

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
// Scroll the target to the middle first, so the bottom navigation bar can't cover it.
const click = async (sel) => {
  const el = await page.waitForSelector(sel, { visible: true, timeout: 5000 });
  await el.evaluate((e) => e.scrollIntoView({ block: "center", inline: "nearest" }));
  await sleep(150);
  await el.click();
  await sleep(350);
};
const text = async () => page.evaluate(() => document.body.innerText);
// innerText follows CSS text-transform, so compare without case.
const has = async (t) => (await text()).toLowerCase().includes(t.toLowerCase());
const expect = async (t, label) => ((await has(t)) ? ok(label || `sees "${t}"`) : fail(label || `missing "${t}"`));
const typeIn = async (sel, v) => { await page.waitForSelector(sel, { visible: true }); await page.focus(sel); await page.$eval(sel, (el) => el.select()); await page.type(sel, v); };
const select = async (sel, v) => page.select(sel, v);
const scrollTab = async (y) => page.evaluate((y) => { const t = document.querySelector(".tab.on"); if (t) t.scrollTop = y; }, y);
const scrollPushed = async (y) => page.evaluate((y) => { const p = [...document.querySelectorAll(".pushed")].pop(); if (p) p.scrollTop = y; }, y);
const dueDay = new Date(Date.now() + 5 * 864e5).getDate();

try {
  await page.goto(URL0, { waitUntil: "networkidle0" });
  await expect("Every credit card bill, in one place", "onboarding slide 1");
  await shot("01-onboarding");
  await click(".ob button::-p-text(Next)");
  await click(".ob button::-p-text(Next)");
  await shot("02-onboarding-3");
  await click(".ob button::-p-text(Get started)");
  await typeIn(".ob input.input", "Rakesh Kumar");
  await click(".ob button::-p-text(Next)");
  await expect("Your data stays on your phone", "privacy step");
  const disabled = await page.$eval(".ob button.pop", (b) => b.disabled);
  disabled ? ok("continue disabled until consent") : fail("consent not enforced");
  await click(".ob .check input");
  await click(".ob button::-p-text(Next)");
  await expect("Set an app lock?", "lock step");
  await click(".ob button::-p-text(Later)");
  await expect("You're all set, Rakesh!", "done step uses first name");
  await click(".ob button::-p-text(Explore with sample cards)");
  await sleep(1300);
  await expect("Rakesh", "home greets by first name");
  await expect("due across", "summary line");
  await expect("₹31,090", "total of the two sample bills");
  const tabs = await page.$$eval("nav.tabbar .tb", (els) => els.map((e) => e.innerText.trim()));
  tabs.join(",") === "Home,Rewards,Score,Profile" ? ok("four Material tabs") : fail("tabs: " + tabs.join(","));
  (await page.$(".billcard > .pop")) ? ok("big pay button under the card stack") : fail("no pay button on Home");
  await shot("03-home");

  // Swipe the card stack: the bill panel and dots follow the card in focus
  const firstBill = await page.$eval(".billcard", (e) => e.innerText);
  await page.evaluate(() => { const d = document.querySelector(".tab.on .deck"); d.scrollTo({ left: d.firstElementChild.offsetWidth + 8 }); });
  await sleep(900);
  const dot = await page.$$eval(".tab.on .dots i", (els) => els.findIndex((e) => e.classList.contains("on")));
  const secondBill = await page.$eval(".billcard", (e) => e.innerText);
  dot === 1 && secondBill !== firstBill ? ok("swiping the stack focuses the next card") : fail(`swipe: dot ${dot}`);
  await shot("04-home-swiped");
  await page.evaluate(() => document.querySelector(".tab.on .deck").scrollTo({ left: 0 }));
  await sleep(700);
  await scrollTab(5000);
  await shot("05-home-bottom");
  await scrollTab(0);

  // Pay a bill -> pick a bill -> test checkout -> success -> scratch card
  await click(".assist::-p-text(Pay a bill)");
  await expect("Which bill?", "bill picker");
  await shot("06-pick");
  await click(".sheet .li::-p-text(Signature)");
  await sleep(600);
  await expect("Test mode", "test mode banner on a sample card");
  await shot("07-checkout");
  await click(".screen-foot button.pop");
  await sleep(500);
  await expect("Processing test payment", "processing screen");
  await shot("08-processing");
  await sleep(2100);
  await expect("Test payment successful", "success screen");
  await sleep(900);
  await expect("+18,450", "1 coin per rupee paid on time");
  await shot("09-success");
  await click(".screen .sbanner");
  await sleep(600);
  await shot("10-scratch");
  const box = await page.$eval(".scratch-wrap canvas", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  for (let row = 0; row < 8; row++) {
    const y = box.y + 12 + (row * (box.h - 24)) / 7;
    await page.mouse.move(box.x + 8, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w - 8, y, { steps: 14 });
    await page.mouse.up();
  }
  await sleep(800);
  await expect("You won!", "scratching reveals the prize");
  await shot("11-scratched");
  await click("button::-p-text(Collect)");
  await sleep(500);
  await click(".screen-foot button::-p-text(Done)");
  await sleep(600);

  // Rewards and jackpot
  await click("nav button::-p-text(Rewards)");
  await sleep(1100);
  await expect("Balance", "rewards tab");
  await shot("12-rewards");
  await scrollTab(640);
  await shot("13-rewards-2");
  await scrollTab(0);
  await click(".jackpot-tile");
  await sleep(600);
  await shot("14-jackpot");
  await click("button.pop::-p-text(Spin)");
  await sleep(2000);
  await shot("15-jackpot-spinning");
  await sleep(3400);
  (await has("You won")) || (await has("No win this time")) ? ok("jackpot spin settles") : fail("jackpot did not settle");
  await shot("16-jackpot-result");
  await page.goBack();
  await sleep(600);

  // Score
  await click("nav button::-p-text(Score)");
  await sleep(1400);
  await expect("763", "score gauge shows the latest score");
  await shot("17-score");
  await scrollTab(700);
  await shot("18-score-2");
  await scrollTab(0);

  // Card detail: tap the card in focus
  await click("nav button::-p-text(Home)");
  await sleep(400);
  await scrollTab(0);
  await click(".tab.on .deck > div:not(.off) .ccard");
  await sleep(700);
  await expect("Payment history", "card detail");
  await shot("19-card-detail");
  await scrollPushed(700);
  await shot("20-card-detail-2");
  await page.goBack();
  await sleep(600);
  (await page.$(".pushed")) ? fail("back did not close detail") : ok("back button closes detail");

  // Add a real card: full number rejected, bill sheet follows, sample cards removed
  await click(".tab.on .assist::-p-text(Add card)");
  await page.waitForSelector("#c-bank");
  await select("#c-bank", "HDFC Bank");
  await typeIn("#c-name", "Millennia");
  await page.focus("#c-l4");
  await page.keyboard.sendCharacter("4111111111111111");
  await sleep(200);
  const l4After = await page.$eval("#c-l4", (e) => e.value);
  (await has("Only the last 4 digits.")) && l4After === "" ? ok("full card number rejected and cleared") : fail("full card number not rejected");
  await typeIn("#c-l4", "4321");
  await select("#c-due", String(dueDay));
  await shot("21-card-form");
  await click(".sheet-foot button.pop");
  await sleep(600);
  await expect("Add this month's bill", "bill sheet opens after adding a card");
  await expect("Remove the sample cards?", "offer to remove samples");
  await click(".toast button::-p-text(Remove)");
  await sleep(300);
  await page.type("#b-amt", "5000");
  await page.type("#b-min", "250");
  await shot("22-bill-form");
  await click(".sheet-foot button.pop");
  await sleep(900);
  const cards = await page.$$eval(".tab.on .deck .ccard", (els) => els.length);
  cards === 1 ? ok("only the real card remains") : fail(`expected 1 card, got ${cards}`);
  await expect("₹5,000", "real card shows its bill");
  await scrollTab(0);
  await shot("23-real-card");

  // Real card: confirm a payment made in the bank app
  await click(".tab.on .billcard > .pop");
  await sleep(600);
  await expect("Live payments coming soon", "real card uses the confirm flow");
  await shot("24-confirm");
  await click(".screen-foot button.pop");
  await sleep(1500);
  await expect("Payment recorded", "real payment recorded");
  await expect("+5,000", "coins for the on-time payment");
  await shot("25-recorded");
  await click(".screen-foot button::-p-text(Done)");
  await sleep(700);
  await expect("Nothing due right now", "home shows nothing due");
  await expect("Paid", "bill panel shows paid");
  await shot("26-all-clear");

  // Profile tab: theme and PIN lock
  await click(".avatar");
  await expect("Your data", "avatar opens the Profile tab");
  await shot("27-profile");
  await click(".tab.on .seg button::-p-text(Dark)");
  await sleep(300);
  (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark" ? ok("dark theme applies") : fail("dark theme not applied");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  bg === "rgb(19, 19, 22)" ? ok("dark surface colour") : fail("dark background is " + bg);
  await shot("27b-profile-dark");
  await click("nav button::-p-text(Home)");
  await shot("27c-home-dark");
  await click("nav button::-p-text(Profile)");
  await click(".tab.on .seg button::-p-text(System)");
  await sleep(300);
  (await page.evaluate(() => document.documentElement.hasAttribute("data-theme"))) ? fail("system theme not restored") : ok("theme back to system");
  await click("button.li::-p-text(App lock)");
  for (const d of "12341234") await click(`.pad button::-p-text(${d})`);
  await sleep(400);
  await expect("App lock is on", "PIN set");
  await sleep(400);

  await page.reload({ waitUntil: "networkidle0" });
  await sleep(500);
  await expect("Enter your PIN", "lock screen after reload");
  await shot("28-lock");
  for (const d of "9999") await click(`.pad button::-p-text(${d})`);
  await sleep(600);
  (await has("Enter your PIN")) ? ok("wrong PIN stays locked") : fail("wrong PIN unlocked");
  for (const d of "1234") await click(`.pad button::-p-text(${d})`);
  await sleep(700);
  (await has("Enter your PIN")) ? fail("right PIN did not unlock") : ok("right PIN unlocks");

  // Stored data: no full card number, the real card and its payment survive a reload
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem("nivo:v1")));
  /4111111111111111/.test(JSON.stringify(stored)) ? fail("full number stored") : ok("no full card number in storage");
  stored.state.cards.length === 1 && stored.state.payments.length === 1 ? ok("card and payment persisted") : fail("data not persisted");
  stored.state.coinLog.every((l) => !l.demo) ? ok("sample coins removed with the sample cards") : fail("sample coin entries left behind");

  // Offline: the service worker serves the app
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await sleep(800);
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(1200);
  (await has("Enter your PIN")) ? ok("app opens offline") : fail("app did not open offline");
  await page.setOfflineMode(false);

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
