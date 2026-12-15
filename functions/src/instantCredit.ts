import { FieldValue, type DocumentSnapshot, type Firestore, type Transaction } from 'firebase-admin/firestore';
import {
  addDays,
  computePayout,
  creditChanges,
  datesBetween,
  dayCredit,
  DEFAULT_WEEKLY_MAX_AGOROT,
  doneKey,
  isDateStr,
  isTaskWeekday,
  lockedThroughOn,
  NO_CREDIT,
  payoutFridayFor,
  periodForFriday,
  planForDay,
  type DateStr,
  type DayCreditState,
  type DayPlan,
  type TaskSchedule,
} from './logic/week.js';

/**
 * Instant allowance credit (decision D99).
 *
 * Every Sunday–Thursday day from the child's `creditsFrom` date on has one server document,
 * `dayCredits/{childId}_{date}`, holding the day's fixed allocation (its value and each chore's
 * share) and what has been credited for it. Whenever a done mark or an excused day changes, the
 * server works out what the day should be worth and credits or debits only the difference, in
 * one transaction together with the money-history lines and the balance. Running it again finds
 * nothing to change, so retries, duplicate trigger deliveries, the nightly check and the
 * migration can never pay anything twice.
 *
 * Days before `creditsFrom` belong to the old weekly payments and are never touched here.
 */

/** Today's date in Israel as YYYY-MM-DD (Node has full time-zone support). */
export function israelToday(now: Date = new Date()): DateStr {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** How far back the nightly check and the Friday lock look for days to re-check. */
export const RECHECK_DAYS = 14;

const familyRef = (db: Firestore, familyId: string) => db.collection('families').doc(familyId);
export const dayCreditId = (childId: string, date: DateStr) => `${childId}_${date}`;

function maxFrom(settings: DocumentSnapshot): number {
  const raw = settings.data()?.weeklyMaxAgorot;
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : DEFAULT_WEEKLY_MAX_AGOROT;
}

interface TaskRow extends TaskSchedule {
  title: string;
}

function readTasks(childId: string, docs: DocumentSnapshot[]): TaskRow[] {
  return docs.map((d) => {
    const data = d.data() ?? {};
    return {
      id: d.id,
      childId,
      title: typeof data.title === 'string' ? data.title : '',
      days: Array.isArray(data.days) ? data.days : [],
      startDate: data.startDate,
      endDate: data.endDate ?? null,
      order: typeof data.order === 'number' ? data.order : 0,
    };
  });
}

function intRecord(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (typeof v === 'number' && Number.isInteger(v)) out[k] = v;
  }
  return out;
}

function readPlan(snap: DocumentSnapshot): DayPlan {
  const d = snap.data() ?? {};
  return { value: typeof d.value === 'number' ? d.value : 0, shares: intRecord(d.shares) };
}

function readState(snap: DocumentSnapshot): DayCreditState {
  const d = snap.data() ?? {};
  return {
    excused: d.excused === true,
    tasks: intRecord(d.tasks),
    excusedTopUp: typeof d.excusedTopUp === 'number' ? d.excusedTopUp : 0,
    total: typeof d.creditedAgorot === 'number' ? d.creditedAgorot : 0,
  };
}

function sameState(a: DayCreditState, b: DayCreditState): boolean {
  const ka = Object.keys(a.tasks).sort();
  const kb = Object.keys(b.tasks).sort();
  return (
    a.excused === b.excused &&
    a.total === b.total &&
    a.excusedTopUp === b.excusedTopUp &&
    ka.length === kb.length &&
    ka.every((k, i) => k === kb[i] && a.tasks[k] === b.tasks[k])
  );
}

export type ReconcileResult = 'credited' | 'updated' | 'unchanged' | 'not-migrated' | 'before-start' | 'future' | 'no-task-day';

/**
 * Brings one child's day in line with its done marks and excused state (see the file comment).
 * The allocation is fixed the first time the day is looked at and never recalculated.
 * Money may go below zero here (a parent removing a mark after the money was spent, D99);
 * purchases still can't (applyMoneyEntry).
 */
