# Family Rewards — Handoff (14 December 2026, updated 16 December 2026)

> **Purpose.** This one file lets you (or a new Claude Code session) continue the project from the home PC without reading the
> whole codebase or the old conversations. Read it top to bottom once. Section 10 says exactly where to resume.
>
> **Status legend used throughout**
> - ✅ **Implemented**: the code is in the repository.
> - 🧪 **Tested**: automated tests pass (app: Jest; server: Vitest + Firestore emulator). It also says when a browser preview was used.
> - 🚀 **Deployed**: live in the real Firebase project and/or in an APK built with EAS.
> - 📱 **Device-tested**: checked by the family on the real phones and tablets.
> - 📝 **Planned**: agreed or proposed, **not implemented**.

---

## 0. One-minute summary

- **What it is.** A private Android app for one family. Hebrew, right-to-left.
- **Who uses it.**
  - Mom: parent and **Super Admin**.
  - Dad: parent.
  - Arbel (9) and Naomi (6): each has her own tablet.
- **What it does.**
  - Parents give hearts ❤️ and reminders (with a reason). At 20 hearts the family earns a shared reward.
  - Chores earn 4 ₪ a day (Sunday–Thursday), split among that day's chores. **Since D99 (live since 15 Dec) each confirmed chore's money goes into the balance at once**; Friday only locks the week.
  - One-time tasks for the girls (unpaid) carry forward until they are done.
  - Parents have their own to-do lists and planner, with push reminders.
  - Each girl's tablet shows a storybook garden.
- **Repository.** `ShYulia/family-rewards-app`. Working branch: **`claude/family-rewards-consultation-znixdz`**. There is no pull request.
- **Latest application code commit.** `64c70ea` — "Remove the daily amount from the parent home card (D99 follow-up)" (15 Dec). Before it: `6b83654` — "Instant allowance credit (D99)", `072bb75` (this handoff, docs only) and `162a98a` — "Warm parent cards and the parents' planner (D98)". Docs-only commits may sit above `64c70ea`.
- **App version.** **0.5.0** (Android `versionCode` 5). It is set in `app.config.ts`. **No 0.5.0 APK exists yet** (EAS checked 16 Dec: the newest build is 0.3.0, `0c3033c7`). APK 0.4.0 was never built, so 0.5.0 includes D98.
- **Deployed.** D98 + D99 rules, indexes and functions were **deployed on 15 Dec** (14:56 Israel time) and the **allowance migration was applied** the same day (15:50) for both girls. Verified read-only against the live project on 16 Dec: rules, indexes and the 12 functions match the repository exactly (§2.3).
- **The very next thing to do.** **Build APK 0.5.0** (§6.2 step 7), install it on all four devices, and run the device checks (§7). See §10.

---

## 1. Project overview

### 1.1 Architecture

```
Parent phones (Expo app)  ──writes records──▶  Cloud Firestore  families/{familyId}/...
        ▲                                         │  security rules (firestore.rules) validate every write
        │ live onSnapshot                         ▼
        │                         Cloud Functions (2nd gen, Node 22, europe-west1)
        │                           • onDocumentWritten triggers recompute totals in transactions
        │                           • nightlyAllowanceCheck (00:05) + fridayLock (Friday 06:00 Israel, locks only)
        │                           • Cloud Tasks queue + FCM for push reminders
        ▼
Children's tablets (same app, child role) — read their own data only, live
```

The architecture follows four principles. Never break them.

1. **Phones create records; only the server changes totals.**
   - Totals are balances, heart counts, rewards and weekly warning counts.
   - No client can write them, not even a parent's.
2. **Records are never deleted.**
   - "Delete" or "undo" marks a record as removed (`deletedAt` / `removed`).
   - The server reverses its effect exactly once.
3. **Every write is idempotent.** IDs are unique, and the server applies each record once, inside a transaction.
4. **Security is enforced by the Firestore rules.**
   - The emulator tests check them.
   - The UI only mirrors them.

**Shared logic.** `functions/src/logic/week.ts` is pure code with no imports. It holds:

- the calendar and pay periods;
- chore schedules and the value of each chore;
- the payout calculation;
- reminder planning.

The app imports it as `@shared/week`, so the app's live "this week" figure and the server's Friday payment run the same code.

### 1.2 Technology stack

| Layer | Technology |
|---|---|
| App | Expo SDK 58 (`expo ~58.1.0`), React Native 0.88.1, React 19.3, TypeScript ~6.0 strict, Expo Router (typed routes; routes in `src/app/`) |
| Firebase in the app | **React Native Firebase 27** (native modular API: app, auth, firestore). Needs a real build (APK); **no Expo Go** |
| UI | react-native-svg (hand-drawn art), react-native-reanimated 4.7 + worklets, Rubik font, forced RTL (`expo-localization` plugin) |
| Notifications | `expo-notifications`. Tablets: local chore reminders. Parents and tablets: FCM push from the server |
| Backend | Cloud Functions for Firebase 2nd gen, Node 22, `firebase-functions` 7.4.0, `firebase-admin` 14.5.1, region **europe-west1** |
| Push scheduling | Google **Cloud Tasks** (`onTaskDispatched` function `sendParentTaskReminder`) + **FCM** |
| Tests | App: Jest (`jest-expo`) + React Native Testing Library 14 (await `render` / `fireEvent`). Server: Vitest + `@firebase/rules-unit-testing` + Firestore emulator (needs Java 21) |
| Builds | EAS Build. `eas.json` profiles `development` and `preview` (both produce an APK; `appVersionSource: local`) |
| Lint / types | `npx expo lint` (ESLint 9) · `npx tsc --noEmit`. In `functions`: `npm run typecheck` |

### 1.3 Firebase and Expo configuration

- **Firebase project.** A real project on the Blaze plan, with Firestore in `europe-west1`.
  - The project ID lives only in `.firebaserc` on the PC (gitignored).
  - Tests use `demo-` projects in the emulator.
- **Files that are not in git** (they live only on the PC):

  | File | Where it lives |
  |---|---|
  | `google-services.json` | Repo root, and uploaded to EAS as the file variable `GOOGLE_SERVICES_JSON` for the `preview` and `development` environments |
  | `.firebaserc` | Repo root (copy of `.firebaserc.example`) |
  | `functions/scripts/family.local.json` | The four accounts, used by the bootstrap script |

- **EAS.**
  - Project ID: `00481992-0f17-44de-b7b8-718d5c0144d9` (`app.config.ts → extra.eas.projectId`).
  - Android package: `app.familyrewards.home`.
  - The keystore is managed by EAS. Always build from the same Expo account and project, or the APK won't install over the old one.
- **`app.config.ts` notes.**
  - `kotlinVersion: '2.4.0'` (needed for RNF 27).
  - `SCHEDULE_EXACT_ALARM` permission.
  - `extra.buildCommit` shows the built commit in the parent menu.
- **Indexes.** `firestore.indexes.json` holds 9 composite indexes. D98 did not change them.

### 1.4 User roles and permissions

The custom claims are set by `functions/scripts/bootstrap.ts`.

