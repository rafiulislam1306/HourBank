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
import { useCadence } from '../context/CadenceContext';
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
} from '../lib/timerEngine';
import { LIMITS } from '../lib/validation';
import { SprintBar } from './SprintBar';
import { ConfirmDialog } from './ConfirmDialog';
import { StudioSelect, type StudioSelectOption } from './StudioSelect';
import type { TimerMode, TimeSession } from '../types/cadence';

export function FocusStudioView() {
  const {
    categories,
    banks,
    sessions,
    preferences,
    timerDraft,
    nowMs,
    elapsedMs,
    remainingMs,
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
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [comebackDismissedForBank, setComebackDismissedForBank] = useState<string | null>(null);

  const activeBanks = useMemo(() => banks.filter((b) => !b.archived), [banks]);
  const selectedBank = useMemo(
    () => banks.find((b) => b.id === timerDraft.projectId) ?? activeBanks[0] ?? null,
    [banks, activeBanks, timerDraft.projectId],
  );
  const selectedBankMetrics = useMemo(
    () => (selectedBank ? computeBankMetrics(selectedBank, sessions, nowMs) : null),
    [selectedBank, sessions, nowMs],
  );

  const todayKey = toLocalDateKey(nowMs);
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
  const bounceStats = useMemo(() => computeBounceBackStats(sessions, nowMs), [sessions, nowMs]);
  const weeklyRhythm = useMemo(
    () => computeWeeklyRhythm(sessions, nowMs, preferences.weeklyTargetDays),
    [sessions, nowMs, preferences.weeklyTargetDays],
  );

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.id, b])), [banks]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const bankSelectOptions = useMemo<StudioSelectOption[]>(() => {
    const opts: StudioSelectOption[] = [];
    const seen = new Set<string>();
    for (const cat of categories) {
      const catBanks = activeBanks.filter((b) => b.categoryId === cat.id);
      for (const b of catBanks) {
        seen.add(b.id);
        opts.push({
          value: b.id,
          label: b.name,
          group: cat.name,
          color: b.color,
          meta: `${Math.round(b.targetTotalMinutes / 60)}h bank`,
        });
      }
    }
    for (const b of activeBanks) {
      if (!seen.has(b.id)) {
        opts.push({
          value: b.id,
          label: b.name,
          group: 'Uncategorized',
          color: b.color,
          meta: `${Math.round(b.targetTotalMinutes / 60)}h bank`,
        });
      }
    }
    return opts;
  }, [categories, activeBanks]);

  const isRunning = timerDraft.status === 'running';
  const isPaused = timerDraft.status === 'paused';
  const isIdle = timerDraft.status === 'idle';
  const isBreak = timerDraft.mode === 'pomodoro' && timerDraft.phase !== 'focus';

  const handleRequestReset = () => {
    if (!isBreak && elapsedMs >= 15_000) {
      setConfirmResetOpen(true);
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
        confirmResetOpen ||
        sessionToDelete
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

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
          Boolean(target.closest('[role="combobox"], [role="listbox"], [role="tab"], button, a'))
        ) {
          return;
        }
      }

      e.preventDefault();
      if (isRunning) {
        pauseActiveTimer();
      } else {
        startOrResumeTimer();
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
    confirmResetOpen,
    sessionToDelete,
    pauseActiveTimer,
    startOrResumeTimer,
  ]);

  const displayMs =
    timerDraft.mode === 'stopwatch'
      ? elapsedMs
      : remainingMs ?? timerDraft.targetDurationMs ?? preferences.starterMinutes * 60_000;

  const clockText = formatClock(displayMs, timerDraft.mode === 'stopwatch');

  const modeTabs: { id: TimerMode; label: string }[] = [
    { id: 'starter15', label: `${preferences.starterMinutes}m Starter` },
    { id: 'stopwatch', label: 'Stopwatch' },
    { id: 'pomodoro', label: 'Pomodoro' },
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
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">
          Create your first Mastery Bank
        </h1>
        <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] max-w-md mx-auto leading-relaxed">
          Start with an approachable 20h, 30h, or 50h bank broken into small milestone sprints
          (5h, 10h, or 20h). Zero streaks, zero missed-day guilt.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setActiveView('banks')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Mastery Bank</span>
          </button>
        </div>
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
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Zero-Debt Welcome Back Strip when returning after a multi-day pause */}
      {showComebackBanner ? (
        <div
          role="region"
          aria-label="Welcome back message"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#1F5E4B]/[0.06] dark:bg-[#34A07B]/[0.1] border border-[#1F5E4B]/20 dark:border-[#34A07B]/25"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <Sparkles className="w-4 h-4 mt-0.5 sm:mt-0 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
            <p className="text-xs text-[#191816] dark:text-[#F2EFE9] leading-relaxed">
              {overallMissedDays !== null ? (
                <>
                  <span className="font-semibold">Back after {overallMissedDays} days</span> — zero
                  catch-up owed. Just{' '}
                  <span className="font-mono font-semibold">{preferences.starterMinutes}m</span>{' '}
                  counts as a full Bounce-Back.
                </>
              ) : (
                <>
                  <span className="font-semibold">
                    Returning to {selectedBank?.name ?? 'this bank'} after {bankPausedDays} days
                  </span>{' '}
                  — zero catch-up owed. Start with just{' '}
                  <span className="font-mono font-semibold">{preferences.starterMinutes}m</span>.
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {timerDraft.mode !== 'starter15' ? (
              <button
                type="button"
                onClick={() => setTimerMode('starter15')}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-white dark:bg-[#1C1B18] border border-[#1F5E4B]/30 dark:border-[#34A07B]/35 text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
              >
                Use {preferences.starterMinutes}m Starter
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setComebackDismissedForBank(comebackKey)}
              aria-label="Dismiss welcome back note"
              className="p-1 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Primary Focal Anchor: Precision Timer Instrument */}
      <section
        aria-label="Focus timer instrument"
        className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 sm:p-8 space-y-6"
      >
        {/* Top Row: Segmented Mode Switch + Pomodoro/Phase Context */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Timer mode"
            className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E]"
          >
            {modeTabs.map((tab) => {
              const active = timerDraft.mode === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setTimerMode(tab.id)}
                  className={`px-3 sm:px-3.5 py-1.5 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0 text-center ${
                    active
                      ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                      : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] font-mono tabular-nums">
            {timerDraft.mode === 'pomodoro' ? (
              <span>
                {timerDraft.phase === 'focus'
                  ? `Focus · Cycle ${timerDraft.cycleCount} of ${preferences.pomodoroCyclesBeforeLongBreak}`
                  : timerDraft.phase === 'long_break'
                    ? 'Long Break · Recharge'
                    : 'Short Break · Step away'}
              </span>
            ) : timerDraft.mode === 'starter15' ? (
              <span>Comeback floor · stopping at {preferences.starterMinutes}m is a full win</span>
            ) : (
              <span>Open-ended · 45–60m sweet spot for deep focus</span>
            )}
          </div>
        </div>

        {/* Selector + Next Tiny Step + Micro-Goal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <label
                id="focus-bank-label"
                htmlFor="focus-bank-select"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Mastery Bank
              </label>
              <StudioSelect
                id="focus-bank-select"
                ariaLabelledBy="focus-bank-label"
                value={selectedBank?.id ?? ''}
                options={bankSelectOptions}
                onChange={(nextId) => setTimerProject(nextId)}
                placeholder="Select a Mastery Bank"
              />
            </div>

            {/* Zero-Friction Re-Entry: Surfaced Next Tiny Step */}
            {selectedBank?.nextTinyStep ? (
              <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26]">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CornerDownRight className="w-4 h-4 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#5F5B53] dark:text-[#A39E93]">
                      Next tiny step from your last session
                    </div>
                    <p className="text-sm text-[#191816] dark:text-[#F2EFE9] leading-snug mt-0.5">
                      {selectedBank.nextTinyStep}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTimerMicroGoal(selectedBank.nextTinyStep)}
                  disabled={timerDraft.microGoal.trim() === selectedBank.nextTinyStep.trim()}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] disabled:opacity-55 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0 self-center"
                >
                  {timerDraft.microGoal.trim() === selectedBank.nextTinyStep.trim()
                    ? 'In goal'
                    : 'Use as goal'}
                </button>
              </div>
            ) : null}

            {/* Pre-session Deliberate Practice Micro-Goal */}
            <div className="space-y-1.5">
              <label
                htmlFor="focus-micro-goal"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Session Micro-Goal (optional)
              </label>
              <input
                id="focus-micro-goal"
                type="text"
                maxLength={LIMITS.MICRO_GOAL_MAX}
                value={timerDraft.microGoal}
                onChange={(e) => setTimerMicroGoal(e.target.value)}
                placeholder="What obstacle will you tackle right now?"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>
          </div>

          {/* Right Column: Precision Clock Display & Tactile Controls */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center lg:pl-6 lg:border-l border-[#E6E3DC] dark:border-[#2D2B26] space-y-5 py-2">
            <div className="text-center lg:text-right">
              <div
                data-testid="focus-clock-readout"
                className={`font-mono tabular-nums font-medium tracking-tight leading-none select-none ${
                  timerDraft.mode === 'stopwatch'
                    ? 'text-5xl sm:text-[3.5rem]'
                    : 'text-6xl sm:text-[4rem]'
                } ${
                  isBreak
                    ? 'text-[#B45309] dark:text-[#FBBF24]'
                    : 'text-[#191816] dark:text-[#F2EFE9]'
                }`}
              >
                {clockText}
              </div>
              {selectedBankMetrics ? (
                <p className="mt-2.5 text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums">
                  <span>{selectedBankMetrics.smallArea.fullText}</span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    {selectedBankMetrics.nextSprintIndex !== null &&
                    selectedBankMetrics.minutesToNextSprint > 0
                      ? `${formatHours(selectedBankMetrics.minutesToNextSprint)} to Sprint ${selectedBankMetrics.nextSprintIndex}`
                      : `${selectedBankMetrics.completedSprints} of ${selectedBankMetrics.sprints.length} sprints complete`}
                  </span>
                </p>
              ) : null}
            </div>

            <div className="w-full sm:w-auto flex flex-wrap items-center justify-center lg:justify-end gap-2.5">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={startOrResumeTimer}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium rounded-lg text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1C1B18] transition-colors whitespace-nowrap shrink-0 ${
                    isIdle ? 'w-full sm:w-auto' : ''
                  } ${
                    isBreak
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064]'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{primaryStartLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pauseActiveTimer}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#191816] hover:bg-[#2F2D29] dark:bg-[#F2EFE9] dark:hover:bg-[#DFDBD2] text-white dark:text-[#141311] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </button>
              )}

              {!isIdle && !isBreak ? (
                <button
                  type="button"
                  onClick={finishActiveTimer}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-lg border border-[#1F5E4B] dark:border-[#34A07B] text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#1F5E4B]/8 dark:hover:bg-[#34A07B]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4" />
                  <span>Finish &amp; Save</span>
                </button>
              ) : null}

              {isBreak ? (
                <button
                  type="button"
                  onClick={skipBreakPhase}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Skip Break</span>
                </button>
              ) : null}

              {!isIdle ? (
                <button
                  type="button"
                  onClick={handleRequestReset}
                  aria-label="Reset timer"
                  title="Discard and reset timer"
                  className="p-3 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:border-[#B91C1C]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Calm 3-Metric Studio Strip (Single Hairline Surface, No Nested Card Sandwiches) */}
      <section
        aria-label="Today summary"
        className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E6E3DC] dark:divide-[#2D2B26] rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26]"
      >
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
            Banked Today
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
            {formatDurationHuman(todaySeconds)}
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            {todaySessions.length === 0
              ? 'No sessions yet — try a 15m starter'
              : `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} · ${todayStretchCount} stretch`}
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5F5B53] dark:text-[#A39E93] truncate pr-2">
              {selectedBank?.name ?? 'Active Bank'}
            </span>
            <span className="font-mono tabular-nums text-[#191816] dark:text-[#F2EFE9] shrink-0">
              {selectedBankMetrics?.smallArea.progressPercent ?? 0}%
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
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

        <div className="p-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5F5B53] dark:text-[#A39E93]">Weekly Rhythm</span>
            <span className="font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93]">
              {bounceStats.bounceBackCount} bounce-back
              {bounceStats.bounceBackCount === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                {weeklyRhythm.activeDaysThisWeek}/{weeklyRhythm.targetDays}
              </span>
              <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">days this week</span>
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
                        : 'bg-[#E6E3DC] dark:bg-[#2D2B26]'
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
      </section>

      {/* Today's Ledger */}
      <section aria-label="Today's logged sessions" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Today&apos;s Ledger
          </h2>
          <button
            type="button"
            onClick={() => openManualModal(null)}
            className="text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 whitespace-nowrap"
          >
            + Log past block
          </button>
        </div>

        {todaySessions.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] px-6 py-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
              A clean page for today
            </p>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] max-w-sm mx-auto">
              Start a 15-minute starter block above whenever you are ready. Stopping after 15
              minutes is always allowed.
            </p>
          </div>
        ) : (
          <ul className="rounded-xl overflow-hidden bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] divide-y divide-[#E6E3DC] dark:divide-[#2D2B26]">
            {todaySessions.map((sess) => {
              const bank = bankMap.get(sess.projectId);
              const cat = categoryMap.get(bank?.categoryId ?? sess.categoryId);
              const modeLabel =
                sess.mode === 'starter15'
                  ? '15m Starter'
                  : sess.mode === 'pomodoro'
                    ? 'Pomodoro'
                    : sess.mode === 'stopwatch'
                      ? 'Stopwatch'
                      : 'Manual';

              return (
                <li
                  key={sess.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-4 py-3.5 sm:py-3 hover:bg-[#F8F7F4]/70 dark:hover:bg-[#24221E]/60 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1 sm:space-y-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bank?.color ?? '#1F5E4B' }}
                      />
                      <span className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9] truncate">
                        {bank?.name ?? 'Mastery Bank'}
                      </span>
                      {sess.microGoal ? (
                        <span className="text-xs text-[#5F5B53] dark:text-[#A39E93] truncate hidden sm:inline">
                          — {sess.microGoal}
                        </span>
                      ) : null}
                    </div>
                    {sess.microGoal ? (
                      <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4 sm:hidden line-clamp-1">
                        {sess.microGoal}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4">
                      <span>{cat?.name ?? 'Uncategorized'}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          sess.quality === 'stretch'
                            ? 'text-[#15803D] dark:text-[#4ADE80] font-medium'
                            : 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                        }
                      >
                        {sess.quality === 'stretch' ? 'Stretch' : 'Passive'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{modeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimeRange(sess.startedAt, sess.endedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-4 sm:pl-0 pt-0.5 sm:pt-0">
                    <span className="font-mono tabular-nums text-sm font-medium text-[#191816] dark:text-[#F2EFE9] sm:mr-1">
                      {formatDurationHuman(sess.durationSeconds)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => launchBankInFocus(sess.projectId, undefined, sess.microGoal)}
                        aria-label={`Continue ${bank?.name ?? 'session'}`}
                        title="Continue working on this bank"
                        className="p-2 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#1F5E4B] dark:hover:text-[#34A07B] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openManualModal(sess)}
                        aria-label={`Edit session for ${bank?.name ?? 'bank'}`}
                        className="p-2 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSessionToDelete(sess)}
                        aria-label={`Delete session for ${bank?.name ?? 'bank'}`}
                        className="p-2 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Discard active timer?"
        description={`You have ${formatDurationHuman(Math.max(1, Math.round(elapsedMs / 1000)))} tracked on ${selectedBank?.name ?? 'this Mastery Bank'}. Resetting clears this time without banking it.`}
        confirmLabel="Discard Timer"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetActiveTimer();
          setConfirmResetOpen(false);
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
