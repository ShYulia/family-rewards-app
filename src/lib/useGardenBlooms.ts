import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { bloomFrom, earnedFlowers } from './garden';

const seenKey = (childId: string) => `garden-seen:${childId}`;

/**
 * Decides which flowers play their bloom animation on this tablet: only hearts that arrived
 * since the garden was last shown (remembered per device, like the celebration). Returns null
 * until the stored value has been read, so the garden is drawn only once it knows.
 */
export function useGardenBlooms(childId: string, heartProgress: number, loaded: boolean): number | null {
  const [from, setFrom] = useState<number | null>(null);
  const lastShown = useRef<number | null>(null);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    (async () => {
      let seen = lastShown.current;
      if (seen === null) {
        try {
          const raw = await AsyncStorage.getItem(seenKey(childId));
          const parsed = raw === null ? NaN : Number(raw);
          seen = Number.isFinite(parsed) ? parsed : null;
        } catch {
          seen = null;
        }
      }
      if (cancelled) return;
      setFrom(bloomFrom(seen, heartProgress));
      lastShown.current = earnedFlowers(heartProgress);
      AsyncStorage.setItem(seenKey(childId), String(lastShown.current)).catch(() => {
        // Not critical: at worst a flower blooms again next time.
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [childId, heartProgress, loaded]);

  return from;
}
