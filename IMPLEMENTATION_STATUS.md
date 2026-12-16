# Implementation Status

_Last updated: 16 December 2026 (**deployment verified against the live project**: D98 + D99 rules, indexes and functions were deployed on 15 December and the instant-credit migration was applied the same day for both girls; everything from D88–D95 is live since 13 December; **APK 0.5.0 has not been built yet**; see the banner below the summary). 15 December 2026 (**instant allowance credit**, D99: each confirmed chore is credited to the balance at once and an unticked one is taken back, excused days are topped up to 4 ₪, every change is a line in the money history, Friday only locks the week, the daily "הרווחת היום" line and bar are gone from the tablets and the parents' Week screen; a one-time **migration script** pays any missed Friday weeks and the open week; **deployed and migrated on 15 Dec** (verified 16 Dec); APK 0.5.0 still to build, SETUP_GUIDE §15.8; app tests 79/79, server and rules tests 325/325 incl. unit 109). 14 December 2026 (**warm parent cards and the parents' planner**, D98: the original warm card design restored with simpler information inside each girl's card, a weekly board behind today's date, a planner for both parents with a reminder choice per task and any date, Dad chooses his own reminder on Mom's tasks; **deployed on 15 Dec together with D99**; APK 0.4.0 was never built, 0.5.0 includes it, SETUP_GUIDE §15.7; app tests 70/70, server and rules tests 282/282). 13 December 2026, sixth update (**UI redesign**, D97: calmer parent screens, each girl's identity from her own garden, tick on the circle only, ⋮ for one-time tasks, gardens unchanged and full width with the heart counter inside them, a "הלבבות שלי" tab; **app only, no deploy**; version 0.3.0, commit `b0ebdca`, server tests 265/265 passed, **APK built**: EAS build `0c3033c7`). Fifth update (**keyboard fix** for all bottom sheets on Android edge-to-edge, visible "לא נשמר" on refused one-time task writes, version shown on the parent home screen, D96; new APK). Fourth update (**one-time tasks and recurring-chore changes**, D94–D95: implemented and tested, **not deployed**: rules, functions and a new APK, SETUP_GUIDE §15.6; Naomi's test chore "לחבק את ארבל" removed in the live data). Third update (**deployed** to Firebase and new APK built, see the banner below). Second update (**Mom's own to-do list**, D92: "המשימות שלי" on her home screen with the 30-minute push to her own phone; app only, reusing the existing list, rules and notifications; **the family approved the to-do list for deployment**). First update the same day (**adding or deducting money by hand** with a required description, up to 10,000 ₪, D91; rules and app change, no functions: SETUP_GUIDE §15.5; also the 28 November chore-permission test merged in). 8 December 2026, second update (**reminder reason required**, D87; **parents' to-do list with Mom as Super Admin and a push notification to Dad 30 minutes before**, D88–D90; **implemented and tested, not deployed**: rules, functions and a new APK are needed, SETUP_GUIDE §15.4). First update the same day (putting it right: reminders can be resolved, fresh start after a tablet-free day, parents decide on cancelling, D85–D86; **adds a server function: deploy rules and functions**, SETUP_GUIDE §15.3). 7 December 2026, third update (behaviour warnings for the girls, D83–D84); second update (4 ₪ a day split among the chores; per-chore values and today's earnings on the tablet). First update the same day: daily 4 ₪ allowance with automatic Friday transfer, chore management, Naomi's two chores; the dragonfly was then replaced by a snail) · branch `claude/family-rewards-consultation-znixdz` · Phase 1 code `21028ff`, Phase 2 code `77ee0c0`, Phase 2 adjustments `2db807d`, EAS project link `08aff79`, Kotlin 2.4 build fix `903433f`, child garden redesign `0dbedad`, improvements after first device use (this update). **This update changes server code, adds a scheduled function and changes the security rules: deploy again (SETUP_GUIDE §15.1).**_

## Summary

