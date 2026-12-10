export type BankKind = 'project' | 'skill';

export type TrackingMode = 'starter15' | 'stopwatch' | 'pomodoro' | 'manual';

export type TimerMode = 'starter15' | 'stopwatch' | 'pomodoro';

export type SessionQuality = 'stretch' | 'passive';

export type TimerStatus = 'idle' | 'running' | 'paused';

export type TimerPhase = 'focus' | 'short_break' | 'long_break';

export type ThemeMode = 'light' | 'dark';

export type AppView = 'focus' | 'timelog' | 'banks' | 'insights' | 'settings';

export interface Category {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MasteryBank {
  id: string;
  categoryId: string;
  name: string;
  kind: BankKind;
  color: string;
  targetTotalMinutes: number;
  sprintSizeMinutes: number;
  nextTinyStep: string;
  archived: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TimeSession {
  id: string;
  projectId: string;
  categoryId: string;
  mode: TrackingMode;
  quality: SessionQuality;
  microGoal: string;
  note: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserPreferences {
  starterMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  pomodoroCyclesBeforeLongBreak: number;
  weeklyTargetDays: number;
  soundEnabled: boolean;
  theme: ThemeMode;
}

export interface ActiveTimerDraft {
  status: TimerStatus;
  mode: TimerMode;
  phase: TimerPhase;
  cycleCount: number;
  projectId: string;
  microGoal: string;
  segmentStartedAt: number | null;
  accumulatedMs: number;
  targetDurationMs: number | null;
  sessionOriginStartedAt: number | null;
}

export interface PendingWrapUp {
  projectId: string;
  categoryId: string;
  mode: TimerMode;
  microGoal: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  fromCompletion?: boolean;
  nextPomodoroPhase?: TimerPhase;
  nextCycleCount?: number;
}

export interface StudioSwatch {
  name: string;
  hex: string;
}

export const STUDIO_SWATCHES: StudioSwatch[] = [
  { name: 'Forest Pine', hex: '#1F5E4B' },
  { name: 'Indigo Ink', hex: '#3B5284' },
  { name: 'Ochre Brass', hex: '#A6722E' },
  { name: 'Plum Slate', hex: '#6F4E7C' },
  { name: 'Moss Sage', hex: '#4D7358' },
  { name: 'Steel Blue', hex: '#3B6E8C' },
  { name: 'Cedar Umber', hex: '#8A5240' },
  { name: 'Graphite', hex: '#52504A' },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  starterMinutes: 15,
  pomodoroFocusMinutes: 25,
  pomodoroShortBreakMinutes: 5,
  pomodoroLongBreakMinutes: 15,
  pomodoroCyclesBeforeLongBreak: 4,
  weeklyTargetDays: 4,
  soundEnabled: true,
  theme: 'light',
};
