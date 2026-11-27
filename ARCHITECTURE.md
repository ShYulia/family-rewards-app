# Architecture

> ✅ = implemented in the codebase (Phase 1) · 🔜 = proposed design for later phases (**not built, may change**)

## 1. Overview

```
 Parent phone (Expo app)                     Firebase (project you create)                    Child tablet (Expo app)
 ─────────────────────────                   ─────────────────────────────                    ───────────────────────
 tap ❤️  ──create──▶  families/{fid}/hearts/{uuid}
                          │  Firestore security rules:
                          │  parent only · create once · validated fields · no server fields
                          ▼
                 Cloud Function onHeartWritten (europe-west1)
                 runTransaction:
                   ├─ count heart exactly once  ──▶ summaries/{childId}
                   └─ at 20: create reward      ──▶ familyChoices/{heartId}
                                                        │
                                     live onSnapshot ◀──┘───────────────▶ heart garden, notes, rewards
                                                                           (rules: own data only, never 😢)
```

Principles:

1. **Phones create records; only the server changes totals.** No client, not even a parent's, can write a balance or a reward.
2. **Records are never deleted.** Corrections mark a record as removed, and the server reverses its effect exactly once.
3. **Every write is idempotent.** Each tap has a unique ID; the server applies each record once, inside a transaction.
4. **Security is enforced by Firestore rules**, tested against the emulator. The UI only mirrors it.

## 2. Technology stack ✅

| Layer | Technology | Version (from lockfiles) |
|---|---|---|
| App framework | Expo (managed workflow, Continuous Native Generation) | SDK 58 (`expo ~58.1.0`) |
| UI runtime | React Native / React | 0.88.1 / 19.3.0 |
| Language | TypeScript (strict) | ~6.0.3 |
| Navigation | Expo Router (file-based, typed routes) | ~58.0.33 |
| Firebase SDK (app) | React Native Firebase, **native** modular API: app, auth, firestore | 27.2.0 |
| Animations | react-native-reanimated + react-native-worklets | 4.7.1 / 0.13.0 |
| Graphics | react-native-svg (hand-drawn hearts, flowers, butterflies) | 15.16.0 |
| Font | Rubik via `@expo-google-fonts/rubik` (Hebrew + Cyrillic + Latin) | 0.4.2 |
| Localisation / RTL | `expo-localization` config plugin (`supportsRTL`, `forcesRTL`) | ~58 |
| Device storage | `@react-native-async-storage/async-storage` (celebration "seen" list only) | SDK-matched |
| IDs | `expo-crypto` `randomUUID()` | ~58 |
| Backend | Cloud Functions for Firebase (2nd gen), Node.js 22 | `firebase-functions` 7.4.0, `firebase-admin` 14.5.1 |
| Database | Cloud Firestore + security rules v2 | — |
| Auth | Firebase Authentication (email/password + custom claims) | — |
| Tests | Jest (`jest-expo`) for the app; Vitest + `@firebase/rules-unit-testing` + Firestore emulator for the backend | — |
| Builds | EAS Build (`eas.json`: `development`, `preview` → APK) | — |

Why the **native** React Native Firebase SDK rather than the Firebase JS SDK? It gives a persistent offline cache on Android, so queued
writes survive app restarts, and more reliable auth persistence. The trade-off is that it can't run in Expo Go and needs a real build (APK).

## 3. Folder structure ✅

