import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ArrowRight,
  Timer,
  Layers,
  ListChecks,
  BarChart3,
  Settings,
  TrendingUp,
  Smartphone,
  Keyboard,
  Play,
  BookOpen,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { StudioCard } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import type { AppView } from '../types/cadence';
import { lockDocumentScroll } from '../lib/scrollLock';
import { registerBackLayer } from '../lib/backLayers';

interface GuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

type GuideTab = 'start' | 'concepts' | 'tips';

export function GuideDrawer({ open, onClose }: GuideDrawerProps) {
  const { preferences, setActiveView, openManualModal, openTutorial } = useCadence();
  const [tab, setTab] = useState<GuideTab>('start');
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggingAxisRef = useRef<'x' | 'y' | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Swipe-right-to-close via PASSIVE native listeners. React synthetic
  // touchmove handlers are not passive, which forces vertical scrolling
  // onto the main thread and makes the guide feel laggy; passive listeners
  // let the compositor scroll while we only observe for horizontal drags.
  useEffect(() => {
    const panel = panelRef.current;
    if (!rendered || !panel) return;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      draggingAxisRef.current = null;
    };
    const onTouchMove = (e: TouchEvent) => {
      const start = touchStartRef.current;
      if (!start || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!draggingAxisRef.current) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        draggingAxisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (draggingAxisRef.current === 'x' && dx > 0) {
        dragOffsetRef.current = dx;
        setIsDragging(true);
        setDragOffsetX(dx);
      }
    };
    const onTouchEnd = () => {
      if (draggingAxisRef.current === 'x' && dragOffsetRef.current > 84) {
        onCloseRef.current();
      }
      dragOffsetRef.current = 0;
      setIsDragging(false);
      setDragOffsetX(0);
      touchStartRef.current = null;
      draggingAxisRef.current = null;
    };
    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: true });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [rendered]);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setDragOffsetX(0);
      setIsDragging(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    setEntered(false);
    setDragOffsetX(0);
    setIsDragging(false);
    const timer = window.setTimeout(() => setRendered(false), 280);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Lock background scroll while open (prevents scroll-chaining jank).
  // Shared ref-counted lock: composes with dialogs opened from the guide
  // (manual log, tutorial) and always restores the pre-lock value.
  useEffect(() => {
    if (!open) return;
    return lockDocumentScroll();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Android Back closes the guide instead of exiting the app.
  useEffect(() => {
    if (!open) return;
    return registerBackLayer(() => onCloseRef.current());
  }, [open]);

  if (!rendered) return null;

  const jumpTo = (view: AppView) => {
    setActiveView(view);
    onClose();
  };

  const openLogModal = () => {
    onClose();
    openManualModal(null);
  };

  const starterLabel = `${preferences.starterMinutes}m Starter`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-drawer-title"
      className={`fixed inset-0 z-50 flex h-[100svh] justify-end pr-[env(safe-area-inset-right)] sm:py-3 sm:pl-3 sm:pr-[max(0.75rem,env(safe-area-inset-right))] ${
        entered ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Smooth Backdrop */}
      <div
        className={`fixed inset-0 bg-black/45 transition-opacity duration-250 ease-out ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel (swipe right to close on touch) */}
      <div
        ref={panelRef}
        style={{
          transform: entered
            ? `translate3d(${dragOffsetX}px, 0, 0)`
            : 'translate3d(104%, 0, 0)',
          transition: isDragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out',
          opacity: entered ? Math.max(0.4, 1 - dragOffsetX / 420) : 0,
        }}
        className="relative z-10 w-full max-w-md h-full"
      >
        <StudioCard
          className="flex h-full w-full flex-col !rounded-none sm:!rounded-2xl !bg-white dark:!bg-[#1B1A17] !border-0 sm:!border"
        >
          {/* Header */}
          <div className="px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top))] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
              <h2
                id="guide-drawer-title"
                className="text-base font-semibold text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap"
              >
                Guide
              </h2>
            </div>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<X />}
              onClick={onClose}
              aria-label="Close guide"
              className="w-10 !h-10 !px-0 shrink-0 bg-[#EAE7DE] dark:bg-[#2C2A24] text-[#1B1A17] dark:text-[#ECE9E1]"
            />
          </div>

          {/* Section Tabs */}
          <div className="px-5 pt-3.5 pb-3 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
            <GlassTabs
              key={preferences.theme}
              aria-label="Guide topics"
              size="sm"
              value={tab}
              onValueChange={(next) => setTab(next as GuideTab)}
              highlightClassName="bg-white dark:bg-[#2C2A24]"
              className="w-full [&_[role=radio]]:flex-1"
              options={[
                { value: 'start', label: 'Start here' },
                { value: 'concepts', label: 'How it works' },
                { value: 'tips', label: 'Tips' },
              ]}
            />
          </div>

          {/* Scrollable Content */}
          <div className="hb-guide-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4">
            {tab === 'start' ? (
              <>
                <div className="rounded-xl border border-[#1C5A45]/25 dark:border-[#63B995]/30 bg-[#1C5A45]/[0.05] dark:bg-[#63B995]/[0.09] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                      New here?
                    </div>
                    <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-snug">
                      Replay the walkthrough.
                    </p>
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    icon={<Play />}
                    iconPosition="start"
                    onClick={() => {
                      onClose();
                      openTutorial();
                    }}
                    className="bg-[#1C5A45] text-white dark:bg-[#226B52] shrink-0 whitespace-nowrap"
                  >
                    Replay
                  </GlassButton>
                </div>

                <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                  Finite hour banks instead of streaks. Minutes bank permanently — no resets, no
                  guilt.
                </p>

                {/* Step 1 */}
                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <Layers className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>1. Pick a bank</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">20h</strong> skill or
                    outreach, <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">30h</strong>{' '}
                    project, <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">50h</strong>{' '}
                    deep craft — in 5h or 10h sprints.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('banks')}
                    className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                  >
                    <span>Open Banks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Step 2 */}
                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <Timer className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>2. Start a session</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Low energy? <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">{starterLabel}</strong>{' '}
                    is a full win — stop there, or tap{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">Keep going</strong> into
                    Stopwatch. Pomodoro adds breaks.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('focus')}
                    className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                  >
                    <span>Open Focus</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Step 3 */}
                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <TrendingUp className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>3. Wrap up</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Tag <strong className="text-[#2A7A5E] dark:text-[#63B995]">Stretch</strong> or{' '}
                    <strong className="text-[#9A6A1F] dark:text-[#D9A441]">Passive</strong>, leave a{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">next step</strong> for
                    future you.
                  </p>
                </div>

                {/* Step 4 */}
                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <BarChart3 className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>4. Review</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    History in <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">Time Log</strong>;
                    sprints, rhythm, and finish estimates in{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">Insights</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => jumpTo('timelog')}
                      className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                    >
                      <span>Open Log</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo('insights')}
                      className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                    >
                      <span>Open Insights</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {tab === 'concepts' ? (
              <div className="space-y-3.5">
                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Counts up, then down
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Koo &amp; Fishbach&apos;s Small-Area Hypothesis: below half, hours{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">banked</strong> lead.
                    From half, hours{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">left</strong> — the
                    shrinking finish line pulls you on.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Sprints (5h, 10h, 20h)
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Kaufman&apos;s <em>First 20 Hours</em>: 20 focused hours gets you past the
                    frustration barrier. Sprints make that first win come sooner.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Stretch vs passive
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Ericsson&apos;s deliberate practice:{' '}
                    <strong className="text-[#2A7A5E] dark:text-[#63B995]">Stretch</strong> is a
                    specific goal, just past comfort, with feedback.{' '}
                    <strong className="text-[#9A6A1F] dark:text-[#D9A441]">Passive</strong> is
                    tutorials and easy repetition — useful, tracked separately. Aim ~70% stretch.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Bounce-backs &amp; recovery
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Missing a day barely dents a habit (Lally et al.); broken streaks make people
                    quit. Here, returning after{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">2+ days</strong> earns a{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">bounce-back</strong>.{' '}
                    <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">Recovery</strong> is
                    your typical gap before returning.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Next step (Hemingway Bridge)
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    End with one 2-minute action. It waits above Start next time — no blank page.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2DFD4] dark:border-[#2C2A24] bg-[#F6F5F1] dark:bg-[#23221D] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    Weekly rhythm &amp; buffer days
                  </h3>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Pick active days per week in Settings; the rest are buffer days, built in.
                    The starter length is your comeback floor — finishing it counts in full.
                  </p>
                </div>
              </div>
            ) : null}

            {tab === 'tips' ? (
              <div className="space-y-3.5">
                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <ListChecks className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Logging late</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Forgot the timer? <strong className="text-[#1B1A17] dark:text-[#ECE9E1]">Log
                    Time</strong> adds past sessions — even past midnight.
                  </p>
                  <button
                    type="button"
                    onClick={openLogModal}
                    className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                  >
                    <span>Log time</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <Smartphone className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Mobile &amp; offline</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Install from Settings for home-screen launch. Timers track real time through
                    screen locks; offline changes queue and sync on reconnect.
                  </p>
                </div>

                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <Settings className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Settings, briefly</span>
                  </div>
                  <p className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
                    Timer lengths save when you finish editing and never disturb a running timer.
                    Chime, keep-awake, and notifications fire when a block completes. Backups are
                    JSON — no passwords or tokens; import previews first and merge never
                    overwrites.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('settings')}
                    className="hb-hit-y inline-flex items-center gap-1.5 text-xs font-medium text-[#1C5A45] dark:text-[#63B995] hover:underline"
                  >
                    <span>Open Settings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="border-t border-[#E2DFD4] dark:border-[#2C2A24] py-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1]">
                    <Keyboard className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Keyboard shortcuts</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#5E5A4F] dark:text-[#A8A294]">
                    <li className="flex items-center justify-between gap-2">
                      <span>Start / pause timer</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#EFEDE6] dark:bg-[#23221D] font-mono text-xs text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap shrink-0">
                        Space
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Close dialog</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#EFEDE6] dark:bg-[#23221D] font-mono text-xs text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap shrink-0">
                        Esc
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Bank in wrap-up</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#EFEDE6] dark:bg-[#23221D] font-mono text-xs text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap shrink-0">
                        Ctrl / ⌘ + Enter
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Save setting</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#EFEDE6] dark:bg-[#23221D] font-mono text-xs text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap shrink-0">
                        Enter
                      </kbd>
                    </li>
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </StudioCard>
      </div>
    </div>
  );
}
