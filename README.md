# ChitBook

An offline-first chit fund manager for Android, built as an installable PWA.
Create multiple funds, add members, run the monthly bidding, tick payments, and
download PDF reports. No login, no server, no subscription.

## What it does

- **Multiple funds** — each with its own chit value, tenure, EMI, member count,
  bidding day, minimum bid, commission and lucky-draw rule.
- **Two fund types** —
  - **Standard chit**: bidding every month for the whole tenure.
  - **Temple donation chit**: one extra donation month at the start. The entire
    first-month collection goes to the temple, and bidding runs from month 2.
    EMI is still `chit value ÷ bidding months`, so members pay the same EMI in
    the donation month as in every bidding month.
- **Members** — name, phone, organizer flag. Organizer can also be a member.
- **Monthly bidding** — enter every bid, highest bid wins, payout is calculated
  automatically and the full bid history is kept.
- **Lucky draw** — when nobody bids, a random member who has not won yet gets
  the pot at the configured lucky-draw discount.
- **Payments** — tap a member to mark the month paid or unpaid, or mark the
  whole month paid at once. Winner-exempt months are handled automatically.
- **Reports (PDF)** — fund summary, organizer earnings, collection ledger,
  monthly statement and member passbook.
- **Backup** — export every record to a JSON file and restore it on any device.

## The chit model implemented

This matches the organizer's rules described for the app:

1. `EMI = chit value ÷ bidding months` (for a temple fund, bidding months =
   tenure − 1 donation month).
2. Each month the pool is the EMIs actually collected.
3. The organizer sets a **minimum bid**. Members bid a discount; the **highest
   bid wins** that month's pot.
4. `Payout = pool − commission − winning bid`.
5. If the winner is not paying in the winning month (default), the winner's EMI
   is excluded from that month's pool — the same as deducting it from the payout.
6. The winner keeps paying every later month until the tenure ends.
7. Nobody bids → lucky draw among members who have not won yet, using the
   configured lucky-draw discount.
8. The **winning bid is the organizer's income**, plus the optional commission
   percentage. The organizer can also be one of the members.

Example: ₹5,00,000 chit, 12 months, 12 members, EMI ₹41,666.67. Month 1 bid
₹40,000 with no commission → payout ₹4,58,333.37 (11 EMIs minus the bid), the
organizer keeps ₹40,000, and the winner pays months 2–12.

Temple example: ₹5,00,000 chit, 12 bidding months + 1 donation month, 12
members, EMI ₹41,666.67. Month 1 collects ₹5,00,000.04 and all of it goes to
the temple (no bidding, no payout). Month 2 bid ₹40,000 → payout ₹4,18,333.37,
organizer keeps ₹40,000 as bid income. The temple amount is tracked separately
and is never counted as organizer income.

> Chit funds are regulated in India under the Chit Funds Act, 1982. This app is a
> record-keeping tool only — it does not collect, hold or transfer money. The
> organizer is responsible for registration and legal compliance.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # calculation-engine tests
npm run build      # production build into dist/
npm run preview    # serve the production build
```

## Put it on your phone

**Option A — same Wi-Fi (quick test)**

```bash
npm run dev -- --host
```

Open `http://<your-PC-IP>:5173` on the phone. Allow the port in Windows
Firewall if it does not load.

**Option B — free hosting (recommended for daily use)**

1. `npm run build`
2. Open [Netlify Drop](https://app.netlify.com/drop) and drag the `dist` folder.
3. Open the generated URL on the phone.
4. Chrome menu → **Add to Home screen**. It now opens full-screen and works
   offline.

**Option C — Android APK (no internet needed after install)**

A ready-to-install APK is attached to the
[latest release](https://github.com/Sreerag21-web/chitbook/releases/latest).

The app is wrapped with Capacitor, so the same code runs as a real Android app
with local storage and no browser address bar.

Build requirements on the PC (one time):

- JDK 21
- Android SDK with `platform-tools`, `platforms;android-37.0` and
  `build-tools;37.0.0`

Then:

```bash
npm run apk        # builds the web app, syncs it, and runs Gradle
```

The APK is written to:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

On this PC the JDK lives in `D:\android-build\jdk` and the Android SDK in
`D:\android-build\sdk`; `JAVA_HOME` and `ANDROID_HOME` are already set.

Copy it to the phone (USB cable, Google Drive, WhatsApp to yourself), tap it,
and allow **Install unknown apps** for the app you used to open the file. This
is a debug build — fine for personal use. For Play Store or wider sharing, make
a release build with your own signing key.

Inside the APK, PDF reports and JSON backups open the Android share sheet
instead of downloading, so you can send them to Drive, WhatsApp or Files.

## Data and safety

All data is stored in the browser's IndexedDB on the device. There is no cloud
sync. Use **Backup → Export** regularly and keep the JSON file in Google Drive
or send it to yourself on WhatsApp. Clearing browser data without a backup
deletes every record permanently.

## Not built yet

- Editing fund rules after creation.
- Payment reminders / WhatsApp messages.
- Cloud sync or a member login view.
- Excel/CSV import and export.

## Project layout

```
src/
  domain/     calculation engine + tests (chit.ts, chit.test.ts)
  db/         Dexie schema and repository functions
  lib/        currency/date formatting and PDF reports
  components/ shared UI and app shell
  pages/      Dashboard, NewFund, FundDetail, RunAuction, Backup
```
