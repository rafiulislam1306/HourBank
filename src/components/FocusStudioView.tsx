import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  Check,
  RotateCcw,
  SkipForward,
  CornerDownRight,
  Pencil,
  Trash2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useCadence, useTimerClock } from '../context/CadenceContext';
import {
  computeBankMetrics,
  computeBounceBackStats,
  computeWeeklyRhythm,
  toLocalDateKey,
} from '../lib/masteryEngine';
import {
  formatClock,
  formatDurationHuman,
  formatHours,
  formatTimeRange,
  getElapsedMs,
} from '../lib/timerEngine';
import { LIMITS } from '../lib/validation';
import { SprintBar } from './SprintBar';
import { ConfirmDialog } from './ConfirmDialog';
import { StudioCard, SECONDARY_GLASS_BTN, TINTED_GLASS_INPUT } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/ui/glass/GlassButtonGroup';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import { GlassSelect, type GlassSelectOption } from '@/components/ui/glass/GlassSelect';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import type { ActiveTimerDraft, TimerMode, TimeSession } from '../types/cadence';
import { preloadWrapUpModal } from './lazyModals';

function FocusClockReadout({
  timerDraft,
  starterMinutes,
  isBreak,
}: {
  timerDraft: ActiveTimerDraft;
  starterMinutes: number;
  isBreak: boolean;
}) {
  const { elapsedMs, remainingMs } = useTimerClock();
  const displayMs =
    timerDraft.mode === 'stopwatch'
      ? elapsedMs
      : remainingMs ?? timerDraft.targetDurationMs ?? starterMinutes * 60_000;
  const clockText = formatClock(displayMs, timerDraft.mode === 'stopwatch');

  return (
    <div
      data-testid="focus-clock-readout"
      className={`font-display tabular-nums font-medium tracking-tight leading-none select-none ${
        timerDraft.mode === 'stopwatch'
          ? 'text-[2.75rem] sm:text-[3.5rem]'
          : 'text-[3.5rem] sm:text-[4rem]'
      } ${
        isBreak
          ? 'text-[#B45309] dark:text-[#FBBF24]'
          : 'text-[#191816] dark:text-[#F2EFE9]'
      }`}
    >
      {clockText}
    </div>
  );
}

