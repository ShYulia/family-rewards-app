/**
 * Instant allowance credit (D99) against the Firestore emulator (run via `npm test`):
 * per-chore credit and reversal, excused days, fixed day allocation, no duplicates, the migration
 * from Friday payments (including missed Fridays), the Friday lock and the nightly check, and that
 * these never interfere with each other.
 *
 * Calendar used: Sun 2026-11-29 … Thu 12-03 (Friday 12-04), Sun 12-06 … Thu 12-10 (Friday 12-11),
 * Sun 12-13, Mon 14, Tue 15, Wed 16, Thu 17, Friday 12-18.
 */
import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyMoneyEntry } from '../src/applyMoneyEntry.js';
import { applyPayout } from '../src/applyPayout.js';
import { migrateAll, migrateChild, reconcileDay, runFridayLock, runNightlyCheck } from '../src/instantCredit.js';

let db: Firestore;
let fid: string;
const F = () => `families/${fid}`;
const TUE = '2026-12-15';

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with the Firestore emulator: npm test');
  db = getFirestore(initializeApp({ projectId: 'demo-family-rewards-credit' }, 'credit-test'));
});

afterAll(async () => {
  await Promise.all(getApps().map((a) => deleteApp(a)));
});

const ALL = [0, 1, 2, 3, 4];

beforeEach(async () => {
  fid = `fam-${randomUUID().slice(0, 8)}`;
  await db.doc(`${F()}/settings/config`).set({ heartThreshold: 20, weeklyMaxAgorot: 2000 });
  await db.doc(`${F()}/children/arbel`).set({ name: 'ארבל', order: 0 });
  await db.doc(`${F()}/children/naomi`).set({ name: 'נעמי', order: 1 });
  await db.doc(`${F()}/tasks/a-dishes`).set({ childId: 'arbel', title: 'לפרוק את מדיח הכלים', days: ALL, startDate: '2026-11-01', endDate: null, order: 0 });
  await db.doc(`${F()}/tasks/a-playroom`).set({ childId: 'arbel', title: 'לסדר את חדר המשחקים', days: ALL, startDate: '2026-11-01', endDate: null, order: 1 });
  await db.doc(`${F()}/tasks/n-living`).set({ childId: 'naomi', title: 'לסדר את הסלון', days: ALL, startDate: '2026-11-01', endDate: null, order: 0 });
  await db.doc(`${F()}/tasks/n-bedroom`).set({ childId: 'naomi', title: 'לסדר את חדר השינה', days: ALL, startDate: '2026-11-01', endDate: null, order: 1 });
  // Friday 12-11 was paid the old way: the days up to Thursday 12-10 are paid and locked.
  await db.doc(`${F()}/summaries/arbel`).set({ childId: 'arbel', moneyAgorot: 4250, paidThrough: '2026-12-10' });
  await db.doc(`${F()}/summaries/naomi`).set({ childId: 'naomi', moneyAgorot: 2700, paidThrough: '2026-12-10' });
});

const summary = async (childId = 'arbel') => (await db.doc(`${F()}/summaries/${childId}`).get()).data() ?? {};
const balance = async (childId = 'arbel') => Number((await summary(childId)).moneyAgorot);
const dayDoc = async (childId: string, date: string) => (await db.doc(`${F()}/dayCredits/${childId}_${date}`).get()).data();
const entries = async (childId = 'arbel', type?: string) =>
  (await db.collection(`${F()}/moneyEntries`).where('childId', '==', childId).get()).docs
    .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown> & { id: string })
    .filter((e) => !type || e.type === type);
const sum = (list: Record<string, unknown>[]) => list.reduce((s, e) => s + Number(e.delta), 0);