export async function reconcileDay(db: Firestore, familyId: string, childId: string, date: DateStr, today: DateStr = israelToday()): Promise<ReconcileResult> {
  if (!isDateStr(date) || !isTaskWeekday(date)) return 'no-task-day';
  // A future day (for example an excused holiday next week) is credited when it arrives: the
  // nightly check looks at today just after midnight.
  if (date > today) return 'future';
  const fam = familyRef(db, familyId);
  const summaryRef = fam.collection('summaries').doc(childId);
  const dayRef = fam.collection('dayCredits').doc(dayCreditId(childId, date));

  return db.runTransaction(async (tx) => {
    const [summarySnap, daySnap, tasksSnap, settingsSnap, excusedSnap] = await Promise.all([
      tx.get(summaryRef),
      tx.get(dayRef),
      tx.get(fam.collection('tasks').where('childId', '==', childId)),
      tx.get(fam.collection('settings').doc('config')),
      tx.get(fam.collection('excusedDays').doc(`${childId}_${date}`)),
    ]);
    const creditsFrom = summarySnap.data()?.creditsFrom;
    if (typeof creditsFrom !== 'string') return 'not-migrated';
    if (date < creditsFrom) return 'before-start';

    const tasks = readTasks(childId, tasksSnap.docs);
    const plan = daySnap.exists ? readPlan(daySnap) : planForDay(tasks, date, maxFrom(settingsSnap));
    const ids = Object.keys(plan.shares).sort();
    const doneSnaps = ids.length > 0 ? await tx.getAll(...ids.map((id) => fam.collection('taskDone').doc(`${childId}_${doneKey(date, id)}`))) : [];
    // Who last changed each mark (for the history line), and which chores are done.
    const markBy = new Map<string, string | null>();
    const doneIds = new Set<string>();
    doneSnaps.forEach((snap, i) => {
      const data = snap.data();
      markBy.set(ids[i], typeof data?.updatedBy === 'string' ? data.updatedBy : null);
      if (data?.done === true) doneIds.add(ids[i]);
    });
    const excused = excusedSnap.data()?.excused === true;
    const next = dayCredit(plan, (id) => doneIds.has(id), excused);
    const prev = daySnap.exists ? readState(daySnap) : NO_CREDIT;
    if (daySnap.exists && sameState(prev, next)) return 'unchanged';

    const now = FieldValue.serverTimestamp();
    const titles: Record<string, string> = daySnap.exists ? { ...(daySnap.data()?.titles ?? {}) } : {};
    for (const task of tasks) if (task.id in plan.shares) titles[task.id] = task.title;

    const changes = creditChanges(prev, next);
    let balance = Number(summarySnap.data()?.moneyAgorot ?? 0);
    for (const change of changes) {
      balance += change.delta;
      tx.create(fam.collection('moneyEntries').doc(), {
        childId,
        type: change.kind,
        amount: Math.abs(change.delta),
        delta: change.delta,
        note: change.taskId ? titles[change.taskId] || null : null,
        taskId: change.taskId,
        reversal: change.delta < 0,
        localDate: date,
        createdAt: now,
        createdBy: change.taskId ? (markBy.get(change.taskId) ?? null) : (excusedSnap.data()?.updatedBy ?? null),
        status: 'applied',
        balanceAfter: balance,
        processedAt: now,
      });
    }
    writeDay(tx, dayRef, daySnap.exists, { childId, date, plan, titles, state: next, source: 'instant' });
    if (changes.length > 0) tx.set(summaryRef, { childId, moneyAgorot: balance, updatedAt: now }, { merge: true });
    return changes.length > 0 ? 'credited' : 'updated';
  });
}

function writeDay(
  tx: Transaction,
  ref: FirebaseFirestore.DocumentReference,
  exists: boolean,
  d: { childId: string; date: DateStr; plan: DayPlan; titles: Record<string, string>; state: DayCreditState; source: 'instant' | 'migration' },
) {
  const now = FieldValue.serverTimestamp();
  const body = {
    childId: d.childId,
    date: d.date,
    value: d.plan.value,
    shares: d.plan.shares,
    titles: d.titles,
    excused: d.state.excused,
    tasks: d.state.tasks,
    excusedTopUp: d.state.excusedTopUp,
    creditedAgorot: d.state.total,
    updatedAt: now,
  };
  if (exists) tx.update(ref, body);
  else tx.create(ref, { ...body, frozenAt: now, source: d.source });
}

/** Re-checks a range of days for one child (each day in its own transaction). */
export async function reconcileRange(db: Firestore, familyId: string, childId: string, from: DateStr, to: DateStr, today: DateStr = israelToday()) {
  const results: Partial<Record<ReconcileResult, number>> = {};
  if (from > to) return results;
  for (const date of datesBetween(from, to)) {
    const r = await reconcileDay(db, familyId, childId, date, today);
    results[r] = (results[r] ?? 0) + 1;
  }
  return results;
}

// ---------- Migration from the weekly Friday payments ----------

