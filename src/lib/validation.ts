import type {
  ActiveTimerDraft,
  BankKind,
  Category,
  MasteryBank,
  SessionQuality,
  TimeSession,
  TimerMode,
  TimerPhase,
  TimerStatus,
  TrackingMode,
  UserPreferences,
} from '../types/cadence';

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

// ---------------------------------------------------------------------------
// Local-storage sanitization
//
// Guest data and the active-timer draft live in localStorage, which can be
// edited, truncated, or left behind by an older app version. The loaders used
// to trust any JSON with the right top-level shape, so one malformed record
// could crash rendering or poison metrics with NaN. These helpers normalize
// untrusted values into the same bounds Firestore rules enforce, dropping
// records that cannot be recovered instead of taking the whole workspace down.
// ---------------------------------------------------------------------------


export interface SanitizedWorkspace {
  categories: Category[];
  banks: MasteryBank[];
  sessions: TimeSession[];
}

const FALLBACK_COLOR = '#1C5A45';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanId(value: unknown): string | null {
  return typeof value === 'string' && value.length <= LIMITS.ID_MAX && ID_PATTERN.test(value)
    ? value
    : null;
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function cleanColor(value: unknown): string {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value) ? value : FALLBACK_COLOR;
}

function cleanNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function cleanEpochMs(value: unknown, fallback: number): number {
  return cleanNumber(value, LIMITS.MIN_EPOCH_MS, LIMITS.MAX_EPOCH_MS, fallback);
}

export function sanitizeWorkspaceSnapshot(value: unknown): SanitizedWorkspace | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.categories) || !Array.isArray(value.banks) || !Array.isArray(value.sessions)) {
    return null;
  }

  const now = Date.now();
  const categories: Category[] = [];
  const seenCategoryIds = new Set<string>();
  for (const raw of value.categories) {
    if (!isRecord(raw)) continue;
    const id = cleanId(raw.id);
    const name = cleanText(raw.name, LIMITS.CATEGORY_NAME_MAX);
    if (!id || !name || seenCategoryIds.has(id)) continue;
    seenCategoryIds.add(id);
    categories.push({
      id,
      name,
      color: cleanColor(raw.color),
      sortOrder: Math.round(cleanNumber(raw.sortOrder, 0, 10000, categories.length)),
      createdAtMs: cleanEpochMs(raw.createdAtMs, now),
      updatedAtMs: cleanEpochMs(raw.updatedAtMs, now),
    });
  }

  const banks: MasteryBank[] = [];
  const seenBankIds = new Set<string>();
  for (const raw of value.banks) {
    if (!isRecord(raw)) continue;
    const id = cleanId(raw.id);
    const categoryId = cleanId(raw.categoryId);
    const name = cleanText(raw.name, LIMITS.BANK_NAME_MAX);
    if (!id || !categoryId || !name || seenBankIds.has(id)) continue;
    seenBankIds.add(id);
    const targetTotalMinutes = Math.round(
      cleanNumber(raw.targetTotalMinutes, LIMITS.MIN_TARGET_MINUTES, LIMITS.MAX_TARGET_MINUTES, 6000),
    );
    banks.push({
      id,
      categoryId,
      name,
      kind: raw.kind === 'skill' ? 'skill' : 'project',
      color: cleanColor(raw.color),
      targetTotalMinutes,
      sprintSizeMinutes: Math.round(
        cleanNumber(
          raw.sprintSizeMinutes,
          LIMITS.MIN_SPRINT_MINUTES,
          Math.min(LIMITS.MAX_SPRINT_MINUTES, targetTotalMinutes),
          Math.min(1200, targetTotalMinutes),
        ),
      ),
      nextTinyStep: cleanText(raw.nextTinyStep, LIMITS.NEXT_TINY_STEP_MAX),
      archived: raw.archived === true,
      createdAtMs: cleanEpochMs(raw.createdAtMs, now),
      updatedAtMs: cleanEpochMs(raw.updatedAtMs, now),
    });
  }

  const bankById = new Map(banks.map((bank) => [bank.id, bank]));
  const sessions: TimeSession[] = [];
  const seenSessionIds = new Set<string>();
  for (const raw of value.sessions) {
    if (!isRecord(raw)) continue;
    const id = cleanId(raw.id);
    const projectId = cleanId(raw.projectId);
    // A session whose bank no longer exists cannot be displayed or banked;
    // dropping it is safer than keeping an orphan that skews totals.
    if (!id || !projectId || !bankById.has(projectId) || seenSessionIds.has(id)) continue;
    seenSessionIds.add(id);
    const startedAt = cleanEpochMs(raw.startedAt, now);
    const endedAt = Math.max(startedAt, cleanEpochMs(raw.endedAt, startedAt));
    sessions.push({
      id,
      projectId,
      categoryId: cleanId(raw.categoryId) ?? bankById.get(projectId)?.categoryId ?? '',
      mode:
        raw.mode === 'starter15' || raw.mode === 'pomodoro' || raw.mode === 'manual'
          ? raw.mode
          : 'stopwatch',
      quality: raw.quality === 'passive' ? 'passive' : 'stretch',
      microGoal: cleanText(raw.microGoal, LIMITS.MICRO_GOAL_MAX),
      note: cleanText(raw.note, LIMITS.NOTE_MAX),
      startedAt,
      endedAt,
      durationSeconds: Math.round(
        cleanNumber(raw.durationSeconds, LIMITS.MIN_DURATION_SECONDS, LIMITS.MAX_DURATION_SECONDS, 60),
      ),
      createdAtMs: cleanEpochMs(raw.createdAtMs, endedAt),
      updatedAtMs: cleanEpochMs(raw.updatedAtMs, endedAt),
    });
  }

  return { categories, banks, sessions };
}