export function FocusStudioView() {
  const {
    categories,
    banks,
    sessions,
    preferences,
    timerDraft,
    setTimerMode,
    setTimerProject,
    setTimerMicroGoal,
    startOrResumeTimer,
    pauseActiveTimer,
    resetActiveTimer,
    finishActiveTimer,
    skipBreakPhase,
    launchBankInFocus,
    openManualModal,
    deleteSession,
    setActiveView,
    pendingWrapUp,
    isManualModalOpen,
    isTutorialOpen,
  } = useCadence();

  const [sessionToDelete, setSessionToDelete] = useState<TimeSession | null>(null);
  const [confirmResetElapsedSeconds, setConfirmResetElapsedSeconds] = useState<number | null>(null);
  const [comebackDismissedForBank, setComebackDismissedForBank] = useState<string | null>(null);
  const [dayRefreshTick, setDayRefreshTick] = useState(0);

  // Refresh day-based metrics only on tab focus if midnight passed (never every 250ms)
  useEffect(() => {
    let lastDateKey = toLocalDateKey(Date.now());
    const checkDayRollover = () => {
      const currentKey = toLocalDateKey(Date.now());
      if (currentKey !== lastDateKey) {
        lastDateKey = currentKey;
        setDayRefreshTick((prev) => prev + 1);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkDayRollover();
    };
    const intervalId = window.setInterval(checkDayRollover, 60_000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const metricsNowMs = useMemo(
    () => Date.now(),
    [banks, sessions, dayRefreshTick],
  );

  const activeBanks = useMemo(() => banks.filter((b) => !b.archived), [banks]);
  const selectedBank = useMemo(
    () => banks.find((b) => b.id === timerDraft.projectId) ?? activeBanks[0] ?? null,
    [banks, activeBanks, timerDraft.projectId],
  );
  const selectedBankMetrics = useMemo(
    () => (selectedBank ? computeBankMetrics(selectedBank, sessions, metricsNowMs) : null),
    [selectedBank, sessions, metricsNowMs],
  );

  const todayKey = toLocalDateKey(metricsNowMs);
  const todaySessions = useMemo(
    () =>
      sessions
        .filter((s) => toLocalDateKey(s.startedAt) === todayKey)
        .sort((a, b) => b.startedAt - a.startedAt),
    [sessions, todayKey],
  );
  const todaySeconds = useMemo(
    () => todaySessions.reduce((sum, s) => sum + s.durationSeconds, 0),
    [todaySessions],
  );
  const todayStretchCount = useMemo(
    () => todaySessions.filter((s) => s.quality === 'stretch').length,
    [todaySessions],
  );
  const bounceStats = useMemo(
    () => computeBounceBackStats(sessions, metricsNowMs),
    [sessions, metricsNowMs],
  );
  const weeklyRhythm = useMemo(
    () => computeWeeklyRhythm(sessions, metricsNowMs, preferences.weeklyTargetDays),
    [sessions, metricsNowMs, preferences.weeklyTargetDays],
  );

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.id, b])), [banks]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const bankSelectOptions = useMemo<GlassSelectOption[]>(() => {
    const opts: GlassSelectOption[] = [];
    const seen = new Set<string>();
    const makeLabel = (name: string, hours: number) => `${name} · ${hours}h`;
    for (const cat of categories) {
      const catBanks = activeBanks.filter((b) => b.categoryId === cat.id);
      for (const b of catBanks) {
        seen.add(b.id);
        opts.push({
          value: b.id,
          label: makeLabel(b.name, Math.round(b.targetTotalMinutes / 60)),
        });
      }
    }
    for (const b of activeBanks) {
      if (!seen.has(b.id)) {
        opts.push({
          value: b.id,
          label: makeLabel(b.name, Math.round(b.targetTotalMinutes / 60)),
        });
      }
    }
    return opts;
  }, [categories, activeBanks]);

  const isRunning = timerDraft.status === 'running';
  const isPaused = timerDraft.status === 'paused';
  const isIdle = timerDraft.status === 'idle';
  const isBreak = timerDraft.mode === 'pomodoro' && timerDraft.phase !== 'focus';

  const handleStart = () => {
    if (
      timerDraft.status === 'idle' &&
      !timerDraft.microGoal.trim() &&
      selectedBank?.nextTinyStep.trim()
    ) {
      setTimerMicroGoal(selectedBank.nextTinyStep);
    }
    startOrResumeTimer();
  };

  const handleRequestReset = () => {
    const currentElapsedMs = getElapsedMs(timerDraft, Date.now());
    if (!isBreak && currentElapsedMs >= 15_000) {
      setConfirmResetElapsedSeconds(Math.max(1, Math.round(currentElapsedMs / 1000)));
      return;
    }
    resetActiveTimer();
  };

  // Desktop Spacebar shortcut to Start / Pause timer when not typing or inside a dialog
  useEffect(() => {
    if (activeBanks.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        pendingWrapUp ||
        isManualModalOpen ||
        isTutorialOpen ||
        confirmResetElapsedSeconds !== null ||
        sessionToDelete
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          tag === 'A' ||
          target.isContentEditable ||
          Boolean(target.closest('[role="combobox"], [role="listbox"], [role="tab"], [role="radio"], button, a'))
        ) {
          return;
        }
      }

      e.preventDefault();
      if (isRunning) {
        pauseActiveTimer();
      } else {
        handleStart();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeBanks.length,
    isRunning,
    pendingWrapUp,
    isManualModalOpen,
    isTutorialOpen,
    confirmResetElapsedSeconds,
    sessionToDelete,
    pauseActiveTimer,
    startOrResumeTimer,
    timerDraft.status,
    timerDraft.microGoal,
    selectedBank,
    setTimerMicroGoal,
  ]);

  const modeTabOptions: { value: TimerMode; label: string }[] = [
    { value: 'starter15', label: `${preferences.starterMinutes}m Starter` },
    { value: 'stopwatch', label: 'Stopwatch' },
    { value: 'pomodoro', label: 'Pomodoro' },
  ];

  const primaryStartLabel = isPaused
    ? 'Resume'
    : isBreak
      ? 'Start Break'
      : timerDraft.mode === 'starter15'
        ? `Start ${preferences.starterMinutes}m Session`
        : timerDraft.mode === 'pomodoro'
          ? 'Start Focus Block'
          : 'Start Session';

  if (activeBanks.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <StudioCard className="px-6 py-12 text-center space-y-4">
          <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Create your first Mastery Bank
          </h1>
          <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] max-w-md mx-auto leading-relaxed">
            Start with an approachable 20h, 30h, or 50h bank broken into small milestone sprints
            (5h, 10h, or 20h). Zero streaks, zero missed-day guilt.
          </p>
          <div className="pt-2 flex justify-center">
            <GlassButton
              size="lg"
              material="tinted"
              icon={<Plus />}
              iconPosition="start"
              onClick={() => setActiveView('banks')}
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
            >
              Create Mastery Bank
            </GlassButton>
          </div>
        </StudioCard>
      </div>
    );
  }

  const overallMissedDays =
    todaySessions.length === 0 &&
    bounceStats.daysSinceLastSession !== null &&
    bounceStats.daysSinceLastSession >= 2
      ? bounceStats.daysSinceLastSession
      : null;
  const bankPausedDays =
    selectedBankMetrics?.daysSinceLastWorked !== null &&
    selectedBankMetrics !== null &&
    selectedBankMetrics.daysSinceLastWorked >= 3
      ? selectedBankMetrics.daysSinceLastWorked
      : null;
  const comebackKey = selectedBank?.id ?? 'global';
  const showComebackBanner =
    isIdle &&
    comebackDismissedForBank !== comebackKey &&
    (overallMissedDays !== null || bankPausedDays !== null);

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-7">
      {/* Zero-Debt Welcome Back Strip */}
      {showComebackBanner ? (
        <StudioCard
          role="region"
          aria-label="Welcome back message"
          className="flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 px-4 py-3 !rounded-2xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <Sparkles className="w-4 h-4 mt-0.5 sm:mt-0 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <p className="text-[13px] sm:text-sm text-[#191816] dark:text-[#F2EFE9] leading-relaxed">
                {overallMissedDays !== null ? (
                  <>
                    <span className="font-semibold">Back after {overallMissedDays} days</span> —
                    zero catch-up owed. Just{' '}
                    <span className="font-display font-semibold">{preferences.starterMinutes}m</span>{' '}
                    counts as a full Bounce-Back.
                  </>
                ) : (
                  <>
                    <span className="font-semibold">
                      Returning to {selectedBank?.name ?? 'this bank'} after {bankPausedDays} days
                    </span>{' '}
                    — zero catch-up owed. Start with just{' '}
                    <span className="font-display font-semibold">{preferences.starterMinutes}m</span>.
                  </>
                )}
              </p>
            </div>
            {timerDraft.mode !== 'starter15' ? (
              <div className="pl-6 sm:pl-0 shrink-0">
                <GlassButton
                  size="sm"
                  material="tinted"
                  onClick={() => setTimerMode('starter15')}
                  className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
                >
                  Use {preferences.starterMinutes}m Starter
                </GlassButton>
              </div>
            ) : null}
          </div>
          <GlassButton
            size="sm"
            material="tinted"
            icon={<X />}
            onClick={() => setComebackDismissedForBank(comebackKey)}
            aria-label="Dismiss welcome back note"
            className={`shrink-0 w-9 !h-9 !px-0 ${SECONDARY_GLASS_BTN}`}
          />
        </StudioCard>
      ) : null}

      {/* Primary Focal Anchor: Precision Timer Instrument */}
      <StudioCard
        role="region"
        aria-label="Focus timer instrument"
        className="p-5 sm:p-8 space-y-5 sm:space-y-6"
      >
        {/* Top Row: Liquid Glass Mode Switch + Mode Context */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <GlassTabs
            key={preferences.theme}
            aria-label="Timer mode"
            size="md"
            value={timerDraft.mode}
            onValueChange={setTimerMode}
            highlightClassName="bg-white dark:bg-[#2C2A24]"
            options={modeTabOptions}
            className="w-full sm:w-auto [&_[role=radio]]:flex-1 sm:[&_[role=radio]]:flex-none [&_[role=radio]]:px-1.5 sm:[&_[role=radio]]:px-3.5 [&_[role=radio]]:text-[13px] sm:[&_[role=radio]]:text-sm"
          />

          <div className="text-[13px] text-[#5F5B53] dark:text-[#A39E93] tabular-nums text-center sm:text-right leading-relaxed">
            {timerDraft.mode === 'pomodoro' ? (
              <span>
                {isIdle && timerDraft.phase === 'focus'
                  ? `${preferences.pomodoroFocusMinutes}m focus · ${preferences.pomodoroShortBreakMinutes}m break · ${preferences.pomodoroCyclesBeforeLongBreak} cycles`
                  : timerDraft.phase === 'focus'
                    ? `Focus · Cycle ${timerDraft.cycleCount} of ${preferences.pomodoroCyclesBeforeLongBreak}`
                    : timerDraft.phase === 'long_break'
                      ? `Long Break · ${preferences.pomodoroLongBreakMinutes}m recharge`
                      : `Short Break · ${preferences.pomodoroShortBreakMinutes}m step away`}
              </span>
            ) : timerDraft.mode === 'starter15' ? (
              <span>Comeback floor · {preferences.starterMinutes}m is a full win</span>
            ) : (
              <span>Open-ended · 45–60m deep-focus sweet spot</span>
            )}
          </div>
        </div>

        {/* Selector + Next Tiny Step + Micro-Goal */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch">
          <div className="contents lg:block lg:col-span-7 lg:space-y-4">
            <GlassSelect
              label={
                <span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                  Mastery Bank
                </span>
              }
              value={selectedBank?.id ?? ''}
              onValueChange={(nextId) => {
                if (nextId) setTimerProject(nextId);
              }}
              placeholder="Select a Mastery Bank"
              options={bankSelectOptions}
              className="!w-full order-1"
            />

            {/* Zero-Friction Re-Entry: Surfaced Next Tiny Step */}
            {selectedBank?.nextTinyStep ? (
              <div className="order-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08]">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CornerDownRight className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                      Next tiny step from your last session
                    </div>
                    <p className="text-sm text-[#191816] dark:text-[#F2EFE9] leading-snug mt-0.5">
                      {selectedBank.nextTinyStep}
                    </p>
                  </div>
                </div>
                <GlassButton
                  size="sm"
                  material="tinted"
                  onClick={() => setTimerMicroGoal(selectedBank.nextTinyStep)}
                  disabled={timerDraft.microGoal.trim() === selectedBank.nextTinyStep.trim()}
                  className="shrink-0 self-end sm:self-center whitespace-nowrap bg-[#E3EDE8] dark:bg-[#1E3A30] text-[#1F5E4B] dark:text-[#6EE7B7]"
                >
                  {timerDraft.microGoal.trim() === selectedBank.nextTinyStep.trim()
                    ? 'In goal'
                    : 'Use as goal'}
                </GlassButton>
              </div>
            ) : null}

            {/* Pre-session Deliberate Practice Micro-Goal */}
            <div className="order-4 space-y-1.5">
              <label
                htmlFor="focus-micro-goal"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Session Micro-Goal (optional)
              </label>
              <GlassInput
                id="focus-micro-goal"
                size="md"
                material="tinted"
                maxLength={LIMITS.MICRO_GOAL_MAX}
                value={timerDraft.microGoal}
                onValueChange={setTimerMicroGoal}
                onKeyDown={(e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' && !isRunning) {
                    e.preventDefault();
                    handleStart();
                  }
                }}
                placeholder="What will you focus on right now?"
                clearLabel="Clear micro-goal"
                className={`!w-full ${TINTED_GLASS_INPUT}`}
              />
            </div>
          </div>

          {/* Right Column: Precision Clock Display & Tactile Liquid Glass Controls */}
          <div className="order-2 lg:order-none lg:col-span-5 flex flex-col items-center lg:items-end justify-center lg:pl-6 lg:border-l border-black/[0.07] dark:border-white/[0.09] space-y-4 sm:space-y-5 py-1 sm:py-2">
            <div className="text-center lg:text-right">
              <FocusClockReadout
                timerDraft={timerDraft}
                starterMinutes={preferences.starterMinutes}
                isBreak={isBreak}
              />
              {selectedBankMetrics ? (
                <p className="mt-2.5 text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums flex flex-wrap items-center justify-center lg:justify-end gap-x-1.5 gap-y-0.5">
                  <span className="whitespace-nowrap">{selectedBankMetrics.smallArea.fullText}</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">
                    {selectedBankMetrics.nextSprintIndex !== null &&
                    selectedBankMetrics.minutesToNextSprint > 0
                      ? `${formatHours(selectedBankMetrics.minutesToNextSprint)} to Sprint ${selectedBankMetrics.nextSprintIndex}`
                      : `${selectedBankMetrics.completedSprints} of ${selectedBankMetrics.sprints.length} sprints complete`}
                  </span>
                </p>
              ) : null}
            </div>

            <div
              className={`w-full sm:w-auto flex items-center justify-center lg:justify-end ${
                isIdle ? 'flex-wrap gap-3' : 'flex-nowrap gap-2 sm:gap-2.5'
              }`}
            >
              {!isRunning ? (
                <GlassButton
                  size="lg"
                  material="tinted"
                  icon={<Play className="fill-current" />}
                  iconPosition="start"
                  onClick={handleStart}
                  className={`whitespace-nowrap ${
                    isIdle ? 'w-full sm:w-auto' : '!px-3.5 sm:!px-5 !text-[14px] sm:!text-[15px]'
                  } ${
                    isBreak
                      ? 'bg-[#B45309] text-white'
                      : 'bg-[#1F5E4B] text-white dark:bg-[#1E6E56]'
                  }`}
                >
                  {primaryStartLabel}
                </GlassButton>
              ) : (
                <GlassButton
                  size="lg"
                  material="tinted"
                  icon={<Pause />}
                  iconPosition="start"
                  onClick={pauseActiveTimer}
                  className="whitespace-nowrap !px-3.5 sm:!px-5 !text-[14px] sm:!text-[15px] bg-[#191816] text-white dark:bg-[#F2EFE9] dark:text-[#141311]"
                >
                  Pause
                </GlassButton>
              )}

              {!isIdle && !isBreak ? (
                <GlassButton
                  size="lg"
                  material="tinted"
                  icon={<Check />}
                  iconPosition="start"
                  onClick={finishActiveTimer}
                  onPointerEnter={preloadWrapUpModal}
                  onFocus={preloadWrapUpModal}
                  className={`whitespace-nowrap !px-3.5 sm:!px-5 !text-[14px] sm:!text-[15px] ${SECONDARY_GLASS_BTN}`}
                >
                  Finish &amp; Save
                </GlassButton>
              ) : null}

              {isBreak ? (
                <GlassButton
                  size="lg"
                  material="tinted"
                  icon={<SkipForward />}
                  iconPosition="start"
                  onClick={skipBreakPhase}
                  className={`whitespace-nowrap !px-3.5 sm:!px-5 !text-[14px] sm:!text-[15px] ${SECONDARY_GLASS_BTN}`}
                >
                  Skip Break
                </GlassButton>
              ) : null}

              {!isIdle ? (
                <GlassButton
                  size="lg"
                  material="tinted"
                  icon={<RotateCcw />}
                  onClick={handleRequestReset}
                  aria-label="Reset timer"
                  title="Discard and reset timer"
                  className={`w-11 sm:w-12 !px-0 shrink-0 ${SECONDARY_GLASS_BTN}`}
                />
              ) : null}
            </div>
          </div>
        </div>
      </StudioCard>

      {/* Calm 3-Metric Studio Strip */}
      <StudioCard
        role="region"
        aria-label="Today summary"
        className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-black/[0.06] dark:divide-white/[0.08]"
      >
        <div className="p-4 sm:p-5 space-y-1">
          <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
            Banked Today
          </div>
          <div className="text-2xl font-display tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
            {formatDurationHuman(todaySeconds)}
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
            {todaySessions.length === 0
              ? `No sessions yet — try a ${preferences.starterMinutes}m starter`
              : `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} · ${todayStretchCount} stretch`}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-2">
          <div className="flex items-start justify-between gap-2 text-xs">
            <span className="font-medium text-[#5F5B53] dark:text-[#A39E93] leading-snug">
              {selectedBank?.name ?? 'Active Bank'}
            </span>
            <span className="font-display tabular-nums text-[#191816] dark:text-[#F2EFE9] shrink-0 whitespace-nowrap">
              {selectedBankMetrics?.smallArea.progressPercent ?? 0}%
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-2xl font-display tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
              {selectedBankMetrics?.smallArea.heroValue ?? '0.0h'}
            </span>
            <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              {selectedBankMetrics?.smallArea.heroLabel ?? 'banked'}
            </span>
          </div>
          {selectedBank && selectedBankMetrics ? (
            <SprintBar sprints={selectedBankMetrics.sprints} color={selectedBank.color} compact />
          ) : null}
        </div>

        <div className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
              Weekly Rhythm
            </span>
            <span className="font-display tabular-nums text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
              {bounceStats.bounceBackCount} bounce-back
              {bounceStats.bounceBackCount === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-2xl font-display tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                {weeklyRhythm.activeDaysThisWeek}
              </span>
              <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">days this week · goal {weeklyRhythm.targetDays}</span>
            </div>
            <div
              className="flex items-center gap-1"
              role="img"
              aria-label={`${weeklyRhythm.activeDaysThisWeek} of ${weeklyRhythm.targetDays} target days active this week`}
            >
              {weeklyRhythm.days.map((d) => (
                <span
                  key={d.dateKey}
                  title={`${d.label}: ${d.hasSession ? formatDurationHuman(Math.round(d.minutes * 60)) : d.isFuture ? 'Upcoming' : 'Buffer / rest day'}`}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    d.hasSession
                      ? 'bg-[#1F5E4B] dark:bg-[#34A07B]'
                      : d.isToday
                        ? 'border border-[#1F5E4B] dark:border-[#34A07B] bg-transparent'
                        : 'bg-black/10 dark:bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            {weeklyRhythm.metTarget
              ? 'Weekly rhythm met · Zero streak pressure'
              : weeklyRhythm.bufferDays > 0
                ? `${weeklyRhythm.bufferDays} buffer day${weeklyRhythm.bufferDays === 1 ? '' : 's'} built in · Progress never resets`
                : 'Every minute banked stays yours permanently'}
          </div>
        </div>
      </StudioCard>

      {/* Today's Ledger */}
      <section aria-label="Today's logged sessions" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Today&apos;s Ledger
          </h2>
          <GlassButton
            size="sm"
            material="tinted"
            icon={<Plus />}
            iconPosition="start"
            onClick={() => openManualModal(null)}
            className={SECONDARY_GLASS_BTN}
          >
            Log past block
          </GlassButton>
        </div>

        {todaySessions.length === 0 ? (
          <StudioCard className="px-6 py-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
              A clean page for today
            </p>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] max-w-sm mx-auto leading-relaxed">
              Start a {preferences.starterMinutes}-minute starter block above whenever you are
              ready. Stopping after {preferences.starterMinutes} minutes is always allowed.
            </p>
          </StudioCard>
        ) : (
          <StudioCard className="p-1.5">
            <ul className="rounded-[22px] overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {todaySessions.map((sess) => {
                const bank = bankMap.get(sess.projectId);
                const cat = categoryMap.get(bank?.categoryId ?? sess.categoryId);
                const modeLabel =
                  sess.mode === 'starter15'
                    ? `${preferences.starterMinutes}m Starter`
                    : sess.mode === 'pomodoro'
                      ? 'Pomodoro'
                      : sess.mode === 'stopwatch'
                        ? 'Stopwatch'
                        : 'Manual';

                return (
                  <li
                    key={sess.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 px-4 py-3.5 sm:py-3 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 mt-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: bank?.color ?? '#1F5E4B' }}
                        />
                        <span className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9] leading-snug">
                          {bank?.name ?? 'Mastery Bank'}
                        </span>
                      </div>
                      {sess.microGoal ? (
                        <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4 leading-snug">
                          {sess.microGoal}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4">
                        <span className="whitespace-nowrap">{cat?.name ?? 'Uncategorized'}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`whitespace-nowrap ${
                            sess.quality === 'stretch'
                              ? 'text-[#15803D] dark:text-[#4ADE80] font-medium'
                              : 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                          }`}
                        >
                          {sess.quality === 'stretch' ? 'Stretch' : 'Passive'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">{modeLabel}</span>
                        <span aria-hidden="true" className="hidden sm:inline">
                          ·
                        </span>
                        <span className="w-full sm:w-auto font-display tabular-nums whitespace-nowrap text-[#78736A] dark:text-[#A39E93]">
                          {formatTimeRange(sess.startedAt, sess.endedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-4 sm:pl-0 pt-0.5 sm:pt-0">
                      <span className="font-display tabular-nums text-sm font-medium text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap sm:mr-1">
                        {formatDurationHuman(sess.durationSeconds)}
                      </span>
                      <GlassButtonGroup
                        size="sm"
                        material="tinted"
                        aria-label={`Actions for ${bank?.name ?? 'session'}`}
                        className="bg-[#EFECE5] dark:bg-[#262521] text-[#191816] dark:text-[#F2EFE9]"
                      >
                        <GlassButtonGroupItem
                          onClick={() => launchBankInFocus(sess.projectId, undefined, sess.microGoal)}
                          aria-label={`Continue ${bank?.name ?? 'session'}`}
                          title="Continue working on this bank"
                          className="!px-0 w-10"
                        >
                          <Play />
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => openManualModal(sess)}
                          aria-label={`Edit session for ${bank?.name ?? 'bank'}`}
                          title="Edit session"
                          className="!px-0 w-10"
                        >
                          <Pencil />
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => setSessionToDelete(sess)}
                          aria-label={`Delete session for ${bank?.name ?? 'bank'}`}
                          title="Delete session"
                          className="!px-0 w-10 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                        >
                          <Trash2 />
                        </GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>
                  </li>
                );
              })}
            </ul>
          </StudioCard>
        )}
      </section>

      <ConfirmDialog
        open={confirmResetElapsedSeconds !== null}
        title="Discard active timer?"
        description={`You have ${formatDurationHuman(confirmResetElapsedSeconds ?? 1)} tracked on ${selectedBank?.name ?? 'this Mastery Bank'}. Resetting clears this time without banking it.`}
        confirmLabel="Discard Timer"
        destructive
        onCancel={() => setConfirmResetElapsedSeconds(null)}
        onConfirm={() => {
          resetActiveTimer();
          setConfirmResetElapsedSeconds(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        title="Delete this session?"
        description="This will remove the entry from your ledger and recalculate your Mastery Bank hours."
        confirmLabel="Delete Session"
        destructive
        onCancel={() => setSessionToDelete(null)}
        onConfirm={() => {
          if (sessionToDelete) {
            void deleteSession(sessionToDelete.id);
          }
          setSessionToDelete(null);
        }}
      />
    </div>
  );
}
