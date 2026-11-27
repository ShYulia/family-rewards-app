# Decisions Log

This file records what the family decided, what was rejected, what the implementation chose on its own, and what is still open.
Product behaviour is described in [PRODUCT_SPEC.md](PRODUCT_SPEC.md).

## How we got here

1. **Consultation round 1.** A broad concept was proposed: two reward systems, configurable tiers, heart→money conversion and more.
   Claude reviewed it critically and recommended simplifying, especially around paying children for kindness.
2. **Round 2: simplification.** The family decided the goal is **behavioural improvement**, with a simple system both parents can keep up with.
3. **Final specification.** The exact rules for hearts, the 20-heart reward, the weekly calendar, binary tasks, the 19:30 reminder,
   Friday pocket money, design and phases were fixed, and **Phase 1 was approved and implemented**.
4. **Project documentation** was written so work can continue on another computer.
5. **Sad-face policy (documentation-only update).** The family finalised when to record 😢 (behaviour, not emotions) and a weekly
   accumulation rule: 3 😢 in a Sunday–Saturday week means one day without recreational tablet use, confirmed by parents.
   This is a **planned requirement, not implemented**.
6. **Sad-face details resolved (documentation-only update).** The family answered Q12–Q18: correction behaviour, no tablet blocking,
   an in-app banner only, selecting the date and marking Completed, counting by recording week, a "Last 😢" hint, and **implementation in Phase 2**.
7. **Phase 2 implemented.** Before building, the family answered Q1 (Friday→Thursday pay period), Q2 (parents can excuse a day),
   Q4 (reminders Sunday–Friday only) and Q6 (children see balance plus simple history). Claude chose simple defaults for Q3, Q5, Q7 and Q8 (I19–I22).
8. **Phase 2 adjustments (after review, before real-device testing).** Tasks Sunday–Thursday with Friday and Saturday off;
   excusing date ranges for one or both children; full pay for a fully excused week; reminders suppressed on excused days;
   task editing in the app without retroactive effects; the sad-face recount rule confirmed (D65–D71).

---

## Confirmed product decisions

| # | Decision |
|---|---|
| D1 | The primary goal is **behavioural improvement**: arguing less, treating each other better, regulating emotions, responsibility for the shared home. |
| D2 | **Simplicity is a core requirement.** Very little daily administration. |
| D3 | One family, **four Android devices**: two parent phones with full admin, two child tablets with read-only access to their own data. |
| D4 | **Separate authenticated accounts** for each parent and each child. Parent credentials are never shared with the children. |
| D5 | Permissions are **enforced by the backend** (security rules and server logic), not just hidden in the UI. |
| D6 | Parents award **exactly one ❤️ per tap**, with an optional short note. |
| D7 | Hearts recognise **genuine improvement, not perfection**, including individual self-regulation (for example Naomi calming down instead of kicking). |
| D8 | Parents can record **😢** with an optional note. |
| D9 | 😢 **never subtracts hearts or money.** |
| D10 | 😢 records and statistics are **visible to parents only.** Children see their hearts, progress and **positive notes**, and **never** negative records. |
| D11 | **Undo** and a reliable **correction history**. Nothing is deleted. |
| D12 | **Prevent accidental duplicate transactions.** |
| D13 | **Exactly 20 hearts** per child earns a reward. It is the same threshold for both children. |
| D14 | At 20 hearts the reward is **created automatically**, and the child's progress **resets to 0** and keeps counting. |
| D15 | The reward is the **right to choose an activity for the whole family**. Everyone participates. |
| D16 | The earned reward stays **pending until the activity takes place**. Parents record the activity, schedule it, and mark it completed. |
| D17 | **No purchased gifts, no heart-to-money conversion, no team jar, no shared balance, no additional reward tiers.** |
| D18 | Each child accumulates hearts **independently**, but the rewards benefit the whole family. |
| D19 | The calendar is **weekly** (Sunday to Saturday, with navigation between weeks), **not monthly**. |
| D20 | Selecting a day shows hearts, positive notes, tasks and status, plus 😢 **for parents only**. |
| D21 | Household tasks are **binary: Done / Not Done**. No partial credit, quality scores or behaviour ratings. |
| D22 | Tasks repeat **Sunday through Friday. Saturday is excluded** from paid tasks. Hearts can still be awarded on Saturday. **Superseded by D66 (Sunday–Thursday).** |
| D23 | **Arbel:** unload the dishwasher (during the day, before evening), and check and tidy the playroom (19:30). |
| D24 | **Naomi:** check and tidy the living room **and** bedroom as **ONE combined task** (19:30). |
| D25 | **Do not invent tasks** to equalise the number of tasks between the children. |
| D26 | Tidying shared spaces includes **other family members' belongings**. This is intentional and reciprocal. |
| D27 | **Only parents** confirm task completion, and they can correct previous days **until the weekly payout is finalised**. |
| D28 | **Daily 19:30 notification** on each child's tablet (Israel time), preferably a local scheduled notification with a gentle sound. Example text: "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋") **Reminder days and times: see D69.** |
| D29 | **Up to 20 ILS per child per week** from household tasks. |
| D30 | Payment = **20 ILS × completed ÷ expected tasks**, **rounded to the nearest whole shekel**. Each child is evaluated independently. |
| D31 | Weekly payment is **confirmed and credited on Friday**, once, after parental confirmation. |
| D32 | Parents can record **purchases, bonuses and corrections**. There is a complete financial history, and only parents change balances. |
| D33 | **The wallet balance can never become negative.** |
| D34 | **Hebrew by default**, with **Russian available** per device. Correct Hebrew right-to-left layout. |
| D35 | A **beautiful, gentle, child-friendly design**: soft pastels, butterflies, flowers, hearts, gentle animations, a special celebration at 20 hearts, large readable text. Appealing at 6 and not too childish at 9. Parents can have a simpler interface. |
| D36 | Technology: **Expo React Native + TypeScript + Firebase Authentication + Firestore + Cloud Functions**. |
| D37 | **Low operating costs.** Private distribution (APK), not public on Google Play. |
| D38 | **Incremental delivery** in three phases, with a summary after each phase. Don't add features that weren't requested. |
| D39 | **Never commit credentials or Firebase secrets.** No irreversible external changes without asking. |

