# Implementation Status

_Last updated: 28 November 2026 (children's garden redesign implemented) · branch `claude/family-rewards-consultation-znixdz` · Phase 1 code `21028ff`, Phase 2 code `77ee0c0`, Phase 2 adjustments `2db807d`, EAS project link `08aff79`, Kotlin 2.4 build fix `903433f`, child garden redesign (this update). Server code and security rules unchanged since `2db807d`._

## Summary

| Phase | Scope | Status |
|---|---|---|
| **1** | Project setup, Firebase configuration, authentication and security rules, parent hearts and 😢, child heart progress, automatic 20-heart family rewards | ✅ **Code complete and tested locally** |
| **2** | Weekly calendar, binary tasks **Sunday–Thursday** (Friday and Saturday off), Friday pocket money (that week's Sunday–Thursday), excused days and ranges (one or both children), **task editing in the app**, money ledger and purchases, per-task tablet reminders, weekly 😢 count and tablet-free-day consequence | ✅ **Code complete and tested locally** · ⏳ **real-device test pending** (SETUP_GUIDE Part 14) |
| **Child redesign** | Two storybook gardens (Naomi: fairy garden, Arbel: sunny garden), heart-flowers that bloom once, flying butterflies, tap-to-play elements, two 20-heart celebrations. Brought forward from Phase 3 at the family's request (D72–D74) | ✅ **Code complete and tested locally** · ⏳ **real-device test pending** (SETUP_GUIDE §14.8) |
| **3** | Family activity scheduling, Russian, remaining visual polish (icon, splash), testing and fixes | ⏳ **Not started — only after the family approves Phase 2 on real devices** (D71) |

> ✅ **Deployed on 28 November 2026** (SETUP_GUIDE Parts 1–12, run on the Windows PC): a real Firebase project on Blaze, Firestore in `europe-west1`,
> the rules, the 9 indexes and the four functions deployed, the four family accounts created by the bootstrap (roles checked), and a **preview APK built with EAS**.
> ⏳ **Not yet done:** installing the APK on the four devices (Part 13) and the real-device test plan (Part 14).
> The local tests still run against the Firebase **emulator** with `demo-` project IDs.

---

## Children's garden redesign ✅ (PRODUCT_SPEC §13.1–13.2)

- [x] **Per-child themes** by child ID: Naomi's pink-and-purple **fairy garden**, Arbel's yellow-and-red **sunny garden**. Header, tabs and cards on the child screen use the theme; parent screens are unchanged.
- [x] **Storybook garden** across the full width of the home tab, scaled from a 1200 × 400 design canvas. Layered scenery, 20 flower spots at three depths, a progress sign.
- [x] **Heart-flowers:** six flower kinds per garden, each with a large, high-contrast heart centre; unearned spots are green buds without hearts. Earned flowers are larger and equally prominent in both gardens.
- [x] **Earned flowers never move.** Only new hearts bloom (grow, bloom, sparkle, note bubble), once per tablet, at most three in a row, including hearts that arrived while the tablet was closed.
- [x] **Two flying butterflies per garden** on natural loops across the garden, with flapping wings and landings on flowers; tap to make one dart away.
- [x] **Calm ambient life**, balanced between the girls (D74). **Tap-to-play:** Naomi: fairy door, toadstool, pond · Arbel: sun, swing, birdhouse. **Extras at 5/10/15 hearts:** fairy lights, lotus, rainbow · flags, bees, kite.
- [x] **Two equally spectacular 20-heart celebrations:** a giant magic flower (Naomi) and a radiant sun with 20 orbiting hearts (Arbel); same message structure; subtle flowers along the bottom. Still once per reward per tablet.
- [x] "Remove animations" (Android) turns all loops off.
- No new dependencies (Reanimated 4 and react-native-svg only). The old heart grid, the old celebration and the floating decorations on the child screen were removed; the parent screens keep theirs.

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
- [x] **Tasks run Sunday–Thursday only.** Friday and Saturday are days off: no tasks and no reminders. Hearts and 😢 work every day.
- [x] The first tasks come from the family setup file via the bootstrap script, which only creates them if they don't exist:
  - Arbel: "Unload the dishwasher" (no reminder) and "Check and tidy the playroom" (reminder 19:30),
  - Naomi: **one** combined task, "Check and tidy the living room and the bedroom" (reminder 19:30).
- [x] **Task editing in the app** (child → **משימות** / Tasks tab):
  - add a task, edit its name, label, weekdays (Sunday–Thursday) and reminder time (or none), remove it;
  - weekday changes start **tomorrow** as a new version, removal keeps today, new tasks start today;
  - the rules forbid anything retroactive or inside a paid week.
- [x] Each task is strictly **Done / Not done**. Only parents toggle it.
  - On the parent card for today; in the calendar for any past day.
  - The check mark bounces when a task is done.
- [x] **Excused days:**
  - "excuse this day" in the calendar;
  - **"excuse several days…"** for a date range (up to 28 days), for **one child or both girls**, which can also cancel;
  - excused days never reduce pay, a **fully excused week pays the full 20 ₪**, and there are no reminders on excused days.
- [x] **Weekly calendar**, Sunday → Saturday, with "previous" and "next" week buttons.
  - Each day shows hearts, task dots, a mint flower for a completed day, a lavender flower for an excused day, and a pink flower on Friday and Saturday.
  - Today has a butterfly. Parents also see the 😢 count.
- [x] Selecting a day shows its tasks, hearts with notes, and 😢 (parents only).
- [x] Corrections to past days are possible **until that week is paid**. After that the rules lock them, and the UI says so.

### Pocket money
- [x] **Friday pay covers that week's Sunday–Thursday (D67).**
  - From Friday on, the parent home shows a **weekly-pay banner** per child: "Naomi: 4/5 tasks ← 16 ₪", with the covered dates (for example 22.11-26.11).
  - A fully excused week shows "all days excused ← 20 ₪".
  - A confirmation dialog shows the amount and the period.
- [x] The **server recalculates** the amount (`20 × completed ÷ expected`, whole shekels, half up), credits it **exactly once**, writes a history entry,
  and **locks** the period (`paidThrough`).
- [x] Purchases (a description is required), bonuses, and corrections (add or subtract, a reason is required).
  - The server applies them in a transaction. **The balance can never go below 0**: such an entry is kept, marked rejected, and the parent sees why.
- [x] The balance and the next payment (for example "Friday 27.11, for the tasks of 22.11-26.11") are shown on both parent and child screens.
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

### Task reminders
- [x] Local notifications on the **child tablets only**, at **each task's reminder time**, **Sunday–Thursday**, **never on excused days**.
  - The tablet plans 28 days ahead and rebuilds the plan whenever its app is open and tasks or excused days change. They work offline.
  - Title: "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋"); the body names the task(s); default sound; Android channel.
- [x] The notification permission is requested (Android 13+). "Alarms & reminders" (exact timing) is requested **once** at setup. Reminders are cancelled on sign-out.

### Tablet layout
- [x] Three large tabs: **הלבבות שלי · השבוע שלי · הכסף שלי** (my hearts · my week · my money).
- [x] The home tab adds "המשימות שלי היום" ("my tasks today"), read-only: "בוצע! 🌟" ("done!") or "עוד לא" ("not yet").

### Parent per-child screen
- [x] Four tabs: **שבוע · כסף · משימות · היסטוריה** (week · money · tasks · history).

---

## Verification performed (27 November 2026, Linux container, Node 22, Java 21)

| Check | Result |
|---|---|
| Fresh install from lockfiles (`npm ci`, root and `functions/`) | ✅ |
| App TypeScript (`npx tsc --noEmit`) | ✅ |
| App lint (`npm run lint` → `expo lint`, ESLint now configured) | ✅ 0 problems |
| App unit tests (`npm test`): Israel dates 6, money formatting 2 | ✅ **8/8** |
| Functions TypeScript (`npm run typecheck`) | ✅ |
| Backend tests (`npm test` in `functions/`, Firestore emulator) | ✅ **116/116** |
| — Phase 1 security rules (`rules.test.ts`) | ✅ 24 |
| — Phase 2 security rules (`rules.phase2.test.ts`), including task editing | ✅ 27 |
| — heart accounting on the emulator (`hearts.test.ts`) | ✅ 7 |
| — sad faces, money, weekly pay on the emulator (`phase2.test.ts`) | ✅ 22 |
| — pure logic: hearts 9, sad faces 7, week, payout and reminder plan 20 (`unit/`) | ✅ 36 |
| Rules tests catch real holes: (a) `sadEvents` readable by children; (b) paid-week lock removed, and children allowed to read consequences; (c) tasks allowed to start in the past or inside a paid week | ✅ each weakened rule made a test fail; rules restored |
| Android JS bundle (`expo export --platform android`), including the shared `@shared/week` logic | ✅ Hermes bytecode ~4.3 MB |
| Native Android generation (`expo prebuild`, dummy Firebase file, deleted afterwards) | ✅ plugins apply; RTL forced; `SCHEDULE_EXACT_ALARM` in the app manifest (`POST_NOTIFICATIONS` comes from the expo-notifications library manifest) |
| Visual check in a temporary browser preview with sample data (mocks removed afterwards) | ✅ Screenshots in `docs/screenshots/`. Several RTL fixes made from it (date ranges, amounts, arrows, alignment). |

What the Phase 2 backend tests cover:

**Weekly pay**
- Sunday–Thursday paid on Friday (Friday and Saturday marks ignored)
- 4/5 → 16 ₪ and 10/10 → 20 ₪
- a fully excused week → 20 ₪
- an edited schedule keeps the old weekdays for old days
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
- task confirmations: child-own reads; only parents confirm; no Friday or Saturday, wrong IDs, other children's tasks or days before the start; paid weeks locked
- task editing: new tasks start today or later and after the last paid day; Sunday–Thursday weekdays only; valid reminder times; weekdays and start dates can't be edited in place; a task can be ended once, not in the past; children can't edit; nothing is deleted
- excused days
- money: types, notes, amounts; no `weekly` or status from phones; no edit or delete; child-own history
- payouts: Fridays only, not future, once, no amount from the phone
- consequences: children can't read; parents can only schedule or complete; can't create, cancel or delete

### Windows PC and real Firebase (28 November 2026, Windows 11, Node 22.13, Java 21)

| Check | Result |
|---|---|
| `npm ci` (root and `functions/`), app typecheck, lint, 8/8 app tests, functions typecheck | ✅ |
| Backend tests on Windows (`npm test` in `functions/`, Firestore emulator) | ✅ **116/116** |
| Deploy of rules, indexes and the four functions to the real project | ✅ The first functions deploy hit the expected Eventarc service-agent error; it succeeded 8 minutes later. Artifact Registry clean-up policy configured. |
| Bootstrap against real Firebase | ✅ 4 accounts; custom claims checked (2 × `parent`, `child` + `arbel` / `naomi`, all `our-family`) |
| `eas init` and `GOOGLE_SERVICES_JSON` file variable (preview, development) | ✅ `extra.eas.projectId` added to `app.config.ts` |
| Child garden redesign: app typecheck, lint, **22/22** app tests (8 + 14 new garden tests), Android bundle (`expo export`), 116/116 backend tests | ✅ |
| EAS preview build (APK) | ✅ after one fix: the first build failed in `:react-native-firebase_auth:compileReleaseKotlin` (firebase-auth 25 has Kotlin 2.4 metadata; the Expo template uses 2.2). Fixed by `kotlinVersion: '2.4.0'` via `expo-build-properties`. |

## Not verified yet (honest list)

- ❌ **The garden redesign on a real tablet:** animation smoothness, butterfly flight, bloom-once behaviour, tap targets, celebration layout on the real screen size (SETUP_GUIDE §14.8).
- ❌ **Sign-in against real Auth** from the app is untested (the accounts exist; no device has signed in yet).
- ❌ **No real Android device.** Nothing has been checked on a device:
  - rendering, RTL, fonts, animations, the keyboard, tablet and phone layouts;
  - the notification and "Alarms & reminders" permission flow;
  - **reminder delivery and sound** at per-task times, and their absence on Friday, Saturday and excused days;
  - offline queueing and sync;
  - the task editor and the excuse-range sheet on a real screen.
- ❌ **Triggers end to end.** In this container the Functions emulator couldn't register with the Firestore emulator (a network proxy limitation).
  All four `apply*` functions are tested directly; the triggers are thin wrappers around them.
- ❌ **Triggers on the real project** haven't fired yet: nothing has been written from a device.
- ❌ **Firebase MCP route** (SETUP_GUIDE Part 5A) is documented from the firebase-tools v15.37 source, not tried against a real project. The setup was done with the Firebase CLI instead.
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
| L7 | `localDate`, today's tasks and the task reminders use the **device clock**. A wrong clock or time zone gives wrong days and times. | Keep automatic date and time (Israel) on all devices. |
| L8 | A role change by the bootstrap script needs an app restart or a new sign-in. | Documented in SETUP_GUIDE. |
| L9 | Sign-out controls are deliberately hidden (butterfly tap, 3 s long press). | Intentional. |
| L10 | Two parents can still record the same moment twice. | "Last ❤️" and "Last 😢" hints; can't be fully prevented. |
| L11 | App icon, adaptive icon and splash are the Expo template placeholders. | Phase 3. |
| L12 | The heart threshold (20) and weekly maximum (20 ₪) live in `settings/config` (from the setup file). No in-app editor. | Matches the spec. |
| L13 | `npm audit`: 29 issues in the app tree (22 moderate, 7 high) and 18 in `functions/` (13 moderate, 5 high), mostly build and CLI tooling. | Not reviewed. Don't run `npm audit fix --force`, which would break SDK-matched versions. |
| L14 | Use `npm ci` for a clean install. | — |
| L15 | Windows: `firebase.json`'s `predeploy` uses `$RESOURCE_DIR`; firebase-tools translates it via `cross-env-shell`. | ✅ Works on Windows (28 November 2026). |
| L16 | The app can't run in Expo Go or a web browser (native Firebase). | Use an APK, or a development build. |
| L17 | The weekly-pay banner looks back **three Fridays**. An older unpaid week won't be offered; once a newer week is paid, older days are locked anyway. | Confirm each Friday (or within three weeks). |
| L18 | *(Resolved: tasks are now edited in the app, D70.)* | — |
| L19 | The reminder uses the default notification sound, not a custom "gentle" sound file. | Could be added in Phase 3 polish. |
| L20 | The tablet-free date can be picked from today to 6 days ahead. Completing it is offered once that date has arrived. | Simple by design (I26). |
| L21 | Reminders are planned 28 days ahead **on the tablet**. If a tablet's app isn't opened for 4 weeks, reminders stop until it's opened again. | Children normally open it daily. Documented. |
| L22 | Without "Alarms & reminders", Android may deliver a reminder a few minutes late. Battery optimisation or Do Not Disturb can delay or silence it. | SETUP_GUIDE Part 11. |
| L23 | The rules check "today or later" for task dates with a few hours' tolerance around Israeli midnight (the rules only know UTC). Right after midnight, a task could start one day earlier than intended. That day is never in a paid week. | Acceptable. |
| L24 | The excuse-range picker reaches 28 days from the selected day. For longer vacations, repeat it from a later day. | Simple by design. |
| L25 | Billing (Blaze), the budget alert and the "disable sign-up" switch can only be set in the Firebase/Google Cloud console. The Firebase MCP server has no tools for them. | Manual steps in SETUP_GUIDE Part 6. |
| L26 | A Firestore database outside `europe-west1` makes the functions deploy fail, and the location can't be changed. | Create it in `europe-west1` (SETUP_GUIDE §7.1). |
| L27 | Android builds pin Kotlin 2.4.0 (`expo-build-properties`) because React Native Firebase 27's Android libraries need it. | Revisit when upgrading the Expo SDK or React Native Firebase: drop the pin if the template's Kotlin catches up. |
| L28 | The garden has **20 flower spots**, matching the 20-heart goal. If `heartThreshold` were ever changed, the sign shows the real numbers, but the garden still fills at most 20 flowers. | Fine while the goal is 20 (L12). |
| L29 | Bloom memory is per tablet (like the celebration). Clearing app data or reinstalling shows the current flowers without animation. | Acceptable. |

---

## Testing requirements before Phase 3

Phase 2 counts as accepted only when the family has done this on the real devices and approved it (D71):

1. ☐ Every item of the **real-device test plan** in [SETUP_GUIDE.md Part 14](SETUP_GUIDE.md#part-14--real-device-test-plan-do-this-before-approving-phase-3) passes:
   hearts, sync, offline, security, tasks, excused days, task editing, money, Friday pay, sad faces and reminders.
2. ☐ Any problem has been reported to Claude Code (exact text or a screenshot), fixed, the local tests re-run (116 backend + 8 app), and the item re-tested on the device.
3. ☐ The family explicitly says "Phase 2 approved; start Phase 3."

## Next steps (in this order)

1. ~~**Firebase setup** on the PC: SETUP_GUIDE Parts 5–10.~~ ✅ Done 28 November 2026.
2. ~~**APK** with EAS: SETUP_GUIDE Part 12.~~ ✅ Built 28 November 2026.
   **Installation** on the two phones and two tablets: SETUP_GUIDE Parts 11 and 13, including the tablet notification, alarm and battery settings.
3. **Real-device testing:** SETUP_GUIDE Part 14 and the requirements above.
4. **Only then Phase 3**, after explicit approval. The open questions Q9–Q11 in [DECISIONS.md](DECISIONS.md#open-questions) must be answered first.

### Phase 3 scope (not started)
- Family activity scheduling: record the chosen activity and date, mark it completed, show it on both tablets.
- Russian translation and a per-device language switch (LTR/RTL).
- Visual polish: app icon, splash, refinements after real-device feedback, possibly a custom gentle reminder sound. (The children's screens were redesigned early, see above.)
- Final testing and fixes.
