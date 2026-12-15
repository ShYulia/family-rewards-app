# Family Rewards · הלבבות שלנו

A private Android app for our family:
- **Hearts:** parents tap ❤️ to recognise good moments. Each child sees her own heart garden on her tablet, and every 20 hearts earns the right to choose an activity for the whole family.
- **Chores and pocket money:** household chores (Done / Not done, **Sunday–Thursday**; Friday and Saturday are days off). Each day is worth **4 ₪, split among that day's chores**, so every completed chore earns its share (up to **20 ₪ a week**); the tablet shows each chore's value, the week's earnings and the balance; **each confirmed chore's money goes into the balance at once** (unticking takes it back; D99), and Friday morning locks the week. A weekly calendar shows each day. Parents add, edit, assign and delete chores and excuse holidays in the app. The tablets remind the girls at each chore's reminder time.
- **Behaviour reminders — and putting things right:** parents add a reminder (תזכורת) with a **required reason** (quick picks such as "זרקה חפצים"; parents only). **Three reminders in a week mean one tablet-free day.** Each girl sees her own calm **"תמיד אפשר לתקן 🌱"** section on her tablet ("כל יום הוא הזדמנות חדשה לבחור אחרת", three marks, "1 מתוך 3 תזכורות", her tablet-free day), without the reasons. **When she genuinely corrects her behaviour, a parent marks the reminder "תוקן 🌱":** it stops counting and her tablet says **"הצלחת לתקן! כל הכבוד על המאמץ!"**. A reminder given by mistake is removed separately. After a tablet-free day she gets a **fresh start**; a day already triggered is never cancelled automatically by a repair: parents decide. The count also restarts every Sunday. Reminders never affect hearts, the garden or money.
- **Parents' to-do list:** Mom (the family's **Super Admin**) gives Dad tasks, and Dad can add his own: a title, an optional description and an optional date and time. Tasks stay open until ticked, late ones are highlighted, done ones move to a history. **Dad's phone gets a push notification 30 minutes before** a dated task. Completely separate from the children.

<p>
  <img src="docs/screenshots/parent-home.png" width="260" alt="Parent home" />
  <img src="docs/screenshots/parent-week.png" width="260" alt="Weekly calendar for parents" />
  <img src="docs/screenshots/parent-money.png" width="260" alt="Pocket money for parents" />
</p>
<img src="docs/screenshots/child-tablet.png" width="640" alt="Child tablet" />
<img src="docs/screenshots/child-week.png" width="640" alt="Child tablet weekly calendar" />
<img src="docs/screenshots/child-repair.png" width="640" alt="Child tablet: 'תמיד אפשר לתקן' with praise for a reminder she put right" />
<p>
  <img src="docs/screenshots/parent-task-editor.png" width="260" alt="Editing a task" />
  <img src="docs/screenshots/parent-excuse-days.png" width="260" alt="Excusing several days for both girls" />
  <img src="docs/screenshots/parent-reminders.png" width="260" alt="Reminder history: resolved, given by mistake, cleared" />
</p>
<p>
  <img src="docs/screenshots/reminder-reason.png" width="260" alt="Giving a reminder: required reason with quick picks" />
  <img src="docs/screenshots/parent-reminder-reasons.png" width="260" alt="Reminder history with reasons and a legacy reminder" />
  <img src="docs/screenshots/parent-todo-dad.png" width="260" alt="Dad's home: המשימות שלי with an overdue task" />
</p>
<p>
  <img src="docs/screenshots/parent-todo-dad-history.png" width="260" alt="Dad's done tasks history" />
  <img src="docs/screenshots/parent-todo-mom.png" width="260" alt="Mom's home: המשימות של אבא" />
  <img src="docs/screenshots/parent-todo-editor.png" width="260" alt="Task editor with date and time" />
</p>

