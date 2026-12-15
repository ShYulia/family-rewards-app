# Setup Guide — Windows PC

This guide takes you from a fresh Windows PC to the app running on the family's four Android devices. It's written for beginners: every command
is shown in full. Commands are for **PowerShell** (Start menu → "Windows PowerShell" or "Terminal").

> **Status (Phases 1 and 2):** Parts 1–12 were run on a Windows PC on 28 November 2026: Firebase is deployed, the family accounts exist and a preview APK is built.
> The app **hasn't run on a real device yet** (Parts 13–14). If a step behaves differently from what's described here, note the exact error message and give it to Claude Code.

**Time needed:** about 2–3 hours the first time (mostly installing and waiting for builds).

### Quick start (after installing the tools in Part 1)

Open **PowerShell** and run exactly this to get the code on the working branch and start Claude Code in the project:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned    # once per PC; answer Y
mkdir C:\dev -Force
cd C:\dev
git clone https://github.com/ShYulia/family-rewards-app.git
cd C:\dev\family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
git branch --show-current          # must print: claude/family-rewards-consultation-znixdz
npm ci
cd functions
npm ci
npm test                           # expect: 265 passed
cd ..
claude
```

Already cloned it earlier? Skip `git clone` and run:

```powershell
cd C:\dev\family-rewards-app
git fetch origin
git checkout claude/family-rewards-consultation-znixdz
git pull
claude
```

### The road ahead (in this order)

1. ~~**Firebase setup:** Parts 5–10~~ ✅ done 28 November 2026.
2. ~~**APK installation** on the two phones and two tablets: Parts 11–13~~ ✅ done.
3. **Deploy the 7 December update** (daily 4 ₪, automatic Friday transfer, chore management, Naomi's two chores, snail, behaviour reminders, putting it right): **§15.1**, which now includes **§15.2** and **§15.3**.
4. **Real-device testing:** Part 14.
5. **Only then Phase 3**, after you explicitly approve Phase 2. Phase 3 isn't started before that.

| Part | What | Needed for |
|---|---|---|
| 1–4 | Install tools, get the code, run the tests | Working on the code with Claude Code |
| 5 | Costs and the Firebase pricing plan | Knowing what you sign up for |
| 5A | Optional: let Claude Code do most of the Firebase setup via the Firebase MCP server | A faster, guided setup |
| 6–10 | Firebase project, services, config files, deploy, family accounts | Running the real app |
| 11–13 | Android settings, build the APK, install on the four devices | Using the app at home |
| 14 | Real-device test plan (security, sync, offline, notifications) | Approving Phase 2 |
| 15–18 | Updates, troubleshooting, Claude Code, security checklist | Ongoing work |

---

## Part 1 — Install the tools (once)

### 1.1 Allow PowerShell to run scripts

Some tools (npx, npm) are blocked by Windows' default script policy. Run this once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Answer `Y` if asked.

### 1.2 Install the programs

You can use **winget** (built into Windows 10/11) or download the installers from the websites.

| Tool | Why | winget command | Website |
|---|---|---|---|
| Git for Windows | Download the code; required by Claude Code | `winget install --id Git.Git -e` | <https://git-scm.com/download/win> |
| **Node.js 22 LTS** | Runs everything (the project was tested with Node 22) | see the note below | <https://nodejs.org> → choose a **22.x** version |
| Java 21 (Temurin) | Only for the local Firebase test emulator | `winget install --id EclipseAdoptium.Temurin.21.JDK -e` | <https://adoptium.net> |
| Google Cloud CLI | Gives the account-setup script admin access | `winget install --id Google.CloudSDK -e` | <https://cloud.google.com/sdk/docs/install> |
| VS Code (optional) | Comfortable file editing | `winget install --id Microsoft.VisualStudioCode -e` | <https://code.visualstudio.com> |

**Node.js note:** the Cloud Functions run on Node 22, so install **Node 22** for the closest match. On nodejs.org, open "Downloads" and choose the
v22 Windows installer (.msi). Keep the default options.

**After installing, close PowerShell and open a new one** so the new programs are found. Then check:

```powershell
git --version
node -v          # should print v22.x.x
npm -v
java -version    # should mention 21
gcloud --version
```

### 1.3 Install Claude Code

Check the official install instructions first, because they change over time: <https://docs.claude.com/en/docs/claude-code/setup>.
At the time of writing, either of these works on Windows (Git for Windows must be installed):

```powershell
irm https://claude.ai/install.ps1 | iex
# or, using Node.js:
npm install -g @anthropic-ai/claude-code
```

Then run `claude` once and sign in.

---

## Part 2 — Get the code

Use a short folder path. Very long Windows paths can cause problems with `node_modules`.

```powershell
mkdir C:\dev -Force
cd C:\dev
git clone https://github.com/ShYulia/family-rewards-app.git
cd C:\dev\family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
git branch --show-current          # must print: claude/family-rewards-consultation-znixdz
```

If GitHub asks you to sign in, a browser window opens (Git Credential Manager). Sign in with the GitHub account that owns the repository.
All work continues on the branch `claude/family-rewards-consultation-znixdz`.

---

## Part 3 — Install the dependencies

Use `npm ci` (not `npm install`). It installs exactly the versions in the lockfiles, which are the versions that were tested.

```powershell
cd C:\dev\family-rewards-app
npm ci
cd functions
npm ci
cd ..
```

This takes a few minutes. Warnings are normal. Don't run `npm audit fix --force`, because it would break the Expo-matched versions.

---

## Part 4 — Run the tests (no Firebase account needed)

```powershell
cd C:\dev\family-rewards-app
npx tsc --noEmit        # app type check — prints nothing when OK
npm test                # app unit tests — expect 59 passed
npm run lint            # code style check — prints no problems

