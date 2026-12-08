/**
 * Pure rules for behaviour reminders (called "warnings" / 😢 before, stored in `sadEvents`) and
 * the "one tablet-free day" consequence (PRODUCT_SPEC §3.4–3.6, decisions D44–D58, D83–D86).
 * No Firebase imports.
 *
 * The whole week of one child is recalculated from its reminders and consequences every time,
 * so the result never depends on how often or in which order the server runs.
 *
 * A reminder is one of:
 *   active    — counts toward three;
 *   resolved  — the child genuinely put it right (D85): it no longer counts;
 *   removed   — it was given by mistake: it never counted;
 *   cleared   — it belonged to a tablet-free day that took place (or that parents cancelled):
 *               a fresh start (D86).
 *
 * Every tablet-free day remembers its three reminders (`reminderIds`). Three active reminders
 * that don't belong to a day yet make a new day due. Resolving one of a day's reminders never
 * cancels that day; parents decide (D85). Removing one given by mistake takes another free
 * reminder of the same week in its place if there is one, and otherwise cancels a day that
 * hasn't taken place yet (D54).
 */
import { SAD_THRESHOLD } from './logic/week.js';

export interface WeekEvent {
  id: string;
  createdMs: number;
  removed: boolean;
  resolved: boolean;
  resolvedMs: number;
  /** server: the tablet-free day it belongs to */
  consequenceId: string | null;
  /** server: cleared by a completed (or parent-cancelled) day */
  cleared: boolean;
}

export type ConsequenceStatus = 'due' | 'scheduled' | 'completed' | 'cancelled';

export interface WeekConsequence {
  id: string;
  status: ConsequenceStatus;
  dueAtMs: number;
  /** null for days created before reminders were linked (claimed on the next recalculation) */
  reminderIds: string[] | null;
  /** cancelled by a parent (forgiven) rather than by the server after a mistake was removed */
  cancelledByParent: boolean;
  triggeredBy: string | null;
  resolvedCount: number;
}

/** What the tablet and the parent card read (`sadWeeks/{childId}_{weekId}`). */
export interface WeekSummary {
  /** active reminders not yet cleared */
  count: number;
  /** active reminders that don't belong to a day yet (0–2 after a recalculation) */
  open: number;
  /** most active reminders of a day of this week that is still due or scheduled */
  pendingActive: number;
  /** reminders the child resolved this week */
  resolved: number;
  lastResolvedMs: number;
  /** reminders cleared by a day that took place or was cancelled by a parent */
  cleared: number;
  /** days of this week that were not cancelled (kept for older app versions) */
  consequencesActive: number;
}

export interface EventState {
  consequenceId: string | null;
  cleared: boolean;
}

export interface WeekPlan {
  /** only reminders whose server state changes */
  events: Record<string, EventState>;
  /** only days that change */
  consequences: Record<string, { reminderIds?: string[]; resolvedCount?: number; status?: 'cancelled'; cancelledBecauseOf?: string }>;
  /** new days to create, each with its three reminders */
  creates: { id: string; reminderIds: string[] }[];
  summary: WeekSummary;
}

const byCreated = (a: WeekEvent, b: WeekEvent) => a.createdMs - b.createdMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byDue = (a: WeekConsequence, b: WeekConsequence) => a.dueAtMs - b.dueAtMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const isActive = (e: WeekEvent) => !e.removed && !e.resolved;
const isOpen = (status: ConsequenceStatus) => status === 'due' || status === 'scheduled';
/** A day that still owns its reminders: not cancelled, or cancelled by a parent (they stay cleared). */
const holds = (c: { status: ConsequenceStatus; cancelledByParent: boolean }) => c.status !== 'cancelled' || c.cancelledByParent;
const sameIds = (a: readonly string[] | null, b: readonly string[]) => a !== null && a.length === b.length && a.every((x, i) => x === b[i]);