const TIMER_MODES: TimerMode[] = ['starter15', 'stopwatch', 'pomodoro'];
const TIMER_PHASES: TimerPhase[] = ['focus', 'short_break', 'long_break'];
const TIMER_STATUSES: TimerStatus[] = ['idle', 'running', 'paused'];
const MAX_TIMER_MS = 7 * 24 * 60 * 60 * 1000;

export function sanitizeActiveTimerDraft(value: unknown): ActiveTimerDraft | null {
  if (!isRecord(value)) return null;
  if (!TIMER_MODES.includes(value.mode as TimerMode)) return null;
  if (!TIMER_STATUSES.includes(value.status as TimerStatus)) return null;

  const segmentStartedAt =
    typeof value.segmentStartedAt === 'number' && Number.isFinite(value.segmentStartedAt)
      ? cleanEpochMs(value.segmentStartedAt, Date.now())
      : null;
  // A "running" timer without a segment start can never advance; park it as
  // paused so the user can resume or discard it instead of seeing a stuck clock.
  const status: TimerStatus =
    value.status === 'running' && segmentStartedAt === null ? 'paused' : (value.status as TimerStatus);

  return {
    status,
    mode: value.mode as TimerMode,
    phase: TIMER_PHASES.includes(value.phase as TimerPhase) ? (value.phase as TimerPhase) : 'focus',
    cycleCount: Math.round(cleanNumber(value.cycleCount, 1, 99, 1)),
    projectId: cleanId(value.projectId) ?? '',
    microGoal: cleanText(value.microGoal, LIMITS.MICRO_GOAL_MAX),
    segmentStartedAt: status === 'running' ? segmentStartedAt : null,
    accumulatedMs: cleanNumber(value.accumulatedMs, 0, MAX_TIMER_MS, 0),
    targetDurationMs:
      typeof value.targetDurationMs === 'number' &&
      Number.isFinite(value.targetDurationMs) &&
      value.targetDurationMs > 0
        ? Math.min(MAX_TIMER_MS, value.targetDurationMs)
        : null,
    sessionOriginStartedAt:
      typeof value.sessionOriginStartedAt === 'number' &&
      Number.isFinite(value.sessionOriginStartedAt)
        ? cleanEpochMs(value.sessionOriginStartedAt, Date.now())
        : null,
  };
}

// ---------------------------------------------------------------------------
// Missing-record computation (resumable imports)
//
// Both the local->cloud import and backup merge write only records whose ids
// are absent from the target. That makes every import idempotent: a retry
// after a partial failure writes exactly what is still missing, never
// duplicates, and never overwrites a record that already exists (which
// Firestore update rules would reject anyway).
// ---------------------------------------------------------------------------

export interface MissingWorkspaceRecords {
  categories: Category[];
  banks: MasteryBank[];
  sessions: TimeSession[];
  total: number;
}

export function computeMissingWorkspaceRecords(
  source: SanitizedWorkspace,
  target: SanitizedWorkspace,
): MissingWorkspaceRecords {
  const targetCategoryIds = new Set(target.categories.map((c) => c.id));
  const targetBankIds = new Set(target.banks.map((b) => b.id));
  const targetSessionIds = new Set(target.sessions.map((s) => s.id));
  const categories = source.categories.filter((c) => !targetCategoryIds.has(c.id));
  const banks = source.banks.filter((b) => !targetBankIds.has(b.id));
  const sessions = source.sessions.filter((s) => !targetSessionIds.has(s.id));
  return {
    categories,
    banks,
    sessions,
    total: categories.length + banks.length + sessions.length,
  };
}

/** Small stable hash for import markers (not a security primitive). */
export function hashRecordIds(ids: string[]): string {
  let hash = 0x811c9dc5;
  const joined = [...ids].sort().join('|');
  for (let i = 0; i < joined.length; i += 1) {
    hash ^= joined.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