async function mark(childId: string, date: string, taskId: string, done = true, by = 'mom') {
  await db.doc(`${F()}/taskDone/${childId}_${date}_${taskId}`).set({ childId, date, taskId, done, updatedBy: by });
}
async function excuse(childId: string, date: string, excused = true, by = 'dad') {
  await db.doc(`${F()}/excusedDays/${childId}_${date}`).set({ childId, date, excused, updatedBy: by });
}
/** What the trigger does after a parent's write. */
const credit = (childId: string, date: string, today = TUE) => reconcileDay(db, fid, childId, date, today);
/** A child already switched over on Sunday 12-13 with nothing open. */
async function switched(childId = 'arbel') {
  const r = await migrateChild(db, fid, childId, { today: '2026-12-13' });
  expect(r.status).toBe('migrated');
}

describe('before the migration nothing is credited', () => {
  it('a tick on a child not yet switched over credits nothing (the migration settles it)', async () => {
    await mark('arbel', TUE, 'a-dishes');
    expect(await credit('arbel', TUE)).toBe('not-migrated');
    expect(await balance()).toBe(4250);
    expect(await entries()).toHaveLength(0);
    expect(await dayDoc('arbel', TUE)).toBeUndefined();
  });
});

describe('instant credit (D99)', () => {
  it("the user's example: 42.50 ₪ and two chores worth 2 ₪ each → 46.50 ₪ at once", async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    expect(await credit('arbel', TUE)).toBe('credited');
    expect(await balance()).toBe(4450);
    await mark('arbel', TUE, 'a-playroom', true, 'dad');
    await credit('arbel', TUE);
    expect(await balance()).toBe(4650);

    const lines = await entries('arbel', 'chore');
    expect(lines).toHaveLength(2);
    expect(lines.map((e) => [e.note, e.delta, e.localDate, e.status]).sort()).toEqual([
      ['לסדר את חדר המשחקים', 200, TUE, 'applied'],
      ['לפרוק את מדיח הכלים', 200, TUE, 'applied'],
    ]);
    expect(lines.find((e) => e.taskId === 'a-playroom')).toMatchObject({ createdBy: 'dad', amount: 200, reversal: false, balanceAfter: 4650 });
    expect(await dayDoc('arbel', TUE)).toMatchObject({ value: 400, shares: { 'a-dishes': 200, 'a-playroom': 200 }, creditedAgorot: 400, excused: false });
  });

  it('removing a mark takes the share back, with its own history line', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    await mark('arbel', TUE, 'a-dishes', false, 'dad');
    await credit('arbel', TUE);
    expect(await balance()).toBe(4250);
    const lines = await entries('arbel', 'chore');
    expect(lines.map((e) => e.delta).sort()).toEqual([-200, 200]);
    expect(lines.find((e) => Number(e.delta) < 0)).toMatchObject({ reversal: true, amount: 200, createdBy: 'dad', note: 'לפרוק את מדיח הכלים' });
    // Ticking it again credits it again (once).
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    expect(await balance()).toBe(4450);
  });

  it('a reversal may take the balance below zero; purchases still may not', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    await db.doc(`${F()}/summaries/arbel`).update({ moneyAgorot: 100 }); // she spent the rest
    await mark('arbel', TUE, 'a-dishes', false);
    await credit('arbel', TUE);
    expect(await balance()).toBe(-100);
    await db.doc(`${F()}/moneyEntries/buy-1`).set({ childId: 'arbel', type: 'purchase', amount: 50, note: 'מסטיק', localDate: TUE, createdBy: 'mom' });
    expect(await applyMoneyEntry(db, fid, 'buy-1')).toBe('rejected-insufficient');
    expect(await balance()).toBe(-100);
    // A bonus still works and brings her back up.
    await db.doc(`${F()}/moneyEntries/bonus-1`).set({ childId: 'arbel', type: 'bonus', amount: 300, note: 'עזרה', localDate: TUE, createdBy: 'mom' });
    expect(await applyMoneyEntry(db, fid, 'bonus-1')).toBe('applied');
    expect(await balance()).toBe(200);
  });

  it('never pays twice: repeated and concurrent runs for the same tick credit once', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => credit('arbel', TUE)));
    expect(results.filter((r) => r === 'credited')).toHaveLength(1);
    expect(await credit('arbel', TUE)).toBe('unchanged');
    expect(await balance()).toBe(4450);
    expect(await entries('arbel', 'chore')).toHaveLength(1);
  });

  it('quick tick / untick / tick sequences always end at the right balance', async () => {
    await switched();
    for (const done of [true, false, true, false, true]) {
      await mark('arbel', TUE, 'a-dishes', done);
      await Promise.all([credit('arbel', TUE), credit('arbel', TUE)]);
    }
    expect(await balance()).toBe(4450);
    const lines = await entries('arbel', 'chore');
    expect(sum(lines)).toBe(200);
  });

  it('the money-history lines chain their balances correctly', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await mark('arbel', TUE, 'a-playroom');
    await credit('arbel', TUE);
    const lines = (await entries('arbel', 'chore')).sort((a, b) => Number(a.balanceAfter) - Number(b.balanceAfter));
    expect(lines.map((e) => e.balanceAfter)).toEqual([4450, 4650]);
  });

  it('a done mark on a Friday or for a chore that is not due credits nothing', async () => {
    await switched();
    expect(await reconcileDay(db, fid, 'arbel', '2026-12-18', '2026-12-18')).toBe('no-task-day');
    await mark('arbel', TUE, 'n-living'); // Naomi's chore under Arbel's name
    expect(await credit('arbel', TUE)).toBe('updated'); // records the day, no money
    expect(await balance()).toBe(4250);
  });

  it('a day is never worth more than 4 ₪ and a week never more than 20 ₪', async () => {
    await switched();
    await db.doc(`${F()}/tasks/a-extra`).set({ childId: 'arbel', title: 'נוספת', days: ALL, startDate: '2026-12-01', endDate: null, order: 2 });
    const days = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
    for (const d of days) {
      for (const id of ['a-dishes', 'a-playroom', 'a-extra']) await mark('arbel', d, id);
      await credit('arbel', d, '2026-12-17');
      expect((await dayDoc('arbel', d))?.creditedAgorot).toBe(400);
    }
    expect(await balance()).toBe(4250 + 2000);
    expect((await dayDoc('arbel', TUE))?.shares).toEqual({ 'a-dishes': 134, 'a-playroom': 133, 'a-extra': 133 });
  });
});

