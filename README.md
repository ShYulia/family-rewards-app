# Family Rewards · הלבבות שלנו

A private Android app for our family. Parents tap ❤️ to recognise good moments, and record 😢 privately.
Each child sees her own heart garden on her tablet. Every 20 hearts earns the right to choose a family activity.

<p>
  <img src="docs/screenshots/parent-home.png" width="260" alt="Parent home" />
  <img src="docs/screenshots/parent-history.png" width="260" alt="Child history for parents" />
</p>
<img src="docs/screenshots/child-tablet.png" width="640" alt="Child tablet" />

_The screenshots come from a browser preview with sample data. The real app runs on Android._

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Setup, Firebase, auth and security rules, parent hearts, child heart progress, automatic 20-heart rewards | **Done** |
| 2 | Weekly calendar, daily tasks, Friday allowance, money ledger, 19:30 tablet reminders | Not started |
| 3 | Activity scheduling, Russian, visual polish, APK install guide | Not started |

## How it works

```
Parent phone ──tap ❤️──▶ Firestore  families/{familyId}/hearts/{id}
                                  │   (security rules: parents only, create once, no server fields)
                                  ▼
                     Cloud Function onHeartWritten  ── transaction, exactly once ──▶
                         summaries/{childId}       heartProgress, heartsLifetime, choicesEarned
                         familyChoices/{heartId}   created automatically at 20 hearts
                                  │
Child tablet ◀── live listener ───┘   (rules: own data only, never sad events)
```

- **Accounts:** four Firebase Auth accounts (two parents, two tablets). A role is stored as a *custom claim*
  (`familyId`, `role`, `childId`). Only the bootstrap script can set claims; the app can't.
- **Balances are server-only.** Phones create records, but only the Cloud Function changes heart progress
  or creates rewards. That includes parents' phones.
- **No duplicates.** Every tap gets a unique ID. A retried write reuses that ID, and the rules reject a second create.
  A 1.2-second guard ignores accidental double taps.
- **Undo and corrections.** Records are never deleted. Undo or "remove" marks a record as removed, with who removed it and
  why. The server then reverses it exactly once. An earned family choice is never taken back.
- **Offline.** Hearts recorded without internet are kept on the phone and synced later. Records not yet synced show
  "ממתין לסנכרון" (waiting to sync) in the history.
- **Dates** are calculated in Israel time, independently of the device's time zone (`src/lib/dates.ts`).

### Project layout

```
src/app/            screens (Expo Router): sign-in, parent/, child/
src/components/     UI: hearts, flowers and butterflies (SVG), heart garden, toast, celebration
src/lib/            firebase, session (roles), data hooks/actions, Israel dates
src/i18n/           Hebrew strings (Russian comes in Phase 3)
functions/          Cloud Functions, bootstrap script, tests
firestore.rules     security rules            firestore.indexes.json   query indexes
```

## One-time setup

You need a computer with Node.js 22 and Java 21+ (Java is only for the local test emulator).

### 1. Firebase project (Firebase console)

1. Create a project at <https://console.firebase.google.com>. Google Analytics isn't needed.
2. **Upgrade to the Blaze plan**, which Cloud Functions requires. Family-sized use stays inside the free quotas, so expect
   $0 a month. Add a **budget alert** of a few dollars in Google Cloud Billing as a safety net.
3. **Firestore Database → Create database**, production mode, location `europe-west1` (Belgium).
4. **Authentication → Get started → Email/Password → Enable.**
5. **Authentication → Settings → User actions → untick "Enable create (sign-up)".** This stops anyone else from
   creating accounts in your project.
6. **Project settings → Add app → Android** with package name `app.familyrewards.home`. Download
   `google-services.json` and put it in the repo root. It is gitignored. It isn't a secret, but it is specific to your project.

### 2. Deploy rules, indexes and functions

```bash
npm install
npm --prefix functions install
cp .firebaserc.example .firebaserc            # put your project id inside
npx --prefix functions firebase login
npx --prefix functions firebase deploy --only firestore:rules,firestore:indexes,functions
```

If the CLI asks about an Artifact Registry clean-up policy, accept the default.

### 3. Create the family accounts

```bash
cp functions/scripts/family.example.json functions/scripts/family.local.json   # gitignored
# edit: the parents' real emails, and an email for each tablet account
gcloud auth application-default login           # or set GOOGLE_APPLICATION_CREDENTIALS
cd functions && npm run bootstrap -- --project <your-project-id>
```

The script prints each new password **once**. Save them in a password manager. You can run it again safely:
it never resets balances or existing passwords. `--reset-password <email>` generates a new password for one account.
Tablet emails don't have to be real inboxes.

### 4. Install on the phones and tablets

The app uses native Firebase, so it can't run in Expo Go. Build an installable APK with EAS (free tier):

```bash
npx eas-cli@latest login
npx eas-cli@latest init                         # links the project to your Expo account
# Upload google-services.json: expo.dev → project → Environment variables →
#   name GOOGLE_SERVICES_JSON, type "File", for the preview and development environments.
npx eas-cli@latest build --profile preview --platform android
```

Open the build link on each Android device, download the APK, and allow "Install unknown apps" when asked.
Sign in once on each device: parents with their own accounts; on each tablet, a parent signs in with that child's account.

Phase 3 will add a fuller installation and update guide.

## Testing

```bash
npm run typecheck && npm test                   # app: TypeScript and Israel-time date logic
cd functions && npm run typecheck && npm test   # starts the Firestore emulator and runs:
                                                #  - security rules tests (children can't write or read sad events, etc.)
                                                #  - heart accounting (idempotency, 20-heart reward, undo, concurrency)
```

### Manual test checklist (Phase 1)

Use two devices: a parent phone and a child tablet.

1. The parent taps ❤️ for Naomi. A heart floats up, a snackbar appears, and the card shows "1 מתוך 20" within a few seconds.
   Naomi's tablet fills one heart with a pop animation.
2. Tap **הוספת הערה** (Add note) in the snackbar and type a note. It appears on Naomi's tablet under "לבבות אחרונים" (Recent hearts).
3. Tap ❤️ then **ביטול** (Undo). Progress goes back down, and the history shows the heart as "הוסר" (Removed).
4. Tap 😢. It appears only in the parent history tab "עצוב (רק להורים)" (Sad, parents only), never on the tablet.
5. Award hearts until 20. The tablet shows the celebration, progress restarts at 0, and a "בחירה משפחתית" (family choice)
   banner appears for both parents.
6. Both parents tap ❤️ at the same moment. Both hearts count.
7. Turn on airplane mode on the parent phone and award a heart. It shows "ממתין לסנכרון" (waiting to sync) in the history and
   syncs once you're back online.
8. To sign out on a tablet, long-press the greeting for 3 seconds. Parents tap the butterfly in the header.
