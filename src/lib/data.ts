import {
  collection,
  doc,
  limit as limitTo,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type DocumentSnapshot,
  type Query,
  type Timestamp,
} from '@react-native-firebase/firestore';
import { randomUUID } from 'expo-crypto';
import { useEffect, useState } from 'react';
import { israelDate } from './dates';
import { db } from './firebase';

// ---------- Types ----------

export interface Child {
  id: string;
  name: string;
  order: number;
}

export interface Summary {
  heartProgress: number;
  heartsLifetime: number;
  choicesEarned: number;
}

export type EventKind = 'heart' | 'sad';

export interface BehaviorEvent {
  id: string;
  kind: EventKind;
  childId: string;
  note: string | null;
  localDate: string;
  createdAt: Date | null;
  createdBy: string;
  removed: boolean;
  removeReason: string | null;
  /** Written on this device but not yet confirmed by the server. */
  pending: boolean;
}

export interface FamilyChoice {
  id: string;
  childId: string;
  earnedAt: Date | null;
  status: 'waiting' | 'scheduled' | 'done';
  activity: string | null;
  scheduledFor: string | null;
}

export interface Member {
  uid: string;
  displayName: string;
  role: 'parent' | 'child';
}

export const DEFAULT_HEART_THRESHOLD = 20;

const collectionFor: Record<EventKind, string> = { heart: 'hearts', sad: 'sadEvents' };

const familyPath = (familyId: string) => `families/${familyId}`;

function toDate(value: unknown): Date | null {
  return value && typeof (value as Timestamp).toDate === 'function' ? (value as Timestamp).toDate() : null;
}

function toEvent(kind: EventKind, snap: DocumentSnapshot<DocumentData>): BehaviorEvent {
  const d = snap.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    id: snap.id,
    kind,
    childId: d.childId,
    note: typeof d.note === 'string' && d.note.trim() ? d.note : null,
    localDate: d.localDate,
    createdAt: toDate(d.createdAt),
    createdBy: d.createdBy,
    removed: d.removedAt != null,
    removeReason: typeof d.removeReason === 'string' ? d.removeReason : null,
    pending: snap.metadata.hasPendingWrites,
  };
}

function toChoice(snap: DocumentSnapshot<DocumentData>): FamilyChoice {
  const d = snap.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    id: snap.id,
    childId: d.childId,
    earnedAt: toDate(d.earnedAt),
    status: d.status ?? 'waiting',
    activity: d.activity ?? null,
    scheduledFor: d.scheduledFor ?? null,
  };
}

// ---------- Live subscriptions ----------

interface Live<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

function useLiveQuery<T>(key: string | null, build: () => Query<DocumentData>, map: (s: DocumentSnapshot<DocumentData>) => T): Live<T[]> {
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!key) return;
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      build(),
      { includeMetadataChanges: true },
      (snap) => setState({ data: snap.docs.map(map), loading: false, error: null }),
      (err) => setState({ data: [], loading: false, error: err.message }),
    );
    // `key` captures everything the query depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

