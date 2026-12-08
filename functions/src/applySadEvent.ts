import { FieldValue, Timestamp, type DocumentData, type DocumentReference, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { isDateStr, sundayOf } from './logic/week.js';
import { planWeek, type ConsequenceStatus, type WeekConsequence, type WeekEvent, type WeekSummary } from './sadLogic.js';

export type SadResult = 'updated' | 'noop' | 'missing' | 'invalid';

const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);

function toWeekEvent(id: string, d: DocumentData): WeekEvent {
  return {
    id,
    createdMs: ms(d.createdAt),
    removed: d.removedAt != null,
    resolved: d.resolvedAt != null,
    resolvedMs: ms(d.resolvedAt),
    consequenceId: typeof d.consequenceId === 'string' ? d.consequenceId : null,
    cleared: d.clearedAt != null,
  };
}

function toWeekConsequence(id: string, d: DocumentData): WeekConsequence {
  return {
    id,
    status: d.status as ConsequenceStatus,
    dueAtMs: ms(d.dueAt),
    reminderIds: Array.isArray(d.reminderIds) ? d.reminderIds.filter((x: unknown): x is string => typeof x === 'string') : null,
    cancelledByParent: d.status === 'cancelled' && typeof d.cancelledBy === 'string',
    triggeredBy: typeof d.triggeredBy === 'string' ? d.triggeredBy : null,
    resolvedCount: typeof d.resolvedCount === 'number' ? d.resolvedCount : 0,
  };
}

const SUMMARY_KEYS: (keyof WeekSummary)[] = ['count', 'open', 'pendingActive', 'resolved', 'lastResolvedMs', 'cleared', 'consequencesActive'];

/**
 * Recalculates one child's reminder week in a single transaction (see sadLogic.ts) and writes
 * only what changed. `stamp` is a reminder seen for the first time: it gets its week here.
 * Never touches hearts, money, chores or the garden.
 */
async function recalculateWeek(
  tx: Transaction,
  familyRef: DocumentReference,
  childId: string,
  weekId: string,
  stamp?: { id: string; data: DocumentData },
): Promise<SadResult> {
  const weekRef = familyRef.collection('sadWeeks').doc(`${childId}_${weekId}`);
  const [weekSnap, eventsSnap, consequencesSnap] = await Promise.all([
    tx.get(weekRef),
    tx.get(familyRef.collection('sadEvents').where('childId', '==', childId).where('weekId', '==', weekId)),
    tx.get(familyRef.collection('consequences').where('childId', '==', childId).where('weekId', '==', weekId)),
  ]);

  const events = eventsSnap.docs.filter((d) => d.id !== stamp?.id).map((d) => toWeekEvent(d.id, d.data()));
  if (stamp) events.push(toWeekEvent(stamp.id, stamp.data));
  const plan = planWeek(events, consequencesSnap.docs.map((d) => toWeekConsequence(d.id, d.data())));

  const now = FieldValue.serverTimestamp();
  let writes = 0;
  const events_ = familyRef.collection('sadEvents');
  const consequences_ = familyRef.collection('consequences');

  for (const [id, state] of Object.entries(plan.events)) {
    const update: DocumentData = { consequenceId: state.consequenceId, clearedAt: state.cleared ? now : null };
    if (stamp?.id === id) Object.assign(update, { countedAt: now, weekId });
    tx.update(events_.doc(id), update);
    writes++;
  }
  if (stamp && !(stamp.id in plan.events)) {
    tx.update(events_.doc(stamp.id), { countedAt: now, weekId });
    writes++;
  }

  for (const [id, change] of Object.entries(plan.consequences)) {
    const update: DocumentData = {};
    if (change.reminderIds) update.reminderIds = change.reminderIds;
    if (change.resolvedCount !== undefined) update.resolvedCount = change.resolvedCount;
    if (change.status === 'cancelled') Object.assign(update, { status: 'cancelled', cancelledAt: now, cancelledBecauseOf: change.cancelledBecauseOf ?? null });
    tx.update(consequences_.doc(id), update);
    writes++;
  }

  for (const c of plan.creates) {
    // Keyed by the reminder that made the day due: can never be created twice.
    tx.create(consequences_.doc(c.id), {
      childId,
      weekId,
      dueAt: now,
      triggeredBy: c.reminderIds[c.reminderIds.length - 1],
      reminderIds: c.reminderIds,
      resolvedCount: 0,
      status: 'due',
      scheduledDate: null,
      scheduledBy: null,
      scheduledAt: null,
      completedBy: null,
      completedAt: null,
      cancelledBy: null,
      cancelledAt: null,
      cancelledBecauseOf: null,
    });
    writes++;
  }

  const stored = weekSnap.data() ?? {};
  if (!weekSnap.exists || SUMMARY_KEYS.some((k) => stored[k] !== plan.summary[k])) {
    tx.set(weekRef, { childId, weekId, ...plan.summary, updatedAt: now }, { merge: true });
    writes++;
  }
  return writes > 0 ? 'updated' : 'noop';
}

/** A reminder was added, resolved, removed or edited: recalculate its week. */
export async function applySadEvent(db: Firestore, familyId: string, eventId: string): Promise<SadResult> {
  const familyRef = db.collection('families').doc(familyId);
  const eventRef = familyRef.collection('sadEvents').doc(eventId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(eventRef);
    if (!snap.exists) return 'missing';
    const event = snap.data()!;
    const childId = event.childId;
    if (typeof childId !== 'string') return 'invalid';
    // The week the parent recorded it in (D57). Reuse the stored weekId once counted.
    if (typeof event.weekId === 'string') return recalculateWeek(tx, familyRef, childId, event.weekId);
    if (!isDateStr(event.localDate)) return 'invalid';
    return recalculateWeek(tx, familyRef, childId, sundayOf(event.localDate), { id: eventId, data: event });
  });
}

/** A tablet-free day was created, scheduled, completed or cancelled: recalculate its week. */
export async function applyConsequence(db: Firestore, familyId: string, consequenceId: string): Promise<SadResult> {
  const familyRef = db.collection('families').doc(familyId);
  const ref = familyRef.collection('consequences').doc(consequenceId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return 'missing';
    const { childId, weekId } = snap.data()!;
    if (typeof childId !== 'string' || !isDateStr(weekId)) return 'invalid';
    return recalculateWeek(tx, familyRef, childId, weekId);
  });
}
