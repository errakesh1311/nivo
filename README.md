# Nivo

All your credit cards, in one place. Nivo is an installable web app (PWA) for Indian credit card users: due dates, bills, spends, rewards and credit score in one place. Live at **https://nivo.weblytic360.com**.

## What it does (MVP)

- **Cards**: add a card with bank, card name, last 4 digits, network, card finish, due date and reminder. Full card numbers are rejected and never stored.
- **Bills**: total due and minimum due for each cycle, total due across all cards, overdue alerts, "did you pay?" prompts.
- **Pay**: checkout with total, minimum or another amount. Sample cards run a full test payment (UPI, debit card or net banking, processing screen, receipt). For your own cards you pay in your bank or UPI app and confirm it here. Real in-app payments need a Bharat Connect (BBPS) partner and are not live yet.
- **Nivo Coins**: 1 coin for every ₹1 paid by the due date, Member/Silver/Gold/Black tiers, coin history. Coins have no cash value.
- **Scratch cards and jackpot**: a scratch card with every payment of ₹100 or more; a jackpot wheel at 1,000 coins a spin, prizes up to 10,000 coins, odds shown on screen.
- **Credit score**: log your score, gauge with bands, history, what moves your score.
- **Bills from SMS (Android app)**: reads the bank's credit card statement and due-date SMS on the phone (bank, last 4 digits, total due, minimum due, due date), shows what it found for review, and then fills new bills on its own each time the app opens. It never changes an amount you entered, never fills a past bill, and nothing leaves the phone.
- **Reminders**: Google Calendar (monthly recurring), `.ics` calendar file, WhatsApp, and phone notifications.
- **Privacy**: all data stays on the phone (localStorage). App lock with a 4-digit PIN (salted SHA-256 hash), JSON backup/restore, delete all data.
- Material You (Material 3) design: swipeable card stack on Home with one big Pay button, light and dark themes that follow the phone (or pick one in Profile), ripples, Android back button and gesture support. Works offline, English UI.

## Tech

React 19 + Vite 8, framer-motion, zustand (persisted), lucide icons, the phone's own Roboto font, Material 3 colour tokens generated from the brand colour #5B4BFF. A small custom service worker (`scripts/sw.template.js`) precaches the build for offline use and shows due-date notifications.

```
src/lib/core.js      pure logic: billing cycles, bills, payments, coins, scratch cards, jackpot, reminders, backup validation
src/lib/sms.js       bill SMS parser and matcher (pure, unit tested); src/lib/smsSync.js applies it
src/store.js         persisted data store
src/nav.js           tabs, pushed screens, sheets, toasts (phone back button aware)
src/screens/         Home, Card detail, Checkout, Rewards, Jackpot, Score, Profile, Onboarding, Lock
src/sheets/          bottom-sheet forms
scripts/             icon generator, service worker builder
tests/               unit tests (node:test) and an end-to-end phone test (puppeteer-core)
```

## Run

```bash
npm install
npm run dev          # local dev server
npm test             # unit tests
npm run build        # production build in dist/ (+ dist/sw.js)
npx vite preview --port 4173 & node tests/e2e.mjs   # end-to-end test in headless Chrome
npx vite --port 5174 & node tests/e2e-sms.mjs       # bills-from-SMS flow (dev server feeds sample SMS)
```

## Deploy

Hostinger builds `main` (Node.js build: `npm install`, `npm run build`, output `dist/`) and publishes it to **nivo.weblytic360.com**. Auto-deploy on push is set up; if a push doesn't go live within a few minutes, start a redeploy from hPanel.

Install on a phone: open the site in Chrome (Android) and tap **Install app**, or in Safari (iPhone) tap **Share > Add to Home Screen**.

## Android app

The same app ships as an Android APK through [Capacitor](https://capacitorjs.com): the web build is bundled inside the app, so it opens offline from the first launch, with its own icon and splash screen, the phone's back button, phone-native bill reminders (local notifications), haptics, bills from SMS, and backups shared through Android's share sheet. Data stays in the app on the phone; Android auto-backup is off.

- **Download:** https://github.com/errakesh1311/nivo/releases/latest/download/nivo.apk (open on the phone, then allow installing apps from the browser).
- **Builds:** `.github/workflows/android.yml` builds a signed APK on GitHub Actions for every change to the app and publishes it as the latest release. The version code is the run number, so each APK installs over the last one.
- **Signing key:** every APK must be signed with the same key to install over the previous one. The workflow uses `NIVO_KEYSTORE_BASE64` and `NIVO_KEYSTORE_PASSWORD` from the repo's Actions secrets when they are set (do this before a Play Store release); otherwise it creates a preview key once and keeps it in the Actions cache, which GitHub drops after 7 days without a build. If that happens, uninstall the old app before installing the new one (download a backup first).
- **Icons:** `node scripts/make-android-assets.mjs && npx capacitor-assets generate --android` (Node 24 for the Capacitor CLI).
- **SMS permission:** `READ_SMS` is asked only when the user turns on Bills from SMS. Nivo's own plugin (`android/app/src/main/java/com/weblytic360/nivo/SmsInboxPlugin.java`) returns only messages that mention a card and a due amount or statement, from the last 45 days, to the app's JavaScript. Google Play allows `READ_SMS` only for approved use cases, so a Play Store release needs Google's permission declaration (or the feature turned off in that build); the APK from GitHub is not affected.

## Not in this MVP

Bill payment (needs a Bharat Connect / BBPS partner), email statement reading, login and cloud backup across devices, Play Store listing. See the roadmap board.
