/**
 * Phase 2 security rules: tasks, task confirmations, excused days, money, the old weekly pay and
 * instant-credit day records (D99), sad-face counts and consequences. Runs on the Firestore emulator (`npm test`).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const FAMILY = 'our-family';
const F = `families/${FAMILY}`;
let env: RulesTestEnvironment;

const claims = {
  mom: { familyId: FAMILY, role: 'parent' },
  arbel: { familyId: FAMILY, role: 'child', childId: 'arbel' },
  naomi: { familyId: FAMILY, role: 'child', childId: 'naomi' },
  stranger: { familyId: 'other', role: 'parent' },
} as const;
const as = (who: keyof typeof claims): Firestore => env.authenticatedContext(who, claims[who]).firestore() as unknown as Firestore;

// 2026-11-26 Thursday, 2026-11-27 Friday, 2026-11-28 Saturday. Naomi is paid through 2026-11-19.
const done = (by: string, date: string, extra: Record<string, unknown> = {}) => ({
  childId: 'naomi',
  date,
  taskId: 'naomi-rooms',
  done: true,
  updatedBy: by,
  updatedAt: serverTimestamp(),
  ...extra,
});
const money = (type: string, amount: number, note: string | null = 'מחברת') => ({
  childId: 'naomi',
  type,
  amount,
  note,
  localDate: '2026-11-27',
  createdAt: serverTimestamp(),
  createdBy: 'mom',
});

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-family-rewards-rules2',
    firestore: { host, port: Number(port), rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc(`${F}/children/arbel`).set({ name: 'ארבל', order: 0 });
    await db.doc(`${F}/children/naomi`).set({ name: 'נעמי', order: 1 });
    await db.doc(`${F}/summaries/naomi`).set({ moneyAgorot: 500, paidThrough: '2026-11-19' });
    const task = { title: 'סלון', time: '19:30', reminderTime: '19:30', order: 0, days: [0, 1, 2, 3, 4], startDate: '2026-11-01', endDate: null };
    await db.doc(`${F}/tasks/naomi-rooms`).set({ ...task, childId: 'naomi' });
    await db.doc(`${F}/tasks/arbel-playroom`).set({ ...task, childId: 'arbel', title: 'חדר משחקים' });
    await db.doc(`${F}/taskDone/naomi_2026-11-26_naomi-rooms`).set({ childId: 'naomi', date: '2026-11-26', taskId: 'naomi-rooms', done: true });
    await db.doc(`${F}/moneyEntries/existing-naomi-1`).set({ childId: 'naomi', type: 'bonus', amount: 500, status: 'applied' });
    await db.doc(`${F}/moneyEntries/existing-arbel-1`).set({ childId: 'arbel', type: 'bonus', amount: 500, status: 'applied' });
    await db.doc(`${F}/sadWeeks/naomi_2026-11-22`).set({ childId: 'naomi', weekId: '2026-11-22', count: 3, consequencesActive: 1 });
    await db.doc(`${F}/consequences/cons-naomi-1`).set({ childId: 'naomi', weekId: '2026-11-22', status: 'due', scheduledDate: null });
    await db.doc(`${F}/sadWeeks/arbel_2026-11-22`).set({ childId: 'arbel', weekId: '2026-11-22', count: 1, consequencesActive: 0 });
    await db.doc(`${F}/consequences/cons-arbel-1`).set({ childId: 'arbel', weekId: '2026-11-15', status: 'scheduled', scheduledDate: '2026-11-24' });
    await db.doc(`${F}/dayCredits/naomi_2026-11-25`).set({ childId: 'naomi', date: '2026-11-25', value: 400, shares: { 'naomi-rooms': 400 }, creditedAgorot: 400 });
    await db.doc(`${F}/dayCredits/arbel_2026-11-25`).set({ childId: 'arbel', date: '2026-11-25', value: 400, shares: { 'arbel-playroom': 400 }, creditedAgorot: 0 });
  });
});

// The rules compare with the real clock, so these use today's and nearby dates in Israel.
const israelDay = (offsetDays: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(Date.now() + offsetDays * 86_400_000));
const isWeekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay() <= 4;

describe('tasks and task confirmations', () => {
  it('a child reads her own tasks and confirmations, not her sibling’s', async () => {
    await assertSucceeds(getDocs(query(collection(as('naomi'), `${F}/tasks`), where('childId', '==', 'naomi'))));
    await assertFails(getDocs(query(collection(as('naomi'), `${F}/tasks`), where('childId', '==', 'arbel'))));
    await assertSucceeds(getDocs(query(collection(as('naomi'), `${F}/taskDone`), where('childId', '==', 'naomi'))));
    await assertFails(getDocs(query(collection(as('arbel'), `${F}/taskDone`), where('childId', '==', 'naomi'))));
  });

  it('a parent marks a task done and corrects it back to not done', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-25_naomi-rooms`), done('mom', '2026-11-25')));
    await assertSucceeds(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-25_naomi-rooms`), done('mom', '2026-11-25', { done: false })));
  });

  it('children cannot confirm tasks', async () => {
    await assertFails(setDoc(doc(as('naomi'), `${F}/taskDone/naomi_2026-11-25_naomi-rooms`), done('naomi', '2026-11-25')));
  });

  it('children cannot undo, flip or delete an existing confirmation, nor touch a sibling’s', async () => {
    const existing = `${F}/taskDone/naomi_2026-11-26_naomi-rooms`; // seeded done: true
    // Undo (done → not done), as a full write and as a partial update.
    await assertFails(setDoc(doc(as('naomi'), existing), done('naomi', '2026-11-26', { done: false })));
    await assertFails(updateDoc(doc(as('naomi'), existing), { done: false, updatedBy: 'naomi', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(as('naomi'), existing)));
    // A sibling can't write it either, nor her own name onto it.
    await assertFails(setDoc(doc(as('arbel'), existing), done('arbel', '2026-11-26', { done: false })));
    // Re-ticking after a parent unticked it.
    await assertSucceeds(setDoc(doc(as('mom'), existing), done('mom', '2026-11-26', { done: false })));
    await assertFails(setDoc(doc(as('naomi'), existing), done('naomi', '2026-11-26')));
    await assertFails(updateDoc(doc(as('naomi'), existing), { done: true, updatedBy: 'naomi', updatedAt: serverTimestamp() }));
    // Arbel can't mark her own task on her own day: the child role itself is refused.
    await assertFails(setDoc(doc(as('arbel'), `${F}/taskDone/arbel_2026-11-25_arbel-playroom`),
      done('arbel', '2026-11-25', { childId: 'arbel', taskId: 'arbel-playroom' })));
    // The confirmation is exactly what the parent left.
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await ctx.firestore().doc(existing).get();
      expect(snap.data()?.done).toBe(false);
      expect(snap.data()?.updatedBy).toBe('mom');
    });
  });

  it('rejects Fridays, Saturdays, wrong ids, other children’s tasks and dates before the task started', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-27_naomi-rooms`), done('mom', '2026-11-27')));
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-28_naomi-rooms`), done('mom', '2026-11-28')));
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-25_other`), done('mom', '2026-11-25')));
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_2026-11-25_arbel-playroom`), done('mom', '2026-11-25', { taskId: 'arbel-playroom' })));
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_2026-10-30_naomi-rooms`), done('mom', '2026-10-30')));
  });

  it('a chore can be confirmed for today or an earlier day, never a day still to come (D99)', async () => {
    const db = as('mom');
    // The next Sunday–Thursday after today (money is credited at once, so not ahead of time).
    const ahead = [1, 2, 3].map(israelDay).find(isWeekday)!;
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_${ahead}_naomi-rooms`), done('mom', ahead)));
    const later = [7, 8, 9].map(israelDay).find(isWeekday)!;
    await assertFails(setDoc(doc(db, `${F}/taskDone/naomi_${later}_naomi-rooms`), done('mom', later)));
    const recent = [0, -1, -2, -3].map(israelDay).find(isWeekday)!;
    await assertSucceeds(setDoc(doc(db, `${F}/taskDone/naomi_${recent}_naomi-rooms`), done('mom', recent)));
  });

  it('locks days that were already paid', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/taskDone/naomi_2026-11-19_naomi-rooms`), done('mom', '2026-11-19')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/taskDone/naomi_2026-11-22_naomi-rooms`), done('mom', '2026-11-22')));
  });

  it('nobody deletes confirmations; malformed tasks are rejected', async () => {
    await assertFails(deleteDoc(doc(as('mom'), `${F}/taskDone/naomi_2026-11-26_naomi-rooms`)));
    await assertFails(setDoc(doc(as('mom'), `${F}/tasks/new-task-1`), { childId: 'naomi', days: [0] }));
  });
});

describe('editing tasks in the app', () => {
  const today = israelDay(0);
  const newTask = (extra: Record<string, unknown> = {}) => ({
    childId: 'naomi',
    title: 'להשקות את העציצים',
    time: null,
    reminderTime: '18:00',
    days: [0, 2, 4],
    order: 3,
    startDate: israelDay(1),
    endDate: null,
    createdBy: 'mom',
    createdAt: serverTimestamp(),
    ...extra,
  });
  const edit = (extra: Record<string, unknown>) => ({ ...extra, updatedBy: 'mom', updatedAt: serverTimestamp() });

  it('a parent adds a task starting tomorrow or later, never today (D99: today’s split is fixed)', async () => {
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/tasks/new-task-0001`), newTask()));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/tasks/new-task-0002`), newTask({ startDate: israelDay(9), reminderTime: null })));
    await assertFails(setDoc(doc(as('mom'), `${F}/tasks/new-task-0010`), newTask({ startDate: today })));
  });

  it('a new task can never start in the past or inside a paid week', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/tasks/new-task-0003`), newTask({ startDate: israelDay(-2) })));
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`${F}/summaries/naomi`).update({ paidThrough: israelDay(3) }));
    await assertFails(setDoc(doc(as('mom'), `${F}/tasks/new-task-0004`), newTask()));
  });

  it('rejects Friday/Saturday weekdays, empty schedules, bad times and children', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/tasks/new-task-0005`), newTask({ days: [0, 5] })));
    await assertFails(setDoc(doc(db, `${F}/tasks/new-task-0006`), newTask({ days: [] })));
    await assertFails(setDoc(doc(db, `${F}/tasks/new-task-0007`), newTask({ reminderTime: '7:30' })));
    await assertFails(setDoc(doc(db, `${F}/tasks/new-task-0008`), newTask({ title: '' })));
    await assertFails(setDoc(doc(as('naomi'), `${F}/tasks/new-task-0009`), newTask({ createdBy: 'naomi' })));
  });

  it('a parent edits the name, label and reminder time in place', async () => {
    const ref = doc(as('mom'), `${F}/tasks/naomi-rooms`);
    await assertSucceeds(updateDoc(ref, edit({ title: 'לסדר את הסלון ואת חדר השינה', reminderTime: '19:00' })));
    await assertSucceeds(updateDoc(ref, edit({ reminderTime: null, time: 'אחרי ארוחת הערב' })));
  });

  it('weekdays and start dates cannot be changed in place (no retroactive schedules)', async () => {
    const ref = doc(as('mom'), `${F}/tasks/naomi-rooms`);
    await assertFails(updateDoc(ref, edit({ days: [0] })));
    await assertFails(updateDoc(ref, edit({ startDate: '2026-12-01' })));
    await assertFails(updateDoc(ref, edit({ childId: 'arbel' })));
  });

  it('a task can be ended once, today or later, never in the past', async () => {
    const ref = doc(as('mom'), `${F}/tasks/naomi-rooms`);
    await assertFails(updateDoc(ref, edit({ endDate: israelDay(-2) })));
    await assertSucceeds(updateDoc(ref, edit({ endDate: today })));
    await assertFails(updateDoc(ref, edit({ endDate: israelDay(5) })));
  });

  it('a started chore keeps today: it cannot be ended as of yesterday (D94/D99)', async () => {
    const ref = doc(as('mom'), `${F}/tasks/naomi-rooms`);
    await assertFails(updateDoc(ref, edit({ endDate: israelDay(-3) })));
    await assertFails(updateDoc(ref, edit({ endDate: israelDay(-1) })));
  });

  it('a chore that has not started yet can be cancelled (ended before its start)', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      ctx.firestore().doc(`${F}/tasks/naomi-future`).set({ childId: 'naomi', title: 'עתידית', time: null, reminderTime: null, order: 4, days: [0, 1, 2, 3, 4], startDate: israelDay(2), endDate: null }),
    );
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/tasks/naomi-future`), edit({ endDate: israelDay(-1) })));
  });

  it('a chore cannot be ended inside a paid week', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`${F}/summaries/naomi`).update({ paidThrough: today }));
    await assertFails(updateDoc(doc(as('mom'), `${F}/tasks/naomi-rooms`), edit({ endDate: israelDay(-1) })));
    await assertFails(updateDoc(doc(as('mom'), `${F}/tasks/naomi-rooms`), edit({ endDate: today })));
  });

  it('reassigning a chore = end it + a new task for the other child from tomorrow', async () => {
    const db = as('mom');
    await assertSucceeds(updateDoc(doc(db, `${F}/tasks/naomi-rooms`), edit({ endDate: today })));
    await assertSucceeds(setDoc(doc(db, `${F}/tasks/moved-task-01`), newTask({ childId: 'arbel', startDate: israelDay(1) })));
    await assertFails(setDoc(doc(db, `${F}/tasks/moved-task-02`), newTask({ childId: 'nobody', startDate: israelDay(1) })));
  });

  it('children cannot edit tasks and nobody deletes them', async () => {
    await assertFails(updateDoc(doc(as('naomi'), `${F}/tasks/naomi-rooms`), { title: 'x', updatedBy: 'naomi', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(as('mom'), `${F}/tasks/naomi-rooms`)));
  });
});

describe('excused days', () => {
  const excused = (date: string, by = 'mom') => ({ childId: 'naomi', date, excused: true, updatedBy: by, updatedAt: serverTimestamp() });

  it('a parent excuses and un-excuses a day until it is locked', async () => {
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/excusedDays/naomi_2026-11-24`), excused('2026-11-24')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/excusedDays/naomi_2026-11-24`), { ...excused('2026-11-24'), excused: false }));
    await assertFails(setDoc(doc(as('mom'), `${F}/excusedDays/naomi_2026-11-18`), excused('2026-11-18')));
  });

  it('future days can still be excused ahead (a holiday); they are credited when they arrive', async () => {
    const ahead = israelDay(10);
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/excusedDays/naomi_${ahead}`), excused(ahead)));
  });

  it('children cannot excuse days', async () => {
    await assertFails(setDoc(doc(as('naomi'), `${F}/excusedDays/naomi_2026-11-24`), excused('2026-11-24', 'naomi')));
  });
});

describe('money entries', () => {
  it('a parent records purchases, bonuses and corrections', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/purchase-0001`), money('purchase', 1290)));
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/bonus-00001`), money('bonus', 500, 'עזרה בגינה')));
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/correct-0001`), money('correction', -200, 'נרשם פעמיים')));
  });

  it('a parent adds or deducts any amount up to 10,000 ₪ with a Hebrew description (D91)', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/manual-add-01`), money('bonus', 10000, 'מתנה מסבא וסבתא')));
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/manual-sub-01`), money('purchase', 5000, 'קניית צעצוע')));
    await assertSucceeds(setDoc(doc(db, `${F}/moneyEntries/manual-add-02`), money('bonus', 1000000, 'מתנת בר מצווה')));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/manual-add-03`), money('bonus', 1000001, 'יותר מדי')));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/manual-sub-02`), money('purchase', 1000001, 'יותר מדי')));
  });

  it('every manual entry needs a real description, including additions (D91)', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/no-note-0001`), money('bonus', 500, null)));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/no-note-0002`), money('bonus', 500, '   ')));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/no-note-0003`), money('purchase', 500, ' \n ')));
    const { note: _omitted, ...withoutNote } = money('bonus', 500);
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/no-note-0004`), withoutNote));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/no-note-0005`), money('bonus', 500, 'א'.repeat(281))));
  });

  it('requires a description for purchases and corrections, and sane amounts', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/purchase-0002`), money('purchase', 1290, null)));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/purchase-0003`), money('purchase', -100)));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/purchase-0004`), money('purchase', 12.5)));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/correct-0002`), money('correction', 0, 'x')));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/bonus-00002`), money('bonus', 2000000)));
  });

  it('parents cannot create weekly pay or set a status, and nobody edits or deletes entries', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/weekly-00001`), money('weekly', 2000)));
    await assertFails(setDoc(doc(db, `${F}/moneyEntries/bonus-00003`), { ...money('bonus', 100), status: 'applied' }));
    await assertFails(updateDoc(doc(db, `${F}/moneyEntries/existing-naomi-1`), { amount: 5000 }));
    await assertFails(deleteDoc(doc(db, `${F}/moneyEntries/existing-naomi-1`)));
  });

  it('children read only their own money history and cannot add entries', async () => {
    await assertSucceeds(getDocs(query(collection(as('naomi'), `${F}/moneyEntries`), where('childId', '==', 'naomi'))));
    await assertFails(getDoc(doc(as('naomi'), `${F}/moneyEntries/existing-arbel-1`)));
    await assertFails(setDoc(doc(as('naomi'), `${F}/moneyEntries/bonus-00004`), { ...money('bonus', 100), createdBy: 'naomi' }));
  });

  it('nobody can write a balance directly', async () => {
    await assertFails(updateDoc(doc(as('mom'), `${F}/summaries/naomi`), { moneyAgorot: 99999 }));
    await assertFails(updateDoc(doc(as('mom'), `${F}/summaries/naomi`), { paidThrough: '2020-01-01' }));
  });
});

describe('weekly pay requests are gone (D99)', () => {
  const request = (periodId: string, childId = 'naomi', by = 'mom') => ({ childId, periodId, requestedBy: by, requestedAt: serverTimestamp() });

  it('nobody can request a weekly payment any more, not even for a past Friday', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/weeklyPayouts/naomi_2026-11-20`), request('2026-11-20')));
    await assertFails(setDoc(doc(as('naomi'), `${F}/weeklyPayouts/naomi_2026-11-20`), request('2026-11-20', 'naomi', 'naomi')));
  });

  it('old payment records stay readable', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`${F}/weeklyPayouts/naomi_2026-11-20`).set({ childId: 'naomi', periodId: '2026-11-20', status: 'paid' }));
    await assertSucceeds(getDoc(doc(as('mom'), `${F}/weeklyPayouts/naomi_2026-11-20`)));
    await assertSucceeds(getDoc(doc(as('naomi'), `${F}/weeklyPayouts/naomi_2026-11-20`)));
    await assertFails(getDoc(doc(as('arbel'), `${F}/weeklyPayouts/naomi_2026-11-20`)));
  });
});

describe('instant-credit day records (D99)', () => {
  it('parents and the child herself read them; a sibling cannot', async () => {
    await assertSucceeds(getDoc(doc(as('mom'), `${F}/dayCredits/naomi_2026-11-25`)));
    await assertSucceeds(getDocs(query(collection(as('naomi'), `${F}/dayCredits`), where('childId', '==', 'naomi'), where('date', '>=', '2026-11-22'), where('date', '<=', '2026-11-28'))));
    await assertFails(getDoc(doc(as('arbel'), `${F}/dayCredits/naomi_2026-11-25`)));
    await assertFails(getDocs(query(collection(as('arbel'), `${F}/dayCredits`), where('childId', '==', 'naomi'))));
    await assertFails(getDoc(doc(as('stranger'), `${F}/dayCredits/naomi_2026-11-25`)));
  });

  it('only the server writes them', async () => {
    await assertFails(updateDoc(doc(as('mom'), `${F}/dayCredits/naomi_2026-11-25`), { creditedAgorot: 99999 }));
    await assertFails(setDoc(doc(as('mom'), `${F}/dayCredits/naomi_2026-11-26`), { childId: 'naomi', date: '2026-11-26', value: 400, shares: {} }));
    await assertFails(deleteDoc(doc(as('mom'), `${F}/dayCredits/naomi_2026-11-25`)));
    await assertFails(updateDoc(doc(as('naomi'), `${F}/dayCredits/naomi_2026-11-25`), { creditedAgorot: 0 }));
  });

  it('parents still cannot create chore, excused-day or transition money lines themselves', async () => {
    const db = as('mom');
    for (const type of ['chore', 'excused', 'transition']) {
      await assertFails(setDoc(doc(db, `${F}/moneyEntries/server-only-${type}`), money(type, 200, 'x')));
    }
  });
});

describe('behaviour warnings: counts and tablet-free days', () => {
  it('a child reads her own weekly count and her own tablet-free days (D83)', async () => {
    const naomi = as('naomi');
    await assertSucceeds(getDocs(query(collection(naomi, `${F}/sadWeeks`), where('childId', '==', 'naomi'), where('weekId', '==', '2026-11-22'))));
    // A week without warnings has no document yet: the same query simply returns nothing.
    await assertSucceeds(getDocs(query(collection(naomi, `${F}/sadWeeks`), where('childId', '==', 'naomi'), where('weekId', '==', '2026-11-29'))));
    await assertSucceeds(getDoc(doc(naomi, `${F}/sadWeeks/naomi_2026-11-22`)));
    await assertSucceeds(getDocs(query(collection(naomi, `${F}/consequences`), where('childId', '==', 'naomi'), where('status', 'in', ['due', 'scheduled']))));
    await assertSucceeds(getDoc(doc(naomi, `${F}/consequences/cons-naomi-1`)));
  });

  it("a child cannot read her sister's warnings or days, or anyone's list", async () => {
    const naomi = as('naomi');
    await assertFails(getDoc(doc(naomi, `${F}/sadWeeks/arbel_2026-11-22`)));
    await assertFails(getDoc(doc(naomi, `${F}/consequences/cons-arbel-1`)));
    await assertFails(getDocs(query(collection(naomi, `${F}/sadWeeks`), where('childId', '==', 'arbel'))));
    await assertFails(getDocs(query(collection(naomi, `${F}/consequences`), where('childId', '==', 'arbel'))));
    await assertFails(getDocs(collection(naomi, `${F}/sadWeeks`)));
    await assertFails(getDocs(query(collection(naomi, `${F}/consequences`), where('status', 'in', ['due', 'scheduled']))));
  });

  it('children still never read the warnings themselves (the reasons stay with the parents)', async () => {
    await assertFails(getDocs(query(collection(as('naomi'), `${F}/sadEvents`), where('childId', '==', 'naomi'))));
    await assertFails(getDocs(query(collection(as('arbel'), `${F}/sadEvents`), where('childId', '==', 'arbel'))));
  });

  it('children are read-only: they cannot add, count, choose a day, complete or cancel', async () => {
    const naomi = as('naomi');
    await assertFails(setDoc(doc(naomi, `${F}/sadEvents/sad-from-child-1`), { childId: 'naomi', localDate: '2026-11-24', createdAt: serverTimestamp(), createdBy: 'naomi' }));
    await assertFails(updateDoc(doc(naomi, `${F}/sadWeeks/naomi_2026-11-22`), { count: 0 }));
    await assertFails(setDoc(doc(naomi, `${F}/sadWeeks/naomi_2026-11-29`), { childId: 'naomi', weekId: '2026-11-29', count: 0, consequencesActive: 0 }));
    const ref = doc(naomi, `${F}/consequences/cons-naomi-1`);
    await assertFails(updateDoc(ref, { status: 'scheduled', scheduledDate: '2026-11-27', scheduledBy: 'naomi', scheduledAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'completed', completedBy: 'naomi', completedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'cancelled' }));
    await assertFails(updateDoc(ref, { status: 'cancelled', cancelledBy: 'naomi', cancelledAt: serverTimestamp() }));
    await assertFails(deleteDoc(ref));
  });

  it('parents read them; strangers cannot', async () => {
    await assertSucceeds(getDoc(doc(as('mom'), `${F}/sadWeeks/naomi_2026-11-22`)));
    await assertSucceeds(getDocs(query(collection(as('mom'), `${F}/consequences`), where('status', 'in', ['due', 'scheduled']))));
    await assertFails(getDoc(doc(as('stranger'), `${F}/consequences/cons-naomi-1`)));
  });

  it('a parent selects the tablet-free date, may change it, then marks it completed', async () => {
    const db = as('mom');
    const ref = doc(db, `${F}/consequences/cons-naomi-1`);
    await assertSucceeds(updateDoc(ref, { status: 'scheduled', scheduledDate: '2026-11-27', scheduledBy: 'mom', scheduledAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { status: 'scheduled', scheduledDate: '2026-11-29', scheduledBy: 'mom', scheduledAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { status: 'completed', completedBy: 'mom', completedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'scheduled', scheduledDate: '2026-12-01', scheduledBy: 'mom', scheduledAt: serverTimestamp() }));
  });

  it('a parent may cancel a day that has not taken place, stamped (D85); not a completed one', async () => {
    const db = as('mom');
    const ref = doc(db, `${F}/consequences/cons-naomi-1`);
    await assertFails(updateDoc(ref, { status: 'cancelled', cancelledBy: 'dad', cancelledAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'cancelled', cancelledBy: 'mom', cancelledAt: serverTimestamp(), reminderIds: [] }));
    await assertSucceeds(updateDoc(ref, { status: 'cancelled', cancelledBy: 'mom', cancelledAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'scheduled', scheduledDate: '2026-12-01', scheduledBy: 'mom', scheduledAt: serverTimestamp() }));
    const done = doc(db, `${F}/consequences/cons-arbel-1`);
    await assertSucceeds(updateDoc(done, { status: 'completed', completedBy: 'mom', completedAt: serverTimestamp() }));
    await assertFails(updateDoc(done, { status: 'cancelled', cancelledBy: 'mom', cancelledAt: serverTimestamp() }));
  });

  it('parents cannot create, delete or count, or cancel without a stamp', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/consequences/new-cons-1`), { childId: 'naomi', status: 'due' }));
    await assertFails(updateDoc(doc(db, `${F}/consequences/cons-naomi-1`), { status: 'cancelled' }));
    await assertFails(deleteDoc(doc(db, `${F}/consequences/cons-naomi-1`)));
    await assertFails(updateDoc(doc(db, `${F}/sadWeeks/naomi_2026-11-22`), { count: 0 }));
  });
});
