# Nivo

All your credit cards, in one place. Nivo is an installable web app (PWA) for Indian credit card users: due dates, bills, spends, rewards and credit score in one place. Live at **https://nivo.weblytic360.com**.

## What it does (MVP)

- **Cards**: add a card with bank, variant, last 4 digits, network, colour, limit, due date, statement date and reward rates. Full card numbers are rejected and never stored.
- **Dues and bills**: next bill with countdown, bill amount and minimum due, mark paid (full, minimum or custom), overdue alerts, payment history.
- **Reminders**: Google Calendar (monthly recurring), `.ics` calendar file, WhatsApp, and phone notifications (when the app opens, plus periodic background sync on Android once installed).
- **Spends**: log spends by card and category, month view, donut by category, estimated rewards per spend.
- **Which card should I use?**: ranks your cards for a category and amount by reward, interest-free days and limit use.
- **Insights**: 6-month spend trend, limit use per card, "rewards you missed" tip, credit score tracker.
- **Nivo Coins**: earned for paying the full bill before the due date (1 per ₹100, min 10), streak and badges. Fun points only, not redeemable.
- **Privacy**: all data stays on the phone (localStorage). App lock with a 4-digit PIN (salted SHA-256 hash), JSON backup/restore, delete all data.
- Works offline, light and dark theme, English UI.

## Tech

React 19 + Vite 8, framer-motion, zustand (persisted), lucide icons, self-hosted Plus Jakarta Sans. A small custom service worker (`scripts/sw.template.js`) precaches the build for offline use and shows due-date notifications.

```
src/lib/core.js      pure logic: billing cycles, bills, spends, rewards, coins, reminders, backup validation
src/store.js         persisted data store
src/nav.js           tabs, pushed screens, sheets, toasts (phone back button aware)
src/screens/         Home, Cards, Card detail, Spends, Insights, Best card, Rewards, Profile, Onboarding, Lock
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
