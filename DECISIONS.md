# Decisions Log

This file records what the family decided, what was rejected, what the implementation chose on its own, and what is still open.
Product behaviour is described in [PRODUCT_SPEC.md](PRODUCT_SPEC.md); what is built is in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

**How to read it:**
- The "current" tables contain only rules **in force today**.
- Decisions that a later decision replaced are listed separately under [Superseded decisions](#superseded-decisions-history-only), for history only.
- Numbers (D…, I…, Q…) never change, so other documents can refer to them.

## How we got here

1. **Consultation round 1.** A broad concept was proposed: two reward systems, configurable tiers, heart→money conversion and more.
   Claude reviewed it critically and recommended simplifying, especially around paying children for kindness.
2. **Round 2: simplification.** The family decided the goal is **behavioural improvement**, with a simple system both parents can keep up with.
3. **Final specification.** Rules for hearts, the 20-heart reward, the weekly calendar, binary tasks, reminders, Friday pocket money,
   design and phases were fixed. **Phase 1 was approved and implemented.**
4. **Project documentation** was written so work can continue on another computer.
5. **Sad-face policy.** The family defined when to record 😢 (behaviour, not emotions) and the weekly rule:
   3 😢 in a Sunday–Saturday week means one tablet-free day.
6. **Sad-face details resolved** (Q12–Q18) and assigned to Phase 2.
7. **Phase 2 implemented**, after the family answered Q1, Q2, Q4 and Q6. Claude chose simple defaults for Q3, Q5, Q7 and Q8.
8. **Phase 2 adjustments** after review:
   - tasks Sunday–Thursday, with Friday and Saturday off;
   - excused date ranges for one or both children, and full pay for a fully excused week;
   - reminders suppressed on excused days;
   - task editing in the app, without retroactive effects;
   - the sad-face recount rule confirmed (D65–D71).
9. **Next (D71):** set up the family's Firebase project, install the APK on the four devices and test Phase 2 in real life.
   **Phase 3 starts only after the family explicitly approves that test.**
10. **8 December 2026:** a required reason for every reminder (D87) and a to-do list for the parents,
    with Mom as Super Admin and a push notification 30 minutes before a dated task (D88–D90).
    Implemented and tested; **not deployed** until the family approves.
11. **15 December 2026:** money from chores is credited to the balance **the moment a parent confirms a chore** (D99);
    Friday only locks the week. Implemented and tested; **not deployed and not migrated** until the family reviews it.

---

## Current product decisions

### General, hearts and rewards

| # | Decision |
|---|---|
| D1 | The primary goal is **behavioural improvement**: arguing less, treating each other better, regulating emotions, responsibility for the shared home. |
| D2 | **Simplicity is a core requirement.** Very little daily administration. |
| D3 | One family, **four Android devices**: two parent phones with full admin, two child tablets with read-only access to their own data. |
| D4 | **Separate authenticated accounts** for each parent and each child. Parent credentials are never shared with the children. |
| D5 | Permissions are **enforced by the backend** (security rules and server logic), not just hidden in the UI. |
| D6 | Parents award **exactly one ❤️ per tap**, with an optional short note. |
| D7 | Hearts recognise **genuine improvement, not perfection**, including individual self-regulation (for example Naomi calming down instead of kicking). |
| D8 | Parents can record **😢** with a note *(required since D87: "סיבת התזכורת")*. |
| D9 | 😢 **never subtracts hearts or money.** |
| D10 | 😢 records and statistics are **visible to parents only.** Children see their hearts, progress and **positive notes**, and **never** negative records. |
| D11 | **Undo** and a reliable **correction history**. Nothing is deleted. |
| D12 | **Prevent accidental duplicate transactions.** |
| D13 | **Exactly 20 hearts** per child earns a reward. It is the same threshold for both children. |
| D14 | At 20 hearts the reward is **created automatically**, and the child's progress **resets to 0** and keeps counting. |
| D15 | The reward is the **right to choose an activity for the whole family**. Everyone participates. |
| D16 | The earned reward stays **pending until the activity takes place**. Parents record the activity, schedule it, and mark it completed. *(Scheduling is Phase 3.)* |
| D17 | **No purchased gifts, no heart-to-money conversion, no team jar, no shared balance, no additional reward tiers.** |
| D18 | Each child accumulates hearts **independently**, but the rewards benefit the whole family. |

### Calendar, tasks, reminders and pocket money

| # | Decision |
|---|---|
| D19 | The calendar is **weekly** (Sunday to Saturday, with navigation between weeks), **not monthly**. |
| D20 | Selecting a day shows hearts, positive notes, tasks and status, plus 😢 **for parents only**. |
| D21 | Household tasks are **binary: Done / Not Done**. No partial credit, quality scores or behaviour ratings. |
| D66 | **Mandatory tasks run Sunday–Thursday only.** Friday and Saturday are regular days off: no mandatory tasks and no task reminders. Hearts and 😢 work all seven days. |
| D23 | **Arbel:** unload the dishwasher (during the day, before evening), and check and tidy the playroom (reminder 19:30). |
| D78 | **Naomi has two separate default chores:** "לסדר את הסלון" (tidy up the living room) and "לסדר את חדר השינה" (tidy up her bedroom), each with its own checkbox and the 19:30 reminder. Existing families are migrated with a one-time script; earlier days keep the old combined chore. |
| D25 | **Do not invent tasks** to equalise the number of tasks between the children. |
| D26 | Tidying shared spaces includes **other family members' belongings**. This is intentional and reciprocal. |
| D27 | **Only parents** confirm task completion, for **today or an earlier day**, and they can correct previous days **until that week is locked** (Friday 06:00). Since D99 a chore can't be confirmed ahead of time. |
| D70 | Parents **edit tasks in the app**: name, weekdays and reminder time, plus adding and removing. No config files, no rebuild. **Changes never retroactively affect previous days or completed payment periods.** |
| D77 | **Chores are fully configurable by parents** on a "משימות הבית" screen (and per child): add, edit, **delete any chore including the defaults**, and **assign or move a chore to a specific child**. Stored in Firestore and synced to all devices. Only parents manage and mark chores; children are read-only. **New chores, weekday changes and moves start tomorrow; deleting takes effect today.** Editing or deleting never changes earlier days, their checkmarks or money already earned. |
| D28 | Task reminders are **local notifications on each child's tablet** with a gentle sound. Text: "הגיע הזמן לבדוק שהכול מסודר! 🦋" ("Time to check that everything is tidy! 🦋"). |
| D69 | **Task reminders** use each task's own reminder time, **Sunday–Thursday only**, and are **suppressed on excused days**. |
| D68 | Parents can excuse **a single day or a range of dates** from the calendar, for **one child or both children at once**. Excused days never reduce pay. **If the entire week is excused, the child receives the full weekly payment.** |
| D29 | **Up to 20 ₪ per child per week** from household tasks. |
| D80 | **Per-chore earning (7 Dec 2026, replaces D75's all-or-nothing day):** each Sunday–Thursday day is worth **4 ₪** (20 ₪ ÷ 5), **divided evenly among that day's chores**, and **each completed chore earns its share** (1 chore 4 ₪, 2 chores 2 ₪ each, 4 chores 1 ₪ each). Shares are whole agorot; when 4 ₪ doesn't divide evenly, the first chores in list order get one agora more, so a fully done day is always exactly 4 ₪ (3 chores: 1.34 + 1.33 + 1.33). Max 4 ₪ a day and 20 ₪ a week. An excused day counts as the full 4 ₪. A day with no chores earns nothing. The week's running total is shown separately from the balance. Each child is evaluated independently. |
| D81 | **What the child sees** *(updated by D99)*: on the tablet's home tab, today's chores with their status **and what each is worth** ("2 ₪", and "+2 ₪" in green with the green checkmark once done), this week's earnings ("X מתוך 20 ₪" with five day boxes showing the amount of partly done days), and the **available balance**, all separate. Everything updates immediately. **No daily "הרווחת היום" line or bar** (removed by D99). |
| D32 | Parents can record **purchases, bonuses and corrections**. There is a complete financial history, and only parents change balances. |
| D33 | **A purchase can never take the balance below zero** (it is refused). *Since D99 the balance can go below zero in one case only: a parent unticks a chore whose money was already spent; the history shows why.* |
| D64 | **(Q6) Children see** their pocket-money **balance plus a simple history** of entries. |

### Sad faces (😢) and the tablet-free day — ✅ implemented in Phase 2

| # | Decision |
|---|---|
| D40 | Purpose of 😢: help the girls learn appropriate behaviour and emotional regulation. **Emotions are distinguished from behaviour, and emotions are never punished.** Aggression, insults, deliberate provocation and unsafe behaviour have boundaries and consequences. |
| D41 | **Record 😢 for:** insulting parents or siblings; name-calling; deliberately teasing or provoking a sibling (especially continuing after being asked to stop); hitting, pushing or physically hurting someone; throwing objects in anger (even if not aimed at someone); persistent demanding or aggressive shouting to force compliance (especially after a calm reminder). |
| D42 | **Do NOT automatically record 😢 for:** crying or feeling angry; expressing disappointment or frustration; shouting "I don't understand!" when overwhelmed by homework; being unable to process explanations during emotional overload; struggling with homework; simply disagreeing with a parent; failing to complete a chore (already handled by pocket money). |
| D43 | Parents use **judgment** (age, emotional state, circumstances). **One continuous incident = at most ONE 😢**, however many behaviours occur. Give a **calm warning and a chance to stop** when appropriate; **dangerous behaviour requires immediate intervention**. These are parent guidelines, not app logic. |
| D44 | Each child has an **independent weekly 😢 counter**. The counting week is **Sunday–Saturday, Israel local time**, and the active count **resets automatically at the start of each Sunday**. |
| D45 | **Threshold: 3 😢** within the counting week. |
| D46 | Reaching the threshold: the system **records a consequence as due**; **parents see a prominent in-app banner** (D56); the consequence is **one day without recreational tablet use** (educational or school use is allowed); parents **select the date** and **mark it Completed** after it has taken place (D58). |
| D47 | After a consequence is registered, **counting continues** within the same week toward another threshold of three. |
| D48 | A **pending consequence survives the weekly reset** until it is completed. |
| D49 | Consequences **never** deduct hearts or pocket money, automatically or otherwise. |
| D50 | **Only parents** see 😢 records, counters and consequences. Children never see them, and their tablets never receive negative-behaviour notifications. |
| D51 | Parents can **correct or remove** erroneous 😢 records, with an audit history. The system must **avoid double counting and duplicate consequences**. |
| D52 | Parents should also **reward improved behaviour with ❤️**, for example: expressing frustration in words instead of throwing; asking for a break; calming down and returning to a hard task; stopping a conflict before it escalates; respecting a sibling's request to stop teasing. These are **examples only**, not app categories. |
| D53 | **Keep it extremely simple:** 😢 stays a **single tap** with an optional note *(since D87 a reminder asks for a short reason in one sheet with quick picks; a heart's note stays optional)*. Accumulation, the weekly reset, the banner and cancellation after corrections are automatic; parents only select the tablet-free date and mark it Completed. |
| D54 | **(Q12)** Removing a mistaken 😢: if the threshold of three is no longer met, a consequence that **isn't Completed is cancelled automatically**. A consequence whose tablet-free day **already happened** stays in history. An **audit trail** is kept. **No compensatory rewards or deductions.** |
| D55 | **(Q13) No tablet control:** the app never blocks or controls a child's tablet. It tracks and informs; **parents enforce** the tablet-free day. |
| D56 | **(Q14) Parent alert:** a **prominent in-app banner on both parents' devices**, for example "Naomi has reached 3 sad faces. One tablet-free day is due." **No push notifications.** |
| D57 | **(Q16) Counting week:** a 😢 counts toward the week in which the parent **records it** (Israel time, Sunday–Saturday). **No incident-date selection.** |
| D58 | **(Q15)** Parents **select the date** of the tablet-free day, **see the pending consequence**, and **mark it Completed** after the day has taken place. |
| D59 | **(Q17)** Each child's parent card shows **"Last 😢: who, when"**, like "Last ❤️". Another 😢 is **not blocked automatically**. |
| D60 | **(Q18)** The weekly 😢 system is part of **Phase 2** (implemented). |
| D83 | **Children see their own weekly warnings (7 Dec 2026, replaces D50):** so the girls can notice their behaviour and improve it before a consequence. Each child's tablet home shows a calm section (heading changed by D85 to **"תמיד אפשר לתקן 🌱"**): **three reminder marks**, "1 מתוך 3 תזכורות", "3 תזכורות = יום אחד ללא טאבלט", that the count restarts every Sunday, and any tablet-free day still to come ("יום ללא טאבלט: יום רביעי 09.12", or "ההורים יבחרו את היום"), also from an earlier week. It updates by itself when a parent adds or removes a warning. **Read-only**, only her own; **the reasons stay with the parents**; still **no notifications** on the tablets. Informative, not frightening: no sad faces, no red, nothing in the garden, hearts or money changes. |
| D84 | **😢 becomes "תזכורת" (reminder)** (first called "אזהרה"; renamed on 8 Dec 2026 on both the tablets and the parent phones, D85) with a neutral mark (a soft lavender-grey disc with a rounded "!"), on the parent phones too. The rules are unchanged (D44–D49, D51–D58): one tap with a short reason (required since D87), a weekly counter per child, 3 in a Sunday–Saturday week = one tablet-free day, the counter restarts on Sunday while an open day stays, removal of a mistake (with automatic cancellation of a not-yet-completed day), parents choose the day and mark it completed; since D85–D86 also resolving and a fresh start. Each child's History → תזכורות shows all reminders with dates and reasons and every tablet-free day: when it was triggered, the chosen day, completed or cancelled. Completely separate from hearts, the gardens, chores, allowance and rewards. |
| D85 | **Mistakes can be put right (8 Dec 2026). This is a central requirement, not an extra:** the girls should learn that a mistake can be corrected, not that warnings and punishments only pile up. Wording: **"תזכורת"** everywhere (children and parents), heading **"תמיד אפשר לתקן 🌱"** with **"כל יום הוא הזדמנות חדשה לבחור אחרת"** under it. When a girl genuinely corrects her behaviour, a parent taps **"תוקן 🌱"** on that reminder (optional private note: what she did). A resolved reminder **no longer counts toward three**; her tablet shows a green box **"הצלחת לתקן!" / "כל הכבוד על המאמץ!"** with how many she put right this week, with a small pop when a new one arrives. Resolving is **different from "ניתנה בטעות"** (given by mistake, D54), and the parent history shows the two differently (who and when; reason or note). **Resolving never cancels a tablet-free day that was already triggered**: the day card says how many of its three were put right, and **parents decide** whether to keep it or tap **"ביטול היום"**. |
| D86 | **Fresh start after the day (8 Dec 2026, replaces D65):** when a tablet-free day is marked completed, **its three reminders are cleared**: the marks go back to zero and the tablet says **"התחלה חדשה! הספירה מתחילה מאפס"**. Only that day's three are cleared; a reminder given meanwhile still counts. Three new reminders later in the same week make a new day (no more "next one only at six"). A day that parents cancel also clears its three, and those never bring the day back. Everything stays visible in the parent history ("נמחקה אחרי היום ללא טאבלט"). The Sunday restart (D47) is unchanged. |

### Reminder reason and the parents' to-do list — ✅ implemented 8 December 2026, not deployed yet

| # | Decision |
|---|---|
| D87 | **Every new reminder needs a reason (8 Dec 2026).** Tapping "תזכורת" opens a sheet with a required field **"סיבת התזכורת"** and four quick picks (**זרקה חפצים · דיברה בצורה לא מכבדת · הרביצה לאחותה · לא הקשיבה לאחר מספר בקשות**) that fill the field and can still be edited. The reminder is recorded only with a reason; empty or spaces-only text is refused **by the app and by the security rules**. The reason is stored with the reminder (`note`) and shown in a clear box "סיבת התזכורת" in the parents' history; it can be edited later but never emptied. **Older reminders without a reason stay valid**: the history says "לא נרשמה סיבה (תזכורת ישנה)", and they can still be put right, removed or given a reason. Nothing else changes: counting, putting right, cancellation, the fresh start and the tablet-free day work exactly as before (D44–D58, D83–D86); children still never see reasons; the note when putting it right stays optional, and so does a heart's note. |
| D88 | **Mom is the Super Admin; Dad keeps every parent permission (8 Dec 2026).** A new parents-only to-do list, **completely separate from the children** (no allowance, hearts, gardens, reminders, rewards or anything on the tablets). **Mom** can create, edit, assign, delete and view tasks for Dad, and sees their status on her home screen ("המשימות של אבא"). **Dad** sees "המשימות שלי" on his home screen; he can **add his own tasks** and edit or delete only those; he **can't change or delete a task Mom gave him**. **Dad or Mom** may mark a task done and undo it. Enforced by the **security rules** (and the server), not only by the screens. Children can't read the list. The Super Admin is set once by the setup script (`"superAdmin": true` on Mom in `family.json`); at most one person, never a child. |
| D89 | **A simple to-do list (8 Dec 2026):** a title (required), an optional description, and an **optional date and time**. **No repeats and no resets**: a task stays open until someone marks it done. A task **past its time stays open**, highlighted "באיחור", and is **never removed automatically**. Done tasks move to a separate collapsible **"הושלמו"** history (who marked it, when) and can be reopened. Deleting asks for confirmation. **A dated task sends one push notification to Dad's phone 30 minutes before**, e.g. "תזכורת: בעוד 30 דקות — לאסוף את הילדות"; it works with the app closed, is **cancelled** when the task is done or deleted, **moves** when the time changes, and goes **only to Dad's devices** (the assignee). A task created less than 30 minutes before its time notifies **immediately** with the real remaining minutes; a task already past its time notifies nothing. **Undated tasks never notify.** The children's reminders still never send push notifications (D56 unchanged). |
| D90 | **Event-driven notifications with Google Cloud Tasks, at least once (8 Dec 2026).** **No polling and no every-minute job:** saving a task schedules one Cloud Task for its notification time, and only then does anything run. Before sending, the server checks the task is still open and the notification still matches its current date and time. The family chose **reliability over perfect de-duplication: "better a duplicate than a missed notification".** So a failed or interrupted send is always retried, while a short claim in a transaction (2 minutes) and a "sent" stamp keep duplicates rare; if one does slip through, Android **replaces** the first notification in place, so Dad sees one. Details in I55. |
| D91 | **Parents add or deduct any amount by hand (13 Dec 2026).** The money tab has two buttons, **"+ הוספת כסף"** and **"− הורדת כסף"**, separate from the daily allowance and the Friday transfer. Any amount from 0.01 ₪ up to **10,000 ₪** per entry (was 1,000 ₪). **Every entry needs a description** (for example "מתנה מסבא וסבתא" or "קניית צעצוע"); empty or spaces-only text is refused **by the app and by the security rules**, also for additions (a bonus's note used to be optional). Stored as before: an addition is a `bonus` entry, a deduction a `purchase` entry; the history labels them **"הוספה"** and **"הורדה"** with the description as the title, on the parent phones and on the girl's tablet. Older `correction` entries keep working and keep the label "תיקון"; the sheet no longer offers it. The balance still can't go below zero: the app refuses a deduction larger than the balance, and the server still rejects one if the balance changed in the meantime (kept in the history, marked rejected). |
| D92 | **Mom has her own to-do list too (13 Dec 2026); the family approved the to-do list for deployment (D88–D90).** Mom's home screen shows **"המשימות שלי"** (her own tasks) above **"המשימות של אבא"**. She adds tasks for herself with an optional description and an optional date and time, gets the **same push notification on her own phone 30 minutes before**, and marks them done or reopens them. **Reused as is:** the same list, editor, rules and notification pipeline as Dad's; the rules already let the Super Admin assign a task to any parent, herself included, and the server already notifies only the assignee's phones. **Dad can't edit, tick, reassign or delete** a task Mom made for herself, and his home screen doesn't show her list. No server or rules change. |
| D93 | **A parent phone may keep the old app for a few days after a deployment (13 Dec 2026).** Checked against the 28 November app: it saves chores, ticks, excused days, hearts, money entries and payment requests in exactly the same format, and the server recalculates every total, so it **can't corrupt data**. The new rules only refuse two of its writes: a 😢 without a reason (D87) and a bonus without a description (D91); a refused write is dropped from the phone, nothing half-saved remains. Its weekly-pay banner may show an outdated estimate; the server pays the right amount. It has no to-do list or push until updated. |
| D94 | **Two kinds of children's tasks (13 Dec 2026).** **One-time tasks (משימה חד-פעמית)** are the default when adding a task, with **today** pre-selected: a title, a date (today or the next 13 days, **Friday and Saturday included**) and an optional reminder time. They are **unpaid** and live in their **own collection** (`oneTimeTasks`), so the allowance, which reads only the chores, **can never include them**. Until a parent marks one done it **moves forward to every next day** (labelled "מ-<date>"); in the calendar it stays on its own date and, once done, also shows on the day it was done. Only parents tick them; a parent can **remove one at any time, done or not** (marked removed, never deleted). **Recurring chores (משימה קבועה)** are the existing chores, unchanged: weekdays Sunday–Thursday, the daily 4 ₪ divided among that day's chores. **Changes to recurring chores now all take effect tomorrow, so today never changes:** adding (as before), changing weekdays (as before), the new **"החלפה במשימה אחרת"** (replace: the old chore counts through today, the new one starts tomorrow, in one save), and **removing (changed: it used to take effect today, which could drop today's tick and money)**; a chore that hasn't started is simply cancelled. No data migration: existing chores are the recurring chores. Today's tasks of both kinds appear on both parents' home screens (each child card also gets **"+ משימה"**) and on the child's tablet. |
| D95 | **One-time task reminders are server push notifications (13 Dec 2026).** Reusing the parents' to-do pipeline (D90, Cloud Tasks + FCM, at least once): a reminder goes to the girl's tablet at its time on its date and, while the task stays open, **again every next day at the same time**; done or removed → cancelled. Unlike the local chore reminders, it arrives even if the tablet's app wasn't opened since the task was added. The tablets register for push (rules: any family member may register only their own device). Same friendly channel as the chore reminders; never negative. Cost: far within the free tiers (a few hundred operations a month). Recurring chore reminders stay local (§8). |
| D96 | **Keyboard and build identification fixes (13 Dec 2026).** On a real phone, Mom's first one-time task never reached the server (no write and no refusal in the Firestore metrics). Cause: in Expo SDK 58 Android apps are edge-to-edge, so the window no longer resizes for the keyboard, and every bottom sheet used `KeyboardAvoidingView` with **no behavior on Android**: the keyboard covered the sheet and its Save button, so closing the sheet discarded the task. All sheets and the sign-in screen now use `behavior="padding"` (Expo keyboard-handling guide). A refused one-time task write now shows "לא נשמר" instead of only logging. Each APK now shows **"גרסה <version> · <commit>"** at the bottom of the parent home screen (version 0.2.0, Android versionCode 2), so it is clear which build a phone runs. |
| D97 | **UI redesign: "מורידים רעש, לא קסם" (13 Dec 2026, approved by the family after four review rounds; proposal canvas and PDF).** UI only: no change to calculations, permissions, rules, functions, scheduling, notifications or data. **Parents** (clean productivity style): white screens without cards or coloured surfaces; per girl her own garden flower, her name in her garden colour (Arbel amber `#A8521C`, Naomi purple `#6A3FB8`) and her heart colour; one summary line (hearts · savings, reminders only when > 0); today's tasks as a plain list; one equal-weight action row (משימה, לב, תזכורת) with small soft icon circles; a thin neutral divider between the girls; no progress bars on home; notices (tablet-free day, weekly pay, family choices) as one line that opens on tap; parents' lists fold; menu for house chores, sign-out and version. **Task rows everywhere:** only the circle ticks a task (never the whole row); one-time tasks have a visible ⋮ for edit/remove (no long-press); a reminder at the task's own time is shown once; long names wrap, never cut. **Details screen:** one header, underlined text tabs and the selected day in the girl's colour, money as a clean list. **Tablets:** the real gardens are unchanged and full width; the heart counter becomes part of each garden (Arbel: wooden signpost; Naomi: plaque on ribbons), two lines ("אספת כבר X לבבות" moves to a new "הלבבות שלי" tab); the home tab is "הגינה שלי"; tasks under the garden with "יש לך" and "תמיד אפשר לתקן 🌱" beside them (both messages in full; the rule opens under "איך זה עובד?", purple for Naomi, neutral for Arbel). **Accessibility:** secondary text 7.6:1 (was 3.9:1), unchecked circles ≥ 3.1:1, wooden-sign text 5:1, every control ≥ 44 pt touch area. Version 0.3.0 (versionCode 3). |
| D98 | **Warm parent cards and the parents' planner (14 Dec 2026, approved by the family after two proposal rounds; reference: their sketch of Arbel's card).** "Reduce information density, not visual richness." Replaces the **parent** part of D97; the tablets are unchanged. **Home:** cream background, rounded white cards with soft shadows again; a greeting and a small date pill (today's date) that opens a **weekly board** (both girls' weeks, `/parent/week`); one lavender **attention card** (tablet-free day, weekly pay, family choice, a parent's overdue tasks) that has no height when empty; the butterfly opens the menu (chores, sign-out, version). **Each girl's card** (border, soft colour, name and heart from her garden: Arbel `#FFD27A`/`#FFF6DA`, Naomi `#D7C3F5`/`#FAF2FF`): flower, name, "פרטים"; a heart and "14/20" (no bar); "N תזכורות" only when > 0 (no decorative marks); balance and this week in one strip; "היום 2 ₪ מתוך 4 ₪" as plain numbers (no bar) with "+ משימה"; tasks on coloured rows (her soft colour, mint when done) with the value in a chip, one-time tasks with a "חד-פעמית" chip and ⋮; the big heart button (her heart colour) and the reminder button. The last heart and reminder are in History (details screen). D97's task-row rules stay (tick on the circle only, time once, 44 pt targets). **Parents' tasks:** on home, one short card per list (next three open tasks, overdue first, counts, "לכל המשימות"); the **planner** (`/parent/planner`) for both parents groups open tasks into באיחור (soft red card) / היום / מחר / בהמשך / בלי תאריך, each group one rounded card with thin separators; completed tasks collapsed; "+ משימה" always at hand. Dad filters הכול / שלי / מאמא; Mom switches between her list and Dad's. A creator label appears only when someone else created the task; ⋮ only where the viewer may edit; one thin outline bell for reminders. **Reminder choice** `reminderMinutes` ∈ {null (none), 0, 10, 30, 60, 1440}; a missing field = 30 (older tasks and apps). The editor picks any date (a JS month picker, no native module) and says when the push will arrive. **Permissions:** Dad creates, edits and deletes his own tasks (as before) and **chooses his own reminder on a task Mom gave him** — only that field, stamped (rule `isParentTaskReminderChoice`); Mom keeps every Super Admin permission. "Self-created" is `createdBy == assigneeUid`, stamped by the rules, so no new field. **Server:** the planned notification records its lead; changing the choice before it is sent replans it (the old Cloud Task is ignored), never resends one already sent; "at the time" may still go out up to 10 minutes late; the text names the time ("בעוד 30 דקות", "בעוד שעה", "מחר ב-09:00", "עכשיו"). Version 0.4.0 (versionCode 4). |
| D99 | **Instant allowance credit (15 Dec 2026, approved by the family; replaces the Friday payment D76/D67).** **When a parent confirms a paid chore, its share is added to the child's balance at once** (the server does it in seconds; the Garden and Money tabs and the parent screens update live). Example: Arbel has 42.50 ₪ and two chores worth 2 ₪ each are confirmed → 46.50 ₪. **Unticking takes the share back** ("−2 ₪"), even if that makes the balance negative (family's choice: the history stays exact); **purchases are still refused** when the balance is too low. **Excusing a day** tops it up to its full 4 ₪ in one line ("יום פטור"); un-excusing takes the difference back; an excused day **still to come** is credited when it arrives (just after midnight). The 4 ₪ day, the 20 ₪ week, the per-chore split (D80) and the excused-day rules (D68) are unchanged. **Each chore, reversal and excused day is its own line in the money history**, named after the chore and the day it belongs to. **The day's split is fixed for that day:** a new or changed chore starts **tomorrow** (the app and the rules both require it), and the server fixes each day's division just after midnight, so nothing done during the day can reduce money already earned. **No more Friday payment:** Friday 06:00 only **locks** the week that ended (as before, past weeks can't change); the "transfer now" fallback is gone. **Switch-over:** a one-time script (preview first, then `--apply`) pays any **missed Friday weeks** exactly as the old payment would have, credits what the **open week** has earned so far as one "הרווחים של השבוע עד עכשיו" line, and then switches the child over; running it again changes nothing. **Screens:** the daily "הרווחת היום X מתוך 4 ₪" line and bar are removed from the tablet's Garden and Week tabs and from the parents' Week screen (the week total stays as plain text), and the parent home card's "היום X מתוך 4 ₪" amount too (follow-up the same day; each chore keeps its value); the "יעבור ליתרה ביום שישי" line is removed. Gardens, animations, colours, flowers, fonts and cards are unchanged. |

### Technology, design, process

| # | Decision |
|---|---|
| D34 | **Hebrew by default** with correct right-to-left layout; **Russian available** per device *(Russian is Phase 3)*. |
| D35 | A **beautiful, gentle, child-friendly design**: soft pastels, butterflies, flowers, hearts, gentle animations, a special celebration at 20 hearts, large readable text. Appealing at 6 and not too childish at 9. Parents can have a simpler interface. |
| D36 | Technology: **Expo React Native + TypeScript + Firebase Authentication + Firestore + Cloud Functions**. |
| D37 | **Low operating costs.** Private distribution (APK), not public on Google Play. |
| D38 | **Incremental delivery** in three phases, with a summary after each phase. Don't add features that weren't requested. |
| D39 | **Never commit credentials or Firebase secrets.** No irreversible external changes without asking. |
| D71 | **Next step before Phase 3:** connect the app to the family's own Firebase project, install it on the four devices, and test Phase 2 in real life. **Phase 3 starts only after explicit approval following that test.** |
| D72 | **The children's visual redesign was brought forward** from Phase 3 polish at the family's request (28 November 2026), after mockup rounds and explicit approval. Each girl has her own storybook garden: **Naomi a pink-and-purple fairy garden, Arbel a yellow-and-red sunny garden**, equally rich but not identical. Parent screens stay simple and unchanged. The rest of Phase 3 still waits for D71. |
| D73 | **One flower = one earned heart.** Every earned flower has a large, high-contrast heart centre; unearned spots are plain buds without hearts. **Earned flowers never move**; only a newly earned heart grows and blooms once. |
| D74 | **Calm, balanced motion:** two flying butterflies per garden, a few gentle ambient touches each, tap-to-play elements (three per garden), nothing busy. Both 20-heart celebrations are equally spectacular, with the same message structure ("וואו, {name}! הגינה ... שלך פרחה!"). |
| D82 | **A snail in Naomi's fairy garden** (7 Dec 2026, replaces the D79 dragonfly): each girl has her own little **crawling** companion besides the butterflies — Arbel's ladybug and Naomi's snail. A small pastel snail with a colourful spiral shell (butter yellow, pink and lavender with a mint and white spiral) crawls slowly between the middle and front flower rows, from beside the pond to the right and back, stops now and then to look around with its eye stalks, and turns around while resting. Tap it and it tucks into its shell for a moment, then peeks out and carries on. All other garden elements are unchanged. |

---

## Rejected or removed ideas

| Idea | Why it was dropped |
|---|---|
| Heart → money conversion (10 ❤️ = 5 ₪) | It puts a price on kindness and merges the two systems. Replaced by the family-activity reward. |
| Multiple reward tiers (5/10/15/25) | Unnecessary complexity. One rule: 20 hearts. |
| Team jar / shared sibling reward / joint "🤝 conflict resolved" event | Unnecessary. Each child progresses independently, and rewards already benefit the whole family. |
| Purchased gifts as rewards | The reward is the privilege of choosing a family activity. |
| Weekly behavioural goals, rotating targets, scoring systems, extra currencies | Against the simplicity goal. |
| Task weights / difficulty levels | Tasks are binary and all count equally. |
| Partial credit, "done after reminder" scoring, quality ratings | Tasks are strictly Done / Not Done. |
| Children marking tasks as done (pending approval) | Only parents confirm completion. |
| Mandatory tasks or reminders on Friday or Saturday | Friday and Saturday are days off (D66). |
| A "Repair" event type, pattern heatmaps, parent "noticing ratio", interest or savings jars, savings goals | Considered in consultation, not requested. |
| Monthly calendar | Replaced by a weekly calendar. |
| Restricting tidying to a child's own belongings | Tidying shared spaces, including others' belongings, is intentional and reciprocal. |
| A PIN-based "parent mode" on child tablets | Insecure. Parents use their own phones. |
| Behaviour subcategories or achievement categories for ❤️ / 😢 | Examples are guidance for parents, not app categories. |
| Special behaviour challenges, progress trackers, extra rewards for improved behaviour | Improved behaviour is recognised with the normal ❤️ only. |
| A child-facing punishment dashboard or negative notifications on tablets | Still rejected. Since D83 the child sees a calm, read-only weekly count and her tablet-free day, without reasons and without notifications; since D85 also praise for every reminder she put right. |
| Deducting hearts or money as a consequence | Consequences are a day without recreational tablet use, never deductions. |
| Recording 😢 for emotions (crying, anger, frustration, overload) | Emotions are not punished; only specific behaviours are. |
| Complicated consequence workflows | Counting is automatic; parents only select the date and mark Completed. |
| Automatically blocking or controlling the child's tablet (Q13) | The app only tracks and informs; parents enforce the tablet-free day. |
| Push notifications (for 😢 consequences or anything else) | An in-app banner is enough; reminders are local on the tablets. |
| Selecting an incident date when recording 😢 (Q16) | It would break the one-tap flow. The recording week counts. |
| Automatically blocking a second 😢 shortly after another (Q17) | Separate incidents can happen close together. The "Last 😢" hint helps instead. |
| Compensatory rewards or deductions when a 😢 is corrected (Q12) | Corrections only cancel a not-yet-completed consequence and keep the audit trail. |
| Editing tasks through config files and the setup script | Replaced by task editing in the app (D70). The script only creates the first tasks. |
| Expo Go for the family's devices | It can't run native Firebase. A standalone APK is used instead. |

---

## Current implementation choices

These were made by Claude while implementing, within the agreed spec. They can be changed if the family prefers otherwise.

### Phase 1

| # | Choice | Where |
|---|---|---|
| I1 | Roles come from Firebase Auth **custom claims** (`familyId`, `role`, `childId`), which only the admin bootstrap script can set. | `functions/scripts/bootstrap.ts`, `firestore.rules` |
| I2 | **Email + password** sign-in for all four accounts. Tablet emails don't need to be real inboxes. Public sign-up should be disabled in the Firebase console. | `src/app/sign-in.tsx` |
| I3 | Hearts and 😢 are stored in **separate collections** (`hearts`, `sadEvents`), so a mistaken query can never expose 😢 to a child. | `firestore.rules` |
| I4 | Hearts are counted **only by a Cloud Function**, in a transaction, idempotently. Clients can never write totals. | `functions/src/applyHeart.ts` |
| I5 | At the threshold, progress is set to **exactly 0**, and the reward document gets the **same ID as the heart that completed it** (so it can't be duplicated). | `functions/src/heartLogic.ts` |
| I6 | Removing a heart **never revokes** an earned reward. Progress is clamped at 0. | `functions/src/heartLogic.ts` |
| I7 | The threshold is stored in `families/{id}/settings/config.heartThreshold` (default 20). There is no in-app editor. | bootstrap, `applyHeart.ts` |
| I8 | A **1.2-second double-tap guard** per button, a fresh unique ID per tap, and rules that reject re-creating an existing ID. | `src/components/ChildCard.tsx`, `firestore.rules` |
| I9 | The Undo / Add-note bar stays for **9 seconds**. Undo is stored as a removal with the reason "ביטול מיידי" ("immediate undo"). | `src/app/parent/index.tsx` |
| I10 | The record date (`localDate`) is computed **in Israel time** with a self-contained daylight-saving calculation. | `src/lib/dates.ts` |
| I11 | Right-to-left layout is **forced natively** (`expo-localization` `forcesRTL: true`). Russian will need a runtime direction switch in Phase 3. | `app.config.ts` |
| I12 | **Feminine Hebrew** in child-facing texts. | `src/i18n/index.ts` |
| I13 | App display name **"Family Rewards"**; in-app title **"הלבבות שלנו"** ("Our Hearts"); Android package **`app.familyrewards.home`**. | `app.config.ts`, i18n |
| I14 | Cloud Functions region **`europe-west1`**; `maxInstances: 2`, 256 MiB. **The Firestore database must be created in the same region.** | `functions/src/index.ts` |
| I15 | The celebration shows **once per earned reward per tablet**, remembered with on-device storage. | `src/app/child/index.tsx` |
| I16 | **Sign-out:** a 3-second long press on the greeting (child tablet); tapping the butterfly in the header (parent phone). Both ask for confirmation. | child and parent screens |
| I17 | **Parent screens:** each child has an accent colour (lavender for Arbel, peach for Naomi). **Child screens:** the garden theme decides the colours (D72), chosen by child ID (`naomi` → fairy, `arbel` → sunny; any other child alternates by order). Font: Rubik. | `src/theme.ts`, `src/lib/garden.ts` |
| I18 | The child screen shows the last 12 visible hearts. Parent history loads up to 100 records per tab. | screens |

### Phase 2 (including the adjustments)

| # | Choice | Where |
|---|---|---|
| I41 | **Per-chore model (D80):** `choreShares(dayValue, dueChores)` splits ⌊max ÷ 5⌋ (400 agorot) into whole-agora shares; the remainder goes one agora each to the first chores sorted by `order`, then id — the same order on phone and server. `computePayout()` returns per-day `earnedAgorot` and `shares` plus `scheduledDays`, `completedDays`, `excusedDays`, `choresScheduled`, `choresDone` (non-excused days) and the total. Weekly payouts and money entries also store `choresScheduled/choresDone`; the money history shows "8/10 משימות". Older entries keep their fields. | `week.ts`, `applyPayout.ts` |
| I48 | **Warnings for the child (D83):** no new collections. Rules let a child read her own `sadWeeks` (count, `consequencesActive`) and her own `consequences`, read-only; `sadEvents` (with the reasons) stay parents-only, so I3's separation still holds. The tablet uses queries (`childId` + `weekId`; `childId` + `status in [due, scheduled]`), so a week without warnings reads as 0 and open days from earlier weeks still show. Counts come from the existing server trigger, so the tablet updates within a few seconds of the parent's tap (and after the phone syncs, if it was offline). New index: `consequences (childId, status)`. `useToday` switches the date at midnight, so the Sunday reset shows even on a tablet left open. | `firestore.rules`, `data.ts`, `Behavior.tsx` |
| I49 | **Which marks are filled:** `reminderMarks(week)`: the reminders still counting that don't belong to a day yet (`open`, 0–2); if there are none, the active reminders of a day still to come (`pendingActive`, so 3, or fewer once some were put right). Weeks written before D85 fall back to the old `warningMarks(count, consequencesActive)`. | `functions/src/logic/week.ts` |
| I50 | **Whole-week recalculation (D85, D86):** the old incremental counter could not express resolving, clearing or which three reminders belong to which day. Now every change recalculates one child-week in one transaction with a pure function, `planWeek(reminders, days)`: each day keeps its `reminderIds`; a day still to come that lost a reminder given by mistake takes a spare one in its place (keeping its chosen date) or is cancelled automatically (`cancelledBecauseOf`, D54); every three free active reminders make a new day (id = the third reminder, can't be created twice); a completed or parent-cancelled day sets `clearedAt` on its reminders. Only differences are written, so it never loops and running it twice changes nothing. Days created before this version claim their earliest reminders on the next recalculation. The week document gains `open`, `pendingActive`, `resolved`, `lastResolvedMs`, `cleared` (`count` and `consequencesActive` stay for older app versions). | `functions/src/sadLogic.ts`, `applySadEvent.ts` |
| I51 | **Triggers and rules for repair:** a new trigger `onConsequenceWritten` recalculates the week when a day is completed or cancelled (so a **functions deploy is required**). Rules: a parent may resolve a reminder **once** (`resolvedAt`/`resolvedBy` stamped with their own uid, optional `resolveNote` ≤ 280 chars, not on a removed reminder, never on hearts, never by a child); a parent may cancel a due or scheduled day (`cancelledBy`/`cancelledAt` stamped). Reminders keep the `sadEvents` collection name. | `firestore.rules`, `functions/src/index.ts` |
| I47 | **Live feedback:** `TaskList` takes the weekly maximum and the day's fixed plan (`plan`, D99) and shows each chore's share (yellow chip on the parent card; green "+1.34 ₪" when done). *Since D99 there is no daily total line, bar or floating "+X ₪" (`DayTotal` removed); the green checkmark still bounces.* | `TaskList.tsx` |
| I42 | **Live weekly earnings** are computed on the device with the same shared function and the same fixed day plans (`useDayPlans`, D99) the server credits with (`useWeekEarnings`), from the live chore checkmarks and excused days, so they update instantly (also offline). `earningsFridayFor()` picks the week: on Friday/Saturday it still shows the week just finished until it has been paid. | `data.ts`, `WeekEarnings.tsx` |
| I58 | **Instant credit = reconcile one day (D99).** `dayCredits/{childId}_{date}` holds the day's fixed plan (`value`, `shares` task → agorot, `titles`) and what was credited (`tasks`, `excusedTopUp`, `excused`, `creditedAgorot`). `reconcileDay()` runs in **one transaction**: reads the summary, the day record, the chores, the done marks of the plan's chores and the excused flag; computes the target with the pure `dayCredit()`; writes only the difference as history lines (`creditChanges()`: one `chore` line per chore, one `excused` line when the excused state flips), the balance and the record together. A second run finds no difference, so retries and duplicate deliveries are harmless. Triggers `onTaskDoneWritten` and `onExcusedDayWritten` call it. Days before the child's `creditsFrom`, Fridays/Saturdays and days still to come are skipped. | `instantCredit.ts`, `logic/week.ts`, `index.ts` |
| I59 | **Fixed day split.** The plan is fixed the first time a day is reconciled — normally by `nightlyAllowanceCheck` (00:05 Israel time), which also re-checks the last 14 days of every switched-over child as a safety net and credits excused days as they arrive. Rules: new chores must start **tomorrow or later** (`notBeforeTomorrow`), a started chore can't end before today (a not-yet-started one can be cancelled), and a chore can't be confirmed for a future day (`notAfterToday`). `computePayout()` accepts `plans` so the app shows the stored values; `creditedSoFar()` counts only days up to today. | `instantCredit.ts`, `firestore.rules`, `data.ts` (`useDayPlans`) |
| I60 | **Migration:** `migrateChild()` in one transaction pays every ended, unpaid Friday week with the old calculation and the **same fixed entry id** `weekly_{childId}_{friday}` (an existing one is skipped), creates the open days' records and **one `transition_{childId}` line**, advances `paidThrough` to the last locked Thursday and sets `creditsFrom`. A child with `creditsFrom` is skipped. `migrateAll()` then re-checks every open day. Script: `npm run migrate-instant-credit -- --project <id>` (preview) / `--apply`. | `instantCredit.ts`, `scripts/migrate-instant-credit.ts` |
| I61 | **No interference during deployment:** before a child's migration, triggers and the nightly check do nothing for her (`not-migrated`) and `fridayLock` does **not** lock her week, so the migration can still pay it; after it, the old `applyPayout` marks any request for credited days `superseded` and the rules refuse new `weeklyPayouts`. Everything shares the same transaction-guarded documents (summary, day record), so concurrent runs serialize; tests run them at the same time. | `instantCredit.ts`, `applyPayout.ts`, `firestore.rules` |
| I62 | **History lines:** `chore` (title = chore name, "משימה שבוצעה" / "ביטול סימון של משימה" · "עבור <day>"), `excused` ("יום פטור" / "ביטול יום פטור"), `transition` (period); each with `delta`, `reversal`, `balanceAfter`, `taskId`, `localDate` = the day it belongs to. Old `weekly` lines are shown as before. | `MoneyPanel.tsx` (`entryText`) |
| I23 | Calendar, pay periods, payout and reminder-planning logic live in **one pure file shared by the server and the app** (`functions/src/logic/week.ts`, imported in the app as `@shared/week`), so the parent's preview always matches what the server pays. | `tsconfig.json` |
| I25 | Money is in **agorot** (integers). Purchases and corrections need a short description; bonuses don't. Entries are applied or rejected by the server; a rejected entry stays visible to parents and is hidden from children. No editing or deleting; mistakes are fixed with a correction entry. | `applyMoneyEntry.ts` |
| I26 | The tablet-free date is chosen from **today plus the next six days** and can be changed until completed. **Completed** appears once that day has arrived. | `ParentBanners.tsx` |
| I29 | **RTL details:** date ranges use an ASCII hyphen; amounts are wrapped in a left-to-right isolate so "−13 ₪" stays together; Hebrew arrows point left (←). | `src/i18n`, `src/lib/money.ts` |
| I30 | ESLint (`eslint-config-expo`) is set up and passes with zero problems. | `eslint.config.js` |
| I31 | **Reminders:** the tablet plans the next **28 days** with `planReminders()`, skipping Friday, Saturday and excused days, grouped by reminder time. Each is a one-off local notification. The plan is rebuilt while the child's app is open. The app asks once for "Alarms & reminders" (`SCHEDULE_EXACT_ALARM`). | `src/lib/reminders.ts`, `week.ts` |
| I32 | **Excuse ranges:** one atomic batch per save, one document per child per date. Friday, Saturday and paid weeks are skipped. Range picker: "from the selected day until …", up to 28 days; the same sheet can cancel excuses. | `ExcuseSheet.tsx`, `data.ts` |
| I33 | **Task versions:** name, label and reminder time update in place. A **weekday change or a move to the other child** ends the task today and creates a new version starting **tomorrow** (one atomic batch). **New chores start tomorrow**, so adding one never "un-earns" a day already under way. **Deleting** sets `endDate` = yesterday (`deleteEndDate()`; never inside a paid week), so the chore is gone from today; the document is kept, never removed, so history stays intact. Rules: start dates today or later and after the last paid day; an end date may be yesterday or later (46 h tolerance) and after the last paid day, set once; weekdays, start dates and the child can't be edited in place; nobody deletes task documents. | `TaskManager.tsx`, `data.ts`, `firestore.rules` |
| I34 | **Pay period:** `periodForFriday(F)` = F−5 … F−1 (Sunday–Thursday). | `week.ts` |
| I35 | The bootstrap script **creates the default chores only for a child who has no chores at all** and never overwrites or re-adds app edits. Task fields: `title`, optional `time` label, `reminderTime` ("HH:MM" or null), `days` (0–4). The template has no reminder for the dishwasher task (Q5 default). | `bootstrap.ts`, `family.example.json` |
| I45 | **Naomi split migration:** `npm run split-naomi-chore` (dry run by default, `--apply` to write) ends the old combined chore **today** (today's checkmark still counts) and creates `naomi-living-room` and `naomi-bedroom` from **tomorrow** with the same weekdays and reminder time, in one transaction. Re-running is safe. | `functions/scripts/split-naomi-chore.ts`, `splitChore.ts` |

### Child garden redesign (D72–D74)

| # | Choice | Where |
|---|---|---|
| I36 | The garden is drawn on a fixed **1200 × 400 design canvas** (one SVG backdrop, 20 flower SVGs, an SVG foreground, animated overlays) and scaled to the screen width. The canvas uses `direction: 'ltr'` so design coordinates aren't mirrored by the forced RTL layout; the sign and bubble switch back to RTL. | `src/components/garden/GardenScene.tsx` |
| I37 | Spot layout, flower kinds, which heart blooms which spot (spread so the garden fills evenly), earned-flower scaling and the 5/10/15 extras are pure functions with unit tests. | `src/lib/garden.ts` (+test) |
| I38 | **Which flowers bloom:** each tablet remembers the progress it last showed (`garden-seen:<childId>` in on-device storage). Only hearts since then bloom, at most three, one after another; nothing animates on first launch or after a reset or undo. | `src/lib/useGardenBlooms.ts` |
| I39 | Animations use **Reanimated 4 only** (no new dependencies): butterflies are two separately flapping wing views moving along timed waypoint loops; landings are holds on a flower head computed from the layout. Shared values are written with `.set()` so the React Compiler lint rules pass. `useReducedMotion()` turns all loops off. | `Butterflies.tsx`, `motion.tsx` |
| I40 | No haptics or sounds were added (no answer yet on whether to add them). | — |
| I46 | **Snail (D82):** an SVG figure (soft pink foot and head with a smile, radial-gradient shell with a spiral, two eye stalks as separate views). It follows a timed loop of ground spots at about 12 px/s, easing in and out of rests; while crawling the foot stretches softly from the tail and the shell rocks a little, the eye stalks lean forward; while resting they sway and look around (two stalks on different periods). It turns around slowly during a rest. A tap pulls the head and stalks under the shell for ~3 s, then it finishes its current leg and rejoins the loop. Still when animations are turned off. Reanimated only, no new dependencies. Replaces `Dragonfly.tsx`. | `src/components/garden/Snail.tsx` |

### Reminder reason and the parents' to-do list (D87–D90)

| # | Choice | Where |
|---|---|---|
| I52 | **Reason = the existing `note` field** of a reminder (no new field, no migration). Rules: `requiredText(note)` — a string whose trimmed length is 1–280 — on **create** of a reminder and on any **note edit** of a reminder; hearts and the resolve/removal notes keep their old optional checks. Removing or resolving a legacy reminder without a note is still allowed. The sheet is the shared `TextSheet` with new `label`, `required` and `suggestions` props; `cleanReason()` trims before saving. | `firestore.rules`, `TextSheet.tsx`, `src/lib/reason.ts` |
| I53 | **Super Admin = a custom claim** `superAdmin: true` on a parent (the role stays `parent`), set by the bootstrap script from `family.json` and mirrored as `superAdmin` on the member document for the screens. The script writes the claims wholesale, so taking the flag out of the file and re-running removes it. A claim only reaches the phone after signing out and in. | `bootstrap.ts`, `firestore.rules` |
| I54 | **Parent tasks:** `families/{f}/parentTasks/{id}` with `assigneeUid, title (1–80), description (≤500 or null), dueAt (or null), done, doneBy, doneAt, createdBy/At, updatedBy/At, deletedAt/By`; the server alone writes `notify` and `notifiedAt`. **Delete is soft** (`deletedAt`), so the server can cancel the notification and the history stays auditable; clients can never hard-delete. "His own task" = `createdBy == assigneeUid`. Rules: parents read; create only for yourself or (Super Admin) for any parent; edit/delete if Super Admin or your own; only the Super Admin moves a task to another parent; tick/untick by the assignee or the Super Admin, stamped with your uid and the server time; no client can touch the server fields. | `firestore.rules`, `data.ts`, `parentTasks.ts` |
| I55 | **Notification pipeline (D89, D90).** `onParentTaskWritten` (Firestore trigger, retried) plans with the pure `planReminder()`: it **enqueues the Cloud Task first** with an id derived from task + edit time + due time (so a retried trigger can't enqueue twice), then records `notify {id, dueMs, sendAtMs, …}` in a transaction only if the plan is still current, then removes the previous Cloud Task (best effort; a stale one would find a different id and do nothing). `sendParentTaskReminder` (`onTaskDispatched`, retries **20 s → 2 min backoff, up to 15 tries within 30 minutes**, 60 s timeout): (1) in a transaction it checks the task is open, the id and due time still match, nothing was sent yet and the time hasn't passed, and **claims** it (`claimedAtMs`); if another attempt claimed it **less than 2 minutes ago** it fails on purpose so Cloud Tasks retries later; (2) sends with FCM to the assignee's devices; (3) stamps `sentAtMs` (then nothing ever resends). A temporary FCM failure releases the claim and retries. **If an attempt dies after sending but before stamping**, its claim expires after 2 minutes and the next retry sends again: a possible duplicate, never a loss. The 60 s timeout is shorter than the claim, so a live attempt is never overtaken. Android `tag` and `collapseKey` = `parent-task-{id}` make a duplicate replace the first one in the tray; TTL ends at the due time. A due time more than 29 days away (Cloud Tasks' limit is 30) uses a relay task that re-plans closer to the time. | `parentTaskLogic.ts`, `parentTaskReminders.ts`, `index.ts` |
| I56 | **Devices:** each parent phone registers its FCM token (via `expo-notifications`' `getDevicePushTokenAsync`; **no new native library**) in `families/{f}/devices/{token}` with its uid; a parent can write only their own entry, nobody can read the collection from the app, and signing out removes it. Invalid tokens are deleted by the server. Channel `parent-tasks` with high importance. | `push.ts`, `firestore.rules` |
| I57 | **Times are Israel local time:** the editor offers today and the next 13 days plus an "HH:MM" field; `israelInstant()` turns them into an exact instant (tries UTC+2, then UTC+3). | `dates.ts`, `ParentTasks.tsx` |

---

## Resolved questions

| # | Question | Resolution (current) |
|---|---|---|
| Q1 | Accounting period for the Friday payment | **D67** — that week's Sunday–Thursday, paid on Friday |
| Q2 | Sick days, holidays, trips | **D68** — excuse a day or a range, one or both children; never reduces pay |
| Q3 | Exact half shekel / rounding | **D80** — shares in whole agorot; leftover agorot to the first chores in list order, so a full day is exactly 4 ₪ (I19 superseded) |
| Q4 | Reminders on Friday/Saturday? | **D66, D69** — Sunday–Thursday only; not on excused days |
| Q5 | Dishwasher reminder? | **I35** — none in the initial tasks; parents can add one in the app |
| Q6 | Children's money view | **D64** — balance plus simple history |
| Q7 | Task management | **D70** — in the app |
| Q8 | Mid-week task changes | **D70, I33** — weekday changes start tomorrow; the past never changes |
| Q12 | Removing a 😢 after a consequence became due | **D54** |
| Q13 | Should the app restrict the tablet? | **D55** — no |
| Q14 | How are parents alerted? | **D56** — in-app banner, no push |
| Q15 | What do parents record for a consequence? | **D58** — the date, then Completed |
| Q16 | Which date decides the counting week? | **D57** — the recording week |
| Q17 | Avoiding duplicate records by both parents | **D59** — "Last 😢" hint |
| Q18 | Which phase? | **D60** — Phase 2 |

## Open questions

These belong to Phase 3. They're **not decided** — don't assume an answer.

| # | Question | Notes |
|---|---|---|
| Q9 | How do family-activity scheduling details work: one free-text activity plus a date? Is a time needed? Can it be rescheduled or cancelled? | Phase 3. |
| Q10 | How does the language switch work on each device (who can change it, and where), given RTL↔LTR requires an app restart? | Phase 3. |
| Q11 | Should the app icon and splash art follow a specific idea (a heart, a butterfly, the family's choice)? | Phase 3. |

---

## Superseded decisions (history only)

These are **no longer in force**. They're kept so earlier commits and conversations still make sense.

| # | Original decision | Replaced by |
|---|---|---|
| D22 | Tasks Sunday–Friday; only Saturday excluded. | D66 (Sunday–Thursday; Friday and Saturday off) |
| D61 | (Q1) Pay period Friday → Thursday (previous Friday through Thursday). | D67 (that week's Sunday–Thursday) |
| D62 | (Q2) A parent can excuse a single day. | D68 (single day or range; one or both children; full pay for a fully excused week) |
| D63 | (Q4) 19:30 reminder Sunday–Friday, not Saturday. | D69 (per-task time, Sunday–Thursday, not on excused days) |
| I20 | Only tasks flagged `"reminder": true` get the fixed 19:30 reminder. | I31, I35 (per-task `reminderTime`) |
| I21 | Tasks defined only in the setup file; no in-app editor. | D70 |
| I22 | Task start/end dates; schedule changes by adding a task in the setup file. | D70, I33 |
| I28 | Weekly repeating 19:30 notifications. | I31 (28-day dated plan, skipping excused days) |
| D24 | Naomi: check and tidy the living room **and** bedroom as ONE combined task. | D78 (two separate chores) |
| D30 | Payment = 20 ₪ × completed ÷ expected tasks, rounded to the nearest whole shekel. | D75, then D80 (4 ₪ a day split among its chores) |
| D50 | Only parents see 😢 records, counters and consequences; children never see them. | D83 (a child sees her own weekly warning count and tablet-free day; records and reasons stay parents-only) |
| D79 | A dragonfly hovering by the pond in Naomi's garden. | D82 (a crawling snail, to match Arbel's ladybug) |
| D65 | After a completed day and a later removed 😢, reaching three again in the same week does not trigger another day; the next threshold is six. | D86 (a completed day clears its three; three new reminders make a new day) |
| I27 | A completed consequence keeps "using up" its group of three in that week. | I50 (it clears its three instead) |
| D75 | A day earns 4 ₪ only when **all** its chores are done; a partly done day earns 0. | D80 (each completed chore earns its share of the day's 4 ₪) |
| D31 | Weekly payment is confirmed and credited on Friday after parental confirmation. | D76 (automatic Friday 06:00 transfer; manual button only as a fallback) |
| D76 | Automatic Friday transfer: every Friday at 06:00 the server moves each child's weekly earnings into the balance; a "transfer now" fallback for parents from 09:00. | D99 (instant credit; Friday only locks the week) |
| D67 | Friday is pay day, covering that week's Sunday–Thursday (weekly maximum 20 ₪). | D99 (the 20 ₪ week stays; money is credited at once, Friday only locks) |
| I43 | Friday job `fridayPayouts` created and applied each child's weekly payment request (catching up two missed Fridays). | I58, I61 (instant credit; `fridayLock` only locks) |
| I44 | Parents' "transfer now" fallback banner after Friday 09:00. | D99 (removed; nothing to transfer) |
| — | Tablet home tab: "הרווחת היום X מתוך 4 ₪" with a filling bar and a floating "+X ₪"; parents' week: "היום: X מתוך 4 ₪"; parent home card: "היום X מתוך 4 ₪" (part of D81, D98, I47). | D99 (removed; each chore keeps its value and green "+2 ₪") |
| I19 | Weekly pay rounds to the nearest whole shekel, half up. | I41 (no rounding needed) |
| I24 | Parents confirm weekly pay on or after Friday from a banner. | I43, I44 (automatic job; banner as fallback after 09:00) |
| — | A reminder's reason is optional (part of D53, D84). | D87 (a reason is required for new reminders; older ones stay valid) |