_The screenshots come from a temporary browser preview with sample data. The real app runs on Android only._

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Setup, Firebase, auth and security rules, parent hearts and 😢, child heart progress, automatic 20-heart rewards | ✅ Code complete, tested locally |
| 2 | Weekly calendar; binary tasks Sunday–Thursday; Friday pocket money; excused days and ranges (one or both children); task editing in the app; money ledger and purchases; per-task tablet reminders; weekly 😢 count and tablet-free-day consequence | ✅ Code complete, tested locally · deployed 28 Nov · ⏳ **real-device test** |
| — | Children's storybook gardens (brought forward from Phase 3) | ✅ Code complete, tested locally |
| — | **Improvements after first use (7 Dec):** 4 ₪ a day split among its chores, with live per-chore, daily and weekly earnings, automatic Friday transfer, chore management (add/edit/assign/delete), Naomi's two chores, a crawling snail in Naomi's garden | ✅ Code complete, tested locally (149 backend + 22 app tests, lint clean) · ⏳ **deploy + migration + new APK: [SETUP_GUIDE §15.1](SETUP_GUIDE.md#151-update-of-7-december-2026-daily-4--automatic-friday-transfer-chore-management-naomis-two-chores-snail)** |
| — | **Behaviour warnings for the girls (7 Dec):** 😢 renamed to a calm "warning", a "התנהגות השבוע" section on each tablet, warning and tablet-free-day history for parents | ✅ Code complete, tested locally (149 backend + 22 app tests) · ⏳ deploy rules + indexes and a new APK ([SETUP_GUIDE §15.2](SETUP_GUIDE.md#152-behaviour-warnings-7-december-2026)) |
| — | **Putting it right (8 Dec):** reminders (תזכורות) instead of warnings, "תמיד אפשר לתקן 🌱", parents resolve a reminder ("תוקן 🌱"; no longer counts; praise on the tablet), distinct from "given by mistake", fresh start after a tablet-free day, parents decide whether to cancel a triggered day | ✅ Code complete, tested locally (173 backend + 22 app tests, lint clean) · ⏳ deploy rules **and functions** and a new APK ([SETUP_GUIDE §15.3](SETUP_GUIDE.md#153-putting-it-right-8-december-2026)) |
| — | **Reminder reason + parents' to-do list (8 Dec):** a required "סיבת התזכורת" with quick picks; Mom as Super Admin; Dad's "המשימות שלי" with a push notification 30 minutes before (Cloud Tasks + FCM) | ✅ Code complete, tested locally (230 backend + 43 app tests, lint clean) · ✅ **approved 13 Dec, ready to deploy** (SETUP_GUIDE §15.4) |
| — | **Adding or deducting money by hand (13 Dec):** "+ הוספת כסף" / "− הורדת כסף", any amount up to 10,000 ₪, a required Hebrew description, shown in the history as "הוספה" / "הורדה" (D91) | ✅ Code complete, tested locally (233 backend + 49 app tests, lint clean) · ⏳ deploy rules + new APK ([SETUP_GUIDE §15.5](SETUP_GUIDE.md#155-adding-or-deducting-money-by-hand-13-december-2026)) |
| — | **Mom's own to-do list (13 Dec):** "המשימות שלי" on Mom's home screen too, with the same optional date and time, 30-minute push to her own phone, and done history (D92). The to-do list is **approved for deployment** | ✅ Code complete, tested locally (236 backend + 53 app tests, lint clean) · ⏳ deploy with SETUP_GUIDE §15.4 |
| — | **One-time tasks and chore changes (13 Dec):** "משימה חד-פעמית" (default, today, unpaid, carried forward until done, daily push reminder on the tablet, removable any time) and "משימה קבועה" (paid chores); replace a chore; removing a chore keeps today (D94, D95) | ✅ Code complete, tested locally (265 backend + 59 app tests, lint clean) · ✅ deployed 13 Dec, APK built · ⏳ install and device test (SETUP_GUIDE §14.4) |
| — | **Instant allowance credit (15 Dec):** each confirmed chore is credited to the balance at once and reversed when unticked; excused days topped up to 4 ₪; one history line per change; Friday only locks the week; no daily "הרווחת היום" line or bar; a one-time migration pays missed Friday weeks and the open week (D99) | ✅ Code complete, tested locally (325 backend + 78 app tests, lint clean) · ⏳ deploy rules + indexes + functions, run the migration, APK 0.5.0 (SETUP_GUIDE §15.8) |
| 3 | Family activity scheduling, Russian, visual polish | ⏳ Not started — **only after the family approves Phase 2 on real devices** |

> The Firebase project was set up and the first APK installed on the devices. The 7 December changes still need a deploy and a new APK.
> What's verified and what isn't is listed in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md#not-verified-yet-honest-list).

### Next steps (in this order)

1. ~~Firebase setup and first APK~~ ✅ (SETUP_GUIDE Parts 5–13).
2. **Deploy the 7 December update, split Naomi's chore, install the new APK:** SETUP_GUIDE §15.1.
2a. **Approved 13 December:** deploy the reminder reason and the parents' to-do list: SETUP_GUIDE §15.4.
3. **Real-device testing**: SETUP_GUIDE Part 14.
4. **Phase 3**, only after the family explicitly approves Phase 2.

## Documentation

| Document | What's inside |
|---|---|
| [PRODUCT_SPEC.md](PRODUCT_SPEC.md) | The complete product: hearts, the 😢 guidelines and the weekly tablet-free-day rule, the 20-heart family reward, tasks (Sunday–Thursday), excused days, task editing, pocket money, the weekly calendar, reminders, interfaces, localisation, design. Marked implemented / planned / open. |
| [DECISIONS.md](DECISIONS.md) | All decisions in force, rejected ideas, implementation choices, resolved and open questions (Q9–Q11 for Phase 3), and superseded decisions kept for history. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, folder structure, Firestore data model, auth and claims, security rules, Cloud Functions, offline behaviour, transactions, testing. |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Exactly what Phases 1 and 2 do, which tests pass, what is **not** verified yet, known limitations, the testing requirements before Phase 3, and next steps. |
| [SETUP_GUIDE.md](SETUP_GUIDE.md) | Beginner-friendly **Windows** guide: quick start, tools, costs (Blaze plan, ≈ $0), Firebase setup (manual or **with the Firebase MCP server**), config files, deploy, family accounts, Android notification settings, APK build and install, and the real-device test plan. |
| [AGENTS.md](AGENTS.md) | Instructions for AI coding assistants working on this Expo project. |

## Continue on another computer

All the project's context is in this repository: the code plus the documents above. Nothing important exists only in a previous chat.

**Working branch:** `claude/family-rewards-consultation-znixdz`

On Windows (PowerShell), after installing Git, Node.js 22, Java 21, the Google Cloud CLI and Claude Code (SETUP_GUIDE Part 1):

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned    # once per PC; answer Y
mkdir C:\dev -Force
cd C:\dev
git clone https://github.com/ShYulia/family-rewards-app.git
cd C:\dev\family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
npm ci
cd functions
npm ci
npm test                           # expect: 265 passed
cd ..
claude
```

Then tell Claude Code:

> Please read README.md, PRODUCT_SPEC.md, DECISIONS.md, ARCHITECTURE.md, IMPLEMENTATION_STATUS.md and SETUP_GUIDE.md.
> We finished Phases 1 and 2 in previous sessions. Summarise the current state, the next steps and the open questions, then wait for my instructions.
> Don't start Phase 3: we first set up Firebase, install the APK and test Phase 2 on our devices.

What isn't in git, and why:

| File | Where it comes from |
|---|---|
| `google-services.json` | Your Firebase project (SETUP_GUIDE Part 8.1, or via the Firebase MCP server, Part 5A) |
| `.firebaserc` | Copy of `.firebaserc.example` with your project ID (Part 8.2) |
| `functions/scripts/family.local.json` | Copy of `family.example.json` with your emails (Part 10) |
| `node_modules/` | `npm ci` |
| Account passwords | Printed once by the bootstrap script; keep them in a password manager |

No service-account keys are used anywhere. The setup script uses `gcloud auth application-default login`.

## Quick reference

```powershell
npm ci                         # install app dependencies (repo root)
npx tsc --noEmit               # type check the app
npm test                       # app unit and component tests (Jest) — 43
npm run lint                   # ESLint — no problems expected

cd functions
npm ci                         # install backend dependencies
npm run typecheck              # type check functions, tests and scripts
npm test                       # rules, server logic and unit tests on the Firestore emulator (Java 21) — 265
npx firebase deploy --only firestore:rules,firestore:indexes,functions   # deploy (after setup)
npm.cmd run bootstrap -- --project <id>  # create the four accounts and the first tasks (safe to re-run)

cd ..
claude mcp add firebase --scope local -- cmd /c npx --prefix C:\dev\family-rewards-app\functions firebase mcp --dir C:\dev\family-rewards-app --only core,firestore,auth,functions
npx eas-cli@latest build --profile preview --platform android            # build the APK
```

## How it works (short)

- **Parents' phones create records:** hearts, 😢, task confirmations, excused days, purchases, weekly-pay confirmations.
- **Only Cloud Functions change totals,** in transactions, exactly once:
  - heart progress and the 20-heart reward,
  - the weekly 😢 count and consequences,
  - the wallet (a purchase never below zero),
  - the chore credits (D99: each confirmed chore's share at once, reversed when unticked; one record per day so nothing is paid twice; Friday locks the week),
  - Dad's to-do notifications (Cloud Tasks wakes the server 30 minutes before; it checks the task is still open, then sends with FCM).
- **Firestore security rules:**
  - children can only read their own data: their weekly reminder count and tablet-free days, but never the reminders themselves or their reasons;
  - task edits can never change the past or a locked week; new chores start tomorrow;
  - only Mom (Super Admin) can change or delete the tasks she gives Dad; a reminder can't be saved without a reason.
- **Reminders** are local notifications that each tablet schedules for itself.

Details are in [ARCHITECTURE.md](ARCHITECTURE.md).