```
family-rewards-app/
├── app.config.ts            Expo config: name, Android package, plugins, RTL, google-services path
├── eas.json                 EAS build profiles (development, preview → APK)
├── firebase.json            Firebase CLI: rules, indexes, functions, emulator ports
├── firestore.rules          Security rules (the security boundary)
├── firestore.indexes.json   Composite indexes for the app's queries
├── .firebaserc.example      Template → copy to .firebaserc (gitignored) with your project id
├── package.json             App dependencies and scripts (start, android, typecheck, test, export:android)
├── src/
│   ├── app/                 Screens (Expo Router). Every file is a route.
│   │   ├── _layout.tsx        fonts, splash, SessionProvider, Stack
│   │   ├── index.tsx          sends each device to sign-in / parent / child
│   │   ├── sign-in.tsx        email + password sign-in
│   │   ├── parent/_layout.tsx     guard: parent role only
│   │   ├── parent/index.tsx       parent home (child cards, ❤️/😢, undo/note bar, rewards banner)
│   │   ├── parent/child/[childId].tsx   per-child history (hearts / 😢 tabs, edit note, remove)
│   │   ├── child/_layout.tsx      guard: child role only
│   │   └── child/index.tsx        child tablet dashboard + celebration
│   ├── components/
│   │   ├── Art.tsx            SVG Heart, Flower, Butterfly, SadFace
│   │   ├── Decor.tsx          softly floating background decorations
│   │   ├── HeartGarden.tsx    20-slot heart grid with pop animation; HeartBar
│   │   ├── ChildCard.tsx      parent card: progress, last heart, ❤️/😢 buttons, double-tap guard
│   │   ├── Toast.tsx          Undo / Add-note bar
│   │   ├── TextSheet.tsx      bottom sheet for notes and removal reasons
│   │   ├── Celebration.tsx    full-screen 20-heart celebration
│   │   └── Ui.tsx             Txt, Screen, Card, Button, Loading, Message
│   ├── lib/
│   │   ├── firebase.ts        auth/db instances; optional emulator via EXPO_PUBLIC_EMULATOR_HOST
│   │   ├── session.tsx        auth state + role claims → Session context
│   │   ├── data.ts            types, live Firestore hooks, parent actions (record/note/remove)
│   │   ├── dates.ts (+test)   Israel-time dates without Intl or device time zone
│   │   └── format.ts          relative times and day labels
│   ├── i18n/index.ts          typed Hebrew dictionary + t()
│   └── theme.ts               pastel palette, child accents, fonts, radius, shadow
├── functions/                 Cloud Functions package (separate npm project)
│   ├── src/index.ts             onHeartWritten trigger, global options
│   ├── src/applyHeart.ts        transactional, idempotent heart application
│   ├── src/heartLogic.ts        pure accounting rules (no Firebase imports)
│   ├── scripts/bootstrap.ts     creates accounts, sets claims, writes family docs
│   ├── scripts/family.example.json   template → family.local.json (gitignored)
│   └── test/                    rules.test.ts, hearts.test.ts, unit/heartLogic.test.ts
├── assets/                    Expo template icons/splash (placeholders until Phase 3)
└── docs/screenshots/          browser-preview screenshots with sample data
```

`ios/` and `android/` aren't committed. They are generated at build time from `app.config.ts` and its plugins.

## 4. Firestore data model

Everything lives under one family document: `families/{familyId}`.

### 4.1 Implemented collections ✅

| Path | Written by | Fields |
|---|---|---|
| `families/{fid}` | bootstrap | `createdAt` |
| `members/{uid}` | bootstrap | `role` (`parent`/`child`), `displayName`, `childId?` |
| `children/{childId}` | bootstrap | `name`, `order` (0 = Arbel, 1 = Naomi) |
| `settings/config` | bootstrap | `heartThreshold` (20), `timezone` (`Asia/Jerusalem`) |
| `hearts/{uuid}` | parent app, then server | see 4.2 |
| `sadEvents/{uuid}` | parent app | same client fields as hearts; no server processing |
| `summaries/{childId}` | **server only** (bootstrap creates it empty) | `childId`, `heartProgress`, `heartsLifetime`, `choicesEarned`, `updatedAt` |
| `familyChoices/{heartId}` | **server only** | `childId`, `earnedAt`, `earnedByHeartId`, `status` (`waiting`), `activity` (null), `scheduledFor` (null), `completedAt` (null) |

### 4.2 Lifecycle of a heart document

| Stage | Fields | Who |
|---|---|---|
| Created | `childId`, `note` (null or ≤280 chars), `localDate` (`YYYY-MM-DD`, Israel), `createdAt` (= server time), `createdBy` (= own uid) | parent app |
| Note edited | `note`, `noteUpdatedAt` (= server time); only while not removed | parent app |
| Applied | `appliedAt`, `progressAfter`, `earnedChoiceId?` | Cloud Function |
| Removed (undo/correction) | `removedAt` (= server time), `removedBy` (= own uid), `removeReason?`; only once | parent app |
| Reversed | `reversedAt`, `progressAfterReversal`, or `neverApplied: true` if removed before it was counted | Cloud Function |

`sadEvents` use the same client fields and the same note/removal updates, without the server stages.

### 4.3 Indexes ✅ (`firestore.indexes.json`)

- `hearts`: `childId ASC, createdAt DESC`
- `sadEvents`: `childId ASC, createdAt DESC`
- `familyChoices`: `childId ASC, earnedAt DESC`

The parents' "waiting rewards" query (`status == 'waiting'`) uses an automatic single-field index.

### 4.4 Proposed for Phase 2 🔜 (not built — subject to change)