| Phase | Scope | Status |
|---|---|---|
| **1** | Project setup, Firebase configuration, authentication and security rules, parent hearts and 😢, child heart progress, automatic 20-heart family rewards | ✅ **Code complete and tested locally** |
| **2** | Weekly calendar, binary tasks **Sunday–Thursday** (Friday and Saturday off), Friday pocket money (that week's Sunday–Thursday), excused days and ranges (one or both children), **task editing in the app**, money ledger and purchases, per-task tablet reminders, weekly 😢 count and tablet-free-day consequence | ✅ **Code complete and tested locally** · ⏳ **real-device test pending** (SETUP_GUIDE Part 14) |
| **Improvements after first use** (7 Dec 2026) | **4 ₪ a day, split among its chores** (each done chore earns its share; D80–D81), live "this week" earnings shown separately from the balance, **automatic Friday 06:00 transfer** (once only), **chore management** (add, edit, assign to a child, delete — defaults included), Naomi's chore **split in two**, a crawling **snail** in Naomi's garden (D75–D82) | ✅ **Code complete, tested, deployed 13 Dec** (Naomi's chore split applied: old chore ended 13.12, two new from 14.12; the Friday transfer was replaced by instant credit, D99) · ⏳ **device test** |
| **Behaviour warnings** (7 Dec 2026) | 😢 renamed to a calm **warning** (אזהרה) with a neutral mark; a read-only **"התנהגות השבוע"** section on each tablet (three marks, "1 מתוך 3 אזהרות", the rule, her tablet-free day); warning and tablet-free-day history per child for parents. Rules opened for a child's own counts only (D83–D84) | ✅ **Code complete, tested, deployed 13 Dec** · ⏳ **device test** |
| **Putting it right** (8 Dec 2026) | **"תזכורת"** instead of "אזהרה"; tablet heading **"תמיד אפשר לתקן 🌱"** with "כל יום הוא הזדמנות חדשה לבחור אחרת"; parents mark a reminder **"תוקן 🌱"** (no longer counts; "הצלחת לתקן! כל הכבוד על המאמץ!" on the tablet), separate from **"ניתנה בטעות"**; distinct states in the parent history; **fresh start** after a completed day; resolving never cancels a triggered day, **parents can cancel it** (D85–D86) | ✅ **Code complete, tested, deployed 13 Dec** · ⏳ **device test** |
| **Reminder reason + parents' to-do list** (8 Dec 2026) | A required **"סיבת התזכורת"** with four quick picks for every new reminder, enforced by the app and the rules; legacy reminders still work (D87). **Mom = Super Admin**; a to-do list for Dad ("המשימות שלי" / "המשימות של אבא"): title, optional description and date/time, overdue highlight, done history; Dad edits only his own tasks; **push to Dad 30 minutes before** via Cloud Tasks + FCM, at-least-once (D88–D90) | ✅ **Code complete and tested locally** · ✅ **approved by the family (13 Dec)**, Mom's own list added (D92) · ✅ **deployed 13 Dec** (bootstrap re-run, Super Admin claim checked) · ⏳ **device test** (SETUP_GUIDE §14.9) |
| **Manual money entries** (13 Dec 2026) | Parents **add ("+ הוספת כסף") or deduct ("− הורדת כסף") any amount** up to 10,000 ₪, independently of the allowance, each with a **required description** (app and rules); history shows "הוספה"/"הורדה" with the description for parents and the child; a deduction above the balance is refused in the app (D91) | ✅ **Code complete, tested, deployed 13 Dec** · ⏳ **device test** (SETUP_GUIDE §14.5) |
| **One-time tasks + chore changes** (13 Dec 2026) | **One-time tasks** (default when adding, today pre-selected, any day incl. Friday/Saturday, **unpaid** — separate collection, never in the allowance — carried forward until done, removable any time, optional **daily push reminder** to the tablet via the D90 pipeline); **recurring chores** unchanged in pay; **replace** a chore; **removing a chore now takes effect tomorrow** (today's tick and money stay); "+ משימה" on each child card (D94, D95) | ✅ **Code complete, tested, deployed 13 Dec** · ⏳ **install APK 0.5.0, device test** (SETUP_GUIDE §14.4 items 20–21d) |
| **UI redesign** (13 Dec 2026) | "מורידים רעש, לא קסם": clean parent screens (one summary line, one action row, folding lists, one-line notices, menu), each girl's own flower and colours, tick on the circle only, ⋮ for one-time tasks, time shown once, darker secondary text; tablets keep the real gardens (full width, heart counter as part of each garden, "הלבבות שלי" tab) (D97) | ✅ **Code complete, lint/typecheck/tests pass**, screens rendered at 360/390 px and tablet 1180×820/800×1280 · ✅ committed `b0ebdca`, **APK 0.3.0 built** (EAS `0c3033c7`) · ⏳ **install APK 0.5.0 (includes it) and test** (no Firebase deploy needed) |
| **Warm cards + parents' planner** (14 Dec 2026) | The parent home screen warm again (cream, rounded cards, each girl's colours and flowers, coloured task rows, big heart button) with simpler information in each card: "14/20", reminders only when > 0, balance and this week in one strip, today in numbers, no progress bars; today's date opens a weekly board; one attention card. A **planner** for both parents (grouped by date, overdue in soft red, completed collapsed), any date, a **reminder choice per task**, and Dad's own reminder on Mom's tasks (D98) | ✅ **Code complete**, lint/typecheck pass, app tests 70/70, server and rules tests 282/282 (emulator), browser preview with sample data (removed afterwards, `npm ci`), screenshots in `docs/screenshots/` · ✅ **deployed 15 Dec** (with D99) · ⏳ **APK 0.5.0 (0.4.0 was never built), device test** |
| **Instant allowance credit** (15 Dec 2026) | A confirmed chore's share goes **into the balance at once** (42.50 ₪ + two 2 ₪ chores = 46.50 ₪); unticking takes it back (the balance may go below zero then; purchases still can't); excusing a day tops it up to 4 ₪, a future excused day is credited when it arrives; one history line per chore, reversal or excused day; each day's split is fixed for that day (new chores start tomorrow); **Friday 06:00 only locks** the week; a one-time **migration** pays missed Friday weeks and the open week, exactly once. Screens: no "הרווחת היום" line or bar (Garden and Week tabs, parents' Week screen), no daily amount on the parent home card, no "יעבור ליתרה ביום שישי"; designs otherwise unchanged (D99) | ✅ **Code complete**, lint/typecheck pass, app tests 79/79, server and rules tests 325/325 (emulator, incl. concurrency of migration, triggers and the nightly check), migration script run on the emulator (preview = apply, second run = nothing), browser preview with sample data (removed afterwards), screenshots `docs/screenshots/d99-*` · ✅ **deployed and migrated 15 Dec** (verified 16 Dec) · ⏳ **APK 0.5.0, first real tick, device test** (SETUP_GUIDE §15.8) |
| **Child redesign** | Two storybook gardens (Naomi: fairy garden, Arbel: sunny garden), heart-flowers that bloom once, flying butterflies, tap-to-play elements, two 20-heart celebrations. Brought forward from Phase 3 at the family's request (D72–D74) | ✅ **Code complete and tested locally** · ⏳ **real-device test pending** (SETUP_GUIDE §14.8) |
| **3** | Family activity scheduling, Russian, remaining visual polish (icon, splash), testing and fixes | ⏳ **Not started — only after the family approves Phase 2 on real devices** (D71) |

