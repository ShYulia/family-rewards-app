# Setup Guide — Windows PC

This guide takes you from a fresh Windows PC to the app running on the family's four Android devices. It's written for beginners: every command
is shown in full. Commands are for **PowerShell** (Start menu → "Windows PowerShell" or "Terminal").

> ⚠️ **Status (Phases 1 and 2):** the code has been tested locally but **never deployed to Firebase or run on a real device**.
> You'll be the first to do that. If a step behaves differently from what's described here, note the exact error message and give it to Claude Code.

**Time needed:** about 1–2 hours the first time (mostly installing and waiting for builds).

| Part | What | Needed for |
|---|---|---|
| 1–4 | Install tools, get the code, run the tests | Working on the code with Claude Code |
| 5–8 | Firebase project, deploy, family accounts | Running the real app |
| 9–11 | Build the APK, install on devices, test | Using the app at home |
| 12–15 | Updates, troubleshooting, Claude Code, security | Ongoing work |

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
mkdir C:\dev
cd C:\dev
git clone https://github.com/ShYulia/family-rewards-app.git
cd family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
```

If GitHub asks you to sign in, a browser window opens (Git Credential Manager). Sign in with the GitHub account that owns the repository.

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
npm test                # app unit tests — expect 8 passed
npm run lint            # code style check — prints no problems

cd functions
npm run typecheck       # prints nothing when OK
npm test                # downloads the Firestore emulator the first time, then: 105 passed
cd ..
```

- The first `npm test` in `functions` downloads the Firestore emulator (~130 MB).
- **Windows Firewall** may ask whether to allow Java. Allow it on **private networks**.
- The tests use a fake project ID that starts with `demo-`, so they never touch a real Firebase project.

If you get **105 passed**, your PC is ready for development.

---

## Part 5 — Create the Firebase project (in the browser)

Go to <https://console.firebase.google.com> and sign in with a Google account the parents control.

1. **Add project** → name it, for example `family-rewards` → Google Analytics isn't needed (turn it off) → Create.
   Write down the **Project ID**; it's shown under the name and may have a suffix, like `family-rewards-1a2b3`.
2. **Upgrade to Blaze** (bottom-left "Spark" → Upgrade). Cloud Functions need it.
   The family's usage is far inside the free quotas, so expect **$0 a month**. Then add a safety net:
   Google Cloud console → **Billing → Budgets & alerts → Create budget** of, say, $5, with email alerts.
3. **Build → Firestore Database → Create database**:
   - Edition: **Standard**.
   - Location: **`europe-west1` (Belgium)**. It's close to Israel and matches the Cloud Functions region. The location can't be changed later.
   - Start in **production mode**. The project's own rules are deployed in Part 7.
4. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable** (only the first switch) → Save.
5. **Authentication → Settings → User actions → untick "Enable create (sign-up)"** → Save.
   ⚠️ Important: this stops anyone else from creating accounts in your project. The family accounts are created by the setup script in Part 8.
6. **Project settings (⚙️) → General → Your apps → Add app → Android**:
   - Android package name: **`app.familyrewards.home`** (must match exactly).
   - App nickname: optional. SHA-1: leave empty.
   - Register app → **Download `google-services.json`**. Skip the remaining SDK steps; they're already done in the code.

---

## Part 6 — Connect the code to your Firebase project

1. Move the downloaded `google-services.json` into the project folder, for example:

   ```powershell
   Move-Item $HOME\Downloads\google-services.json C:\dev\family-rewards-app\google-services.json
   ```

   It's gitignored, so it won't be committed.

2. Create `.firebaserc` from the template and put your project ID in it:

   ```powershell
   cd C:\dev\family-rewards-app
   Copy-Item .firebaserc.example .firebaserc
   notepad .firebaserc
   ```

   Replace `your-firebase-project-id` with your real Project ID and save. This file is also gitignored.

---

## Part 7 — Deploy the backend (security rules, indexes, Cloud Functions)

The Firebase CLI is already installed inside `functions/node_modules`. Run it from the `functions` folder; it finds `firebase.json` in the parent folder automatically.

```powershell
cd C:\dev\family-rewards-app\functions
npx firebase login
npx firebase use          # should show your project ID
npx firebase deploy --only firestore:rules,firestore:indexes,functions
cd ..
```

What to expect:
- `firebase login` opens a browser. Use the same Google account as the Firebase project.
- The first deploy enables several Google Cloud APIs automatically and takes **5–10 minutes**.
- If asked about an **Artifact Registry clean-up policy**, accept the suggested default (it deletes old build images to avoid storage costs).
- **If the first Functions deploy fails with a permissions or Eventarc error**, wait 5 minutes and run the same deploy command again.
  This is common on brand-new projects while Google sets up permissions.