cd functions
npm run typecheck       # prints nothing when OK
npm test                # downloads the Firestore emulator the first time, then: 265 passed
cd ..
```

- The first `npm test` in `functions` downloads the Firestore emulator (~130 MB).
- **Windows Firewall** may ask whether to allow Java. Allow it on **private networks**.
- The tests use a fake project ID that starts with `demo-`, so they never touch a real Firebase project.

If you get **265 passed**, your PC is ready for development.

---


## Part 5 — Costs and the Firebase pricing plan

**Plan needed: Blaze (pay as you go).** The app's server logic runs as **Cloud Functions**, and Firebase only allows Cloud Functions on Blaze.
Blaze needs a billing account with a payment card. It **includes the same free quotas as the free Spark plan**, and you only pay above them.

**What the family uses, compared with the free quotas** (as published at the time of writing; check <https://firebase.google.com/pricing>):

| Service | Free quota | Family usage (estimate) |
|---|---|---|
| Firestore reads | 50,000 per day | a few thousand per day (four devices with live screens) |
| Firestore writes | 20,000 per day | a few hundred per day at most |
| Firestore storage | 1 GiB | a few MB per year |
| Cloud Functions | 2 million calls per month | a few thousand per month |
| Authentication (email/password) | free for this use | 4 accounts |
| Cloud Build (used only while deploying) | 2,500 build-minutes per month | a few minutes per deploy |
| Artifact Registry (stores the deployed function images) | 0.5 GB | small; the clean-up policy in Part 9 keeps it small |
| Notifications | not used from Firebase | reminders are created on the tablet itself, so no cost |

**Expected cost: $0 a month.** A realistic worst case is a few cents, for example if old function images build up.
EAS Build (Expo) has a free tier that is enough for occasional APK builds. Installing the APK yourself has no Google Play fees.

**Protect yourself (step 6.2):** create a **budget alert** of a few dollars. A budget sends emails; it doesn't stop spending. With this app's usage it should never trigger.

---

## Part 5A — Optional: let Claude Code do most of the Firebase setup (official Firebase MCP server)

**What it is.** Firebase's official MCP server is part of the Firebase CLI (`firebase-tools`). This project already pins v15.37.0 in `functions/`.
It lets Claude Code work with Firebase directly: sign in, create the project and the Android app, fetch the config, deploy, check accounts and data, and read function logs.
**Claude Code asks your permission before every tool call.** Read each one, especially anything that creates, deploys or changes something.

**What it can and can't do for this project** (checked against the tool list in firebase-tools 15.37):

| Setup step | With the Firebase MCP server | You do it yourself |
|---|---|---|
| Sign in to Firebase | `login` tool | — (or run `npx firebase login` yourself, recommended) |
| Create the project (6.1) | `create_project` | or create it in the console |
| **Blaze plan + budget alert (6.2)** | ❌ no tool | ✅ console (billing needs a card) |
| **Firestore database in `europe-west1` (7.1)** | ⚠️ technically via `init`, but **don't use it**: `init` writes its own `firebase.json` and `firestore.rules` templates | ✅ console (one click; the location is critical) |
| **Email/Password sign-in + disable sign-up (7.2)** | ❌ no tool | ✅ console |
| Register the Android app + `google-services.json` (8.1) | `create_app` (Android, package `app.familyrewards.home`) + `get_sdk_config`; Claude saves the file in the project root | — |
| `.firebaserc` (8.2) | `update_environment` (active project), or Claude copies `.firebaserc.example` | — |
| Check the security rules | `validate_security_rules`, `get_security_rules` | — |
| Deploy rules, indexes, functions (9) | `deploy` (uses the project's `firebase.json`), or Claude runs `npx firebase deploy …` in the terminal | — |
| **Admin login for the setup script (10.2)** | ❌ needs a browser | ✅ `gcloud auth application-default login` (+ `set-quota-project`) |
| Create the family accounts (10.3) | not an MCP tool: Claude runs `npm.cmd run bootstrap -- --project <id>` in the terminal | — (you fill in `family.local.json`) |
| Check the accounts and their roles | `get_users` (shows the custom claims) | — |
| Look at data / function logs while testing | `query_collection`; `list_functions`, `get_logs` | — |
| EAS login, `GOOGLE_SERVICES_JSON` upload, APK build (12) | not Firebase; Claude can run `eas` commands | ✅ Expo sign-in and the environment variable on expo.dev |

### 5A.1 Connect the Firebase MCP server to Claude Code (once)

Do Parts 1–3 first. Then, in PowerShell:

```powershell
cd C:\dev\family-rewards-app\functions
npx firebase login                                   # browser opens; use the Google account for the Firebase project
cd C:\dev\family-rewards-app
claude mcp add firebase --scope local -- cmd /c npx --prefix C:\dev\family-rewards-app\functions firebase mcp --dir C:\dev\family-rewards-app --only core,firestore,auth,functions
claude mcp list                                      # should list "firebase"
```

- `cmd /c` is needed on Windows so Claude Code can start `npx`.
- `--prefix …\functions` uses the Firebase CLI version this project was tested with. Alternative, the newest version:
  `claude mcp add firebase --scope local -- cmd /c npx -y firebase-tools@latest mcp --dir C:\dev\family-rewards-app --only core,firestore,auth,functions`
- `--scope local` keeps the setting on this PC for this project only. Nothing goes into git, and no keys are stored in the repository.
- `--only core,firestore,auth,functions` hides tools this project doesn't use.
- Start Claude Code with `claude` and type `/mcp`. **firebase** should show as connected.
- To remove it later: `claude mcp remove firebase`.

### 5A.2 Ask Claude Code to guide the setup

A good message to start with:

> Use the Firebase MCP server to set up Firebase for this project, following SETUP_GUIDE.md Parts 6–10 and the table in Part 5A.
> Go one step at a time and ask me before every action that creates, deploys or changes anything.
> Don't run the MCP `init` tool, and don't change firebase.json, firestore.rules, any app code or any test.
> Save google-services.json and .firebaserc only in the project root (they're gitignored) and never commit them. Never create service-account keys.
> Tell me exactly which steps I must do myself in the console (Blaze and budget, Firestore in europe-west1, Email/Password, disable sign-up, gcloud login), and wait until I confirm each one.
> After deploying and running the bootstrap, use get_users to check that the four accounts have the right roles.

Afterwards, continue with Part 11 (Android settings) and Part 12 (APK). Parts 6–10 below remain the reference: do by hand anything the MCP server can't do.

---

## Part 6 — Create the Firebase project

Use a Google account that the parents control, in a desktop browser: <https://console.firebase.google.com>.

### 6.1 Create the project
1. **Create a project** (or "Add project").
2. Name it, for example `family-rewards`. Note the **Project ID** shown under the name, for example `family-rewards-1a2b3`. You'll need it many times.
3. **Google Analytics:** turn it **off**. It isn't needed.
4. Wait until it says the project is ready, then **Continue**.

### 6.2 Switch to Blaze and set a budget
1. In the left menu, at the bottom, click the plan name (**Spark**), then **Upgrade** → **Blaze** → create or select a billing account → add a card.
2. Open <https://console.cloud.google.com/billing> → your billing account → **Budgets & alerts** → **Create budget**.
3. Scope: this project. Amount: for example **$5**. Alerts at 50%, 90% and 100%, by email → **Finish**.

---

## Part 7 — Enable the Firebase services

### 7.1 Firestore database (exact settings matter)
1. **Build → Firestore Database → Create database**.
2. **Edition: Standard.** **Database ID: keep `(default)`.**
3. **Location: `europe-west1 (Belgium)`.** ⚠️ It must be exactly this. The Cloud Functions run in `europe-west1`, and Firestore triggers
   require the database and functions to be in the same region. The location can't be changed later.
4. Security rules: choose **production mode**. The project's real rules replace them in Part 9.

### 7.2 Authentication (email and password)
1. **Build → Authentication → Get started**.
2. **Sign-in method → Email/Password → Enable** (only the first switch, not "Email link") → **Save**.
3. **Settings → User actions → untick "Enable create (sign-up)" → Save.** This stops strangers from creating accounts in your project.
   - If the console asks to upgrade to *Firebase Authentication with Identity Platform* first, you may accept. It's free for a family-sized number of users.
   - Even without this switch, the security rules give **nothing** to an account the setup script didn't create. The switch is an extra layer.

### 7.3 Not needed
Cloud Messaging (push), Storage, Hosting, Realtime Database, App Check, Analytics and Crashlytics aren't used. Don't enable them.

---

## Part 8 — Configuration files (what goes where)

These files are **gitignored**, so they never go to GitHub. Never commit them, and never create service-account keys.

| File | Where it comes from | Where it goes |
|---|---|---|
| `google-services.json` | Firebase console (8.1) | `C:\dev\family-rewards-app\google-services.json` on your PC, **and** uploaded to EAS (Part 12) |
| `.firebaserc` | copy of `.firebaserc.example` (8.2) | `C:\dev\family-rewards-app\.firebaserc` |
| `family.local.json` | copy of `functions\scripts\family.example.json` (Part 10) | `C:\dev\family-rewards-app\functions\scripts\family.local.json` |

### 8.1 Register the Android app and download `google-services.json`
1. Firebase console → ⚙️ **Project settings → General → Your apps → Add app → Android** (the robot icon).
2. **Android package name:** `app.familyrewards.home`. This must match exactly; it's set in `app.config.ts`.
3. App nickname: optional. **Debug signing certificate SHA-1: leave empty** (email/password sign-in doesn't need it).
4. **Register app → Download `google-services.json`.** Skip the remaining "add SDK" steps; they're already in the code.
5. Move it into the project:
   ```powershell
   Move-Item $HOME\Downloads\google-services.json C:\dev\family-rewards-app\google-services.json
   ```
   It contains project identifiers, not passwords. It's still kept out of git, because it belongs to your project.

### 8.2 Point the Firebase CLI at your project
```powershell
cd C:\dev\family-rewards-app
Copy-Item .firebaserc.example .firebaserc
notepad .firebaserc
```
Replace `your-firebase-project-id` with your Project ID and save.

---

## Part 9 — Deploy security rules, indexes and Cloud Functions

The Firebase CLI is already installed inside `functions\node_modules`. Run it from the `functions` folder; it finds `firebase.json` one level up.

```powershell
cd C:\dev\family-rewards-app\functions
npx firebase login                     # browser opens; use the project's Google account
npx firebase use                       # must print your Project ID
npm test                               # optional but recommended: 265 passed
npx firebase deploy --only firestore:rules,firestore:indexes,functions
cd ..
```

What happens and what to answer:
- The first deploy **enables Google Cloud APIs** (Cloud Functions, Cloud Build, Artifact Registry, Eventarc, Cloud Run…). If asked, answer **Yes**. It takes **5–15 minutes**.
- If asked about an **Artifact Registry clean-up policy**, accept the suggested default. It deletes old function images so storage stays free.
- **Twelve functions** are deployed in `europe-west1`: `onHeartWritten`, `onSadEventWritten`, `onConsequenceWritten`, `onMoneyEntryWritten`, `onPayoutWritten`
  (old weekly payments only), the instant allowance credit (D99) **`onTaskDoneWritten`** and **`onExcusedDayWritten`**, the scheduled **`nightlyAllowanceCheck`**
  (every night 00:05 Israel time: fixes the day's split, re-checks the last two weeks) and **`fridayLock`** (Friday 06:00: locks the week that ended; no payment),
  and, for the parents' to-do list and one-time tasks, **`onParentTaskWritten`**, **`onOneTimeTaskWritten`** and **`sendParentTaskReminder`** (§15.4, §15.6).
  - The two scheduled functions use **Cloud Scheduler**; if the deploy asks to enable the Cloud Scheduler API, answer **Yes**. Two jobs; within the free tier.
  - A **new family** also runs the migration once after its first deploy and bootstrap (§15.8 steps 3–4) to switch the children to instant credit.
  - `sendParentTaskReminder` uses **Cloud Tasks**; if the deploy asks to enable the Cloud Tasks API, answer **Yes**. The deploy also creates its queue. Free at family scale.
- **If the first deploy fails** with an Eventarc, "permission denied" or "service agent" error, wait **5–10 minutes** and run the same deploy command again.
  This is normal for brand-new projects.
- **Indexes** keep building for a few minutes after the deploy. Firebase console → Firestore → **Indexes**: wait until all show "Enabled".

Check: Firebase console → **Functions** lists the eight functions; Firestore → **Rules** shows the project's rules (not the default ones).

---

## Part 10 — Create the family accounts (and the first tasks)

### 10.1 Fill in the family file
```powershell
cd C:\dev\family-rewards-app\functions
Copy-Item scripts\family.example.json scripts\family.local.json
notepad scripts\family.local.json
```
- `familyId`: keep `our-family` (lowercase letters, digits, dashes).
- `parents`: **your real email addresses**. `displayName` is what the app shows, for example `אמא` / `אבא` (Mom / Dad).
  - Keep `"superAdmin": true` on **Mom** only: it lets her manage Dad's to-do list (D88). At most one parent may have it.
- `children`: keep the IDs `arbel` and `naomi`.
  - Tablet emails can be invented but must look like emails, for example `arbel.tablet@<your-domain>`. They never receive mail.
  - Every email must be different.
- `tasks`: the **first** tasks, created only once.
  - The template has Arbel's dishwasher task and playroom task (reminder 19:30), and Naomi's two tasks, living room and bedroom (reminder 19:30 each), all Sunday–Thursday.
  - They're created only for a child who has **no** tasks yet. Afterwards you manage chores **in the app** ("ניהול משימות הבית" on the parent home). Re-running the script never changes, re-adds or duplicates chores.

### 10.2 Give the script admin access (no key files)
```powershell
gcloud auth application-default login                       # browser opens; same Google account
gcloud auth application-default set-quota-project YOUR-PROJECT-ID
```
This stores a temporary login for your user on your PC only. Don't download service-account keys.

### 10.3 Run it
```powershell
npm.cmd run bootstrap -- --project YOUR-PROJECT-ID
```
Use `npm.cmd` here, not `npm`: in PowerShell, `npm` drops the `--`, and the script then stops with "pass --project".
It creates the 4 accounts, gives each its role (parent, or child with her ID), writes the family settings (20 hearts, 20 ₪ a week)
and the first tasks, and **prints each new password once**.

- **Save the passwords in a password manager now.**
- Running it again is safe: it never changes balances, tasks or existing passwords.
- New password for one account: `npm.cmd run bootstrap -- --project YOUR-PROJECT-ID --reset-password the@email`.
- Check: Authentication → Users lists 4 users; Firestore → `families/our-family` has `children`, `members`, `settings`, `summaries`, `tasks`.

---

## Part 11 — Notifications and Android settings (what's needed and why)

- **No Firebase notification setup is needed.** The 19:30-style task reminders are **local notifications** that each child's tablet schedules for itself.
  - They cover the next 4 weeks: Sunday–Thursday only, at each task's reminder time, never on Friday, Saturday or excused days.
  - They work without internet.
- **The only push notification is Dad's to-do reminder** (D89): 30 minutes before a task with a date and time, sent by the server
  through Firebase Cloud Messaging (already on in every Firebase project; nothing to set up). The "tablet-free day is due" alert stays a banner inside the parent app.
- The app declares two Android permissions:
  - **Notifications** (Android 13+), asked the first time a child tablet opens the app;
  - **Alarms & reminders** (exact timing, Android 12+). The tablet opens that settings page once; switch it **on**.
    Without it, reminders still arrive, but possibly a few minutes late.
- On **each tablet**:
  - Settings → Date & time → **automatic**, time zone **Israel**. Reminders and "today" use the tablet's clock.
  - Settings → Apps → Family Rewards → **Notifications: on**, and **Alarms & reminders: allowed**.
  - Settings → Apps → Family Rewards → Battery → **Unrestricted** (wording varies by brand: "No restrictions", "Don't optimise").
    Without it, some tablets delay or drop reminders.
  - **Do Not Disturb** at 19:30 would silence the sound.
  - **Open the app at least once every few weeks** so the next 4 weeks of reminders are scheduled (children usually open it daily).
- On **parent phones**: date and time automatic.
  - **Dad's phone:** when the updated app first opens, allow **notifications**. Settings → Apps → Family Rewards → Notifications → "משימות ההורים" on;
    Battery → **Unrestricted** helps on some brands. Without permission, his tasks still show in the app, just without the alert.
  - Mom's phone also registers for notifications, but only tasks assigned to her would notify her (today all tasks are Dad's).

---

## Part 12 — Build the Android app (APK) with EAS

The app uses native Firebase, so it **can't run in Expo Go**. EAS Build (Expo's cloud builder) produces an `.apk`.

1. Create a free account at <https://expo.dev/signup>.
2. Link the project:
   ```powershell
   cd C:\dev\family-rewards-app
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
   This project's config is code (`app.config.ts`). If `eas init` prints a `projectId` and says it can't write it, ask Claude Code:
   *"Add this EAS projectId to app.config.ts under extra.eas.projectId: …"* and commit that change. A project ID isn't a secret.