> ✅ **Fourth deployment on 15 December 2026** (warm cards + planner D98, instant allowance credit D99; Windows PC). Verified against the live project on 16 December (read-only):
> - **Rules** released 15 Dec 12:56 UTC (14:56 Israel time), **identical** to `firestore.rules` at commit `c83f1ea`. **Indexes**: 11 composite, identical to `firestore.indexes.json`.
> - **Functions**: all 12 updated 15 Dec 12:57 UTC and ACTIVE, the same 12 as `functions/src/index.ts`; **`fridayPayouts` removed**; `onTaskDoneWritten`, `onExcusedDayWritten`,
>   `nightlyAllowanceCheck`, `fridayLock` live. The deployed build equals a fresh build of commit `c83f1ea` (the last code commit is `64c70ea`; nothing was left uncommitted).
> - **Migration applied** 15 Dec 13:50 UTC for **Arbel and Naomi**: `creditsFrom` 2026-12-11, `paidThrough` 2026-12-10 (week to 10 Dec paid the old way on 13 Dec), no missed weeks,
>   transition credit **0 ₪** because no chore was ticked after 7 Dec. Balances unchanged: Arbel 14.00 ₪, Naomi 12.00 ₪. Day records exist for 13–15 Dec (migration) and 16 Dec
>   (written at 00:05 by `nightlyAllowanceCheck`, so the nightly job runs).
> - ⏳ **Not yet done:** APK 0.5.0 (EAS has no build after 0.3.0 `0c3033c7`; 0.4.0 was never built), installing it on all four devices, the first real tick (instant credit has not
>   credited anything yet), and the device checks (SETUP_GUIDE §15.8, §14.4 items 20–21d, Part 14).
>
> ✅ **Third deployment on 13 December 2026** (one-time tasks, D94–D95): rules, indexes and functions (8 updated, `onOneTimeTaskWritten` new), first try;
> **preview APK built** (EAS build `89f56fde`). ⏳ Install on all four devices (tablets register for push on first open), then §14.4 items 20–21d.
>
> ✅ **Second deployment on 13 December 2026** (Windows PC): everything from 7–13 December. Rules, indexes and **eight functions**
> (4 updated, 4 new: `fridayPayouts`, `onConsequenceWritten`, `onParentTaskWritten`, `sendParentTaskReminder`), first try;
> Naomi's chore split (old one ends 13.12, two new chores from 14.12); bootstrap re-run (no new accounts, passwords unchanged; claims checked:
> Mom `superAdmin: true`, Dad, Arbel, Naomi unchanged); **preview APK built** (EAS build `75325300`).
> ⏳ **Not yet done:** installing the new APK on the devices, signing out and in on the parent phones, and the device checks (§14.4–14.9).
> **Dad's phone may be updated a few days later (D93):** the old app can't corrupt data; a 😢 without a reason or a bonus without a description is refused and dropped.
>
> ✅ **Deployed on 28 November 2026** (SETUP_GUIDE Parts 1–12, run on the Windows PC): a real Firebase project on Blaze, Firestore in `europe-west1`,
> the rules, the 9 indexes and the four functions deployed, the four family accounts created by the bootstrap (roles checked), and a **preview APK built with EAS**.
> ✅ The family installed the APK on the devices and started using it; their feedback led to the 7 December improvements.
> ✅ Those improvements were deployed on 13 December and the Naomi migration applied (see above). ⏳ The full real-device test plan (Part 14) is still open.
> Note: the first APK (built 28 November) predates the garden redesign, so the new APK also brings the gardens to the tablets.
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

## Improvements after first device use ✅ (7 December 2026)

