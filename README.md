# Family Rewards · הלבבות שלנו

A private Android app for our family. Parents tap ❤️ to recognise good moments, and record 😢 privately.
Each child sees her own heart garden on her tablet. Every 20 hearts earns the right to choose an activity for the whole family.
Household tasks (Done / Not done, Sunday–Thursday) earn up to 20 ₪ a week, paid on Friday. A weekly calendar shows each day.
Three 😢 in a week mean one tablet-free day, visible to parents only. The tablets remind the girls to tidy up at each task's reminder time. Parents edit tasks and excuse holidays in the app.

<p>
  <img src="docs/screenshots/parent-home.png" width="260" alt="Parent home" />
  <img src="docs/screenshots/parent-week.png" width="260" alt="Weekly calendar for parents" />
  <img src="docs/screenshots/parent-money.png" width="260" alt="Pocket money for parents" />
</p>
<img src="docs/screenshots/child-tablet.png" width="640" alt="Child tablet" />
<img src="docs/screenshots/child-week.png" width="640" alt="Child tablet weekly calendar" />
<p>
  <img src="docs/screenshots/parent-task-editor.png" width="260" alt="Editing a task" />
  <img src="docs/screenshots/parent-excuse-days.png" width="260" alt="Excusing several days for both girls" />
</p>

_The screenshots come from a temporary browser preview with sample data. The real app runs on Android only._

## Documentation

| Document | What's inside |
|---|---|
| [PRODUCT_SPEC.md](PRODUCT_SPEC.md) | The complete product: hearts, 😢 recording guidelines and the weekly 😢 consequence (planned for Phase 2), the 20-heart family reward, tasks, pocket money, weekly calendar, 19:30 reminder, interfaces, localisation, design. Marked implemented / planned / open. |
| [DECISIONS.md](DECISIONS.md) | Every confirmed decision, rejected ideas, implementation choices, and **open questions** (including the Friday payment period). |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, folder structure, Firestore data model, auth and claims, security rules, Cloud Functions, offline behaviour, transactions. |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Exactly what Phases 1 and 2 do, which tests pass, what is **not** verified yet, known limitations, remaining phases. |
| [SETUP_GUIDE.md](SETUP_GUIDE.md) | Beginner-friendly **Windows** guide: tools, costs (Blaze plan, ≈ $0), Firebase project and services, config files, deploy, family accounts, Android notification settings, APK build, installing on the four devices, and a real-device test plan. |
| [AGENTS.md](AGENTS.md) | Instructions for AI coding assistants working on this Expo project. |

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Setup, Firebase, auth and security rules, parent hearts and 😢, child heart progress, automatic 20-heart rewards | ✅ Code complete, tested locally |
| 2 | Weekly calendar, binary tasks Sunday–Thursday (Friday and Saturday off), Friday pocket money, excused days and ranges (one or both children), task editing in the app, money ledger and purchases, per-task tablet reminders, weekly 😢 count and tablet-free-day consequence | ✅ Code complete, tested locally (124 tests, lint clean) · ⏳ real-device test next |
| 3 | Activity scheduling, Russian, visual polish, APK guide | ⏳ Not started — only after the family approves Phase 2 on real devices |

> ⚠️ **Nothing has been deployed to Firebase or run on a real device yet.** The first real test follows [SETUP_GUIDE.md](SETUP_GUIDE.md).

## Continue on another computer

All the project's context is in this repository: the code plus the documents above. Nothing important exists only in a previous chat.

**Branch:** `claude/family-rewards-consultation-znixdz`

On Windows (PowerShell), after installing Git, Node.js 22, Java 21 and Claude Code (see [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 1):

```powershell
mkdir C:\dev; cd C:\dev
git clone https://github.com/ShYulia/family-rewards-app.git
cd family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
npm ci
cd functions; npm ci; npm test; cd ..     # expect: 116 passed
claude
```

Then tell Claude Code:

> Please read README.md, PRODUCT_SPEC.md, DECISIONS.md, ARCHITECTURE.md, IMPLEMENTATION_STATUS.md and SETUP_GUIDE.md.
> We finished Phases 1 and 2 in previous sessions. Summarise the current state and the open decisions, then wait for my instructions.

What isn't in git, and why:

| File | Where it comes from |
|---|---|
| `google-services.json` | Download from your Firebase project (SETUP_GUIDE Part 8) |
| `.firebaserc` | Copy from `.firebaserc.example` and add your project ID (Part 8.2) |
| `functions/scripts/family.local.json` | Copy from `family.example.json` and add your emails (Part 10) |
| `node_modules/` | `npm ci` |
| Account passwords | Printed once by the bootstrap script; keep them in a password manager |

## Quick reference

```powershell
npm ci                         # install app dependencies (repo root)
npx tsc --noEmit               # type check the app
npm test                       # app unit tests (Jest)

cd functions
npm ci                         # install backend dependencies
npm run typecheck              # type check functions, tests and scripts
npm test                       # security rules + heart accounting on the Firestore emulator (Java 21 needed)
npx firebase deploy --only firestore:rules,firestore:indexes,functions   # deploy (after setup)
npm run bootstrap -- --project <id>      # create/update the four family accounts

cd ..
npx eas-cli@latest build --profile preview --platform android            # build the APK
```

## How it works (short)

Parents' phones **create** heart and 😢 records. **Only a Cloud Function** turns hearts into progress and earned rewards, in a transaction,
exactly once. **Firestore security rules** make sure children can only read their own data, and can never read 😢 records.
Details are in [ARCHITECTURE.md](ARCHITECTURE.md).
