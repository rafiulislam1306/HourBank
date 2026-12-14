import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  CornerDownRight,
  Flame,
  Layers,
  ListChecks,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { HourBankMark } from './HourBankLogo';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/ui/glass/GlassDialog';
import type { AppView } from '../types/cadence';

const TOTAL_STEPS = 5;

const STEP_PREVIEW_VIEWS: Partial<Record<number, AppView>> = {
  1: 'banks',
  2: 'focus',
  3: 'insights',
};

const STEP_LABELS = [
  'Welcome',
  'Mastery Banks',
  'Focus Studio',
  'Wrap-Up & Insights',
  'Get Started',
];

export function WelcomeTutorialModal() {
  const {
    isTutorialOpen,
    closeTutorial,
    setActiveView,
    isCloudMode,
    resetGuestSampleData,
    banks,
  } = useCadence();

  const [step, setStep] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Each step starts at the top — carrying a previous step's scroll offset
  // into the next one reads as broken/laggy on mobile.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [step]);

  // Reset to Step 1 whenever the tutorial is opened or replayed
  useEffect(() => {
    if (isTutorialOpen) {
      setStep(0);
    }
  }, [isTutorialOpen]);

  // Gently sync the background workspace view so users see the live screen behind each step
  useEffect(() => {
    if (!isTutorialOpen) return;
    const previewView = STEP_PREVIEW_VIEWS[step];
    if (previewView) {
      setActiveView(previewView);
    }
  }, [isTutorialOpen, step, setActiveView]);

  // Left/Right arrow keyboard navigation (Escape is handled by GlassDialog)
  useEffect(() => {
    if (!isTutorialOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' && step < TOTAL_STEPS - 1) {
        e.preventDefault();
        setStep((prev) => Math.min(TOTAL_STEPS - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' && step > 0) {
        e.preventDefault();
        setStep((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTutorialOpen, step]);

  const handleExploreSampleData = () => {
    setActiveView('focus');
    closeTutorial();
  };

  const handleStartCleanSlate = () => {
    if (!isCloudMode) {
      resetGuestSampleData(true);
    }
    setActiveView('banks');
    closeTutorial();
  };

  const isFirst = step === 0;
  const isLast = step === TOTAL_STEPS - 1;
  const hasExistingLocalSample = !isCloudMode && banks.length > 0;

  return (
    <GlassDialog
      open={isTutorialOpen}
      onOpenChange={(next) => {
        if (!next) closeTutorial();
      }}
    >
      <GlassDialogContent
        tint={0.86}
        blur={20}
        className="!w-[min(36rem,calc(100%-1.5rem))] !rounded-[28px] sm:!rounded-[32px] !p-5 sm:!p-6"
      >
        {/* Top Bar: Step Counter + Skip / Close */}
        <div className="space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-display tabular-nums font-semibold text-[#1F5E4B] dark:text-[#34A07B]">
                Step {step + 1} of {TOTAL_STEPS}
              </span>
              <span aria-hidden="true" className="opacity-35">
                ·
              </span>
              <span className="font-medium opacity-75">{STEP_LABELS[step]}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {!isLast ? (
                <button
                  type="button"
                  onClick={closeTutorial}
                  className="inline-flex h-9 items-center px-3.5 text-[13px] font-medium rounded-full text-current/70 hover:text-current hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  Skip
                </button>
              ) : null}
              {isLast ? (
              <button
                type="button"
                onClick={closeTutorial}
                aria-label="Close tutorial"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-current/60 hover:text-current hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              ) : null}
            </div>
          </div>

          {/* Interactive 5-Segment Progress Track */}
          <div role="tablist" aria-label="Tutorial steps" className="grid grid-cols-5 gap-1.5">
            {STEP_LABELS.map((label, idx) => {
              const isCurrent = idx === step;
              const isDone = idx < step;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Step ${idx + 1}: ${label}`}
                  onClick={() => setStep(idx)}
                  className="group py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 rounded"
                >
                  <span
                    className={`block h-1.5 w-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-[#1F5E4B] dark:bg-[#34A07B]'
                        : isDone
                          ? 'bg-[#1F5E4B]/45 dark:bg-[#34A07B]/45 group-hover:bg-[#1F5E4B]/70'
                          : 'bg-current/12 group-hover:bg-current/25'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-0.5 py-1">
          {step === 0 ? (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <HourBankMark className="w-10 h-10 rounded-[22%] shadow-xs" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                      Welcome to HourBank
                    </p>
                    <p className="text-xs opacity-70">
                      Mastery Bank &amp; Deliberate Practice Studio
                    </p>
                  </div>
                </div>
                <GlassDialogTitle className="!text-xl sm:!text-2xl tracking-tight">
                  Build real mastery, without streak anxiety
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  HourBank is a calm time studio for learning skills and shipping long-term
                  projects. Every focused minute permanently fills a finite{' '}
                  <strong className="font-semibold opacity-100">Mastery Bank</strong>—never
                  resetting when life gets busy.
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <Layers className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      Finite Hour Banks &amp; Small Milestone Sprints
                    </div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Start with approachable 20h, 30h, or 50h banks broken into fast 5h, 10h, or
                      20h checkpoints.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      Built-In Buffer Days &amp; Zero Missed-Day Guilt
                    </div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Aim for a flexible weekly rhythm (like 4 days/week) with guilt-free off days—
                      and returning after a break is celebrated as a Bounce-Back.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <Flame className="w-4 h-4 mt-0.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">Purposeful Practice Quality</div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Distinguish active <em>Stretch Work</em> from passive tutorials so your hours
                      actually build skill.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                  1. Organize Your Goals
                </p>
                <GlassDialogTitle className="!text-xl sm:!text-2xl tracking-tight">
                  Pick a Blueprint with the right timing built in
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Open <strong className="font-semibold">Mastery Banks</strong> to pick a goal
                  blueprint—<span className="font-display">20h</span> for a New Skill or Client
                  Outreach, <span className="font-display">30h</span> for a Project / MVP, or{' '}
                  <span className="font-display">50h</span> for Deep Craft—with recommended{' '}
                  <span className="font-display">5h</span> or <span className="font-display">10h</span>{' '}
                  sprints and pace guidance.
                </p>
              </div>

              {/* Visual Mini-Preview: Small-Area Progress Framing */}
              <div className="rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B] shrink-0"
                    />
                    <span className="text-sm font-semibold truncate">
                      Client Outreach Campaign
                    </span>
                  </div>
                  <span className="text-xs font-display tabular-nums opacity-70 shrink-0">
                    20h bank · 4 × 5h sprints
                  </span>
                </div>

                {/* 4-segment 5h sprint bar */}
                <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                  <div className="h-2 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  <div className="h-2 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  <div className="h-2 rounded-full bg-current/12 overflow-hidden">
                    <div className="h-full w-1/2 bg-[#1F5E4B] dark:bg-[#34A07B] rounded-full" />
                  </div>
                  <div className="h-2 rounded-full bg-current/12" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-xl bg-white/75 dark:bg-black/25 border border-black/8 dark:border-white/10 px-3 py-2.5 space-y-0.5">
                    <div className="text-xs font-medium opacity-70">
                      Below 50% — Counts Up
                    </div>
                    <div className="text-sm font-display tabular-nums font-semibold">
                      7.5h <span className="text-xs font-sans font-normal opacity-70">banked</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#1F5E4B]/[0.07] dark:bg-[#34A07B]/[0.12] border border-[#1F5E4B]/30 dark:border-[#34A07B]/35 px-3 py-2.5 space-y-0.5">
                    <div className="text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                      From 50% Onward — Counts Down
                    </div>
                    <div className="text-sm font-display tabular-nums font-semibold">
                      7.5h{' '}
                      <span className="text-xs font-sans font-normal opacity-70">remaining</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                  2. Track Your Time
                </p>
                <GlassDialogTitle className="!text-xl sm:!text-2xl tracking-tight">
                  Start in seconds inside Focus Studio
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Select a Mastery Bank, glance at your saved{' '}
                  <strong className="font-semibold">Next Tiny Step</strong>, and choose the tracking
                  mode that fits your energy right now:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[#1F5E4B]/[0.07] dark:bg-[#34A07B]/[0.12] border border-[#1F5E4B]/30 dark:border-[#34A07B]/35 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Timer className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>15m Starter</span>
                  </div>
                  <p className="text-xs opacity-75 leading-relaxed">
                    Low-friction entry when starting feels hard. At 0:00, stop guilt-free or tap{' '}
                    <strong className="font-semibold">Keep Going</strong> to roll straight into
                    Stopwatch.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Clock className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Stopwatch</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">
                    Open-ended deep work. Tracks real wall-clock timestamps so your timer stays
                    accurate even if your screen locks.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Sparkles className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Pomodoro</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">
                    Structured focus blocks with automatic short &amp; long breaks. Customize
                    durations anytime in Settings.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Plus className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>+ Log Time</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">
                    Forgot to hit start? Tap <strong className="font-semibold">+ Log Time</strong>{' '}
                    in the top bar to log past or offline blocks in seconds.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                  3. Close the Loop
                </p>
                <GlassDialogTitle className="!text-xl sm:!text-2xl tracking-tight">
                  5-second Wrap-Up &amp; Guilt-Free Insights
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Every finished session opens a quick Wrap-Up card that keeps your momentum high
                  and feeds your Time Log and Insights automatically:
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <Flame className="w-4 h-4 mt-0.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">Tag Stretch vs. Passive Work</div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Mark{' '}
                      <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">
                        Stretch Work
                      </span>{' '}
                      when tackling an active challenge with feedback, or{' '}
                      <span className="text-[#B45309] dark:text-[#FBBF24] font-medium">
                        Passive
                      </span>{' '}
                      for tutorials and routine review.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <CornerDownRight className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">Leave a Next Tiny Step</div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Jot down one tiny 2-minute action for next time. It appears right above your
                      Start button so you never stare at a blank page.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10">
                  <BarChart3 className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">
                      Time Log, Bounce-Backs &amp; Projections
                    </div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Filter and edit your history in{' '}
                      <strong className="font-semibold">Time Log</strong>, and track your Stretch
                      Ratio, Recovery Speed, and rolling finish dates in{' '}
                      <strong className="font-semibold">Insights</strong>.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                  Ready to Begin
                </p>
                <GlassDialogTitle className="!text-xl sm:!text-2xl tracking-tight">
                  Choose how you want to start
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  {hasExistingLocalSample
                    ? 'HourBank comes pre-loaded with 3 sample Mastery Banks so you can test the timer and Insights right away—or clear them to start with your own goals.'
                    : 'Jump into Focus Studio to start your first session, or open Mastery Banks to create a new goal.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  data-glass-pick=""
                  onClick={handleExploreSampleData}
                  className="flex flex-col items-start justify-between gap-3 p-4 rounded-2xl bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {hasExistingLocalSample ? 'Explore with Sample Data' : 'Open Focus Studio'}
                      </span>
                    </div>
                    <p className="text-xs text-white/85 leading-relaxed">
                      {hasExistingLocalSample
                        ? 'Try starting a 15-minute block and explore Insights using the built-in examples.'
                        : 'Head straight to the focus timer and bank your next session.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-white">
                    <span>Go to Focus Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  data-glass-pick=""
                  onClick={handleStartCleanSlate}
                  className="flex flex-col items-start justify-between gap-3 p-4 rounded-2xl bg-white/65 dark:bg-black/25 hover:bg-white/85 dark:hover:bg-black/35 border border-black/10 dark:border-white/15 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      {hasExistingLocalSample ? (
                        <RefreshCw className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                      ) : (
                        <Layers className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                      )}
                      <span>
                        {hasExistingLocalSample ? 'Start with a Clean Slate' : 'Manage Mastery Banks'}
                      </span>
                    </div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      {hasExistingLocalSample
                        ? 'Clear the sample projects and create your own first Mastery Bank right away.'
                        : 'Create or organize your 20h, 30h, and 50h Mastery Banks with guided blueprints.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                    <span>Open Mastery Banks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 text-xs opacity-75 leading-relaxed">
                <BookOpen className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                <p>
                  Sign in with Google anytime to sync across devices, install HourBank on Android
                  from <strong className="font-semibold">Settings</strong>, or replay this
                  walkthrough anytime via the <strong className="font-semibold">?</strong> Guide
                  button.
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer Controls */}
        <div className="pt-3 border-t border-current/10 flex items-center justify-between gap-3 shrink-0">
          {!isFirst ? (
            <button
              type="button"
              data-glass-pick=""
              onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              className="inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold rounded-full bg-current/10 hover:bg-current/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-xs opacity-70">
              <ListChecks className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <span>Takes ~45 seconds</span>
            </div>
          )}

          {!isLast ? (
            <button
              type="button"
              data-glass-pick=""
              onClick={() => setStep((prev) => Math.min(TOTAL_STEPS - 1, prev + 1))}
              className="inline-flex h-10 items-center gap-1.5 px-5 text-xs font-semibold rounded-full bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 transition-colors"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              data-glass-pick=""
              onClick={handleExploreSampleData}
              className="h-10 px-4 text-xs font-semibold rounded-full bg-current/10 hover:bg-current/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
