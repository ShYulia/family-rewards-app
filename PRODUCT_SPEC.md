# Family Rewards — Product Specification

> **Status legend** used throughout this document
> ✅ **Implemented** (in the codebase and tested locally — **not yet run on a real device or real Firebase**) · 🔜 **Planned** (a future phase, not built yet) · ❓ **Open** (not decided yet; see [DECISIONS.md](DECISIONS.md)) ·
> 📘 **Guidance** (rules for parents' judgment, not an app feature)
>
> What is actually built is described in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). This document describes the agreed product.

---

## 1. Purpose

Family Rewards is a **private Android app for one family**. The main goal is **behavioural improvement**, not a reward economy:

- Arbel (9) and Naomi (6) argue less and treat each other better.
- They learn to regulate emotions, for example calmer, safer reactions instead of screaming or kicking.
- They take responsibility for the shared home.

### Guiding principles

1. **Simplicity is a core requirement.** Both parents must be able to use it every day with almost no administration.
2. **Recognise genuine improvement**, not perfection. A calmer reaction than before deserves a heart.
3. **Positive-first.** Problematic behaviour is recorded privately for parents and never takes away hearts or money.
   **Emotions are never punished.** Only behaviour such as aggression, insults, deliberate provocation or unsafe actions has boundaries (§3.3–3.4).
4. **No competition between siblings.** Each child progresses independently, and rewards benefit the whole family.
5. **No feature creep.** No tiers, team jars, gamification layers or extra currencies.

---

## 2. Users and devices

| Device | User | Access |
|---|---|---|
| Mother's Android phone | Parent · **Super Admin** | Full administration, her own to-do list, plus managing Dad's to-do list (§9.1, D88, D92) |
| Father's Android phone | Parent | Full administration; his own to-do list (§9.1) |
| Arbel's Android tablet | Child | Read-only, own data only |
| Naomi's Android tablet | Child | Read-only, own data only |

- ✅ Each device signs in with its own account. Parent credentials are never used on tablets.
- ✅ All devices sync automatically through the cloud, in real time.
- ✅ Both children have the same features and permissions.
- ✅ Children cannot change anything: no hearts, no balances, no task confirmations, no records.
- ✅ Permissions are enforced by the backend (Firestore security rules and server logic), not just by hiding buttons.
- ✅ **Super Admin** (Mom) is a parent with one extra permission: managing the other parent's to-do list (§9.1). It has nothing to do with the children.

---

## 3. Hearts ❤️ and sad-face events 😢

> **Since 7–8 December 2026 (D83–D86), a 😢 is called a "reminder" (תזכורת)** and shown with a calm, neutral mark (a soft
> lavender-grey disc with "!"), and **each girl sees her own weekly count** on her tablet (§3.5). **A reminder can be put right**
> (§3.6): a resolved reminder stops counting, and a completed tablet-free day gives a fresh start. Where this section says 😢,
> read "reminder"; where it differs from §3.6, §3.6 wins.

### 3.1 Hearts — ✅ Implemented

- A parent awards **exactly one heart per tap**. There's no amount to choose.
- Hearts are for good behaviour, kindness, cooperation, self-control and meaningful efforts to behave better, including individual
  behaviour unrelated to sibling conflicts.
- After the tap, the parent can **optionally add a short note** (up to 280 characters).
- Each heart records: child, date (Israel time), time (server time), the parent who recorded it, and an optional note.
- Both parents can award hearts independently.
- **Undo:** right after a tap, a bar offers *Undo* for about 9 seconds.
- **Correction history:** a parent can later *remove* any heart, with an optional reason. Removed hearts stay in the history,
  shown as removed with who removed them and why. Nothing is ever deleted.
- **Duplicate protection:**
  - Retries and slow networks can never create a second copy of the same tap.
  - A second tap on the same button within 1.2 s is ignored.
  - Each child's card shows "Last ❤️: Dad, 2 min ago", so one parent can see the other already recorded a moment.
- **Children see** their hearts and the notes attached to them.

**Recognising improved behaviour.** Parents should actively give ❤️ when a child handles a hard moment better. Examples:

- expressing frustration in words rather than throwing objects
- asking for a break when overwhelmed
- calming down and returning to a difficult task
- stopping a conflict before it escalates
- respecting a sibling's request to stop teasing

These are **examples for parents only**. They aren't app categories, achievements, challenges or progress trackers, and earn no extra reward beyond the normal ❤️.

### 3.2 Recording sad-face events 😢 — ✅ Implemented

- A parent taps **"תזכורת"** and enters a **required reason** ("סיבת התזכורת") in the sheet that opens, then confirms (D87, 8 Dec 2026).
  Four quick picks fill the field and can still be edited: **זרקה חפצים · דיברה בצורה לא מכבדת · הרביצה לאחותה · לא הקשיבה לאחר מספר בקשות**.
  The button stays disabled until there is real text; empty or spaces-only reasons are also refused by the security rules.
