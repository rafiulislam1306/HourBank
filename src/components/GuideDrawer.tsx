import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ArrowRight,
  Timer,
  Layers,
  ListChecks,
  BarChart3,
  Settings,
  Flame,
  Smartphone,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { StudioCard } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import type { AppView } from '../types/cadence';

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
      className={`fixed inset-0 z-50 flex justify-end p-2.5 sm:p-3 ${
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

      {/* Liquid Glass Slide-over Panel (swipe right to close on touch) */}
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
          className="w-full h-full !rounded-[30px] flex flex-col !bg-white dark:!bg-[#1B1A18]"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <h2
                id="guide-drawer-title"
                className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap"
              >
                Guide &amp; Quick Help
              </h2>
            </div>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<X />}
              onClick={onClose}
              aria-label="Close guide"
              className="w-10 !h-10 !px-0 shrink-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
            />
          </div>

          {/* Liquid Glass Section Tabs */}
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
                { value: 'start', label: 'Start Here' },
                { value: 'concepts', label: 'How It Works' },
                { value: 'tips', label: 'Tips' },
              ]}
            />
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-5 space-y-4">
            {tab === 'start' ? (
              <>
                <div className="rounded-2xl border border-[#1F5E4B]/25 dark:border-[#34A07B]/30 bg-[#1F5E4B]/[0.05] dark:bg-[#34A07B]/[0.09] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#191816] dark:text-[#F2EFE9]">
                      New to HourBank?
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-snug">
                      Take the 5-step interactive walkthrough anytime.
                    </p>
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    icon={<Sparkles />}
                    iconPosition="start"
                    onClick={() => {
                      onClose();
                      openTutorial();
                    }}
                    className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56] shrink-0 whitespace-nowrap"
                  >
                    Replay
                  </GlassButton>
                </div>

                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  HourBank replaces stressful daily streaks with finite hour banks. Every focused
                  minute permanently builds toward your goal — no resets, no guilt.
                </p>

                {/* Step 1 */}
                <div className="rounded-2xl border border-[#E6E3DC]/90 dark:border-[#2D2B26]/90 bg-[#F8F7F4]/80 dark:bg-[#141311]/75 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Layers className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>1. Pick a Blueprint Mastery Bank</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Choose a guided timing blueprint (<strong className="text-[#191816] dark:text-[#F2EFE9]">20h</strong>{' '}
                    for a New Skill or Client Outreach, <strong className="text-[#191816] dark:text-[#F2EFE9]">30h</strong>{' '}
                    for a Project / MVP, or <strong className="text-[#191816] dark:text-[#F2EFE9]">50h</strong>{' '}
                    for Deep Craft) with approachable 5h or 10h milestone sprints.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('banks')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Go to Mastery Banks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Step 2 */}
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Timer className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>2. Start with {starterLabel}, Stopwatch, or Pomodoro</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Feeling resistance? Pick <strong className="text-[#191816] dark:text-[#F2EFE9]">{starterLabel}</strong>{' '}
                    for a low-pressure entry. When your starter block finishes, tap{' '}
                    <strong className="text-[#191816] dark:text-[#F2EFE9]">Keep Going</strong> to roll
                    directly into Stopwatch mode without losing a second.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('focus')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Open Focus Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Step 3 */}
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Flame className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>3. Finish with the 5-Second Wrap-Up</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Tag whether the block was <strong className="text-[#15803D] dark:text-[#4ADE80]">Stretch Work</strong>{' '}
                    or <strong className="text-[#B45309] dark:text-[#FBBF24]">Passive</strong>, and
                    leave a <strong className="text-[#191816] dark:text-[#F2EFE9]">Next Tiny Step</strong>{' '}
                    breadcrumb so future you knows exactly where to pick up in 2 minutes.
                  </p>
                </div>

                {/* Step 4 */}
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <BarChart3 className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>4. Track Logs &amp; Guilt-Free Insights</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Inspect, filter, or edit your history in <strong className="text-[#191816] dark:text-[#F2EFE9]">Time Log</strong>,
                    and watch your milestone sprints, Weekly Rhythm, Stretch Ratio, Bounce-Backs, and
                    estimated finish dates in <strong className="text-[#191816] dark:text-[#F2EFE9]">Insights</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => jumpTo('timelog')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                    >
                      <span>Open Time Log</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo('insights')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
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
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Small-Area Progress Framing
                  </h3>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Based on Koo &amp; Fishbach&apos;s Small-Area Hypothesis: below 50%, HourBank
                    highlights hours <strong className="text-[#191816] dark:text-[#F2EFE9]">banked</strong>{' '}
                    so early wins feel encouraging. At 50% onward, it flips to hours{' '}
                    <strong className="text-[#191816] dark:text-[#F2EFE9]">remaining</strong> so the
                    shrinking finish line pulls you forward.
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Small Milestone Sprints (5h, 10h, 20h)
                  </h3>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Inspired by Josh Kaufman&apos;s <em>First 20 Hours</em>: 20 focused hours pushes
                    you past the early &ldquo;frustration barrier&rdquo; into functional competence—or
                    completes a full outreach campaign. Breaking a 20h bank into four{' '}
                    <strong className="text-[#191816] dark:text-[#F2EFE9]">5h sprints</strong> (and
                    larger 50h–100h banks into 10h–20h sprints) gives you fast, motivating checkpoints.
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Purposeful Practice: Stretch vs. Passive
                  </h3>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Rooted in K. Anders Ericsson&apos;s research on expertise:{' '}
                    <strong className="text-[#15803D] dark:text-[#4ADE80]">Stretch Work</strong>{' '}
                    combines a specific micro-goal, working just beyond comfort, and active
                    self-correction/feedback.{' '}
                    <strong className="text-[#B45309] dark:text-[#FBBF24]">Passive / Maintenance</strong>{' '}
                    covers tutorials, light reading, or comfortable repetition—useful, but tracked
                    separately so you don&apos;t plateau.
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Bounce-Backs &amp; Recovery Speed
                  </h3>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Habit research (Lally et al., 2009) shows missing a single day barely affects
                    long-term habits—rigid streaks backfire by triggering the{' '}
                    <em>Abstinence Violation Effect</em> (&ldquo;I broke it, so I quit&rdquo;).
                    HourBank never resets your hours: returning after{' '}
                    <strong className="text-[#191816] dark:text-[#F2EFE9]">2+ missed days</strong>{' '}
                    earns a <strong className="text-[#191816] dark:text-[#F2EFE9]">Bounce-Back</strong>,
                    and <strong className="text-[#191816] dark:text-[#F2EFE9]">Recovery Speed</strong>{' '}
                    measures how quickly you return after pauses.
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Next Tiny Step (Hemingway Bridge)
                  </h3>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    End each session—live or manual—by noting one concrete 2-minute starting action.
                    Combining the <em>Hemingway Bridge</em> with the <em>Zeigarnik Effect</em> removes
                    blank-page friction and appears right above your Start button next time.
                  </p>
                </div>
              </div>
            ) : null}

            {tab === 'tips' ? (
              <div className="space-y-3.5">
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <ListChecks className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Logging Offline or Late-Night Blocks</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Forgot to start the timer? Tap <strong className="text-[#191816] dark:text-[#F2EFE9]">+ Log Time</strong>{' '}
                    in the top bar. You can also update your bank&apos;s Next Tiny Step there, and
                    midnight-crossing blocks (like 11:30 PM to 12:45 AM) wrap cleanly into the next day.
                  </p>
                  <button
                    type="button"
                    onClick={openLogModal}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Log a session manually now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Smartphone className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Using HourBank on Mobile &amp; Offline</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Install HourBank to your home screen via Settings. Your timer tracks real clock
                    time across screen locks, supports <strong className="text-[#191816] dark:text-[#F2EFE9]">Keep Screen Awake</strong>{' '}
                    and <strong className="text-[#191816] dark:text-[#F2EFE9]">Timer Notifications</strong>,
                    and queues signed-in offline sessions to sync automatically once reconnected.
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Settings className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Appearance, Intervals &amp; Cloud Sync</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Customize Starter and Pomodoro durations, switch Light or Dark mode, configure
                    chimes and notifications, and manage Google Cloud Sync right inside Settings.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo('settings')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Open Settings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.025] dark:bg-white/[0.04] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    <Sparkles className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Quick Keyboard Shortcuts (Desktop)</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#5F5B53] dark:text-[#A39E93]">
                    <li className="flex items-center justify-between gap-2">
                      <span>Start or pause timer in Focus Studio</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-xs text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap shrink-0">
                        Space
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Close any modal or guide</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-xs text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap shrink-0">
                        Esc
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Bank session inside Wrap-Up</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-xs text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap shrink-0">
                        Ctrl / ⌘ + Enter
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Save edited interval in Settings</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-xs text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap shrink-0">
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
