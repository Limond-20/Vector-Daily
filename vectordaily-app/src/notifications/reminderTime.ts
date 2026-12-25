export interface ParsedReminderTime {
  hour: number;
  minute: number;
  formatted: string;
}

/**
 * Validates and parses a 24-hour `HH:MM` time string.
 */
export function parseReminderTime(hhmm: string): ParsedReminderTime | null {
  const trimmed = hhmm.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return {
    hour,
    minute,
    formatted: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}
