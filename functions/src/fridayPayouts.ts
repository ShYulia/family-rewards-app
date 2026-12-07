import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { applyPayout, type PayoutApplyResult } from './applyPayout.js';
import { addDays, lastFridayOnOrBefore, periodForFriday, type DateStr } from './logic/week.js';

/** Today's date in Israel as YYYY-MM-DD (Node has full time-zone support). */
export function israelToday(now: Date = new Date()): DateStr {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export type AutoPayoutResult = PayoutApplyResult | 'already-locked';

/**
 * Makes sure the payout for one child and one Friday exists, then applies it. Safe to run any
 * number of times: the request has a fixed ID (`{childId}_{friday}`) and is created inside a
 * transaction only if missing, and applyPayout credits each request exactly once.
 * A week whose days are already locked (paid by an earlier run or a parent) is left alone.
 */
export async function autoPayout(db: Firestore, familyId: string, childId: string, friday: DateStr): Promise<AutoPayoutResult> {
  const familyRef = db.collection('families').doc(familyId);
  const payoutId = `${childId}_${friday}`;
  const payoutRef = familyRef.collection('weeklyPayouts').doc(payoutId);
  const summaryRef = familyRef.collection('summaries').doc(childId);
  const { end } = periodForFriday(friday);

  const created = await db.runTransaction(async (tx) => {
    const [payoutSnap, summarySnap] = await Promise.all([tx.get(payoutRef), tx.get(summaryRef)]);
    if (payoutSnap.exists) return true; // requested earlier (maybe not yet applied): apply below
    const paidThrough = (summarySnap.data()?.paidThrough as string | undefined) ?? '';
    if (end <= paidThrough) return false;
    tx.create(payoutRef, { childId, periodId: friday, requestedBy: 'auto', requestedAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!created) return 'already-locked';
  return applyPayout(db, familyId, payoutId);
}

/**
 * The Friday-morning job: for every family and child, pays this Friday's week. It also catches
 * up to two earlier Fridays that were never paid (for example if a run failed), oldest first.
 */
export async function runFridayPayouts(db: Firestore, today: DateStr = israelToday()) {
  const friday = lastFridayOnOrBefore(today);
  const fridays = [addDays(friday, -14), addDays(friday, -7), friday];
  const results: { familyId: string; childId: string; friday: DateStr; result: AutoPayoutResult }[] = [];
  const families = await db.collection('families').listDocuments();
  for (const family of families) {
    const children = await family.collection('children').get();
    for (const child of children.docs) {
      for (const f of fridays) {
        results.push({ familyId: family.id, childId: child.id, friday: f, result: await autoPayout(db, family.id, child.id, f) });
      }
    }
  }
  return results;
}
