import { describe, expect, it } from 'vitest';
import {
  checkDelivery,
  LEAD_MS,
  LEASE_MS,
  MAX_DELAY_MS,
  notifyId,
  planReminder,
  reminderText,
  type NotifyState,
  type TaskForReminder,
} from '../../src/parentTaskLogic.js';

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 8, 10, 0);
const task = (extra: Partial<TaskForReminder> = {}): TaskForReminder => ({ open: true, dueMs: NOW + 120 * MIN, updatedMs: NOW - MIN, ...extra });
const planned = (extra: Partial<NotifyState> = {}): NotifyState => ({
  id: 'n1',
  dueMs: NOW + 120 * MIN,
  sendAtMs: NOW + 90 * MIN,
  relay: false,
  sentAtMs: null,
  claimedAtMs: null,
  attempts: 0,
  ...extra,
});

describe('planReminder — when to notify (D89)', () => {
  it('a task with a due time: one notification 30 minutes before', () => {
    const plan = planReminder('f', 't', task(), null, NOW);
    expect(plan).toMatchObject({ action: 'schedule', next: { dueMs: NOW + 120 * MIN, sendAtMs: NOW + 90 * MIN, relay: false }, cancelId: null });
  });

  it('no due time, done or deleted: nothing (and a planned one is cancelled)', () => {
    expect(planReminder('f', 't', task({ dueMs: null }), null, NOW)).toEqual({ action: 'none' });
    expect(planReminder('f', 't', task({ open: false }), null, NOW)).toEqual({ action: 'none' });
    expect(planReminder('f', 't', task({ open: false }), planned(), NOW)).toEqual({ action: 'cancel', cancelId: 'n1' });
    expect(planReminder('f', 't', task({ dueMs: null }), planned(), NOW)).toEqual({ action: 'cancel', cancelId: 'n1' });
  });

  it('less than 30 minutes left: send right away; due time already passed: nothing', () => {
    const plan = planReminder('f', 't', task({ dueMs: NOW + 12 * MIN }), null, NOW);
    expect(plan).toMatchObject({ action: 'schedule', next: { sendAtMs: NOW - 18 * MIN } });
    expect(planReminder('f', 't', task({ dueMs: NOW - MIN }), null, NOW)).toEqual({ action: 'none' });
  });

  it('an unchanged due time plans nothing new (title edits, trigger re-runs, server writes)', () => {
    expect(planReminder('f', 't', task(), planned(), NOW)).toEqual({ action: 'none' });
    expect(planReminder('f', 't', task(), planned({ sentAtMs: NOW }), NOW)).toEqual({ action: 'none' });
  });

  it('a new due time replaces the planned notification and cancels the old one', () => {
    const plan = planReminder('f', 't', task({ dueMs: NOW + 240 * MIN, updatedMs: NOW }), planned(), NOW);
    expect(plan).toMatchObject({ action: 'schedule', next: { sendAtMs: NOW + 210 * MIN }, cancelId: 'n1' });
  });

  it('a sent notification is not cancelled or re-sent when the task is done; reopening before the time sends nothing new', () => {
    expect(planReminder('f', 't', task({ open: false }), planned({ sentAtMs: NOW }), NOW)).toEqual({ action: 'none' });
    expect(planReminder('f', 't', task(), planned({ sentAtMs: NOW }), NOW)).toEqual({ action: 'none' });
  });

  it('the same inputs plan the same id (a trigger that runs twice); any change gives a new id', () => {
    const a = planReminder('f', 't', task(), null, NOW);
    const b = planReminder('f', 't', task(), null, NOW + 20_000);
    const c = planReminder('f', 't', task({ updatedMs: NOW }), null, NOW);
    if (a.action !== 'schedule' || b.action !== 'schedule' || c.action !== 'schedule') throw new Error('expected schedules');
    expect(a.next.id).toBe(b.next.id);
    expect(c.next.id).not.toBe(a.next.id);
    // Due time changed and changed back: still a fresh id (Cloud Tasks refuses a recently used one).
    expect(notifyId('f', 't', 1, 2, 3)).not.toBe(notifyId('f', 't', 4, 2, 3));
    expect(a.next.id).toMatch(/^[0-9a-f]{40}$/);
  });

  it('more than ~29 days ahead: a relay at a fixed step, then the real notification', () => {
    const far = NOW + 70 * 24 * 60 * MIN;
    const plan = planReminder('f', 't', task({ dueMs: far }), null, NOW);
    if (plan.action !== 'schedule') throw new Error('expected a schedule');
    expect(plan.next.relay).toBe(true);
    expect(plan.next.sendAtMs - NOW).toBeLessThanOrEqual(MAX_DELAY_MS);
    expect(plan.next.sendAtMs).toBeGreaterThan(NOW);
    // Exactly on a step (70 days = more than two steps): the relay still moves forward.
    const onStep = planReminder('f', 't', task({ dueMs: NOW + 2 * MAX_DELAY_MS + LEAD_MS }), null, NOW);
    if (onStep.action !== 'schedule') throw new Error('expected a schedule');
    expect(onStep.next.sendAtMs).toBe(NOW + MAX_DELAY_MS);
    // Not time yet: nothing new.
    expect(planReminder('f', 't', task({ dueMs: far }), plan.next, NOW + MIN)).toEqual({ action: 'none' });
    // The relay fires: plan again (another relay or the real one).
    const later = planReminder('f', 't', task({ dueMs: far }), plan.next, plan.next.sendAtMs);
    if (later.action !== 'schedule') throw new Error('expected a schedule');
    expect(later.next.id).not.toBe(plan.next.id);
    // Close enough now: the real notification.
    const near = planReminder('f', 't', task({ dueMs: far }), { ...plan.next, sendAtMs: far - LEAD_MS - 10 * 24 * 60 * MIN }, far - LEAD_MS - 10 * 24 * 60 * MIN);
    expect(near).toMatchObject({ action: 'schedule', next: { relay: false, sendAtMs: far - LEAD_MS } });
  });
});