### Sad-face (😢) policy and weekly consequence — confirmed, 🔜 planned for Phase 2 (not implemented)

| # | Decision |
|---|---|
| D40 | Purpose of 😢: help the girls learn appropriate behaviour and emotional regulation. **Emotions are distinguished from behaviour, and emotions are never punished.** Aggression, insults, deliberate provocation and unsafe behaviour have boundaries and consequences. |
| D41 | **Record 😢 for:** insulting parents or siblings; name-calling; deliberately teasing or provoking a sibling (especially continuing after being asked to stop); hitting, pushing or physically hurting someone; throwing objects in anger (even if not aimed at someone); persistent demanding or aggressive shouting to force compliance (especially after a calm reminder). |
| D42 | **Do NOT automatically record 😢 for:** crying or feeling angry; expressing disappointment or frustration; shouting "I don't understand!" when overwhelmed by homework; being unable to process explanations during emotional overload; struggling with homework; simply disagreeing with a parent; failing to complete a chore (already handled by pocket money). |
| D43 | Parents use **judgment** (age, emotional state, circumstances). **One continuous incident = at most ONE 😢**, however many behaviours occur. Give a **calm warning and a chance to stop** when appropriate; **dangerous behaviour requires immediate intervention**. These are parent guidelines, not app logic. |
| D44 | Each child has an **independent weekly 😢 counter**. The counting week is **Sunday–Saturday, Israel local time**, and the active count **resets automatically at the start of each Sunday**. A 😢 counts toward the week in which it is **recorded** (see D57). |
| D45 | **Threshold: 3 😢** within the counting week. |
| D46 | Reaching the threshold: the system **records a consequence as due**; **parents see a prominent in-app banner** (D56); the consequence is **one day without recreational tablet use** (educational or school use is allowed); parents **select the date** and **mark it Completed** after it has taken place (D58). |
| D47 | After a consequence is registered, **counting continues** within the same week toward another threshold of three. |
| D48 | A **pending consequence survives the weekly reset** until it is fulfilled. |
| D49 | Consequences **never** deduct hearts or pocket money, automatically or otherwise. |
| D50 | **Only parents** see 😢 records, counters and consequences. Children never see them, and their tablets never receive negative-behaviour notifications. |
| D51 | Parents can **correct or remove** erroneous 😢 records, with an audit history. The system must **avoid double counting and duplicate consequences**. |
| D52 | Parents should also **reward improved behaviour with ❤️**, for example: expressing frustration in words instead of throwing; asking for a break; calming down and returning to a hard task; stopping a conflict before it escalates; respecting a sibling's request to stop teasing. These are **examples only**, not app categories. |
| D53 | **Keep it extremely simple:** 😢 stays a **single tap** with an optional note. Accumulation, the weekly reset, the banner and cancellation after corrections are automatic; parents only select the tablet-free date and mark it Completed. |
| D54 | **(Q12) Removing a mistaken 😢 after a consequence was triggered:** if the threshold of three is no longer met, a consequence that **isn't Completed is cancelled automatically**. A consequence whose tablet-free day **already happened** stays in the history. An **audit trail** of the correction is kept. **No compensatory rewards or deductions.** |
| D55 | **(Q13) No tablet control:** the app must **not** block or control a child's tablet. It only tracks consequences and informs parents; **parents enforce** the tablet-free day themselves. |
| D56 | **(Q14) Parent alert:** a **prominent in-app banner on both parents' devices**, for example "Naomi has reached 3 sad faces. One tablet-free day is due." **No push notifications** for this feature. Children never see these alerts or the records. |
| D57 | **(Q16) Counting week:** a 😢 counts toward the week in which the parent **records it in the app** (Israel local time, Sunday–Saturday), not necessarily the incident date. **No incident-date selection** in the one-tap flow. |
| D58 | **(Q15) Scheduling and completion:** parents **select the date** of the tablet-free day, **see the pending consequence** in the parent interface, and **mark it Completed** after the day has taken place. An unfinished consequence **stays pending when a new week begins**. Only recreational use is restricted; educational and school use stay allowed. |
| D59 | **(Q17) Duplicate records by both parents:** each child's parent card shows **"Last 😢: who, when"** (for example "Last 😢: Dad, 15 minutes ago"), like the "Last ❤️" indicator. Another 😢 is **not blocked automatically**, because separate incidents can happen close together. The rule stays: one continuous incident gets at most one 😢. |
| D60 | **(Q18) Phase:** the weekly 😢 accumulation and consequence system is implemented in **Phase 2**, together with the weekly calendar, daily tasks, Friday pocket money, money history and purchases, and the 19:30 tablet reminders. |

