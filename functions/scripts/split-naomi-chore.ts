/**
 * One-time migration: split Naomi's combined "living room and bedroom" chore into two chores,
 * "לסדר את הסלון" and "לסדר את חדר השינה", each with its own checkbox.
 *
 *   npm run split-naomi-chore -- --project <your-project-id> --family <familyId>            (dry run)
 *   npm run split-naomi-chore -- --project <your-project-id> --family <familyId> --apply    (writes)
 *
 * Optional: --child <id> (default naomi), --task <id> (default naomi-living-bedroom).
 * Safe to run more than once. Nothing in the past changes: the old chore still counts today and
 * ends tonight; the two new chores start tomorrow with the same weekdays and reminder time.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { splitChore } from './splitChore.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const project = arg('project') ?? process.env.GCLOUD_PROJECT;
const familyId = arg('family') ?? '';
const childId = arg('child') ?? 'naomi';
const oldId = arg('task') ?? 'naomi-living-bedroom';
const apply = process.argv.includes('--apply');

if (!project || !familyId) {
  console.error('Usage: npm run split-naomi-chore -- --project <project-id> --family <familyId> [--apply]');
  process.exit(1);
}

async function main(): Promise<number> {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const db = getFirestore(initializeApp({ projectId: project }));

  const result = await splitChore(db, {
    familyId,
    childId,
    oldId,
    today,
    dryRun: !apply,
    chores: [
      { id: `${childId}-living-room`, title: 'לסדר את הסלון' },
      { id: `${childId}-bedroom`, title: 'לסדר את חדר השינה' },
    ],
  });

  if (result.status === 'missing-old') {
    const active = await db.collection(`families/${familyId}/tasks`).where('childId', '==', childId).get();
    console.error(`Chore "${oldId}" was not found. ${childId}'s chores:`);
    for (const d of active.docs) console.error(`  ${d.id}  "${d.get('title')}"  ends: ${d.get('endDate') ?? '—'}`);
    console.error('Run again with --task <id>.');
    return 1;
  }
  if (result.status === 'wrong-child') {
    console.error(`Chore "${oldId}" does not belong to ${childId}. Nothing changed.`);
    return 1;
  }
  if (result.status === 'already-done') {
    console.log('Already split. Nothing to do.');
    return 0;
  }

  const [end, create] = apply ? ['Ended', 'Created'] : ['(dry run — nothing written) would end', '(dry run — nothing written) would create'];
  if (result.endedOld) console.log(`${end} "${oldId}" after today (${result.oldEndDate}); today's checkmark still counts.`);
  for (const id of result.created) console.log(`${create} "${id}" starting ${result.startDate}.`);
  if (!apply) console.log('\nRun again with --apply to make these changes.');
  else console.log('\nDone. Restart the tablet app (or wait a moment) to see the two new chores from tomorrow.');
  return 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