3. **Upload `google-services.json` to EAS.** The cloud build doesn't get gitignored files.
   - <https://expo.dev> → your project → **Environment variables → Add variable**.
   - Name `GOOGLE_SERVICES_JSON` · Type **File** · upload `C:\dev\family-rewards-app\google-services.json`.
   - Environments **preview** and **development** · Visibility **Sensitive** (or Secret).
4. Build:
   ```powershell
   npx eas-cli@latest build --profile preview --platform android
   ```
   - "Generate a new Android Keystore?" → **Yes**. EAS keeps it. Future updates must use the same key, so keep building from the same Expo account and project.
   - Free-tier builds can wait in a queue: expect **10–40 minutes**. At the end you get a **link and a QR code** for the `.apk`.

---

## Part 13 — Install on the four devices and sign in

On **each** device (both parent phones, both tablets):
1. Open the build link (or scan the QR code) in **Chrome** and download the `.apk`.
2. Open it. Allow **"Install unknown apps"** for Chrome (or Files) when asked.
3. If **Play Protect** warns that the app is unknown: **More details → Install anyway**. That's expected for an app not on Google Play.
4. Open **Family Rewards** and sign in:

| Device | Sign in with |
|---|---|
| Mom's phone | Mom's email and password |
| Dad's phone | Dad's email and password |
| Arbel's tablet | **Arbel's tablet account** (typed by a parent) |
| Naomi's tablet | **Naomi's tablet account** (typed by a parent) |

