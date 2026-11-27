/**
 * Server-side accounting against the Firestore emulator (run via `npm test`).
 * Calls applyHeart directly — the same function the trigger runs.
 */
import { randomUUID } from 'node:crypto';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyHeart } from '../src/applyHeart.js';

const PROJECT = 'demo-family-rewards-hearts';
let db: Firestore;
let familyId: string;

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with the Firestore emulator: npm test');
  const app = initializeApp({ projectId: PROJECT }, 'hearts-test');
  db = getFirestore(app);
});

afterAll(async () => {
  await Promise.all(getApps().map((a) => deleteApp(a)));
});

beforeEach(async () => {
  familyId = `fam-${randomUUID().slice(0, 8)}`;
  await db.doc(`families/${familyId}/settings/config`).set({ heartThreshold: 20 });
});

async function addHeart(childId = 'naomi'): Promise<string> {
  const id = randomUUID();
  await db.doc(`families/${familyId}/hearts/${id}`).set({
    childId,
    note: null,
    localDate: '2026-11-27',
    createdAt: FieldValue.serverTimestamp(),
    createdBy: 'parent-1',
  });
  return id;
}

async function removeHeart(id: string) {
  await db.doc(`families/${familyId}/hearts/${id}`).update({
    removedAt: FieldValue.serverTimestamp(),
    removedBy: 'parent-1',
    removeReason: 'test',
  });
}

async function summary(childId = 'naomi') {
  return (await db.doc(`families/${familyId}/summaries/${childId}`).get()).data();
}

async function choices() {
  return (await db.collection(`families/${familyId}/familyChoices`).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
}

describe('applyHeart', () => {
  it('counts a heart exactly once even if the trigger runs repeatedly', async () => {
    const id = await addHeart();
    expect(await applyHeart(db, familyId, id)).toBe('applied');
    expect(await applyHeart(db, familyId, id)).toBe('noop');
    expect(await applyHeart(db, familyId, id)).toBe('noop');
    expect(await summary()).toMatchObject({ heartProgress: 1, heartsLifetime: 1, choicesEarned: 0 });
  });

  it('creates one family choice at 20 hearts and restarts progress', async () => {
    let last = '';
    for (let i = 0; i < 20; i++) {
      last = await addHeart();
      await applyHeart(db, familyId, last);
    }
    expect(await summary()).toMatchObject({ heartProgress: 0, heartsLifetime: 20, choicesEarned: 1 });
    const earned = await choices();
    expect(earned).toHaveLength(1);
    expect(earned[0]).toMatchObject({ id: last, childId: 'naomi', status: 'waiting', earnedByHeartId: last });

    const next = await addHeart();
    await applyHeart(db, familyId, next);
    expect(await summary()).toMatchObject({ heartProgress: 1, heartsLifetime: 21, choicesEarned: 1 });
  });

  it('keeps children independent', async () => {
    await applyHeart(db, familyId, await addHeart('naomi'));
    await applyHeart(db, familyId, await addHeart('arbel'));
    await applyHeart(db, familyId, await addHeart('arbel'));
    expect(await summary('naomi')).toMatchObject({ heartProgress: 1 });
    expect(await summary('arbel')).toMatchObject({ heartProgress: 2 });
  });

  it('reverses a removed heart once', async () => {
    const a = await addHeart();
    const b = await addHeart();
    await applyHeart(db, familyId, a);
    await applyHeart(db, familyId, b);
    await removeHeart(a);
    expect(await applyHeart(db, familyId, a)).toBe('reversed');
    expect(await applyHeart(db, familyId, a)).toBe('noop');
    expect(await summary()).toMatchObject({ heartProgress: 1, heartsLifetime: 1 });
    const doc = (await db.doc(`families/${familyId}/hearts/${a}`).get()).data();
    expect(doc?.removedAt).toBeDefined();
    expect(doc?.reversedAt).toBeDefined();
  });

  it('never counts a heart that was undone before the server saw it', async () => {
    const id = await addHeart();
    await removeHeart(id);
    expect(await applyHeart(db, familyId, id)).toBe('skipped-removed');
    expect(await applyHeart(db, familyId, id)).toBe('noop');
    expect((await summary())?.heartsLifetime ?? 0).toBe(0);
  });

  it('does not take back an earned choice when the 20th heart is removed', async () => {
    let last = '';
    for (let i = 0; i < 20; i++) {
      last = await addHeart();
      await applyHeart(db, familyId, last);
    }
    await removeHeart(last);
    await applyHeart(db, familyId, last);
    expect(await summary()).toMatchObject({ heartProgress: 0, heartsLifetime: 19, choicesEarned: 1 });
    expect(await choices()).toHaveLength(1);
  });

  it('stays consistent when both parents award hearts at the same moment', async () => {
    const ids = await Promise.all(Array.from({ length: 8 }, () => addHeart()));
    await Promise.all(ids.map((id) => applyHeart(db, familyId, id)));
    expect(await summary()).toMatchObject({ heartProgress: 8, heartsLifetime: 8 });
  });
});