describe('excused days', () => {
  it('excusing tops the day up to 4 ₪ in one line; un-excusing takes it back to the done chores', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    await excuse('arbel', TUE);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4650);
    const ex = await entries('arbel', 'excused');
    expect(ex).toHaveLength(1);
    expect(ex[0]).toMatchObject({ delta: 200, createdBy: 'dad', localDate: TUE, reversal: false });

    // Ticking the other chore on an excused day changes nothing (the day is already full).
    await mark('arbel', TUE, 'a-playroom');
    expect(await credit('arbel', TUE)).toBe('updated');
    expect(await balance()).toBe(4650);

    // Un-excused: both chores are done, so the day is still worth 4 ₪ — no line.
    await excuse('arbel', TUE, false);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4650);
    expect(await entries('arbel', 'excused')).toHaveLength(1);

    // Untick one: −2 ₪ for that chore.
    await mark('arbel', TUE, 'a-playroom', false);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4450);
  });

  it('un-excusing a day with nothing done takes the whole 4 ₪ back', async () => {
    await switched();
    await excuse('arbel', TUE);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4650);
    await excuse('arbel', TUE, false);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4250);
    expect((await entries('arbel', 'excused')).map((e) => [e.delta, e.reversal]).sort()).toEqual([
      [-400, true],
      [400, false],
    ]);
  });

  it('an excused day still to come is credited when it arrives (nightly check), not before', async () => {
    await switched();
    await excuse('arbel', '2026-12-17');
    expect(await credit('arbel', '2026-12-17', TUE)).toBe('future');
    expect(await balance()).toBe(4250);
    await runNightlyCheck(db, '2026-12-16', fid);
    expect(await balance()).toBe(4250);
    await runNightlyCheck(db, '2026-12-17', fid);
    expect(await balance()).toBe(4650);
    await runNightlyCheck(db, '2026-12-17', fid); // again: nothing more
    expect(await balance()).toBe(4650);
  });

  it('an excused day without chores earns nothing', async () => {
    await switched();
    await db.doc(`${F()}/tasks/a-dishes`).update({ days: [0, 1, 3, 4] });
    await db.doc(`${F()}/tasks/a-playroom`).update({ days: [0, 1, 3, 4] });
    await excuse('arbel', TUE);
    await credit('arbel', TUE);
    expect(await balance()).toBe(4250);
  });
});