| Path | Purpose |
|---|---|
| `tasks/{taskId}` | `childId`, `title` (he/ru), `days` (Sunday–Friday), `time?`, `status` (active/paused/archived) |
| `taskCompletions/{childId}_{date}_{taskId}` | fixed ID, so one record per task per day, which makes duplicates impossible; `done`, `confirmedBy`, `confirmedAt` |
| `moneyEntries/{uuid}` | `childId`, `type` (`weekly`/`purchase`/`bonus`/`correction`), `amount` in **agorot** (integer), `note`, `createdBy`, `status` (`pending`/`applied`/`rejected`) |
| `weeklyPayouts/{childId}_{periodId}` | fixed ID, so a week can't be paid twice; `expected`, `completed`, `amount`, `confirmedBy`. **The period definition is open: DECISIONS.md Q1.** |
| `summaries/{childId}.money` | balance, written only by the server |

Planned money flow: a parent creates a money entry, then a Cloud Function in a transaction checks that the **balance stays ≥ 0**. It applies
the entry or marks it `rejected`. The weekly payout amount is **recalculated on the server** from task completions and never trusted from the phone.
Settled weeks are locked against further task corrections.

### 4.5 Phase 2 design: weekly 😢 count and consequences 🔜 (planned, not built)

Requirement: [PRODUCT_SPEC.md §3.4](PRODUCT_SPEC.md); decisions D40–D60 (all questions resolved).
Today, `sadEvents` are stored and parent-only, but **no server logic processes them**. This design mirrors the proven heart pipeline and may be refined during Phase 2.

**Collections**

| Path | Written by | Purpose |
|---|---|---|
| `sadEvents/{uuid}` (exists) | parent app | Unchanged one-tap record. The server adds markers: `countedAt`, `weekId`, `uncountedAt` (or `neverCounted`). |
| `sadWeeks/{childId}_{weekId}` | **server only** | `weekId` = the Sunday date (Israel) of the week containing the record's `localDate`, i.e. the week the parent **recorded** it (D57). Fields: `count`, `consequencesActive`. A new week simply means a new document, so the **Sunday reset needs no scheduled job**. |
| `consequences/{sadEventId}` | server creates and cancels; **parents** schedule and complete | Created by the 😢 that crossed a threshold; this fixed ID means it **can never be duplicated**. Fields: `childId`, `weekId`, `dueAt`, `status`, `scheduledDate?` (`YYYY-MM-DD`), `scheduledBy/At?`, `completedBy/At?`, `cancelledAt?`, `cancelledBecauseOf?` (ID of the removed 😢). Not tied to the week document, so **pending consequences survive the weekly reset**. |

**Consequence status**

- `due`, set by the server.
- `scheduled`: a parent selects the tablet-free date. The date can still be changed until the consequence is completed.
- `completed`: a parent marks it Completed after the day took place. This is allowed from `due` or `scheduled`.
- `cancelled`: set by the server only, after a correction (D54).

**Flow** (a trigger on `sadEvents`, one Firestore transaction, idempotent like `applyHeart`)

1. **New, not-removed 😢:**
   - `count` goes up by 1 in its week.
   - If `count ≥ 3 × (consequencesActive + 1)`, the transaction creates `consequences/{sadEventId}` with status `due`, and `consequencesActive` goes up by 1.
2. **Removed 😢 that was counted:**
   - `count` goes down by 1.
   - If `count < 3 × consequencesActive`, the **most recent not-completed** consequence of that week is set to `cancelled` (with `cancelledBecauseOf`), and `consequencesActive` goes down by 1.
   - If every consequence of that week is already `completed`, nothing is cancelled. Completed consequences **stay in history** (D54).
3. **Removed before it was counted:** mark it `neverCounted`; nothing changes.
4. **Hearts and money are never touched.** No compensatory entries are created (D54).

*Derived implementation rule:* a **completed** consequence keeps "using up" its group of three, which is why it stays in `consequencesActive`.
So if a correction drops the count from 3 to 2 after a completed tablet-free day, and later the count returns to 3, **no second consequence** is created for that same group.
Only reaching 6 creates the next one. This follows from D51 (no duplicate consequences) and D54 (completed consequences stay).
Confirm it during the Phase 2 review.

**Security rules (to add)**

- Parents read `sadWeeks` and `consequences`.
- Parents may only:
  - set or change `scheduledDate` while the status is `due` or `scheduled`,
  - set `completed` with `completedAt == request.time` and `completedBy == uid`.
- Parents can't create, cancel or delete consequences, and can't write `sadWeeks`.
- Children get **no read access at all**.

**Parent UI data**

- **Banner (D56):** a live query on `consequences` with status `due` or `scheduled`, shown prominently on both parent phones, for example
  "נעמי הגיעה ל-3 פרצופים עצובים. מגיע יום אחד בלי טאבלט." ("Naomi has reached 3 sad faces. One tablet-free day is due.")
  It's in-app only, with **no push notifications or Firebase Cloud Messaging**.
