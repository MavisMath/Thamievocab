export interface SrsRecord {
  level: number;
  nextReviewAt: string; // YYYY-MM-DD
  lastReviewedAt: string; // YYYY-MM-DD
}

export type SrsMap = Record<string, SrsRecord>;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

/**
 * SRS progression:
 * - Level 0 -> Level 1: next review in 1 day
 * - Level 1 -> Level 2: next review in 3 days
 * - Level 2+ -> Level 3+: next review in 7 days
 */
export function advanceSrsRecord(
  existing: SrsRecord | undefined,
  todayKey: string = getLocalDateKey()
): SrsRecord {
  const nextLevel = existing ? existing.level + 1 : 1;
  const intervalDays = nextLevel === 1 ? 1 : nextLevel === 2 ? 3 : 7;

  return {
    level: nextLevel,
    lastReviewedAt: todayKey,
    nextReviewAt: addDaysToDateKey(todayKey, intervalDays),
  };
}

export function isWordDue(
  record: SrsRecord | undefined,
  todayKey: string
): boolean {
  if (!record || !todayKey) return false;
  return record.nextReviewAt <= todayKey;
}
