import type { BankKind, SessionQuality, TrackingMode, UserPreferences } from '../types/cadence';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  ID_MAX: 128,
  CATEGORY_NAME_MAX: 60,
  BANK_NAME_MAX: 80,
  NEXT_TINY_STEP_MAX: 200,
  MICRO_GOAL_MAX: 160,
  NOTE_MAX: 500,
  MIN_TARGET_MINUTES: 60,
  MAX_TARGET_MINUTES: 600000,
  MIN_SPRINT_MINUTES: 60,
  MAX_SPRINT_MINUTES: 60000,
  MIN_DURATION_SECONDS: 1,
  MAX_DURATION_SECONDS: 86400,
  MIN_EPOCH_MS: 946684800000, // 2000-01-01
  MAX_EPOCH_MS: 4102444800000, // 2100-01-01
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function createEntityId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const raw = `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, LIMITS.ID_MAX);
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function validateCategoryInput(input: { name: string; color: string }): string | null {
  const name = input.name.trim();
  if (!name) return 'Category name is required.';
  if (name.length > LIMITS.CATEGORY_NAME_MAX) {
    return `Category name must be ${LIMITS.CATEGORY_NAME_MAX} characters or fewer.`;
  }
  if (!HEX_COLOR_PATTERN.test(input.color)) {
    return 'Please select a valid studio color.';
  }
  return null;
}

export function validateMasteryBankInput(input: {
  name: string;
  categoryId: string;
  kind: BankKind;
  color: string;
  targetHours: number;
  sprintHours: number;
  nextTinyStep: string;
}): string | null {
  const name = input.name.trim();
  if (!name) return 'Project or skill name is required.';
  if (name.length > LIMITS.BANK_NAME_MAX) {
    return `Name must be ${LIMITS.BANK_NAME_MAX} characters or fewer.`;
  }
  if (!input.categoryId || !ID_PATTERN.test(input.categoryId)) {
    return 'Please select a category.';
  }
  if (input.kind !== 'project' && input.kind !== 'skill') {
    return 'Type must be either Project or Skill.';
  }
  if (!HEX_COLOR_PATTERN.test(input.color)) {
    return 'Please select a valid color swatch.';
  }
  const targetMinutes = Math.round(input.targetHours * 60);
  if (!Number.isFinite(targetMinutes) || targetMinutes < LIMITS.MIN_TARGET_MINUTES || targetMinutes > LIMITS.MAX_TARGET_MINUTES) {
    return 'Hour bank must be between 1 and 10,000 hours.';
  }
  const sprintMinutes = Math.round(input.sprintHours * 60);
  if (!Number.isFinite(sprintMinutes) || sprintMinutes < LIMITS.MIN_SPRINT_MINUTES || sprintMinutes > LIMITS.MAX_SPRINT_MINUTES) {
    return 'Sprint size must be between 1 and 1,000 hours.';
  }
  if (sprintMinutes > targetMinutes) {
    return 'Sprint size cannot exceed the total hour bank.';
  }
  if (input.nextTinyStep.trim().length > LIMITS.NEXT_TINY_STEP_MAX) {
    return `Next Tiny Step must be ${LIMITS.NEXT_TINY_STEP_MAX} characters or fewer.`;
  }
  return null;
}

export function validateSessionInput(input: {
  projectId: string;
  mode: TrackingMode;
  quality: SessionQuality;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  microGoal: string;
  note: string;
}): string | null {
  if (!input.projectId || !ID_PATTERN.test(input.projectId)) {
    return 'Please select a Mastery Bank.';
  }
  if (!Number.isFinite(input.startedAt) || input.startedAt < LIMITS.MIN_EPOCH_MS || input.startedAt > LIMITS.MAX_EPOCH_MS) {
    return 'Start time is out of valid range.';
  }
  if (!Number.isFinite(input.endedAt) || input.endedAt < input.startedAt || input.endedAt > LIMITS.MAX_EPOCH_MS) {
    return 'End time must be after start time.';
  }
  if (
    !Number.isFinite(input.durationSeconds) ||
    input.durationSeconds < LIMITS.MIN_DURATION_SECONDS ||
    input.durationSeconds > LIMITS.MAX_DURATION_SECONDS
  ) {
    return 'Session duration must be between 1 second and 24 hours.';
  }
  if (input.microGoal.trim().length > LIMITS.MICRO_GOAL_MAX) {
    return `Micro-goal must be ${LIMITS.MICRO_GOAL_MAX} characters or fewer.`;
  }
  if (input.note.trim().length > LIMITS.NOTE_MAX) {
    return `Notes must be ${LIMITS.NOTE_MAX} characters or fewer.`;
  }
  return null;
}

export function sanitizePreferences(prefs: UserPreferences): UserPreferences {
  const clamp = (val: number, min: number, max: number, fallback: number) =>
    Number.isFinite(val) ? Math.min(max, Math.max(min, Math.round(val))) : fallback;
  return {
    starterMinutes: clamp(prefs.starterMinutes, 1, 120, 15),
    pomodoroFocusMinutes: clamp(prefs.pomodoroFocusMinutes, 5, 120, 25),
    pomodoroShortBreakMinutes: clamp(prefs.pomodoroShortBreakMinutes, 1, 30, 5),
    pomodoroLongBreakMinutes: clamp(prefs.pomodoroLongBreakMinutes, 5, 60, 15),
    pomodoroCyclesBeforeLongBreak: clamp(prefs.pomodoroCyclesBeforeLongBreak, 2, 8, 4),
    weeklyTargetDays: clamp(prefs.weeklyTargetDays, 1, 7, 4),
    soundEnabled: Boolean(prefs.soundEnabled),
    theme: prefs.theme === 'dark' ? 'dark' : 'light',
  };
}
