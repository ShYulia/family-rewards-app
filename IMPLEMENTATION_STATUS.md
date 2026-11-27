# Implementation Status

_Last updated: 27 November 2026 (sad-face policy added as a planned requirement) · branch `claude/family-rewards-consultation-znixdz` · Phase 1 code commit `21028ff`_

## Summary

| Phase | Scope | Status |
|---|---|---|
| **1** | Project setup and architecture, Firebase configuration, authentication and security rules, parent heart-awarding interface, child heart progress, automatic 20-heart family rewards | ✅ **Code complete and tested locally.** ⚠️ **Not yet run against a real Firebase project or on a real Android device.** |
| **2** | Weekly calendar, daily recurring tasks, Friday allowance, money ledger and spending, local 19:30 tablet notifications | ⏳ Not started (waits for the open decision on the payment period, Q1) |
| **3** | Family activity scheduling, Russian, visual polish (icon, splash, animations), APK installation guide, testing and fixes | ⏳ Not started |
| **Planned (phase not assigned)** | **Weekly 😢 count and consequence:** 3 😢 in a Sunday–Saturday week → one day without recreational tablet use, with parent alert and confirmations (PRODUCT_SPEC §3.4) | ⏳ **Not started: no code, no tests.** Requirements are documented only; phase is open (Q18). |

> **Nothing has been deployed.** No Firebase project has been created, and no APK has been built or installed.
> Every test so far ran locally, against the Firebase **emulator** with a `demo-` project ID.

---

## Phase 1 — what the code does

### Accounts and roles
- [x] Four separate accounts (two parents, two tablets) created by `functions/scripts/bootstrap.ts`, which also sets the role claims.
- [x] Email + password sign-in screen (`src/app/sign-in.tsx`); sessions persist on each device.
- [x] Each device is routed automatically to the parent or child experience (`src/app/index.tsx`), with role guards on both sections.
- [x] Accounts without role claims see a "החשבון עדיין לא הוגדר" ("account not set up yet") message with a sign-out button.
- [x] The app opens offline using the cached token.
- [x] Sign-out: tap the butterfly on the parent home screen, or long-press the greeting for 3 s on a tablet. Both ask for confirmation.

### Parent phone
- [x] Home screen with one card per child: progress "N מתוך 20" ("N of 20"), a progress bar, "Last ❤️: who, when", and big ❤️ and 😢 buttons.
- [x] One tap records a heart; a heart floats up from the button.
- [x] One tap records 😢.
- [x] Bar after each tap, visible ~9 s, with **Add note** (opens a note sheet) and **Undo**.
- [x] A second tap within 1.2 s on the same button is ignored.
- [x] Banner listing earned family choices waiting to be planned.
- [x] Per-child history screen (`/parent/child/[childId]`):
  - lifetime hearts, choices earned, current progress,
  - tabs for hearts and 😢 (parents only),
  - edit a note, remove a record with an optional reason,
  - removed records stay visible, crossed out, with who removed them and why,
  - unsynced records show "ממתין לסנכרון" ("waiting to sync").

**What Phase 1 does — and doesn't do — for 😢**

| Implemented ✅ | Not implemented ❌ (planned, PRODUCT_SPEC §3.4) |
|---|---|
| One-tap 😢 with an optional note (parent only) | Weekly 😢 counter per child (Sunday–Saturday, Israel time) |
| Stored in a separate `sadEvents` collection that **children can never read** (rule-tested) | Automatic weekly reset at the start of Sunday |
| Undo, and removal with reason, who removed it and when; nothing deleted | Threshold of 3 → "consequence due" record |
| Never affects hearts or money (no code connects them) | Parent notification or prominent alert |
| Parent history tab "עצוב (רק להורים)" ("Sad, parents only") | Parents confirming applied and fulfilled; pending consequences surviving the weekly reset |
| 1.2 s double-tap guard on the 😢 button | Counting continuing after a consequence (6, 9, …); duplicate-consequence protection |
| Children's tablets show and receive nothing about 😢 | "Last 😢: who, when" hint (proposed, Q17) |

### Child tablet
- [x] Greeting with flower and butterfly art.
- [x] **Heart garden**: 20 heart slots that fill right-to-left. A new heart pops in.
- [x] "עוד N לבבות לבחירה משפחתית!" ("N more hearts to a family choice!") and the lifetime total.
- [x] Recent hearts (up to 12 shown) with the parents' notes, who gave each and when. Removed hearts are hidden.
- [x] "הבחירות המשפחתיות שלי" ("My family choices") card for earned rewards that aren't done yet.
- [x] **Celebration** (falling butterflies, flowers and hearts, a beating heart) once per newly earned reward on that tablet.
- [x] Two-column layout on wide tablets, a single column on narrow screens.
- [x] 😢 records are never requested or shown.

