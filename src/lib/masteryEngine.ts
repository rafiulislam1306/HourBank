import type { MasteryBank, TimeSession } from '../types/cadence';
import { formatHours } from './timerEngine';

export interface SprintSegment {
  index: number; // 1-based sprint number
  targetMinutes: number;
  filledMinutes: number;
  fillRatio: number; // 0..1
  completed: boolean;
}

export interface SmallAreaFraming {
  mode: 'earned' | 'remaining' | 'completed';
  heroValue: string;
  heroLabel: string;
  fullText: string;
  progressPercent: number;
}

export interface BankMetrics {
  bankId: string;
  totalMinutes: number;
  stretchMinutes: number;
  passiveMinutes: number;
  stretchRatioPercent: number; // 0..100
  sessionCount: number;
  progressRatio: number; // 0..inf
  smallArea: SmallAreaFraming;
  sprints: SprintSegment[];
  completedSprints: number;
  estimatedFinishDate: Date | null;
  rollingDailyMinutes: number;
  lastWorkedAt: number | null;
}

export interface BounceBackStats {
  activeDaysCount: number;
  bounceBackCount: number; // Returns after >= 3 calendar day gap
  averageRecoveryDays: number | null;
  medianRecoveryDays: number | null;
  daysSinceLastSession: number | null;
  totalGapsCount: number;
}

export interface MilestoneEvent {
  id: string;
  bankId: string;
  bankName: string;
  bankColor: string;
  sprintNumber: number;
  milestoneHours: number;
  completedAt: number;
  isFullBankComplete: boolean;
}

/**
 * Local calendar day key YYYY-MM-DD (never UTC-shifted).
 */