export interface MissedWeek {
  friday: DateStr;
  start: DateStr;
  end: DateStr;
  amountAgorot: number;
  choresDone: number;
  choresScheduled: number;
  excusedDays: number;
  /** a payment for this Friday already existed (nothing new is credited) */
  alreadyPaid: boolean;
}

export interface MigrationReport {
  familyId: string;
  childId: string;
  status: 'migrated' | 'already-migrated' | 'dry-run';
  balanceBefore: number;
  balanceAfter: number;
  paidThroughBefore: string;
  /** Friday weeks that ended but were never paid (paid now as ordinary weekly payments) */
  missedWeeks: MissedWeek[];
  /** earned so far in the week that is still open, credited as one transition line */
  openDays: { date: DateStr; amountAgorot: number }[];
  transitionAgorot: number;
  totalAgorot: number;
  lockedThrough: DateStr;
  creditsFrom: DateStr;
}

/**
 * Moves one child to instant credit, exactly once, in a single transaction:
 *   1. every ended Friday week that was never paid (for example a Friday after the old job was
 *      removed but before this ran) is paid as the old weekly payment would have paid it, with the
 *      same fixed entry id (`weekly_{childId}_{friday}`), and locked;
 *   2. the days of the week still open (up to today) get their `dayCredits` record and the money
 *      they have earned so far is credited as one "transition" line;
 *   3. `creditsFrom` is set, after which the triggers and the nightly check take over.
 * A child that already has `creditsFrom` is left alone, so running it twice changes nothing.
 * With `dryRun` it only reports what it would do.
 */