- The reason is stored with the reminder and shown in a box **"סיבת התזכורת"** in the parents' history. It can be edited, never emptied.
  **Older reminders without a reason** stay valid and show "לא נרשמה סיבה (תזכורת ישנה)"; a reason can be added to them.
- Counting, putting it right, removal, the fresh start and the tablet-free day are unchanged (§3.4–3.6). A heart's note and the note when putting it right stay optional.
- 😢 **never subtracts hearts or money.**
- 😢 records **and their reasons** are **visible to parents only**. The child sees only her own weekly count and her tablet-free day (§3.5, D83).
  Children can never read them, nor the weekly counts and consequences; this is enforced by security rules.
- Undo and removal work the same way as for hearts. A removed record stays in the history with who removed it, when and why.

### 3.3 Purpose and recording guidelines for parents — 📘 Guidance (parent judgment, not an app feature)

**Purpose.** Sad-face tracking helps Arbel (9) and Naomi (6) learn appropriate behaviour and emotional regulation.
The family distinguishes **emotions** from **behaviour**:

- Children are allowed to feel angry, frustrated, sad, overwhelmed or disappointed. **Emotions are never punished.**
- Aggression, insults, deliberate provocation and unsafe behaviour have **boundaries and consequences**.

**Record 😢 for:**

- insulting parents or siblings
- name-calling
- deliberately teasing or provoking a sibling, especially continuing after being asked to stop
- hitting, pushing, or physically hurting another person
- throwing objects in anger, even when not aimed at someone, because it can cause accidental harm
- persistent demanding or aggressive shouting intended to force others to comply, especially after a calm reminder

**Do NOT automatically record 😢 for:**

- crying or feeling angry
- expressing disappointment or frustration
- shouting "I don't understand!" when overwhelmed by homework
- being unable to process explanations during emotional overload
- struggling with homework
- simply disagreeing with a parent
- failing to complete a household chore. That is already handled by the pocket-money system.

**How to apply it:**

- Parents use judgment, considering the child's age, emotional state and circumstances.
- **One continuous incident earns at most ONE 😢**, however many behaviours happen during it.
- When appropriate, give a **calm warning and a chance to stop** first.
- **Dangerous behaviour requires immediate intervention**, without waiting for a warning.

The app can't judge incidents. These rules are guidance for both parents, so they apply them consistently.

### 3.4 Weekly sad-face count and consequence — ✅ Implemented (Phase 2)

All details are decided: D40–D60 and D65 in [DECISIONS.md](DECISIONS.md).

**Counting**

- Each child has her **own, independent** weekly 😢 counter.
- The counting week runs **Sunday through Saturday in Israel local time**. The active weekly count **resets automatically at the start of each Sunday**.
- **A 😢 counts toward the week in which a parent records it in the app**, in Israel time, not necessarily the week of the incident itself.
  There is **no incident-date selection**: recording stays one tap.
- Removed (erroneous) 😢 records **do not count**. Parents can correct mistakes, and the audit history is kept.
- Each 😢 is counted **exactly once**: no double counting from retries, offline sync or repeated processing.

**Threshold and consequence**

- **Threshold: 3 sad faces** within the counting week. When a child reaches it:
  1. The system **automatically records that a consequence is due**.
  2. A **prominent in-app banner** appears on **both parents' devices**, for example:
     **"Naomi has reached 3 sad faces. One tablet-free day is due."** (shown in Hebrew in the app).
     **No push notifications** are used for this feature.
  3. The consequence is **ONE DAY without recreational tablet use**. Educational or school-related tablet use remains permitted.
  4. Parents **select the date** of the tablet-free day, **see the pending consequence** in the parent interface, and
     **mark it Completed** after the tablet-free day has taken place.
  5. Counting **continues** within the same week toward another threshold of three.
     For example, the 6th 😢 in the same week makes a second consequence due.
- Each threshold crossing creates **at most one consequence**; duplicate consequences must be impossible.
- **Confirmed rule (D65):** if a consequence was already completed and a 😢 from that week is later removed, reaching three again in the
  same week does **not** create another consequence. The next threshold is six.
- **An unfinished consequence stays pending when a new week begins**, until a parent marks it Completed.
- Consequences **never deduct hearts or pocket money**, automatically or otherwise.

**The app does not control the tablet**

- The app **never blocks, locks or controls** a child's tablet. It only **tracks** consequences and **informs parents**.
- **Parents enforce** the tablet-free day themselves.

**Correcting a mistaken 😢**

If a parent removes an incorrectly recorded 😢 and the threshold of three is **no longer met**:

- A consequence that **isn't Completed yet** (whether or not a date was selected) is **cancelled automatically**.
- A consequence whose tablet-free day **already happened** (marked Completed) **stays in the history**.
- An **audit trail** is kept: the removed 😢 (who, when, why) and the cancelled consequence (when, and because of which removal).
- **No compensatory rewards or deductions** are created.