### Server and security
- [x] `firestore.rules`: see the authorisation table in [ARCHITECTURE.md](ARCHITECTURE.md#6-authorisation--security-rules-).
- [x] Cloud Function `onHeartWritten` → `applyHeart()`:
  - transactional and idempotent counting,
  - at 20 hearts: automatic reward and progress reset to 0,
  - removal reverses a heart exactly once,
  - earned rewards are never revoked.
- [x] Composite indexes for all app queries (`firestore.indexes.json`).
- [x] Bootstrap script: idempotent, never resets balances, prints new passwords once, `--reset-password` option.

### Design and localisation
- [x] Hebrew UI, right-to-left forced natively from the first launch. Feminine forms in child texts.
- [x] Pastel theme, the Rubik font, and hand-made SVG hearts, flowers and butterflies with softly floating background decorations.
- [x] Israel-time date logic (`src/lib/dates.ts`).

### Build configuration
- [x] `app.config.ts` (Android package `app.familyrewards.home`, plugins, RTL, Firebase config path).
- [x] `eas.json` (`development` and `preview` APK profiles).
- [x] `.gitignore` excludes `google-services.json`, `.firebaserc`, `*.local.json`, service-account files and `.env`.

---

## Verification performed

All checks were run on 27 November 2026 in the development container (Linux, Node 22, Java 21).

| Check | Result |
|---|---|
| App TypeScript (`npx tsc --noEmit`) | ✅ passes |
| App unit tests (`npm test`, Jest): Israel-time dates, 6 tests | ✅ 6/6 |
| Functions TypeScript (`npm run typecheck` in `functions/`) | ✅ passes |
| Backend tests (`npm test` in `functions/`, Firestore emulator) | ✅ **40/40** |
| — security rules (`test/rules.test.ts`) | ✅ 24 |
| — heart accounting against the emulator (`test/hearts.test.ts`) | ✅ 7 |
| — pure heart logic (`test/unit/heartLogic.test.ts`) | ✅ 9 |
| Rules tests catch a real hole: `sadEvents` read was deliberately loosened to all family members | ✅ the test failed as expected; the rule was restored |
| Android JavaScript bundle (`npx expo export --platform android`) | ✅ compiles to Hermes bytecode (~4.1 MB) |
| Native Android project generation (`npx expo prebuild`, with a dummy Firebase config, then deleted) | ✅ plugins apply; `supportsRtl="true"` and `ExpoLocalization_forcesRTL=true` confirmed |
| Visual check in a temporary browser preview with sample data (mock files removed afterwards) | ✅ screenshots in `docs/screenshots/` |

What the backend tests cover:

**Security rules (24 tests)**
- parents create valid hearts, with or without a note
- the same ID can't be written twice
- a parent can't impersonate the other parent or set server fields
- invalid child, date, note length, client clock and ID are rejected
- children, strangers and signed-out users can't award hearts
- removal works only once, and history is kept
- notes can't be edited after removal
- records can't be moved to another child or deleted
- children can't edit or remove anything
- a child reads only her own hearts, summary, rewards and profile
- children can never read 😢, even their own
- nobody writes summaries or rewards from the app, parents included
- members and settings are read-only

**Heart accounting (7 tests)**
- exactly-once counting under repeated triggers
- the reward at 20 hearts and the restart at 0
- children counted independently
- a removed heart is reversed once
- a heart undone before the server processed it is never counted
- removing the 20th heart doesn't revoke the reward
- 8 simultaneous hearts are counted correctly

---

## Not verified yet (honest list)

- ❌ **No real Firebase project.** The rules, indexes and functions have never been deployed. Sign-in against real Firebase Auth is untested.
- ❌ **No real Android device or emulator.** The app hasn't run on Android; animations, fonts, RTL rendering, keyboard behaviour and performance are unverified on device.
- ❌ **The Cloud Function trigger wiring wasn't exercised end to end.** The container's network proxy blocked the Functions emulator from registering with the Firestore emulator.
  `applyHeart()`, the code the trigger runs, is fully tested directly. The trigger itself is a 5-line wrapper. Expect it to work on a normal PC, but it is unverified.
- ❌ **No EAS build yet.** `eas init` and `eas build` have never been run for this project.
- ❌ **The bootstrap script has never run** against real Firebase or the Auth emulator.
- ❌ **Lint wasn't run.** `AGENTS.md` asks for `npx expo lint`, but ESLint isn't configured. Running it the first time would generate a config; that is planned for Phase 2.
- ❌ **Expo documentation couldn't be fetched** from the container (network policy). Expo, React Native and Firebase APIs were checked against the installed packages' source and type definitions instead.

---

## Known limitations and technical notes

| # | Limitation | Impact / plan |
|---|---|---|
| L1 | RTL is forced natively (`forcesRTL: true`). | Russian (LTR) in Phase 3 needs a runtime direction switch and reload. |
| L2 | Family choices can only be **listed**. Parents can't yet record the activity, date or completion; the rules block all client writes to `familyChoices`. | Phase 3 adds parent scheduling, with new rules and tests. |
| L3 | If a write is rejected (for example rules not deployed), the app only logs a console warning. The record stays "waiting to sync" in history. | Consider a visible error in Phase 2/3. |
| L4 | The celebration's "already seen" memory is per device (AsyncStorage). Reinstalling or clearing app data shows it again for rewards still waiting. | Acceptable. |
| L5 | Removing a heart after progress has reset clamps progress at 0. Summaries are maintained incrementally; there is no "rebuild from history" tool. | Acceptable for now. A recompute tool could be added if ever needed. |
| L6 | Progress and rewards update only after the server processes a heart; an offline phone shows the new heart in history but not the new progress. | By design: totals are server-only. |
| L7 | `localDate` comes from the device clock (converted to Israel time). A device with a wrong clock records the wrong day. | Keep automatic time enabled on all devices. |
| L8 | A role change by the bootstrap script needs the app to restart or the user to sign in again before it takes effect. | Documented in SETUP_GUIDE. |
| L9 | Sign-out controls are deliberately hidden (butterfly tap, 3-second long press). | Intentional, so children don't sign out by accident. |
| L10 | Two parents can still record the same real-world moment twice. | Mitigated by the "Last ❤️: who, when" hint; can't be fully prevented. |
| L11 | App icon, adaptive icon and splash image are the Expo template placeholders. | Phase 3 visual polish. |
| L12 | The heart threshold lives in `settings/config` (default 20), with no in-app editor. | Matches the spec (fixed at 20). |
| L13 | `npm audit` reports 29 issues in the app's dependency tree (22 moderate, 7 high) and 18 in `functions/` (13 moderate, 5 high), mostly from build and CLI tooling. | Not reviewed yet. Don't run `npm audit fix --force`: it would break SDK-matched versions. Review in Phase 2. |
| L14 | Use `npm ci`, not `npm install`, for a clean install. The lockfile pins the Jest preset that `jest-expo` needs. | — |
| L15 | Windows: the `predeploy` hook in `firebase.json` uses `$RESOURCE_DIR`. | firebase-tools runs hooks through `cross-env-shell`, which translates this on Windows, so no change is needed. (Checked in the firebase-tools source, not on a Windows machine.) |
| L16 | The app can't run in Expo Go or a web browser (native Firebase). | Use an APK, or a development build for live development. |
| L17 | 😢 records aren't processed by any server logic: there are no weekly counts or consequences yet. The parent card shows "Last ❤️" but no "Last 😢". | Planned requirement (PRODUCT_SPEC §3.4, ARCHITECTURE §4.5 proposal). |

---

## Remaining work

### Before Phase 2 — family decisions
- **Q1 (blocking):** the exact accounting period for the Friday payment.
- Q2–Q8 in [DECISIONS.md](DECISIONS.md#open-questions-not-decided--do-not-assume): excused days, reminder on Saturday, the dishwasher reminder,
  the child's money history, task management scope, mid-week task changes.
- Q12–Q18: details of the weekly 😢 consequence (removal after a consequence is due, enforcement, alert mechanism, what "applying" records,
  week date source, avoiding duplicate incidents, which phase).

### Before or alongside Phase 2 — first real deployment (on your PC, following [SETUP_GUIDE.md](SETUP_GUIDE.md))
1. Create the Firebase project, deploy rules, indexes and functions, and run the bootstrap.
2. Build a preview APK, install it on the four devices, and run the manual test checklist (SETUP_GUIDE §11).
3. Report any problems so they can be fixed before Phase 2 builds on top.

### Phase 2 (not started)
- Tasks: Arbel's two tasks and Naomi's one combined task, Sunday–Friday, binary Done / Not Done, parent confirmation and corrections until payout.
- Weekly calendar (Sunday–Saturday, week navigation, decorated day cells, day details, 😢 for parents only).
- Money ledger: weekly payment, purchases, bonuses, corrections; server-enforced non-negative balance; full history.
- Friday weekly payment: automatic calculation `20 × completed ÷ expected`, rounded; confirmed once by a parent; the covered period shown clearly (**after Q1**).
- Local scheduled 19:30 notifications on tablets ("הגיע הזמן לבדוק שהכול מסודר! 🦋"), with a gentle sound and permission handling.
- Security rules and server tests for all of the above. Set up ESLint and run lint.

### Weekly 😢 count and consequence (new requirement; not started; phase not assigned — Q18)
- Server-side, exactly-once weekly counting per child (Sunday–Saturday, Israel time) with an automatic Sunday reset.
- At 3 😢 (then 6, 9, …): a "consequence due" record (one day without recreational tablet use) with no possible duplicates.
  Pending consequences survive the weekly reset.
- Parent alert (mechanism open, Q14). Parents confirm applied and fulfilled. Parent-only visibility; nothing on the tablets.
- Removal of erroneous 😢 adjusts the count, with audit history. The effect on an already-due consequence is open (Q12).
- 😢 recording stays a single tap. No deductions of hearts or money.
- New security rules and emulator tests (see ARCHITECTURE §4.5).
- Resolve Q12–Q18 in [DECISIONS.md](DECISIONS.md#open-questions-not-decided--do-not-assume) first.

### Phase 3 (not started)
- Family activity scheduling: record the chosen activity, date, mark completed, shown on both tablets.
- Russian translation and a per-device language switch (LTR/RTL).
- Visual polish: app icon, splash, task-completed animation, refinements after real-device feedback.
- APK installation and update guide, final testing and fixes.