export async function migrateChild(
  db: Firestore,
  familyId: string,
  childId: string,
  opts: { today?: DateStr; dryRun?: boolean } = {},
): Promise<MigrationReport> {
  const today = opts.today ?? israelToday();
  const fam = familyRef(db, familyId);
  const summaryRef = fam.collection('summaries').doc(childId);
  const lockedThrough = lockedThroughOn(today);

  return db.runTransaction(async (tx) => {
    const [summarySnap, settingsSnap, tasksSnap] = await Promise.all([
      tx.get(summaryRef),
      tx.get(fam.collection('settings').doc('config')),
      tx.get(fam.collection('tasks').where('childId', '==', childId)),
    ]);
    const summary = summarySnap.data() ?? {};
    const balanceBefore = Number(summary.moneyAgorot ?? 0);
    const paidThrough = typeof summary.paidThrough === 'string' ? summary.paidThrough : '';
    const base = { familyId, childId, balanceBefore, paidThroughBefore: paidThrough, lockedThrough };
    if (typeof summary.creditsFrom === 'string') {
      return {
        ...base,
        status: 'already-migrated',
        balanceAfter: balanceBefore,
        missedWeeks: [],
        openDays: [],
        transitionAgorot: 0,
        totalAgorot: 0,
        creditsFrom: summary.creditsFrom,
      } satisfies MigrationReport;
    }

    const maxAgorot = maxFrom(settingsSnap);
    const tasks = readTasks(childId, tasksSnap.docs);
    const earliestStart = tasks.reduce<string>((min, t) => (isDateStr(t.startDate) && (!min || t.startDate < min) ? t.startDate : min), '');
    // The first day not covered by an earlier payment.
    const firstOpen = paidThrough ? addDays(paidThrough, 1) : earliestStart || addDays(lockedThrough, 1);
    const creditsFrom = [addDays(lockedThrough, 1), firstOpen].sort()[1];
    const rangeEnd = today;

    // Every done mark and excused day that can still matter, read once.
    const [doneSnap, excusedSnap] = firstOpen <= rangeEnd
      ? await Promise.all([
          tx.get(fam.collection('taskDone').where('childId', '==', childId).where('date', '>=', firstOpen).where('date', '<=', rangeEnd)),
          tx.get(fam.collection('excusedDays').where('childId', '==', childId).where('date', '>=', firstOpen).where('date', '<=', rangeEnd)),
        ])
      : [null, null];
    const done = new Set((doneSnap?.docs ?? []).filter((d) => d.data().done === true).map((d) => doneKey(d.data().date, d.data().taskId)));
    const excused = new Set((excusedSnap?.docs ?? []).filter((d) => d.data().excused === true).map((d) => d.data().date as string));

    // 1. Ended weeks that were never paid.
    const fridays: DateStr[] = [];
    for (let f = payoutFridayFor(addDays(firstOpen, -1)); periodForFriday(f).end <= lockedThrough; f = addDays(f, 7)) {
      if (periodForFriday(f).end < firstOpen) continue;
      fridays.push(f);
      if (fridays.length > 104) throw new Error(`migration for ${childId}: more than two years of unpaid weeks — check paidThrough`);
    }
    const payoutSnaps = fridays.length ? await tx.getAll(...fridays.map((f) => fam.collection('weeklyPayouts').doc(`${childId}_${f}`))) : [];
    const entrySnaps = fridays.length ? await tx.getAll(...fridays.map((f) => fam.collection('moneyEntries').doc(`weekly_${childId}_${f}`))) : [];

    // 2. The open days (after the locked week, up to today).
    const openDates = datesBetween(creditsFrom, rangeEnd).filter(isTaskWeekday);
    const daySnaps = openDates.length ? await tx.getAll(...openDates.map((d) => fam.collection('dayCredits').doc(dayCreditId(childId, d)))) : [];

    const weekResults = fridays.map((friday) => {
      const period = periodForFriday(friday);
      const start = period.start < firstOpen ? firstOpen : period.start;
      return { start, end: period.end, r: computePayout({ tasks, done, excused, start, end: period.end, maxAgorot }) };
    });
    const missedWeeks: MissedWeek[] = fridays.map((friday, i) => ({
      friday,
      start: weekResults[i].start,
      end: weekResults[i].end,
      amountAgorot: weekResults[i].r.amountAgorot,
      choresDone: weekResults[i].r.choresDone,
      choresScheduled: weekResults[i].r.choresScheduled,
      excusedDays: weekResults[i].r.excusedDays,
      alreadyPaid: entrySnaps[i].exists || payoutSnaps[i].data()?.status === 'paid',
    }));

    const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]));
    const openDays = openDates.map((date, i) => {
      const plan = planForDay(tasks, date, maxAgorot);
      const state = dayCredit(plan, (id) => done.has(doneKey(date, id)), excused.has(date));
      return { date, plan, state, exists: daySnaps[i].exists };
    });
    const transitionAgorot = openDays.filter((d) => !d.exists).reduce((s, d) => s + d.state.total, 0);
    const weeksAgorot = missedWeeks.filter((w) => !w.alreadyPaid).reduce((s, w) => s + w.amountAgorot, 0);
    const totalAgorot = weeksAgorot + transitionAgorot;
    const report: MigrationReport = {
      ...base,
      status: opts.dryRun ? 'dry-run' : 'migrated',
      balanceAfter: balanceBefore + totalAgorot,
      missedWeeks,
      openDays: openDays.map((d) => ({ date: d.date, amountAgorot: d.state.total })),
      transitionAgorot,
      totalAgorot,
      creditsFrom,
    };
    if (opts.dryRun) return report;

    const now = FieldValue.serverTimestamp();
    let balance = balanceBefore;
    missedWeeks.forEach((w, i) => {
      if (w.alreadyPaid) return;
      const r = weekResults[i].r;
      const days = {
        daysScheduled: r.scheduledDays,
        daysCompleted: r.completedDays,
        daysExcused: r.excusedDays,
        choresScheduled: r.choresScheduled,
        choresDone: r.choresDone,
      };
      const payoutId = `${childId}_${w.friday}`;
      if (r.scheduledDays > 0) {
        balance += r.amountAgorot;
        tx.create(fam.collection('moneyEntries').doc(`weekly_${payoutId}`), {
          childId,
          type: 'weekly',
          amount: r.amountAgorot,
          delta: r.amountAgorot,
          note: null,
          periodStart: w.start,
          periodEnd: w.end,
          ...days,
          localDate: w.friday,
          createdAt: now,
          createdBy: 'migration',
          status: 'applied',
          balanceAfter: balance,
          processedAt: now,
        });
      }
      tx.set(
        payoutSnaps[i].ref,
        {
          childId,
          periodId: w.friday,
          requestedBy: payoutSnaps[i].data()?.requestedBy ?? 'migration',
          status: r.scheduledDays > 0 ? 'paid' : 'empty',
          periodStart: w.start,
          periodEnd: w.end,
          ...days,
          amountAgorot: r.amountAgorot,
          paidAt: now,
          paidBy: 'migration',
        },
        { merge: true },
      );
    });

    for (const d of openDays) {
      if (d.exists) continue;
      writeDay(tx, fam.collection('dayCredits').doc(dayCreditId(childId, d.date)), false, {
        childId,
        date: d.date,
        plan: d.plan,
        titles: Object.fromEntries(Object.keys(d.plan.shares).map((id) => [id, titles[id] ?? ''])),
        state: d.state,
        source: 'migration',
      });
    }
    if (transitionAgorot > 0) {
      balance += transitionAgorot;
      const credited = openDays.filter((d) => !d.exists && d.state.total > 0);
      tx.create(fam.collection('moneyEntries').doc(`transition_${childId}`), {
        childId,
        type: 'transition',
        amount: transitionAgorot,
        delta: transitionAgorot,
        note: null,
        periodStart: credited[0].date,
        periodEnd: credited[credited.length - 1].date,
        localDate: today,
        createdAt: now,
        createdBy: 'migration',
        status: 'applied',
        balanceAfter: balance,
        processedAt: now,
      });
    }

    tx.set(
      summaryRef,
      {
        childId,
        moneyAgorot: balance,
        paidThrough: paidThrough > lockedThrough ? paidThrough : lockedThrough,
        creditsFrom,
        instantCreditSince: now,
        instantCreditMigratedOn: today,
        updatedAt: now,
      },
      { merge: true },
    );
    return report;
  });
}

