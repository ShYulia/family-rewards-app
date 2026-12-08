/**
 * Security rules tests against the Firestore emulator (run via `npm test`).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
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
const HEART_ID = 'heart-0000001';
let env: RulesTestEnvironment;

const claims = {
  mom: { familyId: FAMILY, role: 'parent' },
  dad: { familyId: FAMILY, role: 'parent' },
  arbel: { familyId: FAMILY, role: 'child', childId: 'arbel' },
  naomi: { familyId: FAMILY, role: 'child', childId: 'naomi' },
  stranger: { familyId: 'other-family', role: 'parent' },
  noClaims: {},
} as const;

type Who = keyof typeof claims;
const as = (who: Who): Firestore => env.authenticatedContext(who, claims[who]).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

function newEvent(createdBy: string, childId = 'naomi', extra: Record<string, unknown> = {}) {
  return { childId, note: 'עזרה לאח', localDate: '2026-11-27', createdAt: serverTimestamp(), createdBy, ...extra };
}

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-family-rewards-rules',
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
    await db.doc(`${F}/summaries/arbel`).set({ heartProgress: 3, heartsLifetime: 3, choicesEarned: 0 });
    await db.doc(`${F}/summaries/naomi`).set({ heartProgress: 5, heartsLifetime: 5, choicesEarned: 0 });
    await db.doc(`${F}/members/mom`).set({ role: 'parent', displayName: 'אמא' });
    await db.doc(`${F}/settings/config`).set({ heartThreshold: 20 });
    await db.doc(`${F}/hearts/existing-naomi`).set({ childId: 'naomi', note: 'כל הכבוד', localDate: '2026-11-26', createdBy: 'mom' });
    await db.doc(`${F}/hearts/existing-arbel`).set({ childId: 'arbel', note: null, localDate: '2026-11-26', createdBy: 'dad' });
    await db.doc(`${F}/sadEvents/sad-naomi-1`).set({ childId: 'naomi', localDate: '2026-11-26', createdBy: 'mom' });
    await db.doc(`${F}/familyChoices/choice-naomi`).set({ childId: 'naomi', status: 'waiting' });
    await db.doc(`${F}/familyChoices/choice-arbel`).set({ childId: 'arbel', status: 'waiting' });
  });
});

describe('creating hearts', () => {
  it('a parent can award a heart', async () => {
    await assertSucceeds(setDoc(doc(as('mom'), `${F}/hearts/${HEART_ID}`), newEvent('mom')));
  });

  it('a parent can award a heart without a note', async () => {
    const { note: _note, ...withoutNote } = newEvent('dad');
    await assertSucceeds(setDoc(doc(as('dad'), `${F}/hearts/${HEART_ID}`), withoutNote));
  });

  it('the same heart id cannot be written twice (no duplicates on retry or double tap)', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom')));
    await assertFails(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom')));
  });

  it('a parent cannot pretend to be the other parent', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/hearts/${HEART_ID}`), newEvent('dad')));
  });

  it('a parent cannot set server fields', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/hearts/${HEART_ID}`), newEvent('mom', 'naomi', { appliedAt: serverTimestamp() })));
  });

  it('rejects unknown children, bad dates, long notes and client clocks', async () => {
    const db = as('mom');
    await assertFails(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom', 'someone')));
    await assertFails(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom', 'naomi', { localDate: '27/11/2026' })));
    await assertFails(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom', 'naomi', { note: 'x'.repeat(281) })));
    await assertFails(setDoc(doc(db, `${F}/hearts/${HEART_ID}`), newEvent('mom', 'naomi', { createdAt: new Date('2020-01-01') })));
  });

  it('rejects malformed ids', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/hearts/short`), newEvent('mom')));
  });

  it('children, strangers and signed-out users cannot award hearts', async () => {
    await assertFails(setDoc(doc(as('naomi'), `${F}/hearts/${HEART_ID}`), newEvent('naomi')));
    await assertFails(setDoc(doc(as('arbel'), `${F}/hearts/${HEART_ID}`), newEvent('arbel', 'arbel')));
    await assertFails(setDoc(doc(as('stranger'), `${F}/hearts/${HEART_ID}`), newEvent('stranger')));
    await assertFails(setDoc(doc(as('noClaims'), `${F}/hearts/${HEART_ID}`), newEvent('noClaims')));
    await assertFails(setDoc(doc(anon(), `${F}/hearts/${HEART_ID}`), newEvent('x')));
  });
});

describe('correcting hearts', () => {
  const removal = (by: string) => ({ removedAt: serverTimestamp(), removedBy: by, removeReason: 'undo' });

  it('a parent can remove a heart once, and it stays in history', async () => {
    const db = as('dad');
    await assertSucceeds(updateDoc(doc(db, `${F}/hearts/existing-naomi`), removal('dad')));
    await assertFails(updateDoc(doc(db, `${F}/hearts/existing-naomi`), removal('dad')));
    await assertSucceeds(getDoc(doc(db, `${F}/hearts/existing-naomi`)));
  });

  it('a parent can edit a note, but not after removal', async () => {
    const db = as('mom');
    await assertSucceeds(updateDoc(doc(db, `${F}/hearts/existing-naomi`), { note: 'עזרת לארבל', noteUpdatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, `${F}/hearts/existing-naomi`), removal('mom')));
    await assertFails(updateDoc(doc(db, `${F}/hearts/existing-naomi`), { note: 'שוב', noteUpdatedAt: serverTimestamp() }));
  });

  it('a parent cannot move a heart to another child or mark it applied', async () => {
    const db = as('mom');
    await assertFails(updateDoc(doc(db, `${F}/hearts/existing-naomi`), { childId: 'arbel' }));
    await assertFails(updateDoc(doc(db, `${F}/hearts/existing-naomi`), { appliedAt: serverTimestamp() }));
  });

  it('nobody can delete a heart', async () => {
    await assertFails(deleteDoc(doc(as('mom'), `${F}/hearts/existing-naomi`)));
    await assertFails(deleteDoc(doc(as('naomi'), `${F}/hearts/existing-naomi`)));
  });

  it('children cannot remove or edit hearts', async () => {
    await assertFails(updateDoc(doc(as('naomi'), `${F}/hearts/existing-naomi`), removal('naomi')));
    await assertFails(updateDoc(doc(as('naomi'), `${F}/hearts/existing-naomi`), { note: 'x', noteUpdatedAt: serverTimestamp() }));
  });
});

describe('reading hearts', () => {
  it('a child can read her own hearts', async () => {
    const db = as('naomi');
    await assertSucceeds(getDoc(doc(db, `${F}/hearts/existing-naomi`)));
    await assertSucceeds(getDocs(query(collection(db, `${F}/hearts`), where('childId', '==', 'naomi'), orderBy('createdAt', 'desc'))));
  });

  it("a child cannot read her sibling's hearts", async () => {
    const db = as('naomi');
    await assertFails(getDoc(doc(db, `${F}/hearts/existing-arbel`)));
    await assertFails(getDocs(query(collection(db, `${F}/hearts`), where('childId', '==', 'arbel'))));
    await assertFails(getDocs(collection(db, `${F}/hearts`)));
  });

  it('parents can read all hearts; strangers cannot', async () => {
    await assertSucceeds(getDocs(collection(as('dad'), `${F}/hearts`)));
    await assertFails(getDocs(collection(as('stranger'), `${F}/hearts`)));
    await assertFails(getDoc(doc(anon(), `${F}/hearts/existing-naomi`)));
  });
});

describe('sad-face events', () => {
  it('parents can record and read them', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/sadEvents/sad-0000002`), newEvent('mom', 'arbel')));
    await assertSucceeds(getDocs(collection(db, `${F}/sadEvents`)));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/sad-naomi-1`), { removedAt: serverTimestamp(), removedBy: 'mom' }));
  });

  it('children can never read them, not even their own', async () => {
    const db = as('naomi');
    await assertFails(getDoc(doc(db, `${F}/sadEvents/sad-naomi-1`)));
    await assertFails(getDocs(query(collection(db, `${F}/sadEvents`), where('childId', '==', 'naomi'))));
  });

  it('children cannot record them', async () => {
    await assertFails(setDoc(doc(as('arbel'), `${F}/sadEvents/sad-0000003`), newEvent('arbel', 'naomi')));
  });

  it('a parent can mark a reminder as resolved once, stamped with who and when (D85)', async () => {
    const ref = doc(as('dad'), `${F}/sadEvents/sad-naomi-1`);
    await assertFails(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'mom' })); // not her own uid
    await assertFails(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'dad', resolveNote: 'x'.repeat(281) }));
    await assertFails(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'dad', consequenceId: null })); // server field
    await assertSucceeds(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'dad', resolveNote: 'ביקשה סליחה ועזרה לסדר' }));
    await assertFails(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'dad' })); // only once
    await assertFails(updateDoc(doc(as('mom'), `${F}/sadEvents/sad-naomi-1`), { resolvedAt: serverTimestamp(), resolvedBy: 'mom' })); // not again by the other parent
    // A resolved reminder may still turn out to be a mistake.
    await assertSucceeds(updateDoc(ref, { removedAt: serverTimestamp(), removedBy: 'dad', removeReason: 'ניתנה בטעות' }));
  });

  it('a removed reminder cannot be resolved, and children cannot resolve', async () => {
    await assertFails(updateDoc(doc(as('naomi'), `${F}/sadEvents/sad-naomi-1`), { resolvedAt: serverTimestamp(), resolvedBy: 'naomi' }));
    const ref = doc(as('mom'), `${F}/sadEvents/sad-naomi-1`);
    await assertSucceeds(updateDoc(ref, { removedAt: serverTimestamp(), removedBy: 'mom' }));
    await assertFails(updateDoc(ref, { resolvedAt: serverTimestamp(), resolvedBy: 'mom' }));
  });

  it('hearts cannot be "resolved"', async () => {
    await assertFails(updateDoc(doc(as('mom'), `${F}/hearts/existing-naomi`), { resolvedAt: serverTimestamp(), resolvedBy: 'mom' }));
  });
});

describe('reminder reason is required (D87)', () => {
  const ID = 'sad-reason-0001';
  it('a reminder cannot be given without a reason, or with only spaces', async () => {
    const db = as('mom');
    const { note: _n, ...noNote } = newEvent('mom', 'arbel');
    await assertFails(setDoc(doc(db, `${F}/sadEvents/${ID}`), noNote));
    for (const note of [null, '', ' ', '   ', '\n', '\t \n ', 5, true]) {
      await assertFails(setDoc(doc(db, `${F}/sadEvents/${ID}`), newEvent('mom', 'arbel', { note })));
    }
    await assertFails(setDoc(doc(db, `${F}/sadEvents/${ID}`), newEvent('mom', 'arbel', { note: 'x'.repeat(281) })));
    await assertSucceeds(setDoc(doc(db, `${F}/sadEvents/${ID}`), newEvent('mom', 'arbel', { note: 'זרקה חפצים' })));
  });

  it('the reason can be changed but never emptied', async () => {
    const db = as('dad');
    await assertSucceeds(setDoc(doc(db, `${F}/sadEvents/${ID}`), newEvent('dad', 'naomi', { note: 'דיברה בצורה לא מכבדת' })));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { note: 'לא הקשיבה לאחר מספר בקשות', noteUpdatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { note: '  ', noteUpdatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { note: null, noteUpdatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { note: deleteField(), noteUpdatedAt: serverTimestamp() }));
  });

  it('older reminders without a reason still work: a reason can be added; they can be resolved or removed', async () => {
    const db = as('mom');
    await assertFails(updateDoc(doc(db, `${F}/sadEvents/sad-naomi-1`), { note: ' ', noteUpdatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/sad-naomi-1`), { resolvedAt: serverTimestamp(), resolvedBy: 'mom' }));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/sad-naomi-1`), { note: 'הרביצה לאחותה', noteUpdatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/sad-naomi-1`), { removedAt: serverTimestamp(), removedBy: 'mom' }));
  });

  it('the resolve note and the removal reason stay optional; heart notes stay optional', async () => {
    const db = as('mom');
    await assertSucceeds(setDoc(doc(db, `${F}/sadEvents/${ID}`), newEvent('mom', 'arbel', { note: 'הרביצה לאחותה' })));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { resolvedAt: serverTimestamp(), resolvedBy: 'mom' }));
    await assertSucceeds(updateDoc(doc(db, `${F}/sadEvents/${ID}`), { removedAt: serverTimestamp(), removedBy: 'mom' }));
    await assertSucceeds(setDoc(doc(db, `${F}/hearts/heart-noreason-01`), newEvent('mom', 'arbel', { note: null })));
    await assertSucceeds(updateDoc(doc(db, `${F}/hearts/heart-noreason-01`), { note: null, noteUpdatedAt: serverTimestamp() }));
  });
});

describe('balances and earned family choices', () => {
  it('a child can read only her own summary', async () => {
    await assertSucceeds(getDoc(doc(as('naomi'), `${F}/summaries/naomi`)));
    await assertFails(getDoc(doc(as('naomi'), `${F}/summaries/arbel`)));
  });

  it('nobody can write summaries from the app — not even parents', async () => {
    await assertFails(setDoc(doc(as('mom'), `${F}/summaries/naomi`), { heartProgress: 19 }));
    await assertFails(updateDoc(doc(as('naomi'), `${F}/summaries/naomi`), { heartProgress: 19 }));
  });

  it('family choices: children read their own, nobody writes from the app', async () => {
    await assertSucceeds(getDocs(query(collection(as('arbel'), `${F}/familyChoices`), where('childId', '==', 'arbel'))));
    await assertFails(getDoc(doc(as('arbel'), `${F}/familyChoices/choice-naomi`)));
    await assertFails(setDoc(doc(as('mom'), `${F}/familyChoices/new-choice-1`), { childId: 'naomi', status: 'waiting' }));
    await assertFails(setDoc(doc(as('naomi'), `${F}/familyChoices/new-choice-1`), { childId: 'naomi', status: 'waiting' }));
  });
});

describe('family setup documents', () => {
  it('family members can read members and settings; nobody can write them', async () => {
    await assertSucceeds(getDoc(doc(as('naomi'), `${F}/members/mom`)));
    await assertSucceeds(getDoc(doc(as('naomi'), `${F}/settings/config`)));
    await assertFails(setDoc(doc(as('mom'), `${F}/settings/config`), { heartThreshold: 5 }));
    await assertFails(setDoc(doc(as('mom'), `${F}/members/naomi`), { role: 'parent' }));
    await assertFails(getDoc(doc(as('stranger'), `${F}/settings/config`)));
  });

  it("a child reads only her own child profile", async () => {
    await assertSucceeds(getDoc(doc(as('arbel'), `${F}/children/arbel`)));
    await assertFails(getDoc(doc(as('arbel'), `${F}/children/naomi`)));
  });
});
