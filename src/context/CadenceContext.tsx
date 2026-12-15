import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast as glassToast } from '@/components/ui/glass/GlassToast';
import {
  getFirestoreErrorCode,
  handleFirestoreError,
  OperationType,
} from '../lib/firebaseErrors';
import { browserHasPersistedAuthHint } from '../lib/authHint';
import type { CloudUser } from '../lib/cloud';
import {
  clearCloudImportMarker,
  hasCompletedOnboarding,
  loadActiveTimerDraft,
  loadCloudImportMarker,
  loadDeviceAlertSettings,
  loadGuestWorkspace,
  loadLocalPreferences,
  markOnboardingCompleted,
  saveActiveTimerDraft,
  saveCloudImportMarker,
  saveDeviceAlertSettings,
  saveGuestWorkspace,
  saveLocalPreferences,
  STORAGE_KEYS,
  type DeviceAlertSettings,
} from '../lib/storage';
import {
  continueStarterAsStopwatch,
  createIdleTimerDraft,
  formatClock,
  getElapsedMs,
  getNextPomodoroState,
  getRemainingMs,
  getTargetDurationMs,
  isCountdownComplete,
  pauseTimer,
  startTimer,
} from '../lib/timerEngine';
import {
  computeMissingWorkspaceRecords,
  createEntityId,
  hashRecordIds,
  LIMITS,
  sanitizeActiveTimerDraft,
  sanitizePreferences,
  sanitizeText,
  sanitizeWorkspaceSnapshot,
  type MissingWorkspaceRecords,
} from '../lib/validation';
import {
  playStudioChime,
  requestNotificationPermission,
  sendTimerNotification,
  triggerCompletionVibration,
  unlockStudioAudio,
} from '../lib/sound';
import { createSeedWorkspace, isSampleOnlyWorkspace, type WorkspaceSnapshot } from '../lib/seedData';
import { getNextRoundBankName } from '../lib/masteryEngine';
import type {
  ActiveTimerDraft,
  AppView,
  BankKind,
  Category,
  MasteryBank,
  PendingWrapUp,
  SessionQuality,
  TimeSession,
  TimerMode,
  TrackingMode,
  UserPreferences,
} from '../types/cadence';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'success' | 'error';
  action?: ToastAction;
}

export interface BackupImportRequest {
  mode: 'merge' | 'replace';
  incoming: WorkspaceSnapshot;
  added: MissingWorkspaceRecords;
  finalWorkspace: WorkspaceSnapshot;
  preferences: UserPreferences | null;
  deviceAlerts: DeviceAlertSettings | null;
}

interface CadenceContextValue {
  // Navigation
  activeView: AppView;
  setActiveView: (view: AppView) => void;

  // Auth & Cloud Sync
  authReady: boolean;
  user: CloudUser | null;
  isCloudMode: boolean;
  isLoadingData: boolean;
  hasLocalDataToImport: boolean;
  localImportMissing: MissingWorkspaceRecords;
  isImportingLocalData: boolean;
  /** Cloud writes queued offline, waiting to sync. */
  pendingCloudWrites: number;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  importLocalToCloud: () => Promise<void>;
  dismissImportPrompt: () => void;
  applyBackupImport: (request: BackupImportRequest) => Promise<boolean>;

  // Data collections
  categories: Category[];
  banks: MasteryBank[];
  sessions: TimeSession[];
  preferences: UserPreferences;

  // Active Timer (high-frequency ticking clock is isolated in useTimerClock())
  timerDraft: ActiveTimerDraft;
  pendingWrapUp: PendingWrapUp | null;
  setTimerMode: (mode: TimerMode) => void;
  setTimerProject: (projectId: string) => void;
  setTimerMicroGoal: (goal: string) => void;
  startOrResumeTimer: () => void;
  pauseActiveTimer: () => void;
  resetActiveTimer: () => void;
  finishActiveTimer: () => void;
  skipBreakPhase: () => void;
  launchBankInFocus: (projectId: string, mode?: TimerMode, microGoal?: string) => void;
  /** One tap: select bank, adopt micro-goal, start the timer, go to Focus. */
  startBankNow: (projectId: string, mode?: TimerMode, microGoal?: string) => void;
  completeWrapUp: (payload: {
    quality: SessionQuality;
    note: string;
    nextTinyStep: string;
  }) => Promise<void>;
  keepGoingFromWrapUp: () => void;
  discardWrapUp: () => void;

  // CRUD
  createCategory: (input: { name: string; color: string }) => Promise<Category>;
  updateCategory: (id: string, input: { name: string; color: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  createBank: (
    input: {
      name: string;
      categoryId: string;
      kind: BankKind;
      color: string;
      targetHours: number;
      sprintHours: number;
      nextTinyStep: string;
    },
    options?: { silent?: boolean },
  ) => Promise<MasteryBank>;
  updateBank: (
    id: string,
    input: {
      name: string;
      categoryId: string;
      kind: BankKind;
      color: string;
      targetHours: number;
      sprintHours: number;
      nextTinyStep: string;
      archived: boolean;
    },
  ) => Promise<void>;
  toggleArchiveBank: (id: string) => Promise<void>;
  startNextRoundBank: (id: string) => Promise<MasteryBank | null>;
  deleteBank: (id: string) => Promise<void>;

  createManualSession: (input: {
    projectId: string;
    mode: TrackingMode;
    quality: SessionQuality;
    microGoal: string;
    note: string;
    startedAt: number;
    endedAt: number;
    durationSeconds: number;
    nextTinyStep?: string;
  }) => Promise<void>;
  updateSession: (
    id: string,
    input: {
      projectId: string;
      mode: TrackingMode;
      quality: SessionQuality;
      microGoal: string;
      note: string;
      startedAt: number;
      endedAt: number;
      durationSeconds: number;
    },
  ) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;

  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  deviceAlerts: DeviceAlertSettings;
  updateDeviceAlerts: (patch: Partial<DeviceAlertSettings>) => Promise<void>;
  toggleTheme: () => void;
  resetGuestSampleData: (empty?: boolean) => void;

  // Modals & Toasts
  manualModalSession: TimeSession | null;
  isManualModalOpen: boolean;
  openManualModal: (sessionToEdit?: TimeSession | null) => void;
  closeManualModal: () => void;
  isTutorialOpen: boolean;
  openTutorial: () => void;
  closeTutorial: () => void;
  pushToast: (text: string, tone?: ToastMessage['tone'], action?: ToastAction) => void;
  dismissToast: (id?: string) => void;
}

export interface TimerClockContextValue {
  nowMs: number;
  elapsedMs: number;
  remainingMs: number | null;
}

const CadenceContext = createContext<CadenceContextValue | null>(null);
const TimerClockContext = createContext<TimerClockContextValue | null>(null);

interface TimerClockBridgeProps {
  timerDraft: ActiveTimerDraft;
  activeBankName: string | undefined;
  onCountdownComplete: (completedAtMs: number) => void;
  children: React.ReactNode;
}

function TimerClockBridge({
  timerDraft,
  activeBankName,
  onCountdownComplete,
  children,
}: TimerClockBridgeProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const completionGuardRef = useRef<string | null>(null);

  // Sync instantly whenever timerDraft transitions (start/pause/reset/cross-tab update)
  useEffect(() => {
    setNowMs(Date.now());
  }, [
    timerDraft.status,
    timerDraft.mode,
    timerDraft.phase,
    timerDraft.segmentStartedAt,
    timerDraft.accumulatedMs,
    timerDraft.targetDurationMs,
  ]);

  // Lightweight 250ms clock display tick + instant catch-up on phone wake / tab focus
  useEffect(() => {
    if (timerDraft.status !== 'running') return;
    const syncClock = () => setNowMs(Date.now());
    syncClock();
    const id = window.setInterval(syncClock, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncClock);
    window.addEventListener('pageshow', syncClock);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncClock);
      window.removeEventListener('pageshow', syncClock);
    };
  }, [timerDraft.status]);