5. **On each tablet, right after sign-in:** allow **notifications**. When the **Alarms & reminders** page opens, switch it **on**, then go back.
   Then set Battery → Unrestricted (Part 11).
6. The tablets stay signed in, and the children never need the password.
   To sign a tablet out, long-press the greeting for 3 seconds; on a phone, tap the butterfly in the header.

---

## Part 14 — Real-device test plan (do this before approving Phase 3)

Use both phones and both tablets. Note the **exact text** of anything unexpected, with a screenshot, and give it to Claude Code.

### 14.1 Hearts, sync and offline
1. ☐ Mom taps **❤️** for Naomi. Within seconds, Naomi's tablet fills a heart (pop animation) and Dad's phone shows "1 מתוך 20" ("1 of 20") and "Last ❤️: Mom".
2. ☐ **Add note** in the bar → the note appears on Naomi's tablet. **Undo** → the heart disappears everywhere and History shows it as removed.
3. ☐ Double-tap ❤️ quickly → only one heart. Both parents tap at the same moment → both count.
4. ☐ **Offline:** airplane mode on Mom's phone → award a heart, mark a task, record a purchase. They show "waiting to sync" or "processing". Airplane mode off → everything syncs, and the balance updates.
5. ☐ Award hearts up to 20 → celebration on the tablet, progress back to 0, family-choice banner on both phones.

### 14.2 Security (children can't see or change what they shouldn't)
6. ☐ Arbel's tablet never shows Naomi's hearts, tasks or money, and the reverse.
7. ☐ Add a warning (אזהרה) for Naomi with a reason → on both phones (card, calendar, History with the reason). **Naomi's** tablet shows only "1 מתוך 3 אזהרות" — **never the reason**; **Arbel's** tablet shows nothing of it. No notification on either tablet.
8. ☐ Tablets have no buttons to award, mark, pay or edit anything. **Only parents mark chores**, so check this on **each** tablet:
   - **Home tab** → "המשימות שלי היום" ("my tasks today"): tap each chore, including a long press. Nothing changes; it still reads "בוצע! 🌟" ("done!") or "עוד לא" ("not yet").
   - **שבוע (Week) tab** → open today and a past weekday: tap each chore. Nothing changes, and there's no "excuse this day" link.
   - On a parent phone, the same chores still show the status the parent set. Then a parent taps a chore to undo it (**לא בוצע**, not done) → the tablet follows within seconds. The tablet can't tick it back.
   - **הכסף שלי (My money) tab**: no "הוספת כסף" or "הורדת כסף" buttons. The garden has no way to add a flower or heart; tapping flowers, butterflies and extras only plays animations, and the "X of 20" sign doesn't change.
