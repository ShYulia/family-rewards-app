/**
 * Security rules for children's one-time tasks (D94): parents manage them, each girl reads only
 * her own, nobody deletes them, and server-only fields stay server-only.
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
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const FAMILY = 'our-family';
const F = `families/${FAMILY}`;
let env: RulesTestEnvironment;

const claims = {
  mom: { familyId: FAMILY, role: 'parent', superAdmin: true },
  dad: { familyId: FAMILY, role: 'parent' },
  // A parent token that claims superAdmin = "yes" (not true) must not count.
  fakeAdmin: { familyId: FAMILY, role: 'parent', superAdmin: 'yes' },
  arbel: { familyId: FAMILY, role: 'child', childId: 'arbel' },
  stranger: { familyId: 'other-family', role: 'parent', superAdmin: true },
} as const;
type Who = keyof typeof claims;
const as = (who: Who): Firestore => env.authenticatedContext(who, claims[who]).firestore() as unknown as Firestore;


const ISO = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d); // Israel date
const today = ISO(new Date());
const plus = (n: number) => ISO(new Date(Date.now() + n * 86_400_000));

function oneTime(by: string, extra: Record<string, unknown> = {}) {
  return {
    childId: 'arbel',
    title: 'להכין תיק לטיול',
    date: today,
    reminderTime: '17:00',
    done: false,
    createdBy: by,
    createdAt: serverTimestamp(),
    updatedBy: by,
    updatedAt: serverTimestamp(),
    ...extra,
  };
}
const stamp = (by: string) => ({ updatedBy: by, updatedAt: serverTimestamp() });

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-family-rewards-one-time-rules',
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
    await db.doc(`${F}/oneTimeTasks/existing-0001`).set({ ...oneTime('mom'), createdAt: new Date(), updatedAt: new Date() });
    await db.doc(`${F}/oneTimeTasks/naomi-task-01`).set({ ...oneTime('mom', { childId: 'naomi' }), createdAt: new Date(), updatedAt: new Date() });
  });
});

describe('one-time tasks: creating (D94)', () => {
  it('either parent adds one for today or a later day, Friday and Saturday too, with or without a reminder', async () => {
    await assertSucceeds(setDoc(doc(as('dad'), `${F}/oneTimeTasks/new-once-0001`), oneTime('dad')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/oneTimeTasks/new-once-0002`), oneTime('mom', { date: plus(5), reminderTime: null })));
    for (let i = 1; i <= 7; i++) await assertSucceeds(setDoc(doc(as('mom'), `${F}/oneTimeTasks/new-week-000${i}`), oneTime('mom', { date: plus(i) })));
  });

  it('refuses a missing title, a bad time or date, a past date, an unknown child, extra fields, or a done/stamped-by-someone-else task', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0001`), oneTime('mom', { title: '   ' })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0002`), oneTime('mom', { reminderTime: '25:00' })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0003`), oneTime('mom', { date: '2026-1-5' })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0004`), oneTime('mom', { date: plus(-5) })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0005`), oneTime('mom', { childId: 'nobody' })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0006`), oneTime('mom', { amount: 400 })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0007`), oneTime('mom', { done: true })));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0008`), oneTime('dad')));
    await assertFails(setDoc(doc(db, `${F}/oneTimeTasks/bad-once-0009`), oneTime('mom', { notify: { id: 'x' } })));
  });

  it('children can never create one', async () => {
    await assertFails(setDoc(doc(as('arbel'), `${F}/oneTimeTasks/kid-once-0001`), oneTime('arbel')));
  });
});

describe('one-time tasks: reading', () => {
  it('parents read all; a girl reads only her own', async () => {
    await assertSucceeds(getDocs(collection(as('dad'), `${F}/oneTimeTasks`)));
    await assertSucceeds(getDocs(query(collection(as('arbel'), `${F}/oneTimeTasks`), where('childId', '==', 'arbel'))));
    await assertFails(getDoc(doc(as('arbel'), `${F}/oneTimeTasks/naomi-task-01`)));
    await assertFails(getDocs(collection(as('arbel'), `${F}/oneTimeTasks`)));
    await assertFails(getDoc(doc(as('stranger'), `${F}/oneTimeTasks/existing-0001`)));
  });
});

describe('one-time tasks: done, edit, remove', () => {
  const ref = (who: Who) => doc(as(who), `${F}/oneTimeTasks/existing-0001`);

  it('a parent marks it done on a day from its date up to today, and not done again, stamped', async () => {
    await assertFails(updateDoc(ref('dad'), { done: true, doneBy: 'dad', doneAt: serverTimestamp(), doneDate: plus(2), ...stamp('dad') })); // future
    await assertFails(updateDoc(ref('dad'), { done: true, doneBy: 'mom', doneAt: serverTimestamp(), doneDate: today, ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref('dad'), { done: true, doneBy: 'dad', doneAt: serverTimestamp(), doneDate: today, ...stamp('dad') }));
    await assertFails(updateDoc(ref('dad'), { title: 'x', ...stamp('dad') })); // a done task isn't edited
    await assertSucceeds(updateDoc(ref('mom'), { done: false, doneBy: null, doneAt: null, doneDate: null, ...stamp('mom') }));
  });

  it('a parent edits the title, date and reminder of an open task; never its child', async () => {
    await assertSucceeds(updateDoc(ref('mom'), { title: 'להכין תיק', date: plus(1), reminderTime: null, ...stamp('mom') }));
    await assertFails(updateDoc(ref('mom'), { childId: 'naomi', ...stamp('mom') }));
    await assertFails(updateDoc(ref('mom'), { date: plus(-5), ...stamp('mom') }));
  });

  it('a parent removes it, done or not — once, and it is never deleted', async () => {
    await assertSucceeds(updateDoc(ref('dad'), { deletedAt: serverTimestamp(), deletedBy: 'dad', ...stamp('dad') }));
    await assertFails(updateDoc(ref('mom'), { deletedAt: serverTimestamp(), deletedBy: 'mom', ...stamp('mom') }));
    await assertFails(updateDoc(ref('mom'), { done: true, doneBy: 'mom', doneAt: serverTimestamp(), doneDate: today, ...stamp('mom') }));
    await assertFails(deleteDoc(ref('mom')));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`${F}/oneTimeTasks/done-task-001`).set({ ...oneTime('mom'), done: true, doneBy: 'mom', doneDate: today, createdAt: new Date(), updatedAt: new Date() });
    });
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/oneTimeTasks/done-task-001`), { deletedAt: serverTimestamp(), deletedBy: 'mom', ...stamp('mom') }));
  });

  it('children can never tick, edit or remove one; nobody writes the server\'s reminder fields', async () => {
    await assertFails(updateDoc(ref('arbel'), { done: true, doneBy: 'arbel', doneAt: serverTimestamp(), doneDate: today, ...stamp('arbel') }));
    await assertFails(updateDoc(ref('arbel'), { deletedAt: serverTimestamp(), deletedBy: 'arbel', ...stamp('arbel') }));
    await assertFails(updateDoc(ref('mom'), { notify: null, ...stamp('mom') }));
    await assertFails(updateDoc(ref('mom'), { notifiedAt: serverTimestamp(), ...stamp('mom') }));
  });
});