- Firestore **indexes take a few more minutes to build** after deploying.
  Check under Firestore → Indexes; all three should show "Enabled".

---

## Part 8 — Create the four family accounts

1. Create your private family file from the template:

   ```powershell
   cd C:\dev\family-rewards-app\functions
   Copy-Item scripts\family.example.json scripts\family.local.json
   notepad scripts\family.local.json
   ```

   - `familyId`: keep `our-family` or choose another (lowercase letters, digits, dashes).
   - Parents: put **your real email addresses**. `displayName` is what the app shows, for example `אמא` / `אבא` (Mom / Dad).
   - Children: keep the IDs `arbel` and `naomi`. Tablet emails can be invented, for example `arbel.tablet@<your-domain>`. They never receive mail. Each must be unique.
   - `weeklyMaxIls`: the weekly pocket-money maximum (20).
   - `tasks`: the household tasks. The template already contains Arbel's two tasks and Naomi's one combined task, Sunday–Friday.
     - `"reminder": true` puts the task in the 19:30 tablet reminder.
     - To stop a task later, add `"active": false` and run the script again.
     - To change a task's schedule, add a new task with a new `id`.
   - `family.local.json` is gitignored.

2. Give the script admin access (a browser opens; use the same Google account):

   ```powershell
   gcloud auth application-default login
   gcloud auth application-default set-quota-project YOUR-PROJECT-ID
   ```

3. Run the setup script:

   ```powershell
   npm run bootstrap -- --project YOUR-PROJECT-ID
   ```

4. **Copy the printed passwords into a password manager right away.** They're shown only once.
   - Running the script again is safe: it never changes balances or existing passwords.
     If you ran it before Phase 2, **run it again once**: it adds the tasks, the weekly maximum and the wallet fields.
   - To make a new password for one account: `npm run bootstrap -- --project YOUR-PROJECT-ID --reset-password the@email`.

5. Optional check: in the Firebase console, Authentication → Users should list 4 users, and Firestore should contain `families/our-family/...`.

---

## Part 9 — Build the Android app (APK)

The app uses native Firebase, so it **can't run in Expo Go**. EAS Build (Expo's cloud build service; the free tier is enough) produces an APK file.