- **"Last 😢: who, when" hint (D59):** the newest non-removed record from `sadEvents` (`childId` + `createdAt desc`, an index that already exists),
  shown like "Last ❤️". It doesn't block new entries.
- **Weekly count:** read from `sadWeeks/{childId}_{currentWeekId}`.

**Tests to add**

- Rules: children can't read; parents can't create, cancel or skip states.
- Counting:
  - exactly once under retries and concurrency,
  - the week boundary at Sunday 00:00 Israel time,
  - the 3rd and 6th 😢,
  - removal cancelling a due or scheduled consequence,
  - removal after completion keeping it,
  - no duplicates after a correction and recount,
  - pending consequences visible after the week changes.

## 5. Authentication ✅

- **Four Firebase Auth accounts**, email + password: two parents and one per tablet.
- `functions/scripts/bootstrap.ts` runs on a parent's computer with Google admin credentials. It:
  - creates any missing accounts and prints each generated password once,
  - sets **custom claims** `{ familyId, role: 'parent' }` or `{ familyId, role: 'child', childId }`,
  - writes `members`, `children`, `settings/config` and empty `summaries`. It never overwrites existing balances.
- The app reads claims from the ID token (`src/lib/session.tsx`). It refreshes the token on start, and falls back to the cached token when offline.
  - An account with no valid claims sees a "החשבון עדיין לא הוגדר" ("account not set up yet") screen.
- Sessions persist. Each tablet is signed in once by a parent, and the children never need a password.
- **Public sign-up must be disabled** in the Firebase console (Authentication → Settings → User actions), so nobody can create accounts with the app's public config.

## 6. Authorisation — security rules ✅ (`firestore.rules`)

| Path | Parent (same family) | Child (same family) | Anyone else |
|---|---|---|---|
| `families/{fid}`, `members`, `settings` | read | read | ❌ |
| `children/{childId}` | read | read **own** | ❌ |
| `summaries/{childId}` | read | read **own** | ❌ |
| `hearts/{id}` | read; **create** (validated); **update** only note-edit or one-time removal | read **own** (`childId` = claim) | ❌ |
| `sadEvents/{id}` | read; create; note-edit; one-time removal | ❌ **never** | ❌ |
| `familyChoices/{id}` | read | read **own** | ❌ |
| any write to summaries, familyChoices, members, children, settings | ❌ | ❌ | ❌ |
| delete anything | ❌ | ❌ | ❌ |
| 🔜 `sadWeeks`, `consequences` (Phase 2, §4.5) | read; set the tablet-free date and mark Completed only | ❌ **never** | ❌ |

Create validation for hearts and 😢:
- The ID matches `^[A-Za-z0-9_-]{8,64}$`.
- Only the allowed keys are present.
- The child exists.
- `localDate` has the format `YYYY-MM-DD`.
- `note` is absent, null, or at most 280 characters.
- `createdAt == request.time`.
- `createdBy == auth.uid`.

A second create with the same ID counts as an update and is rejected.

## 7. Cloud Functions ✅

`onHeartWritten`: `onDocumentWritten('families/{familyId}/hearts/{heartId}')`, `retry: true`, region `europe-west1`, `maxInstances: 2`, 256 MiB.

`applyHeart(db, familyId, heartId)` runs **one Firestore transaction**:
1. Read the heart, `summaries/{childId}` and `settings/config`.
2. `planHeart()` is pure logic in `heartLogic.ts`:
   - **not applied, not removed:** progress +1 and lifetime +1. If progress ≥ threshold, set progress to 0, add 1 to choicesEarned, and create `familyChoices/{heartId}`.
   - **applied and removed, not reversed:** progress −1 (minimum 0) and lifetime −1. Earned choices are untouched.
   - **removed before being applied:** mark `neverApplied`; nothing is counted.
   - **otherwise:** do nothing.
3. Write the server markers on the heart, plus the summary (and the reward), atomically.

Because the markers are read and written in the same transaction:
- **retries and duplicate trigger deliveries are harmless**,
- **concurrent hearts from both parents serialise correctly** (this is tested).

The trigger's own writes to the heart re-trigger the function, which then does nothing.

## 8. Offline behaviour

