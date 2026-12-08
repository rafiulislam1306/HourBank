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

/**
 * Transitions a completed 15m starter seamlessly into a running Stopwatch
 * preserving all accumulated elapsed time and the original session start timestamp.
 */
export function continueStarterAsStopwatch(
  draft: ActiveTimerDraft,
  nowMs: number,
): ActiveTimerDraft {
  const bankedMs = Math.max(draft.accumulatedMs, draft.targetDurationMs ?? 0);
  return {
    ...draft,
    status: 'running',
    mode: 'stopwatch',
    phase: 'focus',
    targetDurationMs: null,
    accumulatedMs: bankedMs,
    segmentStartedAt: nowMs,
    sessionOriginStartedAt: draft.sessionOriginStartedAt ?? nowMs - bankedMs,
  };
}

/**
 * Computes local start/end timestamps from a date key and HH:MM strings,
 * automatically wrapping end time into the next calendar day if it crosses midnight.
 */
export function computeManualTimeRange(
  dateKey: string,
  startHHMM: string,
  endHHMM: string,
): { startedAt: number; endedAt: number; durationMinutes: number; crossesMidnight: boolean } | null {
  if (!dateKey || !startHHMM || !endHHMM) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const [sh, sm] = startHHMM.split(':').map(Number);
  const [eh, em] = endHHMM.split(':').map(Number);
  if ([y, m, d, sh, sm, eh, em].some((n) => Number.isNaN(n))) return null;

  const startedAt = new Date(y, m - 1, d, sh, sm, 0, 0).getTime();
  let endedAt = new Date(y, m - 1, d, eh, em, 0, 0).getTime();
  let crossesMidnight = false;

  if (endedAt < startedAt) {
    endedAt += 24 * 60 * 60 * 1000;
    crossesMidnight = true;
  }

  const durationMinutes = Math.round((endedAt - startedAt) / 60000);
  return { startedAt, endedAt, durationMinutes, crossesMidnight };
}