  // Exact completion wake-up: don't rely on the 250ms display tick.
  // Foreground/screen-on this fires on the second; backgrounded Android
  // Chrome throttles or freezes timers, so completion is then detected
  // on return and back-dated to the true completion instant (see
  // handleCountdownComplete). A PWA cannot guarantee an alert while the
  // screen is locked — that needs a native alarm; keep-screen-awake and
  // notifications are the mitigations offered in Settings.
  useEffect(() => {
    if (timerDraft.status !== 'running' || timerDraft.targetDurationMs === null) return;
    const remaining = timerDraft.targetDurationMs - getElapsedMs(timerDraft, Date.now());
    if (remaining <= 0) return;
    const id = window.setTimeout(() => setNowMs(Date.now()), remaining + 30);
    return () => window.clearTimeout(id);
  }, [timerDraft]);

  const elapsedMs = useMemo(() => getElapsedMs(timerDraft, nowMs), [timerDraft, nowMs]);
  const remainingMs = useMemo(() => getRemainingMs(timerDraft, nowMs), [timerDraft, nowMs]);

  // Mirror active timer in browser tab title
  useEffect(() => {
    if (timerDraft.status === 'idle') {
      document.title = 'HourBank — Mastery Bank & Deliberate Practice Studio';
      return;
    }
    const displayMs = remainingMs !== null ? remainingMs : elapsedMs;
    const clock = formatClock(displayMs, timerDraft.mode === 'stopwatch');
    const label =
      timerDraft.phase !== 'focus'
        ? timerDraft.phase === 'long_break'
          ? 'Long Break'
          : 'Short Break'
        : activeBankName ?? 'Focus';
    document.title = `${clock} · ${label} — HourBank`;
  }, [timerDraft.status, timerDraft.mode, timerDraft.phase, remainingMs, elapsedMs, activeBankName]);

  // Detect countdown completion (15m Starter & Pomodoro)
  useEffect(() => {
    if (!isCountdownComplete(timerDraft, nowMs)) {
      completionGuardRef.current = null;
      return;
    }
    const guardKey = `${timerDraft.sessionOriginStartedAt}_${timerDraft.phase}_${timerDraft.cycleCount}`;
    if (completionGuardRef.current === guardKey) return;
    completionGuardRef.current = guardKey;
    onCountdownComplete(nowMs);
  }, [timerDraft, nowMs, onCountdownComplete]);

  const clockValue = useMemo<TimerClockContextValue>(
    () => ({ nowMs, elapsedMs, remainingMs }),
    [nowMs, elapsedMs, remainingMs],
  );

  return <TimerClockContext.Provider value={clockValue}>{children}</TimerClockContext.Provider>;
}

const DEEP_LINK_VIEWS: AppView[] = ['focus', 'timelog', 'banks', 'insights', 'settings'];

function deepLinkParams(): URLSearchParams | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search);
}

