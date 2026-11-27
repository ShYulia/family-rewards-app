import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { normalizeSummary, normalizeThreshold, planHeart } from './heartLogic.js';

export type ApplyResult = 'applied' | 'applied-and-earned' | 'reversed' | 'skipped-removed' | 'noop' | 'missing';

/**
 * Brings the child's summary in line with one heart document, exactly once.
 *
 * Runs inside a Firestore transaction, so two parents awarding hearts at the same moment are
 * serialised, and a retried trigger re-reads the heart's server markers and does nothing twice.
 */
export async function applyHeart(db: Firestore, familyId: string, heartId: string): Promise<ApplyResult> {
  const familyRef = db.collection('families').doc(familyId);
  const heartRef = familyRef.collection('hearts').doc(heartId);
  const settingsRef = familyRef.collection('settings').doc('config');

  return db.runTransaction(async (tx) => {
    const heartSnap = await tx.get(heartRef);
    if (!heartSnap.exists) return 'missing';
    const heart = heartSnap.data()!;
    const childId = heart.childId as string;

    const summaryRef = familyRef.collection('summaries').doc(childId);
    const [summarySnap, settingsSnap] = await Promise.all([tx.get(summaryRef), tx.get(settingsRef)]);

    const plan = planHeart(
      {
        childId,
        applied: heart.appliedAt != null,
        removed: heart.removedAt != null,
        reversed: heart.reversedAt != null,
      },
      normalizeSummary(summarySnap.data()),
      normalizeThreshold(settingsSnap.data()?.heartThreshold),
    );

    const now = FieldValue.serverTimestamp();

    switch (plan.kind) {
      case 'apply': {
        const heartPatch: Record<string, unknown> = { appliedAt: now, progressAfter: plan.progressAfter };
        if (plan.earnedChoice) {
          // Deterministic id: the heart that completed the jar. Can never be created twice.
          const choiceRef = familyRef.collection('familyChoices').doc(heartId);
          tx.create(choiceRef, {
            childId,
            earnedAt: now,
            earnedByHeartId: heartId,
            status: 'waiting',
            activity: null,
            scheduledFor: null,
            completedAt: null,
          });
          heartPatch.earnedChoiceId = heartId;
        }
        tx.update(heartRef, heartPatch);
        tx.set(summaryRef, { ...plan.summary, childId, updatedAt: now }, { merge: true });
        return plan.earnedChoice ? 'applied-and-earned' : 'applied';
      }
      case 'reverse':
        tx.update(heartRef, { reversedAt: now, progressAfterReversal: plan.progressAfter });
        tx.set(summaryRef, { ...plan.summary, childId, updatedAt: now }, { merge: true });
        return 'reversed';
      case 'skip-removed':
        tx.update(heartRef, { reversedAt: now, neverApplied: true });
        return 'skipped-removed';
      case 'none':
        return 'noop';
    }
  });
}