export function toLocalDateKey(epochMs: number): string {
  const d = new Date(epochMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converts a local YYYY-MM-DD key into an integer day ordinal for exact gap math.
 */
export function dateKeyToDayOrdinal(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Behavioral Principle #2: Small-Area Progress Framing.
 * Counts UP below 50% ("14.5h banked") and flips to COUNTDOWN at >= 50% ("38.5h remaining").
 */
export function computeSmallAreaFraming(
  totalLoggedMinutes: number,
  targetTotalMinutes: number,
): SmallAreaFraming {
  const safeTarget = Math.max(1, targetTotalMinutes);
  const safeLogged = Math.max(0, totalLoggedMinutes);
  const ratio = safeLogged / safeTarget;
  const progressPercent = Math.min(100, Math.round((safeLogged * 100) / safeTarget));

  if (safeLogged >= safeTarget) {
    const val = formatHours(safeLogged);
    return {
      mode: 'completed',
      heroValue: val,
      heroLabel: 'bank complete',
      fullText: `${val} banked · Complete`,
      progressPercent: 100,
    };
  }

  if (ratio < 0.5) {
    const val = formatHours(safeLogged);
    return {
      mode: 'earned',
      heroValue: val,
      heroLabel: 'banked',
      fullText: `${val} banked`,
      progressPercent,
    };
  }

  const remaining = Math.max(0, safeTarget - safeLogged);
  const val = formatHours(remaining);
  return {
    mode: 'remaining',
    heroValue: val,
    heroLabel: 'remaining',
    fullText: `${val} remaining`,
    progressPercent,
  };
}

/**
 * Breaks a Mastery Bank into N sprints (default 20h blocks).
 */
export function computeSprintSegments(
  totalLoggedMinutes: number,
  targetTotalMinutes: number,
  sprintSizeMinutes: number,
): SprintSegment[] {
  const safeTarget = Math.max(60, targetTotalMinutes);
  const safeSprint = Math.max(60, Math.min(safeTarget, sprintSizeMinutes));
  const segments: SprintSegment[] = [];

  let remainingTarget = safeTarget;
  let remainingLogged = Math.max(0, totalLoggedMinutes);
  let index = 1;

  while (remainingTarget > 0) {
    const segmentTarget = Math.min(safeSprint, remainingTarget);
    const filled = Math.min(segmentTarget, remainingLogged);
    const fillRatio = segmentTarget > 0 ? filled / segmentTarget : 0;
    segments.push({
      index,
      targetMinutes: segmentTarget,
      filledMinutes: filled,
      fillRatio,
      completed: filled >= segmentTarget - 0.001,
    });
    remainingTarget -= segmentTarget;
    remainingLogged = Math.max(0, remainingLogged - segmentTarget);
    index += 1;
  }

  return segments;
}

/**
 * Rolling 30-day pace estimated finish date.
 * Returns null gracefully if inactive in last 30 days or already completed.
 */
export function computeEstimatedFinishDate(
  bankSessions: TimeSession[],
  remainingMinutes: number,
  nowMs: number,
): { estimatedFinishDate: Date | null; rollingDailyMinutes: number } {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const windowStart = nowMs - thirtyDaysMs;
  const recentSeconds = bankSessions
    .filter((s) => s.endedAt >= windowStart && s.startedAt <= nowMs)
    .reduce((sum, s) => sum + s.durationSeconds, 0);

  const rollingDailyMinutes = recentSeconds / 60 / 30;
  if (remainingMinutes <= 0 || rollingDailyMinutes <= 0) {
    return { estimatedFinishDate: null, rollingDailyMinutes };
  }

  const daysRemaining = Math.ceil(remainingMinutes / rollingDailyMinutes);
  // Cap absurd multi-decade projections gracefully
  if (daysRemaining > 3650) {
    return { estimatedFinishDate: null, rollingDailyMinutes };
  }
  const finishMs = nowMs + daysRemaining * 24 * 60 * 60 * 1000;
  return {
    estimatedFinishDate: new Date(finishMs),
    rollingDailyMinutes,
  };
}

export function computeBankMetrics(
  bank: MasteryBank,
  allSessions: TimeSession[],
  nowMs: number,
): BankMetrics {
  const bankSessions = allSessions.filter((s) => s.projectId === bank.id);
  let totalSeconds = 0;
  let stretchSeconds = 0;
  let passiveSeconds = 0;
  let lastWorkedAt: number | null = null;

  for (const s of bankSessions) {
    totalSeconds += s.durationSeconds;
    if (s.quality === 'stretch') stretchSeconds += s.durationSeconds;
    else passiveSeconds += s.durationSeconds;
    if (lastWorkedAt === null || s.endedAt > lastWorkedAt) {
      lastWorkedAt = s.endedAt;
    }
  }

  const totalMinutes = totalSeconds / 60;
  const stretchMinutes = stretchSeconds / 60;
  const passiveMinutes = passiveSeconds / 60;
  const stretchRatioPercent =
    totalSeconds > 0 ? Math.round((stretchSeconds / totalSeconds) * 100) : 0;

  const smallArea = computeSmallAreaFraming(totalMinutes, bank.targetTotalMinutes);
  const sprints = computeSprintSegments(
    totalMinutes,
    bank.targetTotalMinutes,
    bank.sprintSizeMinutes,
  );
  const completedSprints = sprints.filter((sp) => sp.completed).length;
  const remainingMinutes = Math.max(0, bank.targetTotalMinutes - totalMinutes);
  const { estimatedFinishDate, rollingDailyMinutes } = computeEstimatedFinishDate(
    bankSessions,
    remainingMinutes,
    nowMs,
  );

  return {
    bankId: bank.id,
    totalMinutes,
    stretchMinutes,
    passiveMinutes,
    stretchRatioPercent,
    sessionCount: bankSessions.length,
    progressRatio: totalMinutes / Math.max(1, bank.targetTotalMinutes),
    smallArea,
    sprints,
    completedSprints,
    estimatedFinishDate,
    rollingDailyMinutes,
    lastWorkedAt,
  };
}

/**
 * Behavioral Principle #5: Recovery Speed Over Streaks.
 * Measures gaps between consecutive active calendar days and counts Bounce-Backs (gap >= 3 days).
 */
export function computeBounceBackStats(
  sessions: TimeSession[],
  nowMs: number,
): BounceBackStats {
  if (sessions.length === 0) {
    return {
      activeDaysCount: 0,
      bounceBackCount: 0,
      averageRecoveryDays: null,
      medianRecoveryDays: null,
      daysSinceLastSession: null,
      totalGapsCount: 0,
    };
  }

  const uniqueKeys = Array.from(new Set(sessions.map((s) => toLocalDateKey(s.startedAt))));
  const ordinals = uniqueKeys.map(dateKeyToDayOrdinal).sort((a, b) => a - b);

  const gaps: number[] = [];
  let bounceBackCount = 0;

  for (let i = 1; i < ordinals.length; i += 1) {
    const diffDays = ordinals[i] - ordinals[i - 1];
    // Gap between active days (e.g., Mon -> Tue = 1 day elapsed; Mon -> Thu = 3 days elapsed -> Bounce-Back!)
    gaps.push(diffDays);
    if (diffDays >= 3) {
      bounceBackCount += 1;
    }
  }

  const averageRecoveryDays =
    gaps.length > 0
      ? Math.round((gaps.reduce((sum, g) => sum + g, 0) / gaps.length) * 10) / 10
      : null;

  let medianRecoveryDays: number | null = null;
  if (gaps.length > 0) {
    const sorted = [...gaps].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianRecoveryDays =
      sorted.length % 2 === 1
        ? sorted[mid]
        : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
  }

  const todayOrdinal = dateKeyToDayOrdinal(toLocalDateKey(nowMs));
  const lastOrdinal = ordinals[ordinals.length - 1];
  const daysSinceLastSession = Math.max(0, todayOrdinal - lastOrdinal);

  return {
    activeDaysCount: ordinals.length,
    bounceBackCount,
    averageRecoveryDays,
    medianRecoveryDays,
    daysSinceLastSession,
    totalGapsCount: gaps.length,
  };
}

/**
 * Chronological ledger of every milestone sprint completed across all Mastery Banks.
 */
export function computeMilestoneLedger(
  banks: MasteryBank[],
  sessions: TimeSession[],
): MilestoneEvent[] {
  const events: MilestoneEvent[] = [];

  for (const bank of banks) {
    const bankSessions = sessions
      .filter((s) => s.projectId === bank.id)
      .sort((a, b) => a.endedAt - b.endedAt);

    if (bankSessions.length === 0) continue;

    const safeTarget = Math.max(60, bank.targetTotalMinutes);
    const safeSprint = Math.max(60, Math.min(safeTarget, bank.sprintSizeMinutes));
    const thresholds: number[] = [];
    let cursor = safeSprint;
    while (cursor < safeTarget) {
      thresholds.push(cursor);
      cursor += safeSprint;
    }
    thresholds.push(safeTarget);

    let cumulativeMinutes = 0;
    let thresholdIdx = 0;

    for (const sess of bankSessions) {
      cumulativeMinutes += sess.durationSeconds / 60;
      while (
        thresholdIdx < thresholds.length &&
        cumulativeMinutes >= thresholds[thresholdIdx] - 0.001
      ) {
        const milestoneMinutes = thresholds[thresholdIdx];
        const isFull = thresholdIdx === thresholds.length - 1;
        events.push({
          id: `${bank.id}_m_${thresholdIdx + 1}`,
          bankId: bank.id,
          bankName: bank.name,
          bankColor: bank.color,
          sprintNumber: thresholdIdx + 1,
          milestoneHours: Math.round((milestoneMinutes / 60) * 10) / 10,
          completedAt: sess.endedAt,
          isFullBankComplete: isFull,
        });
        thresholdIdx += 1;
      }
    }
  }

  return events.sort((a, b) => b.completedAt - a.completedAt);
}