- [x] **Per-chore allowance (D80, replaced D75's all-or-nothing day the same day):** each Sunday–Thursday day is worth **4 ₪, split evenly among its chores**; every done chore earns its share (whole agorot; the first chores in list order get the leftover agora, so a full day is exactly 4 ₪). Excused days count in full; max 4 ₪ a day, 20 ₪ a week.
- [x] **Tablet (D81):** today's chores with status and value ("1.33 ₪" → "+1.33 ₪"), ~~"הרווחת היום: X מתוך 4 ₪" with a bar and a "+X ₪" pop~~ (removed by D99), this week's earnings with per-day amounts, and the balance — all separate, all live. Parent cards and the calendar show the same values.
- [x] **Live weekly earnings, separate from the balance:** parent card ("השבוע: 8 ₪ / 20 ₪" + five day boxes), the money tab and the child's tablet ("הרווחת השבוע", plus "יש לך" for the balance). Updates the moment a parent ticks a chore, from the same shared code the server pays with.
- [x] ~~**Automatic Friday transfer (D76):**~~ *(replaced by instant credit, D99, see below)* scheduled function `fridayPayouts`, Friday 06:00 Israel time; pays every child's week **exactly once**, catches up missed weeks (last three Fridays), never repays a week a parent transferred manually. Fallback "transfer now" banner from Friday 09:00 if a week is still unpaid. A week with no chores at all makes no entry.
- [x] **Excused days unchanged:** an excused day counts as an earned day; a fully excused week pays 20 ₪.
- [x] **Chore management (D77):** "ניהול משימות הבית" button on the parent home → both children's chores on one screen (also per child under **משימות**). Add, edit name/label/weekdays/reminder, **assign or move to a child**, **delete any chore (defaults included)**. Only parents; tablets read-only. New chores, weekday changes and moves start tomorrow; delete takes effect today; past days, checkmarks and money never change (rules enforce it).
- [x] **Naomi's two chores (D78):** defaults "לסדר את הסלון" and "לסדר את חדר השינה" (19:30). Existing families: `npm run split-naomi-chore` (dry run, then `--apply`), safe to re-run. The bootstrap now creates default chores only for a child with no chores at all.
- [x] **Snail in Naomi's garden (D82, replaced the D79 dragonfly the same day):** a small pastel snail with a colourful spiral shell crawls slowly between the flowers, rests and looks around with its eye stalks, turns around at the ends; tap it and it tucks into its shell, then peeks out and carries on; still with "Remove animations". Arbel's ladybug and all other garden elements unchanged.

---

## Behaviour warnings ✅ (7 December 2026, D83–D84)

- [x] Reviewed first: the Phase 2 😢 system already had a weekly counter per child, 3 per Sunday–Saturday week = one tablet-free day,
      an open day surviving the Sunday reset, removal of mistakes with automatic cancellation and no double counting, parents choosing
      the day and marking it completed, and no effect on hearts or money. It is **kept as it is** (same collections, same server code).
- [x] **Children see their own warnings (D83):** "התנהגות השבוע" on the tablet home (right column on a landscape tablet, under the
      chores in portrait): three marks, "X מתוך 3 אזהרות" / "אין אזהרות השבוע", "3 אזהרות = יום אחד ללא טאבלט", "the count starts again
      every Sunday", and any tablet-free day still to come, also from an earlier week. A new mark settles in with a small pop
      (none with "Remove animations"). No reasons, no notifications, nothing in the garden.
- [x] **Rules:** a child may read her own `sadWeeks` and `consequences`, read-only; never her sister's, never `sadEvents` (the reasons).
- [x] **Wording and symbol (D84):** "אזהרה" and a soft lavender-grey "!" mark replace 😢 on the parent card, the banner, the calendar
      and History. The reason sheet says "סיבת האזהרה (רק להורים)". The banner tells parents what the child sees.
- [x] **Parent history:** History → אזהרות lists every tablet-free day (triggered when, chosen day, completed or cancelled) and every
      warning (date, who, reason, removed), marking the one that triggered a day.
- [x] The tablet's date now switches at midnight even if the app stays open (`useToday`), so Sunday's reset shows.

## Putting it right ✅ (8 December 2026, D85–D86)

- [x] **Wording:** "תזכורת" everywhere (tablet, parent card, buttons, banner, calendar, History → תזכורות). Tablet heading
      **"תמיד אפשר לתקן 🌱"** with **"כל יום הוא הזדמנות חדשה לבחור אחרת"**; "אין תזכורות כרגע" when no marks are filled.
- [x] **Resolve (D85):** "תוקן 🌱" on each counting reminder in History → תזכורות, with an optional private note; once per reminder.
      A resolved reminder stops counting toward three. The tablet shows a green box with a sprout: **"הצלחת לתקן!"**,
      **"כל הכבוד על המאמץ!"**, "תיקנת השבוע: N" (with a small pop when a new one arrives; none with "Remove animations").
- [x] **Mistake vs. resolved:** the remove button for reminders is now **"ניתנה בטעות"** with its own explanation; History shows
      resolved (green, who/when/note), given by mistake (faded, who/why), cleared after the day, part of a day still to come, still counting.
- [x] **A triggered day is never cancelled by resolving:** the banner card says "מתוכן תוקנו: N. אפשר להשאיר את היום או לבטל אותו."
      and has **"ביטול היום"** (with confirmation) both before and after choosing the date. History distinguishes "בוטל על ידי הורה"
      from "בוטל אוטומטית, כי תזכורת ניתנה בטעות".
- [x] **Fresh start (D86):** completing (or a parent cancelling) a day clears its three reminders; the tablet shows
      "התחלה חדשה! הספירה מתחילה מאפס". Reminders given meanwhile still count; three new ones make a new day (replaces D65).
- [x] **Server:** the incremental counter was replaced by a whole-week recalculation (`planWeek`, I50) and a new trigger
      `onConsequenceWritten` (I51). Days created before this update link their reminders automatically; no migration.
- [x] Everything else unchanged: hearts, gardens, chores, allowance, rewards, the Sunday reset, notifications (none on tablets).

## Reminder reason and the parents' to-do list ✅ (8 December 2026, D87–D90) — deployed 13 December 2026

- [x] **Reason required (D87):** "תזכורת" opens a sheet with **"סיבת התזכורת *"**, quick picks (זרקה חפצים · דיברה בצורה לא מכבדת ·
      הרביצה לאחותה · לא הקשיבה לאחר מספר בקשות), and "לתת תזכורת" disabled until there is real text. Rules refuse a new reminder
      without a reason and refuse emptying one. History shows a box "סיבת התזכורת" or "לא נרשמה סיבה (תזכורת ישנה)".
      The "add note" option after a heart is unchanged; after a reminder it isn't offered (the reason was just entered).
- [x] **Super Admin (D88):** `"superAdmin": true` on Mom in `family.json` → a custom claim (and `members.superAdmin`). At most one, never a child.
- [x] **To-do list (D88, D89):** Dad's home "המשימות שלי" (after the banners), Mom's home "המשימות של אבא" (above chore management).
      Counts "פתוחות: N · באיחור: N"; overdue rows pink with "באיחור"; who created it ("מאמא"); "התראה 30 דק׳ לפני" on dated rows;
      a checkbox per row; "עריכה" only where allowed; a collapsible "הושלמו (N)" with who/when and "החזרה לפתוחות".
      Editor: title (required), description, "בלי תאריך" / "תאריך ושעה" (today + 13 days, "HH:MM"), delete with confirmation.
- [x] **Security (D88):** all permissions in `firestore.rules` (I54); children can't read the list; devices are write-own, read-none.
- [x] **Notifications (D89, D90):** `onParentTaskWritten` + `sendParentTaskReminder` (Cloud Tasks), claim + retry design (I55);
      device registration with `expo-notifications` (no new native library), removed on sign-out (I56). Channel "משימות ההורים".
- [x] Nothing else changed: hearts, gardens, chores, allowance, rewards, the reminder counting, putting it right, the fresh start, the tablet-free day.

## Phase 2 — what the code does ✅

### Household tasks and weekly calendar
- [x] **Tasks run Sunday–Thursday only.** Friday and Saturday are days off: no tasks and no reminders. Hearts and 😢 work every day.
- [x] The default chores come from the family setup file via the bootstrap script (only for a child who has none yet):
  - Arbel: "Unload the dishwasher" (no reminder) and "Check and tidy the playroom" (reminder 19:30),
  - Naomi: "Tidy up the living room" and "Tidy up the bedroom" (reminder 19:30 each; D78).
- [x] **Chore editing in the app** — see "Improvements after first device use" above (D77).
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
- [x] **Instant credit (D99, 15 Dec 2026; replaces the Friday payment D67/D76):** when a parent ticks a paid chore the server adds its share to the balance within seconds; unticking takes it back; excusing a day tops it up to 4 ₪ (a future excused day when it arrives). Every change is its own history line ("לפרוק את מדיח הכלים · משימה שבוצעה · עבור יום שני 14.12 · +2 ₪"). Per day the server keeps a record (`dayCredits`) of the day's fixed split and what was credited, and only ever credits the difference, so nothing is paid twice.
  - **Friday 06:00 locks** the week that ended (`paidThrough`); no money moves. A nightly check (00:05) fixes the day's split and re-checks the last two weeks.
  - **Migration (once):** `npm run migrate-instant-credit` (preview) / `--apply`: missed Friday weeks paid like before, the open week as one "הרווחים של השבוע עד עכשיו" line, then the switch.
- [x] Purchases (a description is required), bonuses, and corrections (add or subtract, a reason is required).
  - The server applies them in a transaction. **A purchase can never take the balance below 0**: such an entry is kept, marked rejected, and the parent sees why. *(Unticking a chore whose money was spent may make it negative, D99.)*
- [x] The balance and, separately, this week's earnings (already in the balance) are shown on both parent and child screens.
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

## Verification of the 7 December improvements (Linux container, Node 22, Java 21)

| Check | Result |
|---|---|
| **Instant allowance credit (15 Dec, D99, Linux container):** app TypeScript, `expo lint`, app tests **79/79** (8 new: no daily total or bar on the tablet or the parents' list, values and "+2 ₪" kept, the server's fixed values shown, no Friday line on the week card, history lines for chores, reversals, excused days and the transition); functions typecheck; unit tests **109** (13 new: day plans, a day's credit, the history lines always adding up, plans in `computePayout`, `creditedSoFar`, `lockedThroughOn`); emulator **325/325** (44 new incl. the 13 unit tests above; emulator: the 42.50 → 46.50 example, reversal, negative after a reversal while purchases are still refused, five concurrent runs credit once, quick tick/untick, a day never above 4 ₪ or a week above 20 ₪, excusing/un-excusing, a future excused day credited on its day, fixed split when a chore is added or the list reordered during the day, migration preview = apply, missed Friday weeks, a paid week never paid again, double and concurrent migration, **migration + triggers + nightly check at the same time**, Friday/Saturday migration, Friday lock without money, an unmigrated child not locked, superseded old requests; rules: no future ticks, new chores from tomorrow, no ending a started chore as of yesterday, no payout requests, `dayCredits` read-only). Migration script run against the emulator: preview and `--apply` printed the same amounts, a second `--apply` changed nothing. Browser preview of the real screens with sample data at 800×1280 and 1280×800 (removed afterwards, `npm ci`). | ✅ |
| **Keyboard fix (13 Dec, D96):** investigated the missing one-time task: no document, no create and no DENY in the Firestore rule metrics; the deployed rules allow the exact write (emulator repro). Fix: `behavior="padding"` on all 5 sheets and sign-in; visible error on refused one-time writes; version + commit on the parent home screen. App typecheck, lint, **59/59**. APK built: EAS `6ef75979` (version 0.2.0, commit `58a7f78`) | ✅ |
| **One-time tasks + chore changes (13 Dec, Windows PC):** app TypeScript, lint, app tests **59/59** (6 new: the add sheet opens on one-time with today selected and creates an unpaid task for today, with a reminder, switching to recurring; today's list shows one-time tasks labelled, "מ-…" when carried, no ₪, the chores' total unchanged; Friday list; removal with confirmation), Android bundle (`expo export`) ✅; backend **265/265** (29 new: which day shows a one-time task, carry-forward, Friday/Saturday, removal keeps today, Israel time winter/summer, daily reminder timing incl. early Cloud Tasks; emulator pipeline: planned at the time, sent only to that girl's tablet on the tablet channel, next day planned while open, done/removed cancel, carried task reminds today; **Friday transfer pays the same with done one-time tasks**; rules: create/read/tick/edit/remove, children can't, server fields protected, tablets register only their own device). Mutation check: letting a child create a one-time task made 2 rules tests fail; restored | ✅ |
| **Mom's own to-do list (13 Dec, Windows PC):** app TypeScript, lint, app tests **53/53** (4 new: Mom's list with the reminder note and history; add dated → her own uid and the exact Israel time, "לטלפון שלך"; add undated; tick, reopen and edit), backend **236/236** (3 new rules tests: Mom creates, edits, re-times, ticks, reopens and deletes her own task; Dad can't edit, tick, reassign or delete it). Already covered on the emulator: "a task assigned to Mom notifies only Mom's phone" | ✅ |
| **Manual money entries (13 Dec, Windows PC):** app TypeScript, lint, app tests **49/49** (6 new sheet tests: +100 ₪ and −50 ₪ with Hebrew descriptions, 2,500 ₪ accepted, blank description, invalid amount, deduction above the balance; 5 new parsing cases), backend **233/233** (2 new rules tests: up to 10,000 ₪, a non-blank description for every entry). Mutation check: making the description optional again made 2 rules tests fail; restored | ✅ |
| **Reminder reason + parents' to-do list (8 Dec, second update):** app TypeScript, lint (0 problems), app tests **43/43**, Android bundle (`expo export --platform android`) | ✅ |
| — backend tests **230/230** (functions typecheck included). Rules: a reminder needs a reason (missing, empty, spaces only, not a string → refused; can't be emptied; legacy reminders can still be resolved, removed or given a reason; heart and resolve notes stay optional); parent tasks: create for self / Super Admin for any parent, Dad can't edit, move or delete Mom's task, either can tick (stamped), children can't read, no client writes server fields; devices write-own, read-none; a fake `superAdmin: 'yes'` claim gets nothing | ✅ |
| — notification logic (unit): send at due − 30 min, immediately with the real minutes when closer, nothing when past or undated, relay beyond 29 days, ids change with edits, delivery checks (stale, closed, already sent, too late, busy claim, expired claim) | ✅ |
| — notification pipeline on the emulator (fake Cloud Tasks and FCM): schedule, reschedule removes the old task, done/delete cancel, retried trigger enqueues once, immediate send, relay, **two deliveries at once → one send**, transient FCM failure → retry → one send, **crash after sending → resend after the 2-minute claim** (the accepted duplicate), past due → nothing, invalid tokens deleted, only the assignee's devices, children's collections untouched | ✅ |
| — app component tests (React Native Testing Library): the reason sheet (required, quick picks, spaces refused, optional sheets unchanged); the to-do panel as Dad (overdue, history, tick, edit only his own, add with title and time → exact Israel time) and as Mom (edit all, create undated, "30 דקות לפני" text) | ✅ |
| — mutation checks: weakening the reason check; Super Admin = any parent; assignee may manage Mom's task; anyone may tick; children may read; a device for someone else; (app) spaces accepted as a reason; edit shown on every task — **each made a test fail**; restored | ✅ |
| — browser preview with sample data (mocks removed, `npm ci` afterwards): Dad's "המשימות שלי" with an overdue task and the done history, Mom's "המשימות של אבא", the editor with date and time, the reason sheet (empty and with a quick pick), History with reasons and a legacy reminder | ✅ |
| — **not possible here:** a real Cloud Tasks queue, real FCM delivery, the notification on a phone (needs the deploy) | ❌ see "Not verified yet" |
| **Putting it right (8 Dec):** app TypeScript, lint, app tests 22/22, Android bundle | ✅ |
| — backend tests **173/173** (functions typecheck included). New `planWeek` unit tests (counting, resolve no longer counts, resolve keeps a triggered day, mistakes refill or auto-cancel, completion and parent cancel clear only their three, no "six" rule, legacy days, stability) and emulator tests (linking, Sunday reset, resolve then parent cancel, refill keeps the chosen date, completion fresh start, legacy linking, hearts/money untouched, six concurrent reminders → exactly two days); rules: resolve once, stamped, not on removed, not by a child, not on hearts; parent cancel of a due/scheduled day only, stamped; a child can't cancel | ✅ |
| — rules mutation checks: dropping "only once" from resolve and dropping the status check from cancel each made a test fail (a second-parent resolve test was added for the first); rules restored | ✅ |
| — browser preview with sample data (mocks removed, `npm ci` afterwards): Naomi's tablet (1 of 3 + praise), Arbel's (2 of 3 with a pending day + praise), a fresh start, parent home (banner with resolved hint and "ביטול היום"), History → תזכורות (resolved / mistake / cleared / pending) | ✅ Fixed from it: a closed day no longer says "you can keep or cancel"; "תוקן" is hidden on cleared reminders. |
| **Behaviour warnings:** app TypeScript, lint, app tests 22/22, Android bundle | ✅ |
| — backend tests **149/149** (functions typecheck included). New: a child reads her own count and open days (also a week with no document); not her sister's, not lists, never `sadEvents`; children can't add, count, choose, complete, cancel or delete; an open day survives the Sunday reset and a new-week removal never cancels it; `warningMarks` (1–3, the 4th starts a new row, D65 case, bounds) | ✅ |
| — rules mutation check: letting any family member read any `sadWeeks` made the sister test fail; rules restored | ✅ |
| — browser preview with sample data (mocks removed, `npm ci` afterwards): both tablets (1 of 3; 3 of 3 with a pending day), parent home with banner and marks, parent History → אזהרות | ✅ Fixed from it: "edit note" under a warning now says "סיבה". |
| App TypeScript, lint (0 problems), app tests **22/22** | ✅ |
| Functions TypeScript (`npm run typecheck`, includes scripts and tests) | ✅ |
| Backend tests (`npm test` in `functions/`, Firestore emulator) | ✅ **140/140** (after the per-chore change) |
| — new: per-chore shares (1/2/4 chores = 4/2/1 ₪; 3 chores 1.34/1.33/1.33; shares always sum to 4 ₪ for 1–12 chores; ties by id), partly done days, an excused day pays 4 ₪ even if some chores were ticked, shares re-divided only from a new chore's start; the server uses the same order as the app | ✅ |
| Browser preview of the per-chore tablet and parent card (mocks removed, `npm ci` afterwards) | ✅ |
| — new: daily model (4/8/12/16/20, all chores needed, excused, no-chore days, edits never change the past), `earningsFridayFor`, `deleteEndDate` (unit) | ✅ |
| — new: automatic Friday transfer: pays every child; repeated and concurrent runs credit once; locked weeks skipped; no repayment after a parent's manual transfer; catch-up of missed Fridays; Israel date | ✅ |
| — new: chore edits on the emulator: Naomi split (earlier checkmarks kept, both new chores needed afterwards), dry run writes nothing, re-run safe, wrong/missing chore refused, mid-week delete, 4 ₪ per day however many chores | ✅ |
| — new rules: delete = end yesterday (not earlier), not inside a paid week, reassign = end + new task for an existing child | ✅ |
| Rules mutation check: (a) end date "today or later" only; (b) tolerance widened to 70 h; (c) paid-week lock removed from task ends | ✅ each made a test fail; rules restored |
| Migration command end to end on the emulator (dry run, `--apply`) | ✅ |
| Android JS bundle (`expo export --platform android`) | ✅ |
| Temporary browser preview with sample data (mocks removed, `npm ci` afterwards): weekly earnings on parent card and tablet, chores screen, chore editor with child picker, dragonfly frames (since replaced by the snail; its frames and tap were checked the same way) | ✅ Fixed from it: the dragonfly's lower wings were mirrored the wrong way, and its pond hover spot covered a flower's heart. |
| The **scheduled function on the real project** | ❌ not yet (needs a deploy; Cloud Scheduler can't be emulated here) |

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
| Rules tests catch real holes: (a) `sadEvents` readable by children; (b) paid-week lock removed, and children allowed to read consequences; (c) tasks allowed to start in the past or inside a paid week; (d) children allowed to update task confirmations (28 Nov) | ✅ each weakened rule made a test fail; rules restored |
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
| EAS preview build with the garden redesign (`0dbedad`) | ✅ Build `a0b8ab0a`, first try |
| **Chore permissions** (only parents mark, undo or correct chores; children can't reward themselves): code review of rules, UI and server | ✅ Already enforced by the rules (`taskDone`, `hearts`, `summaries`, `moneyEntries`, `weeklyPayouts` are parent- or server-only) and the UI (child task rows not tappable, no parent controls on tablets). New rules test: a child can't undo, re-tick or delete an existing confirmation, or write her sister's → **117/117**. Weakening the `taskDone` rule to let a child update made the new test fail (the older create-only test still passed); rules restored. Device checks added to SETUP_GUIDE §14.2 items 8–9 |

## Not verified yet (honest list)

- ❌ **The garden redesign on a real tablet:** animation smoothness, butterfly flight, bloom-once behaviour, tap targets, celebration layout on the real screen size (SETUP_GUIDE §14.8).
- ❌ **Sign-in against real Auth** from the app is untested (the accounts exist; no device has signed in yet).
- ❌ **No real Android device.** Nothing has been checked on a device:
  - rendering, RTL, fonts, animations, the keyboard, tablet and phone layouts;
  - the notification and "Alarms & reminders" permission flow;
  - **reminder delivery and sound** at per-task times, and their absence on Friday, Saturday and excused days;
  - offline queueing and sync;
  - the task editor and the excuse-range sheet on a real screen.
- ⚠️ **Instant credit on the real project (D99):** deployed and migrated on 15 Dec; the nightly check (00:05) has run (16 Dec). **Not yet seen:** a real tick credited by `onTaskDoneWritten`, an untick, an excused-day top-up, and the Friday lock (first one: Friday 18 Dec 06:00). Check them as in SETUP_GUIDE §15.8.
- ❌ **Chore management, Naomi's snail and the live earnings on real devices.**
- ❌ **Triggers end to end.** In this container the Functions emulator couldn't register with the Firestore emulator (a network proxy limitation).
  All four `apply*` functions are tested directly; the triggers are thin wrappers around them.
- ⚠️ **Triggers on the real project:** the heart counts in the live summaries (Arbel 2, Naomi 3) show the heart trigger has run; the other triggers are still to be seen from a device.
- ❌ **Firebase MCP route** (SETUP_GUIDE Part 5A) is documented from the firebase-tools v15.37 source, not tried against a real project. The setup was done with the Firebase CLI instead.
- ❌ **Dad's to-do notification end to end** (D89): the real Cloud Tasks queue, FCM delivery, the alert on a closed app, Android battery
  behaviour, and the notification permission prompt on the parent phones. Tested only with fakes on the emulator (SETUP_GUIDE §14.9).
- ⚠️ **The Super Admin claim on the real project:** set by the bootstrap re-run on 13 Dec (claims checked); still to confirm in the app after signing out and in on Mom's phone (§15.4).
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
| L35 | The child's reminder marks (and the praise and fresh start) change when the server has recalculated the week: usually within a few seconds of the parent's tap, a little longer if the function was idle (cold start), and only after the phone syncs if it was offline. | Same as heart progress. Keeping a function instance warm would make it faster but costs money. |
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
| L17 | *(Resolved by D99: no more Friday payment; the migration pays every missed week, however many.)* | — |
| L34 | Shares are whole agorot, so with 3, 6, 7 … chores some show 1 agora more than others (1.34 / 1.33 / 1.33 ₪). Reordering chores can move that agora. | By design: a full day is always exactly 4 ₪. |
| L30 | A Sunday–Thursday day with **no chores** for a child earns nothing (so removing all of a child's chores means no pocket money). A week with no chores at all makes no history entry. | By design (D75). |
| L31 | **New chores start tomorrow**, and weekday changes and moves too, so a chore added in the morning doesn't appear until the next day. Deleting is immediate. | By design: adding never takes away a day already earned. |
| L32 | *(D99)* The balance updates when the server has processed the tick: usually within seconds, a little longer after a cold start, and only after the phone syncs if it was offline. If a trigger ever fails, the nightly check (00:05) credits it; if the Friday lock fails, the week stays editable a little longer; nothing is lost or paid twice. | By design. |
| L42 | *(D99)* Unticking a chore after its money was spent can make the balance **negative** (family's choice); a purchase is refused until it is positive again. | Shown as "−X ₪"; a bonus or the next chores bring it back. |
| L43 | *(D99)* The day's split is fixed just after midnight. In summer, in the first hour after midnight, the rules' tolerance (L23) could let a chore created then start the same day; it would show without a value that day and count from the next day. | Harmless. |
| L44 | *(D99)* Before the migration has run for a child, ticks are not credited and her week is not locked (the migration settles everything at once). | Run the migration right after deploying (SETUP_GUIDE §15.8). |
| L33 | Changing `weeklyMaxAgorot` (L12) changes the day value (max ÷ 5, rounded down to whole agorot). | Fine at 20 ₪ (4 ₪ a day). |
| L36 | Dad's notification is **at least once** (D90): if a send attempt dies after FCM accepted it, a retry 2+ minutes later sends again. | Family's choice. Android replaces the first with the second (same tag), so usually one shows. |
| L37 | The notification needs Dad's phone to have signed in with the new app and allowed notifications. Without a registered device the server logs `no-device` and does not retry. | SETUP_GUIDE §15.4. Re-saving the task re-plans it. |
| L38 | After the rules deploy, an **old APK can't record reminders** (no reason field). | Install the new APK the same day (§15.4). |
| L39 | Cloud Tasks can wait at most 30 days; tasks further away use a relay (I55). FCM may be delayed a little by Android battery saving. | Fine for a family to-do list. |
| L40 | The task editor offers today and the next 13 days. For a date further away, edit the task later. | Simple by design. |
| L41 | Mom's phone also asks for notification permission (any parent phone registers), though only tasks assigned to her would notify her, and the app offers none. | Harmless. |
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
   hearts, sync, offline, security, tasks, excused days, task editing, money (instant credit, D99), sad faces and reminders.
2. ☐ Any problem has been reported to Claude Code (exact text or a screenshot), fixed, the local tests re-run (325 backend + 79 app), and the item re-tested on the device.
3. ☐ The family explicitly says "Phase 2 approved; start Phase 3."

## Next steps (in this order)

1. ~~**Firebase setup** on the PC: SETUP_GUIDE Parts 5–10.~~ ✅ Done 28 November 2026.
2. ~~**APK** with EAS and installation: SETUP_GUIDE Parts 11–13.~~ ✅ Done (first APK 28 November 2026).
3. ~~**Deploy the 7–8 December improvements:** SETUP_GUIDE §15.1 (now including the behaviour reminders, §15.2, and putting it right, §15.3) — deploy rules, indexes and functions (adds the Friday job), run the Naomi migration, build and install a new APK.~~ ✅ Deployed 13 December 2026.
3a. ~~**Approved by the family on 13 December** (with Mom's own list, D92): the reminder reason and the parents' to-do list, SETUP_GUIDE §15.4 (bootstrap re-run for the Super Admin, deploy rules and functions, new APK, sign out and in).~~ ✅ Deployed 13 December 2026 (signing out and in on the phones still to do).
3b. ~~**Instant allowance credit (D99):** SETUP_GUIDE §15.8 — deploy rules, indexes and functions (removes `fridayPayouts`, adds `onTaskDoneWritten`, `onExcusedDayWritten`, `nightlyAllowanceCheck`, `fridayLock`), run the migration (preview, then `--apply`), build and install APK 0.5.0. **Only after the family has reviewed the results.**~~ ✅ Deployed with D98 and migrated on 15 December 2026 (verified 16 December).
3c. **Build APK 0.5.0** (`npx eas-cli@latest build --platform android --profile preview`), install it on all four devices, and run SETUP_GUIDE §15.8 and §14.4 items 20–21d.
4. **Real-device testing:** SETUP_GUIDE Part 14 (including §14.9) and the requirements above.
5. **Only then Phase 3**, after explicit approval. The open questions Q9–Q11 in [DECISIONS.md](DECISIONS.md#open-questions) must be answered first.

### Phase 3 scope (not started)
- Family activity scheduling: record the chosen activity and date, mark it completed, show it on both tablets.
- Russian translation and a per-device language switch (LTR/RTL).
- Visual polish: app icon, splash, refinements after real-device feedback, possibly a custom gentle reminder sound. (The children's screens were redesigned early, see above.)
- Final testing and fixes.
