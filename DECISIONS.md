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
| D22 | Tasks repeat **Sunday through Friday. Saturday is excluded** from paid tasks. Hearts can still be awarded on Saturday. |
| D23 | **Arbel:** unload the dishwasher (during the day, before evening), and check and tidy the playroom (19:30). |
| D24 | **Naomi:** check and tidy the living room **and** bedroom as **ONE combined task** (19:30). |
| D25 | **Do not invent tasks** to equalise the number of tasks between the children. |
| D26 | Tidying shared spaces includes **other family members' belongings**. This is intentional and reciprocal. |
| D27 | **Only parents** confirm task completion, and they can correct previous days **until the weekly payout is finalised**. |
| D28 | **Daily 19:30 notification** on each child's tablet (Israel time), preferably a local scheduled notification with a gentle sound. Example text: "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋") |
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

Note: in Phase 1, 😢 records are stored (`sadEvents`), shown only to parents, and can be removed with an audit trail.
**No server logic processes them yet.** There are no counts, weekly reset, consequences, banners or "Last 😢" hint yet (D44–D60 are planned for Phase 2).

---

## Resolved questions

| # | Question | Resolution |
|---|---|---|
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
| **Q1** | **What exact accounting period does the Friday payment cover?** | Tasks run Sunday–Friday and payment is on Friday, so the period must be defined. Options discussed (none chosen): **(a)** Friday→Thursday: the payment covers the six task days ending Thursday, and that Friday's task counts toward next week. **(b)** Sunday→Friday: paid after Friday's 19:30 check is confirmed (for example Friday night). **(c)** Another rule the family prefers. The UI must show the covered period clearly. |
| Q2 | How are sick days, holidays, travel or days when a task doesn't apply handled? | The final spec defines binary tasks but not excused days. Options: count them as not done; let parents mark a day "not applicable" (removed from expected); or ignore it for now. |
| Q3 | What happens when a payment is exactly halfway between two shekels? | The proposed default is to round half up (standard rounding). With 12 or 6 expected tasks and a 20 ILS maximum, an exact .5 can't occur, so this only matters if excused days or tasks change. |
| Q4 | Does the 19:30 reminder fire on Saturday too? | The spec says "daily", but Saturday has no paid tasks. |
| Q5 | Does Arbel get a reminder for the dishwasher task (during the day), or only the 19:30 playroom reminder? | The spec only defines the 19:30 room reminder. |
| Q6 | Do children see their full money history, or only their balance? | The final spec lists "her own pocket-money balance". |
| Q7 | How much task management do parents need in the app (create, edit, pause, remove) versus the three fixed tasks? | Original requirements mention it. The final spec lists the three tasks. |
| Q8 | What happens when a task is changed or paused mid-week? | Affects expected-task counts. |
| Q9 | How do family-activity scheduling details work: one free-text activity plus a date? Is a time needed? Can it be rescheduled or cancelled? | Phase 3. |
| Q10 | How does the language switch work on each device (who can change it, and where), given RTL↔LTR requires an app restart? | Phase 3. |
| Q11 | Should the app icon and splash art follow a specific idea (a heart, a butterfly, the family's choice)? | Phase 3. |
