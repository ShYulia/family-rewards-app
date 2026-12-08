import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { applyHeart } from './applyHeart.js';
import { applyMoneyEntry } from './applyMoneyEntry.js';
import { applyPayout } from './applyPayout.js';
import { applyConsequence, applySadEvent } from './applySadEvent.js';
import { runFridayPayouts } from './fridayPayouts.js';

initializeApp();

// Close to Israel, and kept tiny: one family never needs more than a couple of instances.
setGlobalOptions({ region: 'europe-west1', maxInstances: 2, memory: '256MiB' });

/**
 * Every trigger re-reads its document inside a transaction and records server markers, so
 * retries (enabled) and repeated deliveries never apply anything twice.
 */

/** Hearts → heart progress, lifetime total, automatic family choice at 20. */
export const onHeartWritten = onDocumentWritten(
  { document: 'families/{familyId}/hearts/{heartId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, heartId } = event.params;
    const result = await applyHeart(getFirestore(), familyId, heartId);
    if (result !== 'noop') logger.info('heart processed', { familyId, heartId, result });
  },
);

/** Behaviour reminders (stored as sadEvents) → the week's count and tablet-free days (D83–D86). */
export const onSadEventWritten = onDocumentWritten(
  { document: 'families/{familyId}/sadEvents/{eventId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, eventId } = event.params;
    const result = await applySadEvent(getFirestore(), familyId, eventId);
    if (result !== 'noop') logger.info('reminder processed', { familyId, eventId, result });
  },
);

/** A tablet-free day completed or cancelled by a parent → its reminders are cleared (fresh start, D86). */
export const onConsequenceWritten = onDocumentWritten(
  { document: 'families/{familyId}/consequences/{consequenceId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, consequenceId } = event.params;
    const result = await applyConsequence(getFirestore(), familyId, consequenceId);
    if (result !== 'noop') logger.info('consequence processed', { familyId, consequenceId, result });
  },
);

/** Purchases, bonuses and corrections → wallet balance (never below zero). */
export const onMoneyEntryWritten = onDocumentWritten(
  { document: 'families/{familyId}/moneyEntries/{entryId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, entryId } = event.params;
    const result = await applyMoneyEntry(getFirestore(), familyId, entryId);
    if (result !== 'noop') logger.info('money entry processed', { familyId, entryId, result });
  },
);

/** A weekly-pay request (Friday job or a parent's fallback) → calculated payment, credited once, period locked. */
export const onPayoutWritten = onDocumentWritten(
  { document: 'families/{familyId}/weeklyPayouts/{payoutId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, payoutId } = event.params;
    const result = await applyPayout(getFirestore(), familyId, payoutId);
    if (result !== 'noop') logger.info('weekly payout processed', { familyId, payoutId, result });
  },
);

/**
 * Every Friday at 06:00 Israel time: pays each child's Sunday–Thursday earnings (4 ₪ per
 * completed or excused day) into her balance. Idempotent, so retries and manual runs are safe.
 */
export const fridayPayouts = onSchedule(
  { schedule: '0 6 * * 5', timeZone: 'Asia/Jerusalem', retryCount: 3 },
  async () => {
    const results = await runFridayPayouts(getFirestore());
    const done = results.filter((r) => r.result !== 'noop' && r.result !== 'already-locked');
    logger.info('friday payouts', { processed: done.length, results: done });
  },
);