describe('the day allocation is fixed: changes count from the next day', () => {
  it('a chore added to today does not reduce what was already earned', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE); // fixes today: two chores, 2 ₪ each
    expect(await balance()).toBe(4450);
    // (The rules only allow new chores from tomorrow; this simulates one starting today anyway.)
    await db.doc(`${F()}/tasks/a-new`).set({ childId: 'arbel', title: 'חדשה', days: ALL, startDate: TUE, endDate: null, order: 2 });
    await mark('arbel', TUE, 'a-playroom');
    await mark('arbel', TUE, 'a-new');
    await credit('arbel', TUE);
    expect(await balance()).toBe(4650); // 2 + 2; the new chore isn't part of today's 4 ₪
    expect((await dayDoc('arbel', TUE))?.shares).toEqual({ 'a-dishes': 200, 'a-playroom': 200 });
    expect(await entries('arbel', 'chore')).toHaveLength(2); // no negative "adjustment" line

    // Tomorrow the day is divided among three chores.
    await mark('arbel', '2026-12-16', 'a-dishes');
    await credit('arbel', '2026-12-16', '2026-12-16');
    expect((await dayDoc('arbel', '2026-12-16'))?.shares).toEqual({ 'a-dishes': 134, 'a-playroom': 133, 'a-new': 133 });
    expect(await balance()).toBe(4650 + 134);
  });

  it('reordering or a new weekly maximum during the day keeps today’s values', async () => {
    await switched();
    await db.doc(`${F()}/tasks/a-extra`).set({ childId: 'arbel', title: 'נוספת', days: ALL, startDate: '2026-12-01', endDate: null, order: 2 });
    await runNightlyCheck(db, TUE, fid); // just after midnight: today's allocation is fixed
    expect((await dayDoc('arbel', TUE))?.shares).toEqual({ 'a-dishes': 134, 'a-playroom': 133, 'a-extra': 133 });
    await db.doc(`${F()}/tasks/a-extra`).update({ order: -1 });
    await db.doc(`${F()}/settings/config`).update({ weeklyMaxAgorot: 3000 });
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    expect(await balance()).toBe(4250 + 134);
    // The next day uses the new list order and maximum (6 ₪ a day).
    await mark('arbel', '2026-12-16', 'a-extra');
    await credit('arbel', '2026-12-16', '2026-12-16');
    expect((await dayDoc('arbel', '2026-12-16'))?.value).toBe(600);
    expect(await balance()).toBe(4250 + 134 + 200);
  });
});

