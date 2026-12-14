import {
  DEFAULT_PREFERENCES,
  type Category,
  type MasteryBank,
  type TimeSession,
  type UserPreferences,
} from '../types/cadence';
import type { WorkspaceSnapshot } from './seedData';
import type { DeviceAlertSettings } from './storage';
import {
  computeMissingWorkspaceRecords,
  sanitizePreferences,
  sanitizeWorkspaceSnapshot,
  type MissingWorkspaceRecords,
} from './validation';

/**
 * Versioned, human-inspectable HourBank backups.
 *
 * This module is imported by the lazy Settings view (and tests) only, so the
 * backup machinery adds no weight to the guest first load. It contains no
 * secrets: only workspace records plus the user's own preferences.
 */
export const BACKUP_FORMAT = 'hourbank-backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

const MAX_CATEGORIES = 1000;
const MAX_BANKS = 1000;
const MAX_SESSIONS = 50000;

export interface HourBankBackup {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  app: { name: 'HourBank'; version: string };
  exportedAt: string;
  workspace: WorkspaceSnapshot;
  preferences: UserPreferences;
  deviceAlerts?: DeviceAlertSettings;
}

export interface ParsedBackup {
  workspace: WorkspaceSnapshot;
  preferences: UserPreferences | null;
  deviceAlerts: DeviceAlertSettings | null;
  exportedAt: string | null;
  schemaVersion: number | null;
  counts: { categories: number; banks: number; sessions: number };
}

export type ParseBackupResult =
  | { ok: true; backup: ParsedBackup }
  | { ok: false; error: string };

export type BackupImportMode = 'merge' | 'replace';

export interface BackupImportPlan {
  mode: BackupImportMode;
  /** Workspace after the import (for guest mode / preview counts). */
  finalWorkspace: WorkspaceSnapshot;
  /** Records that do not exist yet and must be created (merge writes). */
  added: MissingWorkspaceRecords;
  /** Incoming records skipped because the id already exists (merge only). */
  skipped: { categories: number; banks: number; sessions: number };
  /** Existing records that replace mode would remove. */
  removed: { categories: number; banks: number; sessions: number };
}