| Account | Claims | Can do |
|---|---|---|
| **Mom** | `role: 'parent'`, `familyId`, **`superAdmin: true`** (must be exactly `true`) | Everything a parent can. In addition, she creates, edits, reassigns, deletes and ticks **any** parent's to-do task. |
| **Dad** | `role: 'parent'`, `familyId` | Hearts, reminders (a reason is required), chores, money, one-time tasks, payouts, consequences. **His own tasks:** create, edit, delete, tick. **Tasks Mom gave him:** tick done/undone, and **change only his own reminder choice** (D98). He can never edit or delete Mom's tasks, and never touch Mom's own list. |
| **Arbel / Naomi** (tablets) | `role: 'child'`, `familyId`, `childId` | Read **their own** data only: summary, hearts, tasks, money, weekly reminder **counts** (never the reminders themselves or their reasons). They can never read the parents' tasks. They may register or remove their own push device. |

A parent must **sign out and back in** after their claims change.

---

## 2. Current status

### 2.1 Repository

- **Branch:** `claude/family-rewards-consultation-znixdz`. All work is committed and pushed, and the working tree is clean.
- **Commits that matter recently**, newest first:

  | Commit | What |
  |---|---|
  | `64c70ea` | **D99 follow-up** — no daily amount on the parent home card. **Latest application code commit** (only docs-only commits come after it) |
  | `6b83654` | **D99** — instant allowance credit, version 0.5.0 (§3.6) |
  | `072bb75` | `docs/HANDOFF.md` (docs only) |
  | `162a98a` | **D98** — warm parent cards and the parents' planner (version 0.4.0) |
  | `bc1cc6e` | Record of the 0.3.0 APK build (docs) |
  | `b0ebdca` | **D97** — UI redesign, version 0.3.0 (its parent part has now been replaced by D98) |
  | Earlier on 13 Dec | D91–D96: manual money entries, Mom's own list, one-time tasks + push, keyboard fix + version display |

### 2.2 Feature status matrix

| Feature (decision) | ✅ Impl. | 🧪 Tested | 🚀 Deployed | 📱 Device-tested |
|---|---|---|---|---|
| Phase 1: hearts, 20-heart family reward, auth, rules | ✅ | 🧪 | 🚀 (28 Nov) | 📱 partly (family used the first APK) |
| Phase 2: week calendar, chores, money ledger, excused days, reminders/consequences | ✅ | 🧪 | 🚀 | ⏳ full test plan (SETUP_GUIDE Part 14) not finished |
| 7 Dec improvements: 4 ₪/day split among chores, automatic Friday 06:00 payout, chore management, snail (D75–D82) | ✅ | 🧪 | 🚀 (13 Dec) | ⏳ |
| Behaviour reminders + "putting it right" (D83–D86) | ✅ | 🧪 | 🚀 (13 Dec) | ⏳ |
| Required reminder reason (D87) | ✅ | 🧪 | 🚀 (13 Dec) | ⏳ |
| Parents' to-do list, Mom Super Admin, push 30 min before (D88–D90); Mom's own list (D92) | ✅ | 🧪 | 🚀 (13 Dec) | ⏳ |
| Manual money add/deduct with a required description (D91) | ✅ | 🧪 | 🚀 (13 Dec) | ⏳ |
| One-time tasks for the girls + daily tablet push (D94–D95) | ✅ | 🧪 | 🚀 rules, functions (13 Dec), APK `89f56fde` | ⏳ |
| Keyboard fix, version display (D96) | ✅ | 🧪 | 🚀 in APK | ⏳ |
| UI redesign 0.3.0 (D97): tablets' garden counters, "הלבבות שלי" tab, task-row rules | ✅ | 🧪 | 🚀 APK `0c3033c7` built (installation on devices not confirmed) | ⏳ |
| **Warm parent cards + planner 0.4.0 (D98)** — 14 Dec | ✅ | 🧪 70/70 app, 282/282 server; browser preview with sample data | 🚀 rules, functions (15 Dec, with D99); APK 0.4.0 never built → 0.5.0 | ❌ |
| **Instant allowance credit 0.5.0 (D99)** — 15 Dec | ✅ | 🧪 79/79 app, 325/325 server (unit 109); migration script run on the emulator; browser preview | 🚀 rules, indexes, functions (15 Dec); migration applied (15 Dec); **APK 0.5.0 not built yet** | ❌ |
| Phase 3: family activity scheduling, Russian, icon/splash, polish | ❌ | — | — | — |
| Children's dashboard (tablet) | Reviewed by the family on 15 Dec from mockups of the current screens: **happy with it, no redesign.** Only the D99 simplification (no daily total line or bar) | — | — | — |

**Live Firebase today** has everything up to D99. The old Friday 06:00 payment (`fridayPayouts`) is gone; instant credit is on for both girls.

### 2.3 Live state, verified 16 Dec 2026 (read-only check)

| What | Live | Compared with the repository |
|---|---|---|
| Firestore rules | Released 15 Dec 12:56 UTC | Identical to `firestore.rules` (commit `c83f1ea`) |
| Indexes | 11 composite, no field overrides | Identical to `firestore.indexes.json` |
| Functions | 12, all ACTIVE, all updated 15 Dec 12:57 UTC: `onHeartWritten`, `onSadEventWritten`, `onConsequenceWritten`, `onMoneyEntryWritten`, `onPayoutWritten`, `onTaskDoneWritten`, `onExcusedDayWritten`, `nightlyAllowanceCheck`, `fridayLock`, `onParentTaskWritten`, `onOneTimeTaskWritten`, `sendParentTaskReminder` | Same set as `functions/src/index.ts`; **`fridayPayouts` removed**. The deployed build equals a fresh build of the committed source |
| Migration | Applied 15 Dec 13:50 UTC for Arbel and Naomi: `creditsFrom` 2026-12-11, `paidThrough` 2026-12-10 | No missed weeks; transition credit **0 ₪** (no chore ticked after 7 Dec), so **no "הרווחים של השבוע עד עכשיו" line was written** |
| Balances | Arbel 14.00 ₪, Naomi 12.00 ₪ (unchanged since the 13 Dec weekly payment) | — |
| Nightly check | Day records for 16 Dec written at 00:05 Israel time | Running |
| Instant credit | On, but **nothing credited yet**: no tick since the switch | First real tick = first end-to-end test |
| Repository | Clean, nothing unpushed, one clone (Desktop) | Nothing was left uncommitted at deploy time |

Leftover on the PC only: `functions/lib/fridayPayouts.js` (an old build file, not in git, not imported, harmless). Deleting `functions/lib` before the next deploy removes it.

**Naomi's chore `d4e308e8…` "לחבק את ארבל"** (start 14 Dec, end 12 Dec): Naomi's **test chore**, created by Mom on 13 Dec 11:14 and cancelled seven minutes later by an admin script (recorded in IMPLEMENTATION_STATUS, fourth 13 Dec update). It is **not** from the chore split (that ran at 10:31 and touched only `naomi-living-bedroom`, `naomi-living-room`, `naomi-bedroom`). An end date before the start date is how a chore that never started is cancelled (`deleteEndDate`: yesterday, but not inside a paid week). It never applies to any day: it is absent from every `dayCredits` split and from the 11 Dec weekly payout (5 chores scheduled = 1 chore × 5 days), has no ticks, and is hidden in the chore manager. **No effect on history, money or future tasks; no fix needed.**

**Test counts at the D99 commit:**
- App: **79 passed** (11 suites).
- Server and rules: **325 passed** (15 files), of which **109** are unit tests.
- `tsc` and lint are clean in both the app and `functions`.

---

## 3. What was done in the last sessions (14–15 Dec 2026)

### 3.1 How we got here

