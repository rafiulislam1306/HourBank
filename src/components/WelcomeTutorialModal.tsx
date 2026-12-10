import { useEffect, useState } from 'react';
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

  // Keyboard support: Esc to close, Left/Right arrows to step through
  useEffect(() => {
    if (!isTutorialOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTutorial();
        return;
      }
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
  }, [isTutorialOpen, step, closeTutorial]);

  if (!isTutorialOpen) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-5"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Bar: Step Counter + Skip / Close */}
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-[#E6E3DC] dark:border-[#2D2B26] space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono tabular-nums font-semibold text-[#1F5E4B] dark:text-[#34A07B]">
                Step {step + 1} of {TOTAL_STEPS}
              </span>
              <span aria-hidden="true" className="text-[#CBC6BC] dark:text-[#3F3C35]">
                ·
              </span>
              <span className="font-medium text-[#5F5B53] dark:text-[#A39E93]">
                {STEP_LABELS[step]}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {!isLast ? (
                <button
                  type="button"
                  onClick={closeTutorial}
                  className="px-2.5 py-1 text-xs font-medium rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  Skip
                </button>
              ) : null}
              <button
                type="button"
                onClick={closeTutorial}
                aria-label="Close tutorial"
                className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive 5-Segment Progress Track */}
          <div
            role="tablist"
            aria-label="Tutorial steps"
            className="grid grid-cols-5 gap-1.5"
          >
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
                          : 'bg-[#E6E3DC] dark:bg-[#2D2B26] group-hover:bg-[#CBC6BC] dark:group-hover:bg-[#3F3C35]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 sm:py-6">
          {step === 0 ? (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <HourBankMark className="w-10 h-10 rounded-[22%] shadow-xs" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5E4B] dark:text-[#34A07B]">
                      Welcome to HourBank
                    </p>
                    <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
                      Mastery Bank &amp; Deliberate Practice Studio
                    </p>
                  </div>
                </div>
                <h2
                  id="tutorial-step-title"
                  className="text-xl sm:text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9] tracking-tight"
                >
                  Build real mastery, without streak anxiety
                </h2>
                <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  HourBank is a calm time studio for learning skills and shipping long-term
                  projects. Every focused minute permanently fills a finite{' '}
                  <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                    Mastery Bank
                  </strong>
                  —never resetting when life gets busy.
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <Layers className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Finite Hour Banks &amp; Small Milestone Sprints
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                      Start with approachable 20h, 30h, or 50h banks broken into fast 5h, 10h, or
                      20h checkpoints.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Built-In Buffer Days &amp; Zero Missed-Day Guilt
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                      Aim for a flexible weekly rhythm (like 4 days/week) with guilt-free off days—
                      and returning after a break is celebrated as a Bounce-Back.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <Flame className="w-4 h-4 mt-0.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Purposeful Practice Quality
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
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
                <h2
                  id="tutorial-step-title"
                  className="text-xl sm:text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9] tracking-tight"
                >
                  Create a Mastery Bank for each skill or project
                </h2>
                <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Open <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">Mastery Banks</strong>{' '}
                  (shown behind this card) to organize projects by category. Pick{' '}
                  <span className="font-mono text-[#191816] dark:text-[#F2EFE9]">20h</span> for a
                  fast skill sprint,{' '}
                  <span className="font-mono text-[#191816] dark:text-[#F2EFE9]">50h</span> for a
                  focused project, or{' '}
                  <span className="font-mono text-[#191816] dark:text-[#F2EFE9]">100h</span> for
                  deep craft.
                </p>
              </div>

              {/* Visual Mini-Preview: Small-Area Progress Framing */}
              <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B] shrink-0"
                    />
                    <span className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9] truncate">
                      Rust Systems Architecture
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93] shrink-0">
                    100h bank · 5 sprints
                  </span>
                </div>

                {/* 5-segment 20h sprint bar */}
                <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                  <div className="h-2 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  <div className="h-2 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  <div className="h-2 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  <div className="h-2 rounded-full bg-[#E6E3DC] dark:bg-[#2D2B26] overflow-hidden">
                    <div className="h-full w-1/3 bg-[#1F5E4B] dark:bg-[#34A07B] rounded-full" />
                  </div>
                  <div className="h-2 rounded-full bg-[#E6E3DC] dark:bg-[#2D2B26]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-lg bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] px-3 py-2.5 space-y-0.5">
                    <div className="text-[11px] font-medium text-[#5F5B53] dark:text-[#A39E93]">
                      Below 50% — Counts Up
                    </div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                      14.5h <span className="text-xs font-sans font-normal text-[#5F5B53] dark:text-[#A39E93]">banked</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#1C1B18] border border-[#1F5E4B]/35 dark:border-[#34A07B]/35 px-3 py-2.5 space-y-0.5">
                    <div className="text-[11px] font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                      From 50% Onward — Counts Down
                    </div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                      38.5h <span className="text-xs font-sans font-normal text-[#5F5B53] dark:text-[#A39E93]">remaining</span>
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
                <h2
                  id="tutorial-step-title"
                  className="text-xl sm:text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9] tracking-tight"
                >
                  Start in seconds inside Focus Studio
                </h2>
                <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Select a Mastery Bank, glance at your saved{' '}
                  <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                    Next Tiny Step
                  </strong>
                  , and choose the tracking mode that fits your energy right now:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#1F5E4B]/35 dark:border-[#34A07B]/35 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                    <Timer className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>15m Starter</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Low-friction entry when starting feels hard. At 0:00, stop guilt-free or tap{' '}
                    <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Keep Going
                    </strong>{' '}
                    to roll straight into Stopwatch.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                    <Clock className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Stopwatch</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Open-ended deep work. Tracks real wall-clock timestamps so your timer stays
                    accurate even if your screen locks.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                    <Sparkles className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>Pomodoro</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Structured focus blocks with automatic short &amp; long breaks. Customize
                    durations anytime in Settings.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                    <Plus className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                    <span>+ Log Time</span>
                  </div>
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                    Forgot to hit start? Tap{' '}
                    <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                      + Log Time
                    </strong>{' '}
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
                <h2
                  id="tutorial-step-title"
                  className="text-xl sm:text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9] tracking-tight"
                >
                  5-second Wrap-Up &amp; Guilt-Free Insights
                </h2>
                <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Every finished session opens a quick Wrap-Up card that keeps your momentum high
                  and feeds your Time Log and Insights automatically:
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <Flame className="w-4 h-4 mt-0.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Tag Stretch vs. Passive Work
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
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

                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <CornerDownRight className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Leave a Next Tiny Step
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                      Jot down one tiny 2-minute action for next time. It appears right above your
                      Start button so you never stare at a blank page.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                  <BarChart3 className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                      Time Log, Bounce-Backs &amp; Projections
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                      Filter history or export CSV in{' '}
                      <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                        Time Log
                      </strong>
                      , and track your Stretch Ratio, Recovery Speed, and rolling finish dates in{' '}
                      <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                        Insights
                      </strong>
                      .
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
                <h2
                  id="tutorial-step-title"
                  className="text-xl sm:text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9] tracking-tight"
                >
                  Choose how you want to start
                </h2>
                <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  {hasExistingLocalSample
                    ? 'HourBank comes pre-loaded with 3 sample Mastery Banks so you can test the timer and Insights right away—or clear them to start with your own goals.'
                    : 'Jump into Focus Studio to start your first session, or open Mastery Banks to create a new goal.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExploreSampleData}
                  className="flex flex-col items-start justify-between gap-3 p-4 rounded-xl bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 transition-colors"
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
                  onClick={handleStartCleanSlate}
                  className="flex flex-col items-start justify-between gap-3 p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] border border-[#E6E3DC] dark:border-[#2D2B26] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                      {hasExistingLocalSample ? (
                        <RefreshCw className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                      ) : (
                        <Layers className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                      )}
                      <span>
                        {hasExistingLocalSample ? 'Start with a Clean Slate' : 'Manage Mastery Banks'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                      {hasExistingLocalSample
                        ? 'Clear the sample projects and create your own first Mastery Bank right away.'
                        : 'Create or organize your 20h, 50h, and 100h Mastery Banks.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                    <span>Open Mastery Banks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                <BookOpen className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                <p>
                  Sign in with Google anytime to sync across devices, install HourBank on Android
                  from <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">Settings</strong>,
                  or replay this walkthrough anytime via the{' '}
                  <strong className="font-medium text-[#191816] dark:text-[#F2EFE9]">?</strong>{' '}
                  Guide button.
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer Controls */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4]/70 dark:bg-[#141311]/70 flex items-center justify-between gap-3 shrink-0">
          {!isFirst ? (
            <button
              type="button"
              onClick={() => setStep((prev) => Math.max(0, prev - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
              <ListChecks className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <span>Takes ~45 seconds</span>
            </div>
          )}

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStep((prev) => Math.min(TOTAL_STEPS - 1, prev + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 transition-colors"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExploreSampleData}
              className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
