# Implementation Status

_Last updated: 27 November 2026 · branch `claude/family-rewards-consultation-znixdz` · Phase 1 code `21028ff`, Phase 2 code in the commit after `0cd99fd`_

## Summary

| Phase | Scope | Status |
|---|---|---|
| **1** | Project setup, Firebase configuration, authentication and security rules, parent hearts and 😢, child heart progress, automatic 20-heart family rewards | ✅ **Code complete and tested locally** |
| **2** | Weekly calendar, daily tasks (binary), Friday pocket money (Friday→Thursday period), money ledger and purchases, 19:30 tablet reminders, **weekly 😢 count and tablet-free-day consequence** | ✅ **Code complete and tested locally** |
| **3** | Family activity scheduling, Russian, visual polish (icon, splash), APK installation guide, testing and fixes | ⏳ Not started |

> ⚠️ **Nothing has been deployed.** No Firebase project exists yet, and no APK has been built or installed.
> All tests run locally against the Firebase **emulator** with `demo-` project IDs. The screenshots come from a temporary browser preview with sample data.
> **The first real test happens on your PC and devices**, following [SETUP_GUIDE.md](SETUP_GUIDE.md).

---

## Phase 1 — hearts, accounts, security ✅

- **Accounts:**
  - Four separate accounts with role claims, set only by the bootstrap script.
  - Email + password sign-in; sessions persist and work offline.
  - Role guards on both the parent and child sections.
- **Parent:**
  - One-tap ❤️ / 😢, with a floating-heart animation and a 1.2 s double-tap guard.
  - A ~9 s bar with **Add note** and **Undo**; "Last ❤️: who, when".
  - Waiting family-choice banner; per-child history with note editing and removal with a reason.
- **Child:**
  - Heart garden of 20, lifetime total, recent hearts with notes, earned family choices.
  - A one-time celebration per reward. 😢 is never shown.
- **Server:** `onHeartWritten` → `applyHeart`: transactional, idempotent, an automatic reward at 20 with a reset to 0; rewards are never revoked.
- **Design:** Hebrew RTL forced natively, pastel theme, the Rubik font, SVG hearts, flowers and butterflies, floating decorations.

## Phase 2 — what the code does ✅

### Household tasks and weekly calendar
- [x] Tasks come from the family setup file (`functions/scripts/family.example.json` → `family.local.json`) via the bootstrap script:
  - Arbel: "Unload the dishwasher" and "Check and tidy the playroom" (19:30),
  - Naomi: **one** combined task, "Check and tidy the living room and the bedroom" (19:30),
  - all Sunday–Friday.
- [x] Each task is strictly **Done / Not done**. Only parents toggle it.
  - On the parent card for today; in the calendar for any past day.
  - The check mark bounces when a task is done.
- [x] **Excused day** toggle in the calendar (sick, holiday, trip): that day's tasks don't count.
- [x] **Weekly calendar**, Sunday → Saturday, with "previous" and "next" week buttons.
  - Each day shows hearts, task dots, a flower for a completed day, a lavender flower for an excused day and a pink flower on Saturday.
  - Today has a butterfly. Parents also see the 😢 count.
- [x] Selecting a day shows its tasks, hearts with notes, and 😢 (parents only).
- [x] Corrections to past days are possible **until that week is paid**. After that the rules lock them, and the UI says so.

### Pocket money
- [x] **Pay period Friday → Thursday (D61).**
  - From Friday on, the parent home shows a **weekly-pay banner** per child: "Naomi: 5/6 tasks ← 17 ₪", with the covered dates (for example 20.11-26.11).
  - A confirmation dialog shows the amount and the period.
- [x] The **server recalculates** the amount (`20 × completed ÷ expected`, whole shekels, half up), credits it **exactly once**, writes a history entry,
  and **locks** the period (`paidThrough`).
- [x] Purchases (a description is required), bonuses, and corrections (add or subtract, a reason is required).
  - The server applies them in a transaction. **The balance can never go below 0**: such an entry is kept, marked rejected, and the parent sees why.
- [x] The balance and the next payment (for example "Friday 27.11, for the tasks of 20.11-26.11") are shown on both parent and child screens.
- [x] **Children see** their balance plus a simple history (D64). Rejected entries are hidden from them.

### Weekly 😢 count and consequence (PRODUCT_SPEC §3.4)
- [x] Server-side, exactly-once counting per child, by the **week the 😢 was recorded** (Sunday–Saturday, Israel time).
  A new week starts a new count automatically.