9. ☐ *(Optional, deeper check)* Firebase console → Firestore → **Rules → Rules Playground**. For each check, turn **Authenticated** on, provider "custom", with token claims `{"familyId":"our-family","role":"child","childId":"naomi"}`. Every result must be **denied**:
   - a **get** of a `families/our-family/sadEvents/…` document;
   - a **get** of `families/our-family/summaries/arbel` (her sister's);
   - a **create** of `families/our-family/taskDone/naomi_<a recent Sunday–Thursday date>_<Naomi's task ID>`, with the fields `childId: "naomi"`, `date`, `taskId`, `done: true`, `updatedBy: "<any id>"`, `updatedAt: <timestamp>`: a child marking her own chore done;
   - an **update** of an existing `taskDone` document of Naomi's (copy its ID from the Data tab) setting `done: false`: a child undoing a confirmation;
   - a **create** of `families/our-family/hearts/test-heart-0001` with `childId: "naomi"`: a child giving herself a heart.

   Control: switch the claims to a parent (`{"familyId":"our-family","role":"parent"}`) and repeat the `taskDone` **create**. It should be **allowed**, which shows that only the child role is refused, not the document itself. Playground simulations write nothing.

### 14.3 Tasks, calendar and excused days
10. ☐ **Sunday–Thursday:** today's tasks appear on each parent card. Tap → **בוצע** (done) with a bouncing check; the tablet's home tab shows "בוצע! 🌟" ("done!"). Tap again → **לא בוצע** (not done).
11. ☐ **Friday and Saturday:** the card and the tablet say "סוף שבוע – אין משימות היום 🌸" ("weekend – no tasks today").
12. ☐ Child → **שבוע** (Week): move between weeks, open a past weekday, change a task, see that day's hearts and notes.
13. ☐ **Excuse one day:** "פטור ליום הזה" (excuse this day) → lavender flower; tap again to cancel.
14. ☐ **Excuse a range for both girls:** "פטור לכמה ימים…" (excuse several days) → **שתי הבנות** (both girls) → pick an end date → **Save**. Both children's calendars show lavender flowers on the weekdays in the range.

### 14.4 Chore management (no rebuild needed)
15. ☐ Parent home → **ניהול משימות הבית** (manage household chores) → both girls' chores are listed; Naomi has **two**: "לסדר את הסלון" and "לסדר את חדר השינה", each with its own checkbox on the card and the tablet.
16. ☐ Tap a chore → change the **name** or **reminder time** → Save. The new name shows immediately on the phone, the other phone and the tablet.
17. ☐ Change the chore's **weekdays** → Save. The list shows "מתחילה ב-…" ("starts on …") tomorrow. Today, past days and any paid week are unchanged.
18. ☐ **Add a chore** → it shows "starts tomorrow"; today's earnings don't change. *(Reminder check: set its reminder a few minutes after a time tomorrow and keep the tablet's app open for a moment that day.)*
19. ☐ **Move** a chore to the other girl ("של מי המשימה?") → from tomorrow it's on her list; today it stays where it was.
20. ☐ **Delete** a chore (also a default one) → it **stays today** (with today's tick) and disappears **from tomorrow**, on all devices (D94). A chore that hadn't started yet disappears at once. Open an earlier day in the calendar: it's still there with its checkmark, and the week's earnings for earlier days are unchanged.
21. ☐ On a tablet, there is no way to edit or tick chores (read-only).
21a. ☐ **Replace** a chore: open it → "החלפה במשימה אחרת" → type the new name → Save. Today the old one is still there; from tomorrow the new one, with the same 4 ₪ split.
21a2. ☐ **Which APK:** the bottom of the parent home screen shows "גרסה 0.2.0 · <code>". If it doesn't, the phone still runs an older APK.
21b. ☐ **One-time task (D94):** on a child's card tap **"+ משימה"** → "משימה חד-פעמית" is selected and **היום** (today) is highlighted → type a name → Save. It appears **at once** on this phone, within seconds on the other phone and on her tablet, labelled "חד-פעמית" with **no ₪**; today's "X מתוך 4 ₪" doesn't change.
21c. ☐ Add one with a **reminder** 5 minutes from now and close the app on the tablet → the tablet shows "הגיע הזמן! 🦋" with the task name. Leave it not done: the next day it shows again with "מ-<date>", and the reminder comes again at the same time.
21d. ☐ Tick it on a parent card → done on all devices, no more reminders. **Remove** another one that isn't done ("עריכה" → "הסרת המשימה") → it disappears everywhere. On Friday, a one-time task still shows (chores don't).
22. ☐ **Warm home (D98):** cream background; each girl's card in her colours with "14/20", "N תזכורות" only when she has reminders, one strip "יתרה | השבוע", "היום" (since D99 without a daily amount), coloured task rows (mint when done), the big heart and reminder buttons. Tap today's date → the weekly board with both girls.
23. ☐ **Dad's planner:** "המשימות שלי" → "לכל המשימות". Add a task for tomorrow with "יום לפני" → the editor says when the push comes; it arrives about a day before saying "מחר ב-…". Pick a date next month with "אחר". Tick, open "הושלמו", reopen.
24. ☐ **A task from Mom on Dad's phone:** open it → "רק אמא יכולה לשנות או למחוק", no editor; choose "10 דק׳" → the push comes 10 minutes before, not 30. Choose "בלי" on another → no push.
25. ☐ **Mom's planner:** "שלי" / "של אבא"; she edits and deletes Dad's tasks and adds tasks for him as before; Dad's own tasks show "מאבא".

### 14.5 Pocket money (instant credit since D99)
22. ☐ Money tab: **"+ הוספת כסף"** 100 with "מתנה מסבא וסבתא", then **"− הורדת כסף"** 50 with "קניית צעצוע" → the balance goes up by 100 and down by 50 on both phones and on the tablet's **הכסף שלי** (My money). The history shows "+100 ₪ מתנה מסבא וסבתא · הוספה" and "−50 ₪ קניית צעצוע · הורדה" on the phones and the tablet.
22a. ☐ Try to save without a description, or with only spaces → "נא לכתוב תיאור קצר", nothing is saved. An amount above 1,000 ₪ (for example 2,500) is accepted; above 10,000 ₪ is refused.
23. ☐ A deduction bigger than the balance → the sheet says "אין מספיק כסף ביתרה" and saves nothing. If two phones deduct at the same moment and together go below zero, the server keeps the later entry but marks it **"נדחה – אין מספיק כסף"** (rejected: not enough money); the balance doesn't change, and the tablet doesn't show it.
24. ☐ **Instant credit (D99):** each chore shows its value (Naomi with two chores: 2 ₪ each). Note the balance ("יש לך"), then tick one of Naomi's chores → within a few seconds her tablet shows the chore green with "+2 ₪", the **balance goes up by 2 ₪** on the Garden tab and on **הכסף שלי**, and "הרווחת השבוע" goes up by 2 ₪; the same on both phones. There is **no** "הרווחת היום … מתוך 4 ₪" line or bar any more (tablet Garden and Week tabs, parents' Week screen), and no "X מתוך 4 ₪" next to "היום" on the parent home card.
24a. ☐ The history (phones and tablet) shows one line per tick: the chore's name, "משימה שבוצעה · עבור יום … dd.mm", "+2 ₪". Tick the second chore → another "+2 ₪" (4 ₪ for the day).
24b. ☐ **Untick** a chore → the balance goes down by its value and the history shows "ביטול סימון של משימה" "−2 ₪". Tick it again → "+2 ₪" once. Tapping quickly on/off several times always ends at the right balance.
24c. ☐ **Excuse** a day with one of two chores done → one line "יום פטור" "+2 ₪" (the day is worth 4 ₪). Un-excuse it → "ביטול יום פטור" "−2 ₪". Excuse a day next week → nothing yet; on that morning the balance goes up by 4 ₪ (after 00:05).
24d. ☐ Add a third chore for one girl → it starts **tomorrow**; today's chores keep their values. From tomorrow: 1.34 / 1.33 / 1.33 ₪, and all three done = exactly 4 ₪.
25. ☐ **Friday morning (after 06:00):** **nothing is added** (the money is already in the balance); "this week" starts again at 0; the history has **no** new "תשלום שבועי" line.
26. ☐ After Friday 06:00, try to change a chore in the week that ended → "השבוע הזה כבר נסגר ביום שישי, ולכן נעול" (locked).
27. ☐ A fully excused week → 4 ₪ a day, 20 ₪ for the week, each day credited on that day.
28. ☐ *(Only if a tick seems not to be credited after a minute)* check the next morning (the 00:05 check credits anything missed) and tell Claude Code; Firebase console → Functions → `onTaskDoneWritten` / `nightlyAllowanceCheck` → Logs.
28a. ☐ *(Optional)* a reversal after the money was spent can make the balance negative ("−1 ₪"); a purchase is then refused until it's positive again.

### 14.6 Behaviour reminders, putting it right, and the tablet-free day
28a. ☐ **Reason required:** tap **תזכורת** → a sheet "תזכורת ל…" opens with **"סיבת התזכורת *"** and four quick picks. "לתת תזכורת" stays grey while the field is empty or only spaces. Tap a quick pick → it fills the field (you can still edit it) → confirm. History → תזכורות shows it in a box "סיבת התזכורת". "ביטול" records nothing. Older reminders show "לא נרשמה סיבה (תזכורת ישנה)" and can still be put right or removed.
29. ☐ Tap **תזכורת** for one girl (and give a reason) → within a few seconds her tablet's "תמיד אפשר לתקן 🌱" section (with "כל יום הוא הזדמנות חדשה לבחור אחרת") shows one filled mark and "1 מתוך 3 תזכורות"; her garden, hearts and money don't change.
29a. ☐ **Resolve:** in History → **תזכורות**, tap **תוקן 🌱** on that reminder (write what she did, or leave it empty) → her tablet shows **"הצלחת לתקן!" / "כל הכבוד על המאמץ!"** and "אין תזכורות כרגע"; History shows "תוקן 🌱 · סומן על ידי …" with your note.
29b. ☐ Two more reminders → still 2 of 3 and **no** tablet-free day (the resolved one doesn't count). A third → all three filled, "יום ללא טאבלט: ההורים יבחרו את היום" on her tablet; both phones show "… הגיעה ל-3 תזכורות השבוע. מגיע יום אחד בלי טאבלט."; the card shows "תזכורות השבוע: 3".
29c. ☐ **Resolve one of those three** → the day **stays**; its card on the phone says "מתוכן תוקנו: 1. אפשר להשאיר את היום או לבטל אותו."; her tablet shows 2 marks, the praise box and the day.
30. ☐ Pick a day in the banner → her tablet shows "יום ללא טאבלט: יום … dd.mm". On that day "התקיים ✓" appears on the phone → tap → the banner and the line on her tablet disappear, her marks are **empty** and it says **"התחלה חדשה! הספירה מתחילה מאפס"**. History shows those three as "נמחקה אחרי היום ללא טאבלט". Hearts and money are unchanged.
30a. ☐ Three reminders again → a new day. Tap **ביטול היום** in the banner and confirm → the day disappears, her marks are empty; History shows "בוטל על ידי הורה".
31. ☐ Three reminders again, then in History tap **ניתנה בטעות** on one → the not-yet-completed day disappears automatically (phones and tablet), the tablet shows 2 of 3, and History shows "ניתנה בטעות · הוסרה על ידי …" (faded, different from "תוקן") and the day as "בוטל אוטומטית".
31a. ☐ History → **תזכורות** shows every reminder with date, who, reason and its state, and **ימים ללא טאבלט** with when each was triggered and whether it was chosen, completed or cancelled (by a parent or automatically).
31b. ☐ On Sunday the marks are empty again, but a tablet-free day that wasn't completed yet is still shown.

### 14.7 Reminders
32. ☐ On a Sunday–Thursday at the reminder time, each tablet shows "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋") with the room name and a sound, **even in airplane mode**.
33. ☐ No reminder on **Friday**, **Saturday** or an **excused day**.

### 14.8 The children's gardens and celebrations
34. ☐ Naomi's tablet shows the **pink-and-purple fairy garden**; Arbel's shows the **yellow-and-red sunny garden**. Parent phones look as before.
35. ☐ Count the flowers with a heart in the middle: the number matches "X מתוך 20" on the sign. Spots without a heart are green buds.
36. ☐ Award a heart while the tablet shows the garden: **one** flower grows and blooms with a sparkle and a bubble with the note; then it stays still. All other flowers never move.
37. ☐ Award a heart while the tablet is closed, then open the app: that flower blooms once. Reopening or switching tabs doesn't replay it.
38. ☐ Two butterflies fly across each garden, sometimes landing on a flower. Tapping one makes it dart away.
38a. ☐ **Naomi's snail:** a small pastel snail with a colourful spiral shell starts beside the pond and crawls slowly between the flowers to the right and back, stopping now and then to move its eye stalks. Tapping it makes it hide in its shell for about three seconds, then it peeks out and carries on. Arbel's ladybug still walks along the bottom of her garden. Both gardens still feel calm.
39. ☐ Tap the extras: Naomi: fairy door, toadstool, pond. Arbel: sun, swing, birdhouse.
40. ☐ At 5, 10 and 15 hearts the extras appear (Naomi: fairy lights, lotus, rainbow · Arbel: flags, bees, kite).
41. ☐ At 20 hearts: the celebration ("וואו, {name}! הגינה … שלך פרחה!") appears **once**, then the garden starts again with buds.
42. ☐ The screen feels calm, nothing stutters, and text is easy to read. *(Optional)* With Settings → Accessibility → **Remove animations** on, the garden is still.

### 14.9 Parents' to-do list and the 30-minute notifications (D88–D90, D92)
43. ☐ **Dad's phone:** the home screen shows **"המשימות שלי"** after the banners. **Mom's phone:** it shows **"המשימות שלי"** (her own) after the banners and **"המשימות של אבא"** above "ניהול משימות הבית". Tablets show nothing new.
44. ☐ **Mom** adds a task for Dad **without a date** ("בלי תאריך") → it appears on both phones within seconds, marked "מאמא". No notification ever.
45. ☐ **Mom** adds a task **dated today, 40 minutes from now** → the row says "התראה 30 דק׳ לפני". About 10 minutes later, **with the app closed** on Dad's phone, the notification "תזכורת: בעוד 30 דקות — …" arrives. Mom's phone gets nothing.
46. ☐ A task **15 minutes from now** → Dad's notification arrives **at once**, saying about 15 minutes.
47. ☐ **Move** a task's time (Mom edits it) → only the new time notifies. **Tick** or **delete** a task before its alert → no notification comes.
48. ☐ After its time, an open task turns pink with **"באיחור"** and **stays** in the list.
49. ☐ **Dad** ticks a task → it moves to **"הושלמו (N)"** with "סומן על ידי אבא"; "החזרה לפתוחות" brings it back. Mom can tick and untick too.
50. ☐ **Dad** adds his own task → he sees "עריכה" on it and can edit and delete it. On tasks **from Mom** he has **no** "עריכה". Mom can edit and delete both kinds.
51. ☐ Sign out on Dad's phone, then add a dated task → no notification reaches that phone. Sign in again → new tasks notify again.
52. ☐ **Mom's own tasks (D92):** in **her** "המשימות שלי", Mom adds a task **dated today, 40 minutes from now** → the editor says "התראה תישלח לטלפון שלך"; about 10 minutes later, **with the app closed** on her phone, "תזכורת: בעוד 30 דקות — …" arrives on **Mom's** phone, and **Dad's phone gets nothing**.
53. ☐ Mom adds one **without a date** (no notification), edits it, ticks it → it moves to her "הושלמו (N)" with "סומן על ידי אמא"; "החזרה לפתוחות" brings it back. Dad's home screen never shows Mom's list.

**Reset test data before real use** (optional): Firebase console → Firestore → `families/our-family` → delete the documents in
`hearts`, `sadEvents`, `familyChoices`, `taskDone`, `excusedDays`, `moneyEntries`, `weeklyPayouts`, `sadWeeks`, `consequences`, `parentTasks`.
Then edit `summaries/arbel` and `summaries/naomi`: set every number to `0` and `paidThrough` to an empty text. Keep `tasks`.
(This is the only time deleting by hand is appropriate.)

---

## Part 15 — Updating the app later

- **App change:** build again (Part 12, step 4) and install the new `.apk` over the old one. The data stays in the cloud, and nobody signs in again.
- **Rules or functions change:** deploy again (Part 9).
- **Chores, reminder times, excused days:** change them in the app. No rebuild.
- *(Optional)* live development: build once with `--profile development`, install it on one device, then run `npx expo start --dev-client` on the PC (same Wi-Fi).

### 15.1 Update of 7 December 2026 (daily 4 ₪, automatic Friday transfer, chore management, Naomi's two chores, snail)

This update changes the **security rules**, the **functions** (a new scheduled one) and the **app**. Do these steps in order, on a weekday evening
or any day except Friday morning:

1. **Get the code and test it**
   ```powershell
   cd C:\dev\family-rewards-app
   git pull
   npm ci
   cd functions
   npm ci
   npm test                               # expect: 265 passed
   ```
2. **Deploy rules and functions** (still in `functions`):
   ```powershell
   npx firebase deploy --only firestore:rules,firestore:indexes,functions
   ```
   (`firestore:indexes` adds one small index for the behaviour reminders, §15.2.)
   Answer **Yes** if asked to enable the Cloud Scheduler API. Check Firebase console → **Functions**: six functions, including `fridayPayouts` and `onConsequenceWritten`.
3. **Split Naomi's chore** (needs the admin login from §10.2; it's still valid if you ran the bootstrap on this PC):
   ```powershell
   npm.cmd run split-naomi-chore -- --project YOUR-PROJECT-ID --family our-family            # dry run: shows what it will do
   npm.cmd run split-naomi-chore -- --project YOUR-PROJECT-ID --family our-family --apply    # does it
   cd ..
   ```
   - The old combined chore still counts **today** (its checkmark stays); the two new chores start **tomorrow** with the same weekdays and 19:30 reminder.
   - Running it again is safe ("Already split").
   - If it says the chore wasn't found, it lists Naomi's chores; run it again with `--task <id>` for the combined one.
   - *Alternative without the script:* in the new app, add the two chores and delete the combined one ("ניהול משימות הבית").
