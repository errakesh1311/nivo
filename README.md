# Nivo

All your credit cards, in one place. Nivo is an installable web app (PWA) for Indian credit card users: due dates, bills, spends, rewards and credit score in one place. Live at **https://nivo.weblytic360.com**.

## What it does (MVP)

- **Cards**: add a card with bank, card name, last 4 digits, network, card finish, due date and reminder. Full card numbers are rejected and never stored.
- **Bills**: total due and minimum due for each cycle, total due across all cards, overdue alerts, "did you pay?" prompts.
- **Pay**: checkout with total, minimum or another amount. Sample cards run a full test payment (UPI, debit card or net banking, processing screen, receipt). For your own cards you pay in your bank or UPI app and confirm it here. Real in-app payments need a Bharat Connect (BBPS) partner and are not live yet.
- **Nivo Coins**: 1 coin for every ₹1 paid by the due date, Member/Silver/Gold/Black tiers, coin history. Coins have no cash value.
- **Scratch cards and jackpot**: a scratch card with every payment of ₹100 or more; a jackpot wheel at 1,000 coins a spin, prizes up to 10,000 coins, odds shown on screen.
- **Credit score**: log your score, gauge with bands, history, what moves your score.
- **Reminders**: Google Calendar (monthly recurring), `.ics` calendar file, WhatsApp, and phone notifications.
- **Privacy**: all data stays on the phone (localStorage). App lock with a 4-digit PIN (salted SHA-256 hash), JSON backup/restore, delete all data.
- Works offline, dark premium design, English UI.

## Tech

React 19 + Vite 8, framer-motion, zustand (persisted), lucide icons, self-hosted Plus Jakarta Sans and Fraunces. A small custom service worker (`scripts/sw.template.js`) precaches the build for offline use and shows due-date notifications.

```
src/lib/core.js      pure logic: billing cycles, bills, payments, coins, scratch cards, jackpot, reminders, backup validation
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
```

## Deploy

Hostinger builds `main` (Node.js build: `npm install`, `npm run build`, output `dist/`) and publishes it to **nivo.weblytic360.com**. Auto-deploy on push is set up; if a push doesn't go live within a few minutes, start a redeploy from hPanel.

Install on a phone: open the site in Chrome (Android) and tap **Install app**, or in Safari (iPhone) tap **Share > Add to Home Screen**.

## Not in this MVP

Bill payment (needs a Bharat Connect / BBPS partner), automatic statement reading, server sync across devices, Play Store build. See the roadmap board.