function useLiveDoc<T>(path: string | null, map: (d: DocumentData | undefined) => T): Live<T> {
  const [state, setState] = useState<Live<T>>({ data: map(undefined), loading: true, error: null });
  useEffect(() => {
    if (!path) return;
    return onSnapshot(
      doc(db, path),
      (snap) => setState({ data: map(snap.data()), loading: false, error: null }),
      (err) => setState((s) => ({ ...s, loading: false, error: err.message })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return state;
}

export function useChildren(familyId: string): Live<Child[]> {
  const live = useLiveQuery(
    `children:${familyId}`,
    () => query(collection(db, `${familyPath(familyId)}/children`)),
    (s) => ({ id: s.id, name: s.data()?.name ?? s.id, order: s.data()?.order ?? 0 }),
  );
  return { ...live, data: [...live.data].sort((a, b) => a.order - b.order) };
}

/** A child can only read her own profile, so the child screen uses this instead of useChildren. */
export function useChild(familyId: string, childId: string): Live<Child | null> {
  return useLiveDoc(`${familyPath(familyId)}/children/${childId}`, (d) =>
    d ? { id: childId, name: d.name ?? childId, order: d.order ?? 0 } : null,
  );
}

export function useSummary(familyId: string, childId: string): Live<Summary> {
  return useLiveDoc(`${familyPath(familyId)}/summaries/${childId}`, (d) => ({
    heartProgress: d?.heartProgress ?? 0,
    heartsLifetime: d?.heartsLifetime ?? 0,
    choicesEarned: d?.choicesEarned ?? 0,
  }));
}

export function useHeartThreshold(familyId: string): number {
  const live = useLiveDoc(`${familyPath(familyId)}/settings/config`, (d) => {
    const v = d?.heartThreshold;
    return typeof v === 'number' && v >= 1 ? v : DEFAULT_HEART_THRESHOLD;
  });
  return live.data;
}

export function useMembers(familyId: string): Record<string, Member> {
  const live = useLiveQuery(
    `members:${familyId}`,
    () => query(collection(db, `${familyPath(familyId)}/members`)),
    (s) => ({ uid: s.id, displayName: s.data()?.displayName ?? '', role: s.data()?.role }) as Member,
  );
  return Object.fromEntries(live.data.map((m) => [m.uid, m]));
}

/** Newest first. Children may only use kind 'heart' (the rules block sad events). */
export function useEvents(familyId: string, childId: string, kind: EventKind, max = 50): Live<BehaviorEvent[]> {
  return useLiveQuery(
    `${kind}:${familyId}:${childId}:${max}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/${collectionFor[kind]}`),
        where('childId', '==', childId),
        orderBy('createdAt', 'desc'),
        limitTo(max),
      ),
    (s) => toEvent(kind, s),
  );
}

export function useFamilyChoices(familyId: string, childId: string): Live<FamilyChoice[]> {
  return useLiveQuery(
    `choices:${familyId}:${childId}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/familyChoices`),
        where('childId', '==', childId),
        orderBy('earnedAt', 'desc'),
        limitTo(20),
      ),
    toChoice,
  );
}

// ---------- Parent actions ----------

/**
 * A fresh id per tap. Firestore treats a retried write of the same id as the same record, and
 * the rules reject a second create with an existing id, so network retries never duplicate.
 */
export function newEventId(): string {
  return randomUUID();
}

/**
 * Records a heart or sad event. Resolves as soon as the write is queued locally, so it works
 * offline; the server applies it when the device reconnects.
 */
export function recordEvent(familyId: string, kind: EventKind, childId: string, createdBy: string, id = newEventId()) {
  const ref = doc(db, `${familyPath(familyId)}/${collectionFor[kind]}/${id}`);
  // Not awaited on purpose: with offline persistence the promise only resolves once the server
  // has the write, but the record already shows on screen from the local cache.
  setDoc(ref, {
    childId,
    note: null,
    localDate: israelDate(),
    createdAt: serverTimestamp(),
    createdBy,
  }).catch((err) => console.warn('recordEvent failed', err));
  return id;
}

export function setEventNote(familyId: string, kind: EventKind, id: string, note: string) {
  const trimmed = note.trim().slice(0, 280);
  updateDoc(doc(db, `${familyPath(familyId)}/${collectionFor[kind]}/${id}`), {
    note: trimmed || null,
    noteUpdatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setEventNote failed', err));
}

/** Undo or correction. The record is kept in history, marked as removed. */
export function removeEvent(familyId: string, kind: EventKind, id: string, removedBy: string, reason: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/${collectionFor[kind]}/${id}`), {
    removedAt: serverTimestamp(),
    removedBy,
    removeReason: reason.trim().slice(0, 280) || null,
  }).catch((err) => console.warn('removeEvent failed', err));
}

/** All earned family choices that still need to be planned (parents only). */
export function useWaitingChoices(familyId: string): Live<FamilyChoice[]> {
  return useLiveQuery(
    `waiting-choices:${familyId}`,
    () => query(collection(db, `${familyPath(familyId)}/familyChoices`), where('status', '==', 'waiting')),
    toChoice,
  );
}
