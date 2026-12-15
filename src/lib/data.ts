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
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type Query,
  deleteDoc,
  Timestamp as FirestoreTimestamp,
  type Timestamp,
} from '@react-native-firebase/firestore';
import { randomUUID } from 'expo-crypto';
import { Alert } from 'react-native';
import { t } from '@/i18n';
import { useEffect, useState } from 'react';
import {
  addDays,
  computePayout,
  creditedSoFar,
  removalEndDate,
  DEFAULT_WEEKLY_MAX_AGOROT,
  doneKey,
  earningsFridayFor,
  isTaskWeekday,
  periodForFriday,
  type DayPlan,
  type PayoutResult,
  type TaskSchedule,
} from '@shared/week';
import { israelDate } from './dates';
import { toReminderMinutes, type ParentTask, type ReminderMinutes } from './parentTasks';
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
  moneyAgorot: number;
  /** last day already covered by a weekly payment ('' if none) — earlier days are locked */
  paidThrough: string;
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
  removedBy: string | null;
  /** Reminders only: the child put it right (D85). */
  resolved: boolean;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  resolveNote: string | null;
  /** Reminders only (server): the tablet-free day it belongs to, and whether that day cleared it (D86). */
  consequenceId: string | null;
  cleared: boolean;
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
  superAdmin: boolean;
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
    removedBy: typeof d.removedBy === 'string' ? d.removedBy : null,
    resolved: d.resolvedAt != null,
    resolvedAt: toDate(d.resolvedAt),
    resolvedBy: typeof d.resolvedBy === 'string' ? d.resolvedBy : null,
    resolveNote: typeof d.resolveNote === 'string' && d.resolveNote.trim() ? d.resolveNote : null,
    consequenceId: typeof d.consequenceId === 'string' ? d.consequenceId : null,
    cleared: d.clearedAt != null,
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

/**
 * Live query keyed by `key` (which must capture everything the query depends on; null = off).
 * Results are tagged with the key they belong to, so a changed key reads as "loading" until
 * its first snapshot arrives — without resetting state inside the effect.
 */