- ✅ Firestore's native persistent cache is on by default on Android. Hearts, 😢, notes and undo recorded offline are **queued on the device** and sent when it reconnects.
- ✅ `serverTimestamp()` is resolved when the write reaches the server, so the rules check `createdAt == request.time` still passes after an offline delay.
- ✅ `localDate` is computed on the device when tapped, in Israel time. A late sync doesn't move a heart to the wrong day.
- ✅ Records not yet synced show **"ממתין לסנכרון"** ("waiting to sync") in parent history.
- Progress and rewards update **only after the server processes the heart**, so an offline phone won't show the new progress until it reconnects.
- ✅ Sign-in state and role claims survive restarts without network (cached ID token).
- 🔜 The 19:30 reminders are planned as **local scheduled notifications**, so they don't need internet.
- 🔜 Weekly 😢 counts and "consequence due" records (Phase 2, §4.5) would update only after the server processes a synced 😢,
  just like heart progress. The one-tap recording itself works offline today.

## 9. Transactions, idempotency and duplicate protection

| Risk | Protection |
|---|---|
| Accidental double tap | 1.2 s guard per button (`ChildCard.tsx`) |
| Network retry of the same tap | Same document ID. Rules reject a second create, and Firestore treats a retried write as the same write. |
| Trigger delivered twice / retried | Server markers checked inside the transaction |
| Both parents tapping at the same moment | Each tap is its own record. The summary update is transactional. |
| Both parents recording the same real-world moment | Not technically preventable. The UI shows "Last ❤️: who, when" on each card. |
| Undo racing with the server | Removal before counting gives `neverApplied`; after counting, an exactly-once reversal |
| Reward created twice | Reward ID = completing heart's ID, created with `tx.create` |
| 🔜 Weekly payout twice | Fixed `weeklyPayouts/{childId}_{periodId}` ID (planned) |
| 🔜 Negative wallet | Server-side check inside a transaction (planned) |
| 🔜 😢 counted twice / duplicate consequence | Server markers on each 😢; consequence ID = the 😢 that crossed the threshold; completed consequences keep using up their group of three (Phase 2, §4.5) |

## 10. Localisation and RTL

- ✅ `src/i18n/index.ts`: a typed Hebrew dictionary and `t(key, params)`. A Russian dictionary with the same keys is planned for Phase 3.
- ✅ `app.config.ts` sets `expo-localization` with `supportsRTL: true, forcesRTL: true`, so Android starts right-to-left on first launch.
- ✅ Layout follows the direction automatically (rows start on the right). Avoid `textAlign: 'left'/'right'` because Android swaps them in RTL.
  Latin input fields (email, password) set `writingDirection: 'ltr'`.
- 🔜 Russian (LTR) needs a **runtime** direction switch and an app reload. With `forcesRTL: true` the native side always forces RTL, so Phase 3 must change this.

## 11. Dates and time ✅

`src/lib/dates.ts` converts any instant to Israel time itself:
- standard time is UTC+2,
- daylight time is UTC+3, from the Friday before the last Sunday of March at 02:00 until the last Sunday of October at 02:00.

It doesn't depend on Hermes' `Intl` support or the device time zone. Tested for 2025–2027.

## 12. Build and distribution

- `app.config.ts` reads the Firebase config file from `process.env.GOOGLE_SERVICES_JSON` (an EAS file environment variable) or `./google-services.json` (local, gitignored).
- Config plugins: `expo-router`, `expo-font`, `expo-build-properties`, `expo-splash-screen`, `expo-localization`,
  `@react-native-firebase/app`, `@react-native-firebase/auth`.
- `eas.json` has two profiles:
  - `development`: a dev client APK for live development with `npx expo start --dev-client`,
  - `preview`: a standalone APK for the family's devices.
- Distribution is **private**: install the APK directly on the four devices. Google Play isn't needed.

## 13. Testing architecture

| Suite | Runner | Needs |
|---|---|---|
| `src/lib/dates.test.ts` | Jest (`jest-expo` preset) | nothing |
| `functions/test/unit/heartLogic.test.ts` | Vitest | nothing |
| `functions/test/rules.test.ts` | Vitest + `@firebase/rules-unit-testing` | Firestore emulator (Java 21+) |
| `functions/test/hearts.test.ts` | Vitest + Admin SDK against the emulator, calling `applyHeart` directly | Firestore emulator |

`npm test` in `functions/` builds and then runs everything under `firebase emulators:exec --only firestore --project demo-family-rewards`.
The `demo-` prefix guarantees no real Firebase project is touched.

## 14. Operating costs

Expected **≈ $0 a month**. Family-scale usage is a tiny fraction of the free quotas for Firestore reads and writes, Functions invocations and Auth.
The Blaze (pay-as-you-go) plan is required for Cloud Functions, so set a budget alert. EAS Build's free tier is enough for occasional APK builds.
