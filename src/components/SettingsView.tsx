import React, { useEffect, useState } from 'react';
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">Settings</h1>
        <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
          Customize timers, studio appearance, guide &amp; help, and cloud sync.
        </p>
      </div>

      {/* Timer & Weekly Rhythm */}
      <StudioCard className="p-6 space-y-5">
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-starter"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap"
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
                inputClassName="font-mono tabular-nums"
              />
              <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
                Low-friction comeback floor
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-weekly-days"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap"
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
                inputClassName="font-mono tabular-nums"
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
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap"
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
                inputClassName="font-mono tabular-nums"
              />
              <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
                Focus blocks before long break
              </p>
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
                inputClassName="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-short"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                inputClassName="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-pomo-long"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                inputClassName="font-mono tabular-nums"
              />
            </div>
          </div>
        </div>
      </StudioCard>

      {/* Appearance & Audio */}
      <StudioCard className="p-6 divide-y divide-black/[0.08] dark:divide-white/[0.1]">
        <div className="pb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Studio Appearance
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Warm alabaster light mode or focused matte dark mode.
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
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#191816] dark:[&>div>label>span:first-child]:!text-[#F2EFE9] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5F5B53] dark:[&>div>label>span:last-child]:!text-[#A39E93]">
            <Switch
              checked={preferences.soundEnabled}
              onChange={(checked) => void updatePreferences({ soundEnabled: checked })}
              label="Completion Chime & Vibration"
              description="Play a gentle chime (and subtle mobile vibration) when a starter or Pomodoro block completes."
              labelSide="left"
              size="md"
              theme={preferences.theme}
              color={preferences.theme === 'dark' ? '#34A07B' : '#1F5E4B'}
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
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#191816] dark:[&>div>label>span:first-child]:!text-[#F2EFE9] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5F5B53] dark:[&>div>label>span:last-child]:!text-[#A39E93]">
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
              color={preferences.theme === 'dark' ? '#34A07B' : '#1F5E4B'}
            />
          </div>
        </div>

        <div className="pt-4 space-y-1.5">
          <div className="w-full [&>div]:!flex [&>div]:w-full [&>div]:justify-between [&>div]:items-center [&>div]:gap-4 [&>div>label]:min-w-0 [&>div>label]:flex-1 [&>div>label]:gap-0.5 [&>div>label>span:first-child]:!text-sm [&>div>label>span:first-child]:!font-semibold [&>div>label>span:first-child]:!text-[#191816] dark:[&>div>label>span:first-child]:!text-[#F2EFE9] [&>div>label>span:last-child]:!text-xs [&>div>label>span:last-child]:!text-[#5F5B53] dark:[&>div>label>span:last-child]:!text-[#A39E93]">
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
              color={preferences.theme === 'dark' ? '#34A07B' : '#1F5E4B'}
            />
          </div>
          {notificationPermission === 'denied' ? (
            <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
              Blocked by browser permissions
            </p>
          ) : null}
        </div>
      </StudioCard>

      {/* Cloud Sync & Data Management */}
      <StudioCard className="p-6 space-y-5">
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
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
            >
              Sign in with Google
            </GlassButton>
          )}
        </div>

        {hasLocalDataToImport ? (
          <div className="p-4 rounded-xl bg-[#F8F7F4]/90 dark:bg-[#141311]/90 border border-[#E6E3DC]/90 dark:border-[#2D2B26]/90 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#191816] dark:text-[#F2EFE9]">
              Your cloud account is empty, and you have local Mastery Banks saved in this browser.
            </p>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<UploadCloud />}
              iconPosition="start"
              onClick={() => void importLocalToCloud()}
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
            >
              Import Local Data
            </GlassButton>
          </div>
        ) : null}

        {!isCloudMode ? (
          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.1] flex flex-wrap items-center gap-2.5">
            <GlassButton
              size="md"
              material="tinted"
              icon={<RotateCcw />}
              iconPosition="start"
              onClick={() => resetGuestSampleData(false)}
              className={SECONDARY_GLASS_BTN}
            >
              Restore Sample Data
            </GlassButton>
            <GlassButton
              size="md"
              material="tinted"
              onClick={() => setConfirmClearOpen(true)}
              className="bg-[#ECE9E1] dark:bg-[#272622] text-[#B91C1C] dark:text-[#F87171]"
            >
              Clear Local Workspace
            </GlassButton>
          </div>
        ) : null}
      </StudioCard>

      {/* Install on Android / Mobile App & Walkthrough */}
      <StudioCard className="p-6 divide-y divide-black/[0.08] dark:divide-white/[0.1]">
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

        {onOpenGuide ? (
          <div className="py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Guide &amp; Quick Help
                </h2>
              </div>
              <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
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
              <BookOpen className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Interactive Tutorial
              </h2>
            </div>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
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