1. The other session's 13 December work (D91–D97, version 0.3.0) was fetched and verified: all tests passed.
2. The family **disliked the D97 minimal parent design** (white, flat, no cards). They asked for:
   - the original warm design back: cream background, rounded cards, colours, flowers, coloured task borders, soft shadows, coloured task rows, the big heart button;
   - **less information inside the cards, not less visual richness**.
3. They also asked for a personal planner for Dad. Design proposals:
   - **Round 1** mockups: rejected as still too far from the original look.
   - **Round 2** mockups, made from their own sketch of Arbel's card: **approved**. They were also delivered as a PDF.
4. Implementation, tests, a browser preview, docs, commit and push (`162a98a`).
5. Deployment instructions were given (§6). **They were run on 15 Dec** (deploy + migration; no APK yet), see §2.3.
6. **15 Dec:** mockups of the **current** children's dashboards (rendered from the real code, both girls, portrait and landscape) were sent as a PDF. The family is happy with them and wants **no redesign** — only simpler daily task cards and a new crediting logic: **D99**, §3.6.

### 3.2 Parent home screen (D98) — ✅ 🧪

- **Background and cards.** Cream background (`colors.background #FFF8F3`) and rounded white cards with soft shadows (`shadow` in `theme.ts`).
- **Header.**
  - "שלום, {name}".
  - A **date pill** with a calendar icon showing today. Tapping it opens the new **weekly board** `/parent/week`, with both girls' weeks in their colours.
  - The **butterfly** opens the menu: house chores, sign out, version and commit.
- **Attention card** (lavender `#F3EEFD`). It shows only items that need action:
  - a tablet-free-day decision (`ConsequenceBanner`);
  - weekly pay not transferred (`PayoutBanner`);
  - a family choice waiting;
  - a parent's **overdue** tasks ("{name} · משימה אחת באיחור", or "המשימות שלי · …" for your own list). Tapping one opens the planner.

  With nothing to show, the card has no height, so it is invisible.
- **Each girl's card** (`src/components/ChildCard.tsx`). It follows the family's sketch; it is not a pixel copy.
  - A 2 pt border in her colour: Arbel `#FFD27A`, Naomi `#D7C3F5`. Her flower, and her name in her colour.
  - "פרטים ‹" opens her details screen (week, money, chores, history).
  - Hearts: a heart in her colour and **"14/20"**. **No progress bar.**
  - **"N תזכורות"** pill with a small mark, shown only when she has reminders this week. No decorative marks.
  - **One money strip** on her soft colour (Arbel `#FFF6DA`, Naomi `#FAF2FF`): coin · "יתרה: X ₪" | "השבוע: Y ₪".
  - **"היום"** with "2 ₪ מתוך 4 ₪" as plain numbers. **No daily progress bar.** The "+ משימה" pill sits next to it.
  - **Coloured task rows:**
    - rows on her soft colour, **mint `#E7F5EE` when done**;
    - each chore's value in a chip;
    - one-time tasks carry a "חד-פעמית" chip and **⋮** (edit / remove);
    - "מאז 12.12" for carried-forward tasks;
    - a thin bell with the reminder time.
  - **Big heart button** (2/3 width, 74 pt, her heart colour, white heart and "לב") and a **reminder button** (1/3 width, lavender, "!" mark and "תזכורת"). A reminder still requires a reason (D87 sheet), with undo or note through the toast.
  - "Last heart" and "last reminder" lines are **not** on the card any more. They are in History on the details screen.
- **To-do cards.**
  - "המשימות שלי", and for Mom also "המשימות של אבא".
  - Each shows the open and overdue counts and the next **3** open tasks (overdue first), with **no ⋮** on home.
  - A link: "עוד N · לכל המשימות ›" opens the planner.

### 3.3 The planner (D98) — ✅ 🧪

- **Route:** `/parent/planner?who=<uid>`, for both parents.
- **Sections**, each **one rounded white card with thin separators**:

  | Section | Notes |
  |---|---|
  | **באיחור** | Soft red card: `#FDF0F1`, border `#F0C9CC`, red text and ring |
  | **היום** | Rows show the time only |
  | **מחר** | Rows show the time only |
  | **בהמשך** | Rows show the weekday, date and time |
  | **בלי תאריך** | — |

  Grouping uses the Israeli calendar.
- **Completed tasks** sit at the bottom as "הושלמו (N)", **collapsed by default**. Each says "בוצעה · סומן על ידי X, when", with "החזרה לפתוחות" to reopen.
- **Filters:**
  - **Dad:** הכול · N / שלי · N (created by him) / מאמא · N (created by Mom).
  - **Mom:** שלי · N / של אבא · N. She sees and manages everything, as before.
- **Row content.** A tick circle, the title, the description (2 lines at most), and a meta line with:
  - the time or day;
  - a thin **outline bell** and the reminder ("30 דק׳ לפני");
  - **"מ{name}" only when someone else created the task**;
  - "ממתין לסנכרון" while a change is waiting to sync.

  **⋮ appears only on tasks the viewer may edit.** No colourful emoji bells anywhere.
- **"+ משימה"** is a floating button. Mom adds to the list she is viewing; Dad always adds to his own.

### 3.4 Task editor and the "task from Mom" sheet (D98) — ✅ 🧪

- **Editor** (`ParentTaskSheet`):
  - title (required) and description;
  - "מתי?": בלי תאריך / תאריך ושעה;
  - date chips: היום, מחר, +2 days, plus the chosen date's chip if it's another date, plus **"אחר"**, which opens `MonthPicker` (pure JS, any future date);
  - a time field (HH:MM);
  - **"תזכורת"** chips: בלי / בזמן / 10 דק׳ / 30 דק׳ / שעה / יום לפני. The default for new tasks is **30**.
  - A note with the exact push time ("התראה לטלפון שלך ביום ה׳ 10.12 ב-17:45."), "בלי התראה…" for none, or "the time has passed: sent immediately".
  - Delete appears only where it's allowed.
- **A task from Mom, opened by Dad** (`AssignedTaskSheet`, read-only):
  - title, due date, "מאמא, 13.12";
  - a lock note: "רק אמא יכולה לשנות או למחוק את המשימה.";
  - **"התזכורת שלי"** chips, **saved immediately** with `setParentTaskReminder`;
  - "✓ בוצעה" and "סגירה".

### 3.5 Reminders and the server (D98) — ✅ 🧪, not 🚀

- **The new field** `reminderMinutes` on `parentTasks`:

  | Value | Meaning |
  |---|---|
  | `null` | No reminder |
  | `0` | At the time |
  | `10`, `30`, `60`, `1440` | That many minutes before (1440 = a day before) |
  | **Missing or unknown** | **30**, so tasks from before D98 and older apps behave exactly as before |

- **Planning** (`functions/src/parentTaskLogic.ts`, `parentTaskReminders.ts`):
  - The planned `notify` state now records `leadMs`.
  - **Changing the choice before the reminder is sent** replans it: the old Cloud Task is cancelled, or ignored if it still fires.
  - **A reminder already sent is never sent again** for the same due time, even if the choice changes.
  - "No reminder" cancels a pending one.
  - Notifications planned before D98 (no `leadMs`) count as 30 minutes, so nothing is replanned needlessly.
  - "At the time" (0) may still be delivered up to **10 minutes late** (grace for Cloud Tasks retries). Push TTL is at least 10 minutes.
  - A lead longer than the time left (for example "a day before" on a task due in 3 hours) is sent **right away**.
