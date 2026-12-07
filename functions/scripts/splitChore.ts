/**
 * Splits one existing chore into several chores without touching the past.
 *
 * The old chore ends TODAY (today's checkmark still counts) and the new chores start TOMORROW,
 * copying the old weekdays, label and reminder time. Old checkmarks, paid weeks and money entries
 * are never changed or deleted. Everything happens in one transaction, and re-running it is safe:
 * new chores that already exist are left alone, and an already-ended chore is not ended again.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

export interface NewChore {
  id: string;
  title: string;
}

export interface SplitResult {
  status: 'split' | 'already-done' | 'missing-old' | 'wrong-child';
  /** what was (or, in a dry run, would be) written */
  endedOld: boolean;
  created: string[];
  oldEndDate: string | null;
  startDate: string;
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export async function splitChore(
  db: Firestore,
  opts: { familyId: string; childId: string; oldId: string; chores: NewChore[]; today: string; dryRun?: boolean },
): Promise<SplitResult> {
  const family = db.doc(`families/${opts.familyId}`);
  const oldRef = family.collection('tasks').doc(opts.oldId);
  const startDate = addDays(opts.today, 1);

  return db.runTransaction(async (tx) => {
    const old = await tx.get(oldRef);
    const newRefs = opts.chores.map((c) => family.collection('tasks').doc(c.id));
    const existing = await Promise.all(newRefs.map((ref) => tx.get(ref)));
    const toCreate = opts.chores.filter((_, i) => !existing[i].exists);

    if (!old.exists) {
      return { status: 'missing-old', endedOld: false, created: [], oldEndDate: null, startDate };
    }
    const data = old.data()!;
    if (data.childId !== opts.childId) {
      return { status: 'wrong-child', endedOld: false, created: [], oldEndDate: data.endDate ?? null, startDate };
    }

    // End the old chore today, unless it already ends today or earlier.
    const endOld = data.endDate == null || data.endDate > opts.today;
    if (!endOld && toCreate.length === 0) {
      return { status: 'already-done', endedOld: false, created: [], oldEndDate: data.endDate, startDate };
    }

    if (!opts.dryRun) {
      if (endOld) tx.update(oldRef, { endDate: opts.today, updatedBy: 'migration', updatedAt: FieldValue.serverTimestamp() });
      opts.chores.forEach((chore, i) => {
        if (existing[i].exists) return;
        tx.create(newRefs[i], {
          childId: opts.childId,
          title: chore.title,
          time: data.time ?? null,
          reminderTime: data.reminderTime ?? null,
          days: data.days,
          order: (data.order ?? 0) + i,
          startDate,
          endDate: null,
          createdBy: 'migration',
          createdAt: FieldValue.serverTimestamp(),
        });
      });
    }
    return {
      status: 'split',
      endedOld: endOld,
      created: toCreate.map((c) => c.id),
      oldEndDate: endOld ? opts.today : data.endDate,
      startDate,
    };
  });
}