1. Create a free account at <https://expo.dev/signup>.
2. Log in and link the project:

   ```powershell
   cd C:\dev\family-rewards-app
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   This project uses `app.config.ts` (code), not `app.json`. If `eas init` says it can't update the config automatically and shows a
   `projectId`, ask Claude Code: _"Add this EAS projectId to app.config.ts under extra.eas.projectId: …"_, then commit it. The project ID isn't a secret.

3. **Upload `google-services.json` to EAS** (the cloud build needs it, and it isn't in git):
   - Open <https://expo.dev> → your project → **Environment variables** → **Add variable**.
   - Name: `GOOGLE_SERVICES_JSON` · Type: **File** · upload `C:\dev\family-rewards-app\google-services.json`.
   - Environments: **preview** and **development** · Visibility: secret or sensitive.

4. Build:

   ```powershell
   npx eas-cli@latest build --profile preview --platform android
   ```

   - When asked to **generate a new Android keystore**, answer **Yes**. EAS stores it safely.
     The same key is needed to install future updates over the existing app, so don't delete it.
   - Builds on the free tier may wait in a queue. Expect **10–40 minutes**.
   - At the end you get a **link and a QR code** to download the `.apk`.

---

## Part 10 — Install on the four devices

On **each** Android device (both phones, both tablets):

1. Open the build link (or scan the QR code) in Chrome and download the APK.
2. Open the downloaded file. Android will ask to allow **"Install unknown apps"** for Chrome (or the Files app). Allow it for this install.
3. If **Google Play Protect** warns that the app is unknown, choose **More details → Install anyway**. The app isn't on the Play Store, so this is expected.
4. Open **Family Rewards** and sign in:
   - **Mom's phone:** Mom's email and password. **Dad's phone:** Dad's.
   - **Arbel's tablet:** a parent signs in with **Arbel's tablet account**. **Naomi's tablet:** with Naomi's.
   - After that, the tablets stay signed in. The children never need the password.
5. On all devices, keep **Settings → Date & time → automatic** turned on, with the **Israel time zone**.
   The app uses the device clock for the day a heart or task belongs to, and for the 19:30 reminders.
6. **On each tablet**, when Android asks whether Family Rewards may send notifications, choose **Allow**.
   This is needed for the 19:30 reminder. If you missed it: Settings → Apps → Family Rewards → Notifications → on.
   Some tablets also need Settings → Battery → Family Rewards → **Unrestricted**, so reminders arrive on time.

---

## Part 11 — Test on real devices (Phase 1 and Phase 2 checklist)

Use a parent phone and a child tablet side by side. Tick each item, and note anything that doesn't behave as described.

1. ☐ The parent phone opens to "שלום, …" ("Hello, …") with two child cards. The tablet opens to "שלום, נעמי" ("Hello, Naomi") or Arbel, with an empty heart garden.
2. ☐ The parent taps **❤️ לב** (Heart) for Naomi. A heart floats up and a bar appears.
   Within a few seconds the card shows **"1 מתוך 20"** ("1 of 20"), and Naomi's tablet fills one heart with a pop.
3. ☐ Tap **הוספת הערה** (Add note) in the bar, type a note, and save. It appears under **לבבות אחרונים** (Recent hearts) on Naomi's tablet.
4. ☐ Tap ❤️ then **ביטול** (Undo). Progress goes back down. In the parent's **היסטוריה** (History) screen, that heart shows as **הוסר** (Removed).
5. ☐ Tap **😢 עצוב** (Sad). It appears only in the parent history tab **עצוב (רק להורים)** (Sad, parents only), never on any tablet.
6. ☐ Double-tap ❤️ quickly. Only **one** heart is recorded.
7. ☐ Both parents tap ❤️ for the same child at the same moment. Both hearts count (progress +2).
8. ☐ Award hearts until 20. The tablet shows the **celebration**, progress restarts at 0, and both parent phones show the **family choice** banner.
9. ☐ Turn on airplane mode on a parent phone and award a heart. History shows **ממתין לסנכרון** (waiting to sync). Turn airplane mode off and it syncs.
10. ☐ Arbel's tablet never shows anything of Naomi's, and the reverse.
11. ☐ Layout is right-to-left everywhere, texts are readable, and nothing is cut off on the phones or the tablets (portrait and landscape).
12. ☐ Sign-out works: on the parent phone, tap the **butterfly** in the header. On a tablet, **long-press the greeting for 3 seconds**.

**Phase 2: tasks, calendar, money, sad faces, reminders**

13. ☐ The parent card shows **today's tasks** (Sunday–Friday). Tap a task: it turns **בוצע** (done) with a bouncing check, and the child's tablet shows **"בוצע! 🌟"** ("done!") on the home tab. Tap again: back to **לא בוצע** (not done).
14. ☐ On Saturday the card says **"שבת – אין משימות היום 🌸"** ("Saturday – no tasks today").
15. ☐ Open the child's **שבוע** (Week) tab. Move between weeks, tap a past day, and change a task there. Hearts and notes for that day appear. 😢 appears on the parent phone only, never on the tablet's **השבוע שלי** (My week).
16. ☐ In the calendar, tap **פטור ליום הזה** (excuse this day) on a weekday. The day gets a lavender flower and doesn't count against pay.
17. ☐ **Money:** on the **כסף** (Money) tab, add a bonus of 10, then a purchase of 4 with a description. The balance goes up by 10 and then down by 4, on the phone and on the tablet's **הכסף שלי** (My money).
18. ☐ Try a purchase larger than the balance. It stays visible to parents, marked **"נדחה – אין מספיק כסף"** (rejected: not enough money), and the balance doesn't change. The tablet doesn't show it.
19. ☐ **Friday pay:** from Friday, the home screen shows **"תשלום שבועי לאישור"** (weekly pay to confirm) with "X/Y tasks ← N ₪" and the covered dates (previous Friday to Thursday). Confirm: the amount appears in both histories, and the banner disappears.
20. ☐ After paying, try to change a task in that paid week. The calendar says **"השבוע הזה כבר שולם, ולכן נעול"** (this week was already paid, so it's locked).
21. ☐ **Sad faces:** record 😢 three times for one child (in a test week). Both parent phones show the banner **"… הגיעה ל-3 פרצופים עצובים. מגיע יום אחד בלי טאבלט."** ("… has reached 3 sad faces. One tablet-free day is due."). The card shows **"😢 השבוע: 3"** ("😢 this week: 3") and **"עצוב אחרון: …"** ("Last 😢: …"). The tablet shows nothing.
22. ☐ Pick a day in the banner. On that day, **"התקיים ✓"** (took place) appears; tap it and the banner disappears.
23. ☐ Record three 😢 again, then remove one of them in History (**הסרה**, remove). The banner disappears (the consequence is cancelled). Hearts and money are unchanged.
24. ☐ **19:30 reminder:** on a weekday at 19:30, the tablet shows **"הגיע הזמן לבדוק שהכול מסודר! 🦋"** ("Time to check that everything is tidy! 🦋") with the room name and a sound, even in airplane mode. No reminder on Saturday.

Optional, to reset test data before real use: in the Firebase console, delete the test documents under `hearts`, `sadEvents`, `familyChoices`,
`taskDone`, `excusedDays`, `moneyEntries`, `weeklyPayouts`, `sadWeeks` and `consequences`. Then, in `summaries/arbel` and `summaries/naomi`,
set the numbers back to 0 and `paidThrough` to an empty text. (This is the only time deleting by hand is appropriate.)

---

## Part 12 — Updating the app later

- **New app version:** run the same build command (Part 9, step 4) and install the new APK over the old one on each device.
  The data stays (it lives in the cloud), and nobody needs to sign in again.
- **Backend changes** (rules or functions): run the deploy command from Part 7 again.
- *(Optional, later)* live development: build once with `--profile development`, install that APK on one device, then run
  `npx expo start --dev-client` on the PC (same Wi-Fi) to see code changes instantly.

---

## Part 13 — Troubleshooting

| Problem | Fix |
|---|---|
| `npx : running scripts is disabled on this system` | Part 1.1 (`Set-ExecutionPolicy …`), then reopen PowerShell. |
| `node` / `java` / `gcloud` not recognised | Close and reopen PowerShell after installing. Check the installer added it to PATH. |
| `functions` tests: "Could not spawn java" | Install Java 21 (Part 1.2) and reopen PowerShell. |
| Tests: port 8080 already in use | Close other programs using port 8080, or restart the PC. |
| App shows **"החשבון עדיין לא הוגדר"** ("account not set up yet") | The bootstrap script didn't run for this email, or ran after sign-in. Run Part 8, then sign out and in again. |
| Sign-in says the email or password is wrong | Use the passwords printed by the bootstrap. Make a new one with `--reset-password`. |
| Nothing updates / "permission denied" in logs | Rules or functions not deployed (Part 7), or signed in with an account without claims. |
| Hearts recorded but progress never changes | The Cloud Function isn't deployed or is failing. Firebase console → Functions → `onHeartWritten` → Logs. |
| "The query requires an index" | Indexes are still building (Part 7). Wait a few minutes. |
| Bootstrap: "quota project" or "permission" errors | Run both `gcloud auth application-default …` commands from Part 8 with the correct project ID. Use the Google account that owns the project. |
| EAS build: `google-services.json` not found | Part 9 step 3: the `GOOGLE_SERVICES_JSON` file variable must exist for the **preview** environment. |
| No 19:30 reminder on a tablet | Allow notifications for Family Rewards, and set Battery to Unrestricted (Part 10, step 6). Open the app once so it schedules the reminders. Check date, time and time zone are automatic. |
| No weekly-pay banner | It appears from Friday, for weeks with expected tasks that aren't paid yet. Check the tasks exist (Part 8) and their days. |
| Can't change a task: "השבוע הזה כבר שולם" ("this week was already paid") | That week was paid, so it's locked. Use a bonus or a correction in the Money tab instead. |
| APK won't install over an older version | It was signed with a different key. Always build with the same Expo account and project. |

---

## Part 14 — Continue working with Claude Code

```powershell
cd C:\dev\family-rewards-app
git checkout claude/family-rewards-consultation-znixdz
git pull
claude
```

A good first message for Claude Code:

> Please read README.md, PRODUCT_SPEC.md, DECISIONS.md, ARCHITECTURE.md, IMPLEMENTATION_STATUS.md and SETUP_GUIDE.md.
> We finished Phases 1 and 2 in previous sessions. Summarise the current state and the open decisions, then wait for my instructions.

Tips:
- Keep working on the same branch, or ask Claude to create a new one.
- Ask Claude to **run the tests** (Part 4) after every change.
- Claude Code asks permission before running commands. Read them before approving, especially `firebase deploy`, `eas build` and anything that changes Firebase.

---

## Part 15 — Security checklist

- ☐ Never commit `google-services.json`, `.firebaserc`, `functions/scripts/family.local.json`, any `*service-account*.json`, or `.env` files.
  They're already gitignored. Check with `git status` before committing.
- ☐ Don't create or download **service-account keys**. `gcloud auth application-default login` is enough.
- ☐ Keep the four passwords in a password manager.
- ☐ **Public sign-up is disabled** in Firebase Authentication (Part 5, step 5).
- ☐ A **billing budget alert** is set (Part 5, step 2).
- ☐ Only the parents' Google account has access to the Firebase project (Project settings → Users and permissions).
