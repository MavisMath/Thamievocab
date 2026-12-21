export const SRS_INTERVALS_MS = [
  1 * 3600 * 1000, // Mốc 1: 1 giờ
  3 * 3600 * 1000, // Mốc 2: 3 giờ
  5 * 3600 * 1000, // Mốc 3: 5 giờ
  7 * 3600 * 1000, // Mốc 4: 7 giờ
  16 * 3600 * 1000, // Mốc 5: 16 giờ
  24 * 3600 * 1000, // Mốc 6: 1 ngày
  3 * 86400 * 1000, // Mốc 7: 3 ngày
  7 * 86400 * 1000, // Mốc 8: 7 ngày
  21 * 86400 * 1000, // Mốc 9: 21 ngày
  30 * 86400 * 1000, // Mốc 10: 1 tháng
  90 * 86400 * 1000, // Mốc 11: 3 tháng
  180 * 86400 * 1000, // Mốc 12: 6 tháng
  365 * 86400 * 1000, // Mốc 13: 1 năm
  1095 * 86400 * 1000, // Mốc 14: 3 năm
] as const;

export const SRS_MAX_STAGE = SRS_INTERVALS_MS.length; // 14

export interface SrsRecord {
  stage: number; // 1..14
  nextReviewAt: number; // timestamp in ms
  lastReviewedAt: number; // timestamp in ms
}

export type SrsMap = Record<string, SrsRecord>;

export function normalizeSrsMap(raw: unknown): SrsMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: SrsMap = {};

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== "object") continue;
    const obj = val as Record<string, unknown>;

    // Handle both new { stage, nextReviewAt: number } and legacy { level, nextReviewAt: "YYYY-MM-DD" }
    const rawStage =
      typeof obj.stage === "number"
        ? obj.stage
        : typeof obj.level === "number"
        ? obj.level
        : 1;
    const stage = Math.max(1, Math.min(SRS_MAX_STAGE, Math.round(rawStage)));

    let nextReviewAt = 0;
    if (typeof obj.nextReviewAt === "number") {
      nextReviewAt = obj.nextReviewAt;
    } else if (typeof obj.nextReviewAt === "string") {
      const parsed = Date.parse(obj.nextReviewAt);
      nextReviewAt = Number.isNaN(parsed) ? 0 : parsed;
    }

    let lastReviewedAt = 0;
    if (typeof obj.lastReviewedAt === "number") {
      lastReviewedAt = obj.lastReviewedAt;
    } else if (typeof obj.lastReviewedAt === "string") {
      const parsed = Date.parse(obj.lastReviewedAt);
      lastReviewedAt = Number.isNaN(parsed) ? 0 : parsed;
    }

    result[key] = { stage, nextReviewAt, lastReviewedAt };
  }

  return result;
}

/** Học mới xong 5 bước -> vào Mốc 1 (hẹn ôn lại sau 1 giờ) */
export function completeNewWordSrs(nowMs: number = Date.now()): SrsRecord {
  return {
    stage: 1,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + SRS_INTERVALS_MS[0],
  };
}

/**
 * Ôn tập đến hạn:
 * - Đúng -> tăng lên mốc tiếp theo (stage + 1, tối đa 14) và cộng khoảng thời gian tương ứng.
 * - Sai -> lùi về Mốc 1 (1 giờ sau ôn lại) để củng cố.
 */
export function applyReviewResultSrs(
  existing: SrsRecord | undefined,
  passed: boolean,
  nowMs: number = Date.now()
): SrsRecord {
  if (!passed) {
    return {
      stage: 1,
      lastReviewedAt: nowMs,
      nextReviewAt: nowMs + SRS_INTERVALS_MS[0],
    };
  }

  const currentStage = existing?.stage ?? 0;
  const nextStage = Math.max(1, Math.min(SRS_MAX_STAGE, currentStage + 1));
  const interval = SRS_INTERVALS_MS[nextStage - 1];

  return {
    stage: nextStage,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + interval,
  };
}

export function isWordDueAt(
  record: SrsRecord | undefined,
  nowMs: number
): boolean {
  if (!record || nowMs <= 0) return false;
  return nowMs >= record.nextReviewAt;
}

export function formatShortRemaining(remainingMs: number): string {
  if (remainingMs <= 0) return "Đến hạn ôn!";
  const totalMinutes = Math.ceil(remainingMs / 60000);
  if (totalMinutes < 60) return `Ôn sau ${totalMinutes}p`;
  const totalHours = Math.round(remainingMs / 3600000);
  if (totalHours < 24) return `Ôn sau ${totalHours}h`;
  const totalDays = Math.round(remainingMs / 86400000);
  if (totalDays < 30) return `Ôn sau ${totalDays} ngày`;
  const totalMonths = Math.round(totalDays / 30);
  if (totalMonths < 12) return `Ôn sau ${totalMonths} tháng`;
  const totalYears = Math.round(totalDays / 365);
  return `Ôn sau ${totalYears} năm`;
}

export function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return "00:00:00";
  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const hh = String(hours).padStart(2, "0");
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}
