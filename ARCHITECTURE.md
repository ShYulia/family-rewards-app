# Architecture

> ✅ = implemented in the codebase (Phases 1–2; tested locally, **not yet on a real device or real Firebase**) · 🔜 = planned for Phase 3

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
                                                                           (rules: own data only; reminder counts, never reminders)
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
| Graphics | react-native-svg (hand-drawn hearts, flowers, butterflies, coin) | 15.16.0 |
| Font | Rubik via `@expo-google-fonts/rubik` (Hebrew + Cyrillic + Latin) | 0.4.2 |
| Localisation / RTL | `expo-localization` config plugin (`supportsRTL`, `forcesRTL`) | ~58 |
| Local notifications | `expo-notifications` (dated task reminders on tablets, 28 days ahead; no push) | ~58.1.10 |
| Device storage | `@react-native-async-storage/async-storage` (celebration "seen" list only) | SDK-matched |
| IDs | `expo-crypto` `randomUUID()` | ~58 |
| Backend | Cloud Functions for Firebase (2nd gen), Node.js 22 | `firebase-functions` 7.4.0, `firebase-admin` 14.5.1 |
| Database | Cloud Firestore + security rules v2 | — |
| Auth | Firebase Authentication (email/password + custom claims) | — |
| Tests | Jest (`jest-expo`) for the app; Vitest + `@firebase/rules-unit-testing` + Firestore emulator for the backend | — |
| Lint | ESLint 9 + `eslint-config-expo` (`npm run lint`) | — |
| Builds | EAS Build (`eas.json`: `development`, `preview` → APK) | — |

Why the **native** React Native Firebase SDK rather than the Firebase JS SDK? It gives a persistent offline cache on Android, so queued
writes survive app restarts, and more reliable auth persistence. The trade-off is that it can't run in Expo Go and needs a real build (APK).

**Shared logic.** `functions/src/logic/week.ts` holds the pure calendar, pay-period, task-schedule, payout and reminder-planning rules. It has no imports.
- The Cloud Functions use it directly.
- The app imports it as `@shared/week` (a `tsconfig.json` path alias that Metro resolves).

So the live "this week" earnings on every device and the server's instant credit (D99) are the same code.

## 3. Folder structure ✅