async function childrenOf(db: Firestore, familyId?: string) {
  const families = familyId ? [familyRef(db, familyId)] : await db.collection('families').listDocuments();
  const out: { familyId: string; childId: string }[] = [];
  for (const family of families) {
    const children = await family.collection('children').get();
    for (const child of children.docs) out.push({ familyId: family.id, childId: child.id });
  }
  return out;
}

/**
 * The whole migration for every child: the migration transaction, then a re-check of every open
 * day (which also catches a mark saved in the instant between the two).
 */
export async function migrateAll(db: Firestore, opts: { today?: DateStr; dryRun?: boolean; familyId?: string } = {}) {
  const today = opts.today ?? israelToday();
  const reports: MigrationReport[] = [];
  for (const { familyId, childId } of await childrenOf(db, opts.familyId)) {
    const report = await migrateChild(db, familyId, childId, { today, dryRun: opts.dryRun });
    if (!opts.dryRun) await reconcileRange(db, familyId, childId, report.creditsFrom, today, today);
    reports.push(report);
  }
  return reports;
}

// ---------- Scheduled jobs ----------

/**
 * Just after midnight: re-checks the last two weeks of every migrated child (a safety net for a
 * missed trigger or a phone that synced late) and fixes today's allocation, so changes made during
 * the day only count from tomorrow. Children not yet migrated are left alone.
 */
export async function runNightlyCheck(db: Firestore, today: DateStr = israelToday(), familyId?: string) {
  const results: { familyId: string; childId: string; result: Partial<Record<ReconcileResult, number>> | 'not-migrated' }[] = [];
  for (const c of await childrenOf(db, familyId)) {
    const summary = (await familyRef(db, c.familyId).collection('summaries').doc(c.childId).get()).data() ?? {};
    if (typeof summary.creditsFrom !== 'string') {
      results.push({ ...c, result: 'not-migrated' });
      continue;
    }
    const from = [summary.creditsFrom, addDays(today, -RECHECK_DAYS)].sort()[1];
    results.push({ ...c, result: await reconcileRange(db, c.familyId, c.childId, from, today, today) });
  }
  return results;
}

export type LockResult = 'locked' | 'already-locked' | 'not-migrated';

/**
 * Friday 06:00: locks the week that just ended (Sunday–Thursday) so its marks and excused days
 * can no longer change. No money moves (it was credited during the week); the days are re-checked
 * first so the locked week is exactly right. A child not yet migrated is NOT locked: her unpaid
 * week stays open and the migration pays it.
 */
export async function runFridayLock(db: Firestore, today: DateStr = israelToday(), familyId?: string) {
  const lockThrough = lockedThroughOn(today);
  const results: { familyId: string; childId: string; result: LockResult }[] = [];
  for (const c of await childrenOf(db, familyId)) {
    const summaryRef = familyRef(db, c.familyId).collection('summaries').doc(c.childId);
    const summary = (await summaryRef.get()).data() ?? {};
    if (typeof summary.creditsFrom !== 'string') {
      results.push({ ...c, result: 'not-migrated' });
      continue;
    }
    const from = [summary.creditsFrom, addDays(lockThrough, -RECHECK_DAYS)].sort()[1];
    await reconcileRange(db, c.familyId, c.childId, from, lockThrough, today);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(summaryRef);
      const paidThrough = (snap.data()?.paidThrough as string | undefined) ?? '';
      if (paidThrough >= lockThrough) return 'already-locked' as const;
      tx.set(summaryRef, { paidThrough: lockThrough, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return 'locked' as const;
    });
    results.push({ ...c, result });
  }
  return results;
}