**Avoiding duplicate records by both parents**

- Each child's parent card shows a hint like **"Last 😢: Dad, 15 minutes ago"**, similar to the existing "Last ❤️" indicator.
- A new 😢 is **not** blocked automatically, because separate incidents can happen close together.
  The rule stays: **one continuous incident gets at most one 😢**.

**Visibility**

- Only parents see the reminder records, their reasons, the "Last 😢" hint and the banners.
- **Each child sees her own weekly count and her tablet-free day** on her tablet (§3.5, D83), read-only, never her sister's.
- Their tablets **never** receive negative-behaviour notifications. There is no punishment dashboard: the child's section is
  short, calm and informative.

**Simplicity**

- Recording stays one tap plus a required reason (D87, §3.2).
- Counting, the weekly reset, the "consequence due" record, the banner and cancellation after a correction are automatic.
- The only parent steps are selecting the tablet-free date and marking it Completed.

**Example (illustrative)**

- Naomi gets 😢 on Sunday, Tuesday and Wednesday. On Wednesday both parent phones show the banner "Naomi has reached 3 sad faces. One tablet-free day is due."
- Mom selects Friday as the tablet-free day. On Saturday she marks it Completed.
- (Updated by D86.) Marking it Completed clears those three: Naomi starts again from 0, and three new reminders would make a new day.
- Suppose instead that Dad realises on Thursday that Tuesday's 😢 was recorded by mistake, and removes it before Friday.
  The count drops to 2, the not-yet-completed consequence is cancelled automatically, and both records stay in the history.
- On the next Sunday the count starts again at 0. A consequence that wasn't yet marked Completed would still be pending.

---


### 3.5 What the child sees: "התנהגות השבוע" — ✅ Implemented (7 December 2026, D83)

The purpose is that the girls **notice their behaviour and get a chance to improve it** before a consequence.
On each girl's tablet home there is a short, calm section, next to her chores and money and separate from the garden:

- The heading **"תמיד אפשר לתקן 🌱"** (you can always put it right) and under it **"כל יום הוא הזדמנות חדשה לבחור אחרת"**
  (every day is a new chance to choose differently). (Until 8 Dec: "התנהגות השבוע".)
- **Three marks**: empty dashed circles, filled with a soft "!" for each reminder that still counts.
- **"1 מתוך 3 תזכורות"** ("1 of 3 reminders"), or **"אין תזכורות כרגע"** (no reminders right now).
- **"3 תזכורות = יום אחד ללא טאבלט"** (3 reminders = one day without the tablet) and "the count starts again every Sunday".
- A tablet-free day still to come, also from an earlier week: **"יום ללא טאבלט: יום רביעי 09.12"**, or "the parents will choose the day".
- After the 3rd reminder its marks stay filled while that day is still to come (one empties if one of them is put right);
  a 4th reminder starts a new row (1 of 3).
- **Praise for putting things right (§3.6):** a soft green box **"הצלחת לתקן!"** / **"כל הכבוד על המאמץ!"** / "תיקנת השבוע: N"
  with a sprout, for the rest of the week.
- **Fresh start:** after a tablet-free day took place, the marks are empty again and it says **"התחלה חדשה! הספירה מתחילה מאפס"**.
- It updates by itself a few seconds after a parent's tap. No reasons, no sad faces, no red, no notifications.
- Read-only. Reminders never take away hearts or money and never change the garden.

Parents see the same marks on each child's card, and under History → **תזכורות** every reminder and every tablet-free day (§3.6).

### 3.6 Putting it right — ✅ Implemented (8 December 2026, D85, D86)

**This is a central requirement:** the girls should learn that mistakes can be corrected, rather than that reminders and
punishments only pile up.

- **"תוקן 🌱" (resolved):** when a girl genuinely corrects her behaviour (apologises, fixes what happened, chooses differently),
  a parent taps "תוקן 🌱" on that reminder in History → תזכורות, with an optional private note of what she did. The reminder
  **stops counting toward three**, and her tablet shows the green praise box. Each reminder can be resolved once.
- **"ניתנה בטעות" (given by mistake)** is different: the reminder should never have been given. It is removed from the count
  (with an optional reason) and, if it was part of a day still to come and no other reminder can take its place, that day is
  cancelled automatically (D54).
- **Parent history** shows each reminder's state distinctly: **resolved** (green sprout, who and when, the note),
  **given by mistake** (faded, who removed it and why), **cleared after the tablet-free day**, **part of a day still to come**,
  or **still counting**.
- **A day that was already triggered is not cancelled by resolving.** Its card on the parent home screen says how many of its
  three were put right ("מתוכן תוקנו: 1. אפשר להשאיר את היום או לבטל אותו."), and **parents decide**: keep it, or tap
  **"ביטול היום"** (with confirmation). History shows "בוטל על ידי הורה" separately from "בוטל אוטומטית, כי תזכורת ניתנה בטעות".