```
family-rewards-app/
├── app.config.ts            Expo config: name, Android package, plugins (RTL, notifications), google-services path
├── eas.json                 EAS build profiles (development, preview → APK)
├── eslint.config.js         ESLint (eslint-config-expo)
├── firebase.json            Firebase CLI: rules, indexes, functions, emulator ports
├── firestore.rules          Security rules (the security boundary)
├── firestore.indexes.json   Composite indexes for the app's queries
├── .firebaserc.example      Template → copy to .firebaserc (gitignored) with your project id
├── package.json             App dependencies and scripts (start, android, typecheck, test, lint, export:android)
├── src/
│   ├── app/                 Screens (Expo Router). Every file is a route.
│   │   ├── _layout.tsx        fonts, splash, SessionProvider, Stack
│   │   ├── index.tsx          sends each device to sign-in / parent / child
│   │   ├── sign-in.tsx        email + password sign-in
│   │   ├── parent/_layout.tsx     guard: parent role only
│   │   ├── parent/index.tsx       parent home: banners (consequences, weekly pay, family choices), child cards, undo/note bar
│   │   ├── parent/child/[childId].tsx   per-child tabs: Week (calendar, excuse days) · Money · Tasks (edit) · History (hearts / reminders with reasons, resolve, mistakes, tablet-free days; edit, remove)
│   │   ├── parent/chores.tsx           "משימות הבית": both children's chores in one place (add, edit, assign, delete)
│   │   ├── child/_layout.tsx      guard: child role only
│   │   └── child/index.tsx        child tablet tabs: My hearts (garden, today's tasks, choices, notes) · My week · My money; reminders
│   ├── components/
│   │   ├── Art.tsx            SVG Heart, Flower, Butterfly, SadFace, Coin
│   │   ├── Decor.tsx          softly floating background decorations (parent screens)
│   │   ├── HeartGarden.tsx    HeartBar (parent cards' progress bar)
│   │   ├── garden/            the child gardens (PRODUCT_SPEC §13.1–13.2)
│   │   │   ├── GardenScene.tsx  1200×400 scaled canvas: backdrop, heart-flowers (bloom once), butterflies, sign, note bubble
│   │   │   ├── FairyScene.tsx   Naomi's scenery, ambient life and tap-to-play elements
│   │   │   ├── SunnyScene.tsx   Arbel's scenery, ambient life and tap-to-play elements
│   │   │   ├── Butterflies.tsx  flying butterflies (waypoint loops, landings, tap to dart) and celebration bursts
│   │   │   ├── Celebration.tsx  full-screen 20-heart celebrations (magic flower / radiant sun)
│   │   │   ├── art.tsx          heart-flowers, buds, butterfly wings
│   │   │   ├── Snail.tsx        Naomi's snail: slow crawl, rests, eye stalks, tucks in when tapped (D82)
│   │   │   └── motion.tsx       loops, twinkles, drifting clouds, sparkle bursts
│   │   ├── ChildCard.tsx      parent card: progress, last ❤️ / last reminder, money, reminder marks this week, today's tasks, ❤️/reminder buttons
│   │   ├── Behavior.tsx       the child's "תמיד אפשר לתקן 🌱" section: three reminder marks, praise, fresh start (D83, D85, D86)
│   │   ├── TaskList.tsx       binary Done / Not done task rows (toggle for parents, read-only for children)
│   │   ├── TaskManager.tsx    chores of one child: add / edit (name, label, weekdays, reminder time) / assign to a child / delete
│   │   ├── WeekEarnings.tsx   this week's earnings: amount / 20 ₪ and five Sunday–Thursday day boxes (card or one line)
│   │   ├── ExcuseSheet.tsx    excuse or un-excuse a date range for one child or both
│   │   ├── WeekView.tsx       Sunday–Saturday calendar with week navigation and day details
│   │   ├── MoneyPanel.tsx     balance, this week's earnings, history; parent entry buttons
│   │   ├── MoneyEntrySheet.tsx  add / deduct money form (description required)
│   │   ├── ParentBanners.tsx  consequence banner (date chips, Completed)
│   │   ├── Tabs.tsx           segmented tabs
│   │   ├── Toast.tsx          Undo / Add-note bar
│   │   ├── TextSheet.tsx      bottom sheet for notes and removal reasons
│   │   └── Ui.tsx             Txt, Screen, Card, Button, Loading, Message
│   ├── lib/
│   │   ├── firebase.ts        auth/db instances; optional emulator via EXPO_PUBLIC_EMULATOR_HOST
│   │   ├── session.tsx        auth state + role claims → Session context
│   │   ├── data.ts            types, live Firestore hooks, parent actions
│   │   ├── dates.ts (+test)   Israel-time dates without Intl or device time zone
│   │   ├── money.ts (+test)   agorot ↔ "12.90 ₪" (RTL-safe)
│   │   ├── reminders.ts       schedules the tablet's reminder plan as local notifications
│   │   ├── garden.ts (+test)  garden theme per child, flower-spot layout, earned flowers, extras, which hearts bloom
│   │   ├── useGardenBlooms.ts remembers per tablet which hearts the garden already showed
│   │   └── format.ts          relative times and day labels
│   ├── i18n/index.ts          typed Hebrew dictionary + t(), weekday names
│   └── theme.ts               pastel palette, child accents (parents), garden themes (children), fonts, radius, shadow
├── functions/                 Cloud Functions package (separate npm project)
│   ├── src/index.ts             triggers (hearts, sad faces, money entries, old weekly payouts, task marks, excused days, …) + scheduled jobs (00:05 check, Friday 06:00 lock)
│   ├── src/instantCredit.ts     instant allowance credit (D99): reconcileDay, migration, nightly check, Friday lock
│   ├── src/logic/week.ts        SHARED pure rules: dates, pay period, task schedule, payout amount, reminder plan
│   ├── src/heartLogic.ts        pure heart accounting      src/applyHeart.ts       transaction
│   ├── src/sadLogic.ts          pure sad-face counting     src/applySadEvent.ts    transaction
│   ├── src/applyMoneyEntry.ts   purchase / bonus / correction → wallet (never below zero)
│   ├── src/applyPayout.ts       old weekly pay (before D99) → recalculated amount, credited once; `superseded` for instantly credited days
│   ├── scripts/bootstrap.ts     accounts, claims, family docs, default chores (only for a child with no chores)
│   ├── scripts/split-naomi-chore.ts + splitChore.ts   one-time migration: Naomi's combined chore → two chores (D78)
│   ├── scripts/family.example.json   template → family.local.json (gitignored)
│   └── test/                    rules*.test.ts, hearts.test.ts, phase2.test.ts, unit/*.test.ts
├── assets/                    Expo template icons/splash (placeholders until Phase 3)
└── docs/screenshots/          browser-preview screenshots with sample data
```

`ios/` and `android/` aren't committed. They are generated at build time from `app.config.ts` and its plugins.

## 4. Firestore data model

Everything lives under one family document: `families/{familyId}`. All collections below are implemented ✅.

### 4.1 Collections