### Phase 2 answers — confirmed before implementation

| # | Decision |
|---|---|
| D61 | **(Q1) Pay period: Friday → Thursday.** The payment on Friday covers the task days from the previous Friday through Thursday (six task days). That Friday's own task counts toward the next payment. **Superseded by D67 (Sunday–Thursday, paid that Friday).** |
| D62 | **(Q2) Excused days:** a parent can excuse a child's day (sick, holiday, trip). Its tasks are removed from the expected total, so pay isn't reduced. **Extended by D68.** |
| D63 | **(Q4) 19:30 reminder on Sunday–Friday only**, not on Saturday. **Superseded by D69.** |
| D64 | **(Q6) Children see** their pocket-money **balance plus a simple history** of entries. |

### Phase 2 adjustments — confirmed after review

| # | Decision |
|---|---|
| D65 | **Sad-face recount rule confirmed:** if a consequence was already completed and a 😢 is later removed, reaching three again in the same week does **not** trigger another consequence. The next threshold is six. |
| D66 | **Mandatory tasks run Sunday–Thursday only.** Friday and Saturday are regular days off: no mandatory tasks and no task reminders. Hearts and 😢 work all seven days. |
| D67 | **Friday remains pay day**, covering that week's Sunday–Thursday. The weekly maximum stays **20 ₪ per child**. |
| D68 | Parents can excuse **a single day or a range of dates** from the calendar, for **one child or both children at once**. Excused days never reduce pay. **If the entire week is excused, the child receives the full weekly payment.** |
| D69 | **Task reminders** use each task's own reminder time, Sunday–Thursday only, and are **suppressed on excused days**. |
| D70 | Parents **edit tasks in the app**: name, weekdays and reminder time, plus adding and removing. No config files, no rebuild. **Changes never retroactively affect previous days or completed payment periods.** |
| D71 | Before Phase 3: connect the app to the family's own Firebase project, install it on the four devices, and test Phase 2 in real life. **Phase 3 starts only after explicit approval following that test.** |

---

## Rejected or removed ideas

