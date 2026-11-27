# Family Rewards — Product Specification

> **Status legend** used throughout this document
> ✅ **Implemented** (Phase 1, in the codebase) · 🔜 **Planned** (Phase 2 or 3, not built yet) · ❓ **Open** (not decided yet; see [DECISIONS.md](DECISIONS.md))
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
4. **No competition between siblings.** Each child progresses independently, and rewards benefit the whole family.
5. **No feature creep.** No tiers, team jars, gamification layers or extra currencies.

---

## 2. Users and devices

| Device | User | Access |
|---|---|---|
| Mother's Android phone | Parent | Full administration |
| Father's Android phone | Parent | Full administration |
| Arbel's Android tablet | Child | Read-only, own data only |
| Naomi's Android tablet | Child | Read-only, own data only |

- ✅ Each device signs in with its own account. Parent credentials are never used on tablets.
- ✅ All devices sync automatically through the cloud, in real time.
- ✅ Both children have the same features and permissions.
- ✅ Children cannot change anything: no hearts, no balances, no task confirmations, no records.
- ✅ Permissions are enforced by the backend (Firestore security rules and server logic), not just by hiding buttons.

---

## 3. Hearts ❤️ and sad-face events 😢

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

### 3.2 Sad-face events 😢 — ✅ Implemented

- A parent records 😢 for problematic behaviour, with an optional note.
- 😢 **never subtracts hearts or money.**
- 😢 records and any statistics about them are **visible to parents only**. Children can never read them; this is enforced by security rules.
- Undo and removal work the same way as for hearts.

---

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

## 5. Household responsibilities — 🔜 Planned (Phase 2)

### 5.1 Rules

- Tasks are **strictly binary: Done / Not Done.** No partial credit, quality scores or behaviour ratings.
- Tasks repeat **Sunday through Friday**. **Saturday is excluded** from paid household responsibilities. Hearts can still be awarded on Saturdays.
- **Only parents** confirm completion. Children cannot mark tasks.
- Parents can **correct completion for previous days until the weekly payout is finalised.**
- Tasks involve tidying **shared family spaces, including other family members' belongings**. This is intentional and reciprocal.
- **Do not invent tasks** to give both children the same number.

### 5.2 Initial tasks

| Child | Task | When |
|---|---|---|
| Arbel | Unload the dishwasher | During the day, before evening |
| Arbel | Check and tidy the playroom | 19:30 |
| Naomi | Check and tidy the living room **and** bedroom (**ONE combined task**) | 19:30 |

Expected tasks per week (Sunday–Friday): **Arbel 12** (2 × 6), **Naomi 6** (1 × 6).

### 5.3 Task management

- Parents must be able to manage tasks. The original requirements mention create, edit, pause and remove.
- ❓ The exact Phase 2 management UI is open. The minimum is the three tasks above.

---

## 6. Pocket money — 🔜 Planned (Phase 2)

- Each child can earn **up to 20 ILS per week** from household tasks.
- **Proportional payment:**

  > **Weekly payment = 20 ILS × completed tasks ÷ expected tasks**, rounded to the nearest whole shekel.

  - Each child is evaluated independently, so a different number of tasks doesn't change the maximum (20 ILS).
  - Examples: Arbel 11/12 → 18 ILS. Naomi 5/6 → 17 ILS. Naomi 6/6 → 20 ILS.
- **Payment is confirmed and credited on Friday.** The amount is calculated automatically, then credited once, after a parent confirms it.
- ❓ **The exact accounting period that a Friday payment covers is NOT decided.** See DECISIONS.md, open question Q1.
  The UI must show the covered period clearly once it is decided.
- Parents can record **purchases**, **bonuses** and **corrections**.
- **The wallet balance can never become negative.** A purchase larger than the balance must be rejected.
- A **complete financial history** is kept. Nothing is deleted; corrections are separate entries.
- **Only parents** can change balances. Children see their own balance.
  ❓ Whether children also see the full list of money entries is open (Q6).
