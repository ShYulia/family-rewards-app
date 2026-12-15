/**
 * One-time move to instant allowance credit (decision D99). Run it once, right after deploying the
 * D99 functions and rules, from a parent's computer with admin credentials.
 *
 *   npm run migrate-instant-credit -- --project <your-project-id>             (preview: changes nothing)
 *   npm run migrate-instant-credit -- --project <your-project-id> --apply     (credits and switches over)
 *
 * Optional: --family <familyId> (default: every family).
 *
 * For each child it:
 *   1. pays every ended Sunday–Thursday week that was never paid (for example a Friday that came
 *      after the old Friday job was removed), exactly like the old weekly payment, and locks it;
 *   2. credits what the still-open week has earned so far, as one "transition" line in the history;
 *   3. switches the child to instant credit (from then on every tick is credited at once);
 *   4. re-checks the open days once more.
 * Safe to run more than once: a child that was already switched over is skipped, so nothing is
 * ever paid twice. The preview prints exactly the amounts --apply would credit.
 *
 * Against the local emulator, set FIRESTORE_EMULATOR_HOST.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { israelToday, migrateAll, type MigrationReport } from '../src/instantCredit.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const project = arg('project') ?? process.env.GCLOUD_PROJECT;
const familyId = arg('family');
const apply = process.argv.includes('--apply');

if (!project) {
  console.error('Usage: npm run migrate-instant-credit -- --project <project-id> [--family <familyId>] [--apply]');
  process.exit(1);
}

const ils = (agorot: number) => `${(agorot / 100).toFixed(2)} ₪`;

function print(r: MigrationReport) {
  console.log(`\n${r.familyId} / ${r.childId}`);
  if (r.status === 'already-migrated') {
    console.log(`  already on instant credit since ${r.creditsFrom}. Nothing to do.`);
    return;
  }
  console.log(`  balance now:              ${ils(r.balanceBefore)}`);
  console.log(`  last paid day:            ${r.paidThroughBefore || '(never paid)'}`);
  if (r.missedWeeks.length === 0) console.log('  missed Friday payments:   none');
  for (const w of r.missedWeeks) {
    console.log(
      `  missed Friday ${w.friday}:   ${w.alreadyPaid ? 'already paid, skipped' : `${ils(w.amountAgorot)}  (${w.start}..${w.end}, ${w.choresDone}/${w.choresScheduled} chores, ${w.excusedDays} excused days)`}`,
    );
  }
  for (const d of r.openDays) console.log(`  open day ${d.date}:      ${ils(d.amountAgorot)}`);
  console.log(`  transition line:          ${ils(r.transitionAgorot)}`);
  console.log(`  total credited:           ${ils(r.totalAgorot)}`);
  console.log(`  balance after:            ${ils(r.balanceAfter)}`);
  console.log(`  locked through:           ${r.lockedThrough}`);
  console.log(`  instant credit from:      ${r.creditsFrom}`);
}

async function main() {
  const db = getFirestore(initializeApp({ projectId: project }));
  const today = israelToday();
  console.log(`${apply ? 'APPLYING' : 'PREVIEW (nothing is written; add --apply to run it)'} — today in Israel: ${today}`);
  const reports = await migrateAll(db, { today, dryRun: !apply, familyId });
  reports.forEach(print);
  if (!apply) console.log('\nPreview only. Check the amounts, then run again with --apply.');
  else console.log('\nDone. Every child is now on instant credit.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