- [x] At 3 (then 6, 9, …): a consequence is created, **"one day without a tablet"**, which can never be duplicated.
- [x] A **prominent in-app banner on both parent phones**: "נעמי הגיעה ל-3 פרצופים עצובים. מגיע יום אחד בלי טאבלט." ("Naomi has reached 3 sad faces. One tablet-free day is due.")
  - It notes that school use is allowed and that the app doesn't block the tablet.
- [x] Parents **pick the day** (chips for today plus 6 days; the day can be changed) and **mark it "התקיים ✓"** (took place) once that day has arrived.
  An unfinished consequence stays pending across weeks.
- [x] Removing a mistaken 😢:
  - the count is corrected;
  - if it drops below the threshold, the latest **not-completed** consequence is **cancelled automatically**;
  - completed ones stay; full audit trail; no compensation.
- [x] The parent card shows **"😢 השבוע: N"** ("😢 this week: N") and **"עצוב אחרון: אבא, לפני 15 דק׳"** ("Last 😢: Dad, 15 min ago"). Nothing is blocked automatically.
- [x] Children can't read any of it, and their tablets get no negative notifications. Hearts and money are never touched.

### 19:30 reminders
- [x] Local scheduled notifications on the **child tablets only**, **Sunday–Friday at 19:30**, with the default sound and an Android channel.
  - Title: "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋"); the body names the room(s).
- [x] Permission is requested on Android 13+. Reminders are rescheduled whenever the child's app opens and cancelled on sign-out. They work offline.

### Tablet layout
- [x] Three large tabs: **הלבבות שלי · השבוע שלי · הכסף שלי** (my hearts · my week · my money).
- [x] The home tab adds "המשימות שלי היום" ("my tasks today"), read-only: "בוצע! 🌟" ("done!") or "עוד לא" ("not yet").

### Parent per-child screen
- [x] Three tabs: **שבוע · כסף · היסטוריה** (week · money · history).

---

## Verification performed (27 November 2026, Linux container, Node 22, Java 21)

| Check | Result |
|---|---|
| Fresh install from lockfiles (`npm ci`, root and `functions/`) | ✅ |
| App TypeScript (`npx tsc --noEmit`) | ✅ |
| App lint (`npm run lint` → `expo lint`, ESLint now configured) | ✅ 0 problems |
| App unit tests (`npm test`): Israel dates 6, money formatting 2 | ✅ **8/8** |
| Functions TypeScript (`npm run typecheck`) | ✅ |
| Backend tests (`npm test` in `functions/`, Firestore emulator) | ✅ **105/105** |
| — Phase 1 security rules (`rules.test.ts`) | ✅ 24 |
| — Phase 2 security rules (`rules.phase2.test.ts`) | ✅ 20 |
| — heart accounting on the emulator (`hearts.test.ts`) | ✅ 7 |
| — sad faces, money, weekly pay on the emulator (`phase2.test.ts`) | ✅ 20 |
| — pure logic: hearts 9, sad faces 7, week and payout 18 (`unit/`) | ✅ 34 |
| Rules tests catch real holes: (a) `sadEvents` readable by children (Phase 1); (b) paid-week lock removed, and children allowed to read consequences (Phase 2) | ✅ each weakened rule made a test fail; rules restored |
| Android JS bundle (`expo export --platform android`), including the shared `@shared/week` logic | ✅ Hermes bytecode ~4.3 MB |
| Native Android generation (`expo prebuild`, dummy Firebase file, deleted afterwards) | ✅ plugins apply; RTL forced; `POST_NOTIFICATIONS` permission present |
| Visual check in a temporary browser preview with sample data (mocks removed afterwards) | ✅ Screenshots in `docs/screenshots/`. Several RTL fixes made from it (date ranges, amounts, arrows, alignment). |

What the Phase 2 backend tests cover:

**Weekly pay**
- the Friday→Thursday period (a Friday's own task and Saturday are ignored)
- 5/6 → 17 ₪ and 12/12 → 20 ₪
- excused days, credited exactly once, period locked, added to the existing balance
- non-Friday requests rejected

**Money**
- bonuses and purchases
- never below zero (including negative corrections)
- three simultaneous purchases → exactly one rejected
- invalid amounts, exactly-once processing

**Sad faces**
- the consequence at the 3rd 😢 in a Sunday–Saturday week, a new count from Sunday, the next consequence only at 6
- children counted independently, counted exactly once
- removal cancels a scheduled consequence, a completed one stays, and a recount creates no duplicate
- removal before counting is ignored, hearts and money untouched, 6 concurrent 😢 → exactly 2 consequences

**Rules**
- tasks: child-own reads; only parents confirm; no Saturdays, wrong IDs, other children's tasks or days before the start; paid weeks locked
- excused days
- money: types, notes, amounts; no `weekly` or status from phones; no edit or delete; child-own history
- payouts: Fridays only, not future, once, no amount from the phone
- consequences: children can't read; parents can only schedule or complete; can't create, cancel or delete

## Not verified yet (honest list)

- ❌ **No real Firebase project.** Rules, indexes and the four functions have never been deployed. Sign-in against real Auth is untested.
- ❌ **No real Android device.** Nothing has been checked on a device: rendering, RTL, fonts, animations, keyboard, permissions,
  **19:30 notification delivery and sound**, offline sync, tablet layouts.
- ❌ **Triggers end to end.** In this container the Functions emulator couldn't register with the Firestore emulator (a network proxy limitation).
  All four `apply*` functions are tested directly; the triggers are thin wrappers around them.
- ❌ **Bootstrap script** (now including tasks) has never run against real Firebase or the Auth emulator.
- ❌ **No EAS build** yet.
- ❌ **Expo docs** couldn't be fetched from the container. APIs were checked against the installed package sources and types.

---

## Known limitations and technical notes

| # | Limitation | Impact / plan |
|---|---|---|
| L1 | RTL is forced natively (`forcesRTL: true`). | Russian (LTR) in Phase 3 needs a runtime direction switch and reload. |
| L2 | Family choices can only be **listed**; scheduling the activity is Phase 3. | Phase 3. |
| L3 | If the server rejects a write (for example rules not deployed), the app only logs a console warning. Hearts stay "waiting to sync"; money entries show "processing". | Consider a visible error later. |
| L4 | The celebration's "already seen" memory is per device. Reinstalling shows it again for rewards still waiting. | Acceptable. |
| L5 | Summaries are maintained incrementally (hearts, money). There is no "rebuild from history" tool. | Could be added if ever needed. |
| L6 | Progress, balances, 😢 counts and consequences update only after the server processes a synced record. An offline purchase may be rejected later. | By design: totals are server-only. |
| L7 | `localDate`, today's tasks and the 19:30 reminders use the **device clock**. A wrong clock or time zone gives wrong days and times. | Keep automatic date and time (Israel) on all devices. |
| L8 | A role change by the bootstrap script needs an app restart or a new sign-in. | Documented in SETUP_GUIDE. |
| L9 | Sign-out controls are deliberately hidden (butterfly tap, 3 s long press). | Intentional. |
| L10 | Two parents can still record the same moment twice. | "Last ❤️" and "Last 😢" hints; can't be fully prevented. |
| L11 | App icon, adaptive icon and splash are the Expo template placeholders. | Phase 3. |
| L12 | The heart threshold (20) and weekly maximum (20 ₪) live in `settings/config` (from the setup file). No in-app editor. | Matches the spec. |
| L13 | `npm audit`: 29 issues in the app tree (22 moderate, 7 high) and 18 in `functions/` (13 moderate, 5 high), mostly build and CLI tooling. | Not reviewed. Don't run `npm audit fix --force`, which would break SDK-matched versions. |
| L14 | Use `npm ci` for a clean install. | — |
| L15 | Windows: `firebase.json`'s `predeploy` uses `$RESOURCE_DIR`; firebase-tools translates it via `cross-env-shell`. | Checked in source, not on Windows. |
| L16 | The app can't run in Expo Go or a web browser (native Firebase). | Use an APK, or a development build. |
| L17 | The weekly-pay banner looks back **three Fridays**. An older unpaid week won't be offered; once a newer week is paid, older days are locked anyway. | Confirm each Friday (or within three weeks). |
| L18 | Tasks have no in-app editor (I21). Changing tasks means editing the setup file and re-running bootstrap. | Matches "keep it simple"; revisit if needed. |
| L19 | The reminder uses the default notification sound, not a custom "gentle" sound file. | Could be added in Phase 3 polish. |
| L20 | The tablet-free date can be picked from today to 6 days ahead. Completing it is offered once that date has arrived. | Simple by design (I26). |

---

## Remaining work

### Next — first real deployment (on your PC, following [SETUP_GUIDE.md](SETUP_GUIDE.md))
1. Create the Firebase project; deploy rules, indexes and the four functions; run the bootstrap (it now also creates the tasks).
2. Build a preview APK, install it on the four devices, allow notifications on the tablets, and run the manual checklist (SETUP_GUIDE Part 11).
3. Report problems so they can be fixed before Phase 3.

### Phase 3 (not started) — open questions Q9–Q11 in [DECISIONS.md](DECISIONS.md#open-questions-not-decided--do-not-assume)
- Family activity scheduling: record the chosen activity and date, mark it completed, show it on both tablets.
- Russian translation and a per-device language switch (LTR/RTL).
- Visual polish: app icon, splash, refinements after real-device feedback, possibly a custom gentle reminder sound.
- APK installation and update guide, final testing and fixes.