| Idea | Why it was dropped |
|---|---|
| Heart → money conversion (10 ❤️ = 5 ILS) | It puts a price on kindness and merges the two systems. Replaced by the family-activity reward. |
| Multiple reward tiers (5/10/15/25) | Unnecessary complexity. One rule: 20 hearts. |
| Team jar / shared sibling reward / joint "🤝 conflict resolved" event | Unnecessary. Each child progresses independently, and rewards already benefit the whole family. |
| Purchased gifts as rewards | The reward is the privilege of choosing a family activity. |
| Weekly behavioural goals, rotating targets, scoring systems, extra currencies | Against the simplicity goal. |
| Task weights / difficulty levels | Tasks are binary and all count equally. |
| Partial credit, "done after reminder" scoring, quality ratings | Tasks are strictly Done / Not Done. |
| Children marking tasks as done (pending approval) | Only parents confirm completion. |
| A "Repair" event type, pattern heatmaps, parent "noticing ratio", interest or savings jars, savings goals | Considered in consultation, not requested. Out of scope unless asked for later. |
| Monthly calendar | Replaced by a weekly calendar. |
| Restricting tidying to a child's own belongings | Rejected: tidying shared spaces, including others' belongings, is intentional and reciprocal. |
| A PIN-based "parent mode" on child tablets | Insecure. Parents use their own phones. |
| Behaviour subcategories or achievement categories for ❤️ / 😢 | Examples are guidance for parents, not app categories. Keep it simple. |
| Special behaviour challenges, behaviour progress trackers, extra rewards for improved behaviour | Improved behaviour is recognised with the normal ❤️ only. |
| A child-facing punishment dashboard or negative notifications on tablets | 😢 data and consequences are for parents only. |
| Deducting hearts or money as a consequence | Consequences are a day without recreational tablet use, never deductions. |
| Recording 😢 for emotions (crying, anger, frustration, overload) | Emotions are not punished; only specific behaviours are. |
| Complicated consequence workflows | Counting is automatic; parents only select the date and mark Completed. |
| Automatically blocking or controlling the child's tablet (Q13) | The app only tracks and informs; parents enforce the tablet-free day. |
| Push notifications for 😢 consequences (Q14) | An in-app banner on both parent phones is enough. |
| Selecting an incident date when recording 😢 (Q16) | It would break the one-tap flow. The recording week counts. |
| Automatically blocking a second 😢 shortly after another (Q17) | Separate incidents can happen close together. The "Last 😢" hint helps parents avoid duplicates instead. |
| Compensatory rewards or deductions when a 😢 is corrected (Q12) | Corrections only cancel a not-yet-completed consequence and keep the audit trail. |
| Expo Go for the family's devices | It can't run native Firebase. A standalone APK is used instead. |

---

## Implementation choices made in Phase 1

These were made by Claude while implementing Phase 1, within the agreed spec. They can be changed if the family prefers otherwise.

