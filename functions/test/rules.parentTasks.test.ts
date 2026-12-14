/**
 * Security rules for the Super Admin role and parents' tasks (D88, D89) and push devices (D90).
 * The permissions are enforced here, not only in the app.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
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

const due = Timestamp.fromDate(new Date('2026-12-09T14:00:00Z'));

function newTask(by: string, assigneeUid: string, extra: Record<string, unknown> = {}) {
  return {
    assigneeUid,
    title: 'לאסוף את הילדות',
    description: null,
    dueAt: due,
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
    projectId: 'demo-family-rewards-parent-tasks',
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
    await db.doc(`${F}/members/mom`).set({ role: 'parent', displayName: 'אמא', superAdmin: true });
    await db.doc(`${F}/members/dad`).set({ role: 'parent', displayName: 'אבא', superAdmin: false });
    await db.doc(`${F}/members/fakeAdmin`).set({ role: 'parent', displayName: 'x' });
    await db.doc(`${F}/members/arbel`).set({ role: 'child', displayName: 'ארבל', childId: 'arbel' });
    await db.doc(`${F}/children/arbel`).set({ name: 'ארבל', order: 0 });
    // Mom's task for Dad, and Dad's own task.
    await db.doc(`${F}/parentTasks/mom-task-0001`).set({ ...newTask('mom', 'dad'), createdAt: new Date(), updatedAt: new Date() });
    await db.doc(`${F}/parentTasks/dad-task-00001`).set({ ...newTask('dad', 'dad', { dueAt: null }), createdAt: new Date(), updatedAt: new Date() });
  });
});

describe('parents’ tasks: creating (D88)', () => {
  it('the Super Admin creates tasks for Dad, with or without a description and due time', async () => {
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/parentTasks/new-task-0001`), newTask('mom', 'dad')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/parentTasks/new-task-0002`), newTask('mom', 'dad', { dueAt: null, description: 'לפני 16:00' })));
  });

  it('Dad creates tasks only for himself; never for Mom', async () => {
    await assertSucceeds(setDoc(doc(as('dad'), `${F}/parentTasks/new-task-0003`), newTask('dad', 'dad')));
    await assertFails(setDoc(doc(as('dad'), `${F}/parentTasks/new-task-0004`), newTask('dad', 'mom')));
  });

  it('a superAdmin claim that is not exactly true does not count', async () => {
    await assertFails(setDoc(doc(as('fakeAdmin'), `${F}/parentTasks/new-task-0005`), newTask('fakeAdmin', 'dad')));
  });

  it('only to a parent of the family; never to a child or an unknown uid', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/parentTasks/new-task-0006`), newTask('mom', 'arbel')));
    await assertFails(setDoc(doc(as('mom'), `${F}/parentTasks/new-task-0007`), newTask('mom', 'nobody')));
  });

  it('validates the fields: title required (not only spaces), lengths, due time, stamps, no server fields', async () => {
    const db = as('mom');
    const id = `${F}/parentTasks/new-task-0008`;
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { title: '   ' })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { title: 'x'.repeat(81) })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { description: 'x'.repeat(501) })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { dueAt: '16:00' })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { done: true })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { createdBy: 'dad' })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { createdAt: new Date('2020-01-01') })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { notify: { id: 'x' } })));
    await assertFails(setDoc(doc(db, id), newTask('mom', 'dad', { childId: 'arbel' })));
    await assertFails(setDoc(doc(db, `${F}/parentTasks/short`), newTask('mom', 'dad')));
  });

  it('children and other families can do nothing', async () => {
    await assertFails(setDoc(doc(as('arbel'), `${F}/parentTasks/new-task-0009`), newTask('arbel', 'dad')));
    await assertFails(setDoc(doc(as('stranger'), `${F}/parentTasks/new-task-0010`), newTask('stranger', 'dad')));
  });
});

describe('parents’ tasks: reading', () => {
  it('both parents can read them; children never, not even through a query', async () => {
    await assertSucceeds(getDoc(doc(as('mom'), `${F}/parentTasks/mom-task-0001`)));
    await assertSucceeds(getDocs(query(collection(as('dad'), `${F}/parentTasks`), where('assigneeUid', '==', 'dad'))));
    await assertFails(getDoc(doc(as('arbel'), `${F}/parentTasks/mom-task-0001`)));
    await assertFails(getDocs(collection(as('arbel'), `${F}/parentTasks`)));
    await assertFails(getDoc(doc(as('stranger'), `${F}/parentTasks/mom-task-0001`)));
  });
});

describe('parents’ tasks: editing and deleting (D88)', () => {
  it('Dad can never edit, reassign or delete a task Mom gave him', async () => {
    const ref = doc(as('dad'), `${F}/parentTasks/mom-task-0001`);
    await assertFails(updateDoc(ref, { title: 'אחר כך', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { dueAt: null, ...stamp('dad') }));
    await assertFails(updateDoc(ref, { assigneeUid: 'mom', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'dad', ...stamp('dad') }));
    await assertFails(deleteDoc(ref));
  });

  it('Mom edits, moves the due time, reassigns (to a parent only) and deletes any task, stamped', async () => {
    const ref = doc(as('mom'), `${F}/parentTasks/mom-task-0001`);
    await assertSucceeds(updateDoc(ref, { title: 'לאסוף את ארבל ונעמי', description: 'מהחוג', ...stamp('mom') }));
    await assertSucceeds(updateDoc(ref, { dueAt: Timestamp.fromDate(new Date('2026-12-09T15:00:00Z')), ...stamp('mom') }));
    await assertFails(updateDoc(ref, { title: 'x', updatedBy: 'dad', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { assigneeUid: 'arbel', ...stamp('mom') }));
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/parentTasks/dad-task-00001`), { title: 'משימה של אבא', ...stamp('mom') }));
    await assertSucceeds(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'mom', ...stamp('mom') }));
    // Once deleted, nothing more (not edit, not done, not deleting again).
    await assertFails(updateDoc(ref, { title: 'שוב', ...stamp('mom') }));
    await assertFails(updateDoc(ref, { done: true, doneBy: 'mom', doneAt: serverTimestamp(), ...stamp('mom') }));
    await assertFails(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'mom', ...stamp('mom') }));
    await assertFails(deleteDoc(ref));
  });

  it('Dad edits and deletes his own task, but cannot hand it to Mom', async () => {
    const ref = doc(as('dad'), `${F}/parentTasks/dad-task-00001`);
    await assertSucceeds(updateDoc(ref, { title: 'לקנות חלב', dueAt: due, ...stamp('dad') }));
    await assertFails(updateDoc(ref, { assigneeUid: 'mom', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { title: '  ', ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'dad', ...stamp('dad') }));
  });

  it('nobody can write the server’s notification fields', async () => {
    await assertFails(updateDoc(doc(as('mom'), `${F}/parentTasks/mom-task-0001`), { notify: null, ...stamp('mom') }));
    await assertFails(updateDoc(doc(as('dad'), `${F}/parentTasks/dad-task-00001`), { notifiedAt: serverTimestamp(), ...stamp('dad') }));
    await assertFails(updateDoc(doc(as('mom'), `${F}/parentTasks/mom-task-0001`), { createdBy: 'dad', ...stamp('mom') }));
  });

  it('children can never change them', async () => {
    await assertFails(updateDoc(doc(as('arbel'), `${F}/parentTasks/mom-task-0001`), { done: true, doneBy: 'arbel', doneAt: serverTimestamp(), ...stamp('arbel') }));
  });
});

describe('parents’ tasks: done / not done (Dad or Mom)', () => {
  it('Dad marks Mom’s task done and undone, stamped', async () => {
    const ref = doc(as('dad'), `${F}/parentTasks/mom-task-0001`);
    await assertFails(updateDoc(ref, { done: true, doneBy: 'mom', doneAt: serverTimestamp(), ...stamp('dad') }));
    await assertFails(updateDoc(ref, { done: true, doneBy: 'dad', doneAt: new Date(), ...stamp('dad') }));
    await assertFails(updateDoc(ref, { done: true, doneBy: 'dad', doneAt: serverTimestamp(), title: 'x', ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref, { done: true, doneBy: 'dad', doneAt: serverTimestamp(), ...stamp('dad') }));
    await assertFails(updateDoc(ref, { done: true, doneBy: 'dad', doneAt: serverTimestamp(), ...stamp('dad') })); // already done
    await assertFails(updateDoc(ref, { done: false, doneBy: 'dad', doneAt: null, ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref, { done: false, doneBy: null, doneAt: null, ...stamp('dad') }));
  });

  it('Mom can mark Dad’s tasks too; a parent who is neither the assignee nor the Super Admin cannot', async () => {
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/parentTasks/dad-task-00001`), { done: true, doneBy: 'mom', doneAt: serverTimestamp(), ...stamp('mom') }));
    await assertFails(updateDoc(doc(as('fakeAdmin'), `${F}/parentTasks/mom-task-0001`), { done: true, doneBy: 'fakeAdmin', doneAt: serverTimestamp(), ...stamp('fakeAdmin') }));
  });

  it('removing a done stamp field directly is refused', async () => {
    const ref = doc(as('mom'), `${F}/parentTasks/mom-task-0001`);
    await assertSucceeds(updateDoc(ref, { done: true, doneBy: 'mom', doneAt: serverTimestamp(), ...stamp('mom') }));
    await assertFails(updateDoc(ref, { doneBy: deleteField(), ...stamp('mom') }));
  });
});

describe('Mom’s own tasks (D92)', () => {
  it('Mom creates a task for herself, with or without a due time', async () => {
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/parentTasks/mom-own-00001`), newTask('mom', 'mom')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/parentTasks/mom-own-00002`), newTask('mom', 'mom', { dueAt: null })));
  });

  it('Mom edits, re-times, ticks, reopens and deletes her own task', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/parentTasks/mom-own-00003`), newTask('mom', 'mom')));
    const ref = doc(db, `${F}/parentTasks/mom-own-00003`);
    await assertSucceeds(updateDoc(ref, { title: 'להתקשר לגננת', dueAt: Timestamp.fromDate(new Date('2026-12-10T07:00:00Z')), ...stamp('mom') }));
    await assertSucceeds(updateDoc(ref, { done: true, doneBy: 'mom', doneAt: serverTimestamp(), ...stamp('mom') }));
    await assertSucceeds(updateDoc(ref, { done: false, doneBy: null, doneAt: null, ...stamp('mom') }));
    await assertSucceeds(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'mom', ...stamp('mom') }));
  });

  it('Dad cannot edit, tick, reassign or delete a task Mom made for herself', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`${F}/parentTasks/mom-own-00004`).set({ ...newTask('mom', 'mom'), createdAt: new Date(), updatedAt: new Date() });
    });
    const ref = doc(as('dad'), `${F}/parentTasks/mom-own-00004`);
    await assertFails(updateDoc(ref, { title: 'x', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { done: true, doneBy: 'dad', doneAt: serverTimestamp(), ...stamp('dad') }));
    await assertFails(updateDoc(ref, { assigneeUid: 'dad', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { deletedAt: serverTimestamp(), deletedBy: 'dad', ...stamp('dad') }));
  });
});

describe('choosing the reminder (D98)', () => {
  it('a task may be created with any of the reminder choices, or none; nothing else', async () => {
    for (const [i, m] of [null, 0, 10, 30, 60, 1440].entries()) {
      await assertSucceeds(setDoc(doc(as('dad'), `${F}/parentTasks/rem-task-000${i}`), newTask('dad', 'dad', { reminderMinutes: m })));
    }
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/parentTasks/rem-task-0010`), newTask('mom', 'dad', { reminderMinutes: 1440 })));
    for (const [i, bad] of [5, -30, 2000, '30', true, 30.5].entries()) {
      await assertFails(setDoc(doc(as('dad'), `${F}/parentTasks/rem-bad-000${i}`), newTask('dad', 'dad', { reminderMinutes: bad })));
    }
  });

  it('Dad chooses his own reminder on a task Mom gave him — and changes nothing else with it', async () => {
    const ref = doc(as('dad'), `${F}/parentTasks/mom-task-0001`);
    await assertSucceeds(updateDoc(ref, { reminderMinutes: 60, ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref, { reminderMinutes: null, ...stamp('dad') }));
    await assertSucceeds(updateDoc(ref, { reminderMinutes: 0, ...stamp('dad') }));
    await assertFails(updateDoc(ref, { reminderMinutes: 15, ...stamp('dad') }));
    await assertFails(updateDoc(ref, { reminderMinutes: 10, title: 'אחר כך', ...stamp('dad') }));
    await assertFails(updateDoc(ref, { reminderMinutes: 10, dueAt: null, ...stamp('dad') }));
    await assertFails(updateDoc(ref, { reminderMinutes: 10, updatedBy: 'mom', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { reminderMinutes: 10 }));
  });

  it('Dad edits the reminder of his own task along with the rest; Mom on any task', async () => {
    await assertSucceeds(updateDoc(doc(as('dad'), `${F}/parentTasks/dad-task-00001`), { title: 'x', reminderMinutes: 1440, ...stamp('dad') }));
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/parentTasks/mom-task-0001`), { title: 'y', reminderMinutes: 10, ...stamp('mom') }));
    await assertSucceeds(updateDoc(doc(as('mom'), `${F}/parentTasks/dad-task-00001`), { reminderMinutes: 30, ...stamp('mom') }));
  });

  it('nobody else chooses another parent\'s reminder: not Dad on Mom\'s own task, not a child, not after deletion', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`${F}/parentTasks/mom-own-00005`).set({ ...newTask('mom', 'mom'), createdAt: new Date(), updatedAt: new Date() });
      await ctx.firestore().doc(`${F}/parentTasks/gone-task-0001`).set({ ...newTask('mom', 'dad'), createdAt: new Date(), updatedAt: new Date(), deletedAt: new Date(), deletedBy: 'mom' });
    });
    await assertFails(updateDoc(doc(as('dad'), `${F}/parentTasks/mom-own-00005`), { reminderMinutes: 10, ...stamp('dad') }));
    await assertFails(updateDoc(doc(as('arbel'), `${F}/parentTasks/mom-task-0001`), { reminderMinutes: 10, ...stamp('arbel') }));
    await assertFails(updateDoc(doc(as('dad'), `${F}/parentTasks/gone-task-0001`), { reminderMinutes: 10, ...stamp('dad') }));
  });
});

describe('push devices (D90)', () => {
  const token = 'fcm:APA91b-token_1';
  const device = (uid: string, extra: Record<string, unknown> = {}) => ({ uid, token, platform: 'android', updatedAt: serverTimestamp(), ...extra });

  it('a parent registers and removes their own phone; nobody can read the list', async () => {
    await assertSucceeds(setDoc(doc(as('dad'), `${F}/devices/${token}`), device('dad')));
    await assertFails(getDoc(doc(as('dad'), `${F}/devices/${token}`)));
    await assertFails(getDocs(collection(as('mom'), `${F}/devices`)));
    await assertFails(deleteDoc(doc(as('mom'), `${F}/devices/${token}`))); // not hers
    await assertSucceeds(deleteDoc(doc(as('dad'), `${F}/devices/${token}`)));
  });

  it('a phone that changes hands is re-registered by its new parent', async () => {
    await assertSucceeds(setDoc(doc(as('dad'), `${F}/devices/${token}`), device('dad')));
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/devices/${token}`), device('mom')));
  });

  it('nobody can register a device for someone else, under another id, or with extra fields', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/devices/${token}`), device('dad')));
    await assertFails(setDoc(doc(as('dad'), `${F}/devices/other-token`), device('dad')));
    await assertFails(setDoc(doc(as('dad'), `${F}/devices/${token}`), device('dad', { platform: 'web' })));
    await assertFails(setDoc(doc(as('dad'), `${F}/devices/${token}`), device('dad', { superAdmin: true })));
    await assertFails(setDoc(doc(as('dad'), `${F}/devices/${token}`), device('dad', { updatedAt: new Date() })));
    await assertFails(setDoc(doc(as('arbel'), `${F}/devices/${token}`), device('dad')));
  });

  it('a girl\'s tablet registers and removes only its own push address, for one-time task reminders (D95)', async () => {
    await assertSucceeds(setDoc(doc(as('arbel'), `${F}/devices/${token}`), device('arbel')));
    await assertFails(getDoc(doc(as('arbel'), `${F}/devices/${token}`)));
    await assertFails(deleteDoc(doc(as('dad'), `${F}/devices/${token}`)));
    await assertSucceeds(deleteDoc(doc(as('arbel'), `${F}/devices/${token}`)));
    await assertFails(setDoc(doc(as('stranger'), `${F}/devices/${token}`), device('stranger')));
  });
});

describe('the Super Admin keeps every existing parent permission, and Dad keeps his', () => {
  it('both can still record a reminder with a reason and read the children’s data', async () => {
    for (const who of ['mom', 'dad'] as const) {
      await assertSucceeds(
        setDoc(doc(as(who), `${F}/sadEvents/sad-${who}-00001`), {
          childId: 'arbel',
          note: 'לא הקשיבה לאחר מספר בקשות',
          localDate: '2026-12-08',
          createdAt: serverTimestamp(),
          createdBy: who,
        }),
      );
      await assertSucceeds(getDoc(doc(as(who), `${F}/children/arbel`)));
    }
  });
});