describe('migration from the Friday payments', () => {
  it('credits what the open week has earned so far as one transition line and switches over', async () => {
    await mark('arbel', '2026-12-13', 'a-dishes');
    await mark('arbel', '2026-12-13', 'a-playroom');
    await mark('arbel', '2026-12-14', 'a-dishes');
    await mark('arbel', TUE, 'a-playroom');
    await mark('arbel', '2026-12-10', 'a-dishes', false); // already paid: never touched
    await excuse('arbel', '2026-12-16'); // tomorrow: credited when it arrives

    const preview = await migrateChild(db, fid, 'arbel', { today: TUE, dryRun: true });
    expect(preview).toMatchObject({ status: 'dry-run', missedWeeks: [], transitionAgorot: 800, totalAgorot: 800, balanceAfter: 5050, creditsFrom: '2026-12-11' });
    expect(await balance()).toBe(4250); // the preview wrote nothing
    expect(await dayDoc('arbel', '2026-12-13')).toBeUndefined();

    const r = await migrateChild(db, fid, 'arbel', { today: TUE });
    expect(r).toMatchObject({ status: 'migrated', transitionAgorot: 800, balanceAfter: 5050, lockedThrough: '2026-12-10' });
    expect(r.openDays).toEqual([
      { date: '2026-12-13', amountAgorot: 400 },
      { date: '2026-12-14', amountAgorot: 200 },
      { date: TUE, amountAgorot: 200 },
    ]);
    expect(await summary()).toMatchObject({ moneyAgorot: 5050, paidThrough: '2026-12-10', creditsFrom: '2026-12-11', instantCreditMigratedOn: TUE });
    expect((await entries('arbel', 'transition'))[0]).toMatchObject({ id: 'transition_arbel', delta: 800, periodStart: '2026-12-13', periodEnd: TUE, balanceAfter: 5050 });
    expect(await dayDoc('arbel', '2026-12-14')).toMatchObject({ creditedAgorot: 200, source: 'migration', tasks: { 'a-dishes': 200 } });
    expect(await dayDoc('arbel', '2026-12-16')).toBeUndefined();

    // From now on each tick is credited at once, and a correction to a migrated day works too.
    await mark('arbel', '2026-12-14', 'a-playroom');
    await credit('arbel', '2026-12-14');
    expect(await balance()).toBe(5250);
    await mark('arbel', '2026-12-13', 'a-dishes', false);
    await credit('arbel', '2026-12-13');
    expect(await balance()).toBe(5050);
  });

  it('pays missed Friday weeks exactly like the old payment, then the open week', async () => {
    // Last payment was Friday 11-27 (days to 11-26). Fridays 12-04 and 12-11 never ran.
    await db.doc(`${F()}/summaries/naomi`).set({ childId: 'naomi', moneyAgorot: 2700, paidThrough: '2026-11-26' });
    for (const d of ['2026-11-29', '2026-11-30', '2026-12-01']) {
      await mark('naomi', d, 'n-living');
      await mark('naomi', d, 'n-bedroom');
    }
    await mark('naomi', '2026-12-02', 'n-living'); // half a day
    await excuse('naomi', '2026-12-07'); // a sick day in the next week
    await mark('naomi', '2026-12-08', 'n-living');
    await mark('naomi', '2026-12-14', 'n-bedroom'); // the open week

    const r = await migrateChild(db, fid, 'naomi', { today: TUE });
    expect(r.missedWeeks).toEqual([
      { friday: '2026-12-04', start: '2026-11-29', end: '2026-12-03', amountAgorot: 1400, choresDone: 7, choresScheduled: 10, excusedDays: 0, alreadyPaid: false },
      { friday: '2026-12-11', start: '2026-12-06', end: '2026-12-10', amountAgorot: 600, choresDone: 1, choresScheduled: 8, excusedDays: 1, alreadyPaid: false },
    ]);
    expect(r).toMatchObject({ transitionAgorot: 200, totalAgorot: 2200, balanceAfter: 4900, creditsFrom: '2026-12-11' });
    expect(await summary('naomi')).toMatchObject({ moneyAgorot: 4900, paidThrough: '2026-12-10', creditsFrom: '2026-12-11' });
    const weekly = await entries('naomi', 'weekly');
    expect(weekly.map((e) => [e.id, e.delta]).sort()).toEqual([
      ['weekly_naomi_2026-12-04', 1400],
      ['weekly_naomi_2026-12-11', 600],
    ]);
    expect((await db.doc(`${F()}/weeklyPayouts/naomi_2026-12-04`).get()).data()).toMatchObject({ status: 'paid', amountAgorot: 1400, paidBy: 'migration' });
    // The locked weeks no longer change by re-checking.
    await runNightlyCheck(db, TUE, fid);
    expect(await balance('naomi')).toBe(4900);
  });

  it('a week that was already paid is never paid again', async () => {
    await db.doc(`${F()}/summaries/naomi`).set({ childId: 'naomi', moneyAgorot: 2700, paidThrough: '2026-12-03' });
    // Friday 12-11's payment exists although paidThrough didn't move (defensive: e.g. restored data).
    await db.doc(`${F()}/moneyEntries/weekly_naomi_2026-12-11`).set({ childId: 'naomi', type: 'weekly', amount: 800, delta: 800, status: 'applied' });
    await mark('naomi', '2026-12-08', 'n-living');
    const r = await migrateChild(db, fid, 'naomi', { today: TUE });
    expect(r.missedWeeks).toMatchObject([{ friday: '2026-12-11', alreadyPaid: true }]);
    expect(r.totalAgorot).toBe(0);
    expect(await balance('naomi')).toBe(2700);
  });

  it('migrating twice (or concurrently) changes nothing the second time', async () => {
    await mark('arbel', '2026-12-14', 'a-dishes');
    const [a, b] = await Promise.all([migrateChild(db, fid, 'arbel', { today: TUE }), migrateChild(db, fid, 'arbel', { today: TUE })]);
    expect([a.status, b.status].sort()).toEqual(['already-migrated', 'migrated']);
    expect((await migrateChild(db, fid, 'arbel', { today: TUE })).status).toBe('already-migrated');
    expect(await balance()).toBe(4450);
    expect(await entries('arbel', 'transition')).toHaveLength(1);
  });

  it('migration, ticks and the nightly check running at the same time never double-credit or lose money', async () => {
    for (const d of ['2026-12-13', '2026-12-14']) await mark('arbel', d, 'a-dishes');
    await mark('arbel', TUE, 'a-dishes');
    // Everything at once: the migration, the trigger for today's tick (twice, as a redelivery), and the nightly check.
    await Promise.all([
      migrateAll(db, { today: TUE, familyId: fid }),
      credit('arbel', TUE),
      credit('arbel', TUE),
      runNightlyCheck(db, TUE, fid),
    ]);
    // A tick that lands right after the migration.
    await mark('arbel', TUE, 'a-playroom');
    await Promise.all([credit('arbel', TUE), runNightlyCheck(db, TUE, fid)]);
    expect(await balance()).toBe(4250 + 200 * 4);
    const moneyLines = await entries('arbel');
    expect(sum(moneyLines)).toBe(800);
    // Every day agrees with its record.
    for (const [d, v] of [['2026-12-13', 200], ['2026-12-14', 200], [TUE, 400]] as const) expect((await dayDoc('arbel', d))?.creditedAgorot).toBe(v);
  });

  it('migrateAll switches every child; a preview of all children writes nothing', async () => {
    await mark('naomi', '2026-12-14', 'n-living');
    const preview = await migrateAll(db, { today: TUE, familyId: fid, dryRun: true });
    expect(preview.map((r) => [r.childId, r.status, r.totalAgorot])).toEqual([
      ['arbel', 'dry-run', 0],
      ['naomi', 'dry-run', 200],
    ]);
    expect((await summary('naomi')).creditsFrom).toBeUndefined();
    const done = await migrateAll(db, { today: TUE, familyId: fid });
    expect(done.map((r) => r.status)).toEqual(['migrated', 'migrated']);
    expect(await balance('naomi')).toBe(2900);
  });

  it('migrating on a Friday or Saturday: the week that ended is paid and locked, nothing is open', async () => {
    await mark('arbel', '2026-12-17', 'a-dishes');
    await mark('arbel', '2026-12-16', 'a-dishes');
    await mark('arbel', '2026-12-16', 'a-playroom');
    const r = await migrateChild(db, fid, 'arbel', { today: '2026-12-19' }); // Saturday; Friday 12-18 never paid
    expect(r.missedWeeks.map((w) => [w.friday, w.amountAgorot])).toEqual([['2026-12-18', 600]]);
    expect(r).toMatchObject({ openDays: [], transitionAgorot: 0, creditsFrom: '2026-12-18', lockedThrough: '2026-12-17' });
    expect(await summary()).toMatchObject({ moneyAgorot: 4850, paidThrough: '2026-12-17' });
  });

  it('a new family with no payments yet starts from its first chore', async () => {
    await db.doc(`${F()}/summaries/naomi`).set({ childId: 'naomi', moneyAgorot: 0 });
    await db.doc(`${F()}/tasks/n-living`).update({ startDate: '2026-12-14' });
    await db.doc(`${F()}/tasks/n-bedroom`).update({ startDate: '2026-12-14' });
    await mark('naomi', '2026-12-14', 'n-living');
    const r = await migrateChild(db, fid, 'naomi', { today: TUE });
    expect(r).toMatchObject({ missedWeeks: [], totalAgorot: 200, creditsFrom: '2026-12-14' });
  });
});

