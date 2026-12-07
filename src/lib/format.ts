import { weekdayOf } from '@shared/week';
import { t, WEEKDAY_LONG } from '@/i18n';
import { daysBetween, israelDate, israelTime, shortDate } from './dates';

/** "יום שלישי 09.12". */
export function dayLabel(localDate: string): string {
  return t('dayLabel', { weekday: WEEKDAY_LONG[weekdayOf(localDate)], date: shortDate(localDate) });
}

/** "עכשיו", "לפני 5 דק׳", "לפני 3 שע׳", "אתמול", "07.11". */
export function relativeTime(date: Date | null, now: Date = new Date()): string {
  if (!date) return t('justNow');
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return t('justNow');
  if (minutes < 60) return t('minutesAgo', { n: minutes });
  const days = daysBetween(israelDate(date), israelDate(now));
  if (days === 0) return t('hoursAgo', { n: Math.floor(minutes / 60) });
  if (days === 1) return t('yesterday');
  return shortDate(israelDate(date));
}

/** "היום · 19:32", "אתמול · 08:10", "07.11 · 12:00". */
export function dayAndTime(localDate: string, date: Date | null, now: Date = new Date()): string {
  const days = daysBetween(localDate, israelDate(now));
  const day = days === 0 ? t('today') : days === 1 ? t('yesterday') : shortDate(localDate);
  return date ? `${day} · ${israelTime(date)}` : day;
}
