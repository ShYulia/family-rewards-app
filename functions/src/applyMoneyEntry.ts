import { FieldValue, type Firestore } from 'firebase-admin/firestore';

export type MoneyResult = 'applied' | 'rejected-insufficient' | 'rejected-invalid' | 'noop' | 'missing';

/** Signed change in agorot for a parent-created money entry. */
export function moneyDelta(type: unknown, amount: unknown): number | null {
  if (typeof amount !== 'number' || !Number.isInteger(amount)) return null;
  switch (type) {
    case 'purchase':
      return amount > 0 ? -amount : null;
    case 'bonus':
      return amount > 0 ? amount : null;
    case 'correction':
      return amount !== 0 ? amount : null;
    default:
      return null;
  }
}

/**
 * Applies a purchase, bonus or correction to the child's wallet exactly once.
 * The wallet can never go below zero: such an entry is kept, marked rejected.
 */
export async function applyMoneyEntry(db: Firestore, familyId: string, entryId: string): Promise<MoneyResult> {
  const familyRef = db.collection('families').doc(familyId);
  const entryRef = familyRef.collection('moneyEntries').doc(entryId);

  return db.runTransaction(async (tx) => {
    const entrySnap = await tx.get(entryRef);
    if (!entrySnap.exists) return 'missing';
    const entry = entrySnap.data()!;
    if (entry.status != null) return 'noop'; // already applied/rejected, or created by the server

    const childId = entry.childId as string;
    const summaryRef = familyRef.collection('summaries').doc(childId);
    const summarySnap = await tx.get(summaryRef);
    const balance = Number(summarySnap.data()?.moneyAgorot ?? 0);
    const now = FieldValue.serverTimestamp();

    const delta = moneyDelta(entry.type, entry.amount);
    if (delta == null) {
      tx.update(entryRef, { status: 'rejected', rejectReason: 'invalid', processedAt: now });
      return 'rejected-invalid';
    }
    const next = balance + delta;
    if (next < 0) {
      tx.update(entryRef, { status: 'rejected', rejectReason: 'insufficient', balanceBefore: balance, processedAt: now });
      return 'rejected-insufficient';
    }
    tx.update(entryRef, { status: 'applied', delta, balanceAfter: next, processedAt: now });
    tx.set(summaryRef, { childId, moneyAgorot: next, updatedAt: now }, { merge: true });
    return 'applied';
  });
}