- **Push text** (`reminderText`):
  - "תזכורת: בעוד 30 דקות — …"
  - "בעוד שעה"
  - "היום ב-17:00"
  - "מחר ב-09:00"
  - "ב-23.12 ב-18:30"
  - "עכשיו" (for "at the time")
- **Delivery is unchanged** (D90, at-least-once): a 2-minute claim lease, retries, a `sentAtMs` stamp, and an Android notification tag, so a duplicate replaces the first on the phone.


### 3.6 Instant allowance credit (D99, 15 Dec) — ✅ 🧪, not 🚀

**What the family asked for (approved plan with their decisions):**
- Remove the daily "הרווחת היום 2 ₪ מתוך 4 ₪" line and its bar from the tablets' Garden and Week tabs **and** from the parents' Week screen (the week total stays as plain text). Keep each chore's value and the green checkmark.
- Credit a chore's money **to the balance the moment a parent confirms it**; reverse it when the mark is removed (**the balance may go negative** then; purchases must still be refused when it's too low). Record every change in the money history.
- Keep the 20 ₪ weekly limit and the excused-day rules. Keep the **Friday lock**, but **no Friday payment**.
- Adding a chore during the day must **never reduce money already earned**: changes to the split count **from the next day**.
- Migration must settle everything still owed under the old system, **including missed Friday payments**, with no duplicates, and migration, instant credits and the nightly check must not interfere during deployment.
- Keep gardens, animations, colours, flowers, fonts and cards unchanged.