function useLiveQuery<T>(key: string | null, build: () => Query<DocumentData>, map: (s: DocumentSnapshot<DocumentData>) => T): Live<T[]> {
  const [state, setState] = useState<{ key: string | null; data: T[]; error: string | null }>({ key: null, data: [], error: null });
  useEffect(() => {
    if (!key) return;
    return onSnapshot(
      build(),
      { includeMetadataChanges: true },
      (snap) => setState({ key, data: snap.docs.map(map), error: null }),
      (err) => setState({ key, data: [], error: err.message }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const current = key != null && state.key === key;
  return { data: current ? state.data : [], loading: key != null && !current, error: current ? state.error : null };
}

function useLiveDoc<T>(path: string | null, map: (d: DocumentData | undefined) => T): Live<T> {
  const [state, setState] = useState<{ path: string | null; data: DocumentData | undefined; error: string | null }>({
    path: null,
    data: undefined,
    error: null,
  });
  useEffect(() => {
    if (!path) return;
    return onSnapshot(
      doc(db, path),
      (snap) => setState({ path, data: snap.data(), error: null }),
      (err) => setState({ path, data: undefined, error: err.message }),
    );
  }, [path]);
  const current = path != null && state.path === path;
  return { data: map(current ? state.data : undefined), loading: path != null && !current, error: current ? state.error : null };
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
    moneyAgorot: d?.moneyAgorot ?? 0,
    paidThrough: typeof d?.paidThrough === 'string' ? d.paidThrough : '',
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
    (s) => ({ uid: s.id, displayName: s.data()?.displayName ?? '', role: s.data()?.role, superAdmin: s.data()?.superAdmin === true }) as Member,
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
/** `note`: optional for a heart; a reminder's reason is required (D87) and must already be checked with `cleanReason`. */
export function recordEvent(familyId: string, kind: EventKind, childId: string, createdBy: string, note: string | null = null, id = newEventId()) {
  const ref = doc(db, `${familyPath(familyId)}/${collectionFor[kind]}/${id}`);
  // Not awaited on purpose: with offline persistence the promise only resolves once the server
  // has the write, but the record already shows on screen from the local cache.
  setDoc(ref, {
    childId,
    note,
    localDate: israelDate(),
    createdAt: serverTimestamp(),
    createdBy,
  }).catch((err) => console.warn('recordEvent failed', err));
  return id;
}

export function setEventNote(familyId: string, kind: EventKind, id: string, note: string) {
  const trimmed = note.trim().slice(0, 280);
  // A reminder's reason can be changed but never emptied (D87); the rules refuse it too.
  if (kind === 'sad' && !trimmed) return;
  updateDoc(doc(db, `${familyPath(familyId)}/${collectionFor[kind]}/${id}`), {
    note: trimmed || null,
    noteUpdatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setEventNote failed', err));
}

/**
 * The child genuinely put a reminder right (D85): it stays in history, no longer counts toward
 * three, and never cancels a tablet-free day by itself.
 */
export function resolveReminder(familyId: string, id: string, resolvedBy: string, note: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/sadEvents/${id}`), {
    resolvedAt: serverTimestamp(),
    resolvedBy,
    resolveNote: note.trim().slice(0, 280) || null,
  }).catch((err) => console.warn('resolveReminder failed', err));
}

/** Undo or correction (given by mistake). The record is kept in history, marked as removed. */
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

// ---------- Phase 2: tasks, calendar, money, weekly pay, sad-face consequences ----------

export interface Task extends TaskSchedule {
  title: string;
  /** optional label, e.g. "במהלך היום, לפני הערב" */
  time: string | null;
  /** "HH:MM" tablet reminder, or null */
  reminderTime: string | null;
  order: number;
}

/** A child's one-time task (D94): unpaid, carried forward until done, optional daily reminder. */
export interface OneTimeTask {
  id: string;
  childId: string;
  title: string;
  date: string;
  /** "HH:MM" push reminder on the tablet, or null */
  reminderTime: string | null;
  done: boolean;
  doneDate: string | null;
  doneBy: string | null;
  deleted: boolean;
  createdAt: Date | null;
  /** waiting to sync (just created or changed offline) */
  pending: boolean;
}

export interface MoneyEntry {
  id: string;
  childId: string;
  /**
   * 'chore' / 'excused': credited (or taken back) by the server the moment a parent ticks a chore
   * or excuses a day (D99); 'transition': the open week's earnings when instant credit started;
   * 'weekly': the old Friday payment (before D99).
   */
  type: 'weekly' | 'purchase' | 'bonus' | 'correction' | 'chore' | 'excused' | 'transition';
  amount: number;
  /** signed change once applied by the server */
  delta: number | null;
  note: string | null;
  localDate: string;
  createdAt: Date | null;
  createdBy: string | null;
  status: 'applied' | 'rejected' | null;
  rejectReason: string | null;
  balanceAfter: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  /** weekly pay only (since the daily model): earned days out of days with chores */
  daysScheduled: number | null;
  daysCompleted: number | null;
  daysExcused: number | null;
  /** weekly pay only (since chores are paid per share, D80): chores done / scheduled on non-excused days */
  choresScheduled: number | null;
  choresDone: number | null;
  /** weekly pay only (older entries, proportional model): confirmed / expected tasks */
  completed: number | null;
  expected: number | null;
  /** chore lines (D99): which chore, and whether this line takes money back */
  taskId: string | null;
  reversal: boolean;
  pending: boolean;
}

export interface Consequence {
  id: string;
  childId: string;
  weekId: string;
  status: 'due' | 'scheduled' | 'completed' | 'cancelled';
  scheduledDate: string | null;
  dueAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  /** The reminder that reached the threshold. */
  triggeredBy: string | null;
  /** The reminders this day belongs to (D86); empty for days from before the link existed. */
  reminderIds: string[];
  /** How many of them the child has put right since (D85). */
  resolvedCount: number;
  /** Set when a parent cancelled it (rather than the server after a mistake was removed). */
  cancelledBy: string | null;
  cancelledBecauseOf: string | null;
}

export interface WarningWeek {
  count: number;
  consequencesActive: number;
  /** missing on weeks the server hasn't recalculated since D85 */
  open?: number;
  pendingActive?: number;
  resolved: number;
  lastResolvedMs: number;
  cleared: number;
}

function toConsequence(s: DocumentSnapshot<DocumentData>): Consequence {
  const d = s.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    id: s.id,
    childId: d.childId,
    weekId: d.weekId,
    status: d.status,
    scheduledDate: d.scheduledDate ?? null,
    dueAt: toDate(d.dueAt),
    completedAt: toDate(d.completedAt),
    cancelledAt: toDate(d.cancelledAt),
    triggeredBy: typeof d.triggeredBy === 'string' ? d.triggeredBy : null,
    reminderIds: Array.isArray(d.reminderIds) ? d.reminderIds : [],
    resolvedCount: typeof d.resolvedCount === 'number' ? d.resolvedCount : 0,
    cancelledBy: typeof d.cancelledBy === 'string' ? d.cancelledBy : null,
    cancelledBecauseOf: typeof d.cancelledBecauseOf === 'string' ? d.cancelledBecauseOf : null,
  };
}

const byDueAt = (a: Consequence, b: Consequence) => (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0);

export function useTasks(familyId: string, childId: string): Live<Task[]> {
  const live = useLiveQuery(
    `tasks:${familyId}:${childId}`,
    () => query(collection(db, `${familyPath(familyId)}/tasks`), where('childId', '==', childId)),
    (s) => {
      const d = s.data() ?? {};
      return {
        id: s.id,
        childId: d.childId,
        title: d.title ?? '',
        time: typeof d.time === 'string' && d.time.trim() ? d.time : null,
        reminderTime: typeof d.reminderTime === 'string' ? d.reminderTime : null,
        order: d.order ?? 0,
        days: Array.isArray(d.days) ? d.days : [],
        startDate: d.startDate ?? '9999-12-31',
        endDate: d.endDate ?? null,
      } as Task;
    },
  );
  return { ...live, data: [...live.data].sort((a, b) => a.order - b.order) };
}

/** Keys `${date}_${taskId}` of tasks confirmed as done between start and end (inclusive). */
export function useDoneRange(familyId: string, childId: string, start: string, end: string): Live<Set<string>> {
  const live = useLiveQuery(
    `done:${familyId}:${childId}:${start}:${end}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/taskDone`),
        where('childId', '==', childId),
        where('date', '>=', start),
        where('date', '<=', end),
      ),
    (s) => ({ key: doneKey(s.data()?.date, s.data()?.taskId), done: s.data()?.done === true }),
  );
  return { ...live, data: new Set(live.data.filter((x) => x.done).map((x) => x.key)) };
}

/**
 * The days whose division of the money the server has fixed (D99), date → plan. The app shows
 * those values instead of recalculating, so it always shows exactly what was credited.
 */
export function useDayPlans(familyId: string, childId: string, start: string, end: string): Live<Map<string, DayPlan>> {
  const live = useLiveQuery(
    `dayPlans:${familyId}:${childId}:${start}:${end}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/dayCredits`),
        where('childId', '==', childId),
        where('date', '>=', start),
        where('date', '<=', end),
      ),
    (s) => {
      const d = s.data() ?? {};
      const shares: Record<string, number> = {};
      for (const [k, v] of Object.entries((d.shares ?? {}) as Record<string, unknown>)) if (typeof v === 'number') shares[k] = v;
      return { date: String(d.date ?? ''), plan: { value: typeof d.value === 'number' ? d.value : 0, shares } as DayPlan };
    },
  );
  return { ...live, data: new Map(live.data.map((x) => [x.date, x.plan])) };
}

export function useExcusedRange(familyId: string, childId: string, start: string, end: string): Live<Set<string>> {
  const live = useLiveQuery(
    `excused:${familyId}:${childId}:${start}:${end}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/excusedDays`),
        where('childId', '==', childId),
        where('date', '>=', start),
        where('date', '<=', end),
      ),
    (s) => ({ date: s.data()?.date as string, excused: s.data()?.excused === true }),
  );
  return { ...live, data: new Set(live.data.filter((x) => x.excused).map((x) => x.date)) };
}

/** Hearts or sad faces recorded on days between start and end (children: hearts only). */
export function useEventsRange(familyId: string, childId: string, kind: EventKind, start: string, end: string, enabled = true): Live<BehaviorEvent[]> {
  return useLiveQuery(
    enabled ? `${kind}-range:${familyId}:${childId}:${start}:${end}` : null,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/${collectionFor[kind]}`),
        where('childId', '==', childId),
        where('localDate', '>=', start),
        where('localDate', '<=', end),
      ),
    (s) => toEvent(kind, s),
  );
}

function toMoneyEntry(snap: DocumentSnapshot<DocumentData>): MoneyEntry {
  const d = snap.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    id: snap.id,
    childId: d.childId,
    type: d.type,
    amount: typeof d.amount === 'number' ? d.amount : 0,
    delta: typeof d.delta === 'number' ? d.delta : null,
    note: typeof d.note === 'string' && d.note.trim() ? d.note : null,
    localDate: d.localDate ?? '',
    createdAt: toDate(d.createdAt),
    createdBy: d.createdBy ?? null,
    status: d.status ?? null,
    rejectReason: d.rejectReason ?? null,
    balanceAfter: typeof d.balanceAfter === 'number' ? d.balanceAfter : null,
    periodStart: d.periodStart ?? null,
    periodEnd: d.periodEnd ?? null,
    choresScheduled: typeof d.choresScheduled === 'number' ? d.choresScheduled : null,
    choresDone: typeof d.choresDone === 'number' ? d.choresDone : null,
    daysScheduled: typeof d.daysScheduled === 'number' ? d.daysScheduled : null,
    daysCompleted: typeof d.daysCompleted === 'number' ? d.daysCompleted : null,
    daysExcused: typeof d.daysExcused === 'number' ? d.daysExcused : null,
    completed: typeof d.completed === 'number' ? d.completed : null,
    expected: typeof d.expected === 'number' ? d.expected : null,
    taskId: typeof d.taskId === 'string' ? d.taskId : null,
    reversal: d.reversal === true,
    pending: snap.metadata.hasPendingWrites || d.status == null,
  };
}

export function useMoneyEntries(familyId: string, childId: string, max = 60): Live<MoneyEntry[]> {
  return useLiveQuery(
    `money:${familyId}:${childId}:${max}`,
    () =>
      query(
        collection(db, `${familyPath(familyId)}/moneyEntries`),
        where('childId', '==', childId),
        orderBy('createdAt', 'desc'),
        limitTo(max),
      ),
    toMoneyEntry,
  );
}

/** Parents only: tablet-free days of all children that are due or scheduled (not completed / cancelled). */
export function useOpenConsequences(familyId: string): Live<Consequence[]> {
  const live = useLiveQuery(
    `consequences:${familyId}`,
    () => query(collection(db, `${familyPath(familyId)}/consequences`), where('status', 'in', ['due', 'scheduled'])),
    toConsequence,
  );
  return { ...live, data: [...live.data].sort(byDueAt) };
}

/**
 * One child's tablet-free days, oldest first: only open ones (due or scheduled, from any week, so
 * they survive the Sunday reset), or all of them for the parents' history. Children may use this
 * for themselves (D83).
 */
export function useChildConsequences(familyId: string, childId: string, openOnly: boolean): Live<Consequence[]> {
  const live = useLiveQuery(
    `child-consequences:${familyId}:${childId}:${openOnly}`,
    () =>
      openOnly
        ? query(collection(db, `${familyPath(familyId)}/consequences`), where('childId', '==', childId), where('status', 'in', ['due', 'scheduled']))
        : query(collection(db, `${familyPath(familyId)}/consequences`), where('childId', '==', childId)),
    toConsequence,
  );
  return { ...live, data: [...live.data].sort(byDueAt) };
}

/**
 * One child's warning count for the week starting on `weekId` (Sunday), kept by the server.
 * A query rather than a document read, so a child may use it for herself and a week without
 * warnings (no document yet) simply reads as 0.
 */
export function useWarningWeek(familyId: string, childId: string, weekId: string): Live<WarningWeek> {
  const live = useLiveQuery(
    `warning-week:${familyId}:${childId}:${weekId}`,
    () => query(collection(db, `${familyPath(familyId)}/sadWeeks`), where('childId', '==', childId), where('weekId', '==', weekId)),
    (s): WarningWeek => {
      const d = s.data() ?? {};
      const n = (v: unknown) => (typeof v === 'number' ? v : 0);
      return {
        count: n(d.count),
        consequencesActive: n(d.consequencesActive),
        open: typeof d.open === 'number' ? d.open : undefined,
        pendingActive: typeof d.pendingActive === 'number' ? d.pendingActive : undefined,
        resolved: n(d.resolved),
        lastResolvedMs: n(d.lastResolvedMs),
        cleared: n(d.cleared),
      };
    },
  );
  return { ...live, data: live.data[0] ?? { count: 0, consequencesActive: 0, open: 0, pendingActive: 0, resolved: 0, lastResolvedMs: 0, cleared: 0 } };
}

export function useWeeklyMaxAgorot(familyId: string): number {
  return useLiveDoc(`${familyPath(familyId)}/settings/config`, (d) => {
    const v = d?.weeklyMaxAgorot;
    return typeof v === 'number' && v >= 0 ? v : DEFAULT_WEEKLY_MAX_AGOROT;
  }).data;
}

// ---------- Phase 2 parent actions (all work offline; the server applies money) ----------

export function setTaskDone(familyId: string, childId: string, date: string, taskId: string, done: boolean, uid: string) {
  setDoc(doc(db, `${familyPath(familyId)}/taskDone/${childId}_${date}_${taskId}`), {
    childId,
    date,
    taskId,
    done,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setTaskDone failed', err));
}

export function setExcused(familyId: string, childId: string, date: string, excused: boolean, uid: string) {
  setDoc(doc(db, `${familyPath(familyId)}/excusedDays/${childId}_${date}`), {
    childId,
    date,
    excused,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setExcused failed', err));
}

/** amount in agorot: positive for purchase and bonus, signed (non-zero) for correction. */
export function addMoneyEntry(familyId: string, childId: string, type: 'purchase' | 'bonus' | 'correction', amount: number, note: string, uid: string) {
  const id = newEventId();
  setDoc(doc(db, `${familyPath(familyId)}/moneyEntries/${id}`), {
    childId,
    type,
    amount,
    note: note.trim().slice(0, 280) || null,
    localDate: israelDate(),
    createdAt: serverTimestamp(),
    createdBy: uid,
  }).catch((err) => console.warn('addMoneyEntry failed', err));
  return id;
}

export function scheduleConsequence(familyId: string, id: string, date: string, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/consequences/${id}`), {
    status: 'scheduled',
    scheduledDate: date,
    scheduledBy: uid,
    scheduledAt: serverTimestamp(),
  }).catch((err) => console.warn('scheduleConsequence failed', err));
}

/** Parents decide to cancel a tablet-free day that hasn't taken place (D85); its reminders are cleared. */
export function cancelConsequence(familyId: string, id: string, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/consequences/${id}`), {
    status: 'cancelled',
    cancelledBy: uid,
    cancelledAt: serverTimestamp(),
  }).catch((err) => console.warn('cancelConsequence failed', err));
}

export function completeConsequence(familyId: string, id: string, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/consequences/${id}`), {
    status: 'completed',
    completedBy: uid,
    completedAt: serverTimestamp(),
  }).catch((err) => console.warn('completeConsequence failed', err));
}

// ---------- Task management and excused date ranges (parents) ----------

/** Parents only: last paid day per child ('' if none). Days up to it are locked. */
export function usePaidThroughAll(familyId: string): Record<string, string> {
  const live = useLiveQuery(
    `paid-through:${familyId}`,
    () => query(collection(db, `${familyPath(familyId)}/summaries`)),
    (s) => ({ id: s.id, paidThrough: typeof s.data()?.paidThrough === 'string' ? (s.data()!.paidThrough as string) : '' }),
  );
  return Object.fromEntries(live.data.map((x) => [x.id, x.paidThrough]));
}

export interface TaskFields {
  title: string;
  time: string | null;
  reminderTime: string | null;
  days: number[];
}

function taskDoc(childId: string, fields: TaskFields, order: number, startDate: string, uid: string) {
  return {
    childId,
    title: fields.title.trim().slice(0, 80),
    time: fields.time?.trim().slice(0, 60) || null,
    reminderTime: fields.reminderTime,
    days: [...fields.days].sort(),
    order,
    startDate,
    endDate: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
  };
}

/**
 * A new chore counts from tomorrow, so adding one never changes a day that is already under way
 * (a day the child has already completed stays completed).
 */
export function createTask(familyId: string, childId: string, fields: TaskFields, order: number, uid: string) {
  setDoc(doc(db, `${familyPath(familyId)}/tasks/${newEventId()}`), taskDoc(childId, fields, order, addDays(israelDate(), 1), uid)).catch((err) =>
    console.warn('createTask failed', err),
  );
}

/** Name, label and reminder time change in place (they don't affect pay). */
export function updateTaskInfo(familyId: string, taskId: string, fields: Omit<TaskFields, 'days'>, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/tasks/${taskId}`), {
    title: fields.title.trim().slice(0, 80),
    time: fields.time?.trim().slice(0, 60) || null,
    reminderTime: fields.reminderTime,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('updateTaskInfo failed', err));
}

/**
 * A weekday change (or moving the chore to the other child) never rewrites the past: the current
 * task ends today and a new version starts tomorrow. Both writes happen atomically.
 */
export function changeTaskSchedule(familyId: string, task: Task, fields: TaskFields, uid: string, childId = task.childId, order = task.order) {
  const today = israelDate();
  const batch = writeBatch(db);
  batch.update(doc(db, `${familyPath(familyId)}/tasks/${task.id}`), { endDate: today, updatedBy: uid, updatedAt: serverTimestamp() });
  batch.set(doc(db, `${familyPath(familyId)}/tasks/${newEventId()}`), taskDoc(childId, fields, order, addDays(today, 1), uid));
  batch.commit().catch((err) => console.warn('changeTaskSchedule failed', err));
}

/**
 * Removes a recurring chore from tomorrow (D94): today's checkmark and money stay. A chore that
 * hasn't started yet is cancelled. Past days and paid weeks never change.
 */
export function endTask(familyId: string, task: Pick<Task, 'id' | 'startDate'>, uid: string, paidThrough: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/tasks/${task.id}`), {
    endDate: removalEndDate(task.startDate, israelDate(), paidThrough),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('endTask failed', err));
}

/**
 * Excuses (or un-excuses) a range of dates for one or more children in one atomic write.
 * Friday/Saturday (days off) and days in already-locked weeks are skipped.
 * Returns how many child-days were written.
 */
export function setExcusedRange(
  familyId: string,
  childIds: string[],
  dates: string[],
  excused: boolean,
  uid: string,
  paidThrough: Record<string, string>,
): number {
  const batch = writeBatch(db);
  let count = 0;
  for (const childId of childIds) {
    for (const date of dates) {
      if (!isTaskWeekday(date) || date <= (paidThrough[childId] ?? '')) continue;
      batch.set(doc(db, `${familyPath(familyId)}/excusedDays/${childId}_${date}`), {
        childId,
        date,
        excused,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }
  if (count > 0) batch.commit().catch((err) => console.warn('setExcusedRange failed', err));
  return count;
}

// ---------- This week's earnings (live, computed on the device) ----------

export interface WeekEarnings {
  /** the Friday that closes (locks) this week */
  friday: string;
  start: string;
  end: string;
  result: PayoutResult;
  maxAgorot: number;
  loading: boolean;
}

/**
 * This week's earnings so far: each Sunday–Thursday day is worth 4 ₪, split among its chores
 * (excused days count in full), using the same shared rule and fixed day plans the server credits
 * with (D99) — the money itself is already in the balance. Updates instantly when a parent ticks
 * a chore (also offline, from the local cache). Pass the child's `paidThrough`.
 */
export function useWeekEarnings(familyId: string, childId: string, paidThrough: string): WeekEarnings {
  const friday = earningsFridayFor(israelDate(), paidThrough);
  const { start, end } = periodForFriday(friday);
  const tasks = useTasks(familyId, childId);
  const done = useDoneRange(familyId, childId, start, end);
  const excused = useExcusedRange(familyId, childId, start, end);
  const plans = useDayPlans(familyId, childId, start, end);
  const maxAgorot = useWeeklyMaxAgorot(familyId);
  const full = computePayout({ tasks: tasks.data, done: done.data, excused: excused.data, start, end, maxAgorot, plans: plans.data });
  // The amount is what is already in the balance; an excused day still to come counts when it arrives.
  const result = { ...full, amountAgorot: creditedSoFar(full, israelDate()) };
  return { friday, start, end, result, maxAgorot, loading: tasks.loading || done.loading || excused.loading || plans.loading };
}

// ---------- Parents' tasks (D88, D89) — separate from everything about the children ----------

function toParentTask(snap: DocumentSnapshot<DocumentData>): ParentTask {
  const d = snap.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    id: snap.id,
    assigneeUid: String(d.assigneeUid ?? ''),
    title: String(d.title ?? ''),
    description: typeof d.description === 'string' && d.description ? d.description : null,
    dueAt: toDate(d.dueAt),
    reminderMinutes: toReminderMinutes(d.reminderMinutes),
    done: d.done === true,
    doneBy: typeof d.doneBy === 'string' ? d.doneBy : null,
    doneAt: toDate(d.doneAt),
    createdBy: String(d.createdBy ?? ''),
    createdAt: toDate(d.createdAt),
    deleted: d.deletedAt != null,
    notifiedAt: toDate(d.notifiedAt),
    pending: snap.metadata.hasPendingWrites,
  };
}

/** All tasks of one parent (open and done); deleted ones are hidden by `groupParentTasks`. */
export function useOneTimeTasks(familyId: string, childId: string): Live<OneTimeTask[]> {
  return useLiveQuery(
    `oneTimeTasks:${familyId}:${childId}`,
    () => query(collection(db, `${familyPath(familyId)}/oneTimeTasks`), where('childId', '==', childId)),
    (s) => {
      const d = s.data({ serverTimestamps: 'estimate' }) ?? {};
      return {
        id: s.id,
        childId: d.childId,
        title: d.title ?? '',
        date: typeof d.date === 'string' ? d.date : '9999-12-31',
        reminderTime: typeof d.reminderTime === 'string' ? d.reminderTime : null,
        done: d.done === true,
        doneDate: typeof d.doneDate === 'string' ? d.doneDate : null,
        doneBy: typeof d.doneBy === 'string' ? d.doneBy : null,
        deleted: d.deletedAt != null,
        createdAt: toDate(d.createdAt),
        pending: s.metadata.hasPendingWrites,
      };
    },
  );
}

export interface OneTimeTaskFields {
  title: string;
  date: string;
  reminderTime: string | null;
}

/** A refused one-time task write is shown, not only logged, so a task never silently goes missing. */
function oneTimeFailed(what: string) {
  return (err: unknown) => {
    console.warn(`${what} failed`, err);
    Alert.alert(t('saveFailedTitle'), t('saveFailedBody', { error: String((err as Error)?.message ?? err) }));
  };
}

const oneTimeFields = (f: OneTimeTaskFields) => ({
  title: f.title.trim().slice(0, 80),
  date: f.date,
  reminderTime: f.reminderTime,
});

/** Shows up at once on this phone (offline too) and within seconds on the other phone and the tablet. */
export function createOneTimeTask(familyId: string, childId: string, uid: string, fields: OneTimeTaskFields): string {
  const id = newEventId();
  setDoc(doc(db, `${familyPath(familyId)}/oneTimeTasks/${id}`), {
    childId,
    ...oneTimeFields(fields),
    done: false,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch(oneTimeFailed('createOneTimeTask'));
  return id;
}

export function updateOneTimeTask(familyId: string, id: string, uid: string, fields: OneTimeTaskFields) {
  updateDoc(doc(db, `${familyPath(familyId)}/oneTimeTasks/${id}`), {
    ...oneTimeFields(fields),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch(oneTimeFailed('updateOneTimeTask'));
}

/** Done on `day` (the day it was actually done), or not done again. */
export function setOneTimeTaskDone(familyId: string, id: string, uid: string, done: boolean, day: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/oneTimeTasks/${id}`), {
    done,
    doneBy: done ? uid : null,
    doneAt: done ? serverTimestamp() : null,
    doneDate: done ? day : null,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch(oneTimeFailed('setOneTimeTaskDone'));
}

/** Removed by a parent, done or not (D94). Stays in history; its reminders stop. */
export function removeOneTimeTask(familyId: string, id: string, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/oneTimeTasks/${id}`), {
    deletedAt: serverTimestamp(),
    deletedBy: uid,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch(oneTimeFailed('removeOneTimeTask'));
}

export function useParentTasks(familyId: string, assigneeUid: string | null): Live<ParentTask[]> {
  return useLiveQuery(
    assigneeUid ? `parentTasks:${familyId}:${assigneeUid}` : null,
    () => query(collection(db, `${familyPath(familyId)}/parentTasks`), where('assigneeUid', '==', assigneeUid)),
    toParentTask,
  );
}

export interface ParentTaskFields {
  title: string;
  description: string;
  dueAt: Date | null;
  /** D98: how long before the due time to remind; null = no reminder */
  reminderMinutes: ReminderMinutes | null;
}

const taskFields = (f: ParentTaskFields) => ({
  title: f.title.trim().slice(0, 80),
  description: f.description.trim().slice(0, 500) || null,
  dueAt: f.dueAt ? FirestoreTimestamp.fromDate(f.dueAt) : null,
  reminderMinutes: f.reminderMinutes,
});

export function createParentTask(familyId: string, assigneeUid: string, uid: string, fields: ParentTaskFields): string {
  const id = newEventId();
  setDoc(doc(db, `${familyPath(familyId)}/parentTasks/${id}`), {
    assigneeUid,
    ...taskFields(fields),
    done: false,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('createParentTask failed', err));
  return id;
}

export function updateParentTask(familyId: string, id: string, uid: string, fields: ParentTaskFields) {
  updateDoc(doc(db, `${familyPath(familyId)}/parentTasks/${id}`), {
    ...taskFields(fields),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('updateParentTask failed', err));
}

export function setParentTaskDone(familyId: string, id: string, uid: string, done: boolean) {
  updateDoc(doc(db, `${familyPath(familyId)}/parentTasks/${id}`), {
    done,
    doneBy: done ? uid : null,
    doneAt: done ? serverTimestamp() : null,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setParentTaskDone failed', err));
}

/**
 * The assignee's own reminder choice (D98) — allowed even on a task Mom gave them; only this field
 * changes. The server replans the push reminder.
 */
export function setParentTaskReminder(familyId: string, id: string, uid: string, reminderMinutes: ReminderMinutes | null) {
  updateDoc(doc(db, `${familyPath(familyId)}/parentTasks/${id}`), {
    reminderMinutes,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('setParentTaskReminder failed', err));
}

/** Marked deleted (kept for the record); the server cancels its push reminder. */
export function deleteParentTask(familyId: string, id: string, uid: string) {
  updateDoc(doc(db, `${familyPath(familyId)}/parentTasks/${id}`), {
    deletedAt: serverTimestamp(),
    deletedBy: uid,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }).catch((err) => console.warn('deleteParentTask failed', err));
}

// ---------- Push devices (D90) ----------

/** Saves this phone's push address for the signed-in parent (only the server reads it). */
export function saveDevice(familyId: string, uid: string, token: string, platform: 'android' | 'ios') {
  return setDoc(doc(db, `${familyPath(familyId)}/devices/${token}`), { uid, token, platform, updatedAt: serverTimestamp() });
}

export function removeDevice(familyId: string, token: string) {
  return deleteDoc(doc(db, `${familyPath(familyId)}/devices/${token}`));
}
