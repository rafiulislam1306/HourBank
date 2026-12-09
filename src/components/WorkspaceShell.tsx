import React, { useEffect, useState } from 'react';
import {
  Timer,
  ListChecks,
  Layers,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Plus,
  Menu,
  X,
  LogIn,
  LogOut,
  UploadCloud,
  Pause,
  Play,
  HelpCircle,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { formatClock } from '../lib/timerEngine';
import { FocusStudioView } from './FocusStudioView';
import { TimeLogView } from './TimeLogView';
import { MasteryBanksView } from './MasteryBanksView';
import { InsightsView } from './InsightsView';
import { SettingsView } from './SettingsView';
import { PWAInstallButton } from './PWAInstallButton';
import { GuideDrawer } from './GuideDrawer';
import { HourBankLogo, HourBankMark } from './HourBankLogo';
import type { AppView } from '../types/cadence';

const NAV_ITEMS: {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'focus', label: 'Focus Studio', shortLabel: 'Focus', icon: Timer },
  { id: 'timelog', label: 'Time Log', shortLabel: 'Log', icon: ListChecks },
  { id: 'banks', label: 'Mastery Banks', shortLabel: 'Banks', icon: Layers },
  { id: 'insights', label: 'Insights', shortLabel: 'Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const BREADCRUMBS: Record<AppView, string> = {
  focus: 'HourBank / Focus Studio',
  timelog: 'HourBank / Time Log',
  banks: 'HourBank / Mastery Banks',
  insights: 'HourBank / Insights',
  settings: 'HourBank / Settings',
};

const MOBILE_TITLES: Record<AppView, string> = {
  focus: 'Focus Studio',
  timelog: 'Time Log',
  banks: 'Mastery Banks',
  insights: 'Insights',
  settings: 'Settings',
};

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
    elapsedMs,
    remainingMs,
    banks,
    pauseActiveTimer,
    startOrResumeTimer,
  } = useCadence();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const activeTimerBank = banks.find((b) => b.id === timerDraft.projectId);
  const showMiniTimer = timerDraft.status !== 'idle' && activeView !== 'focus';
  const miniClock = formatClock(
    remainingMs !== null ? remainingMs : elapsedMs,
    timerDraft.mode === 'stopwatch',
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeView]);

  const handleSelectNav = (id: AppView) => {
    setActiveView(id);
    setMobileNavOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-6">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between px-4 pt-5 pb-1">
          <button
            type="button"
            onClick={() => handleSelectNav('focus')}
            aria-label="HourBank — Focus Studio"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40"
          >
            <HourBankLogo size="sm" />
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary workspace navigation" className="px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EBE8E1] dark:bg-[#26241F] text-[#191816] dark:text-[#F2EFE9]'
                    : 'text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#201E1A] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#1F5E4B] dark:text-[#34A07B]' : ''
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Persistent Mini Active Timer when navigating away from Focus Studio */}
        {showMiniTimer ? (
          <div className="mx-3 p-3.5 rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSelectNav('focus')}
                className="text-xs font-medium text-[#191816] dark:text-[#F2EFE9] truncate hover:underline text-left"
              >
                {activeTimerBank?.name ?? 'Active Session'}
              </button>
              <button
                type="button"
                onClick={() =>
                  timerDraft.status === 'running' ? pauseActiveTimer() : startOrResumeTimer()
                }
                aria-label={timerDraft.status === 'running' ? 'Pause active timer' : 'Resume active timer'}
                className="p-1 rounded text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#EBE8E1] dark:hover:bg-[#24221E]"
              >
                {timerDraft.status === 'running' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </button>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-mono tabular-nums text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]">
                {miniClock}
              </span>
              <span className="text-[11px] text-[#5F5B53] dark:text-[#A39E93] capitalize">
                {timerDraft.status}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Sidebar Help, Install & Account / Cloud Sync Footer */}
      <div className="p-3 border-t border-[#E6E3DC] dark:border-[#2D2B26] space-y-2">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setGuideOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B]" />
          <span>Guide &amp; Quick Help</span>
        </button>
        <PWAInstallButton variant="sidebar" />
        {isCloudMode && user ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#191816] dark:text-[#F2EFE9] truncate">
                {user.displayName || 'Synced Account'}
              </div>
              <div className="text-[11px] text-[#5F5B53] dark:text-[#A39E93] truncate">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              aria-label="Sign out"
              title="Sign out"
              className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#EBE8E1] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B]" />
            <span>Sign in for Cloud Sync</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F7F4] dark:bg-[#141311] text-[#191816] dark:text-[#F2EFE9]">
      {/* Fixed Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#1C1B18] border-r border-[#E6E3DC] dark:border-[#2D2B26]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-[#1C1B18] border-r border-[#E6E3DC] dark:border-[#2D2B26] h-full">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left, 2 concise single-line actions on Right */}
        <header className="sticky top-0 z-30 h-14 flex items-center justify-between gap-2 sm:gap-4 px-4 sm:px-8 bg-[#F8F7F4]/95 dark:bg-[#141311]/95 backdrop-blur-xs border-b border-[#E6E3DC] dark:border-[#2D2B26]">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#EBE8E1] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="sm:hidden text-sm font-semibold text-[#191816] dark:text-[#F2EFE9] truncate">
              {showMiniTimer
                ? NAV_ITEMS.find((item) => item.id === activeView)?.shortLabel ??
                  MOBILE_TITLES[activeView]
                : MOBILE_TITLES[activeView]}
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] truncate">
              {BREADCRUMBS[activeView]}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {showMiniTimer ? (
              <button
                type="button"
                onClick={() => handleSelectNav('focus')}
                aria-label={`Return to active timer (${miniClock})`}
                title={`Active timer on ${activeTimerBank?.name ?? 'Focus Studio'}`}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono tabular-nums font-semibold rounded-lg border border-[#1F5E4B]/35 dark:border-[#34A07B]/40 bg-[#1F5E4B]/[0.07] dark:bg-[#34A07B]/[0.12] text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#1F5E4B]/[0.12] dark:hover:bg-[#34A07B]/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
              >
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span>{miniClock}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => openManualModal(null)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Time</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Open guide and help"
              title="Guide & Quick Help"
              className="p-2 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors shrink-0"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Optional Local-to-Cloud Migration Prompt when signing into a fresh cloud account */}
        {hasLocalDataToImport ? (
          <div className="px-4 sm:px-8 pt-4">
            <div className="max-w-5xl mx-auto px-4 py-3 rounded-lg bg-white dark:bg-[#1C1B18] border border-[#1F5E4B]/30 dark:border-[#34A07B]/35 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#191816] dark:text-[#F2EFE9]">
                Your cloud workspace is fresh. Would you like to import your local Mastery Banks and
                sessions into your Google account?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={dismissImportPrompt}
                  className="px-3 py-1.5 text-xs font-medium rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] whitespace-nowrap"
                >
                  Start Empty
                </button>
                <button
                  type="button"
                  onClick={() => void importLocalToCloud()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white whitespace-nowrap"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Import Local Data</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Main Viewport (extra bottom padding on mobile for thumb-friendly bottom nav) */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-8">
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
            <>
              {activeView === 'focus' && <FocusStudioView />}
              {activeView === 'timelog' && <TimeLogView />}
              {activeView === 'banks' && <MasteryBanksView />}
              {activeView === 'insights' && <InsightsView />}
              {activeView === 'settings' && <SettingsView />}
            </>
          )}
        </main>

        {/* Android / Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile workspace navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#1C1B18]/95 backdrop-blur-xs border-t border-[#E6E3DC] dark:border-[#2D2B26] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                    active
                      ? 'text-[#1F5E4B] dark:text-[#34A07B]'
                      : 'text-[#5F5B53] dark:text-[#A39E93]'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-b-full bg-[#1F5E4B] dark:bg-[#34A07B]"
                    />
                  ) : null}
                  <Icon className="w-5 h-5" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <GuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
