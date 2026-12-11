import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Timer,
  ListChecks,
  Layers,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Plus,
  LogIn,
  LogOut,
  UploadCloud,
  HelpCircle,
} from 'lucide-react';
import { useCadence, useTimerClock } from '../context/CadenceContext';
import { formatClock } from '../lib/timerEngine';
import { FocusStudioView } from './FocusStudioView';
import { HourBankLogo, HourBankMark } from './HourBankLogo';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { GlassLayer, type GlassOptics } from '@/components/liquid-glass/glass-layer';
import { GlassLens } from '@/components/liquid-glass/glass-lens';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass/glass-button-group';
import type { ActiveTimerDraft, AppView } from '../types/cadence';

const TimeLogView = lazy(() =>
  import('./TimeLogView').then((m) => ({ default: m.TimeLogView })),
);
const MasteryBanksView = lazy(() =>
  import('./MasteryBanksView').then((m) => ({ default: m.MasteryBanksView })),
);
const InsightsView = lazy(() =>
  import('./InsightsView').then((m) => ({ default: m.InsightsView })),
);
const SettingsView = lazy(() =>
  import('./SettingsView').then((m) => ({ default: m.SettingsView })),
);
const GuideDrawer = lazy(() =>
  import('./GuideDrawer').then((m) => ({ default: m.GuideDrawer })),
);

// Clear, refracting Liquid Glass dock optics so scrolling content visibly bends
// through the floating bottom navigation capsule with crisp specular rims.
const DOCK_OPTICS: GlassOptics = {
  refraction: 1.5,
  dispersion: 0.28,
  rim: 1.45,
  rimWidth: 1.15,
  bevel: 1.3,
  saturation: 1.85,
  shadow: 1.45,
  shadowSoftness: 3.6,
  shadowOffset: 1.8,
  outlineColor: '#000000',
  outlineAlpha: 0.14,
  outlineWidth: 0.9,
  dark: {
    tint: 0.44,
    tintColor: '#161614',
    outlineColor: '#ffffff',
    outlineAlpha: 0.18,
  },
};

function HeaderMiniTimerButton({
  timerDraft,
  bankName,
  onOpenFocus,
}: {
  timerDraft: ActiveTimerDraft;
  bankName: string;
  onOpenFocus: () => void;
}) {
  const { elapsedMs, remainingMs } = useTimerClock();
  const miniClock = formatClock(
    remainingMs !== null ? remainingMs : elapsedMs,
    timerDraft.mode === 'stopwatch',
  );

  return (
    <GlassButton
      size="sm"
      material="tinted"
      icon={<Timer className="text-[#1F5E4B] dark:text-[#6EE7B7]" />}
      iconPosition="start"
      onClick={onOpenFocus}
      aria-label={`Return to active timer (${miniClock})`}
      title={`Active timer on ${bankName}`}
      className="font-mono tabular-nums !h-9 sm:!h-10 !px-3 bg-[#E3EDE8] dark:bg-[#1E3A30] text-[#1F5E4B] dark:text-[#6EE7B7]"
    >
      {miniClock}
    </GlassButton>
  );
}

function ViewFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-5xl mx-auto py-16 flex flex-col items-center justify-center gap-3"
    >
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((idx) => (
          <span key={idx} className="hb-sprint-loader-seg" />
        ))}
      </div>
      <span className="sr-only">Loading view...</span>
    </div>
  );
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'focus', label: 'Focus', shortLabel: 'Focus', icon: Timer },
  { id: 'timelog', label: 'Time Log', shortLabel: 'Log', icon: ListChecks },
  { id: 'banks', label: 'Banks', shortLabel: 'Banks', icon: Layers },
  { id: 'insights', label: 'Insights', shortLabel: 'Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function WorkspaceShell() {
  const {
    activeView,
    setActiveView,
    preferences,
    toggleTheme,
    openManualModal,
    user,
    isCloudMode,
    isLoadingData,
    hasLocalDataToImport,
    signInWithGoogle,
    signOutUser,
    importLocalToCloud,
    dismissImportPrompt,
    timerDraft,
    banks,
  } = useCadence();

  const [guideOpen, setGuideOpen] = useState(false);

  const activeTimerBank = banks.find((b) => b.id === timerDraft.projectId);
  const showMiniTimer = timerDraft.status !== 'idle' && activeView !== 'focus';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeView]);

  const handleDockKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = NAV_ITEMS.findIndex((item) => item.id === activeView);
    if (idx === -1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveView(NAV_ITEMS[(idx + 1) % NAV_ITEMS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveView(NAV_ITEMS[(idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length].id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveView(NAV_ITEMS[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveView(NAV_ITEMS[NAV_ITEMS.length - 1].id);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#191816] dark:text-[#F2EFE9]">
      {/* Floating Liquid Glass Top Capsule Bar */}
      <header className="sticky top-0 z-20 px-3 sm:px-6 pt-3 pb-1">
        <GlassCard
          blur={10}
          className="max-w-5xl mx-auto h-14 px-3 sm:px-4 !rounded-full flex items-center justify-between gap-2 sm:gap-3"
        >
          <button
            type="button"
            onClick={() => setActiveView('focus')}
            aria-label="HourBank — Focus Studio"
            className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 shrink-0"
          >
            <HourBankLogo size="sm" />
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {showMiniTimer ? (
              <HeaderMiniTimerButton
                timerDraft={timerDraft}
                bankName={activeTimerBank?.name ?? 'Focus Studio'}
                onOpenFocus={() => setActiveView('focus')}
              />
            ) : null}

            <GlassButton
              size="md"
              material="tinted"
              icon={<Plus />}
              iconPosition="start"
              onClick={() => openManualModal(null)}
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56] !h-9 sm:!h-10 !px-3 sm:!px-4"
            >
              <span className="sm:hidden">Log</span>
              <span className="hidden sm:inline">Log Time</span>
            </GlassButton>

            <GlassButtonGroup
              size="md"
              material="clear"
              aria-label="Workspace tools"
            >
              <GlassButtonGroupItem
                onClick={() => setGuideOpen(true)}
                aria-label="Open guide and help"
                title="Guide & Quick Help"
                className="!px-0 w-8"
              >
                <HelpCircle />
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                onClick={toggleTheme}
                aria-label={
                  preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
                }
                title={
                  preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
                }
                className="!px-0 w-8"
              >
                {preferences.theme === 'dark' ? <Sun /> : <Moon />}
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              {isCloudMode && user ? (
                <GlassButtonGroupItem
                  onClick={() => void signOutUser()}
                  aria-label={`Sign out (${user.email ?? 'Google account'})`}
                  title={`Signed in as ${user.email ?? 'Google account'} — click to sign out`}
                  className="!px-0 w-8"
                >
                  <LogOut />
                </GlassButtonGroupItem>
              ) : (
                <GlassButtonGroupItem
                  onClick={() => void signInWithGoogle()}
                  aria-label="Sign in for Cloud Sync"
                  title="Sign in with Google for Cloud Sync"
                  className="!px-0 w-8"
                >
                  <LogIn />
                </GlassButtonGroupItem>
              )}
            </GlassButtonGroup>
          </div>
        </GlassCard>
      </header>

      {/* Optional Local-to-Cloud Migration Prompt when signing into a fresh cloud account */}
      {hasLocalDataToImport ? (
        <div className="px-4 sm:px-6 pt-3">
          <GlassCard className="max-w-5xl mx-auto px-5 py-3.5 !rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#191816] dark:text-[#F2EFE9]">
              Your cloud workspace is fresh. Would you like to import your local Mastery Banks and
              sessions into your Google account?
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <GlassButton size="sm" material="clear" onClick={dismissImportPrompt}>
                Start Empty
              </GlassButton>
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
          </GlassCard>
        </div>
      ) : null}

      {/* Main Viewport (padded cleanly above the floating Liquid Glass bottom dock) */}
      <main className="flex-1 px-4 sm:px-6 py-5 sm:py-7 pb-28 sm:pb-28">
        {isLoadingData ? (
          <div
            role="status"
            aria-live="polite"
            className="max-w-md mx-auto py-24 flex flex-col items-center justify-center text-center space-y-4"
          >
            <HourBankMark className="w-12 h-12 rounded-[22%] shadow-sm" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Syncing your Mastery Banks
              </p>
              <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                Preparing your sessions and sprint milestones...
              </p>
            </div>
            <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((idx) => (
                <span key={idx} className="hb-sprint-loader-seg" />
              ))}
            </div>
          </div>
        ) : (
          <Suspense fallback={<ViewFallback />}>
            {activeView === 'focus' && <FocusStudioView />}
            {activeView === 'timelog' && <TimeLogView />}
            {activeView === 'banks' && <MasteryBanksView />}
            {activeView === 'insights' && <InsightsView />}
            {activeView === 'settings' && <SettingsView />}
          </Suspense>
        )}
      </main>

      {/* Single Unified Floating Liquid Glass Bottom Navigation Dock (Desktop & Mobile) */}
      <nav
        aria-label="Primary workspace navigation"
        className="fixed bottom-3 sm:bottom-5 inset-x-3 sm:inset-x-0 z-30 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]"
      >
        <div
          data-glass-host=""
          className="pointer-events-auto relative w-full max-w-[440px] sm:max-w-[560px] rounded-full p-1.5 border border-black/10 bg-white/45 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/45"
        >
          <GlassLayer
            material="clear"
            blur={3}
            tint={0.34}
            swell={false}
            optics={DOCK_OPTICS}
          />

          <div
            role="tablist"
            aria-label="Workspace sections"
            aria-orientation="horizontal"
            onKeyDown={handleDockKeyDown}
            className="relative isolate z-10 grid grid-cols-5 items-center gap-1 rounded-full"
          >
            <GlassLens key={preferences.theme} value={activeView} orientation="horizontal" />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveView(item.id)}
                  className={`relative flex h-[50px] sm:h-11 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 rounded-full px-1 sm:px-3.5 text-[11px] sm:text-[13px] font-semibold leading-none whitespace-nowrap select-none cursor-pointer outline-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 ${
                    active
                      ? 'text-[#1F5E4B] dark:text-[#6EE7B7] [[data-glass-traveling]_&]:text-[#191816] dark:[[data-glass-traveling]_&]:text-[#F2EFE9]'
                      : 'text-[#3D3A34] hover:text-[#191816] dark:text-[#C9C4BA] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      data-glass-highlight=""
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#2B2B28] shadow-xs [[data-glass-moving]_&]:opacity-0"
                    />
                  ) : null}
                  <Icon className="relative z-20 w-[18px] h-[18px] shrink-0" />
                  <span className="relative z-20 sm:hidden">{item.shortLabel}</span>
                  <span className="relative z-20 hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {guideOpen ? (
        <Suspense fallback={null}>
          <GuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}