- **Fresh start:** when a day is marked Completed, or cancelled by a parent, **its three reminders are cleared**. Reminders given
  in the meantime still count. Three new reminders later in the same week make a new day.
- Hearts, the gardens, chores, allowance and rewards are not affected by any of this.

**Example:** Arbel gets reminders on Sunday, Monday and Tuesday → a tablet-free day is due. On Tuesday evening she invites Naomi
to play with her; Dad taps "תוקן 🌱" on Monday's reminder. Arbel's tablet shows "הצלחת לתקן! כל הכבוד על המאמץ!" and 2 of 3.
The parents see "מתוכן תוקנו: 1" on the day's card and decide to keep the day (or to cancel it). After the day, Arbel's marks are
empty: "התחלה חדשה!".
## 4. Family activity reward — ✅ Implemented (earning) · 🔜 Planned (scheduling)

- Each child has her **own** heart balance. There is no shared balance.
- **Threshold: 20 hearts**, the same for both children.
  - Technically the value lives in a server settings document (default 20) so it could be changed without an app update.
  - There is no screen for changing it.
- When a child reaches 20 hearts:
  1. ✅ An **earned reward** is created automatically: the right to **choose an activity for the whole family**.
  2. ✅ That child's progress **resets to 0**, and new hearts start counting straight away.
  3. ✅ The reward stays **pending** until the activity happens.
  4. 🔜 Parents record the chosen activity, schedule a date, and mark it completed (Phase 3).
- Examples: choose a family board game, something to bake together, a family outing, a special weekend activity.
- **Everyone participates.** When Arbel chooses, Naomi joins in and keeps collecting her own hearts, and the reverse.
- The lifetime heart total is preserved and shown. Earning a reward never erases history.
- ✅ An earned reward is **never taken back**, even if a heart is later removed. Progress simply can't go below 0.
- ✅ The child's tablet shows a **celebration** once per earned reward.

**Not included:** purchased gifts, heart-to-money conversion, team jars, shared balances, extra reward tiers.

---

## 5. Household responsibilities — ✅ Implemented (Phase 2, adjusted after review)

### 5.1 Rules

- Tasks are **strictly binary: Done / Not Done.** No partial credit, quality scores or behaviour ratings.
- **Mandatory tasks run Sunday–Thursday only.** **Friday and Saturday are regular days off**: no mandatory tasks and no task reminders.
  Hearts and 😢 work all seven days.
- **Only parents** confirm completion. Children cannot mark tasks. Children see today's tasks and whether they are done.
- Parents can **correct completion for previous days until that week is paid**. Paid weeks are locked.
- Tasks involve tidying **shared family spaces, including other family members' belongings**. This is intentional and reciprocal.
- **Do not invent tasks** to give both children the same number.

### 5.2 Initial tasks (created by the setup script; afterwards edited in the app)

| Child | Task | Label | Reminder |
|---|---|---|---|
| Arbel | Unload the dishwasher | During the day, before evening | none |
| Arbel | Check and tidy the playroom | — | 19:30 |
| Naomi | Tidy up the living room ("לסדר את הסלון") | — | 19:30 |
| Naomi | Tidy up her bedroom ("לסדר את חדר השינה") | — | 19:30 |

Naomi's two chores replaced her earlier combined living-room-and-bedroom chore (D78). Each has its own checkbox.
For an existing family, a one-time script makes the switch (the old chore counts until the end of the day the script runs;
the two new chores start the next day). These are only defaults: parents can change, move or delete them in the app.

### 5.3 Holidays, vacations and excused days

- From the calendar, a parent can excuse **a single day** ("פטור ליום הזה", excuse this day) or **a range of dates** ("פטור לכמה ימים…", excuse several days, up to 28 days from the selected day; past days only until that week is paid).
- A range can be applied to **one child or both children at once**. The same sheet can also **cancel** excuses.
- **Excused days never reduce weekly pay.** An excused day counts as an earned day (4 ₪).
- **If the entire week is excused, the child receives the full weekly payment** (20 ₪).
- **Task reminders are suppressed** on excused days.
- Friday and Saturday, and days in already-locked weeks, are skipped automatically. *(D99: an excused day still to come is credited when it arrives.)*

### 5.4 Chore management in the app (no config files, no rebuild) — D77

- The parent home screen has a **"ניהול משימות הבית"** (manage household chores) button that opens one screen with both
  children's chores. Each child's page also has a **משימות** (Tasks) tab. Parents can:
  - **add** a chore,
  - **edit** its **name**, optional **label** (for example "during the day"), **weekdays** (any of Sunday–Thursday) and **reminder time** (or no reminder),
  - **assign** it to a specific child, or **move** it to the other child,
  - **delete** any chore, including the default ones.