| Path | Written by | Fields |
|---|---|---|
| `families/{fid}` | bootstrap | `createdAt` |
| `members/{uid}` | bootstrap | `role` (`parent`/`child`), `displayName`, `childId?`, `superAdmin` (true only for Mom, D88) |
| `children/{childId}` | bootstrap | `name`, `order` (0 = Arbel, 1 = Naomi) |
| `settings/config` | bootstrap | `heartThreshold` (20), `weeklyMaxAgorot` (2000), `timezone` (`Asia/Jerusalem`) |
| `hearts/{uuid}` | parent app, then server | see 4.2 |
| `sadEvents/{uuid}` | parent app, then server | same client fields as hearts (but `note` = the **required reason**, D87; older docs may have none), plus `resolvedAt/By`, `resolveNote` (parent, once); server fields `countedAt`, `weekId`, `consequenceId`, `clearedAt` (older docs may also have `uncountedAt`, `neverCounted`) |
| `summaries/{childId}` | **server only** (bootstrap fills in missing fields) | `childId`, `heartProgress`, `heartsLifetime`, `choicesEarned`, `moneyAgorot` (may be negative after a chore reversal, D99), `paidThrough` (last locked day, `''` if none), `creditsFrom` (D99: first day credited instantly; set by the migration), `instantCreditMigratedOn`, `updatedAt` |
| `familyChoices/{heartId}` | **server only** | `childId`, `earnedAt`, `earnedByHeartId`, `status` (`waiting`), `activity` (null), `scheduledFor` (null), `completedAt` (null) |
| `tasks/{taskId}` | bootstrap (default chores), then **parent app** (and the one-time migration script) | `childId`, `title`, `time` (optional label), `reminderTime` ("HH:MM" or null), `days` (0 = Sunday … 4 = Thursday), `order`, `startDate`, `endDate` (null or date), `createdBy/At`, `updatedBy/At`. A weekday change or a move to the other child ends this document and creates a new version (I33); deleting sets `endDate` to yesterday. Documents are never removed, so past days keep their chores. |
| `taskDone/{childId}_{date}_{taskId}` | parent app | `childId`, `date`, `taskId`, `done` (bool), `updatedBy`, `updatedAt`. One document per task per day, so it can't be duplicated; correcting means overwriting `done`. |
| `excusedDays/{childId}_{date}` | parent app | `childId`, `date`, `excused` (bool), `updatedBy`, `updatedAt` |
| `moneyEntries/{uuid}` | parent app (purchase / bonus / correction), then server | client: `childId`, `type`, `amount` (agorot), `note`, `localDate`, `createdAt`, `createdBy`. Server: `status` (`applied`/`rejected`), `delta`, `balanceAfter`, `rejectReason`, `processedAt` |
| `moneyEntries/weekly_{payoutId}` | **server only** | `type: 'weekly'`, `amount`, `periodStart`, `periodEnd`, `daysScheduled`, `daysCompleted`, `daysExcused`, `choresScheduled`, `choresDone`, `status: 'applied'`, `balanceAfter` (older entries have fewer of these, or `expected`/`completed`) |
| `dayCredits/{childId}_{date}` | **server only** (D99) | the day's fixed split `value`, `shares` (task → agorot), `titles`; what was credited: `excused`, `tasks`, `excusedTopUp`, `creditedAgorot`; `frozenAt`, `source` (`instant`/`migration`), `updatedAt` |
| `moneyEntries/{auto id}` (`chore`, `excused`) and `transition_{childId}` | **server only** (D99) | `type`, `amount`, `delta` (signed), `reversal`, `note` (chore name), `taskId`, `localDate` (the day it belongs to), `status: 'applied'`, `balanceAfter`; `transition` also `periodStart/End` |
| `weeklyPayouts/{childId}_{friday}` | before D99: **Friday job** (`requestedBy: 'auto'`) or a parent's fallback button, then server; since D99 read-only (the migration writes missed weeks, `paidBy: 'migration'`) | request: `childId`, `periodId` (the Friday), `requestedBy`, `requestedAt`. Server: `status` (`paid`/`empty`/`invalid`), `periodStart`, `periodEnd`, `daysScheduled`, `daysCompleted`, `daysExcused`, `choresScheduled`, `choresDone`, `amountAgorot`, `paidAt` |
| `sadWeeks/{childId}_{weekId}` | **server only** | `weekId` = the Sunday of the week the 😢 was **recorded** in (D57). Fields: `count`, `open`, `pendingActive`, `resolved`, `lastResolvedMs`, `cleared`, `consequencesActive`. A new week is a new document, so the Sunday reset needs no scheduled job. A child can read her own, read-only (D83). |
| `consequences/{sadEventId}` | server creates and auto-cancels; parents schedule, complete and cancel | `childId`, `weekId`, `dueAt`, `triggeredBy`, `reminderIds`, `resolvedCount`, `status` (`due` → `scheduled` → `completed`, or `cancelled`), `scheduledDate`, `scheduledBy/At`, `completedBy/At`, `cancelledBy` (parent) / `cancelledAt`, `cancelledBecauseOf` (server, mistake) |
| `parentTasks/{uuid}` | parent app, then server (D88–D90) | client: `assigneeUid`, `title` (1–80), `description` (≤ 500 or null), `dueAt` (timestamp or null), `done`, `doneBy`, `doneAt`, `createdBy/At`, `updatedBy/At`, `deletedAt/By` (soft delete). **Server only:** `notify {id, dueMs, sendAtMs, relay, sentAtMs, claimedAtMs, attempts, lastError}`, `notifiedAt`. Never visible to children. |
| `oneTimeTasks/{uuid}` | parent app, then server (D94, D95) | client: `childId`, `title` (1–80), `date`, `reminderTime` ("HH:MM" or null), `done`, `doneBy`, `doneAt`, `doneDate`, `createdBy/At`, `updatedBy/At`, `deletedAt/By` (removal). Server: `notify` (planned push), `notifiedAt`. **Never read by the pay calculation** (it reads only `tasks`), so one-time tasks can't affect the allowance. |
| `devices/{fcmToken}` | parent app and tablets (own entry only, D95) | `uid`, `token`, `platform`, `updatedAt`. Not readable by any app; the server reads it to send push notifications and deletes tokens FCM rejects. |

### 4.2 Lifecycle of a heart document

| Stage | Fields | Who |
|---|---|---|
| Created | `childId`, `note` (null or ≤280 chars), `localDate` (`YYYY-MM-DD`, Israel), `createdAt` (= server time), `createdBy` (= own uid) | parent app |
| Note edited | `note`, `noteUpdatedAt` (= server time); only while not removed | parent app |
| Applied | `appliedAt`, `progressAfter`, `earnedChoiceId?` | Cloud Function |
| Removed (undo/correction) | `removedAt` (= server time), `removedBy` (= own uid), `removeReason?`; only once | parent app |
| Reversed | `reversedAt`, `progressAfterReversal`, or `neverApplied: true` if removed before it was counted | Cloud Function |