**How it works:**
- **One server document per child and task day:** `dayCredits/{childId}_{date}` holds the day's **fixed split** (`value`, `shares`) and **what was credited** (`tasks`, `excusedTopUp`, `excused`, `creditedAgorot`).
- **`reconcileDay()`** (one transaction) computes what the day should be worth from the done marks and the excused flag, and writes **only the difference**: one history line per chore (`type: 'chore'`, "+2 ₪" / "−2 ₪" with `reversal`), or one `excused` line when a day is excused/un-excused, plus the balance and the day record. Running it again finds nothing to change → **no duplicates**, whatever the retries.
- **Triggers:** `onTaskDoneWritten`, `onExcusedDayWritten`. **Scheduled:** `nightlyAllowanceCheck` (00:05: fixes today's split, re-checks the last 14 days, credits excused days as they arrive) and `fridayLock` (Friday 06:00: locks the week that ended; no money). The old `fridayPayouts` is **removed**.
- **Fixed split:** the app already started new chores tomorrow; now the **rules** require it too, a started chore can't be ended as of yesterday, and a chore can't be confirmed for a future day. Reordering or a different weekly maximum also only count from the next day (the split is stored).
- **App:** `TaskList` lost `DayTotal`/`showTotal` (the checkmark bounce stays); it takes the day's stored `plan` (`useDayPlans`) so values match what was credited. `WeekEarnings` lost the Friday line. `MoneyPanel` shows the new lines (`entryText`). The parents' "transfer now" banner (`PayoutBanner`) and `requestPayout`/`usePayouts` were removed. **Follow-up (15 Dec):** at the family's request the parent home card also dropped its "היום X מתוך 4 ₪" amount; "היום" and "+ משימה" stay, and each chore keeps its value chip.

**Transition safety (all tested on the emulator, also running at the same time):**
- Until a child is migrated (`summaries.creditsFrom` missing), the triggers and the nightly check credit nothing for her, and `fridayLock` does **not** lock her week.
- **`npm run migrate-instant-credit`** (preview) / `--apply`, per child in one transaction:
  - pays each ended, unpaid Friday week exactly like the old payment, with the same fixed id `weekly_{childId}_{friday}` (an existing one is skipped);
  - credits the open week so far as one `transition_{childId}` line ("הרווחים של השבוע עד עכשיו") and stores each open day's split;
  - sets `paidThrough` (lock) and `creditsFrom`, then re-checks every open day.
  - A second run prints "already on instant credit … Nothing to do".
- After the switch, the old `applyPayout` marks any request for credited days `superseded`, and the rules refuse new payout requests.

**Screens:** "after" PDF (15 pages, same tablet sizes as the "current design" PDF) and `docs/screenshots/d99-*.png`.

---

## 4. Design requirements (agreed with the family — keep them)

### 4.1 Parent screens: preserve

- **Visual identity.** Rubik font; cream background; rounded cards (`radius.lg` 28) with soft shadows (`#C9A3B6`, opacity 0.18, radius 14); the plum text `#4A3B52`.
- **Each girl's identity, taken from her garden** (`kidIdentity` in `theme.ts`):

  | Girl | Garden | Flower | Name colour | Heart colour | Border | Soft colour |
  |---|---|---|---|---|---|---|
  | **Arbel** | sunny | sunflower | `#A8521C` | `#D93B30` | `#FFD27A` | `#FFF6DA` |
  | **Naomi** | fairy | daisy | `#6A3FB8` | `#D81B60` | `#D7C3F5` | `#FAF2FF` |

  The girl is chosen by `gardenKindFor(child.id, child.order)`. Don't use the old `childAccents` (lavender/peach by order) for identity.
- **On every girl's card:**
  - coloured task rows;
  - chore values;
  - completion controls;
  - one-time tasks;
  - the **big heart button**;
  - the **reminder button**.
- **D97 task-row rules that stay:**
  - only the **circle** ticks a task, never the whole row;
  - one-time tasks have a visible ⋮ (no long-press);
  - a reminder at the task's own time is shown once;
  - long names wrap, never get cut;
  - every control has a 44 pt touch area;
  - secondary text is `#5C4F66` (7.6:1 contrast).

### 4.2 Parent screens: simplify (done in D98 — don't bring them back)

- No heart progress bar; no daily earnings bar on the card.
- No decorative reminder circles or marks; no "last heart" / "last reminder" lines on the card.
- Fewer badges, labels and nested boxes.
- No full calendar on home: today's date opens the weekly board.
- Less frequent actions live in menus or screens: house chores and sign-out in the butterfly menu; the full to-do list in the planner.
- The home screen answers three questions: **what needs doing today, what is done, what needs attention.**

### 4.3 Planner principles

- One rounded card per date group, with subtle separators; overdue clearly distinguishable (soft red).
- Subtle, consistent icons: one thin outline bell (`Icon name="bell"`), `planner.icon #6A7D96`. **Never colourful emoji bells.**
- Completed tasks collapsed by default.
- The creator label appears only when the viewer didn't create the task.
- The same planner serves both parents.
- The planner's calm blue: `planner.accent #4F6E96`, soft `#DCE7F4`.
- Parents' tasks are **completely separate** from the children's chores, money, hearts and gardens.

### 4.4 Children's tablets: preserve

- Warm and magical. **Do not simplify** them.
- Keep the gardens full width, the heart-flowers that bloom, butterflies and the snail, and the progress indicators and garden counters (Arbel: wooden signpost; Naomi: plaque on ribbons).
- Keep the "הגינה שלי" and "הלבבות שלי" tabs.
- **15 Dec:** the family reviewed the current tablets and is happy: **no redesign.** At their request D99 removed the daily "הרווחת היום" line and bar (don't bring them back); each chore's value and "+2 ₪" stay.
- D98 changed **nothing** on the tablets. `TaskList`'s `rowTint` is used only on the parent card.

---

## 5. Implementation details

### 5.1 Files changed or added in D98

| File | What |
|---|---|
| `src/app/parent/index.tsx` | Home: header with date pill and butterfly menu, attention card (`OverdueLine`), `ChildCard`s, `ParentTasksCard`s, toast, reason and note sheets |
| `src/app/parent/planner.tsx` | **New** route → `ParentPlanner` (`who` param) |
| `src/app/parent/week.tsx` | **New** route: weekly board, a `WeekView parent` per girl inside her coloured card |
| `src/components/ChildCard.tsx` | The warm girl card (§3.2) |
| `src/components/TaskList.tsx` | New optional prop `rowTint` (coloured rows, value chips, "חד-פעמית" chip). Without it, the list looks as before (tablets, details screen) |
| `src/components/ParentTasks.tsx` | Rewritten. Exports: `useNow`, `ParentTaskRow`, `ParentTasksCard` (home), `ParentPlanner`, `ParentTaskSheet` (editor). Internal: `TaskSheets` (decides editor vs read-only), `AssignedTaskSheet`, `ReminderChips`, `DoneRow`. **`ParentTasksPanel` was removed** |
| `src/components/MonthPicker.tsx` | **New** pure-JS month calendar (Sunday first, days before `min` disabled) |
| `src/components/KidBadge.tsx` | `Icon` gains `calendar`, `lock`, `check` |
| `src/lib/parentTasks.ts` | Adds `REMINDER_CHOICES`, `ReminderMinutes`, `DEFAULT_REMINDER` (30), `toReminderMinutes`, `reminderInstant`, `canChooseReminder`, `plannerSections` / `PLANNER_SECTIONS`, `createdByOther`. `ParentTask.reminderMinutes` added |
| `src/lib/data.ts` | `toParentTask` reads `reminderMinutes`; `ParentTaskFields.reminderMinutes`; **new** `setParentTaskReminder()` (writes only `reminderMinutes` + update stamp) |
| `src/theme.ts` | `kidIdentity.*.border/soft`; new `cardTask` and `planner` colour groups |
| `src/i18n/index.ts` | Planner, reminder and card strings. The old fixed "30 minutes" strings (`parentTaskPushInfo*`, `parentTaskPushNote`) were removed |
| `firestore.rules` | `validReminderMinutes`; `reminderMinutes` allowed on create and in `isParentTaskEdit`; **new `isParentTaskReminderChoice`** |
| `functions/src/parentTaskLogic.ts` | `REMINDER_MINUTES`, `AT_TIME_GRACE_MS`, `leadFromReminderMinutes`, `NotifyState.leadMs`, `planReminder(…, legacyLeadMs)`, new `reminderText(…, leadMs)` |
| `functions/src/parentTaskReminders.ts` | `ReminderKind.timing(d)` gives the lead and grace per task; parent tasks with `reminderMinutes: null` plan nothing; TTL is at least 10 minutes |
| `functions/src/oneTimeTaskLogic.ts` | New helper `israelClockOf(ms)` |
| Tests | `src/lib/parentTasks.test.ts`, `src/components/__tests__/ParentTasks.test.tsx` (rewritten), `functions/test/unit/parentTaskLogic.test.ts`, `functions/test/parentTasks.test.ts`, `functions/test/rules.parentTasks.test.ts` |
| Docs | `DECISIONS.md` (D98), `IMPLEMENTATION_STATUS.md`, `SETUP_GUIDE.md` (§15.7 and §14.4 items 22–25), `docs/screenshots/*` (8 new or updated parent screenshots), `app.config.ts` (0.4.0 / 4) |

### 5.1a Files changed or added in D99

| File | What |
|---|---|
| `functions/src/instantCredit.ts` | **New:** `reconcileDay`, `reconcileRange`, `migrateChild`, `migrateAll`, `runNightlyCheck`, `runFridayLock`, `israelToday` |
| `functions/src/logic/week.ts` | `DayPlan`, `planForDay`, `dayCredit`, `creditChanges`, `creditedSoFar`, `lockedThroughOn`; `computePayout` accepts `plans` |
| `functions/src/index.ts` | New `onTaskDoneWritten`, `onExcusedDayWritten`, `nightlyAllowanceCheck`, `fridayLock`; `fridayPayouts` removed (`fridayPayouts.ts` deleted) |
| `functions/src/applyPayout.ts` | `superseded` guard for days already credited instantly |
| `functions/scripts/migrate-instant-credit.ts` | **New** migration script (`npm run migrate-instant-credit`) |
| `firestore.rules`, `firestore.indexes.json` | `notBeforeTomorrow`, `notAfterToday`, started chores end today at the earliest, no `weeklyPayouts` writes, read-only `dayCredits`; index `dayCredits (childId, date)` |
| `src/components/TaskList.tsx` | No daily total/bar; `plan` prop; `TaskTone.track` removed |
| `src/components/WeekView.tsx`, `ChildCard.tsx`, `src/app/child/index.tsx` | Use the stored day plans; no `showTotal`; the parent card has no daily amount |
| `src/components/WeekEarnings.tsx`, `MoneyPanel.tsx` | No Friday line; `entryText` for `chore` / `excused` / `transition` lines |
| `src/components/ParentBanners.tsx`, `src/app/parent/index.tsx` | Payout banner removed |
| `src/lib/data.ts` | `useDayPlans`; `MoneyEntry` types `chore`/`excused`/`transition`, `taskId`, `reversal`; `requestPayout`/`usePayouts` removed; weekly amount = credited so far |
| `src/i18n/index.ts` | New history labels; Friday/payout strings removed; "השבוע הזה כבר נסגר ביום שישי, ולכן נעול" |
| Tests | `functions/test/instantCredit.test.ts`, `functions/test/unit/instantCredit.test.ts`, `src/components/__tests__/InstantCredit.test.tsx`, `ChildCard.test.tsx`; updated `phase2`, `rules.phase2`, `OneTimeTasks` tests |
| Docs | `DECISIONS.md` (D99, I58–I62, superseded D67/D76/I43/I44), `IMPLEMENTATION_STATUS.md`, `SETUP_GUIDE.md` (§15.8, §14.5, Part 9), this file, `docs/screenshots/d99-*`, `app.config.ts` (0.5.0 / 5) |

### 5.2 Cloud Functions (all in `functions/src/index.ts`, europe-west1)

| Function | Trigger | Job |
|---|---|---|
| `onHeartWritten` | `hearts/{id}` | Count the heart once; at the threshold (20) create a `familyChoices` reward |
| `onSadEventWritten` | `sadEvents/{id}` | Weekly reminder counts (`sadWeeks`); at 3, a tablet-free-day `consequences` record |
| `onConsequenceWritten` | `consequences/{id}` | Fresh start after a completed day, and similar |
| `onMoneyEntryWritten` | `moneyEntries/{id}` | Balance (`summaries.moneyAgorot`) |
| `onPayoutWritten` | `weeklyPayouts/{id}` | Old weekly payments only; since D99 a request for instantly credited days is marked `superseded` |
| ~~`fridayPayouts`~~ | — | **Removed in D99** (the deploy deletes it) |
| `onTaskDoneWritten` | `taskDone/{id}` | **New in D99.** Credit or reverse the chore's share at once (`reconcileDay`) |
| `onExcusedDayWritten` | `excusedDays/{id}` | **New in D99.** Top an excused day up to 4 ₪, or take it back |
| `nightlyAllowanceCheck` | Schedule: daily 00:05 Israel | **New in D99.** Fix today's split; re-check the last 14 days; credit excused days as they arrive |
| `fridayLock` | Schedule: Friday 06:00 Israel | **New in D99.** Lock the week that ended (`paidThrough`); no money moves |
| `onParentTaskWritten` | `parentTasks/{id}` | **Changed in D98.** Plan, replan or cancel the push |
| `onOneTimeTaskWritten` | `oneTimeTasks/{id}` | Plan the tablet push for the girls' one-time tasks |
| `sendParentTaskReminder` | Cloud Tasks (`onTaskDispatched`) | **Changed in D98.** Deliver either kind of reminder through FCM (at-least-once) |

### 5.3 Firestore data (all under `families/{familyId}/`)

| Collection | Notes |
|---|---|
| `members/{uid}` | `role`, `displayName`, `superAdmin`, `childId` |
| `children/{childId}` | `name`, `order` |
| `settings/*` | Heart threshold, weekly max (2,000 agorot = 20 ₪) |
| `summaries/{childId}` | Server only: `heartProgress`, `heartsLifetime`, `choicesEarned`, `moneyAgorot` (may be negative after a reversal, D99), `paidThrough` (= locked through), **`creditsFrom`** (D99: first day credited instantly; set by the migration), `instantCreditMigratedOn` |
| `hearts`, `sadEvents` | Sad events need `reason` since D87 |
| `familyChoices` | — |
| `tasks` | Chores: `days`, `startDate`, `endDate`, `time`, `reminderTime`, `order`. Edits end the old chore and start a new one |
| `taskDone` | — |
| `excusedDays` | — |
| `moneyEntries` | Manual: description required, ≤ 10,000 ₪. Server lines: `weekly` (old), **`chore`** (`taskId`, `note` = chore name, `localDate` = its day, `reversal`), **`excused`**, **`transition`** (D99) |
| `weeklyPayouts` | Old payments (read-only since D99; the migration writes missed ones with `paidBy: 'migration'`) |
| **`dayCredits/{childId}_{date}`** | **D99, server only:** `value`, `shares`, `titles`, `excused`, `tasks`, `excusedTopUp`, `creditedAgorot`, `frozenAt`, `source` |
| `sadWeeks`, `consequences` | — |
| `oneTimeTasks` | Children's one-time tasks: `childId`, `title`, `date`, `reminderTime`, `done`, `doneDate`; server: `notify` |
| `devices/{token}` | Push tokens: `uid`, `token`, `platform`. Unreadable by clients |
| **`parentTasks/{id}`** | See below |

**`parentTasks/{id}`** fields:

- `assigneeUid`, `title` (≤ 80 characters), `description` (≤ 500 characters or null), `dueAt` (timestamp or null);
- **`reminderMinutes`** (D98, optional);
- `done`, `doneBy`, `doneAt`;
- `createdBy`, `createdAt`, `updatedBy`, `updatedAt`;
- `deletedAt`, `deletedBy` (soft delete);
- server only: `notify` (`id`, `dueMs`, `sendAtMs`, `relay`, `sentAtMs`, `claimedAtMs`, `attempts`, **`leadMs`**, `lastError`) and `notifiedAt`.

**"Self-created"** means `createdBy == assigneeUid`. The rules stamp `createdBy`, so there is no separate origin field.

### 5.4 Parent-task security rules (`firestore.rules`, around lines 292–380 and 554)

- **create** (`validNewParentTask`):
  - allowed keys only; content validated, including `reminderMinutes` ∈ {null, 0, 10, 30, 60, 1440} or absent;
  - `done == false`; stamped;
  - the assignee must be a parent of the family;
  - the Super Admin may create for anyone, a parent only for themselves.
- **update**: one of four:

  | Rule | Who | What may change |
  |---|---|---|
  | `isParentTaskEdit` | Managers: Super Admin, or a self-created task's creator | Title, description, `dueAt`, `reminderMinutes`; only the Super Admin may change the assignee |
  | `isParentTaskToggle` | The assignee or the Super Admin | `done`, `doneBy`, `doneAt` + stamp |
  | **`isParentTaskReminderChoice`** (D98) | The **assignee** | **Only** `reminderMinutes` + stamp, on a non-deleted task. This is what lets Dad choose his reminder on Mom's tasks |
  | `isParentTaskDeletion` | Managers | Sets `deletedAt` / `deletedBy` once |

- **delete**: never.
- **read**: parents only. Children can never read this collection.
- The app's helpers in `src/lib/parentTasks.ts` (`canManageParentTask`, `canToggleParentTask`, `canChooseReminder`) mirror these rules. Keep both sides in sync.

---

## 6. Deployment (D98 + D99 together): Windows PowerShell on the home PC

> ✅ **Steps 1–6 were done on 15 Dec** (deploy and migration, §2.3). **Only step 7 (the APK) is left.** Don't run the deploy or the migration again; a second migration run would only print "Nothing to do".
> The repository is at `C:\Users\julik\Desktop\family-rewards-app` on the home PC (not `C:\dev\…` as the commands below say). APK 0.4.0 was never built; 0.5.0 contains D98 and D99.

### 6.1 Prerequisites (already set up during earlier deployments)

- **Tools:** Node 22, Git, Java 21 (for the emulator tests).
- **Logins:**
  - Firebase CLI logged in to the family's Google account (`npx firebase login`, inside `functions`);
  - EAS CLI logged in (`npx eas-cli@latest login`).
- **Files on the PC:** `C:\dev\family-rewards-app\google-services.json` and `.firebaserc` (they are not in git).
- **On EAS:** `GOOGLE_SERVICES_JSON` stored as a file variable for the **preview** environment.
- **PowerShell:** if `npx` is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` and reopen PowerShell.

### 6.2 Commands, in this order

**Order matters:** rules and functions first, then the migration, then the APK. Pick a quiet 15 minutes (no ticking meanwhile). Any day works, Friday included: until a girl is migrated nothing is credited or locked for her, and the migration pays any missed Friday week.

```powershell
# 1. Get the code
cd C:\dev\family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
git log --oneline -3        # expect 64c70ea "Remove the daily amount from the parent home card (D99 follow-up)"
                            # (only docs-only commits above it), then 6b83654 "Instant allowance credit (D99)"

# 2. App tests
npm ci
npm test                    # expect: Tests: 79 passed (11 suites)

# 3. Server tests (uses the Firestore emulator; needs Java 21)
cd functions
npm ci
npm test                    # expect: Test Files 15 passed, Tests 325 passed

# 4. Deploy rules + indexes + functions (still inside functions)
npx firebase use            # must name the family's real project. If not, stop.
npx firebase deploy --only firestore:rules,firestore:indexes,functions
                            # It asks to DELETE fridayPayouts: answer Y.
                            # New: onTaskDoneWritten, onExcusedDayWritten, nightlyAllowanceCheck, fridayLock.
                            # Expect "Deploy complete!". The dayCredits index builds for a few minutes.

# 5. Migration PREVIEW (writes nothing)
npm run migrate-instant-credit -- --project <your-project-id>
                            # Per girl: balance now, missed Friday weeks, each open day, total, balance after.
                            # Compare with the app ("הרווחת השבוע"). If anything looks wrong, STOP and ask Claude.

# 6. Migration (writes, once)
npm run migrate-instant-credit -- --project <your-project-id> --apply
                            # Same numbers + "Done". Running it again prints "Nothing to do".

# 7. Build the APK (from the repo root)
cd ..
npx eas-cli@latest build --profile preview --platform android
                            # 10–40 min in the queue; ends with a link + QR code for the .apk. Note the build ID.
```

### 6.3 Install

1. Open the EAS link or QR code on each device and install over the old app. The same keystore is used, so it updates in place.
2. Install on **all four devices** (the tablets' Garden, Week and Money tabs change in D99).
3. Check the version: butterfly menu → "גרסה 0.5.0 (…)".

### 6.4 Troubleshooting

| Problem | Fix |
|---|---|
| `npm test` in `functions`: "Could not spawn java" | Install Java 21 and reopen PowerShell. |
| Port 8080 in use | Close the program using it, or restart the PC. |
| Firebase 401 / "invalid authentication credentials" | `npx firebase login --reauth`. |
| Deploy: Eventarc / permission / service agent error | Wait 5–10 minutes and deploy again. |
| Deploy asks about the failure policy / `--force` | Only when deploying non-interactively; the functions are idempotent, so add `--force`. |
| EAS: `google-services.json` missing | Re-add the `GOOGLE_SERVICES_JSON` file variable for **preview** (SETUP_GUIDE Part 12 step 3). |
| EAS: Kotlin version error | Already fixed by `kotlinVersion: '2.4.0'`. If it returns after an upgrade, ask Claude. |
| APK won't install over the old one | It was signed with a different key. Build from the same Expo account and project. |
| Dad gets no push | Notifications allowed for the app? The app opened once after install (registers the device)? A task without a date never notifies; "בלי" means no push. Firebase console → Functions → `sendParentTaskReminder` → Logs (`lastError: no-device` means no registered phone). |
| "Not saved" when saving a task in 0.5.0 | The D98 rules aren't deployed yet: run step 4. |
| Deploy stops at "Would you like to proceed with deletion?" | Answer **Y** (it removes the old `fridayPayouts`). Non-interactive: add `--force`. |
| Migration preview numbers look wrong | Don't run `--apply`. Paste the preview output to Claude. |
| A tick isn't credited after a minute | Was the migration run (step 6)? Firebase console → Functions → `onTaskDoneWritten` → Logs. The 00:05 check credits anything missed. |
| `eas login` / `firebase login` hang inside Claude Code | Run them in a separate PowerShell window (they need typed input). |

More issues are covered in SETUP_GUIDE.md Part 16.

---

## 7. Testing checklist (after deploying, migrating and installing 0.5.0)

Tick each item. If something fails, write down the exact text or take a screenshot and give it to Claude (see §10).

### 7.1 Mom's phone

1. ☐ The menu (butterfly) shows **0.5.0**. Chores and sign-out are there.
2. ☐ Home has a cream background and rounded cards.
   - Arbel's card has a yellow border and sunflower; Naomi's has a lavender border and daisy.
   - Each card shows "14/20" style hearts with **no bar**.
   - "N תזכורות" appears only for a girl with reminders this week.
3. ☐ The money strip shows "יתרה: … | השבוע: …". Compare it with the details screen → Money tab: same numbers.
4. ☐ The "היום" row has **no** "X מתוך 4 ₪" amount (D99). Tick a chore on its **circle**: the row turns mint, the value chip turns green and the strip's balance goes up. Tapping the row text does nothing.
5. ☐ A one-time task shows "חד-פעמית" and ⋮. Edit it, then remove another (as in D94).
6. ☐ "+ משימה" on a card opens the child task sheet (one-time by default).
7. ☐ **Big heart button:** a toast appears with "הוספת הערה" / "ביטול"; the count rises (server).
8. ☐ **Reminder button:** the reason sheet opens and a reason is required. Then check the reminder pill.
9. ☐ Tap the date pill: the **weekly board** shows both girls, and the day details work (tick, excuse).
10. ☐ The attention card appears only when something needs attention; otherwise it is invisible.
11. ☐ "המשימות של אבא" card → the planner opens on Dad's list. Mom can:
    - add a task for Dad (the editor says "התראה לטלפון של אבא …");
    - edit any of Dad's tasks;
    - delete one.
12. ☐ Mom's own planner tab "שלי": add a dated task with "10 דק׳". The push arrives about 10 minutes before.

### 7.2 Dad's phone

13. ☐ Home looks like Mom's, but with only "המשימות שלי" (no Mom's list).
14. ☐ Planner: the filters "הכול / שלי / מאמא" have correct counts. Mom's tasks say "מאמא"; his own have no label.
15. ☐ Add a task for **tomorrow** with **"יום לפני"**.
    - The editor shows the exact push time.
    - The push arrives about 24 hours before and says "תזכורת: מחר ב-HH:MM — …".
16. ☐ "אחר" → pick a date next month → the task appears under "בהמשך" with the weekday and date.
17. ☐ Open a **task from Mom**.
    - There is no editor and no delete.
    - The lock note shows.
    - Choose "10 דק׳" → the push comes 10 minutes before (not 30).
    - On another task from Mom, choose "בלי" → no push.
18. ☐ "✓ בוצעה" moves the task to "הושלמו (N)" (collapsed); "החזרה לפתוחות" brings it back.
19. ☐ An overdue task shows in the red "באיחור" card and in the home attention card ("המשימות שלי · משימה אחת באיחור").
20. ☐ "בזמן" (at the time) on a near task: the push says "עכשיו — …" at the due time.

### 7.3 Children's tablets

21. ☐ Each garden is full width; heart-flowers bloom for new hearts; the counter sits on the signpost or plaque; colours and animations as before.
22. ☐ Today's chores show their value ("2 ₪") and "+2 ₪" with the green checkmark once done; **no "הרווחת היום" line or bar** (Garden and Week tabs). The one-time task reminder push still arrives.
23. ☐ The tablets can't see any parent tasks or reminder reasons.

### 7.5 Instant credit (D99) — SETUP_GUIDE §14.5 items 24–28

25. ☐ After the migration: each girl's balance = the preview's "balance after" (Arbel **14.00 ₪**, Naomi **12.00 ₪**). There is **no** "הרווחים של השבוע עד עכשיו" line this time, because the open week had earned 0 ₪, and no missed Friday.
26. ☐ Tick a chore → within seconds the balance rises by its value on the tablet (Garden and Money tabs) and both phones; a "+2 ₪" line with the chore's name appears in the history. **Example:** 42.50 ₪ + two 2 ₪ chores = **46.50 ₪**.
27. ☐ Untick → "−2 ₪" ("ביטול סימון של משימה"); tick again → "+2 ₪" once.
28. ☐ Excuse a day with one of two chores done → "יום פטור" "+2 ₪"; un-excuse → "−2 ₪".
29. ☐ The parents' Week screen: no daily line; "השבוע X מתוך 20 ₪" as plain text.
30. ☐ Friday after 06:00: **no** weekly payment line; last week is locked ("השבוע הזה כבר נסגר ביום שישי, ולכן נעול").

### 7.4 Older devices (if one isn't updated yet)

24. ☐ An old parent app still works. It shows no reminder choice, and tasks it saves keep their stored choice (or 30 minutes).

---

## 8. Pending work, known issues and open questions

### 8.1 Pending (in order)

1. ✅ ~~The family reviews D99~~ and ✅ ~~deploy D98 + D99 and run the migration~~: done 15 Dec (§2.3).
2. 🚀 **Build APK 0.5.0** (§6.2 step 7), install it on all four devices, and run §7. Nothing else should start before this.
3. 📱 **Complete the earlier device checks:** SETUP_GUIDE Part 14 and §14.4 items 20–21d (one-time tasks and the push on tablets, D94–D95). 0.5.0 replaces every earlier APK.
4. ✅ **Children's dashboard:** reviewed on 15 Dec from mockups of the current screens; **no redesign** (only D99's simpler task cards).
5. 📝 **Phase 3** (D71): family activity scheduling, Russian, app icon and splash, remaining polish. It starts **only after the family explicitly approves Phase 2 after real-device testing.**
6. ✅ **Docs tidy-up** done 16 Dec: `IMPLEMENTATION_STATUS.md` now records D88–D99 as deployed.

### 8.2 Known issues and limitations (D98)

- **The lock text is feminine.** "רק {name} יכולה לשנות…" assumes the Super Admin is Mom, which is true for this family.
- **Creator label "מ{name}"** is used instead of "{name} הוסיף/ה", to stay gender-neutral.
- **Planner listeners.** Mom's planner listens to two lists (hers and the other parent's). With more than two parents, tabs other than the selected one show no count.
- **"A day before" on a task due sooner than a day** sends the push right away (shown in the editor as "the time has passed: sent immediately").
- **The month picker allows today and later only.** An existing overdue task keeps its own past date chip.
- **No "+" on the home to-do cards** (adding is in the planner). This was a deliberate small change from the mockup.
- **Arrow direction in the browser preview.** In the browser the small chevrons appeared mirrored; on Android with forced RTL they are correct (as in D97). Check this on the device.
- **The browser preview needed temporary stubs.** They were removed afterwards: `react-native-web` was not saved, there is no `metro.config.js`, and `npm ci` was run. The app has no supported web target.

### 8.2a Known issues and limitations (D99)

- **The balance updates when the server has processed the tick:** usually within seconds; a little longer after an idle period (cold start); only after the phone syncs if it was offline. The nightly 00:05 check repairs any missed trigger.
- **Negative balance after a reversal** is possible by design (family's choice); a purchase is refused until it is positive again.
- **Before the migration** a girl's ticks are not credited and her week is not locked. *(Both girls were migrated on 15 Dec.)*
- **Summer, 00:00–01:00:** the rules' time tolerance could let a chore created in that hour start the same day; it then shows without a value that day and counts from the next (the split was fixed at 00:05).
- **The floating "+X ₪" pop** next to the daily line went away with that line; the checkmark bounce and the green "+2 ₪" remain.
- An **old tablet app** keeps showing the daily line and "יעבור ליתרה ביום שישי" until it's updated; its balance is right anyway.

### 8.3 Open questions for the family

- Should the home to-do cards get a quick "+ משימה"?
- Should Mom see her own overdue tasks in the attention card when the to-do card already shows them? Currently both show them.

---

## 9. Constraints: never break or lose these

### 9.1 Business rules

| Area | Rule |
|---|---|
| **Hearts** | The threshold is **20**, then a family choice/reward; progress resets, the lifetime count continues. |
| **Reminders** (formerly 😢/אזהרה) | A **reason is required** for new ones (D87). **3 in a week → a tablet-free day**, which parents schedule, complete or cancel. A reminder can be marked "תוקן 🌱" (doesn't count) or "ניתנה בטעות". Resolving never cancels a triggered day by itself (D85). |
| **Allowance** | Chores count **Sunday–Thursday** only (Friday/Saturday off). **4 ₪ per day, split equally among that day's chores**; each done chore earns its share; excused days pay in full. **D99: each share is credited to the balance at once and reversed when unticked** (exactly once, via `dayCredits`); a day's split is fixed for that day; **Friday 06:00 only locks** the week (`paidThrough`). The weekly max is 20 ₪. |
| **Chore edits** | Changing weekdays starts tomorrow (the past never changes); removing a chore takes effect tomorrow (today's tick and money stay); "replace" ends one chore and starts another. |
| **One-time tasks** | **Unpaid**, never in the allowance; carried forward until done; may be on any day; optional daily tablet push. |
| **Manual money** | Add or deduct up to 10,000 ₪ with a **required description**; a purchase never more than the balance (only a chore reversal may make it negative, D99). |

### 9.2 Permissions

- Children read only their own data, never reminder reasons, never parent tasks.
- Only the server writes totals.
- Mom (Super Admin) keeps **all** her permissions. Dad keeps everything he had, plus only the reminder choice on Mom's tasks.

### 9.3 Data

- Never delete records: use soft delete or the removed flag.
- Never rename or remove existing fields.
- A **missing `reminderMinutes` must keep meaning 30 minutes.**
- **Never recompute or rewrite a `dayCredits` split**, and never credit days before a child's `creditsFrom` (they belong to the old weekly payments). Never run the migration in a way that bypasses its `creditsFrom` check.
- Old APKs must keep working against new rules wherever possible (D93).

### 9.4 Working rules (from the family — Claude must follow them)

- **Never commit credentials or Firebase secrets**: `google-services.json`, `.firebaserc`, `family.local.json`, service-account keys, passwords.
- **Do not deploy or make irreversible external changes without explicit approval.**
- **Do not implement design changes before the family approves a proposal.** Show mockups first.
- Do not start Phase 3 until the family approves it after real-device testing.
- Work on the branch `claude/family-rewards-consultation-znixdz`. No pull request unless asked.
- Commit messages end with the two attribution lines used in this repository's history.
- Do not put model names in repository files.
- `AGENTS.md`:
  - use `npx expo install` for dependencies;
  - run `npx tsc --noEmit` and `npx expo lint` before saying "done";
  - routes only in `src/app/`;
  - never edit `android/` or `ios/` (they are generated);
  - check the versioned Expo docs (SDK 58) before touching Expo APIs.

---

## 10. Next steps: exactly where to resume

**Done:** D98 + D99 deployed and migrated on 15 Dec (§2.3). **Don't deploy or migrate again.**

**Next, in this order:**

1. Build APK 0.5.0 from the repo root: `npx eas-cli@latest build --profile preview --platform android` (§6.2 step 7). Note the build ID.
2. Install it on all four devices (menu shows "גרסה 0.5.0") and go through **§7** (including §7.5). The first real tick is the first end-to-end test of instant credit. The first Friday lock runs on Friday 18 Dec at 06:00.
3. Then start a Claude Code session in `C:\Users\julik\Desktop\family-rewards-app` and paste:

   > Read `docs/HANDOFF.md`. I built APK 0.5.0 (EAS build `<id>`) and installed it on <devices>.
   > Device check results: <list what passed / failed, with exact error texts>.
   > Please record the APK in IMPLEMENTATION_STATUS.md and fix anything that failed.

**For a fresh Claude session:**

- This file plus `DECISIONS.md` (D1–D99, the full decision log), `SETUP_GUIDE.md` (setup, §15.x update steps, Part 14 test plan, Part 16 troubleshooting) and `ARCHITECTURE.md` are the sources of truth.
- Start by running `git log --oneline -5`, `npm ci && npm test` and `cd functions && npm ci && npm run test:unit` to confirm the baseline (79 app tests; 109 server unit tests; 325 with the emulator).