- Chores are stored in Firestore and sync to all four devices. **Only parents** manage and mark chores; the tablets are read-only.
- **However many chores a child has, a day is worth 4 ₪, split among its chores** (§6).
- **Changes never affect the past or paid weeks:**
  - name, label and reminder time change immediately; they don't affect pay;
  - a **weekday change** or a **move to the other child** ends the current chore today and starts a new version **tomorrow**, so earlier days keep the chores they had;
  - a **new chore starts tomorrow**, so adding one never takes away a day that is already complete;
  - **replacing** a chore with another ("החלפה במשימה אחרת", D94): the old one counts through today, the new one starts **tomorrow**;
  - **removing** a chore takes effect **tomorrow** (D94): today keeps it, with today's checkmark and money; earlier days keep it too; a chore that hasn't started yet is cancelled;
  - nothing can start or end inside a paid week, and nothing is really erased (history stays).
- These rules are enforced by the security rules, not only by the app.

### 5.5 One-time tasks (משימה חד-פעמית) — ✅ Implemented (13 December 2026, D94, D95) · not deployed yet

- **Adding a task** (child card "+ משימה", the child's Tasks tab, or "ניהול משימות הבית") opens one sheet with two tabs:
  **"משימה חד-פעמית"** (selected by default, date = **today**) and **"משימה קבועה"** (the recurring chore editor above).
- A one-time task has a **title**, a **date** (today or one of the next 13 days, Friday and Saturday included) and an optional **reminder time**.
- **Unpaid:** it never affects the daily 4 ₪, the weekly earnings or the Friday transfer (it is stored separately from the chores).
- **Carries forward:** until a parent marks it done, it appears in **today's** list every day, labelled "מ-<date>". In the calendar it stays on its own date;
  once done, it also shows on the day it was done.
- **Where it shows:** today's list on **both parents' home screens** (each child's card) and on **the child's tablet** ("המשימות שלי היום"), with a "חד-פעמית" label and no ₪ value,
  right after it is created; and in the weekly calendar.
- **Only parents** mark it done or not done; the tablet only shows the status.
- **Edit or remove:** parents edit the title, date and reminder of an open task, and can **remove any one-time task at any time, done or not** (it stays in the history, its reminders stop).
- **Reminder (D95):** a push notification to the girl's tablet at the chosen time on its date, then **every next day at the same time** until it is done or removed; it arrives even if the tablet's app is closed.

---

## 6. Pocket money — ✅ Implemented (Phase 2)

- Each child can earn **up to 20 ILS per week** from household chores.
- **4 ₪ a day, split among that day's chores (D80):**

  > Each Sunday–Thursday day is worth **4 ₪**, divided evenly among the chores of that day. **Every completed chore earns its share.**

  - 1 chore → 4 ₪ for it · 2 chores → 2 ₪ each · 4 chores → 1 ₪ each.
  - **Rounding:** shares are whole agorot. If 4 ₪ doesn't divide evenly, the first chores in the list get one agora more,
    so a fully done day is always exactly 4 ₪ (3 chores: 1.34 ₪ + 1.33 ₪ + 1.33 ₪).
  - Max **4 ₪ a day** and **20 ₪ a week**, however many chores there are. Example with one chore a day: 4, 8, 12, 16, 20 ₪.
  - An **excused** day counts as the full 4 ₪. A fully excused week pays 20 ₪. A day with no chores assigned earns nothing.
  - Adding or removing a chore changes the shares only from the day it takes effect; earlier days keep theirs. *(D99: a day's split is fixed for that day; new chores start tomorrow.)*
  - Each child is evaluated independently.
- **What the child sees on her tablet (D81, updated by D99)**, updated the moment a parent ticks a chore:
  - today's chores with their status and **what each is worth** ("1.33 ₪", "+1.34 ₪" in green with the green checkmark once done) — **no daily total line or bar** (removed by D99);
  - **this week's earnings**, "X מתוך 20 ₪", with five day boxes (✓ whole day, the amount of a partly done day, 🌷 excused, · nothing);
  - her **available balance**, separately.
- Parent cards show the same per-chore values (the parent home card also shows today's total as text; the parents' Week screen has no daily line, only the week total as text).
- **Instant credit (D99, replaces the Friday payment D76):** when a parent ticks a paid chore, **its share goes into the balance at once**
  (Arbel has 42.50 ₪; two chores of 2 ₪ are ticked → 46.50 ₪). Unticking takes it back. Excusing a day tops it up to 4 ₪.
  - Every change is its own line in the money history: the chore's name and day, "+2 ₪" or "−2 ₪"; "יום פטור".
  - Each chore is credited **exactly once**, however often the server runs; the weekly maximum stays 20 ₪.
  - A reversal after the money was spent may make the balance negative (the family's choice); purchases are then refused until it's positive.
  - **Every Friday at 06:00 the week that ended is locked** (its checkmarks and excused days can't change). No money moves on Friday.
  - Switching over, a one-time migration paid any missed Friday weeks and the open week's earnings ("הרווחים של השבוע עד עכשיו").
- **Parents can add or deduct any amount by hand (D91)**, independently of the allowance: **"+ הוספת כסף"** and **"− הורדת כסף"**,
  up to 10,000 ₪ per entry, each with a **required description** in Hebrew, for example "+100 ₪ מתנה מסבא וסבתא" or "−50 ₪ קניית צעצוע".
  Every entry appears in the history (parents and the child) as "הוספה" or "הורדה" with its description and time.
- **A purchase can never take the balance below zero.** A deduction larger than the balance is refused by the app, and rejected by the server if it still arrives (kept in history, marked rejected). *(Only unticking a chore whose money was spent can make it negative, D99.)*
- A **complete financial history** is kept. Nothing is deleted; corrections are separate entries.
- **Only parents** can change balances.
- **Children see (Q6):** this week's earnings, their balance and a simple history ("Weekly pay +16 ₪", "Sticker book −13 ₪"). Rejected entries are hidden from them.
- This is a **virtual ledger** only. There are no real payments or bank connections.

---

## 7. Weekly calendar — ✅ Implemented (Phase 2)

- The main calendar shows **one week at a time, not a month**: **Sunday through Saturday**, with previous/next week navigation.
- Decorated with small hearts, flowers and butterflies:
  - a mint flower for a completed day,
  - a lavender flower for an excused day,
  - a pink flower on Friday and Saturday (days off),
  - a butterfly on today.
- Selecting a day shows:
  - hearts earned and positive notes
  - household tasks and their Done / Not Done status
  - 😢 events, **for parents only**
  - (parents) excuse this day / several days
- Children see their own calendar and **never** negative records.

---

## 8. Task reminders on the tablets — ✅ Implemented (Phase 2, adjusted after review)

- Each task can have its **own reminder time** (default 19:30 for the room checks; none for the dishwasher). Parents set it in the app.
- At that time on **Sunday–Thursday**, the child's tablet shows **"הגיע הזמן לבדוק שהכול מסודר! 🦋"** ("Time to check that everything is tidy! 🦋")
  with the task name(s). It uses the default (gentle) notification sound and respects the device's sound settings.
- **No reminders on Friday, Saturday or excused days.**
- **Local scheduled notifications:** the tablet plans the next **4 weeks** of reminders itself, so they work without internet.
  The plan is rebuilt whenever the child's app is open and tasks or excused days change.
  - The tablet must open the app at least every few weeks.
  - It must use automatic date and time (Israel).
- Android permissions:
  - **notifications**, asked on first use;
  - **Alarms & reminders**, opened once on setup, for on-the-minute delivery. Without it, a reminder can be a few minutes late.
- Reminders are cancelled when the tablet signs out.
- **One-time tasks** (§5.5) remind by **push notification** from the server instead (D95), daily until done; the tablet registers for it when signed in.
- Children's tablets **never** receive notifications about 😢 or consequences.
  The only parent alert for 😢 is the **in-app banner** "consequence due" on both parent phones (§3.4). No push notifications.

---

## 9. Parent interface

Goal: as few taps as possible.

| Element | Status |
|---|---|
| Both children's heart progress | ✅ |
| ❤️ button (one tap) and "תזכורת" button (tap, then a required reason with quick picks, D87) | ✅ |
| Undo and Add-note bar after a tap | ✅ |
| "Last heart: who, when" per child | ✅ |
| Pending family rewards banner | ✅ (list only; scheduling 🔜 Phase 3) |
| Per-child history with note editing and removal | ✅ |
| Pocket-money balances | ✅ |
| Today's tasks with completion buttons | ✅ |
| This week's earnings per child (live, separate from the balance) | ✅ |
| Instant credit of each confirmed chore; Friday only locks the week (D99; replaced the automatic Friday transfer and its fallback banner) | ✅ (not deployed yet) |
| Per-child screen with four tabs: week (calendar), money, tasks, history | ✅ |
| Manual additions and deductions with a description (D91) | ✅ |
| Excusing a day or a date range, for one child or both | ✅ |
| Chore management: add, edit, assign/move to a child, delete (all chores, both children, one screen) | ✅ |
| "Last 😢: who, when" hint on each child's card | ✅ (§3.4) |
| Each child's 😢 count for the current week (parents only) | ✅ (§3.4) |
| In-app "consequence due" banner on both parent phones | ✅ (§3.4) |
| Pending consequences: select the tablet-free date, mark Completed | ✅ (§3.4) |
| Parents' to-do list: "המשימות שלי" on both parents' home screens, plus "המשימות של אבא" on Mom's | ✅ (§9.1, D92) |

The parent interface may be simpler and more practical than the children's.

### 9.1 Parents' to-do list — ✅ Implemented (8 December 2026, D88–D90; Mom's own list 13 December, D92) · approved, not deployed yet

A simple shared to-do list for the parents. **Completely separate from the children**: no allowance, hearts, gardens, reminders, rewards,
and nothing on the tablets.

**What a task is (D89)**
- A **title** (required, up to 80 characters), an optional **description**, and an optional **date and time** (today or the next 13 days; Israel time).
- **No repeats, no resets.** A task stays open until someone marks it done.
- **Overdue** tasks stay open, are highlighted with "באיחור", and are **never removed automatically**.
- Done tasks move to a separate collapsible **"הושלמו (N)"** history with who marked them and when; they can be reopened.
- Order: dated tasks by time (overdue first), then undated tasks, newest first.

**Who can do what (D88, enforced by the security rules)**

| Action | Mom (Super Admin) | Dad | Children |
|---|---|---|---|
| See Dad's tasks and their status | ✅ | ✅ | ❌ |
| Create a task for Dad | ✅ | ✅ (for himself) | ❌ |
| Edit or delete a task Mom created | ✅ | ❌ | ❌ |
| Edit or delete a task Dad created for himself | ✅ | ✅ | ❌ |
| Mark done / undo | ✅ | ✅ | ❌ |
| **Her own tasks (D92):** create for herself, edit, delete, mark done / undo | ✅ | ❌ (can't change or tick them) | ❌ |

Mom keeps every other parent permission, and so does Dad. **Mom's home screen shows "המשימות שלי" (her own tasks) above "המשימות של אבא"** (D92).

**Push notification (D89, D90)**
- A dated task sends **one notification to its assignee's phone 30 minutes before** (Dad's for his tasks, Mom's for her own), e.g. "תזכורת: בעוד 30 דקות — לאסוף את הילדות".
- It arrives with the app closed. It is **cancelled** when the task is done or deleted and **moves** when the time changes.
- A task saved less than 30 minutes before its time notifies **right away** with the real minutes left; a time already past notifies nothing.
- **Undated tasks never notify.** Only the assignee's phones receive it.
- Reliability first (the family's choice): a notification may, rarely, arrive twice, but is not lost; a duplicate replaces the first one on the phone.
- Each parent must allow notifications for the app once (Android asks on first launch after the update).

---

## 10. Child tablet interface

Each child sees **only her own** information:

| Element | Status |
|---|---|
| Heart progress toward 20 (heart garden) | ✅ |
| Lifetime hearts total | ✅ |
| Positive notes from parents | ✅ |
| Earned family activities and their state | ✅ (dates appear once scheduling exists, 🔜 Phase 3) |
| Celebration at 20 hearts | ✅ |
| Weekly calendar | ✅ |
| Household tasks (today's tasks, read-only) | ✅ |
| Pocket-money balance and simple history | ✅ |
| Task reminders, Sunday–Thursday, not on excused days | ✅ |

Children cannot edit records, award hearts, confirm tasks or change money.
Children never see reminder records or their reasons, and receive no negative-behaviour notifications. They do see their own weekly
reminder count, praise for reminders they put right, and their tablet-free day (§3.5–3.6).

---

## 11. Visibility matrix

| Data | Parents | The child herself | Her sibling |
|---|---|---|---|
| Hearts and their notes | ✅ read and write | read | ❌ |
| Warning (😢) records and their reasons | ✅ read and write | ❌ never | ❌ never |
| Weekly reminder count and tablet-free days | read; mark a reminder resolved; select date, mark Completed or cancel a day (counting, fresh start and cancellation after a mistake are automatic) | read only (her own, D83) | ❌ never |
| Heart progress and lifetime total | read (server writes) | read | ❌ |
| Earned family choices | read (scheduling 🔜) | read | ❌ |
| Tasks, completions, excused days | read and write (tasks: add, edit, end; never retroactive) | read | ❌ |
| Money balance and entries | read; create entries (the server applies them) | balance and applied entries | ❌ |
| Parents' to-do list (§9.1) | Mom: everything; Dad: read all, add/edit/delete his own, tick any | ❌ never | ❌ never |

Note: siblings participate in each other's family *activities*, but they don't read each other's records in the app.

---

## 12. Localisation

- ✅ **Hebrew is the default.** Right-to-left layout is enforced from the first launch.
- 🔜 **Russian** is available as an alternative, selectable **per device** (Phase 3).
- ✅ Child-facing Hebrew uses **feminine forms** (for example "את בוחרת"), because both girls are referred to as "she".
- ✅ Dates and times are always calculated in **Israel time** (Asia/Jerusalem, including daylight-saving changes).

---

## 13. Visual design

**This is extremely important.**

- Beautiful, charming and child-friendly, **not** a corporate dashboard.
- **Parents:** soft pastel colours (cream background, pink hearts, lavender, mint, peach, sky blue, butter yellow, deep-plum text) and a simpler, practical interface.
- **Butterflies, flowers and hearts** as playful illustrations. ✅ Hand-made SVG art is in `src/components/Art.tsx` and `src/components/garden/`.
- **Large, readable text** and intuitive controls. The font is **Rubik**, which covers Hebrew and Cyrillic.
- It must appeal to a 6-year-old without looking too childish for a 9-year-old.

### 13.1 The children's gardens — ✅ implemented (approved design, 28 November 2026)

The child tablet's home tab is a **storybook garden** that fills the width of the screen. Each girl has her own garden;
both are equally rich, not identical.

| | **Naomi — fairy garden** | **Arbel — sunny garden** |
|---|---|---|
| Colours | pink, lilac and purple on a soft lilac sky | warm yellow and red on a sunny cream sky |
| Scenery | a castle on a far hill, a blossom tree with a fairy door, toadstools, a pond with lily pads, stepping stones | a big sun, a red barn and fields, an apple tree with a swing, a white picket fence, a birdhouse, a watering can |
| Heart-flowers | daisy, cosmos, tulip, rose, bellflower, lavender | sunflower, poppy, tulip, marigold, gerbera, zinnia |
| Extras as hearts grow | fairy lights glow (5), a lotus on the pond (10), a rainbow (15) | party flags on the fence (5), bees (10), a kite (15) |
| Things to tap | the fairy door glows, the toadstool bounces, the pond ripples | the sun spins its rays, the swing swings, a bird pops out of the birdhouse |
| Always moving (gently) | 2 butterflies, **a snail**, drifting clouds, 3 soft sparkles, a pond ripple, fairy lights | 2 butterflies, drifting clouds, a ladybug, bees and kite once unlocked |

- **One flower = one earned heart.** The garden has 20 flower spots. Each earned heart is a blooming flower with a
  **large, high-contrast heart in its centre**; spots not earned yet are plain green **buds without hearts**, so the
  girls can count their hearts at a glance. Earned flowers are drawn about a third larger than buds and are equally
  prominent in both gardens.
- **Earned flowers are completely still.** Only a **newly earned** heart animates: its flower grows, blooms, shows its
  heart with a sparkle, then stays still. A speech bubble shows the parent's note ("לב חדש מאמא!"). If hearts arrived
  while the tablet was closed, they bloom the next time the garden opens (at most three at once).
- **Butterflies really fly:** two per garden, each flying a natural loop across the whole garden with flapping wings,
  sometimes landing on a flower to rest. Tapping one makes it dart away.
- **Each girl's crawling companion (D82):** besides the butterflies, Arbel has her ladybug and Naomi a **small pastel
  snail** with a colourful spiral shell. It crawls slowly between the flowers, stops now and then and gently moves its eye
  stalks, and turns around at the ends. Tapping it makes it tuck into its shell for a moment, then peek out and carry on.
- **Calm by design:** lively but peaceful. Arbel's sun and swing move only when tapped. With Android's "Remove
  animations" setting, everything is still.
- A progress sign in the garden shows "7 מתוך 20", how many flowers are left and the lifetime total.
- The rest of the child screen (header, tabs, cards) uses the same colours.

### 13.2 The 20-heart celebrations — ✅ implemented

Equally spectacular for both girls, each in her garden's style, with the same message structure:
- **Naomi:** "וואו, נעמי! הגינה הקסומה שלך פרחה!" A giant glowing flower opens in a twilight sky, a large **20** appears
  in its golden centre, rings of fairy lights and golden sparkles twinkle, and pink and purple butterflies burst out.
- **Arbel:** "וואו, ארבל! הגינה השמשית שלך פרחה!" A radiant sun rises with turning golden rays and a large **20**,
  20 little hearts pop in and circle it, red and yellow petals swirl, monarch butterflies burst out and confetti falls.
- Small flowers along the bottom stay subtle. The celebration still shows once per reward per tablet.

### 13.3 Other animations

- ✅ A heart floats up from the parent's button.
- ✅ Decorations float softly in the background of the parent screens.
- ✅ A check mark bounces when a parent marks a task done; finished days show a small flower in the calendar.
- 🔜 A proper app icon and splash screen (Phase 3). The app still uses the Expo template's placeholders.

---

## 14. Explicitly out of scope

Purchased gifts · heart-to-money conversion · mandatory tasks or task reminders on Friday or Saturday · team jars or shared balances · extra reward tiers · weekly behaviour goals or rotating targets ·
complex scoring · partial task credit · quality scores · streaks · leaderboards · sibling comparisons · real payments or banking ·
publishing on Google Play · behaviour subcategories or achievement categories for ❤️ or 😢 · special behaviour challenges or progress trackers ·
extra rewards for improved behaviour beyond the normal ❤️ · child-facing punishment dashboards or negative notifications on tablets ·
deducting hearts or money as a consequence · recording 😢 for emotions alone · automatically blocking or controlling a child's tablet ·
push notifications for 😢 consequences · selecting an incident date when recording 😢 · automatically blocking a second 😢 shortly after another ·
compensatory rewards or deductions when a 😢 is corrected ·
recurring or auto-resetting parent tasks · parent tasks for the children or linked to hearts, money or reminders · notifications for undated parent tasks.
