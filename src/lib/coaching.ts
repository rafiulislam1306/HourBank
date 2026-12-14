import type { MasteryBank, TimeSession } from '../types/cadence';
import {
  computeBankMetrics,
  computeBounceBackStats,
  computeWeeklyRhythm,
  toLocalDateKey,
  type BankMetrics,
} from './masteryEngine';
import { formatHours } from './timerEngine';

/**
 * One evidence-based, guilt-free "next move" recommendation.
 *
 * Deterministic rules over the user's own data — no model, no fake AI
 * claims. Priority order is deliberate:
 *   1. Comeback   — returning after a gap is the highest-leverage moment;
 *                   a starter on the most recently worked bank.
 *   2. Close sprint — a bank within two starters of its next milestone.
 *   3. Neglected  — an active bank untouched for a week or more.
 *   4. Weekly gap — rhythm target still reachable and today is open.
 *   5. First step — an active bank that has never been started.
 * Returns null when the data does not support a suggestion, when every
 * bank is complete/archived, or when today is already banked and the
 * weekly rhythm is met (rest is a valid, guilt-free answer).
 */
export type NextMoveKind = 'comeback' | 'close-sprint' | 'neglected' | 'weekly-gap' | 'first-step';

export interface NextMove {
  kind: NextMoveKind;
  bankId: string;
  bankName: string;
  headline: string;
  reason: string;
  /** Suggested micro-goal: the bank's next tiny step, if it has one. */
  microGoal: string;
  starterMinutes: number;
}

interface BankWithMetrics {
  bank: MasteryBank;
  metrics: BankMetrics;
}

export function computeNextMove(
  banks: MasteryBank[],
  sessions: TimeSession[],
  nowMs: number,
  options: { weeklyTargetDays: number; starterMinutes: number },
): NextMove | null {
  const starterMinutes = Math.max(1, Math.round(options.starterMinutes) || 15);
  const active: BankWithMetrics[] = banks
    .filter((b) => !b.archived)
    .map((bank) => ({ bank, metrics: computeBankMetrics(bank, sessions, nowMs) }))
    .filter(({ metrics }) => metrics.smallArea.mode !== 'completed');
  if (active.length === 0) return null;

  const make = (kind: NextMoveKind, { bank }: BankWithMetrics, headline: string, reason: string): NextMove => ({
    kind,
    bankId: bank.id,
    bankName: bank.name,
    headline,
    reason,
    microGoal: bank.nextTinyStep.trim(),
    starterMinutes,
  });

  const bounce = computeBounceBackStats(sessions, nowMs);
  const todayKey = toLocalDateKey(nowMs);
  const bankedToday = sessions.some((s) => toLocalDateKey(s.startedAt) === todayKey);
  const weekly = computeWeeklyRhythm(sessions, nowMs, options.weeklyTargetDays);

  // Rest is a valid answer: already banked today and rhythm met.
  if (bankedToday && weekly.metTarget) return null;

  // 1. Comeback after a gap of 2+ days: most recently worked bank.
  if (!bankedToday && bounce.daysSinceLastSession !== null && bounce.daysSinceLastSession >= 2) {
    const worked = active
      .filter(({ metrics }) => metrics.lastWorkedAt !== null)
      .sort((a, b) => (b.metrics.lastWorkedAt ?? 0) - (a.metrics.lastWorkedAt ?? 0));
    if (worked.length > 0) {
      const pick = worked[0];
      return make(
        'comeback',
        pick,
        `Bounce back with ${starterMinutes}m on ${pick.bank.name}`,
        `Back after ${bounce.daysSinceLastSession} days — zero catch-up owed. One starter is a full return, and your ${bounce.bounceBackCount} past bounce-back${bounce.bounceBackCount === 1 ? '' : 's'} prove returns work.`,
      );
    }
  }

  // 2. Close to the next sprint milestone (within two starters).
  const close = active
    .filter(
      ({ metrics }) =>
        metrics.totalMinutes > 0 &&
        metrics.minutesToNextSprint > 0 &&
        metrics.minutesToNextSprint <= starterMinutes * 2,
    )
    .sort((a, b) => a.metrics.minutesToNextSprint - b.metrics.minutesToNextSprint);
  if (close.length > 0) {
    const pick = close[0];
    const sprintNo = pick.metrics.nextSprintIndex ?? pick.metrics.completedSprints + 1;
    return make(
      'close-sprint',
      pick,
      `${formatHours(pick.metrics.minutesToNextSprint)} from Sprint ${sprintNo} on ${pick.bank.name}`,
      `A single ${starterMinutes}m starter puts this milestone within reach — small-area progress, finished.`,
    );
  }

  // 3. Neglected active bank (worked before, untouched 7+ days).
  const neglected = active
    .filter(
      ({ metrics }) =>
        metrics.daysSinceLastWorked !== null && metrics.daysSinceLastWorked >= 7,
    )
    .sort(
      (a, b) => (b.metrics.daysSinceLastWorked ?? 0) - (a.metrics.daysSinceLastWorked ?? 0),
    );
  if (neglected.length > 0 && !bankedToday) {
    const pick = neglected[0];
    return make(
      'neglected',
      pick,
      `Revisit ${pick.bank.name} for ${starterMinutes}m`,
      `Untouched for ${pick.metrics.daysSinceLastWorked} days, but every banked minute is still yours. A starter reopens it without any catch-up.`,
    );
  }

  // 4. Weekly rhythm gap: target not met, today open, still reachable.
  if (!bankedToday && !weekly.metTarget && sessions.length > 0) {
    const daysLeftInWeek = weekly.days.filter((d) => !d.isFuture).length === 0
      ? 7
      : 7 - weekly.days.findIndex((d) => d.isToday);
    if (weekly.remainingTargetDays <= daysLeftInWeek) {
      const worked = active
        .filter(({ metrics }) => metrics.lastWorkedAt !== null)
        .sort((a, b) => (b.metrics.lastWorkedAt ?? 0) - (a.metrics.lastWorkedAt ?? 0));
      const pick = worked[0] ?? active[0];
      return make(
        'weekly-gap',
        pick,
        `One active day keeps your rhythm: ${pick.bank.name}`,
        `${weekly.activeDaysThisWeek} of ${weekly.targetDays} active days this week, with ${weekly.bufferDays} buffer day${weekly.bufferDays === 1 ? '' : 's'} built in. A ${starterMinutes}m starter today is enough.`,
      );
    }
  }

  // 5. A bank that has never been started.
  const unstarted = active
    .filter(({ metrics }) => metrics.sessionCount === 0)
    .sort((a, b) => a.bank.createdAtMs - b.bank.createdAtMs);
  if (unstarted.length > 0 && !bankedToday) {
    const pick = unstarted[0];
    return make(
      'first-step',
      pick,
      `Open ${pick.bank.name} with ${starterMinutes}m`,
      'The first session is the hardest to start and the easiest to finish — stopping after the starter is always allowed.',
    );
  }

  return null;
}
