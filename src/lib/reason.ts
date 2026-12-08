/** Longest reason, note or description a parent can type (the rules allow the same). */
export const MAX_TEXT = 280;

/**
 * A reminder's reason (D87): required. Returns the trimmed text, or null when nothing real was
 * typed (empty or only spaces / line breaks). The security rules reject the same cases.
 */
export function cleanReason(text: string | null | undefined): string | null {
  const trimmed = (text ?? '').trim().slice(0, MAX_TEXT).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Quick picks shown under "סיבת התזכורת". Tapping one fills the field; it can still be edited. */
export const REASON_SUGGESTIONS = ['זרקה חפצים', 'דיברה בצורה לא מכבדת', 'הרביצה לאחותה', 'לא הקשיבה לאחר מספר בקשות'] as const;
