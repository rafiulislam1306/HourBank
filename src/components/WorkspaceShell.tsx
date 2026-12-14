import React, { Activity, lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Timer,
  ListChecks,
  Layers,
  BarChart3,
  Settings,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { useCadence, useTimerClock } from '../context/CadenceContext';
import { formatClock } from '../lib/timerEngine';
import { FocusStudioView } from './FocusStudioView';
import { HourBankLogo, HourBankMark } from './HourBankLogo';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { StudioCard, SECONDARY_GLASS_BTN } from './StudioCard';
import { preloadManualSessionModal } from './lazyModals';
import type { ActiveTimerDraft, AppView } from '../types/cadence';

const loadTimeLogView = () =>
  import('./TimeLogView').then((m) => ({ default: m.TimeLogView }));
const loadMasteryBanksView = () =>
  import('./MasteryBanksView').then((m) => ({ default: m.MasteryBanksView }));
const loadInsightsView = () =>
  import('./InsightsView').then((m) => ({ default: m.InsightsView }));
const loadSettingsView = () =>
  import('./SettingsView').then((m) => ({ default: m.SettingsView }));
const loadGuideDrawer = () =>
  import('./GuideDrawer').then((m) => ({ default: m.GuideDrawer }));

const VIEW_LOADERS: Partial<Record<AppView, () => Promise<unknown>>> = {
  timelog: loadTimeLogView,
  banks: loadMasteryBanksView,
  insights: loadInsightsView,
  settings: loadSettingsView,
};

const TimeLogView = lazy(loadTimeLogView);
const MasteryBanksView = lazy(loadMasteryBanksView);
const InsightsView = lazy(loadInsightsView);
const SettingsView = lazy(loadSettingsView);
const GuideDrawer = lazy(loadGuideDrawer);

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
      className="font-display tabular-nums whitespace-nowrap !h-10 !px-3 bg-[#E3EDE8] dark:bg-[#1E3A30] text-[#1F5E4B] dark:text-[#6EE7B7]"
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
    openManualModal,
    isLoadingData,
    hasLocalDataToImport,
    localImportMissing,
    isImportingLocalData,
    importLocalToCloud,
    dismissImportPrompt,
    timerDraft,
    banks,
  } = useCadence();

  const navButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideMounted, setGuideMounted] = useState(false);
  // Keep-alive: visited views stay mounted (hidden) so returning to a tab is
  // instant and preserves its scroll position and local state.
  const [visitedViews, setVisitedViews] = useState<ReadonlySet<AppView>>(
    () => new Set<AppView>(['focus']),
  );
  const scrollPositionsRef = useRef<Partial<Record<AppView, number>>>({});
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;

  useEffect(() => {
    setVisitedViews((prev) => {
      if (prev.has(activeView)) return prev;
      const next = new Set(prev);
      next.add(activeView);
      return next;
    });
  }, [activeView]);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        scrollPositionsRef.current[activeViewRef.current] = window.scrollY;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeTimerBank = banks.find((b) => b.id === timerDraft.projectId);
  const showMiniTimer = timerDraft.status !== 'idle' && activeView !== 'focus';

  // Warm lazy tab views on intent (hover/focus/touch) and, gently, on idle
  // after first paint — sequentially, and never on data-saver/slow links.
  const preloadView = (view: AppView) => {
    void VIEW_LOADERS[view]?.();
  };

  useEffect(() => {
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    if (nav.connection?.saveData) return;
    if (nav.connection?.effectiveType && /2g/.test(nav.connection.effectiveType)) return;
    let cancelled = false;
    const queue: AppView[] = ['banks', 'timelog', 'insights', 'settings'];
    const step = () => {
      if (cancelled) return;
      const next = queue.shift();
      if (!next) return;
      void VIEW_LOADERS[next]?.().finally(() => {
        if (!cancelled) window.setTimeout(step, 350);
      });
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timer: number | undefined;
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(step, { timeout: 4000 });
    } else {
      timer = window.setTimeout(step, 2500);
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Restore each view's scroll position instead of always jumping to top.
  useEffect(() => {
    window.scrollTo({ top: scrollPositionsRef.current[activeView] ?? 0, behavior: 'instant' });
  }, [activeView]);

  const handleOpenGuide = () => {
    setGuideMounted(true);
    setGuideOpen(true);
  };

  const handleDockKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = NAV_ITEMS.findIndex((item) => item.id === activeView);
    if (idx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % NAV_ITEMS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = NAV_ITEMS.length - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    const nextItem = NAV_ITEMS[nextIdx];
    if (!nextItem) return;
    setActiveView(nextItem.id);
    // Keep keyboard focus on the newly selected tab (roving tabindex below
    // means only the active tab is in the tab order).
    navButtonRefs.current[nextIdx]?.focus();
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#191816] dark:text-[#F2EFE9]">
      {/* Calm Floating Liquid Glass Top Capsule Bar (100% GPU-composited) */}
      <header className="sticky top-0 z-20 px-3 sm:px-6 pt-3 pb-1">
        <div className="max-w-5xl mx-auto h-14 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 border border-black/[0.08] bg-white/[0.88] backdrop-blur-md backdrop-saturate-[160%] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_8px_28px_rgba(0,0,0,0.07)] dark:border-white/[0.12] dark:bg-[#191816]/[0.82] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_32px_rgba(0,0,0,0.44)]">
          <button
            type="button"
            onClick={() => setActiveView('focus')}
            aria-label="HourBank — Focus Studio"
            className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 shrink-0 cursor-pointer"
          >
            <HourBankLogo size="sm" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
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
              onPointerEnter={preloadManualSessionModal}
              onFocus={preloadManualSessionModal}
              className="bg-[#E9EFEA] text-[#1F5E4B] hover:bg-[#DFE9E1] dark:bg-[#22332B] dark:text-[#6EE7B7] dark:hover:bg-[#283D33] whitespace-nowrap !h-10 !px-3.5 sm:!px-4"
            >
              {showMiniTimer ? (
                <>
                  <span className="sm:hidden">Log</span>
                  <span className="hidden sm:inline">Log Time</span>
                </>
              ) : (
                <span>Log Time</span>
              )}
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Optional Local-to-Cloud Migration Prompt when signing into a fresh cloud account */}
      {hasLocalDataToImport ? (
        <div className="px-4 sm:px-6 pt-3">
          <StudioCard className="max-w-5xl mx-auto px-5 py-3.5 !rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#191816] dark:text-[#F2EFE9] leading-relaxed">
              {localImportMissing.total} local record{localImportMissing.total === 1 ? ' is' : 's are'}{' '}
              not in your Google account yet. Importing only adds what is missing, so it is safe
              to retry.
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <GlassButton
                size="sm"
                material="tinted"
                onClick={dismissImportPrompt}
                className={SECONDARY_GLASS_BTN}
              >
                Start Empty
              </GlassButton>
              <GlassButton
                size="sm"
                material="tinted"
                icon={<UploadCloud />}
                iconPosition="start"
                disabled={isImportingLocalData}
                onClick={() => void importLocalToCloud()}
                className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
              >
                {isImportingLocalData ? 'Importing…' : 'Continue Import'}
              </GlassButton>
            </div>
          </StudioCard>
        </div>
      ) : null}

      {/* Main Viewport (padded cleanly above the floating Liquid Glass bottom dock) */}
      <main className="flex-1 px-4 sm:px-6 py-5 sm:py-7 pb-32 sm:pb-32">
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
            {visitedViews.has('focus') ? (
              <Activity mode={activeView === 'focus' ? 'visible' : 'hidden'}>
              <div className="hb-view-enter">
                <FocusStudioView />
              </div>
            </Activity>
            ) : null}
            {visitedViews.has('timelog') ? (
              <Activity mode={activeView === 'timelog' ? 'visible' : 'hidden'}>
              <div className="hb-view-enter">
                <Suspense fallback={<ViewFallback />}>
                  <TimeLogView />
                </Suspense>
              </div>
            </Activity>
            ) : null}
            {visitedViews.has('banks') ? (
              <Activity mode={activeView === 'banks' ? 'visible' : 'hidden'}>
              <div className="hb-view-enter">
                <Suspense fallback={<ViewFallback />}>
                  <MasteryBanksView />
                </Suspense>
              </div>
            </Activity>
            ) : null}
            {visitedViews.has('insights') ? (
              <Activity mode={activeView === 'insights' ? 'visible' : 'hidden'}>
              <div className="hb-view-enter">
                <Suspense fallback={<ViewFallback />}>
                  <InsightsView />
                </Suspense>
              </div>
            </Activity>
            ) : null}
            {visitedViews.has('settings') ? (
              <Activity mode={activeView === 'settings' ? 'visible' : 'hidden'}>
              <div className="hb-view-enter">
                <Suspense fallback={<ViewFallback />}>
                  <SettingsView onOpenGuide={handleOpenGuide} />
                </Suspense>
              </div>
            </Activity>
            ) : null}
          </>
        )}
      </main>

      {/* Single Unified Floating Liquid Glass Bottom Navigation Dock (100% GPU-composited) */}
      <nav
        aria-label="Primary workspace navigation"
        className="fixed bottom-3 sm:bottom-5 inset-x-3 sm:inset-x-0 z-30 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]"
      >
        <div className="pointer-events-auto relative w-full max-w-[440px] sm:max-w-[560px] rounded-full p-1.5 border border-black/[0.09] bg-white/[0.92] backdrop-blur-md backdrop-saturate-[160%] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_38px_rgba(0,0,0,0.12)] dark:border-white/[0.14] dark:bg-[#181715]/[0.94] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_42px_rgba(0,0,0,0.55)]">
          <div
            role="tablist"
            aria-label="Workspace sections"
            aria-orientation="horizontal"
            onKeyDown={handleDockKeyDown}
            className="relative isolate grid grid-cols-5 items-center rounded-full"
          >
            {/* Pure GPU-composited sliding Liquid Glass active pill */}
            <span
              aria-hidden="true"
              style={{
                width: `${100 / NAV_ITEMS.length}%`,
                transform: `translate3d(${Math.max(0, NAV_ITEMS.findIndex((n) => n.id === activeView)) * 100}%, 0, 0)`,
              }}
              className="pointer-events-none absolute inset-y-0 left-0 z-0 px-0.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform"
            >
              <span className="block h-full w-full rounded-full bg-white dark:bg-[#2C2B27] border border-black/[0.06] dark:border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_10px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_3px_12px_rgba(0,0,0,0.42)]" />
            </span>

            {NAV_ITEMS.map((item, itemIdx) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navButtonRefs.current[itemIdx] = el;
                  }}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveView(item.id)}
                  onPointerEnter={() => preloadView(item.id)}
                  onFocus={() => preloadView(item.id)}
                  onTouchStart={() => preloadView(item.id)}
                  className={`relative z-10 flex h-11 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 rounded-full px-1 sm:px-3.5 text-xs sm:text-sm font-semibold leading-none whitespace-nowrap select-none cursor-pointer outline-none transition-[color,transform] duration-150 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 ${
                    active
                      ? 'text-[#1F5E4B] dark:text-[#6EE7B7]'
                      : 'text-[#3D3A34] hover:text-[#191816] dark:text-[#D1CCC2] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  <Icon className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px] shrink-0" />
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {guideMounted ? (
        <Suspense fallback={null}>
          <GuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}