`sadEvents` use the same client fields and note/removal updates. A parent may also resolve a reminder once (§4.5).

### 4.3 Indexes ✅ (`firestore.indexes.json`)

- `hearts`, `sadEvents`: `childId + createdAt DESC` (history); `childId + localDate` (calendar week)
- `consequences`: `childId + status` (the child's open tablet-free days, D83)
- `familyChoices`: `childId + earnedAt DESC`
- `taskDone`, `excusedDays`: `childId + date` (calendar, payout preview, server payout)
- `moneyEntries`: `childId + createdAt DESC`
- `weeklyPayouts`: `childId + periodId DESC`
- `dayCredits`: `childId + date` (the app's fixed day plans, D99)

These queries use automatic single-field indexes:
- the "waiting rewards" query (`status == 'waiting'`),
- open consequences (`status in [due, scheduled]`),
- the server's `consequences` query (`childId` and `weekId` equality).

### 4.4 Tasks, weekly pay and money ✅

**Week (D67): that week's Sunday → Thursday, locked on Friday 06:00** (before D99 it was also paid then).
- `payoutFridayFor(date)` = the next Friday strictly after `date`.
- `periodForFriday(F)` = `F − 5 … F − 1`.

**Per-chore earning (D80, `computePayout`)**, for each day of the period:
- Friday and Saturday never count (`isTaskWeekday`).
- The chores **due** that day are those whose `days` include the weekday and whose `startDate … endDate` contains the date.
  A day with no chores due is skipped (earns nothing).
- `choreShares(dayValue, due)` splits `dayValue(max)` = ⌊max ÷ 5⌋ (400 agorot) into whole-agora shares: ⌊400 ÷ n⌋ each, and the
  remainder (400 mod n) goes one agora each to the first chores sorted by `order`, then id. Shares always add up to exactly 400.
- The day earns the shares of the chores with `taskDone.done == true`, or the full 400 if the day is excused.
- Result: per-day `earnedAgorot`, `shares`, `chores`, `done`, plus `scheduledDays`, `completedDays`, `excusedDays`,
  `choresScheduled`, `choresDone` and `amountAgorot` (at most 5 × 400).

**Live weekly earnings** (`useWeekEarnings` in `data.ts`): the app runs `computePayout` on the live `tasks`, `taskDone` and
`excusedDays` of the current period, so the parent cards, the money tab and the child's tablet update the moment a chore is ticked
(from the local cache even offline), with the server's fixed day plans (`useDayPlans`) where they exist; the amount counts days up to today (`creditedSoFar`). `TaskList` shows each chore's share (the day's `plan`, else `dayChoreValues`); no daily total since D99. `earningsFridayFor(today, paidThrough)` chooses the period: Sunday–Thursday → this week;
Friday/Saturday → the week just finished until it's paid, then next week.

**Reminder plan** (`planReminders`, shared): for each of the next 28 days, skip excused days and non-task days. Group the due tasks that have
a `reminderTime` by time, giving one reminder per date and time with the task titles. The tablet turns this into one-off local notifications (§8).

**Chore edits never change the past** (D70, D77):
- in-place edits may only change name, label, reminder time and order, or set `endDate` once (today or later for a chore that has
  started — removing keeps today; a chore not started yet can be cancelled by ending it before its start);
- new chores and new versions start **tomorrow or later** (D99, `notBeforeTomorrow`), so a day's split never changes during the day; the child of a chore can't change in place — a move is
  an end + a new document for the other child, in one batch;
- start and end dates must be after `summaries.paidThrough`; nobody can remove a task document.

These are enforced by the rules and tested.

**Instant credit (D99, `instantCredit.ts`)** — replaces the automatic Friday transfer (D76):
1. `onTaskDoneWritten` / `onExcusedDayWritten` call **`reconcileDay(child, date)`**, one transaction: read the summary (`creditsFrom`),
   the day record `dayCredits/{child}_{date}`, the child's chores, the done marks of the plan's chores and the excused flag.
2. The plan (value + shares) is the stored one, or — the first time — `planForDay(tasks, date, max)`, which is then stored and never recalculated.
3. Target = `dayCredit(plan, done, excused)`; the history lines = `creditChanges(previous, target)` (one `chore` line per chore whose
   credit changed, or one `excused` line when the excused state flips; they always add up to the difference).
4. Write the lines, the new balance and the day record together. A repeat finds no difference and writes nothing → never twice.
5. Skipped: days before `creditsFrom` (old weekly payments), Friday/Saturday, days still to come (credited by the nightly check when they arrive).
6. **`nightlyAllowanceCheck`** (00:05): reconciles today (fixing its split) and the last 14 days of every migrated child.
   **`fridayLock`** (Friday 06:00): reconciles the week that ended, then sets `paidThrough` to its Thursday. No money moves.
   A child without `creditsFrom` (not migrated) is never credited or locked by these.
7. **Migration** (`migrateChild`, one transaction, once per child): pays each ended, unpaid Friday week with `computePayout` and the old
   fixed id `weekly_{child}_{friday}` (skipped if it exists), stores the open days' plans and credits them as one `transition_{child}` line,
   sets `paidThrough` and `creditsFrom`. `migrateAll` then reconciles the open days again. Script: `npm run migrate-instant-credit` (`--apply`).

**Old payout flow** (`applyPayout`, before D99; kept as a guard): a request for days on or after `creditsFrom` is marked `superseded` and never paid.
Otherwise: read the request (stop if it has a `status`), recalculate with `computePayout`, write `moneyEntries/weekly_{id}`, add to the balance,
move `paidThrough`. Since D99 the rules refuse new requests.

**Money flow** (`applyMoneyEntry`, one transaction):
1. A parent creates an entry: "+ הוספת כסף" writes a `bonus`, "− הורדת כסף" a `purchase` (amount > 0, at most 1,000,000 agorot = 10,000 ₪);
   older apps could also write a `correction` (≠ 0). **Every entry needs a non-blank note** (D91).
2. The server computes the signed delta.
3. If the balance would drop below 0, the entry is marked `rejected` (`insufficient`). Otherwise it is `applied` with `balanceAfter`.
4. Entries are never edited or deleted.

### 4.5 Weekly reminders, repair and tablet-free days ✅

Requirement: [PRODUCT_SPEC.md §3.4–3.6](PRODUCT_SPEC.md); decisions D40–D60, D83–D86. Pure rules are in `sadLogic.ts`
(`planWeek`); the transactions are in `applySadEvent.ts`. Reminders are still stored in `sadEvents`.

**States of a reminder:** *active* (counts) · *resolved* (`resolvedAt/By`, set by a parent, D85: no longer counts) ·
*removed* (given by mistake, D54: never counted) · *cleared* (`clearedAt`, set by the server when its day was completed or
cancelled by a parent, D86).

**Whole-week recalculation:** whenever a reminder (`onSadEventWritten`) or a tablet-free day (`onConsequenceWritten`) changes,
one transaction reads the child's reminders and days of that week (`childId` + `weekId` queries) and runs `planWeek`:

1. Each day keeps its three reminders (`reminderIds`). Days created before this model claim the earliest unclaimed reminders up
   to the one that triggered them.
2. A day still to come that lost a reminder given by mistake takes a spare active reminder of the same week in its place
   (its chosen date is kept), or is **cancelled automatically** (`cancelledBecauseOf`) if there is none. Resolving never cancels.
3. Every three active reminders that don't belong to a day make a new day `consequences/{third reminder id}` (`due`); the id
   means a day can never be created twice.
4. A completed or parent-cancelled day sets `clearedAt` on its reminders (a fresh start), and its `resolvedCount` is kept up to date.
5. The week doc gets `count` (active, not cleared), `open` (active, not in a day), `pendingActive` (active members of a day still
   to come), `resolved`, `lastResolvedMs`, `cleared`, `consequencesActive`.

Only differences are written, so a recalculation that changes nothing writes nothing (no trigger loops), and the result never
depends on how often or in which order the triggers run. Concurrent reminders are serialised by the transaction (tested: six at
once make exactly two days). A new week is a new document, so the Sunday reset needs no job. Hearts and money are never touched (tested).

**Parent UI:**
- A banner from a live query on consequences with status `due` or `scheduled`, on both parent phones, in-app only (no push, D56).
- Date chips (today plus 6 days) to choose the tablet-free day.
- A **Completed** button once that day has arrived, a **ביטול היום** link (parents decide, D85), and "מתוכן תוקנו: N" when some of its reminders were put right.
- History → תזכורות: **תוקן 🌱** (resolve, optional note) and **ניתנה בטעות** (mistake) per reminder, and a status line per reminder and per day.
- On each child card: the **"Last 😢: who, when"** hint (D59) and three reminder marks and "תזכורות השבוע: N" from `sadWeeks`.
- **On the child's tablet (D83):** `BehaviorPanel` reads her own `sadWeeks` doc for the current week (query on `childId` + `weekId`)
  and her open `consequences` (`childId` + `status in [due, scheduled]`, any week). `reminderMarks()` (shared) decides how many of
  the three marks are filled (`warningMarks()` for weeks written before D85); `resolved` and `cleared` drive the praise box and the
  fresh-start line. `sadEvents` and their reasons are never read on a tablet.

### 4.6 Parents' to-do list and its push notification ✅ (D88–D90, not deployed yet)

```
 Mom's or Dad's phone                      Firebase (europe-west1)                                     Dad's phone
 ────────────────────                      ───────────────────────                                     ───────────
 save task (title, dueAt) ──▶ parentTasks/{id}   (rules: who may create/edit/tick, D88)
                                   │
                                   ▼ onParentTaskWritten (retry: true)
                         planReminder(): send at dueAt − 30 min (or now if closer; nothing if past or undated)
                           1. enqueue Cloud Task  id = hash(task, edit time, due time)  ── same id twice = no-op
                           2. transaction: notify {id, dueMs, sendAtMs} if the plan is still current
                           3. delete the previous Cloud Task (best effort)
                                   │  … Cloud Tasks waits until sendAtMs (no polling) …
                                   ▼ sendParentTaskReminder (onTaskDispatched)
                           a. transaction: still open? same notify id and due time? not sent? not past due?
                              claimed < 2 min ago → throw (Cloud Tasks retries later) · else claim it
                           b. FCM to devices where uid == assigneeUid   ─────────────────────────────▶ "תזכורת: בעוד 30 דקות — …"
                           c. stamp sentAtMs (+ notifiedAt); failure → release claim, throw → retry
```

**How the 2-minute claim and the retries work together (D90: a duplicate rather than a loss).**
- Every attempt starts with a **transaction** that either *claims* the notification (`claimedAtMs = now`) or finds a reason not to send.
  Firestore transactions serialise, so two attempts running at once can't both claim it.
- If the claim is **younger than 2 minutes**, another attempt is probably sending right now. This attempt **fails on purpose**, and
  Cloud Tasks retries it after its backoff (20 s, 40 s, 80 s, then every 2 minutes). By then the first attempt has either stamped
  `sentAtMs` (the retry sees "already sent" and stops) or died.
- If the claim is **older than 2 minutes**, the attempt that made it **can't still be running**: the function timeout is 60 s, shorter than the claim.
  So it crashed or timed out, and this attempt takes over and sends. If the crash happened after FCM delivered but before the stamp, Dad gets it
  twice. That is the accepted trade-off. Both copies carry the same Android `tag`, so the second **replaces** the first in the tray.
- A temporary FCM error **releases the claim** at once and throws, so the retry doesn't wait 2 minutes.
- Retries stop when the notification is sent, the task is done, deleted or rescheduled, the due time passes, or after 30 minutes / 15 attempts.
- If no device is registered, the attempt records that and doesn't retry (nothing could receive it).

**Limits:** Cloud Tasks can schedule at most 30 days ahead; a task further away gets a relay Cloud Task that re-plans when closer (`MAX_DELAY_MS` = 29 days).
The phone's clock doesn't matter: all timing is on the server. Android may delay a high-priority FCM message slightly under battery saving.

## 5. Authentication ✅

- **Four Firebase Auth accounts**, email + password: two parents and one per tablet.
- `functions/scripts/bootstrap.ts` runs on a parent's computer with Google admin credentials. It:
  - creates any missing accounts and prints each generated password once,
  - sets **custom claims** `{ familyId, role: 'parent' }` (Mom also `superAdmin: true`, from `"superAdmin": true` in `family.json`) or `{ familyId, role: 'child', childId }`,
  - writes `members`, `children`, `settings/config` and empty `summaries`. It never overwrites existing balances,
  - creates the default `tasks` only for a child who has no tasks at all (afterwards parents manage chores in the app).
- `functions/scripts/split-naomi-chore.ts` (one-time, dry run unless `--apply`) ends Naomi's old combined chore today and creates the
  two new chores from tomorrow in one transaction; re-running is safe (D78, I45).
- The app reads claims from the ID token (`src/lib/session.tsx`). It refreshes the token on start, and falls back to the cached token when offline.
  - An account with no valid claims sees a "החשבון עדיין לא הוגדר" ("account not set up yet") screen.
- Sessions persist. Each tablet is signed in once by a parent, and the children never need a password.
- **Public sign-up should be disabled** in the Firebase console (Authentication → Settings → User actions), so nobody can create accounts with the app's public config.
  Even if someone did, the security rules give nothing to an account without claims set by the bootstrap script.

## 6. Authorisation — security rules ✅ (`firestore.rules`)

| Path | Parent (same family) | Child (same family) | Anyone else |
|---|---|---|---|
| `families/{fid}`, `members`, `settings` | read | read | ❌ |
| `children/{childId}` | read | read **own** | ❌ |
| `summaries/{childId}` | read | read **own** | ❌ |
| `hearts/{id}` | read; **create** (validated); **update** only note-edit or one-time removal | read **own** (`childId` = claim) | ❌ |
| `sadEvents/{id}` | read; create **with a reason** (D87); note-edit (never to empty); one-time removal; one-time resolve (stamped, D85) | ❌ **never** | ❌ |
| `familyChoices/{id}` | read | read **own** | ❌ |
| any write to summaries, familyChoices, members, children, settings | ❌ | ❌ | ❌ |
| `tasks/{id}` | read; **create** (start **tomorrow** or later (D99) and after the last locked day, weekdays only Sunday–Thursday, valid reminder time); **update** name, label, reminder time or order, or set `endDate` once (today or later; before its start to cancel a chore that hasn't started); never change weekdays, dates or child; never delete | read **own** | ❌ |
| `taskDone/{child_date_task}` | read; create/update **today or earlier** (D99), **until that week is locked**: a real task of that child, Sunday–Thursday only, a weekday the task is scheduled, not before its start date, ID must match the fields | read **own** | ❌ |
| `excusedDays/{child_date}` | read; create/update until that week is locked (future days allowed) | read **own** | ❌ |
| `moneyEntries/{id}` | read; **create** purchase / bonus / correction (integer agorot, at most 10,000 ₪, a non-blank note required); never `weekly`, never a status | read **own** | ❌ |
| `weeklyPayouts/{child_friday}` | read; ❌ no writes since D99 | read **own** | ❌ |
| `dayCredits/{child_date}` | read; ❌ server only (D99) | read **own** | ❌ |
| `sadWeeks/{id}` | read | read her own (D83); ❌ never write | ❌ |
| `consequences/{id}` | read; **only** set/change the tablet-free date (`due`/`scheduled` → `scheduled`) or mark `completed`, or cancel a `due`/`scheduled` day, stamped with uid and server time | read her own (D83); ❌ never write | ❌ |
| `parentTasks/{id}` | read; **create** for yourself (Super Admin: for any parent); **edit/soft-delete** if Super Admin or your own task (`createdBy == assigneeUid == you`); only the Super Admin changes `assigneeUid`; **tick/untick** if assignee or Super Admin (stamped `doneBy`/`doneAt`); never the server fields | ❌ **never** | ❌ |
| `devices/{token}` | create/update/delete **your own** entry (`uid` = you, ID = token); ❌ read | ❌ | ❌ |
| delete anything | ❌ (except your own `devices` entry) | ❌ | ❌ |

Date checks in the rules turn `YYYY-MM-DD` into a timestamp (`timestamp.date`) and use `dayOfWeek()`. "Paid weeks are locked" compares
the date with `summaries/{childId}.paidThrough`; ISO date strings compare correctly as text.

Create validation for hearts and 😢:
- The ID matches `^[A-Za-z0-9_-]{8,64}$`.
- Only the allowed keys are present.
- The child exists.
- `localDate` has the format `YYYY-MM-DD`.
- `note` is absent, null, or at most 280 characters for hearts; for 😢 it is **required**: a string of 1–280 characters that isn't only spaces (D87).
- `createdAt == request.time`.
- `createdBy == auth.uid`.

A second create with the same ID counts as an update and is rejected.

## 7. Cloud Functions ✅

Seven `onDocumentWritten` triggers, all `retry: true`, region `europe-west1`, `maxInstances: 2`, 256 MiB. Each one re-reads its document in a
transaction and uses server markers, so it is idempotent.

⚠️ **The Firestore database must be in `europe-west1`** (database ID `(default)`, Standard edition). 2nd-gen Firestore triggers must run in the
database's region; a database elsewhere makes the deploy fail (SETUP_GUIDE §7.1).

| Trigger | Collection | Work |
|---|---|---|
| `onHeartWritten` | `hearts` | `applyHeart`: progress, lifetime, family choice at 20 (below) |
| `onSadEventWritten` | `sadEvents` | `applySadEvent`: recalculates the week (§4.5) |
| `onConsequenceWritten` | `consequences` | `applyConsequence`: recalculates the week after a day is completed or cancelled (fresh start, D86) |
| `onMoneyEntryWritten` | `moneyEntries` | `applyMoneyEntry`: apply or reject; a purchase never takes the wallet below 0 (§4.4) |
| `onPayoutWritten` | `weeklyPayouts` | `applyPayout`: old weekly payments; `superseded` for instantly credited days (§4.4) |
| `onTaskDoneWritten` | `taskDone` | `reconcileDay`: credit or reverse the chore's share at once (D99, §4.4) |
| `onExcusedDayWritten` | `excusedDays` | `reconcileDay`: top the day up to its full value, or take it back (D99) |
| `nightlyAllowanceCheck` (scheduled) | daily 00:05 Israel time (Cloud Scheduler) | `runNightlyCheck`: fix today's split, re-check the last 14 days (D99) |
| `fridayLock` (scheduled) | Fridays 06:00 Israel time (Cloud Scheduler) | `runFridayLock`: lock the week that ended; no money (D99) |
| `onParentTaskWritten` | `parentTasks` | `scheduleParentTaskReminder`: plan, move or cancel the task's notification (§4.6) |
| `onOneTimeTaskWritten` | `oneTimeTasks` | `scheduleOneTimeTaskReminder`: plan, move or cancel the girl's daily reminder (D95); after each send, the next day's is planned |
| `sendParentTaskReminder` (task queue) | Cloud Tasks, one task per notification, **both kinds** (`job.kind`: missing = parent task, `'oneTime'` = child's one-time task) | `deliverReminder`: check, claim, send with FCM, stamp (§4.6). Retries 20 s → 2 min, 15 attempts within 30 min, 60 s timeout. |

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
- ✅ Task confirmations, excused days, purchases, bonuses, corrections and weekly-pay requests are queued offline too.
  Money entries show "בעיבוד…" ("processing") until the server has applied or rejected them.
  A purchase recorded offline can still be **rejected** later if the balance turns out to be too low.
- ✅ Task reminders are **local scheduled notifications** on the tablet: a 28-day plan rebuilt whenever the child's app is open, so they don't need internet.
- Weekly 😢 counts and "consequence due" records update only after the server processes a synced 😢, just like heart progress.
- ✅ Parent tasks created, edited or ticked offline are queued too; their push notification is planned (or cancelled) once the change reaches the server.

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
| Weekly payout twice | Fixed `weeklyPayouts/{childId}_{friday}` ID created in a transaction (job) or once (rules, parent), the server's `status` marker, and `paidThrough`. Tested: repeated and concurrent job runs, and job + parent button, credit once. |
| Chore edit changing the past | New chores/versions start after today; delete ends yesterday; rules forbid editing dates, weekdays or the child in place, and anything on or before `paidThrough` |
| Negative wallet | Server-side check inside a transaction; concurrent purchases are serialised (tested: 3 at once, 1 rejected) |
| 😢 counted twice / duplicate consequence | Server markers on each 😢; consequence ID = the 😢 that crossed the threshold; each day stores its three reminders; whole-week recalculation writes only differences (§4.5) |
| Task marked twice | One `taskDone` document per child, day and task; correcting overwrites `done` |
| Changing a paid week | Rules reject `taskDone` / `excusedDays` writes on or before `paidThrough` |
| Parent-task notification enqueued twice | Cloud Task id derived from task, edit time and due time; "already exists" is ignored |
| Old notification after an edit | The Cloud Task carries its `notify.id`; a different current id → it does nothing (and the old one is deleted) |
| Two delivery attempts at once / a retried attempt | Claim in a transaction; a claim < 2 min old makes the other attempt retry later; `sentAtMs` stops any resend |
| Attempt dies after sending | The claim expires after 2 min and a retry sends again (accepted duplicate, D90); same Android `tag` replaces the first |

## 10. Localisation and RTL

- ✅ `src/i18n/index.ts`: a typed Hebrew dictionary and `t(key, params)`. A Russian dictionary with the same keys is planned for Phase 3.
- ✅ `app.config.ts` sets `expo-localization` with `supportsRTL: true, forcesRTL: true`, so Android starts right-to-left on first launch.
- ✅ Layout follows the direction automatically (rows start on the right). Avoid `textAlign: 'left'/'right'` because Android swaps them in RTL.
  Latin input fields (email, password, amount) set `writingDirection: 'ltr'`.
- ✅ Bidirectional-text details:
  - date ranges use an ASCII hyphen (`20.11-26.11`), because an en dash is bidi-neutral and swaps the dates inside Hebrew;
  - amounts are wrapped in Unicode isolates (LRI…PDI), so "−13 ₪" stays together;
  - subtitles start with a Hebrew word, so alignment never depends on a leading number.
- 🔜 Russian (LTR) needs a **runtime** direction switch and an app reload. With `forcesRTL: true` the native side always forces RTL, so Phase 3 must change this.

## 11. Dates and time ✅

`src/lib/dates.ts` converts any instant to Israel time itself:
- standard time is UTC+2,
- daylight time is UTC+3, from the Friday before the last Sunday of March at 02:00 until the last Sunday of October at 02:00.

It doesn't depend on Hermes' `Intl` support or the device time zone. Tested for 2025–2027.

## 12. Build and distribution

- `app.config.ts` reads the Firebase config file from `process.env.GOOGLE_SERVICES_JSON` (an EAS file environment variable) or `./google-services.json` (local, gitignored).
- Config plugins: `expo-router`, `expo-font`, `expo-build-properties`, `expo-splash-screen`, `expo-localization`,
  `@react-native-firebase/app`, `@react-native-firebase/auth`, `expo-notifications` (its manifest adds the Android 13+ notification permission).
- `android.permissions` adds `SCHEDULE_EXACT_ALARM`, so reminders can fire on the minute once the tablet allows "Alarms & reminders".
- `eas.json` has two profiles:
  - `development`: a dev client APK for live development with `npx expo start --dev-client`,
  - `preview`: a standalone APK for the family's devices.
- Distribution is **private**: install the APK directly on the four devices. Google Play isn't needed.

## 13. Testing architecture

| Suite | Runner | Needs |
|---|---|---|
| `src/lib/dates.test.ts`, `src/lib/money.test.ts` | Jest (`jest-expo` preset) | nothing |
| `functions/test/unit/heartLogic.test.ts`, `unit/sadLogic.test.ts`, `unit/week.test.ts` | Vitest | nothing |
| `functions/test/rules.test.ts` (Phase 1), `rules.phase2.test.ts` (Phase 2) | Vitest + `@firebase/rules-unit-testing` | Firestore emulator (Java 21+) |
| `functions/test/hearts.test.ts` | Vitest + Admin SDK, calling `applyHeart` directly | Firestore emulator |
| `functions/test/phase2.test.ts` | Vitest + Admin SDK, calling `applySadEvent`, `applyMoneyEntry`, `applyPayout` (old weekly pay) and the chore-split migration directly | Firestore emulator |
| `functions/test/instantCredit.test.ts`, `unit/instantCredit.test.ts` | Vitest (+ Admin SDK): instant credit, reversals, excused days, fixed splits, migration incl. missed Fridays, Friday lock, nightly check, concurrency (D99) | Firestore emulator (unit: nothing) |
| `functions/test/unit/parentTaskLogic.test.ts` | Vitest: `planReminder`, `checkDelivery`, the message text | nothing |
| `functions/test/rules.parentTasks.test.ts` | Vitest + rules testing: who may create, edit, tick, delete parent tasks; devices; the Super Admin claim | Firestore emulator |
| `functions/test/parentTasks.test.ts` | Vitest + Admin SDK with a fake Cloud Tasks queue and fake FCM: scheduling, moving, cancelling, immediate send, relay, concurrent and retried delivery, crash → resend, invalid tokens | Firestore emulator |
| `src/lib/parentTasks.test.ts`, `src/lib/reason.test.ts` | Jest | nothing |
| `src/components/__tests__/*.test.tsx` | Jest + React Native Testing Library (Reanimated stubbed in `jest.setup.js`): the reason sheet and the to-do panel as Dad and as Mom | nothing |

`npm test` in `functions/` builds and then runs everything under `firebase emulators:exec --only firestore --project demo-family-rewards`.
The `demo-` prefix guarantees no real Firebase project is touched.

## 14. Operating costs

Expected **≈ $0 a month**. Family-scale usage is a tiny fraction of the free quotas for Firestore reads and writes, Functions invocations and Auth.
The Friday job uses one Cloud Scheduler job (3 jobs per billing account are free).
Parent-task notifications use **Cloud Tasks** (the first 1 million operations a month are free; a family uses a few hundred) and **FCM** (free). Nothing runs between notifications.
The Blaze (pay-as-you-go) plan is required for Cloud Functions, so set a budget alert. EAS Build's free tier is enough for occasional APK builds.
