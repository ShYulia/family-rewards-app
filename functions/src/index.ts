import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { applyHeart } from './applyHeart.js';

initializeApp();

// Close to Israel, and kept tiny: one family never needs more than a couple of instances.
setGlobalOptions({ region: 'europe-west1', maxInstances: 2, memory: '256MiB' });

/**
 * Whenever a heart is created or removed, update the child's summary (progress, lifetime
 * total, earned family choices). Retries are enabled; applyHeart is idempotent.
 */
export const onHeartWritten = onDocumentWritten(
  { document: 'families/{familyId}/hearts/{heartId}', retry: true },
  async (event) => {
    if (!event.data?.after.exists) return;
    const { familyId, heartId } = event.params;
    const result = await applyHeart(getFirestore(), familyId, heartId);
    if (result !== 'noop') logger.info('heart processed', { familyId, heartId, result });
  },
);
