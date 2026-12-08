import type {
  ActiveTimerDraft,
  TimerMode,
  TimerPhase,
  UserPreferences,
} from '../types/cadence';

export function getTargetDurationMs(
  mode: TimerMode,
  phase: TimerPhase,
  prefs: UserPreferences,
): number | null {
  if (mode === 'stopwatch') return null;
  if (mode === 'starter15') return prefs.starterMinutes * 60 * 1000;
  if (phase === 'focus') return prefs.pomodoroFocusMinutes * 60 * 1000;
  if (phase === 'short_break') return prefs.pomodoroShortBreakMinutes * 60 * 1000;
  return prefs.pomodoroLongBreakMinutes * 60 * 1000;
}

export function createIdleTimerDraft(
  mode: TimerMode,
  projectId: string,
  prefs: UserPreferences,
  phase: TimerPhase = 'focus',
  cycleCount = 1,
): ActiveTimerDraft {
  return {
    status: 'idle',
    mode,
    phase,
    cycleCount,
    projectId,
    microGoal: '',
    segmentStartedAt: null,
    accumulatedMs: 0,
    targetDurationMs: getTargetDurationMs(mode, phase, prefs),
    sessionOriginStartedAt: null,
  };
}

/**
 * Computes exact elapsed wall-clock milliseconds without relying on interval ticks.
 */
export function getElapsedMs(draft: ActiveTimerDraft, nowMs: number): number {
  if (draft.status === 'running' && draft.segmentStartedAt !== null) {
    return Math.max(0, draft.accumulatedMs + Math.max(0, nowMs - draft.segmentStartedAt));
  }
  return Math.max(0, draft.accumulatedMs);
}

/**
 * For countdown modes (starter15, pomodoro), returns remaining ms clamped to >= 0.
 * For stopwatch, returns null.
 */
export function getRemainingMs(draft: ActiveTimerDraft, nowMs: number): number | null {
  if (draft.targetDurationMs === null) return null;
  const elapsed = getElapsedMs(draft, nowMs);
  return Math.max(0, draft.targetDurationMs - elapsed);
}

/**
 * Returns true if a countdown timer has reached 0.
 */
export function isCountdownComplete(draft: ActiveTimerDraft, nowMs: number): boolean {
  if (draft.status !== 'running' || draft.targetDurationMs === null) return false;
  return getElapsedMs(draft, nowMs) >= draft.targetDurationMs;
}

export function startTimer(
  draft: ActiveTimerDraft,
  prefs: UserPreferences,
  nowMs: number,
): ActiveTimerDraft {
  if (draft.status === 'running') return draft;
  const targetDurationMs =
    draft.targetDurationMs ?? getTargetDurationMs(draft.mode, draft.phase, prefs);
  return {
    ...draft,
    status: 'running',
    segmentStartedAt: nowMs,
    sessionOriginStartedAt: draft.sessionOriginStartedAt ?? nowMs,
    targetDurationMs,
  };
}

export function pauseTimer(draft: ActiveTimerDraft, nowMs: number): ActiveTimerDraft {
  if (draft.status !== 'running') return draft;
  const accumulatedMs = getElapsedMs(draft, nowMs);
  return {
    ...draft,
    status: 'paused',
    segmentStartedAt: null,
    accumulatedMs,
  };
}

export function getNextPomodoroState(
  currentPhase: TimerPhase,
  cycleCount: number,
  prefs: UserPreferences,
): { phase: TimerPhase; cycleCount: number } {
  if (currentPhase === 'focus') {
    if (cycleCount >= prefs.pomodoroCyclesBeforeLongBreak) {
      return { phase: 'long_break', cycleCount };
    }
    return { phase: 'short_break', cycleCount };
  }
  if (currentPhase === 'long_break') {
    return { phase: 'focus', cycleCount: 1 };
  }
  return { phase: 'focus', cycleCount: cycleCount + 1 };
}

/**
 * Formats milliseconds into HH:MM:SS (or MM:SS when under 1 hour if compact=true).
 */
export function formatClock(ms: number, alwaysShowHours = false): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0 || alwaysShowHours) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats seconds into crisp human duration: "1h 25m", "42m", or "<1m".
 */
export function formatDurationHuman(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.round(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Formats minutes as decimal hours with 1 decimal place (e.g., 14.5h, 20h).
 */
export function formatHours(minutes: number): string {
  const hours = Math.max(0, minutes) / 60;
  const rounded = Math.round(hours * 10) / 10;
  if (Number.isInteger(rounded)) {
    return `${rounded.toFixed(1)}h`;
  }
  return `${rounded.toFixed(1)}h`;
}

export function formatTimeRange(startedAt: number, endedAt: number): string {
  const fmt = (ms: number) => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return `${fmt(startedAt)}–${fmt(endedAt)}`;
}
