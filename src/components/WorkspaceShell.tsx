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
      icon={<Timer className="text-[#1C5A45] dark:text-[#7CC7A6]" />}
      iconPosition="start"
      onClick={onOpenFocus}
      aria-label={`Return to active timer (${miniClock})`}
      title={`Active timer on ${bankName}`}
      className="tabular-nums whitespace-nowrap !h-9 !px-3 bg-[#E7EFEA] dark:bg-[#1E2E27] text-[#1C5A45] dark:text-[#7CC7A6]"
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
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

  const handleNavKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    refs: React.RefObject<Array<HTMLButtonElement | null>>,
    vertical: boolean,
  ) => {
    const idx = NAV_ITEMS.findIndex((item) => item.id === activeView);
    if (idx === -1) return;
    const fwd = vertical ? 'ArrowDown' : 'ArrowRight';
    const back = vertical ? 'ArrowUp' : 'ArrowLeft';
    let nextIdx: number | null = null;
    if (e.key === fwd) nextIdx = (idx + 1) % NAV_ITEMS.length;
    else if (e.key === back) nextIdx = (idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = NAV_ITEMS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const nextItem = NAV_ITEMS[nextIdx];
    if (!nextItem) return;
    setActiveView(nextItem.id);
    refs.current[nextIdx]?.focus();
  };

  const logTimeButton = (className = '') => (
    <GlassButton
      size="md"
      material="tinted"
      icon={<Plus />}
      iconPosition="start"
      onClick={() => openManualModal(null)}
      onPointerEnter={preloadManualSessionModal}
      onFocus={preloadManualSessionModal}
      className={`bg-[#1C5A45] text-white hover:bg-[#164A39] dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] whitespace-nowrap ${className}`}
    >
      Log Time
    </GlassButton>
  );

  const miniTimer = showMiniTimer ? (
    <HeaderMiniTimerButton
      timerDraft={timerDraft}
      bankName={activeTimerBank?.name ?? 'Focus Studio'}
      onOpenFocus={() => setActiveView('focus')}
    />
  ) : null;

  const sidebarNav = (
    <div
      role="tablist"
      aria-label="Workspace sections"
      aria-orientation="vertical"
      onKeyDown={(e) => handleNavKeyDown(e, navButtonRefs, true)}
      className="flex flex-col gap-0.5"
    >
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
            className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm whitespace-nowrap select-none outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#1C5A45]/45 dark:focus-visible:ring-[#63B995]/50 ${
              active
                ? 'bg-[#E7EFEA] font-[550] text-[#1C5A45] dark:bg-[#1E2E27] dark:text-[#7CC7A6]'
                : 'font-medium text-[#5E5A4F] hover:bg-black/[0.04] hover:text-[#1B1A17] dark:text-[#A8A294] dark:hover:bg-white/[0.06] dark:hover:text-[#ECE9E1]'
            }`}
          >
            <Icon className="size-[18px] shrink-0" />
            {item.label}
          </button>
        );
      })}
    </div>
  );

  const tabBarNav = (
    <div
      role="tablist"
      aria-label="Workspace sections"
      aria-orientation="horizontal"
      onKeyDown={(e) => handleNavKeyDown(e, tabButtonRefs, false)}
      className="grid grid-cols-5"
    >
      {NAV_ITEMS.map((item, itemIdx) => {
        const Icon = item.icon;
        const active = activeView === item.id;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabButtonRefs.current[itemIdx] = el;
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
            className={`relative flex h-[52px] flex-col items-center justify-center gap-1 text-[11px] leading-none whitespace-nowrap select-none outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1C5A45]/45 dark:focus-visible:ring-[#63B995]/50 ${
              active
                ? 'font-semibold text-[#1C5A45] dark:text-[#7CC7A6]'
                : 'font-medium text-[#736E60] dark:text-[#8A8474]'
            }`}
          >
            <Icon className="size-[22px] shrink-0" />
            {item.shortLabel}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex bg-transparent text-[#1B1A17] dark:text-[#ECE9E1]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-[#E2DFD4] bg-[#F6F5F1] px-4 py-5 dark:border-[#2C2A24] dark:bg-[#121110] lg:flex">
        <button
          type="button"
          onClick={() => setActiveView('focus')}
          aria-label="HourBank — Focus Studio"
          className="flex items-center rounded-lg px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/45 dark:focus-visible:ring-[#63B995]/50"
        >
          <HourBankLogo size="md" />
        </button>
        <div className="mt-6">{logTimeButton('w-full justify-center')}</div>
        {miniTimer ? <div className="mt-2 [&>button]:w-full [&>button]:justify-center">{miniTimer}</div> : null}
        <nav aria-label="Primary" className="mt-6">
          {sidebarNav}
        </nav>
        <p className="mt-auto px-2.5 text-xs leading-relaxed text-[#736E60] dark:text-[#8A8474]">
          Deliberate practice, banked one session at a time.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile / tablet top bar: flat, hairline, opaque (no blur) */}
        <header className="sticky top-0 z-20 border-b border-[#E2DFD4] bg-[#F6F5F1] dark:border-[#2C2A24] dark:bg-[#121110] lg:hidden">
          <div className="mx-auto flex h-[52px] max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveView('focus')}
              aria-label="HourBank — Focus Studio"
              className="flex items-center rounded-lg py-1 pr-2 outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/45 dark:focus-visible:ring-[#63B995]/50"
            >
              <HourBankLogo size="sm" />
            </button>
            <div className="flex items-center gap-2">
              {miniTimer}
              {logTimeButton('!h-9 !px-3')}
            </div>
          </div>
        </header>

        {hasLocalDataToImport ? (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <StudioCard className="mx-auto flex max-w-[64rem] flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="text-[13px] leading-relaxed text-[#1B1A17] dark:text-[#ECE9E1]">
                {localImportMissing.total} local record{localImportMissing.total === 1 ? ' is' : 's are'}{' '}
                not in your Google account yet. Importing only adds what is missing, so it is safe
                to retry.
              </p>
              <div className="flex shrink-0 items-center gap-2">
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
                  className="bg-[#1C5A45] text-white dark:bg-[#226B52]"
                >
                  {isImportingLocalData ? 'Importing…' : 'Continue Import'}
                </GlassButton>
              </div>
            </StudioCard>
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
          {isLoadingData ? (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto flex max-w-md flex-col items-center justify-center space-y-4 py-24 text-center"
            >
              <HourBankMark className="h-12 w-12 rounded-[22%]" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                  Syncing your Mastery Banks
                </p>
                <p className="text-[13px] text-[#5E5A4F] dark:text-[#A8A294]">
                  Preparing your sessions and sprint milestones…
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
      </div>

      {/* Mobile tab bar: flat, hairline top, safe-area aware */}
      <nav
        aria-label="Primary workspace navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2DFD4] bg-white pb-[env(safe-area-inset-bottom)] dark:border-[#2C2A24] dark:bg-[#1B1A17] lg:hidden"
      >
        {tabBarNav}
      </nav>

      {guideMounted ? (
        <Suspense fallback={null}>
          <GuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}
