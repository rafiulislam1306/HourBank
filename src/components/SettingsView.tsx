import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Sun,
  Moon,
  Cloud,
  LogOut,
  LogIn,
  UploadCloud,
  RotateCcw,
  Smartphone,
  BookOpen,
  HelpCircle,
  Download,
  FileUp,
  ShieldCheck,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { getNotificationPermissionState, playStudioChime } from '../lib/sound';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { StudioCard, SECONDARY_GLASS_BTN, TINTED_GLASS_INPUT } from './StudioCard';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import { Switch } from '@/components/ui/glass/GlassSwitch';
import {
  backupFilename,
  createBackup,
  MAX_BACKUP_BYTES,
  parseBackupText,
  planBackupImport,
  serializeBackup,
  type BackupImportMode,
  type ParsedBackup,
} from '../lib/backup';
import { BackupImportDialog } from './BackupImportDialog';

type NumericPrefKey =
  | 'starterMinutes'
  | 'weeklyTargetDays'
  | 'pomodoroFocusMinutes'
  | 'pomodoroShortBreakMinutes'
  | 'pomodoroLongBreakMinutes'
  | 'pomodoroCyclesBeforeLongBreak';

interface SettingsViewProps {
  onOpenGuide?: () => void;
}

export function SettingsView({ onOpenGuide }: SettingsViewProps) {
  const {
    categories,
    banks,
    sessions,
    preferences,
    updatePreferences,
    deviceAlerts,
    updateDeviceAlerts,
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
    applyBackupImport,
    resetGuestSampleData,
    openTutorial,
    pushToast,
  } = useCadence();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<ParsedBackup | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const currentWorkspace = useMemo(
    () => ({ categories, banks, sessions }),
    [categories, banks, sessions],
  );
  const mergePlan = useMemo(
    () =>
      pendingBackup ? planBackupImport(currentWorkspace, pendingBackup.workspace, 'merge') : null,
    [pendingBackup, currentWorkspace],
  );
  const replacePlan = useMemo(
    () =>
      pendingBackup
        ? planBackupImport(currentWorkspace, pendingBackup.workspace, 'replace')
        : null,
    [pendingBackup, currentWorkspace],
  );

  const exportBackup = () => {
    try {
      const backup = createBackup(currentWorkspace, preferences, deviceAlerts);
      const blob = new Blob([serializeBackup(backup)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = backupFilename();
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast(
        `Backup downloaded — ${banks.length} banks and ${sessions.length} sessions. Keep it somewhere safe.`,
        'success',
      );
    } catch {
      pushToast('Backup download failed in this browser. Nothing was changed.', 'error');
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      pushToast('That file is too large to be an HourBank backup (25 MB limit). Nothing was imported.', 'error');
      return;
    }
    try {
      const result = parseBackupText(await file.text());
      if (!result.ok) {
        pushToast(result.error, 'error');
        return;
      }
      setPendingBackup(result.backup);
    } catch {
      pushToast('That file could not be read. Nothing was imported.', 'error');
    }
  };

  const confirmImport = async (mode: BackupImportMode) => {
    if (!pendingBackup || importBusy) return;
    const plan = mode === 'merge' ? mergePlan : replacePlan;
    if (!plan) return;
    setImportBusy(true);
    try {
      const applied = await applyBackupImport({
        mode,
        incoming: pendingBackup.workspace,
        added: plan.added,
        finalWorkspace: plan.finalWorkspace,
        preferences: pendingBackup.preferences,
        deviceAlerts: pendingBackup.deviceAlerts,
      });
      if (applied) setPendingBackup(null);
    } finally {
      setImportBusy(false);
    }
  };
  const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const notificationPermission = getNotificationPermissionState();

  // Local string drafts prevent mid-typing clamping and avoid per-keystroke Firestore writes
  const [drafts, setDrafts] = useState<Record<NumericPrefKey, string>>({
    starterMinutes: String(preferences.starterMinutes),
    weeklyTargetDays: String(preferences.weeklyTargetDays),
    pomodoroFocusMinutes: String(preferences.pomodoroFocusMinutes),
    pomodoroShortBreakMinutes: String(preferences.pomodoroShortBreakMinutes),
    pomodoroLongBreakMinutes: String(preferences.pomodoroLongBreakMinutes),
    pomodoroCyclesBeforeLongBreak: String(preferences.pomodoroCyclesBeforeLongBreak),
  });

  useEffect(() => {
    setDrafts({
      starterMinutes: String(preferences.starterMinutes),
      weeklyTargetDays: String(preferences.weeklyTargetDays),
      pomodoroFocusMinutes: String(preferences.pomodoroFocusMinutes),
      pomodoroShortBreakMinutes: String(preferences.pomodoroShortBreakMinutes),
      pomodoroLongBreakMinutes: String(preferences.pomodoroLongBreakMinutes),
      pomodoroCyclesBeforeLongBreak: String(preferences.pomodoroCyclesBeforeLongBreak),
    });
  }, [
    preferences.starterMinutes,
    preferences.weeklyTargetDays,
    preferences.pomodoroFocusMinutes,
    preferences.pomodoroShortBreakMinutes,
    preferences.pomodoroLongBreakMinutes,
    preferences.pomodoroCyclesBeforeLongBreak,
  ]);

  const commitDraft = (key: NumericPrefKey) => {
    const parsed = parseInt(drafts[key], 10);
    if (Number.isNaN(parsed)) {
      setDrafts((prev) => ({ ...prev, [key]: String(preferences[key]) }));
      return;
    }
    if (parsed === preferences[key]) return;
    void updatePreferences({ [key]: parsed });
  };

  const handleDraftKeyDown = (key: NumericPrefKey, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
      commitDraft(key);
    }
  };

  return (
    <div className="hb-settings max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="hb-page-title">Settings</h1>
        <p className="hb-page-sub">
          Timers, appearance, backup, and cloud sync.
        </p>
      </div>

      {/* Timer &amp; weekly rhythm */}
      <StudioCard className="p-5 sm:p-6 space-y-5">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
            Timer &amp; weekly rhythm
          </h2>
          <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
            Values save automatically when you finish editing and apply to new sessions without
            disturbing a running timer.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-4 sm:gap-4 items-start">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-starter"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294] leading-snug"
              >
                Starter Block (min)
              </label>
              <GlassInput
                id="pref-starter"
                size="md"
                material="tinted"
                type="number"
                min={1}
                max={120}
                clearable={false}
                value={drafts.starterMinutes}
                onValueChange={(val) => setDrafts((prev) => ({ ...prev, starterMinutes: val }))}
                onBlur={() => commitDraft('starterMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('starterMinutes', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
              <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
                Low-friction comeback floor
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-weekly-days"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294] leading-snug"
              >
                Weekly Rhythm (days)
              </label>
              <GlassInput
                id="pref-weekly-days"
                size="md"
                material="tinted"
                type="number"
                min={1}
                max={7}
                clearable={false}
                value={drafts.weeklyTargetDays}
                onValueChange={(val) => setDrafts((prev) => ({ ...prev, weeklyTargetDays: val }))}
                onBlur={() => commitDraft('weeklyTargetDays')}
                onKeyDown={(e) => handleDraftKeyDown('weeklyTargetDays', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
              <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
                {7 - preferences.weeklyTargetDays > 0
                  ? `${7 - preferences.weeklyTargetDays} guilt-free buffer day${7 - preferences.weeklyTargetDays === 1 ? '' : 's'}/wk`
                  : 'Daily rhythm (0 buffer days)'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-cycles"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294] leading-snug"
              >
                Long Break After
              </label>
              <GlassInput
                id="pref-pomo-cycles"
                size="md"
                material="tinted"
                type="number"
                min={2}
                max={8}
                clearable={false}
                value={drafts.pomodoroCyclesBeforeLongBreak}
                onValueChange={(val) =>
                  setDrafts((prev) => ({ ...prev, pomodoroCyclesBeforeLongBreak: val }))
                }
                onBlur={() => commitDraft('pomodoroCyclesBeforeLongBreak')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroCyclesBeforeLongBreak', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
              <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
                Focus blocks before long break
              </p>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-focus"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]"
              >
                Pomodoro Focus (min)
              </label>
              <GlassInput
                id="pref-pomo-focus"
                size="md"
                material="tinted"
                type="number"
                min={5}
                max={120}
                clearable={false}
                value={drafts.pomodoroFocusMinutes}
                onValueChange={(val) =>
                  setDrafts((prev) => ({ ...prev, pomodoroFocusMinutes: val }))
                }
                onBlur={() => commitDraft('pomodoroFocusMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroFocusMinutes', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-short"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]"
              >
                Short Break (min)
              </label>
              <GlassInput
                id="pref-pomo-short"
                size="md"
                material="tinted"
                type="number"
                min={1}
                max={30}
                clearable={false}
                value={drafts.pomodoroShortBreakMinutes}
                onValueChange={(val) =>
                  setDrafts((prev) => ({ ...prev, pomodoroShortBreakMinutes: val }))
                }
                onBlur={() => commitDraft('pomodoroShortBreakMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroShortBreakMinutes', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-long"
                className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]"
              >
                Long Break (min)
              </label>
              <GlassInput
                id="pref-pomo-long"
                size="md"
                material="tinted"
                type="number"
                min={5}
                max={60}
                clearable={false}
                value={drafts.pomodoroLongBreakMinutes}
                onValueChange={(val) =>
                  setDrafts((prev) => ({ ...prev, pomodoroLongBreakMinutes: val }))
                }
                onBlur={() => commitDraft('pomodoroLongBreakMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroLongBreakMinutes', e)}
                className={`!w-full ${TINTED_GLASS_INPUT}`}
                inputClassName="font-display tabular-nums"
              />
            </div>
          </div>
        </div>
      </StudioCard>

      {/* Appearance & Audio */}
      <StudioCard className="p-5 sm:p-6 divide-y divide-black/[0.08] dark:divide-white/[0.1]">
        <div className="pb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
              Appearance
            </h2>
            <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
              Choose light or dark appearance.
            </p>
          </div>
          <GlassTabs
            key={preferences.theme}
            size="md"
            aria-label="Studio appearance"
            value={preferences.theme}
            onValueChange={(theme) => void updatePreferences({ theme: theme as 'light' | 'dark' })}
            highlightClassName="bg-white dark:bg-[#2C2A24]"
            options={[
              { value: 'light', label: 'Light', icon: <Sun /> },
              { value: 'dark', label: 'Dark', icon: <Moon /> },
            ]}
          />
        </div>

        <div className="py-4 space-y-2.5">
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#1B1A17] dark:[dark:[&>div>label>span:first-child]:!text-[#EFEDE6]>div>label>span:first-child]:!text-[#ECE9E1] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5E5A4F] dark:[&>div>label>span:last-child]:!text-[#A8A294]">
            <Switch
              checked={preferences.soundEnabled}
              onChange={(checked) => void updatePreferences({ soundEnabled: checked })}
              label="Completion Chime & Vibration"
              description="Play a gentle chime (and subtle mobile vibration) when a starter or Pomodoro block completes."
              labelSide="left"
              size="md"
              theme={preferences.theme}
              color={preferences.theme === 'dark' ? '#63B995' : '#1C5A45'}
            />
          </div>
          <div>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<Volume2 />}
              iconPosition="start"
              onClick={() => playStudioChime()}
              className={SECONDARY_GLASS_BTN}
            >
              Preview Chime
            </GlassButton>
          </div>
        </div>

        <div className="py-4">
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#1B1A17] dark:[dark:[&>div>label>span:first-child]:!text-[#EFEDE6]>div>label>span:first-child]:!text-[#ECE9E1] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5E5A4F] dark:[&>div>label>span:last-child]:!text-[#A8A294]">
            <Switch
              checked={wakeLockSupported && deviceAlerts.keepScreenAwake}
              onChange={(checked) => void updateDeviceAlerts({ keepScreenAwake: checked })}
              disabled={!wakeLockSupported}
              label="Keep Screen Awake"
              description={
                wakeLockSupported
                  ? 'Prevent your phone screen from sleeping while a focus timer is running. Releases automatically when paused.'
                  : 'Your browser does not support Screen Wake Lock; timers still track real clock time accurately.'
              }
              labelSide="left"
              size="md"
              theme={preferences.theme}
              color={preferences.theme === 'dark' ? '#63B995' : '#1C5A45'}
            />
          </div>
        </div>

        <div className="pt-4 space-y-1.5">
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#1B1A17] dark:[dark:[&>div>label>span:first-child]:!text-[#EFEDE6]>div>label>span:first-child]:!text-[#ECE9E1] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5E5A4F] dark:[&>div>label>span:last-child]:!text-[#A8A294]">
            <Switch
              checked={deviceAlerts.notificationsEnabled && notificationPermission === 'granted'}
              onChange={(checked) => void updateDeviceAlerts({ notificationsEnabled: checked })}
              disabled={
                notificationPermission === 'unsupported' || notificationPermission === 'denied'
              }
              label="Timer Notifications"
              description={
                notificationPermission === 'unsupported'
                  ? 'Notifications are not supported in this browser.'
                  : notificationPermission === 'denied'
                    ? 'Blocked in browser site settings — allow notifications for HourBank in your browser address bar to enable.'
                    : 'Show a device notification when a starter or Pomodoro countdown completes.'
              }
              labelSide="left"
              size="md"
              theme={preferences.theme}
              color={preferences.theme === 'dark' ? '#63B995' : '#1C5A45'}
            />
          </div>
          {notificationPermission === 'denied' ? (
            <p className="text-xs font-medium text-[#9A6A1F] dark:text-[#D9A441]">
              Blocked by browser permissions
            </p>
          ) : null}
        </div>
      </StudioCard>

      {/* Cloud Sync & Data Management */}
      <StudioCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995]" />
              <h2 className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                Cloud Sync &amp; Data
              </h2>
            </div>
            <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
              {isCloudMode
                ? pendingCloudWrites > 0
                  ? `Signed in as ${user?.email ?? 'your Google account'}. ${pendingCloudWrites} change${pendingCloudWrites === 1 ? ' is' : 's are'} queued on this device and will sync automatically when reconnected — nothing is lost.`
                  : `Synced to your Google account (${user?.email ?? 'Signed in'}). Offline sessions queue locally and sync automatically when reconnected.`
                : user
                  ? `Signed in as ${user.email ?? 'your Google account'}, but the email is not verified yet, so cloud sync is off and this workspace is saving locally in this browser. Verify the email, then sign in again to sync.`
                  : 'Currently saving locally in this browser. Sign in with Google to sync across devices with automatic offline queueing.'}
            </p>
          </div>

          {user ? (
            <GlassButton
              size="md"
              material="tinted"
              icon={<LogOut />}
              iconPosition="start"
              onClick={() => void signOutUser()}
              className={SECONDARY_GLASS_BTN}
            >
              Sign Out
            </GlassButton>
          ) : (
            <GlassButton
              size="md"
              material="tinted"
              icon={<LogIn />}
              iconPosition="start"
              onClick={() => void signInWithGoogle()}
              className="bg-[#1C5A45] text-white dark:bg-[#226B52]"
            >
              Sign in with Google
            </GlassButton>
          )}
        </div>

        {hasLocalDataToImport ? (
          <div className="p-4 rounded-xl bg-[#F6F5F1]/90 dark:bg-[#121110]/90 border border-[#E2DFD4]/90 dark:border-[#2C2A24]/90 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs leading-relaxed text-[#1B1A17] dark:text-[#ECE9E1]">
              {localImportMissing.total} local record{localImportMissing.total === 1 ? ' is' : 's are'}{' '}
              not in your cloud account yet ({localImportMissing.banks.length} banks,{' '}
              {localImportMissing.sessions.length} sessions). Importing is safe to retry — it only
              adds what is missing and never duplicates.
            </p>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<UploadCloud />}
              iconPosition="start"
              disabled={isImportingLocalData}
              onClick={() => void importLocalToCloud()}
              className="bg-[#1C5A45] text-white dark:bg-[#226B52]"
            >
              {isImportingLocalData ? 'Importing…' : 'Continue Import'}
            </GlassButton>
          </div>
        ) : null}

        {/* Backup & Restore — works for guest and signed-in workspaces */}
        <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.1] space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995]" />
              <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                Backup &amp; Restore
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[#5E5A4F] dark:text-[#A8A294]">
              Download a portable JSON backup of your {banks.length} Mastery Banks and{' '}
              {sessions.length} sessions, or restore one here. Backups contain your banks,
              sessions, and preferences — never passwords or sign-in tokens. Importing shows a
              preview first and merges by default, so existing records are never overwritten.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <GlassButton
              size="md"
              material="tinted"
              icon={<Download />}
              iconPosition="start"
              disabled={isLoadingData}
              onClick={exportBackup}
              className="bg-[#1C5A45] text-white dark:bg-[#226B52]"
            >
              Export Backup
            </GlassButton>
            <GlassButton
              size="md"
              material="tinted"
              icon={<FileUp />}
              iconPosition="start"
              disabled={isLoadingData || importBusy}
              onClick={() => importFileRef.current?.click()}
              className={SECONDARY_GLASS_BTN}
            >
              Import Backup
            </GlassButton>
            <input
              ref={importFileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Choose an HourBank backup file to import"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                void handleImportFile(file);
              }}
            />
          </div>
        </div>

        {!isCloudMode ? (
          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.1] flex flex-wrap items-center gap-2.5">
            <GlassButton
              size="md"
              material="tinted"
              icon={<RotateCcw />}
              iconPosition="start"
              onClick={() => setConfirmRestoreOpen(true)}
              className={SECONDARY_GLASS_BTN}
            >
              Restore Sample Data
            </GlassButton>
            <GlassButton
              size="md"
              material="tinted"
              onClick={() => setConfirmClearOpen(true)}
              className="bg-[#EFEDE6] dark:bg-[#23221D] text-[#B3402E] dark:text-[#E08A7A]"
            >
              Clear Local Workspace
            </GlassButton>
          </div>
        ) : null}
      </StudioCard>

      {/* Install on Android / Mobile App & Walkthrough */}
      <StudioCard className="p-5 sm:p-6 divide-y divide-black/[0.08] dark:divide-white/[0.1]">
        <div className="pb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995]" />
              <h2 className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                Android &amp; Offline App
              </h2>
            </div>
            <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294]">
              Install HourBank to your home screen for full-screen standalone launch, touch-first
              navigation, and offline session tracking.
            </p>
          </div>
          <PWAInstallButton variant="settings" />
        </div>

        {onOpenGuide ? (
          <div className="py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                <h2 className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                  Guide &amp; Quick Help
                </h2>
              </div>
              <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                Quick-start steps, Mastery Bank science, mobile offline tips, and desktop shortcuts.
              </p>
            </div>
            <GlassButton
              size="md"
              material="tinted"
              icon={<HelpCircle />}
              iconPosition="start"
              onClick={onOpenGuide}
              className={`shrink-0 whitespace-nowrap ${SECONDARY_GLASS_BTN}`}
            >
              Open Guide
            </GlassButton>
          </div>
        ) : null}

        <div className="pt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
              <h2 className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                Interactive Tutorial
              </h2>
            </div>
            <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
              Revisit the 5-step first-time walkthrough covering Mastery Banks, timers, Wrap-Up, and
              Insights.
            </p>
          </div>
          <GlassButton
            size="md"
            material="tinted"
            icon={<BookOpen />}
            iconPosition="start"
            onClick={openTutorial}
            className={`shrink-0 whitespace-nowrap ${SECONDARY_GLASS_BTN}`}
          >
            Replay Tutorial
          </GlassButton>
        </div>
      </StudioCard>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Restore sample data?"
        description={`This replaces your local workspace (${banks.length} banks, ${sessions.length} sessions) with the sample Mastery Banks. Your current local data will be gone unless you export a backup first.`}
        confirmLabel="Replace with Samples"
        destructive
        secondaryLabel="Export backup first"
        onSecondary={exportBackup}
        onCancel={() => setConfirmRestoreOpen(false)}
        onConfirm={() => {
          resetGuestSampleData(false);
          setConfirmRestoreOpen(false);
        }}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear local workspace?"
        description={`This permanently removes all ${banks.length} local Mastery Banks, ${categories.length} categories, and ${sessions.length} sessions from this browser. Export a backup first if you might want them back.`}
        confirmLabel="Clear Everything"
        destructive
        secondaryLabel="Export backup first"
        onSecondary={exportBackup}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          resetGuestSampleData(true);
          setConfirmClearOpen(false);
        }}
      />

      <BackupImportDialog
        open={pendingBackup !== null}
        backup={pendingBackup}
        mergePlan={mergePlan}
        replacePlan={replacePlan}
        currentCounts={{
          categories: categories.length,
          banks: banks.length,
          sessions: sessions.length,
        }}
        isCloudMode={isCloudMode}
        busy={importBusy}
        onExportFirst={exportBackup}
        onConfirm={(mode) => void confirmImport(mode)}
        onCancel={() => {
          if (!importBusy) setPendingBackup(null);
        }}
      />
    </div>
  );
}