4. **Build and install the new APK** (Part 12, step 4), and install it over the old one on all four devices. Nobody signs in again.
   This APK also brings the children's gardens (the first APK was built before them).
5. **Check:** SETUP_GUIDE §14.4, §14.5 and Naomi's snail in §14.8. **The first automatic transfer is the next Friday at 06:00:** that
   morning, check both girls' balances and histories (item 25).

Your money history is kept. Weeks paid before this update show "X/Y tasks" in the history; new weeks show "X/5 days".

### 15.2 Behaviour warnings (7 December 2026)

What changes: 😢 is now called **אזהרה** (warning) with a calm mark; each girl sees her own **"התנהגות השבוע"** on her tablet;
parents get a warning and tablet-free-day history per child. The counting rules didn't change, and nothing about hearts,
gardens, chores or money changed.

- **If you haven't done §15.1 yet:** just do §15.1. It already deploys the rules and the new index and builds the APK with this included.
- **If you already did §15.1:** `git pull`, `npm ci`, then in `functions`: `npm ci`, `npm test` (expect 265 passed),
  `npx firebase deploy --only firestore:rules,firestore:indexes,functions`, and build and install a new APK (Part 12, step 4).
  No migration is needed. (Since §15.3 a functions deploy is needed as well.)
- **Order:** deploy the rules **before** installing the new APK. The new app on a tablet with the old rules would show
  "no warnings" (it isn't allowed to read them yet).
- Check with §14.2 item 7 and §14.6.

### 15.3 Putting it right (8 December 2026)

What changes: "אזהרה" becomes **"תזכורת"** (reminder) everywhere; the tablet heading is **"תמיד אפשר לתקן 🌱"**; parents can
mark a reminder **"תוקן 🌱"** when a girl corrects her behaviour (it stops counting, and she sees "הצלחת לתקן!"); "given by
mistake" is separate; after a tablet-free day the count starts from zero; parents can cancel a triggered day. Nothing about
hearts, gardens, chores or money changed. **This update adds a server function, so functions must be deployed too.**

- **If you haven't done §15.1 yet:** just do §15.1. It deploys everything and builds the APK with this included.
- **If you already did §15.1:** `git pull`, `npm ci`, then in `functions`: `npm ci`, `npm test` (expect **265 passed**),
  `npx firebase deploy --only firestore:rules,firestore:indexes,functions`, and build and install a new APK (Part 12, step 4).
  No migration: tablet-free days created earlier are linked to their reminders automatically the next time anything changes
  for that child that week.
- **Order:** deploy the rules and functions **before** installing the new APK. With the old rules, "תוקן 🌱" and "ביטול היום"
  would be refused (the app only logs it).
- Check with §14.6.

### 15.4 Reminder reason and the parents' to-do list (8 December 2026; Mom's own list 13 December) — ✅ approved by the family (13 December), ready to deploy

What changes: every new **תזכורת** needs a reason (D87); a to-do list for the parents with **Mom as Super Admin** and a
**push notification on Dad's phone 30 minutes before** a dated task (D88–D90). The rules, the functions **and** the app change.
Nothing about hearts, gardens, chores, money or the children's reminders changes.

1. **Get the code and test it**
   ```powershell
   cd C:\dev\family-rewards-app
   git pull
   npm ci
   npm test                               # app: expect 59 passed
   cd functions
   npm ci
   npm test                               # expect: 265 passed
   ```
2. **Make Mom the Super Admin.** In `functions\scripts\family.local.json` add `"superAdmin": true` to Mom's line (see `family.example.json`), then
   re-run the setup script (§10.2–10.3; it never touches balances, tasks or passwords):
   ```powershell
   npm.cmd run bootstrap -- --project YOUR-PROJECT-ID
   ```
3. **Deploy rules and functions** (still in `functions`):
   ```powershell
   npx firebase deploy --only firestore:rules,firestore:indexes,functions
   ```
   - Answer **Yes** if asked to enable the **Cloud Tasks API**. Check Firebase console → **Functions**: eight functions, including `onParentTaskWritten` and `sendParentTaskReminder`.
   - If a deploy asks about functions "with a failure policy", answer **Yes** (they retry on purpose).
4. **Build and install the new APK** (Part 12, step 4) on **both parent phones** (and the tablets, to keep one version everywhere).
   *A phone updated a few days later is safe (D93):* the old app can't corrupt data, but on it a 😢 without a reason or a bonus without a description is refused, so give reminders from an updated phone and always type a description.
   **Do steps 3 and 4 on the same day:** the new rules refuse a reminder without a reason, so the **old** app could no longer give reminders.
   Hearts and everything else keep working on the old app.
5. **Sign out and in on both parent phones** (Mom's phone needs her new Super Admin permission; both phones then register for notifications).
   **Mom and Dad: allow notifications** when asked (Mom gets reminders for her own tasks, D92).
6. **Check** with §14.6 item 28a and §14.9.

**If Dad's notification never arrives:**
- Dad's phone: notifications allowed, the app signed in after the update, and Battery → Unrestricted.
- Firebase console → Functions → `sendParentTaskReminder` → **Logs**: `result: "sent"` means FCM delivered it to Google; `no-device` means Dad's phone
  never registered (sign out and in again, allow notifications).
- If the logs of `onParentTaskWritten` show **PERMISSION_DENIED** for Cloud Tasks: in the Google Cloud console → IAM, give the service account
  named "Default compute service account" the roles **Cloud Tasks Enqueuer** and **Service Account User**, then save the task again.
  (Usually not needed: that account normally has these permissions already.)

### 15.5 Adding or deducting money by hand (13 December 2026)

What changes: the money tab has **"+ הוספת כסף"** and **"− הורדת כסף"** instead of purchase / bonus / correction; every entry needs a
description; up to 10,000 ₪ per entry (D91). The **rules and the app** change; the functions don't.

- **It travels with whatever you deploy next:** §15.1 (or §15.3/§15.4) deploys these rules too, and the next APK includes the new sheet.
- **On its own:** `git pull`, `npm ci`, `npm test` (app: expect 59 passed), then in `functions`: `npm ci`, `npm test` (expect **265 passed**),
  `npx firebase deploy --only firestore:rules`, and build and install a new APK on the parent phones (Part 12, step 4).
- **Do the deploy and the new APK on the same day:** the new rules refuse an addition without a description, so on the **old** app
  a bonus with an empty reason would be refused (the app only logs it). Until the new APK is installed, always type a reason.
- Check with §14.5 items 22–23.

### 15.6 One-time tasks and recurring-chore changes (13 December 2026, D94, D95)

What changes: one-time tasks (unpaid, carried forward, daily push reminder on the tablet), "replace" for chores, and removing a chore takes effect tomorrow.
The **rules, functions and app** change. No migration.

1. `git pull`, `npm ci`, `npm test` (app: expect 59 passed); in `functions`: `npm ci`, `npm test` (expect **265 passed**).
2. In `functions`: `npx firebase deploy --only firestore:rules,functions` (adds `onOneTimeTaskWritten`; the existing sender handles both kinds).
3. Build and install the new APK (Part 12, step 4) on **all four devices**. The tablets register for push the first time the new app opens (allow notifications if asked).
4. Check with §14.4 items 20–21d.

*Old apps meanwhile (D93):* they never see one-time tasks; an old tablet gets no one-time reminders until updated. An old parent app's "delete" still ends a chore today-minus-one (as before); the new app keeps today.

### 15.7 Warm parent cards and the parents' planner (14 December 2026, D98)

What changes: the parent home screen is warm again (cream background, rounded cards, each girl's colours and flowers, coloured task rows, big heart button; no progress bars), today's date opens a weekly board, and both parents get a **planner** with a reminder choice per task (none, at the time, 10 / 30 / 60 minutes, or a day before) and any date. Dad chooses his own reminder on tasks Mom gave him.
The **rules, functions and app** change. No migration: existing tasks keep their 30-minute reminder.

1. `git pull`, `npm ci`, `npm test` (app: expect **70 passed**); in `functions`: `npm ci`, `npm test` (expect **282 passed**).
2. In `functions`: `npx firebase deploy --only firestore:rules,functions` (`onParentTaskWritten` and `sendParentTaskReminder` change; nothing new).
3. Build and install the new APK 0.4.0 (Part 12, step 4) on **both parent phones** (the tablets' screens don't change, but installing it there too keeps all devices on one version).
4. Check with §14.4 items 22–25.

*Old apps meanwhile (D93):* an old app shows no reminder choice; tasks it creates or edits keep the choice already stored (or the 30-minute default). Deploy the rules **before** using the new app: until then, saving a task with a reminder choice is refused.

### 15.8 Instant allowance credit (15 December 2026, D99) — ⏳ not deployed yet; do it only after the family has reviewed the result

What changes: a confirmed chore's money goes **into the balance at once** (unticking takes it back), excused days are topped up to 4 ₪ (a future one on its day), every change is a line in the money history, **Friday 06:00 only locks the week** (no payment), and the daily "הרווחת היום" line and bar are gone. The **rules, indexes, functions and app** change, and there is a **one-time migration**.

**Before you start:** if §15.7 (APK 0.4.0) hasn't been deployed yet, you can do both at once: this update contains it. Pick a quiet moment (no ticking during the 10 minutes it takes). Any weekday or Friday works: until the migration, nothing is credited or locked for a child, and the migration pays every missed Friday week.

1. `git pull`, `npm ci`, `npm test` (app: expect **79 passed**); in `functions`: `npm ci`, `npm test` (expect **325 passed**).
2. In `functions`: `npx firebase deploy --only firestore:rules,firestore:indexes,functions`.
   - It **deletes** the old `fridayPayouts` function; answer **Y** when asked "Would you like to proceed with deletion?". New: `onTaskDoneWritten`, `onExcusedDayWritten`, `nightlyAllowanceCheck` (00:05), `fridayLock` (Friday 06:00).
   - The new `dayCredits` index takes a few minutes to build (Firebase console → Firestore → Indexes); nothing breaks meanwhile.
3. **Migration preview** (changes nothing), from `functions`:
   `npm run migrate-instant-credit -- --project <your-project-id>`
   For each girl it prints today's balance, any missed Friday week with its amount, what each open day has earned, the total to credit and the balance after. Check that the numbers match the app (the open week = "הרווחת השבוע" shown today).
4. **Migration:** the same command with `--apply`. It prints the same amounts and "Done". Running it again prints "already on instant credit … Nothing to do" — it can never pay twice.
5. Build APK **0.5.0** (Part 12, step 4) and install it on **all four devices** (tablets too: their screens change).
6. Check with §14.5 items 24–28 (the 42.50 → 46.50 example: two 2 ₪ chores add 4 ₪ at once).

*Old apps meanwhile (D93):* an old tablet still shows the daily line and "יעבור ליתרה ביום שישי" until it's updated, but its balance is already right. An old parent app can tick, untick and excuse as before (credited at once); its "transfer now" button is refused by the rules; a very old app (before 13 Dec) that "deletes" a chore as of yesterday is refused (the new rules keep today).
*If something looks wrong:* don't run anything again; tell Claude Code what the preview or the app shows. The server never credits a day twice, and the 00:05 check repairs any missed tick.

---

## Part 16 — Troubleshooting

| Problem | Fix |
|---|---|
| `npx : running scripts is disabled on this system` | Part 1.1 (`Set-ExecutionPolicy …`), then reopen PowerShell. |
| `node` / `java` / `gcloud` not recognised | Close and reopen PowerShell after installing. |
| `functions` tests: "Could not spawn java" | Install Java 21 (Part 1.2) and reopen PowerShell. |
| Tests: port 8080 already in use | Close other programs using it, or restart the PC. |
| Deploy: "Functions must be in the same region as the database" (or similar) | Firestore was created outside `europe-west1`. Create a new project with the right location (Part 7.1). |
| Deploy: Eventarc / permission / service agent error | Wait 5–10 minutes and deploy again (Part 9). |
| Deploy: "Pass the --force option to deploy functions with a failure policy" | Only when deploying non-interactively (for example by Claude Code). The functions retry on purpose and are idempotent; add `--force`. Run by hand, the CLI asks instead. |
| Firebase CLI: HTTP 401 "invalid authentication credentials" | The saved login expired or belongs to another account: `npx firebase login --reauth` (add `--no-localhost` if no browser opens). |
| `eas login` / `firebase login` hang or fail inside Claude Code's `!` | They need typed input. Run them in a separate PowerShell window. |
| App shows **"החשבון עדיין לא הוגדר"** ("account not set up yet") | The setup script didn't run for that email. Run Part 10, then sign out and in. |
| Sign-in fails | Use the passwords printed by the script, or make a new one with `--reset-password`. |
| Nothing updates / progress never changes | Functions not deployed or failing: Firebase console → Functions → the function → **Logs**. |
| "The query requires an index" | Indexes still building (Part 9). Wait a few minutes. |
| Bootstrap: "quota project" or "permission" error | Run both commands in Part 10.2 with the right Project ID and the project's Google account. |
| EAS build: `google-services.json` missing | Part 12, step 3: the `GOOGLE_SERVICES_JSON` file variable must exist for **preview**. |
| EAS build: "Module was compiled with an incompatible version of Kotlin … expected version is 2.2.0" | Fixed in `app.config.ts` (`kotlinVersion: '2.4.0'` in `expo-build-properties`). If it comes back after an upgrade, match `kotlinVersion` to the version in the error. Read the real error in the build's **Run gradlew** log. |
| No reminders on a tablet | Part 11: notifications on, Alarms & reminders allowed, Battery unrestricted, automatic time zone; open the app once. Not on Friday, Saturday or excused days. |
| Reminders a few minutes late | Allow **Alarms & reminders** for Family Rewards. |
| "לתת תזכורת" stays grey | A reason is required (D87). Type one or tap a quick pick. |
| A reminder can't be saved on an older APK | The new rules need a reason; install the new APK (§15.4). |
| Dad gets no to-do notification | §15.4, "If Dad's notification never arrives". Undated tasks never notify. |
| Mom has no "עריכה" on Dad's tasks / can't add for Dad | `"superAdmin": true` missing for Mom, or she hasn't signed out and in since the setup script ran (§15.4 steps 2 and 5). |
| No weekly-pay banner | It appears from Friday for weeks with scheduled tasks that aren't paid yet. Check the child's tasks (Tasks tab). |
| "השבוע הזה כבר שולם" ("this week was already paid") | That week is paid and locked. Use "+ הוספת כסף" or "− הורדת כסף" in the Money tab. |
| Can't change a task's weekdays for today | By design, weekday changes start tomorrow so the past never changes. |
| APK won't install over an older one | It was signed with a different key. Always build from the same Expo account and project. |

---

## Part 17 — Continue working with Claude Code

Every time you sit down to work:

```powershell
cd C:\dev\family-rewards-app
git fetch origin
git checkout claude/family-rewards-consultation-znixdz
git pull
git branch --show-current          # must print: claude/family-rewards-consultation-znixdz
claude
```

The first time on the PC, a good first message:

> Please read README.md, PRODUCT_SPEC.md, DECISIONS.md, ARCHITECTURE.md, IMPLEMENTATION_STATUS.md and SETUP_GUIDE.md.
> We finished Phases 1 and 2 in previous sessions. Summarise the current state, the next steps and the open questions, then wait for my instructions.
> Don't start Phase 3: we first set up Firebase, install the APK and test Phase 2 on our devices.

For the Firebase setup itself, see Part 5A (Firebase MCP server). While testing on the devices, tell Claude Code the step number from Part 14 and the exact text or a screenshot of anything unexpected.

Claude Code asks before running commands. Read them before approving, especially `firebase deploy`, `eas build` and anything that changes Firebase.

---

## Part 18 — Security checklist

- ☐ `google-services.json`, `.firebaserc`, `functions/scripts/family.local.json`, `*service-account*.json` and `.env` files are **never committed**. They're gitignored; check `git status` before committing.
- ☐ **No service-account keys** were created. The script uses `gcloud auth application-default login`.
- ☐ The four passwords are in a password manager.
- ☐ **Sign-up is disabled** in Authentication (7.2).
- ☐ A **budget alert** exists (6.2).
- ☐ Only the parents' Google accounts have access to the Firebase project (Project settings → **Users and permissions**).
