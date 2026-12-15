import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  CornerDownRight,
  TrendingUp,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  Hourglass,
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
        className="hb-tutorial !w-[min(36rem,calc(100%-1.5rem))] !h-auto !max-h-[min(46rem,calc(100svh-1.5rem))] !rounded-2xl !p-4 sm:!p-6 !gap-3"
      >
        {/* Top Bar: Step Counter + Skip / Close */}
        <div className="space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-display tabular-nums font-semibold text-[#1C5A45] dark:text-[#63B995]">
                {step + 1}/{TOTAL_STEPS}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {!isLast ? (
                <button
                  type="button"
                  onClick={closeTutorial}
                  className="inline-flex h-9 items-center px-3.5 text-[13px] font-medium rounded-lg text-current/70 hover:text-current hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 transition-colors"
                >
                  Skip
                </button>
              ) : null}
              {isLast ? (
              <button
                type="button"
                onClick={closeTutorial}
                aria-label="Close tutorial"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-current/60 hover:text-current hover:bg-current/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 transition-colors"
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
                  className="hb-hit-y group flex h-8 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 rounded"
                >
                  <span
                    className={`block h-[3px] w-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-[#1C5A45] dark:bg-[#63B995]'
                        : isDone
                          ? 'bg-[#1C5A45]/45 dark:bg-[#63B995]/45 group-hover:bg-[#1C5A45]/70'
                          : 'bg-current/12 group-hover:bg-current/25'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div ref={scrollRef} className="hb-tut-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-0.5">
          {step === 0 ? (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <HourBankMark className="w-10 h-10 rounded-[22%] shadow-xs" />
                <GlassDialogTitle className="!font-serif !font-normal !text-[30px] sm:!text-[34px] !leading-[1.12] tracking-normal">
                  Mastery, without streak anxiety
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Bank focused minutes toward finite goals. Nothing resets.
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <Layers className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">Finite banks, small sprints</div>
                </li>

                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">Buffer days, no guilt</div>
                </li>

                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <TrendingUp className="w-4 h-4 mt-0.5 shrink-0 text-[#2A7A5E] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">Stretch vs passive, tagged honestly</div>
                </li>
              </ul>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <GlassDialogTitle className="!font-serif !font-normal !text-[30px] sm:!text-[34px] !leading-[1.12] tracking-normal">
                  Pick a bank size
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  20h skill, 30h project, 50h deep craft — split into 5–10h sprints.
                </p>
              </div>

              {/* Visual Mini-Preview: Small-Area Progress Framing */}
              <div className="rounded-2xl bg-white/55 dark:bg-black/20 border border-black/8 dark:border-white/10 p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#1C5A45] dark:bg-[#63B995] shrink-0"
                    />
                    <span className="text-sm font-semibold truncate">
                      Client Outreach Campaign
                    </span>
                  </div>
                  <span className="text-xs font-display tabular-nums opacity-70 shrink-0">
                    20h · 4 × 5h
                  </span>
                </div>

                {/* 4-segment 5h sprint bar */}
                <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                  <div className="h-2 rounded-full bg-[#1C5A45] dark:bg-[#63B995]" />
                  <div className="h-2 rounded-full bg-[#1C5A45] dark:bg-[#63B995]" />
                  <div className="h-2 rounded-full bg-current/12 overflow-hidden">
                    <div className="h-full w-1/2 bg-[#1C5A45] dark:bg-[#63B995] rounded-full" />
                  </div>
                  <div className="h-2 rounded-full bg-current/12" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-xl bg-white/75 dark:bg-black/25 border border-black/8 dark:border-white/10 px-3 py-2.5 space-y-0.5">
                    <div className="text-xs font-medium opacity-70">Below half: counts up</div>
                    <div className="text-sm font-display tabular-nums font-semibold">
                      7.5h <span className="text-xs font-sans font-normal opacity-70">banked</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#1C5A45]/[0.07] dark:bg-[#63B995]/[0.12] border border-[#1C5A45]/30 dark:border-[#63B995]/35 px-3 py-2.5 space-y-0.5">
                    <div className="text-xs font-medium text-[#1C5A45] dark:text-[#63B995]">
                      From half: counts down
                    </div>
                    <div className="text-sm font-display tabular-nums font-semibold">
                      7.5h <span className="text-xs font-sans font-normal opacity-70">left</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <GlassDialogTitle className="!font-serif !font-normal !text-[30px] sm:!text-[34px] !leading-[1.12] tracking-normal">
                  Start in seconds
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Pick a bank and a mode. Your next step is waiting.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <div className="p-3 rounded-xl bg-[#1C5A45]/[0.07] dark:bg-[#63B995]/[0.12] border border-[#1C5A45]/30 dark:border-[#63B995]/35 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Timer className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>15m Starter</span>
                  </div>
                  <p className="text-xs opacity-75 leading-relaxed">
                    Stop at 15m, guilt-free — or keep going.
                  </p>
                </div>

                <div className="py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Clock className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Stopwatch</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">Open-ended deep work.</p>
                </div>

                <div className="py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Hourglass className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>Pomodoro</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">Focus, then breaks.</p>
                </div>

                <div className="py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24] space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Plus className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                    <span>+ Log Time</span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">Add past sessions.</p>
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <GlassDialogTitle className="!font-serif !font-normal !text-[30px] sm:!text-[34px] !leading-[1.12] tracking-normal">
                  Wrap up in seconds
                </GlassDialogTitle>
                <p className="text-sm opacity-75 leading-relaxed">
                  Tag the session, leave your next step. Log and Insights update themselves.
                </p>
              </div>

              <ul className="space-y-2.5">
                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <TrendingUp className="w-4 h-4 mt-0.5 shrink-0 text-[#2A7A5E] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">
                    <span className="text-[#2A7A5E] dark:text-[#63B995]">Stretch</span> or{' '}
                    <span className="text-[#9A6A1F] dark:text-[#D9A441]">Passive</span> — tag it
                    honestly
                  </div>
                </li>

                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <CornerDownRight className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">Leave a 2-minute next step</div>
                </li>

                <li className="flex items-center gap-3 py-3 border-t border-[#E2DFD4] dark:border-[#2C2A24]">
                  <BarChart3 className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
                  <div className="text-sm font-medium">Bounce-backs, not streaks</div>
                </li>
              </ul>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <GlassDialogTitle className="!font-serif !font-normal !text-[30px] sm:!text-[34px] !leading-[1.12] tracking-normal">
                  Choose your start
                </GlassDialogTitle>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  data-glass-pick=""
                  onClick={handleExploreSampleData}
                  className="flex flex-col items-start justify-between gap-2 p-3.5 rounded-xl bg-[#1C5A45] hover:bg-[#164A39] dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] text-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/50 dark:focus-visible:ring-[#63B995]/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {hasExistingLocalSample ? 'Explore samples' : 'Open Focus'}
                      </span>
                    </div>
                    <p className="text-xs text-white/85 leading-relaxed">
                      {hasExistingLocalSample
                        ? 'Try the 3 sample banks.'
                        : 'Bank your next session.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-white">
                    <span>Go to Focus</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  data-glass-pick=""
                  onClick={handleStartCleanSlate}
                  className="flex flex-col items-start justify-between gap-2 p-3.5 rounded-xl bg-white dark:bg-[#23221D] border border-[#DDD9CC] dark:border-[#37342C] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      {hasExistingLocalSample ? (
                        <RefreshCw className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                      ) : (
                        <Layers className="w-4 h-4 text-[#1C5A45] dark:text-[#63B995] shrink-0" />
                      )}
                      <span>
                        {hasExistingLocalSample ? 'Start clean' : 'Your banks'}
                      </span>
                    </div>
                    <p className="text-xs opacity-70 leading-relaxed">
                      {hasExistingLocalSample
                        ? 'Clear samples, make your own.'
                        : 'Create or organize banks.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1C5A45] dark:text-[#63B995]">
                    <span>Open Banks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#F6F5F1] dark:bg-[#23221D] border border-[#E2DFD4] dark:border-[#2C2A24] text-xs opacity-75 leading-relaxed">
                <BookOpen className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
                <p>Sync, install, and replay live in Settings.</p>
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
              className="inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold rounded-[10px] bg-current/10 hover:bg-current/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span />
          )}

          {!isLast ? (
            <button
              type="button"
              data-glass-pick=""
              onClick={() => setStep((prev) => Math.min(TOTAL_STEPS - 1, prev + 1))}
              className="inline-flex h-10 items-center gap-1.5 px-5 text-xs font-semibold rounded-[10px] bg-[#1C5A45] hover:bg-[#164A39] dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/50 dark:focus-visible:ring-[#63B995]/50 transition-colors"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              data-glass-pick=""
              onClick={handleExploreSampleData}
              className="h-10 px-4 text-xs font-semibold rounded-[10px] bg-current/10 hover:bg-current/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/40 dark:focus-visible:ring-[#63B995]/40 transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
