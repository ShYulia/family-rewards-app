import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { isDateStr, sundayOf } from './logic/week.js';
import { planSad, type WeekConsequence } from './sadLogic.js';

export type SadResult = 'counted' | 'counted-consequence-due' | 'uncounted' | 'uncounted-consequence-cancelled' | 'skipped-removed' | 'noop' | 'missing' | 'invalid';

/**
 * Keeps the weekly sad-face count and the consequences in line with one sad-face record,
 * exactly once, in a single transaction. Never touches hearts or money.
 */
export async function applySadEvent(db: Firestore, familyId: string, eventId: string): Promise<SadResult> {
  const familyRef = db.collection('families').doc(familyId);
  const eventRef = familyRef.collection('sadEvents').doc(eventId);

  return db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef);
    if (!eventSnap.exists) return 'missing';
    const event = eventSnap.data()!;
    const childId = event.childId as string;
    // The week the parent recorded it in (D57). Reuse the stored weekId once counted.
    const localDate = event.localDate as unknown;
    if (typeof event.weekId !== 'string' && !isDateStr(localDate)) return 'invalid';
    const weekId: string = typeof event.weekId === 'string' ? event.weekId : sundayOf(localDate as string);

    const weekRef = familyRef.collection('sadWeeks').doc(`${childId}_${weekId}`);
    const consequencesQuery = familyRef
      .collection('consequences')
      .where('childId', '==', childId)
      .where('weekId', '==', weekId);
    const [weekSnap, consequencesSnap] = await Promise.all([tx.get(weekRef), tx.get(consequencesQuery)]);

    const week = {
      count: Number(weekSnap.data()?.count ?? 0),
      consequencesActive: Number(weekSnap.data()?.consequencesActive ?? 0),
    };
    const consequences: WeekConsequence[] = consequencesSnap.docs.map((d) => ({
      id: d.id,
      status: d.data().status,
      dueAtMs: (d.data().dueAt as Timestamp | undefined)?.toMillis() ?? 0,
    }));

    const plan = planSad(
      { counted: event.countedAt != null, removed: event.removedAt != null, uncounted: event.uncountedAt != null },
      week,
      consequences,
    );
    const now = FieldValue.serverTimestamp();

    switch (plan.kind) {
      case 'count':
        if (plan.createConsequence) {
          // Keyed by the sad face that crossed the threshold: can never be created twice.
          tx.create(familyRef.collection('consequences').doc(eventId), {
            childId,
            weekId,
            dueAt: now,
            triggeredBy: eventId,
            status: 'due',
            scheduledDate: null,
            scheduledBy: null,
            scheduledAt: null,
            completedBy: null,
            completedAt: null,
            cancelledAt: null,
            cancelledBecauseOf: null,
          });
        }
        tx.set(weekRef, { childId, weekId, ...plan.week, updatedAt: now }, { merge: true });
        tx.update(eventRef, { countedAt: now, weekId });
        return plan.createConsequence ? 'counted-consequence-due' : 'counted';
      case 'uncount':
        if (plan.cancelConsequenceId) {
          tx.update(familyRef.collection('consequences').doc(plan.cancelConsequenceId), {
            status: 'cancelled',
            cancelledAt: now,
            cancelledBecauseOf: eventId,
          });
        }
        tx.set(weekRef, { childId, weekId, ...plan.week, updatedAt: now }, { merge: true });
        tx.update(eventRef, { uncountedAt: now });
        return plan.cancelConsequenceId ? 'uncounted-consequence-cancelled' : 'uncounted';
      case 'skip-removed':
        tx.update(eventRef, { uncountedAt: now, neverCounted: true });
        return 'skipped-removed';
      case 'none':
        return 'noop';
    }
  });
}