describe('Friday lock and the old weekly payment after the switch', () => {
  it('Friday morning locks the week without paying anything', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    const before = await entries();
    const results = (await runFridayLock(db, '2026-12-18', fid)).filter((r) => r.childId === 'arbel');
    expect(results).toEqual([{ familyId: fid, childId: 'arbel', result: 'locked' }]);
    expect(await summary()).toMatchObject({ paidThrough: '2026-12-17', moneyAgorot: 4450 });
    expect(await entries()).toHaveLength(before.length);
    expect((await runFridayLock(db, '2026-12-18', fid)).find((r) => r.childId === 'arbel')?.result).toBe('already-locked');
  });

  it('the lock first catches a tick whose trigger was missed', async () => {
    await switched();
    await mark('arbel', '2026-12-17', 'a-dishes'); // no trigger ran
    await runFridayLock(db, '2026-12-18', fid);
    expect(await balance()).toBe(4450);
  });

  it('a child not yet switched over is not locked, so the migration can still pay her week', async () => {
    await mark('naomi', '2026-12-14', 'n-living');
    const results = await runFridayLock(db, '2026-12-18', fid);
    expect(results.find((r) => r.childId === 'naomi')?.result).toBe('not-migrated');
    expect((await summary('naomi')).paidThrough).toBe('2026-12-10');
    const r = await migrateChild(db, fid, 'naomi', { today: '2026-12-18' });
    expect(r.missedWeeks.map((w) => [w.friday, w.amountAgorot])).toEqual([['2026-12-18', 200]]);
    expect(await balance('naomi')).toBe(2900);
  });

  it('an old weekly-pay request for credited days is never paid (superseded)', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    await db.doc(`${F()}/weeklyPayouts/arbel_2026-12-18`).set({ childId: 'arbel', periodId: '2026-12-18', requestedBy: 'mom' });
    expect(await applyPayout(db, fid, 'arbel_2026-12-18')).toBe('superseded');
    expect(await balance()).toBe(4450);
    expect((await db.doc(`${F()}/weeklyPayouts/arbel_2026-12-18`).get()).data()).toMatchObject({ status: 'superseded' });
  });

  it('the nightly check credits a tick whose trigger never ran, and only once', async () => {
    await switched();
    await mark('arbel', '2026-12-14', 'a-playroom');
    await runNightlyCheck(db, TUE, fid);
    await runNightlyCheck(db, TUE, fid);
    expect(await balance()).toBe(4450);
    expect(await entries('arbel', 'chore')).toHaveLength(1);
  });

  it('days before the switch are never touched by the instant credit', async () => {
    await switched();
    await mark('arbel', '2026-12-10', 'a-dishes'); // a paid, locked day (written directly)
    expect(await credit('arbel', '2026-12-10')).toBe('before-start');
    expect(await balance()).toBe(4250);
  });

  it('records createdAt on server lines so the history sorts', async () => {
    await switched();
    await mark('arbel', TUE, 'a-dishes');
    await credit('arbel', TUE);
    const [line] = await entries('arbel', 'chore');
    expect(line.createdAt).toBeTruthy();
    expect(line.processedAt).toBeTruthy();
    // The money trigger ignores server lines (they already carry a status).
    expect(await applyMoneyEntry(db, fid, line.id)).toBe('noop');
    void FieldValue;
  });
});