export function planWeek(events: readonly WeekEvent[], consequences: readonly WeekConsequence[], threshold = SAD_THRESHOLD): WeekPlan {
  const sorted = [...events].sort(byCreated);
  const byId = new Map(sorted.map((e) => [e.id, e]));
  const days = [...consequences].sort(byDue).map((c) => ({ ...c, members: [] as string[], newStatus: c.status, cancelledBecauseOf: undefined as string | undefined }));
  const taken = new Set<string>();

  // 1. Each day's reminders, as stored. Older days claim the earliest free reminders up to the
  //    one that made them due.
  for (const day of days) {
    if (day.reminderIds !== null) {
      day.members = day.reminderIds.filter((id) => byId.has(id));
    } else if (day.status !== 'cancelled') {
      const trigger = day.triggeredBy ? byId.get(day.triggeredBy) : undefined;
      const limit = trigger ? trigger.createdMs : Number.POSITIVE_INFINITY;
      day.members = sorted
        .filter((e) => !taken.has(e.id) && !e.removed && e.createdMs <= limit)
        .slice(0, threshold)
        .map((e) => e.id);
    }
    if (holds(day)) day.members.forEach((id) => taken.add(id));
  }

  const free = () => sorted.filter((e) => isActive(e) && !taken.has(e.id));

  // 2. A day still to come lost a reminder that was given by mistake: replace it with a free
  //    reminder of the same week, or cancel the day if there is none (D54). Resolved reminders
  //    stay: resolving never cancels a day by itself (D85).
  for (const day of days) {
    if (!isOpen(day.status)) continue;
    const mistakes = day.members.filter((id) => byId.get(id)?.removed);
    if (mistakes.length === 0) continue;
    const spare = free();
    if (spare.length >= mistakes.length) {
      mistakes.forEach((id) => taken.delete(id));
      const replacements = spare.slice(0, mistakes.length).map((e) => e.id);
      replacements.forEach((id) => taken.add(id));
      day.members = [...day.members.filter((id) => !mistakes.includes(id)), ...replacements];
    } else {
      day.newStatus = 'cancelled';
      day.cancelledBecauseOf = mistakes[0];
      day.members.forEach((id) => taken.delete(id));
    }
  }

  // 3. Every three free active reminders make a new day due.
  const creates: { id: string; reminderIds: string[] }[] = [];
  const usedIds = new Set(days.map((d) => d.id));
  let pool = free();
  while (pool.length >= threshold) {
    const group = pool.slice(0, threshold).map((e) => e.id);
    pool = pool.slice(threshold);
    let id = group[group.length - 1];
    for (let n = 2; usedIds.has(id); n++) id = `${group[group.length - 1]}-${n}`;
    usedIds.add(id);
    group.forEach((g) => taken.add(g));
    creates.push({ id, reminderIds: group });
  }

  // 4. Where each reminder belongs now.
  const owner = new Map<string, { id: string; clears: boolean }>();
  for (const day of days) {
    const status = day.newStatus;
    if (!holds({ status, cancelledByParent: day.cancelledByParent })) continue;
    const clears = status === 'completed' || status === 'cancelled';
    day.members.forEach((id) => owner.set(id, { id: day.id, clears }));
  }
  creates.forEach((c) => c.reminderIds.forEach((id) => owner.set(id, { id: c.id, clears: false })));

  const eventChanges: Record<string, EventState> = {};
  for (const e of sorted) {
    const o = owner.get(e.id);
    const next: EventState = { consequenceId: o?.id ?? null, cleared: o?.clears ?? false };
    if (next.consequenceId !== e.consequenceId || next.cleared !== e.cleared) eventChanges[e.id] = next;
  }

  const resolvedIn = (ids: readonly string[]) => ids.filter((id) => byId.get(id)?.resolved && !byId.get(id)?.removed).length;
  const consequenceChanges: WeekPlan['consequences'] = {};
  for (const day of days) {
    const change: WeekPlan['consequences'][string] = {};
    if (!sameIds(day.reminderIds, day.members)) change.reminderIds = day.members;
    const resolvedCount = resolvedIn(day.members);
    if (resolvedCount !== day.resolvedCount) change.resolvedCount = resolvedCount;
    if (day.newStatus !== day.status) {
      change.status = 'cancelled';
      change.cancelledBecauseOf = day.cancelledBecauseOf;
    }
    if (Object.keys(change).length > 0) consequenceChanges[day.id] = change;
  }

  const activeOf = (ids: readonly string[]) => ids.filter((id) => {
    const e = byId.get(id);
    return e !== undefined && isActive(e);
  }).length;
  const pendingActive = Math.max(
    0,
    ...days.filter((d) => isOpen(d.newStatus)).map((d) => activeOf(d.members)),
    ...creates.map((c) => activeOf(c.reminderIds)),
  );
  const summary: WeekSummary = {
    count: sorted.filter((e) => isActive(e) && !owner.get(e.id)?.clears).length,
    open: pool.length,
    pendingActive,
    resolved: sorted.filter((e) => e.resolved && !e.removed).length,
    lastResolvedMs: Math.max(0, ...sorted.filter((e) => e.resolved && !e.removed).map((e) => e.resolvedMs)),
    cleared: sorted.filter((e) => !e.removed && owner.get(e.id)?.clears).length,
    consequencesActive: days.filter((d) => d.newStatus !== 'cancelled').length + creates.length,
  };

  return { events: eventChanges, consequences: consequenceChanges, creates, summary };
}
