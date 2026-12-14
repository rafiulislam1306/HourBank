import {
  DEFAULT_PREFERENCES,
  type ActiveTimerDraft,
  type UserPreferences,
} from '../types/cadence';
import { createSeedWorkspace, type WorkspaceSnapshot } from './seedData';
import {
  sanitizeActiveTimerDraft,
  sanitizePreferences,
  sanitizeWorkspaceSnapshot,
} from './validation';

export interface DeviceAlertSettings {
  keepScreenAwake: boolean;
  notificationsEnabled: boolean;
}

export const DEFAULT_DEVICE_ALERTS: DeviceAlertSettings = {
  keepScreenAwake: true,
  notificationsEnabled: false,
};

export const STORAGE_KEYS = {
  GUEST_DATA: 'cadence_guest_workspace_v1',
  PREFERENCES: 'cadence_preferences_v1',
  ACTIVE_TIMER: 'cadence_active_timer_v1',
  DEVICE_ALERTS: 'cadence_device_alerts_v1',
  ONBOARDING_COMPLETED: 'cadence_onboarding_completed_v1',
  CLOUD_IMPORT: 'cadence_cloud_import_v1',
} as const;

/**
 * Marker for an in-progress local->cloud import. It records which account
 * (hashed) and which local record set (hashed) the import belongs to, plus
 * how much was still missing at last attempt, so a partial import keeps
 * offering to continue instead of stranding the remaining local records.
 * Cleared once the cloud verifiably contains every local record.
 */
export interface CloudImportMarker {
  accountHash: string;
  sourceHash: string;
  startedAtMs: number;
  updatedAtMs: number;
  remaining: number;
}

export function loadCloudImportMarker(): CloudImportMarker | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLOUD_IMPORT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudImportMarker>;
    if (
      typeof parsed.accountHash !== 'string' ||
      typeof parsed.sourceHash !== 'string' ||
      typeof parsed.remaining !== 'number'
    ) {
      return null;
    }
    return {
      accountHash: parsed.accountHash,
      sourceHash: parsed.sourceHash,
      startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : Date.now(),
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
      remaining: Math.max(0, Math.round(parsed.remaining)),
    };
  } catch {
    return null;
  }
}

export function saveCloudImportMarker(marker: CloudImportMarker): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CLOUD_IMPORT, JSON.stringify(marker));
  } catch {
    // Ignore storage errors; missing-record computation still protects retries.
  }
}

export function clearCloudImportMarker(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.CLOUD_IMPORT);
  } catch {
    // Ignore storage errors.
  }
}

const KEYS = STORAGE_KEYS;

export function loadGuestWorkspace(): WorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(KEYS.GUEST_DATA);
    if (raw) {
      const sanitized = sanitizeWorkspaceSnapshot(JSON.parse(raw));
      if (sanitized) {
        return sanitized;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const seeded = createSeedWorkspace();
  saveGuestWorkspace(seeded);
  return seeded;
}

export function saveGuestWorkspace(snapshot: WorkspaceSnapshot): void {
  try {
    localStorage.setItem(KEYS.GUEST_DATA, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadLocalPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(KEYS.PREFERENCES);
    if (raw) {
      return sanitizePreferences({ ...DEFAULT_PREFERENCES, ...JSON.parse(raw) });
    }
  } catch {
    // Fall back to defaults
  }
  return { ...DEFAULT_PREFERENCES };
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(KEYS.PREFERENCES, JSON.stringify(sanitizePreferences(prefs)));
  } catch {
    // Ignore storage errors
  }
}

export function loadActiveTimerDraft(): ActiveTimerDraft | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_TIMER);
    if (!raw) return null;
    return sanitizeActiveTimerDraft(JSON.parse(raw));
  } catch {
    // Ignore corrupt timer draft
  }
  return null;
}

export function saveActiveTimerDraft(draft: ActiveTimerDraft): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_TIMER, JSON.stringify(draft));
  } catch {
    // Ignore storage errors
  }
}

export function loadDeviceAlertSettings(): DeviceAlertSettings {
  try {
    const raw = localStorage.getItem(KEYS.DEVICE_ALERTS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DeviceAlertSettings>;
      return {
        keepScreenAwake:
          typeof parsed.keepScreenAwake === 'boolean'
            ? parsed.keepScreenAwake
            : DEFAULT_DEVICE_ALERTS.keepScreenAwake,
        notificationsEnabled:
          typeof parsed.notificationsEnabled === 'boolean'
            ? parsed.notificationsEnabled
            : DEFAULT_DEVICE_ALERTS.notificationsEnabled,
      };
    }
  } catch {
    // Fall back to defaults
  }
  return { ...DEFAULT_DEVICE_ALERTS };
}

export function saveDeviceAlertSettings(settings: DeviceAlertSettings): void {
  try {
    localStorage.setItem(KEYS.DEVICE_ALERTS, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(KEYS.ONBOARDING_COMPLETED) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(completed = true): void {
  try {
    if (completed) {
      localStorage.setItem(KEYS.ONBOARDING_COMPLETED, '1');
    } else {
      localStorage.removeItem(KEYS.ONBOARDING_COMPLETED);
    }
  } catch {
    // Ignore storage errors
  }
}