| # | Choice | Where |
|---|---|---|
| I1 | Roles come from Firebase Auth **custom claims** (`familyId`, `role`, `childId`), which only the admin bootstrap script can set. | `functions/scripts/bootstrap.ts`, `firestore.rules` |
| I2 | **Email + password** sign-in for all four accounts. Tablet emails don't need to be real inboxes. Public sign-up must be disabled in the Firebase console. | `src/app/sign-in.tsx` |
| I3 | Hearts and 😢 are stored in **separate collections** (`hearts`, `sadEvents`), so a mistaken query can never expose 😢 to a child. | `firestore.rules` |
| I4 | Hearts are counted **only by a Cloud Function**, in a transaction, idempotently. Clients can never write totals. | `functions/src/applyHeart.ts` |
| I5 | At the threshold, progress is set to **exactly 0**, and the reward document gets the **same ID as the heart that completed it** (so it can't be duplicated). | `functions/src/heartLogic.ts` |
| I6 | Removing a heart **never revokes** an earned reward. Progress is clamped at 0. | `functions/src/heartLogic.ts` |
| I7 | The threshold is stored in `families/{id}/settings/config.heartThreshold` (default 20). There is no in-app editor. | bootstrap, `applyHeart.ts` |
| I8 | A **1.2-second double-tap guard** per button, a fresh unique ID per tap, and rules that reject re-creating an existing ID. | `src/components/ChildCard.tsx`, `firestore.rules` |
| I9 | The Undo / Add-note bar stays for **9 seconds**. Undo is stored as a removal with the reason "ביטול מיידי" ("immediate undo"). | `src/app/parent/index.tsx` |
| I10 | The record date (`localDate`) is computed **in Israel time** with a self-contained daylight-saving calculation (no reliance on device time zone or Intl). | `src/lib/dates.ts` |
| I11 | Right-to-left layout is **forced natively** (`expo-localization` `forcesRTL: true`). Russian (left-to-right) will need a runtime direction switch in Phase 3. | `app.config.ts` |
| I12 | **Feminine Hebrew** in child-facing texts. | `src/i18n/index.ts` |
| I13 | App display name **"Family Rewards"**; in-app title **"הלבבות שלנו"** ("Our Hearts"); Android package **`app.familyrewards.home`**. | `app.config.ts`, i18n |
| I14 | Cloud Functions region **`europe-west1`** (close to Israel); `maxInstances: 2`, 256 MiB, to keep costs tiny. | `functions/src/index.ts` |
| I15 | The celebration shows **once per earned reward per tablet**, remembered with on-device storage (AsyncStorage). | `src/app/child/index.tsx` |
| I16 | **Sign-out:** a 3-second long press on the greeting (child tablet); tapping the butterfly in the header (parent phone). Both ask for confirmation. | child and parent screens |
| I17 | Each child has her own accent colour, chosen by order: lavender for Arbel, peach for Naomi. Font: Rubik. | `src/theme.ts` |
| I18 | The child screen shows the last 12 visible hearts. Parent history loads up to 100 records per tab. | screens |

### Phase 2 implementation choices

| # | Choice | Where |
|---|---|---|
| I19 | **(Q3, default)** Weekly pay rounds to the nearest whole shekel, with an exact half rounding up. With full weeks (12 or 6 tasks) a half can't occur; it only matters with excused days. | `functions/src/logic/week.ts` |
| I20 | **(Q5, default)** No separate dishwasher reminder. Only tasks with `"reminder": true` (the two 19:30 room checks) appear in the 19:30 notification. | `family.example.json`, `src/lib/reminders.ts` **Now editable in the app (D70).** |
| I21 | **(Q7, default)** Tasks are defined in the family setup file and written by the bootstrap script. There is no in-app task editor. `"active": false` ends a task on that day. | `functions/scripts/bootstrap.ts` **Superseded by D70 (task management in the app).** |
| I22 | **(Q8, default)** Each task has a `startDate` (set when first created) and an optional `endDate`. It counts only between them, so mid-week changes affect only the days after the change. To change a schedule, add a task with a new id. | `week.ts`, bootstrap **Superseded by D70/I33.** |
| I23 | Calendar, pay periods and payout logic live in **one pure file shared by the server and the app** (`functions/src/logic/week.ts`, imported in the app as `@shared/week`), so the parent's preview always matches what the server pays. | `tsconfig.json` |
| I24 | Parents confirm weekly pay **on or after Friday**. The banner lists unpaid Fridays from the last three weeks, oldest first, with a preview and the covered dates. The server recalculates the amount and sets `paidThrough`, which locks those days for task and excused-day changes. | `ParentBanners.tsx`, `applyPayout.ts`, rules |
| I25 | Money is in **agorot** (integers). Purchases and corrections need a short description; bonuses don't. Entries are applied or rejected by the server in a transaction; a rejected entry stays visible to parents ("נדחה – אין מספיק כסף", rejected: not enough money) and is hidden from children. There is no editing or deleting; mistakes are fixed with a correction entry. | `applyMoneyEntry.ts` |
| I26 | The tablet-free date is chosen from **today plus the next six days** (chips), and can be changed until it is completed. The **Completed** button appears once the chosen day has arrived. The rules also allow completing a `due` consequence, but the app always asks for a date first. | `ParentBanners.tsx` |
| I27 | **Derived rule (applied D54 + D51):** a completed consequence keeps "using up" its group of three in that week. A correction followed by a recount to three doesn't create a duplicate; the next consequence comes at six. | `functions/src/sadLogic.ts` **Confirmed by the family: D65.** |
| I28 | The 19:30 reminders are **local notifications** scheduled with the tablet's clock and the default sound, on an Android channel "תזכורות סידור" (tidy-up reminders). They are rescheduled each time the child's app opens, and cancelled on sign-out. | `src/lib/reminders.ts` **Superseded by I31.** |
| I29 | **RTL details:** date ranges use an ASCII hyphen (an en dash would swap the dates in Hebrew text); amounts are wrapped in a left-to-right isolate so "−13 ₪" stays together; Hebrew arrows point left (←). | `src/i18n`, `src/lib/money.ts` |
| I30 | ESLint (`eslint-config-expo`) is set up via `npx expo lint` and passes with zero problems. | `eslint.config.js` |
| I31 | **Reminders (replaces I28):** the tablet plans the next **28 days** with the shared `planReminders()`, skipping Friday, Saturday and excused days, grouped by reminder time. Each reminder is a one-off local notification at that date and time. The plan is rebuilt while the child's app is open. The app asks once for Android "Alarms & reminders" (`SCHEDULE_EXACT_ALARM`) so reminders arrive on the minute. | `src/lib/reminders.ts`, `week.ts` |
| I32 | **Excuse ranges** are written in one atomic batch per save, one document per child per date. Friday, Saturday and days in paid weeks are skipped. The range is picked as "from the selected day until …" with chips for up to 28 days; the same sheet can cancel excuses. | `ExcuseSheet.tsx`, `data.ts` |
| I33 | **Task versions:** name, label and reminder time are updated in place. A **weekday change** ends the task today and creates a new version starting **tomorrow** (atomic batch). Removing sets `endDate` = today. New tasks start today. The rules require start and end dates to be today or later (with a few hours' tolerance around Israeli midnight) and after the last paid day; weekdays and start dates can't be edited in place. | `TaskManager.tsx`, `firestore.rules` |
| I34 | **Pay period now Sunday → Thursday** (`periodForFriday` = F−5 … F−1). A week whose scheduled task-days are all excused pays the full maximum; a week with no scheduled tasks at all pays 0 and isn't offered for confirmation. | `week.ts` |
| I35 | The bootstrap script **creates tasks only if they don't exist**, so it never overwrites edits made in the app. Task fields are now `reminderTime` ("HH:MM" or null) and an optional `time` label. | `bootstrap.ts` |

---

## Resolved questions

| # | Question | Resolution |
|---|---|---|
| Q1 | Accounting period for the Friday payment | Resolved → **D61** (Friday → Thursday) |
| Q2 | Sick days, holidays, trips | Resolved → **D62** (parents can excuse a day) |
| Q3 | Exact half shekel | Default chosen → **I19** (round half up) |
| Q4 | 19:30 reminder on Saturday? | Resolved → **D63** (Sunday–Friday only) |
| Q5 | Dishwasher reminder? | Default chosen → **I20** (no) |
| Q6 | Children's money view | Resolved → **D64** (balance plus simple history) |
| Q7 | In-app task management | Default chosen → **I21** (setup file and script, no editor) |
| Q8 | Mid-week task changes | Default chosen → **I22** (start and end dates; past weeks unchanged) |
| Q12 | Removing a 😢 after a consequence became due | Resolved → **D54** (auto-cancel if not Completed; completed stays in history; audit trail; no compensation) |
| Q13 | Should the app technically restrict the tablet? | Resolved → **D55** (no; tracking and informing only, parents enforce) |
| Q14 | How are parents alerted? | Resolved → **D56** (in-app banner on both parent devices; no push) |
| Q15 | What do parents record for a consequence? | Resolved → **D58** (select the tablet-free date; mark Completed afterwards) |
| Q16 | Which date decides the counting week? | Resolved → **D57** (the week it is recorded, Israel time; no incident-date selection) |
| Q17 | Avoiding duplicate records by both parents | Resolved → **D59** ("Last 😢: who, when" hint; no automatic blocking) |
| Q18 | Which phase? | Resolved → **D60** (Phase 2) |

## Open questions (not decided — do not assume)

| # | Question | Notes and options (no decision made) |
|---|---|---|
| Q9 | How do family-activity scheduling details work: one free-text activity plus a date? Is a time needed? Can it be rescheduled or cancelled? | Phase 3. |
| Q10 | How does the language switch work on each device (who can change it, and where), given RTL↔LTR requires an app restart? | Phase 3. |
| Q11 | Should the app icon and splash art follow a specific idea (a heart, a butterfly, the family's choice)? | Phase 3. |
