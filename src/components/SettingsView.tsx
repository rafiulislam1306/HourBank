import React, { useEffect, useState } from 'react';
import {
  Volume2,
  Sun,
  Moon,
  Cloud,
  Download,
  LogOut,
  LogIn,
  UploadCloud,
  RotateCcw,
  Smartphone,
  BookOpen,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { getNotificationPermissionState, playStudioChime } from '../lib/sound';
import { downloadCsvFile, serializeSessionsToCsv } from '../lib/csvExport';
import { toLocalDateKey } from '../lib/masteryEngine';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

type NumericPrefKey =
  | 'starterMinutes'
  | 'weeklyTargetDays'
  | 'pomodoroFocusMinutes'
  | 'pomodoroShortBreakMinutes'
  | 'pomodoroLongBreakMinutes'
  | 'pomodoroCyclesBeforeLongBreak';

export function SettingsView() {
  const {
    preferences,
    updatePreferences,
    deviceAlerts,
    updateDeviceAlerts,
    user,
    isCloudMode,
    hasLocalDataToImport,
    signInWithGoogle,
    signOutUser,
    importLocalToCloud,
    resetGuestSampleData,
    sessions,
    banks,
    categories,
    pushToast,
    openTutorial,
  } = useCadence();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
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

  const handleExportAll = () => {
    if (sessions.length === 0) {
      pushToast('No sessions logged yet to export.');
      return;
    }
    const csv = serializeSessionsToCsv(sessions, banks, categories);
    downloadCsvFile(csv, `hourbank-all-sessions-${toLocalDateKey(Date.now())}.csv`);
    pushToast(`Exported all ${sessions.length} sessions.`, 'success');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">Settings</h1>
        <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
          Customize timer intervals, audio chime, studio appearance, and cloud sync.
        </p>
      </div>

      {/* Timer & Weekly Rhythm */}
      <section className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Timer &amp; Weekly Rhythm
          </h2>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            Values save automatically when you finish editing and apply to new sessions without
            disturbing a running timer.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-starter"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Starter Block (min)
              </label>
              <input
                id="pref-starter"
                type="number"
                min={1}
                max={120}
                value={drafts.starterMinutes}
                onChange={(e) => setDrafts((prev) => ({ ...prev, starterMinutes: e.target.value }))}
                onBlur={() => commitDraft('starterMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('starterMinutes', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-weekly-days"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Weekly Rhythm (days/wk)
              </label>
              <input
                id="pref-weekly-days"
                type="number"
                min={1}
                max={7}
                value={drafts.weeklyTargetDays}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, weeklyTargetDays: e.target.value }))
                }
                onBlur={() => commitDraft('weeklyTargetDays')}
                onKeyDown={(e) => handleDraftKeyDown('weeklyTargetDays', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
              <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
                {7 - preferences.weeklyTargetDays > 0
                  ? `${7 - preferences.weeklyTargetDays} guilt-free buffer day${7 - preferences.weeklyTargetDays === 1 ? '' : 's'}/wk`
                  : 'Daily rhythm (0 buffer days)'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-cycles"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Cycles Before Long Break
              </label>
              <input
                id="pref-pomo-cycles"
                type="number"
                min={2}
                max={8}
                value={drafts.pomodoroCyclesBeforeLongBreak}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, pomodoroCyclesBeforeLongBreak: e.target.value }))
                }
                onBlur={() => commitDraft('pomodoroCyclesBeforeLongBreak')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroCyclesBeforeLongBreak', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-focus"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Pomodoro Focus (min)
              </label>
              <input
                id="pref-pomo-focus"
                type="number"
                min={5}
                max={120}
                value={drafts.pomodoroFocusMinutes}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, pomodoroFocusMinutes: e.target.value }))
                }
                onBlur={() => commitDraft('pomodoroFocusMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroFocusMinutes', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-short"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Short Break (min)
              </label>
              <input
                id="pref-pomo-short"
                type="number"
                min={1}
                max={30}
                value={drafts.pomodoroShortBreakMinutes}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, pomodoroShortBreakMinutes: e.target.value }))
                }
                onBlur={() => commitDraft('pomodoroShortBreakMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroShortBreakMinutes', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-long"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Long Break (min)
              </label>
              <input
                id="pref-pomo-long"
                type="number"
                min={5}
                max={60}
                value={drafts.pomodoroLongBreakMinutes}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, pomodoroLongBreakMinutes: e.target.value }))
                }
                onBlur={() => commitDraft('pomodoroLongBreakMinutes')}
                onKeyDown={(e) => handleDraftKeyDown('pomodoroLongBreakMinutes', e)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Appearance & Audio */}
      <section className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 divide-y divide-[#E6E3DC] dark:divide-[#2D2B26]">
        <div className="pb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Studio Appearance
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Warm alabaster light mode or focused matte dark mode.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E]">
            <button
              type="button"
              onClick={() => void updatePreferences({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                preferences.theme === 'light'
                  ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => void updatePreferences({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                preferences.theme === 'dark'
                  ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Completion Chime &amp; Vibration
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Play a gentle chime (and subtle mobile vibration) when a starter or Pomodoro block
              completes.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playStudioChime()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              aria-label="Toggle completion chime"
              onClick={() => void updatePreferences({ soundEnabled: !preferences.soundEnabled })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1C1B18] transition-colors ${
                preferences.soundEnabled
                  ? 'bg-[#1F5E4B] dark:bg-[#1E6E56]'
                  : 'bg-[#D6D2C9] dark:bg-[#38352F]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  preferences.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="py-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Keep Screen Awake
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              {wakeLockSupported
                ? 'Prevent your phone screen from sleeping while a focus timer is running. Releases automatically when paused.'
                : 'Your browser does not support Screen Wake Lock; timers still track real clock time accurately.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={wakeLockSupported && deviceAlerts.keepScreenAwake}
            aria-label="Toggle keep screen awake"
            disabled={!wakeLockSupported}
            onClick={() =>
              void updateDeviceAlerts({ keepScreenAwake: !deviceAlerts.keepScreenAwake })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1C1B18] transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              wakeLockSupported && deviceAlerts.keepScreenAwake
                ? 'bg-[#1F5E4B] dark:bg-[#1E6E56]'
                : 'bg-[#D6D2C9] dark:bg-[#38352F]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                wakeLockSupported && deviceAlerts.keepScreenAwake
                  ? 'translate-x-6'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Timer Notifications
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              {notificationPermission === 'unsupported'
                ? 'Notifications are not supported in this browser.'
                : notificationPermission === 'denied'
                  ? 'Notifications are blocked in your browser site settings for HourBank.'
                  : 'Show a device notification when a starter or Pomodoro countdown completes.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={
              deviceAlerts.notificationsEnabled && notificationPermission === 'granted'
            }
            aria-label="Toggle timer notifications"
            disabled={notificationPermission === 'unsupported'}
            onClick={() =>
              void updateDeviceAlerts({
                notificationsEnabled: !(
                  deviceAlerts.notificationsEnabled && notificationPermission === 'granted'
                ),
              })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1C1B18] transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              deviceAlerts.notificationsEnabled && notificationPermission === 'granted'
                ? 'bg-[#1F5E4B] dark:bg-[#1E6E56]'
                : 'bg-[#D6D2C9] dark:bg-[#38352F]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                deviceAlerts.notificationsEnabled && notificationPermission === 'granted'
                  ? 'translate-x-6'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Cloud Sync & Data Management */}
      <section className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B]" />
              <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Cloud Sync &amp; Data
              </h2>
            </div>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              {isCloudMode
                ? `Synced to your Google account (${user?.email ?? 'Signed in'}). Offline sessions queue locally and sync automatically when reconnected.`
                : 'Currently saving locally in this browser. Sign in with Google to sync across devices with automatic offline queueing.'}
            </p>
          </div>

          {isCloudMode ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>

        {hasLocalDataToImport ? (
          <div className="p-4 rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#191816] dark:text-[#F2EFE9]">
              Your cloud account is empty, and you have local Mastery Banks saved in this browser.
            </p>
            <button
              type="button"
              onClick={() => void importLocalToCloud()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white whitespace-nowrap"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Import Local Data</span>
            </button>
          </div>
        ) : null}

        <div className="pt-3 border-t border-[#E6E3DC] dark:border-[#2D2B26] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportAll}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export All Sessions (CSV)</span>
          </button>

          {!isCloudMode ? (
            <>
              <button
                type="button"
                onClick={() => resetGuestSampleData(false)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Sample Data</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#B91C1C] dark:text-[#F87171] hover:bg-[#B91C1C]/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]/40 transition-colors whitespace-nowrap"
              >
                Clear Local Workspace
              </button>
            </>
          ) : null}
        </div>
      </section>

      {/* Install on Android / Mobile App & Walkthrough */}
      <section className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 divide-y divide-[#E6E3DC] dark:divide-[#2D2B26]">
        <div className="pb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B]" />
              <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Android &amp; Offline App
              </h2>
            </div>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Install HourBank to your home screen for full-screen standalone launch, touch-first
              navigation, and offline session tracking.
            </p>
          </div>
          <PWAInstallButton variant="settings" />
        </div>

        <div className="pt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B]" />
              <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Interactive Tutorial
              </h2>
            </div>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Revisit the 5-step first-time walkthrough covering Mastery Banks, timers, Wrap-Up, and
              Insights.
            </p>
          </div>
          <button
            type="button"
            onClick={openTutorial}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B]" />
            <span>Replay Tutorial</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear local workspace?"
        description="This removes all local Mastery Banks, categories, and sessions from this browser so you can start with a blank slate."
        confirmLabel="Clear Everything"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          resetGuestSampleData(true);
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
