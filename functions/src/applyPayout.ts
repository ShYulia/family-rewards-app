import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import {
  computePayout,
  DEFAULT_WEEKLY_MAX_AGOROT,
  doneKey,
  isDateStr,
  periodForFriday,
  weekdayOf,
  FRIDAY,
  type TaskSchedule,
} from './logic/week.js';

export type PayoutApplyResult = 'paid' | 'empty' | 'noop' | 'missing' | 'invalid' | 'superseded';

/**
 * The old weekly payment (before D99). Since D99 nothing creates requests any more (the rules
 * refuse them and the Friday job only locks), but this stays as a guard: a request for days that
 * are already credited instantly (on or after the child's `creditsFrom`) is never paid — it is
 * marked 'superseded' — so an old app version can't cause a second payment.
 *
 * Turns a weekly-pay request into money, exactly once.
 * The amount is always recalculated here from confirmed tasks — never trusted from a phone.
 * Afterwards the period is locked (summaries.paidThrough) so its tasks can't be changed.
 */
export async function applyPayout(db: Firestore, familyId: string, payoutId: string): Promise<PayoutApplyResult> {
  const familyRef = db.collection('families').doc(familyId);
  const payoutRef = familyRef.collection('weeklyPayouts').doc(payoutId);

  return db.runTransaction(async (tx) => {
    const payoutSnap = await tx.get(payoutRef);
    if (!payoutSnap.exists) return 'missing';
    const payout = payoutSnap.data()!;
    if (payout.status != null) return 'noop';

    const childId = payout.childId as string;
    const friday = payout.periodId as string;
    const now = FieldValue.serverTimestamp();
    if (!isDateStr(friday) || weekdayOf(friday) !== FRIDAY || payoutId !== `${childId}_${friday}`) {
      tx.update(payoutRef, { status: 'invalid', processedAt: now });
      return 'invalid';
    }
    const { start, end } = periodForFriday(friday);
    const creditsFromSnap = await tx.get(familyRef.collection('summaries').doc(childId));
    const creditsFrom = creditsFromSnap.data()?.creditsFrom;
    if (typeof creditsFrom === 'string' && end >= creditsFrom) {
      tx.update(payoutRef, { status: 'superseded', processedAt: now });
      return 'superseded';
    }

    const summaryRef = familyRef.collection('summaries').doc(childId);
    const [settingsSnap, summarySnap, tasksSnap, doneSnap, excusedSnap] = await Promise.all([
      tx.get(familyRef.collection('settings').doc('config')),
      tx.get(summaryRef),
      tx.get(familyRef.collection('tasks').where('childId', '==', childId)),
      tx.get(familyRef.collection('taskDone').where('childId', '==', childId).where('date', '>=', start).where('date', '<=', end)),
      tx.get(familyRef.collection('excusedDays').where('childId', '==', childId).where('date', '>=', start).where('date', '<=', end)),
    ]);

    const maxRaw = settingsSnap.data()?.weeklyMaxAgorot;
    const maxAgorot = typeof maxRaw === 'number' && Number.isInteger(maxRaw) && maxRaw >= 0 ? maxRaw : DEFAULT_WEEKLY_MAX_AGOROT;
    const tasks: TaskSchedule[] = tasksSnap.docs.map((d) => ({
      id: d.id,
      childId,
      days: Array.isArray(d.data().days) ? d.data().days : [],
      startDate: d.data().startDate,
      endDate: d.data().endDate ?? null,
      order: typeof d.data().order === 'number' ? d.data().order : 0,
    }));
    const done = new Set(doneSnap.docs.filter((d) => d.data().done === true).map((d) => doneKey(d.data().date, d.data().taskId)));
    const excused = new Set(excusedSnap.docs.filter((d) => d.data().excused === true).map((d) => d.data().date as string));
    const result = computePayout({ tasks, done, excused, start, end, maxAgorot });

    const balance = Number(summarySnap.data()?.moneyAgorot ?? 0);
    const paidThrough = (summarySnap.data()?.paidThrough as string | undefined) ?? '';
    const nextPaidThrough = end > paidThrough ? end : paidThrough;
    const days = {
      daysScheduled: result.scheduledDays,
      daysCompleted: result.completedDays,
      daysExcused: result.excusedDays,
      choresScheduled: result.choresScheduled,
      choresDone: result.choresDone,
    };

    if (result.scheduledDays === 0) {
      // No chores were scheduled that week: nothing to pay and no "+0 ₪" entry; just close the week.
      tx.set(summaryRef, { childId, paidThrough: nextPaidThrough, updatedAt: now }, { merge: true });
      tx.update(payoutRef, { status: 'empty', periodStart: start, periodEnd: end, ...days, amountAgorot: 0, paidAt: now });
      return 'empty';
    }

    const nextBalance = balance + result.amountAgorot;
    tx.create(familyRef.collection('moneyEntries').doc(`weekly_${payoutId}`), {
      childId,
      type: 'weekly',
      amount: result.amountAgorot,
      delta: result.amountAgorot,
      note: null,
      periodStart: start,
      periodEnd: end,
      ...days,
      localDate: friday,
      createdAt: now,
      createdBy: payout.requestedBy ?? null,
      status: 'applied',
      balanceAfter: nextBalance,
      processedAt: now,
    });
    tx.set(summaryRef, { childId, moneyAgorot: nextBalance, paidThrough: nextPaidThrough, updatedAt: now }, { merge: true });
    tx.update(payoutRef, { status: 'paid', periodStart: start, periodEnd: end, ...days, amountAgorot: result.amountAgorot, paidAt: now });
    return 'paid';
  });
}