describe('checkDelivery — may this Cloud Task send now? (D90)', () => {
  it('sends only the valid, unsent notification of an open task before its due time', () => {
    expect(checkDelivery(task(), planned(), 'n1', NOW + 90 * MIN)).toEqual({ ok: true });
    expect(checkDelivery(null, null, 'n1', NOW)).toEqual({ ok: false, reason: 'missing' });
    expect(checkDelivery(task(), planned(), 'old', NOW)).toEqual({ ok: false, reason: 'stale' });
    expect(checkDelivery(task(), null, 'n1', NOW)).toEqual({ ok: false, reason: 'stale' });
    expect(checkDelivery(task({ open: false }), planned(), 'n1', NOW)).toEqual({ ok: false, reason: 'closed' });
    expect(checkDelivery(task(), planned({ sentAtMs: NOW }), 'n1', NOW)).toEqual({ ok: false, reason: 'already-sent' });
    expect(checkDelivery(task({ dueMs: NOW + 99 * MIN }), planned(), 'n1', NOW)).toEqual({ ok: false, reason: 'stale' });
    expect(checkDelivery(task(), planned(), 'n1', NOW + 120 * MIN)).toEqual({ ok: false, reason: 'too-late' });
    expect(checkDelivery(task(), planned({ relay: true }), 'n1', NOW)).toEqual({ ok: false, reason: 'relay' });
  });

  it('a fresh claim by another attempt: retry later (never drop); an expired claim: take over', () => {
    const t = NOW + 90 * MIN;
    expect(checkDelivery(task(), planned({ claimedAtMs: t - 10_000 }), 'n1', t)).toEqual({ ok: false, reason: 'busy' });
    expect(checkDelivery(task(), planned({ claimedAtMs: t - LEASE_MS + 1 }), 'n1', t)).toEqual({ ok: false, reason: 'busy' });
    expect(checkDelivery(task(), planned({ claimedAtMs: t - LEASE_MS }), 'n1', t)).toEqual({ ok: true });
  });
});

describe('reminderText', () => {
  it('says the real remaining time', () => {
    const due = NOW + 30 * MIN;
    expect(reminderText('לאסוף את הילדות', due, NOW)).toEqual({ title: 'תזכורת', body: 'תזכורת: בעוד 30 דקות — לאסוף את הילדות' });
    expect(reminderText('לאסוף את הילדות', due, due - 12 * MIN).body).toBe('תזכורת: בעוד 12 דקות — לאסוף את הילדות');
    expect(reminderText('x', due, due - 20_000).body).toBe('תזכורת: בעוד דקה — x');
  });
});