- This is a **virtual ledger** only. There are no real payments or bank connections.

---

## 7. Weekly calendar — 🔜 Planned (Phase 2)

- The main calendar shows **one week at a time, not a month**.
- Seven days, **Sunday through Saturday**, with simple navigation to previous and future weeks.
- Visually appealing, with small hearts, flowers, butterflies or similar decorations.
- Selecting a day shows:
  - hearts earned
  - positive notes
  - household tasks and their Done / Not Done status
  - 😢 events, **for parents only**
- Children see their own calendar and **never** negative records.
- Parents can correct task completion for earlier days until that week's payout is finalised.

---

## 8. Daily 19:30 reminder — 🔜 Planned (Phase 2)

- At **19:30 Israel time**, each child's tablet shows a friendly notification reminding her to check her assigned room or rooms.
- Example (Hebrew): **"הגיע הזמן לבדוק שהכול מסודר! 🦋"** ("Time to check that everything is tidy! 🦋")
- Use a **gentle notification sound** if supported.
- Use **local scheduled notifications** where practical, so reminders work without internet.
- Respect Android notification permissions and the device's sound settings.
- ❓ Whether the reminder also fires on Saturday (when no tasks are paid) is open (Q4).

---

## 9. Parent interface

Goal: as few taps as possible.

| Element | Status |
|---|---|
| Both children's heart progress | ✅ |
| ❤️ and 😢 buttons (one tap each) | ✅ |
| Undo and Add-note bar after a tap | ✅ |
| "Last heart: who, when" per child | ✅ |
| Pending family rewards banner | ✅ (list only; scheduling 🔜 Phase 3) |
| Per-child history with note editing and removal | ✅ |
| Pocket-money balances | 🔜 Phase 2 |
| Today's tasks with completion buttons | 🔜 Phase 2 |
| Weekly payment confirmation | 🔜 Phase 2 |
| Weekly calendar | 🔜 Phase 2 |

The parent interface may be simpler and more practical than the children's.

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
| Weekly calendar | 🔜 Phase 2 |
| Household tasks | 🔜 Phase 2 |
| Pocket-money balance | 🔜 Phase 2 |

Children cannot edit records, award hearts, confirm tasks or change money.

---

## 11. Visibility matrix

| Data | Parents | The child herself | Her sibling |
|---|---|---|---|
| Hearts and their notes | ✅ read and write | read | ❌ |
| 😢 events and notes | ✅ read and write | ❌ never | ❌ never |
| Heart progress and lifetime total | read (server writes) | read | ❌ |
| Earned family choices | read (scheduling 🔜) | read | ❌ |
| Tasks and completions 🔜 | read and write | read | ❌ |
| Money balance and entries 🔜 | read and write | balance (entries ❓) | ❌ |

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
- **Soft pastel colours**: cream background, pink hearts, lavender, mint, peach, sky blue, butter yellow, deep-plum text.
- **Butterflies, flowers and hearts** as playful illustrations. ✅ Hand-made SVG art is in `src/components/Art.tsx`.
- **Gentle animations:**
  - ✅ A heart floats up from the parent's button.
  - ✅ A new heart pops into the child's garden.
  - ✅ Decorations float softly in the background.
  - 🔜 Task-completed animation (Phase 2).
- ✅ A **special celebration** at 20 hearts: falling butterflies, flowers and hearts, and a beating heart.
- **Large, readable text** and intuitive controls. The font is **Rubik**, which covers Hebrew and Cyrillic.
- It must appeal to a 6-year-old without looking too childish for a 9-year-old.
- Parents can have a simpler interface.
- 🔜 A proper app icon and splash screen (Phase 3). Phase 1 still uses the Expo template's placeholders.

---

## 14. Explicitly out of scope

Purchased gifts · heart-to-money conversion · team jars or shared balances · extra reward tiers · weekly behaviour goals or rotating targets ·
complex scoring · partial task credit · quality scores · streaks · leaderboards · sibling comparisons · real payments or banking ·
publishing on Google Play.
