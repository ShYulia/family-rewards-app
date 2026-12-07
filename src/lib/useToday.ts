import { useEffect, useState } from 'react';
import { israelDate } from './dates';

/**
 * Today's Israel date, which changes at midnight even if the screen stays open (a tablet left on
 * overnight still starts the new day, and on Sunday the new warning week).
 */
export function useToday(): string {
  const [today, setToday] = useState(israelDate);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = israelDate();
      setToday((prev) => (prev === now ? prev : now));
    }, 30_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