function sortCategories(categories: Category[]): Category[] {
  return [...categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}

function sortBanks(banks: MasteryBank[]): MasteryBank[] {
  return [...banks].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

function sortSessions(sessions: TimeSession[]): TimeSession[] {
  return [...sessions].sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
}

export function sortWorkspaceSnapshot(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  return {
    categories: sortCategories(snapshot.categories),
    banks: sortBanks(snapshot.banks),
    sessions: sortSessions(snapshot.sessions),
  };
}

export function createBackup(
  workspace: WorkspaceSnapshot,
  preferences: UserPreferences,
  deviceAlerts: DeviceAlertSettings,
  now: Date = new Date(),
): HourBankBackup {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: { name: 'HourBank', version: '1' },
    exportedAt: now.toISOString(),
    workspace: sortWorkspaceSnapshot(workspace),
    preferences: sanitizePreferences(preferences),
    deviceAlerts: {
      keepScreenAwake: Boolean(deviceAlerts.keepScreenAwake),
      notificationsEnabled: Boolean(deviceAlerts.notificationsEnabled),
    },
  };
}

export function serializeBackup(backup: HourBankBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

export function backupFilename(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `hourbank-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDeviceAlerts(value: unknown): DeviceAlertSettings | null {
  if (!isRecord(value)) return null;
  return {
    keepScreenAwake: value.keepScreenAwake !== false,
    notificationsEnabled: value.notificationsEnabled === true,
  };
}

/**
 * Parse and fully validate a backup file. Nothing is applied by this
 * function; any problem rejects the whole file so a bad backup can never be
 * half-imported. Accepts the versioned HourBank format and, tolerantly, a
 * raw workspace object ({ categories, banks, sessions }) from older exports.
 */
export function parseBackupText(text: string): ParseBackupResult {
  if (text.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'That file is too large to be an HourBank backup (25 MB limit). Nothing was imported.' };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON, so it cannot be an HourBank backup. Nothing was imported.' };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: 'That file does not contain an HourBank workspace. Nothing was imported.' };
  }

  let schemaVersion: number | null = null;
  let exportedAt: string | null = null;
  let workspaceRaw: unknown = raw;
  let preferencesRaw: unknown;
  let deviceAlertsRaw: unknown;

  if ('format' in raw || 'schemaVersion' in raw || 'workspace' in raw) {
    if (raw.format !== undefined && raw.format !== BACKUP_FORMAT) {
      return { ok: false, error: 'That backup was made by a different app. Nothing was imported.' };
    }
    if (typeof raw.schemaVersion === 'number') {
      schemaVersion = raw.schemaVersion;
      if (schemaVersion > BACKUP_SCHEMA_VERSION) {
        return {
          ok: false,
          error: `That backup uses a newer format (version ${schemaVersion}) than this HourBank understands. Update HourBank, then import again. Nothing was imported.`,
        };
      }
      if (schemaVersion < 1) {
        return { ok: false, error: 'That backup has an invalid format version. Nothing was imported.' };
      }
    }
    if (typeof raw.exportedAt === 'string' && !Number.isNaN(Date.parse(raw.exportedAt))) {
      exportedAt = raw.exportedAt;
    }
    workspaceRaw = raw.workspace;
    preferencesRaw = raw.preferences;
    deviceAlertsRaw = raw.deviceAlerts;
  } else if (isRecord(raw.data) && ('categories' in raw.data || 'banks' in raw.data)) {
    workspaceRaw = raw.data;
  }

  if (!isRecord(workspaceRaw)) {
    return { ok: false, error: 'That backup is missing its workspace data. Nothing was imported.' };
  }
  const { categories, banks, sessions } = workspaceRaw;
  if (!Array.isArray(categories) || !Array.isArray(banks) || !Array.isArray(sessions)) {
    return {
      ok: false,
      error: 'That backup is missing categories, banks, or sessions lists. Nothing was imported.',
    };
  }
  if (categories.length > MAX_CATEGORIES || banks.length > MAX_BANKS || sessions.length > MAX_SESSIONS) {
    return { ok: false, error: 'That backup contains more records than HourBank can safely import. Nothing was imported.' };
  }

  const sanitized = sanitizeWorkspaceSnapshot(workspaceRaw);
  if (!sanitized) {
    return { ok: false, error: 'That backup could not be validated. Nothing was imported.' };
  }

  // Reject (rather than silently drop) records that failed validation:
  // duplicates, missing names, and sessions whose bank is not in the file.
  const dropped =
    categories.length - sanitized.categories.length +
    (banks.length - sanitized.banks.length) +
    (sessions.length - sanitized.sessions.length);
  if (dropped > 0) {
    return {
      ok: false,
      error: `${dropped} record${dropped === 1 ? '' : 's'} in that backup could not be validated (duplicate, incomplete, or pointing at a missing bank). Nothing was imported — export a fresh backup and try again.`,
    };
  }
  const categoryIds = new Set(sanitized.categories.map((c) => c.id));
  const orphanBanks = sanitized.banks.filter((bank) => !categoryIds.has(bank.categoryId));
  if (orphanBanks.length > 0) {
    return {
      ok: false,
      error: `${orphanBanks.length} Mastery Bank${orphanBanks.length === 1 ? '' : 's'} in that backup point at a category that is not in the file. Nothing was imported.`,
    };
  }

  let preferences: UserPreferences | null = null;
  if (preferencesRaw !== undefined) {
    if (!isRecord(preferencesRaw)) {
      return { ok: false, error: 'That backup has invalid preferences. Nothing was imported.' };
    }
    preferences = sanitizePreferences({ ...DEFAULT_PREFERENCES, ...preferencesRaw } as UserPreferences);
  }

  const workspace = sortWorkspaceSnapshot(sanitized);
  return {
    ok: true,
    backup: {
      workspace,
      preferences,
      deviceAlerts: parseDeviceAlerts(deviceAlertsRaw),
      exportedAt,
      schemaVersion,
      counts: {
        categories: workspace.categories.length,
        banks: workspace.banks.length,
        sessions: workspace.sessions.length,
      },
    },
  };
}

/**
 * Merge semantics: existing records always win. Incoming records whose id
 * already exists are skipped untouched (never silently overwritten, whatever
 * their timestamps); only missing records are added. Replace semantics: the
 * incoming workspace becomes the workspace, exactly.
 */
export function planBackupImport(
  current: WorkspaceSnapshot,
  incoming: WorkspaceSnapshot,
  mode: BackupImportMode,
): BackupImportPlan {
  const added = computeMissingWorkspaceRecords(incoming, current);
  const skipped = {
    categories: incoming.categories.length - added.categories.length,
    banks: incoming.banks.length - added.banks.length,
    sessions: incoming.sessions.length - added.sessions.length,
  };

  if (mode === 'replace') {
    const incomingCategoryIds = new Set(incoming.categories.map((c) => c.id));
    const incomingBankIds = new Set(incoming.banks.map((b) => b.id));
    const incomingSessionIds = new Set(incoming.sessions.map((s) => s.id));
    return {
      mode,
      finalWorkspace: sortWorkspaceSnapshot(incoming),
      added,
      skipped: { categories: 0, banks: 0, sessions: 0 },
      removed: {
        categories: current.categories.filter((c) => !incomingCategoryIds.has(c.id)).length,
        banks: current.banks.filter((b) => !incomingBankIds.has(b.id)).length,
        sessions: current.sessions.filter((s) => !incomingSessionIds.has(s.id)).length,
      },
    };
  }

  const finalBanks = [...current.banks, ...added.banks];
  const bankById = new Map(finalBanks.map((bank) => [bank.id, bank]));
  const finalSessions = [...current.sessions, ...added.sessions].map((session) => {
    const bank = bankById.get(session.projectId);
    return bank && session.categoryId !== bank.categoryId
      ? { ...session, categoryId: bank.categoryId }
      : session;
  });

  return {
    mode,
    finalWorkspace: {
      categories: sortCategories([...current.categories, ...added.categories]),
      banks: sortBanks(finalBanks),
      sessions: [...finalSessions].sort((a, b) => b.startedAt - a.startedAt || a.id.localeCompare(b.id)),
    },
    added,
    skipped,
    removed: { categories: 0, banks: 0, sessions: 0 },
  };
}