export function CadenceProvider({ children }: { children: React.ReactNode }) {
  // Android app-icon shortcuts deep-link with ?view= / ?action=log.
  const [activeView, setActiveView] = useState<AppView>(() => {
    const view = deepLinkParams()?.get('view') as AppView | null;
    return view && DEEP_LINK_VIEWS.includes(view) ? view : 'focus';
  });

  // Auth state
  // Guests (no persisted Firebase auth) are ready immediately and never
  // download the Firebase SDK. Returning signed-in users load it at once.
  const [authReady, setAuthReady] = useState(() => !browserHasPersistedAuthHint());
  const [user, setUser] = useState<CloudUser | null>(null);
  const isCloudMode = Boolean(user && user.emailVerified);

  // Local guest state (instant load with zero flicker)
  const [guestData, setGuestData] = useState(() => loadGuestWorkspace());
  const [cloudCategories, setCloudCategories] = useState<Category[]>([]);
  const [cloudBanks, setCloudBanks] = useState<MasteryBank[]>([]);
  const [cloudSessions, setCloudSessions] = useState<TimeSession[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState({ cats: false, banks: false, sessions: false });
  const [importDismissedFor, setImportDismissedFor] = useState<string | null>(null);
  const [isImportingLocalData, setIsImportingLocalData] = useState(false);
  const [pendingCloudWrites, setPendingCloudWrites] = useState(0);
  const pendingCloudWritesRef = useRef(0);

  const [preferences, setPreferences] = useState<UserPreferences>(() => loadLocalPreferences());
  const [deviceAlerts, setDeviceAlerts] = useState<DeviceAlertSettings>(() =>
    loadDeviceAlertSettings(),
  );

  // Manual modal & First-visit tutorial
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualModalSession, setManualModalSession] = useState<TimeSession | null>(null);
  const [isTutorialOpen, setIsTutorialOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
      // A shortcut deep link means "take me to X", not onboarding.
      if (params.has('view') || params.has('action')) return false;
    }
    const existingTimer = loadActiveTimerDraft();
    if (existingTimer && existingTimer.status !== 'idle') return false;
    return !hasCompletedOnboarding();
  });

  // Derived active dataset
  const categories = isCloudMode ? cloudCategories : guestData.categories;
  const banks = isCloudMode ? cloudBanks : guestData.banks;
  const sessions = isCloudMode ? cloudSessions : guestData.sessions;
  const isLoadingData =
    isCloudMode && (!cloudLoaded.cats || !cloudLoaded.banks || !cloudLoaded.sessions);

  // Resumable local->cloud import: whatever local records are still missing
  // from the cloud (by id) remain importable, even if an earlier attempt
  // partially succeeded and the cloud is no longer empty. Untouched sample
  // data is never offered.
  const localImportMissing = useMemo(
    () =>
      computeMissingWorkspaceRecords(guestData, {
        categories: cloudCategories,
        banks: cloudBanks,
        sessions: cloudSessions,
      }),
    [guestData, cloudCategories, cloudBanks, cloudSessions],
  );
  const localImportSourceHash = useMemo(
    () =>
      hashRecordIds([
        ...guestData.categories.map((c) => c.id),
        ...guestData.banks.map((b) => b.id),
        ...guestData.sessions.map((s) => s.id),
      ]),
    [guestData],
  );
  const hasLocalDataToImport =
    isCloudMode &&
    !isLoadingData &&
    importDismissedFor !== localImportSourceHash &&
    localImportMissing.total > 0 &&
    !isSampleOnlyWorkspace(guestData);

  // Toast helpers (bridged directly to GlassToaster without redundant React state)
  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'default', action?: ToastAction) => {
      const duration = tone === 'error' ? 6500 : action ? 6000 : 3800;
      const options = {
        duration,
        ...(action
          ? {
              action: {
                label: action.label,
                onAction: () => {
                  action.onClick();
                },
              },
            }
          : {}),
      };
      if (tone === 'success') {
        glassToast.success(text, options);
      } else if (tone === 'error') {
        glassToast.error(text, options);
      } else {
        glassToast(text, options);
      }
    },
    [],
  );

  const dismissToast = useCallback((_id?: string) => {
    glassToast.dismiss();
  }, []);

  const reportCloudSyncError = useCallback(
    (error: unknown, operationType: OperationType, path: string | null): never => {
      pushToast(
        'Sync failed — change not saved. Check your connection and retry.',
        'error',
      );
      return handleFirestoreError(error, operationType, path);
    },
    [pushToast],
  );

  /**
   * Run a cloud write with honest offline feedback. Firestore queues writes
   * in its persistent cache while offline, but the returned promise only
   * resolves on server acknowledgement — awaiting it directly makes save
   * UI look hung forever. While offline we therefore return immediately,
   * count the write as pending (surfaced by the offline indicator and
   * Settings), and toast once everything queued has synced. A later
   * failure is surfaced with an error toast; ids are client-generated, so
   * retrying can never duplicate.
   */
  const runCloudWrite = useCallback(
    async (task: Promise<void>, queuedMessage?: string): Promise<'done' | 'queued'> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        pendingCloudWritesRef.current += 1;
        setPendingCloudWrites(pendingCloudWritesRef.current);
        task.then(
          () => {
            pendingCloudWritesRef.current = Math.max(0, pendingCloudWritesRef.current - 1);
            setPendingCloudWrites(pendingCloudWritesRef.current);
            if (pendingCloudWritesRef.current === 0) {
              pushToast('Back online — changes synced.', 'success');
            }
          },
          () => {
            pendingCloudWritesRef.current = Math.max(0, pendingCloudWritesRef.current - 1);
            setPendingCloudWrites(pendingCloudWritesRef.current);
            pushToast(
              'A queued save failed. Reconnect and retry — nothing duplicated.',
              'error',
            );
          },
        );
        if (queuedMessage) pushToast(queuedMessage);
        return 'queued';
      }
      await task;
      return 'done';
    },
    [pushToast],
  );

  // Apply theme class to <html> before paint & child useEffects (so GlassLens/GlassLayer sample the new palette immediately)
  useLayoutEffect(() => {
    const root = document.documentElement;
    const isDark = preferences.theme === 'dark';
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#121110' : '#F6F5F1');
    }
    saveLocalPreferences(preferences);
  }, [preferences]);

  // --- Lazy cloud layer -------------------------------------------------
  // The Firebase SDK (~645 kB) loads only for returning signed-in users or
  // when someone taps Sign In. Guests get an instant, lighter first load.
  const cloudPromiseRef = useRef<Promise<typeof import('../lib/cloud')> | null>(null);
  const authUnsubRef = useRef<(() => void) | null>(null);

  const loadCloud = useCallback(() => {
    if (!cloudPromiseRef.current) {
      cloudPromiseRef.current = import('../lib/cloud');
    }
    return cloudPromiseRef.current;
  }, []);

  const ensureAuthWatch = useCallback(async () => {
    const cloud = await loadCloud();
    if (!authUnsubRef.current) {
      authUnsubRef.current = cloud.watchAuth({
        onUser: (cloudUser) => {
          setUser(cloudUser);
          setAuthReady(true);
        },
        onRedirectSignedIn: () => {
          setImportDismissedFor(null);
          pushToast('Signed in. Sync on.', 'success');
        },
        onRedirectError: (error) => {
          const code =
            typeof error === 'object' && error !== null && 'code' in error
              ? String((error as { code?: unknown }).code)
              : '';
          if (code === 'auth/unauthorized-domain') {
            pushToast(
              `Add "${window.location.hostname}" under Firebase Console \u2192 Authentication \u2192 Settings \u2192 Authorized domains.`,
              'error',
            );
          }
        },
      });
    }
    return cloud;
  }, [loadCloud, pushToast]);

  // Returning signed-in user (persisted auth hint): load cloud immediately.
  useEffect(() => {
    if (!browserHasPersistedAuthHint()) return;
    let cancelled = false;
    ensureAuthWatch().catch(() => {
      if (!cancelled) {
        setAuthReady(true);
        pushToast('Sync could not start — local workspace.', 'error');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ensureAuthWatch, pushToast]);

  useEffect(
    () => () => {
      authUnsubRef.current?.();
      authUnsubRef.current = null;
    },
    [],
  );

  // Firestore real-time subscriptions (only when authenticated & verified)
  const uid = isCloudMode ? user?.uid : null;
  useEffect(() => {
    if (!authReady || !uid) {
      setCloudLoaded({ cats: false, banks: false, sessions: false });
      return;
    }
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    let loadErrorReported = false;
    const reportCloudLoadError = (error?: unknown) => {
      console.error('Firestore load failed:', getFirestoreErrorCode(error) ?? 'unknown');
      if (loadErrorReported) return;
      loadErrorReported = true;
      pushToast(
        'Sync could not load your workspace. Check connection, reload, or sign in again.',
        'error',
      );
    };

    loadCloud()
      .then((cloud) => {
        if (cancelled) return;
        unsubscribe = cloud.subscribeWorkspace(uid, {
          onCategories: setCloudCategories,
          onBanks: setCloudBanks,
          onSessions: setCloudSessions,
          onPreferences: (patch) => {
            setPreferences((prev) => {
              const merged: Record<string, unknown> = { ...prev };
              for (const [key, value] of Object.entries(patch)) {
                if (value === undefined) continue;
                if (typeof value === 'number' && Number.isNaN(value)) continue;
                merged[key] = value;
              }
              return sanitizePreferences(merged as unknown as UserPreferences);
            });
          },
          onLoadError: reportCloudLoadError,
          onCollectionSettled: (which) =>
            setCloudLoaded((prev) => ({ ...prev, [which]: true })),
        });
      })
      .catch(reportCloudLoadError);

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [authReady, uid, loadCloud, pushToast]);

  // Persist guest workspace whenever it updates
  useEffect(() => {
    saveGuestWorkspace(guestData);
  }, [guestData]);

  // Active Timer State (wall-clock persisted; 250ms tick isolated in TimerClockBridge)
  const [timerDraft, setTimerDraft] = useState<ActiveTimerDraft>(() => {
    const saved = loadActiveTimerDraft();
    if (saved) return saved;
    const firstActive = guestData.banks.find((b) => !b.archived)?.id ?? '';
    return createIdleTimerDraft('starter15', firstActive, loadLocalPreferences());
  });
  const [pendingWrapUp, setPendingWrapUp] = useState<PendingWrapUp | null>(null);

  // Keep timer projectId valid when banks change (e.g., switching to cloud or deleting bank)
  useEffect(() => {
    if (timerDraft.status !== 'idle') return;
    const activeBanks = banks.filter((b) => !b.archived);
    if (activeBanks.length === 0) return;
    const exists = activeBanks.some((b) => b.id === timerDraft.projectId);
    if (!exists) {
      setTimerDraft((prev) => ({ ...prev, projectId: activeBanks[0].id }));
    }
  }, [banks, timerDraft.projectId, timerDraft.status]);

  // Persist timer draft locally
  useEffect(() => {
    saveActiveTimerDraft(timerDraft);
  }, [timerDraft]);

  // Cross-tab synchronization for active timer, preferences, and local guest workspace
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || !event.newValue) return;
      try {
        if (event.key === STORAGE_KEYS.ACTIVE_TIMER) {
          const parsed = sanitizeActiveTimerDraft(JSON.parse(event.newValue));
          if (parsed) {
            setTimerDraft(parsed);
          }
        } else if (event.key === STORAGE_KEYS.PREFERENCES) {
          const parsed = sanitizePreferences(JSON.parse(event.newValue) as UserPreferences);
          setPreferences(parsed);
        } else if (event.key === STORAGE_KEYS.GUEST_DATA) {
          const parsed = sanitizeWorkspaceSnapshot(JSON.parse(event.newValue));
          if (parsed) {
            setGuestData(parsed);
          }
        } else if (event.key === STORAGE_KEYS.DEVICE_ALERTS) {
          const parsed = JSON.parse(event.newValue) as Partial<DeviceAlertSettings>;
          if (parsed && typeof parsed === 'object') {
            setDeviceAlerts({
              keepScreenAwake: Boolean(parsed.keepScreenAwake),
              notificationsEnabled: Boolean(parsed.notificationsEnabled),
            });
          }
        }
      } catch {
        // Ignore malformed cross-tab payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Persist device-local alert settings
  useEffect(() => {
    saveDeviceAlertSettings(deviceAlerts);
  }, [deviceAlerts]);

  // Keep phone screen awake while timer is actively running (releases automatically on pause/stop/hide)
  useEffect(() => {
    if (timerDraft.status !== 'running' || !deviceAlerts.keepScreenAwake) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    type WakeLockSentinelLike = { release: () => Promise<void> };
    const wakeLockApi = (
      navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }
    ).wakeLock;
    if (!wakeLockApi) return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquireWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        sentinel = await wakeLockApi.request('screen');
        if (cancelled && sentinel) {
          void sentinel.release().catch(() => {});
          sentinel = null;
        }
      } catch {
        // Ignore wake lock rejection (e.g. battery saver mode or restricted iframe)
      }
    };

    void acquireWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
    };
  }, [timerDraft.status, deviceAlerts.keepScreenAwake]);

  // Handle countdown completion triggered from TimerClockBridge
  const handleCountdownComplete = useCallback(
    (detectedAtMs: number) => {
      // True completion instant from wall-clock anchors. If Android
      // froze the page (screen lock / app switch), detection can lag
      // completion by minutes; the session must still end when the
      // timer actually finished, not when the phone woke up.
      const completionInstantMs =
        timerDraft.segmentStartedAt !== null && timerDraft.targetDurationMs !== null
          ? timerDraft.segmentStartedAt +
            Math.max(0, timerDraft.targetDurationMs - timerDraft.accumulatedMs)
          : detectedAtMs;
      const completedAtMs = Math.min(detectedAtMs, completionInstantMs);
      const detectedLate = detectedAtMs - completedAtMs > 90_000;
      if (preferences.soundEnabled && !detectedLate) {
        playStudioChime();
        triggerCompletionVibration();
      }
      if (detectedLate) {
        pushToast('Timer finished while you were away.');
      }

      const activeBank = banks.find((b) => b.id === timerDraft.projectId);

      // Break finished -> transition cleanly to next focus cycle
      if (timerDraft.mode === 'pomodoro' && timerDraft.phase !== 'focus') {
        const next = getNextPomodoroState(timerDraft.phase, timerDraft.cycleCount, preferences);
        setTimerDraft(
          createIdleTimerDraft(
            'pomodoro',
            timerDraft.projectId,
            preferences,
            next.phase,
            next.cycleCount,
          ),
        );
        pushToast('Break done.', 'success');
        if (deviceAlerts.notificationsEnabled) {
          void sendTimerNotification(
            'Break Complete — HourBank',
            `Ready for your next focus block${activeBank ? ` on ${activeBank.name}` : ''}.`,
          );
        }
        return;
      }

      // Focus block finished -> open 5-second wrap-up prompt
      const bank = activeBank;
      const elapsedAtFinish = getElapsedMs(timerDraft, completedAtMs);
      const durationSeconds = Math.max(
        1,
        Math.round((timerDraft.targetDurationMs ?? elapsedAtFinish) / 1000),
      );
      const endedAt = completedAtMs;
      const startedAt = Math.min(
        endedAt - durationSeconds * 1000,
        timerDraft.sessionOriginStartedAt ?? endedAt - durationSeconds * 1000,
      );

      let nextPomodoroPhase: ActiveTimerDraft['phase'] | undefined;
      let nextCycleCount: number | undefined;
      if (timerDraft.mode === 'pomodoro') {
        const next = getNextPomodoroState('focus', timerDraft.cycleCount, preferences);
        nextPomodoroPhase = next.phase;
        nextCycleCount = next.cycleCount;
      }

      if (deviceAlerts.notificationsEnabled) {
        const title =
          timerDraft.mode === 'starter15'
            ? `${preferences.starterMinutes}m Starter Complete — HourBank`
            : 'Focus Block Complete — HourBank';
        const body = bank
          ? `${bank.name} is ready to bank—or tap Keep Going to stay in flow.`
          : 'Your focus block is ready to bank.';
        void sendTimerNotification(title, body);
      }

      setTimerDraft((prev) => pauseTimer(prev, endedAt));
      setPendingWrapUp({
        projectId: timerDraft.projectId,
        categoryId: bank?.categoryId ?? categories[0]?.id ?? 'cat_default',
        mode: timerDraft.mode,
        microGoal: timerDraft.microGoal,
        startedAt,
        endedAt,
        durationSeconds,
        fromCompletion: true,
        nextPomodoroPhase,
        nextCycleCount,
      });
    },
    [timerDraft, preferences, deviceAlerts.notificationsEnabled, banks, categories, pushToast],
  );

  // Timer actions
  const setTimerMode = useCallback(
    (mode: TimerMode) => {
      if (timerDraft.status !== 'idle') {
        pushToast('Finish or discard this session first.');
        return;
      }
      setTimerDraft((prev) => ({
        ...prev,
        mode,
        phase: 'focus',
        cycleCount: 1,
        targetDurationMs: getTargetDurationMs(mode, 'focus', preferences),
      }));
    },
    [timerDraft.status, preferences, pushToast],
  );

  const setTimerProject = useCallback((projectId: string) => {
    setTimerDraft((prev) => ({ ...prev, projectId }));
  }, []);

  const setTimerMicroGoal = useCallback((microGoal: string) => {
    setTimerDraft((prev) => ({ ...prev, microGoal: microGoal.slice(0, LIMITS.MICRO_GOAL_MAX) }));
  }, []);

  const startOrResumeTimer = useCallback(() => {
    if (!timerDraft.projectId && timerDraft.phase === 'focus') {
      pushToast('Create or select a bank first.', 'error');
      return;
    }
    if (preferences.soundEnabled) {
      unlockStudioAudio();
    }
    const now = Date.now();
    setTimerDraft((prev) => startTimer(prev, preferences, now));
  }, [timerDraft.projectId, timerDraft.phase, preferences, pushToast]);

  const pauseActiveTimer = useCallback(() => {
    const now = Date.now();
    setTimerDraft((prev) => pauseTimer(prev, now));
  }, []);

  const resetActiveTimer = useCallback(() => {
    setTimerDraft((prev) =>
      createIdleTimerDraft(prev.mode, prev.projectId, preferences, 'focus', 1),
    );
    pushToast('Timer cleared.');
  }, [preferences, pushToast]);

  const skipBreakPhase = useCallback(() => {
    if (timerDraft.mode !== 'pomodoro' || timerDraft.phase === 'focus') return;
    const next = getNextPomodoroState(timerDraft.phase, timerDraft.cycleCount, preferences);
    setTimerDraft(
      createIdleTimerDraft('pomodoro', timerDraft.projectId, preferences, next.phase, next.cycleCount),
    );
  }, [timerDraft.mode, timerDraft.phase, timerDraft.cycleCount, timerDraft.projectId, preferences]);

  const finishActiveTimer = useCallback(() => {
    const now = Date.now();
    const currentElapsed = getElapsedMs(timerDraft, now);
    if (timerDraft.mode === 'pomodoro' && timerDraft.phase !== 'focus') {
      skipBreakPhase();
      return;
    }
    if (currentElapsed < 1000) {
      pushToast('Track at least 1 second first.');
      return;
    }
    const durationSeconds = Math.min(
      LIMITS.MAX_DURATION_SECONDS,
      Math.max(1, Math.round(currentElapsed / 1000)),
    );
    const bank = banks.find((b) => b.id === timerDraft.projectId);
    const startedAt = Math.min(
      now - durationSeconds * 1000,
      timerDraft.sessionOriginStartedAt ?? now - durationSeconds * 1000,
    );
    setTimerDraft((prev) => pauseTimer(prev, now));
    setPendingWrapUp({
      projectId: timerDraft.projectId,
      categoryId: bank?.categoryId ?? categories[0]?.id ?? 'cat_default',
      mode: timerDraft.mode,
      microGoal: timerDraft.microGoal,
      startedAt,
      endedAt: now,
      durationSeconds,
      fromCompletion: false,
    });
  }, [timerDraft, banks, categories, pushToast, skipBreakPhase]);

  const launchBankInFocus = useCallback(
    (projectId: string, mode?: TimerMode, microGoal?: string) => {
      const chosenMode = mode ?? timerDraft.mode;
      if (timerDraft.status === 'idle') {
        setTimerDraft({
          ...createIdleTimerDraft(chosenMode, projectId, preferences),
          microGoal: microGoal ?? '',
        });
      } else if (timerDraft.projectId !== projectId) {
        const activeBankName =
          banks.find((b) => b.id === timerDraft.projectId)?.name ?? 'your current bank';
        pushToast(
          `Finish or reset the timer on "${activeBankName}" first.`,
        );
      } else if (microGoal && !timerDraft.microGoal) {
        setTimerDraft((prev) => ({
          ...prev,
          microGoal,
        }));
      }
      setActiveView('focus');
    },
    [timerDraft.mode, timerDraft.status, timerDraft.projectId, timerDraft.microGoal, banks, preferences, pushToast],
  );

  const startBankNow = useCallback(
    (projectId: string, mode: TimerMode = 'starter15', microGoal?: string) => {
      if (timerDraft.status !== 'idle') {
        launchBankInFocus(projectId, mode, microGoal);
        return;
      }
      if (preferences.soundEnabled) unlockStudioAudio();
      const draft = {
        ...createIdleTimerDraft(mode, projectId, preferences),
        microGoal: (microGoal ?? '').slice(0, LIMITS.MICRO_GOAL_MAX),
      };
      setTimerDraft(startTimer(draft, preferences, Date.now()));
      setActiveView('focus');
    },
    [timerDraft.status, preferences, launchBankInFocus],
  );

  // CRUD Implementations (Unified Cloud + Local Guest)
  const createCategory = useCallback(
    async (input: { name: string; color: string }): Promise<Category> => {
      const now = Date.now();
      const id = createEntityId('cat');
      const name = sanitizeText(input.name, LIMITS.CATEGORY_NAME_MAX);
      const sortOrder = categories.length;
      const newCat: Category = {
        id,
        name,
        color: input.color,
        sortOrder,
        createdAtMs: now,
        updatedAtMs: now,
      };

      if (uid) {
        const path = `users/${uid}/categories/${id}`;
        try {
          await runCloudWrite((await loadCloud()).createDoc(path, {
            id,
            ownerId: uid,
            name,
            color: input.color,
            sortOrder,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.CREATE, path);
        }
      } else {
        setGuestData((prev) => ({ ...prev, categories: [...prev.categories, newCat] }));
      }
      pushToast(`Category "${name}" created.`, 'success');
      return newCat;
    },
    [categories.length, uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const updateCategory = useCallback(
    async (id: string, input: { name: string; color: string }) => {
      const name = sanitizeText(input.name, LIMITS.CATEGORY_NAME_MAX);
      const now = Date.now();
      if (uid) {
        const path = `users/${uid}/categories/${id}`;
        try {
          await runCloudWrite((await loadCloud()).updateDocFields(path, {
            name,
            color: input.color,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.UPDATE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === id ? { ...c, name, color: input.color, updatedAtMs: now } : c,
          ),
        }));
      }
      pushToast(`Updated category "${name}".`, 'success');
    },
    [uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const hasBanks = banks.some((b) => b.categoryId === id);
      if (hasBanks) {
        pushToast('Move or delete its banks first.', 'error');
        return;
      }
      if (uid) {
        const path = `users/${uid}/categories/${id}`;
        try {
          await runCloudWrite((await loadCloud()).deleteDocAt(path));
        } catch (error) {
          reportCloudSyncError(error, OperationType.DELETE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          categories: prev.categories.filter((c) => c.id !== id),
        }));
      }
      pushToast('Category removed.');
    },
    [banks, uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const createBank = useCallback(
    async (
      input: {
        name: string;
        categoryId: string;
        kind: BankKind;
        color: string;
        targetHours: number;
        sprintHours: number;
        nextTinyStep: string;
      },
      options?: { silent?: boolean },
    ): Promise<MasteryBank> => {
      const now = Date.now();
      const id = createEntityId('bank');
      const name = sanitizeText(input.name, LIMITS.BANK_NAME_MAX);
      const nextTinyStep = sanitizeText(input.nextTinyStep, LIMITS.NEXT_TINY_STEP_MAX);
      const targetTotalMinutes = Math.round(input.targetHours * 60);
      const sprintSizeMinutes = Math.round(input.sprintHours * 60);

      const newBank: MasteryBank = {
        id,
        categoryId: input.categoryId,
        name,
        kind: input.kind,
        color: input.color,
        targetTotalMinutes,
        sprintSizeMinutes,
        nextTinyStep,
        archived: false,
        createdAtMs: now,
        updatedAtMs: now,
      };

      if (uid) {
        const path = `users/${uid}/projects/${id}`;
        try {
          await runCloudWrite((await loadCloud()).createDoc(path, {
            id,
            ownerId: uid,
            categoryId: input.categoryId,
            name,
            kind: input.kind,
            color: input.color,
            targetTotalMinutes,
            sprintSizeMinutes,
            nextTinyStep,
            archived: false,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.CREATE, path);
        }
      } else {
        setGuestData((prev) => ({ ...prev, banks: [newBank, ...prev.banks] }));
      }
      if (!options?.silent) {
        pushToast(`Created ${input.targetHours}h bank "${name}".`, 'success');
      }
      return newBank;
    },
    [uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const updateBank = useCallback(
    async (
      id: string,
      input: {
        name: string;
        categoryId: string;
        kind: BankKind;
        color: string;
        targetHours: number;
        sprintHours: number;
        nextTinyStep: string;
        archived: boolean;
      },
    ) => {
      const now = Date.now();
      const name = sanitizeText(input.name, LIMITS.BANK_NAME_MAX);
      const nextTinyStep = sanitizeText(input.nextTinyStep, LIMITS.NEXT_TINY_STEP_MAX);
      const targetTotalMinutes = Math.round(input.targetHours * 60);
      const sprintSizeMinutes = Math.round(input.sprintHours * 60);

      if (uid) {
        const path = `users/${uid}/projects/${id}`;
        try {
          await runCloudWrite((await loadCloud()).updateDocFields(path, {
            categoryId: input.categoryId,
            name,
            kind: input.kind,
            color: input.color,
            targetTotalMinutes,
            sprintSizeMinutes,
            nextTinyStep,
            archived: input.archived,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.UPDATE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          banks: prev.banks.map((b) =>
            b.id === id
              ? {
                  ...b,
                  categoryId: input.categoryId,
                  name,
                  kind: input.kind,
                  color: input.color,
                  targetTotalMinutes,
                  sprintSizeMinutes,
                  nextTinyStep,
                  archived: input.archived,
                  updatedAtMs: now,
                }
              : b,
          ),
        }));
      }
      pushToast(`Updated "${name}".`, 'success');
    },
    [uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const setBankArchivedState = useCallback(
    async (
      id: string,
      archived: boolean,
      bankName: string,
      showUndo: boolean,
      silent = false,
    ) => {
      const now = Date.now();
      if (uid) {
        const path = `users/${uid}/projects/${id}`;
        try {
          await runCloudWrite((await loadCloud()).updateDocFields(path, {
            archived,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.UPDATE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          banks: prev.banks.map((b) =>
            b.id === id ? { ...b, archived, updatedAtMs: now } : b,
          ),
        }));
      }
      if (!silent) {
        pushToast(
          archived ? `Archived "${bankName}".` : `Restored "${bankName}".`,
          'default',
          showUndo
            ? {
                label: 'Undo',
                onClick: () => {
                  void setBankArchivedState(id, !archived, bankName, false);
                },
              }
            : undefined,
        );
      }
    },
    [uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const toggleArchiveBank = useCallback(
    async (id: string) => {
      const bank = banks.find((b) => b.id === id);
      if (!bank) return;
      await setBankArchivedState(id, !bank.archived, bank.name, true);
    },
    [banks, setBankArchivedState],
  );

  const startNextRoundBank = useCallback(
    async (id: string): Promise<MasteryBank | null> => {
      const source = banks.find((b) => b.id === id);
      if (!source) return null;

      const targetHours = Math.max(1, Math.round((source.targetTotalMinutes / 60) * 10) / 10);
      const sprintHours = Math.max(1, Math.round((source.sprintSizeMinutes / 60) * 10) / 10);
      const nextName = getNextRoundBankName(source.name, LIMITS.BANK_NAME_MAX);

      const created = await createBank(
        {
          name: nextName,
          categoryId: source.categoryId,
          kind: source.kind,
          color: source.color,
          targetHours,
          sprintHours,
          nextTinyStep: source.nextTinyStep,
        },
        { silent: true },
      );

      if (!source.archived) {
        await setBankArchivedState(source.id, true, source.name, false, true);
      }

      if (timerDraft.status === 'idle') {
        setTimerDraft(createIdleTimerDraft(timerDraft.mode, created.id, preferences));
      }

      pushToast(`Next round: "${nextName}".`, 'success');
      return created;
    },
    [banks, createBank, setBankArchivedState, timerDraft.status, timerDraft.mode, preferences, pushToast],
  );

  const deleteBank = useCallback(
    async (id: string) => {
      const bank = banks.find((b) => b.id === id);
      const relatedSessions = sessions.filter((s) => s.projectId === id);

      // Guard: cleanly reset active timer or pending wrap-up if targeting the deleted bank
      if (timerDraft.projectId === id) {
        const fallbackBankId = banks.find((b) => b.id !== id && !b.archived)?.id ?? '';
        setTimerDraft(createIdleTimerDraft(timerDraft.mode, fallbackBankId, preferences));
      }
      if (pendingWrapUp?.projectId === id) {
        setPendingWrapUp(null);
      }

      if (uid) {
        const path = `users/${uid}/projects/${id}`;
        try {
          const cloud = await loadCloud();
          // Sessions first, bank last, so a partial failure cannot orphan sessions.
          await runCloudWrite(cloud.deleteDocs([
            ...relatedSessions.map((sess) => `users/${uid}/sessions/${sess.id}`),
            path,
          ]));
        } catch (error) {
          reportCloudSyncError(error, OperationType.DELETE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          banks: prev.banks.filter((b) => b.id !== id),
          sessions: prev.sessions.filter((s) => s.projectId !== id),
        }));
      }
      pushToast(`Deleted "${bank?.name ?? 'Mastery Bank'}".`);
    },
    [banks, sessions, timerDraft.projectId, timerDraft.mode, pendingWrapUp, preferences, uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const createManualSession = useCallback(
    async (input: {
      projectId: string;
      mode: TrackingMode;
      quality: SessionQuality;
      microGoal: string;
      note: string;
      startedAt: number;
      endedAt: number;
      durationSeconds: number;
      nextTinyStep?: string;
    }) => {
      const bank = banks.find((b) => b.id === input.projectId);
      if (!bank) {
        pushToast('That bank no longer exists.', 'error');
        return;
      }
      const now = Date.now();
      const id = createEntityId('sess');
      const microGoal = sanitizeText(input.microGoal, LIMITS.MICRO_GOAL_MAX);
      const note = sanitizeText(input.note, LIMITS.NOTE_MAX);
      const nextStepClean =
        typeof input.nextTinyStep === 'string'
          ? sanitizeText(input.nextTinyStep, LIMITS.NEXT_TINY_STEP_MAX)
          : undefined;

      const newSession: TimeSession = {
        id,
        projectId: bank.id,
        categoryId: bank.categoryId,
        mode: input.mode,
        quality: input.quality,
        microGoal,
        note,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        durationSeconds: Math.round(input.durationSeconds),
        createdAtMs: now,
        updatedAtMs: now,
      };

      if (uid) {
        const path = `users/${uid}/sessions/${id}`;
        try {
          await runCloudWrite((await loadCloud()).createDoc(path, {
            id,
            ownerId: uid,
            projectId: bank.id,
            categoryId: bank.categoryId,
            mode: input.mode,
            quality: input.quality,
            microGoal,
            note,
            startedAt: input.startedAt,
            endedAt: input.endedAt,
            durationSeconds: Math.round(input.durationSeconds),
          }));
          if (nextStepClean !== undefined && nextStepClean !== bank.nextTinyStep) {
            await runCloudWrite((await loadCloud()).updateDocFields(`users/${uid}/projects/${bank.id}`, {
              nextTinyStep: nextStepClean,
            }));
          }
        } catch (error) {
          reportCloudSyncError(error, OperationType.CREATE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          banks:
            nextStepClean !== undefined && nextStepClean !== bank.nextTinyStep
              ? prev.banks.map((b) =>
                  b.id === bank.id ? { ...b, nextTinyStep: nextStepClean, updatedAtMs: now } : b,
                )
              : prev.banks,
          sessions: [newSession, ...prev.sessions].sort((a, b) => b.startedAt - a.startedAt),
        }));
      }
      pushToast(`Banked into "${bank.name}".`, 'success');
    },
    [banks, uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const updateSession = useCallback(
    async (
      id: string,
      input: {
        projectId: string;
        mode: TrackingMode;
        quality: SessionQuality;
        microGoal: string;
        note: string;
        startedAt: number;
        endedAt: number;
        durationSeconds: number;
      },
    ) => {
      const bank = banks.find((b) => b.id === input.projectId);
      if (!bank) return;
      const now = Date.now();
      const microGoal = sanitizeText(input.microGoal, LIMITS.MICRO_GOAL_MAX);
      const note = sanitizeText(input.note, LIMITS.NOTE_MAX);

      if (uid) {
        const path = `users/${uid}/sessions/${id}`;
        try {
          await runCloudWrite((await loadCloud()).updateDocFields(path, {
            projectId: bank.id,
            categoryId: bank.categoryId,
            mode: input.mode,
            quality: input.quality,
            microGoal,
            note,
            startedAt: input.startedAt,
            endedAt: input.endedAt,
            durationSeconds: Math.round(input.durationSeconds),
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.UPDATE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          sessions: prev.sessions
            .map((s) =>
              s.id === id
                ? {
                    ...s,
                    projectId: bank.id,
                    categoryId: bank.categoryId,
                    mode: input.mode,
                    quality: input.quality,
                    microGoal,
                    note,
                    startedAt: input.startedAt,
                    endedAt: input.endedAt,
                    durationSeconds: Math.round(input.durationSeconds),
                    updatedAtMs: now,
                  }
                : s,
            )
            .sort((a, b) => b.startedAt - a.startedAt),
        }));
      }
      pushToast('Session updated.', 'success');
    },
    [banks, uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const restoreDeletedSession = useCallback(
    async (sess: TimeSession) => {
      if (uid) {
        const path = `users/${uid}/sessions/${sess.id}`;
        try {
          await runCloudWrite((await loadCloud()).createDoc(path, {
            id: sess.id,
            ownerId: uid,
            projectId: sess.projectId,
            categoryId: sess.categoryId,
            mode: sess.mode,
            quality: sess.quality,
            microGoal: sess.microGoal,
            note: sess.note,
            startedAt: sess.startedAt,
            endedAt: sess.endedAt,
            durationSeconds: sess.durationSeconds,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.CREATE, path);
        }
      } else {
        setGuestData((prev) => {
          if (prev.sessions.some((s) => s.id === sess.id)) return prev;
          return {
            ...prev,
            sessions: [sess, ...prev.sessions].sort((a, b) => b.startedAt - a.startedAt),
          };
        });
      }
      pushToast('Session restored.', 'success');
    },
    [uid, loadCloud, pushToast, reportCloudSyncError],
  );

  const deleteSession = useCallback(
    async (id: string) => {
      const target = sessions.find((s) => s.id === id) ?? null;
      if (uid) {
        const path = `users/${uid}/sessions/${id}`;
        try {
          await runCloudWrite((await loadCloud()).deleteDocAt(path));
        } catch (error) {
          reportCloudSyncError(error, OperationType.DELETE, path);
        }
      } else {
        setGuestData((prev) => ({
          ...prev,
          sessions: prev.sessions.filter((s) => s.id !== id),
        }));
      }
      pushToast(
        'Session deleted.',
        'default',
        target
          ? {
              label: 'Undo',
              onClick: () => {
                void restoreDeletedSession(target);
              },
            }
          : undefined,
      );
    },
    [sessions, uid, loadCloud, pushToast, reportCloudSyncError, restoreDeletedSession],
  );

  // Wrap-Up completion (saves session + updates project's Next Tiny Step in one write + resets/advances timer)
  const completeWrapUp = useCallback(
    async (payload: { quality: SessionQuality; note: string; nextTinyStep: string }) => {
      if (!pendingWrapUp) return;

      await createManualSession({
        projectId: pendingWrapUp.projectId,
        mode: pendingWrapUp.mode,
        quality: payload.quality,
        microGoal: pendingWrapUp.microGoal,
        note: payload.note,
        startedAt: pendingWrapUp.startedAt,
        endedAt: pendingWrapUp.endedAt,
        durationSeconds: pendingWrapUp.durationSeconds,
        nextTinyStep: payload.nextTinyStep,
      });

      // Advance Pomodoro into break if completed naturally, otherwise reset to idle
      if (pendingWrapUp.nextPomodoroPhase && pendingWrapUp.nextCycleCount) {
        setTimerDraft(
          createIdleTimerDraft(
            'pomodoro',
            pendingWrapUp.projectId,
            preferences,
            pendingWrapUp.nextPomodoroPhase,
            pendingWrapUp.nextCycleCount,
          ),
        );
      } else {
        setTimerDraft(createIdleTimerDraft(pendingWrapUp.mode, pendingWrapUp.projectId, preferences));
      }

      setPendingWrapUp(null);
    },
    [pendingWrapUp, createManualSession, preferences],
  );

  const keepGoingFromWrapUp = useCallback(() => {
    if (!pendingWrapUp) return;
    const now = Date.now();
    setTimerDraft((prev) => continueStarterAsStopwatch(prev, now));
    setPendingWrapUp(null);
    pushToast('Continuing in Stopwatch.', 'success');
  }, [pendingWrapUp, pushToast]);

  const discardWrapUp = useCallback(() => {
    if (!pendingWrapUp) return;
    setTimerDraft(createIdleTimerDraft(pendingWrapUp.mode, pendingWrapUp.projectId, preferences));
    setPendingWrapUp(null);
    pushToast('Session discarded.');
  }, [pendingWrapUp, preferences, pushToast]);

  // Preferences
  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = sanitizePreferences({ ...preferences, ...patch });
      setPreferences(next);
      // Update idle countdown duration if user edited starter/pomodoro minutes
      setTimerDraft((prev) => {
        if (prev.status !== 'idle') return prev;
        return {
          ...prev,
          targetDurationMs: getTargetDurationMs(prev.mode, prev.phase, next),
        };
      });

      if (uid) {
        const path = `users/${uid}/settings/preferences`;
        try {
          await runCloudWrite((await loadCloud()).setDocFields(path, {
            ownerId: uid,
            ...next,
          }));
        } catch (error) {
          reportCloudSyncError(error, OperationType.WRITE, path);
        }
      }
    },
    [preferences, uid, loadCloud, reportCloudSyncError],
  );

  const updateDeviceAlerts = useCallback(
    async (patch: Partial<DeviceAlertSettings>) => {
      if (patch.notificationsEnabled === true) {
        const perm = await requestNotificationPermission();
        if (perm === 'unsupported') {
          pushToast('Notifications not supported here.', 'error');
          setDeviceAlerts((prev) => ({ ...prev, ...patch, notificationsEnabled: false }));
          return;
        }
        if (perm !== 'granted') {
          pushToast(
            'Notifications blocked — allow them in browser settings.',
            'error',
          );
          setDeviceAlerts((prev) => ({ ...prev, ...patch, notificationsEnabled: false }));
          return;
        }
        setDeviceAlerts((prev) => ({ ...prev, ...patch, notificationsEnabled: true }));
        pushToast('Notifications on.', 'success');
        return;
      }

      setDeviceAlerts((prev) => ({ ...prev, ...patch }));
    },
    [pushToast],
  );

  const toggleTheme = useCallback(() => {
    const nextTheme = preferences.theme === 'dark' ? 'light' : 'dark';
    void updatePreferences({ theme: nextTheme });
  }, [preferences.theme, updatePreferences]);

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    try {
      const cloud = await ensureAuthWatch();
      const result = await cloud.signInWithGoogle();
      if (result === 'signed-in') {
        setImportDismissedFor(null);
        pushToast('Signed in. Sync on.', 'success');
      }
      // 'redirecting': the page is navigating away; watchAuth recovers on return.
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (code === 'auth/unauthorized-domain') {
        pushToast(
          `Add "${window.location.hostname}" under Firebase Console \u2192 Authentication \u2192 Settings \u2192 Authorized domains.`,
          'error',
        );
        return;
      }
      if (!msg.includes('popup-closed-by-user') && code !== 'auth/cancelled-popup-request') {
        pushToast('Sign-in failed.', 'error');
      }
    }
  }, [ensureAuthWatch, pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      const cloud = await loadCloud();
      await cloud.signOutUser();
      pushToast('Signed out — local workspace.');
    } catch {
      pushToast('Could not sign out cleanly.', 'error');
    }
  }, [loadCloud, pushToast]);

  // Clear the resumable-import marker once the cloud verifiably contains
  // every local record for this account.
  useEffect(() => {
    if (!uid || isLoadingData || localImportMissing.total > 0) return;
    const marker = loadCloudImportMarker();
    if (marker && marker.accountHash === hashRecordIds([uid])) {
      clearCloudImportMarker();
    }
  }, [uid, isLoadingData, localImportMissing.total]);

  const importLocalToCloud = useCallback(async () => {
    if (!uid || isImportingLocalData) return;
    const missing = localImportMissing;
    if (missing.total === 0) {
      clearCloudImportMarker();
      pushToast('Already synced.', 'success');
      return;
    }
    const accountHash = hashRecordIds([uid]);
    const existingMarker = loadCloudImportMarker();
    saveCloudImportMarker({
      accountHash,
      sourceHash: localImportSourceHash,
      startedAtMs:
        existingMarker?.accountHash === accountHash ? existingMarker.startedAtMs : Date.now(),
      updatedAtMs: Date.now(),
      remaining: missing.total,
    });
    setIsImportingLocalData(true);
    try {
      const cloud = await loadCloud();
      // Only missing records are written, so retrying after a partial
      // failure can never duplicate or overwrite what already arrived.
      const result = await runCloudWrite(
        cloud.importWorkspace(uid, missing),
        `Offline — importing ${missing.total} local record${missing.total === 1 ? '' : 's'} is queued and will finish when you reconnect.`,
      );
      if (result === 'done') {
        saveCloudImportMarker({
          accountHash,
          sourceHash: localImportSourceHash,
          startedAtMs: existingMarker?.startedAtMs ?? Date.now(),
          updatedAtMs: Date.now(),
          remaining: 0,
        });
        setImportDismissedFor(localImportSourceHash);
        pushToast(
          `Imported ${missing.total} record${missing.total === 1 ? '' : 's'}.`,
          'success',
        );
      }
    } catch (error) {
      console.error('Local-to-cloud import failed:', getFirestoreErrorCode(error) ?? 'unknown');
      saveCloudImportMarker({
        accountHash,
        sourceHash: localImportSourceHash,
        startedAtMs: existingMarker?.startedAtMs ?? Date.now(),
        updatedAtMs: Date.now(),
        remaining: missing.total,
      });
      pushToast(
        'Import did not finish. Local data untouched — tap Import to retry.',
        'error',
        { label: 'Retry', onClick: () => void importLocalToCloudRef.current() },
      );
    } finally {
      setIsImportingLocalData(false);
    }
  }, [
    uid,
    isImportingLocalData,
    localImportMissing,
    localImportSourceHash,
    loadCloud,
    pushToast,
    runCloudWrite,
  ]);
  const importLocalToCloudRef = useRef(importLocalToCloud);
  importLocalToCloudRef.current = importLocalToCloud;

  const dismissImportPrompt = useCallback(() => {
    setImportDismissedFor(localImportSourceHash);
  }, [localImportSourceHash]);

  const applyBackupImport = useCallback(
    async (request: BackupImportRequest): Promise<boolean> => {
      const { mode, incoming, added, finalWorkspace } = request;

      // A running/paused timer keeps going if its bank survives the import;
      // otherwise it is parked on the first available bank instead of
      // pointing at a deleted record. A pending wrap-up for a removed bank
      // is discarded rather than banking into a ghost.
      const finalBankIds = new Set(finalWorkspace.banks.map((b) => b.id));
      if (pendingWrapUp && !finalBankIds.has(pendingWrapUp.projectId)) {
        setPendingWrapUp(null);
      }
      if (timerDraft.projectId && !finalBankIds.has(timerDraft.projectId)) {
        const fallback = finalWorkspace.banks.find((b) => !b.archived)?.id ?? '';
        setTimerDraft(createIdleTimerDraft(timerDraft.mode, fallback, preferences));
        if (timerDraft.status !== 'idle') {
          pushToast('Timer reset — its bank is not in the imported workspace.');
        }
      }

      try {
        if (!uid) {
          setGuestData(finalWorkspace);
          if (mode === 'replace') {
            if (request.preferences) setPreferences(sanitizePreferences(request.preferences));
            if (request.deviceAlerts) setDeviceAlerts(request.deviceAlerts);
          }
          pushToast(
            mode === 'merge'
              ? added.total === 0
                ? 'That backup is already fully in your workspace — nothing to add.'
                : `Merged backup: added ${added.total} record${added.total === 1 ? '' : 's'}. Existing records were kept.`
              : 'Workspace replaced from backup.',
            'success',
          );
          return true;
        }

        const cloud = await loadCloud();
        const task = (async () => {
          if (mode === 'merge') {
            if (added.total > 0) await cloud.importWorkspace(uid, added);
          } else {
            await cloud.writeWorkspace(uid, incoming, {
              categoryIds: new Set(cloudCategories.map((c) => c.id)),
              bankIds: new Set(cloudBanks.map((b) => b.id)),
              sessionIds: new Set(cloudSessions.map((s) => s.id)),
            });
            const incomingCategoryIds = new Set(incoming.categories.map((c) => c.id));
            const incomingBankIds = new Set(incoming.banks.map((b) => b.id));
            const incomingSessionIds = new Set(incoming.sessions.map((s) => s.id));
            // Sessions first, then banks, then categories: a partial
            // failure leaves no orphans and retrying replace is safe.
            await runCloudWrite(cloud.deleteDocs([
              ...cloudSessions
                .filter((s) => !incomingSessionIds.has(s.id))
                .map((s) => `users/${uid}/sessions/${s.id}`),
              ...cloudBanks
                .filter((b) => !incomingBankIds.has(b.id))
                .map((b) => `users/${uid}/projects/${b.id}`),
              ...cloudCategories
                .filter((c) => !incomingCategoryIds.has(c.id))
                .map((c) => `users/${uid}/categories/${c.id}`),
            ]));
            if (request.preferences) {
              await cloud.setDocFields(`users/${uid}/settings/preferences`, {
                ownerId: uid,
                ...sanitizePreferences(request.preferences),
              });
            }
          }
        })();
        const result = await runCloudWrite(
          task,
          'Offline — the backup import is queued and will finish syncing when you reconnect.',
        );
        if (mode === 'replace' && request.preferences) {
          setPreferences(sanitizePreferences(request.preferences));
        }
        if (mode === 'replace' && request.deviceAlerts) {
          setDeviceAlerts(request.deviceAlerts);
        }
        if (result === 'done') {
          pushToast(
            mode === 'merge'
              ? added.total === 0
                ? 'That backup is already fully in your cloud workspace — nothing to add.'
                : `Merged backup into your cloud workspace: added ${added.total} record${added.total === 1 ? '' : 's'}.`
              : 'Cloud workspace replaced from backup.',
            'success',
          );
        }
        return true;
      } catch (error) {
        console.error('Backup import failed:', getFirestoreErrorCode(error) ?? 'unknown');
        pushToast(
          'Backup import failed. Nothing overwritten — check connection and retry.',
          'error',
        );
        return false;
      }
    },
    [
      uid,
      cloudCategories,
      cloudBanks,
      cloudSessions,
      timerDraft,
      pendingWrapUp,
      preferences,
      loadCloud,
      pushToast,
      runCloudWrite,
    ],
  );

  const resetGuestSampleData = useCallback(
    (empty = false) => {
      if (isCloudMode) return;
      const next = empty ? { categories: [], banks: [], sessions: [] } : createSeedWorkspace();
      setGuestData(next);
      setPendingWrapUp(null);
      setTimerDraft(
        createIdleTimerDraft(
          timerDraft.mode,
          next.banks.find((b) => !b.archived)?.id ?? '',
          preferences,
        ),
      );
      clearCloudImportMarker();
      pushToast(empty ? 'Cleared local workspace.' : 'Restored sample Mastery Banks.', empty ? 'default' : 'success');
    },
    [isCloudMode, timerDraft.mode, preferences, pushToast],
  );

  const openManualModal = useCallback((sessionToEdit?: TimeSession | null) => {
    setManualModalSession(sessionToEdit ?? null);
    setIsManualModalOpen(true);
  }, []);

  const closeManualModal = useCallback(() => {
    setIsManualModalOpen(false);
    setManualModalSession(null);
  }, []);

  const openTutorial = useCallback(() => {
    setIsTutorialOpen(true);
  }, []);

  const closeTutorial = useCallback(() => {
    markOnboardingCompleted(true);
    setIsTutorialOpen(false);
  }, []);

  // Consume shortcut deep links once, then clean the URL (preserving
  // history.state so back-layer sentinels stay valid) so refresh or
  // Back never re-triggers the action.
  const deepLinkConsumedRef = useRef(false);
  useEffect(() => {
    if (deepLinkConsumedRef.current) return;
    deepLinkConsumedRef.current = true;
    const params = deepLinkParams();
    if (!params || (!params.has('view') && !params.has('action'))) return;
    if (params.get('action') === 'log') openManualModal(null);
    params.delete('view');
    params.delete('action');
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + (query ? `?${query}` : '') + window.location.hash,
    );
  }, [openManualModal]);

  const activeBankName = useMemo(
    () => banks.find((b) => b.id === timerDraft.projectId)?.name,
    [banks, timerDraft.projectId],
  );

  const value = useMemo<CadenceContextValue>(
    () => ({
      activeView,
      setActiveView,
      authReady,
      user,
      isCloudMode,
      isLoadingData,
      hasLocalDataToImport,
      localImportMissing,
      isImportingLocalData,
      pendingCloudWrites,
      signInWithGoogle,
      signOutUser,
      importLocalToCloud,
      dismissImportPrompt,
      applyBackupImport,
      categories,
      banks,
      sessions,
      preferences,
      timerDraft,
      pendingWrapUp,
      setTimerMode,
      setTimerProject,
      setTimerMicroGoal,
      startOrResumeTimer,
      pauseActiveTimer,
      resetActiveTimer,
      finishActiveTimer,
      skipBreakPhase,
      launchBankInFocus,
      startBankNow,
      completeWrapUp,
      keepGoingFromWrapUp,
      discardWrapUp,
      createCategory,
      updateCategory,
      deleteCategory,
      createBank,
      updateBank,
      toggleArchiveBank,
      startNextRoundBank,
      deleteBank,
      createManualSession,
      updateSession,
      deleteSession,
      updatePreferences,
      deviceAlerts,
      updateDeviceAlerts,
      toggleTheme,
      resetGuestSampleData,
      manualModalSession,
      isManualModalOpen,
      openManualModal,
      closeManualModal,
      isTutorialOpen,
      openTutorial,
      closeTutorial,
      pushToast,
      dismissToast,
    }),
    [
      activeView,
      authReady,
      user,
      isCloudMode,
      isLoadingData,
      hasLocalDataToImport,
      localImportMissing,
      isImportingLocalData,
      pendingCloudWrites,
      signInWithGoogle,
      signOutUser,
      importLocalToCloud,
      dismissImportPrompt,
      applyBackupImport,
      categories,
      banks,
      sessions,
      preferences,
      timerDraft,
      pendingWrapUp,
      setTimerMode,
      setTimerProject,
      setTimerMicroGoal,
      startOrResumeTimer,
      pauseActiveTimer,
      resetActiveTimer,
      finishActiveTimer,
      skipBreakPhase,
      launchBankInFocus,
      startBankNow,
      completeWrapUp,
      keepGoingFromWrapUp,
      discardWrapUp,
      createCategory,
      updateCategory,
      deleteCategory,
      createBank,
      updateBank,
      toggleArchiveBank,
      startNextRoundBank,
      deleteBank,
      createManualSession,
      updateSession,
      deleteSession,
      updatePreferences,
      deviceAlerts,
      updateDeviceAlerts,
      toggleTheme,
      resetGuestSampleData,
      manualModalSession,
      isManualModalOpen,
      openManualModal,
      closeManualModal,
      isTutorialOpen,
      openTutorial,
      closeTutorial,
      pushToast,
      dismissToast,
    ],
  );

  return (
    <CadenceContext.Provider value={value}>
      <TimerClockBridge
        timerDraft={timerDraft}
        activeBankName={activeBankName}
        onCountdownComplete={handleCountdownComplete}
      >
        {children}
      </TimerClockBridge>
    </CadenceContext.Provider>
  );
}

export function useCadence(): CadenceContextValue {
  const ctx = useContext(CadenceContext);
  if (!ctx) throw new Error('useCadence must be used inside CadenceProvider');
  return ctx;
}

export function useTimerClock(): TimerClockContextValue {
  const ctx = useContext(TimerClockContext);
  if (!ctx) throw new Error('useTimerClock must be used inside CadenceProvider');
  return ctx;
}
