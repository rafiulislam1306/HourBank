import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { toLocalDateKey } from '../lib/masteryEngine';
import { computeManualTimeRange } from '../lib/timerEngine';
import { LIMITS, validateSessionInput } from '../lib/validation';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import { GlassSelect, type GlassSelectOption } from '@/components/ui/glass/GlassSelect';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/ui/glass/GlassDialog';
import type { SessionQuality, TrackingMode } from '../types/cadence';

function formatHHMM(epochMs: number): string {
  const d = new Date(epochMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function combineLocalDateAndTime(dateKey: string, hhmm: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, h || 0, min || 0, 0, 0).getTime();
}

export function ManualSessionModal() {
  const {
    isManualModalOpen,
    manualModalSession,
    closeManualModal,
    categories,
    banks,
    preferences,
    createManualSession,
    updateSession,
  } = useCadence();

  const [projectId, setProjectId] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:45');
  const [durationHours, setDurationHours] = useState('0');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [mode, setMode] = useState<TrackingMode>('manual');
  const [quality, setQuality] = useState<SessionQuality>('stretch');
  const [microGoal, setMicroGoal] = useState('');
  const [note, setNote] = useState('');
  const [nextTinyStep, setNextTinyStep] = useState('');
  const [crossesMidnight, setCrossesMidnight] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const availableBanks = useMemo(
    () => banks.filter((b) => !b.archived || b.id === manualModalSession?.projectId),
    [banks, manualModalSession?.projectId],
  );

  const bankSelectOptions = useMemo<GlassSelectOption[]>(() => {
    const opts: GlassSelectOption[] = [];
    const seen = new Set<string>();
    const renderBankOption = (b: (typeof availableBanks)[number], groupName: string) => (
      <span className="inline-flex items-center min-w-0">
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full shrink-0 mr-2"
          style={{ backgroundColor: b.color }}
        />
        <span className="truncate">{b.name}</span>
        <span className="text-xs opacity-55 shrink-0 font-display whitespace-pre">
          {' · '}
          {groupName} · {Math.round(b.targetTotalMinutes / 60)}h
        </span>
      </span>
    );
    for (const cat of categories) {
      const catBanks = availableBanks.filter((b) => b.categoryId === cat.id);
      for (const b of catBanks) {
        seen.add(b.id);
        opts.push({
          value: b.id,
          label: renderBankOption(b, cat.name),
        });
      }
    }
    for (const b of availableBanks) {
      if (!seen.has(b.id)) {
        opts.push({
          value: b.id,
          label: renderBankOption(b, 'Uncategorized'),
        });
      }
    }
    return opts;
  }, [categories, availableBanks]);

  const modeSelectOptions = useMemo<GlassSelectOption[]>(
    () => [
      { value: 'manual', label: 'Manual Entry' },
      { value: 'starter15', label: `${preferences.starterMinutes}m Starter` },
      { value: 'stopwatch', label: 'Stopwatch' },
      { value: 'pomodoro', label: 'Pomodoro' },
    ],
    [preferences.starterMinutes],
  );

  useEffect(() => {
    if (!isManualModalOpen) return;
    setError(null);
    setSaving(false);

    if (manualModalSession) {
      setProjectId(manualModalSession.projectId);
      setDateKey(toLocalDateKey(manualModalSession.startedAt));
      setStartTime(formatHHMM(manualModalSession.startedAt));
      setEndTime(formatHHMM(manualModalSession.endedAt));
      const totalMins = Math.max(1, Math.round(manualModalSession.durationSeconds / 60));
      setDurationHours(String(Math.floor(totalMins / 60)));
      setDurationMinutes(String(totalMins % 60));
      setMode(manualModalSession.mode);
      setQuality(manualModalSession.quality);
      setMicroGoal(manualModalSession.microGoal);
      setNote(manualModalSession.note);
      setNextTinyStep('');
      setCrossesMidnight(
        toLocalDateKey(manualModalSession.endedAt) !== toLocalDateKey(manualModalSession.startedAt),
      );
    } else {
      const now = Date.now();
      const defaultStart = now - 45 * 60 * 1000;
      const startDateKey = toLocalDateKey(defaultStart);
      const defaultBank = availableBanks[0];
      setProjectId(defaultBank?.id ?? '');
      setDateKey(startDateKey);
      setStartTime(formatHHMM(defaultStart));
      setEndTime(formatHHMM(now));
      setDurationHours('0');
      setDurationMinutes('45');
      setMode('manual');
      setQuality('stretch');
      setMicroGoal('');
      setNote('');
      setNextTinyStep(defaultBank?.nextTinyStep ?? '');
      setCrossesMidnight(toLocalDateKey(now) !== startDateKey);
    }
  }, [isManualModalOpen, manualModalSession]);

  const syncDurationFromTimes = (nextDate: string, nextStart: string, nextEnd: string) => {
    const computed = computeManualTimeRange(nextDate, nextStart, nextEnd);
    if (!computed) return;
    setCrossesMidnight(computed.crossesMidnight);
    setDurationHours(String(Math.floor(computed.durationMinutes / 60)));
    setDurationMinutes(String(computed.durationMinutes % 60));
  };

  const syncEndTimeFromDuration = (nextStart: string, nextH: string, nextM: string) => {
    if (!dateKey || !nextStart) return;
    const h = Math.max(0, parseInt(nextH || '0', 10) || 0);
    const m = Math.max(0, parseInt(nextM || '0', 10) || 0);
    const totalMins = h * 60 + m;
    if (totalMins > 0 && totalMins <= 1440) {
      const s = combineLocalDateAndTime(dateKey, nextStart);
      const e = s + totalMins * 60 * 1000;
      setEndTime(formatHHMM(e));
      setCrossesMidnight(toLocalDateKey(e) !== dateKey);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const h = parseInt(durationHours || '0', 10);
    const m = parseInt(durationMinutes || '0', 10);
    if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || m < 0) {
      setError('Duration must be a positive number of hours and minutes.');
      return;
    }
    const durationSeconds = (h * 60 + m) * 60;
    if (!dateKey || !startTime) {
      setError('Date and start time are required.');
      return;
    }

    const startedAt = combineLocalDateAndTime(dateKey, startTime);
    const endedAt = startedAt + durationSeconds * 1000;

    const validationError = validateSessionInput({
      projectId,
      mode,
      quality,
      startedAt,
      endedAt,
      durationSeconds,
      microGoal,
      note,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      if (manualModalSession) {
        await updateSession(manualModalSession.id, {
          projectId,
          mode,
          quality,
          microGoal,
          note,
          startedAt,
          endedAt,
          durationSeconds,
        });
      } else {
        await createManualSession({
          projectId,
          mode,
          quality,
          microGoal,
          note,
          startedAt,
          endedAt,
          durationSeconds,
          nextTinyStep,
        });
      }
      closeManualModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassDialog
      open={isManualModalOpen}
      onOpenChange={(next) => {
        if (!next) closeManualModal();
      }}
    >
      <GlassDialogContent
        tint={0.86}
        blur={20}
        className="!w-[min(32rem,calc(100%-1.5rem))] !rounded-[28px] sm:!rounded-[32px] !p-5 sm:!p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <GlassDialogTitle className="!text-lg">
            {manualModalSession ? 'Edit Logged Session' : 'Log Time Manually'}
          </GlassDialogTitle>
          <GlassButton
            size="sm"
            material="tinted"
            icon={<X />}
            aria-label="Close modal"
            onClick={closeManualModal}
            className="w-10 !h-10 !px-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5 pb-1">
          <form id="manual-session-form" noValidate onSubmit={handleSubmit} className="space-y-3.5">
            {error ? (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]"
              >
                {error}
              </div>
            ) : null}

            <GlassSelect
              label={<span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">Mastery Bank</span>}
              value={projectId || null}
              options={bankSelectOptions}
              placeholder="Select a Mastery Bank..."
              onValueChange={(nextId) => {
                if (!nextId) return;
                setProjectId(nextId);
                if (!manualModalSession) {
                  const chosen = banks.find((b) => b.id === nextId);
                  setNextTinyStep(chosen?.nextTinyStep ?? '');
                }
              }}
              className="!w-full !gap-1.5"
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label
                  htmlFor="manual-date"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Date
                </label>
                <GlassInput
                  id="manual-date"
                  size="md"
                  material="tinted"
                  type="date"
                  clearable={false}
                  value={dateKey}
                  onValueChange={(val) => {
                    setDateKey(val);
                    syncDurationFromTimes(val, startTime, endTime);
                  }}
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                  inputClassName="font-display tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-start"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Start Time
                </label>
                <GlassInput
                  id="manual-start"
                  size="md"
                  material="tinted"
                  type="time"
                  clearable={false}
                  value={startTime}
                  onValueChange={(val) => {
                    setStartTime(val);
                    syncDurationFromTimes(dateKey, val, endTime);
                  }}
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                  inputClassName="font-display tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-end"
                  className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  <span>End Time</span>
                  {crossesMidnight ? (
                    <span className="text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                      Next day
                    </span>
                  ) : null}
                </label>
                <GlassInput
                  id="manual-end"
                  size="md"
                  material="tinted"
                  type="time"
                  clearable={false}
                  value={endTime}
                  onValueChange={(val) => {
                    setEndTime(val);
                    syncDurationFromTimes(dateKey, startTime, val);
                  }}
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                  inputClassName="font-display tabular-nums"
                />
              </div>
            </div>

            {/* Two-way synced Duration */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="manual-hours"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Duration Hours
                </label>
                <GlassInput
                  id="manual-hours"
                  size="md"
                  material="tinted"
                  type="number"
                  min={0}
                  max={23}
                  clearable={false}
                  value={durationHours}
                  onValueChange={(val) => {
                    setDurationHours(val);
                    syncEndTimeFromDuration(startTime, val, durationMinutes);
                  }}
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                  inputClassName="font-display tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-minutes"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Duration Minutes
                </label>
                <GlassInput
                  id="manual-minutes"
                  size="md"
                  material="tinted"
                  type="number"
                  min={0}
                  max={59}
                  clearable={false}
                  value={durationMinutes}
                  onValueChange={(val) => {
                    setDurationMinutes(val);
                    syncEndTimeFromDuration(startTime, durationHours, val);
                  }}
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                  inputClassName="font-display tabular-nums"
                />
              </div>
            </div>

            {/* Quality + Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                  Practice Quality
                </span>
                <GlassTabs
                  key={preferences.theme}
                  size="lg"
                  aria-label="Practice quality"
                  value={quality}
                  onValueChange={(val) => setQuality(val as SessionQuality)}
                  highlightClassName="bg-white dark:bg-[#2C2A24]"
                  className="w-full [&_[role=radio]]:flex-1"
                  options={[
                    { value: 'stretch', label: 'Stretch Work' },
                    { value: 'passive', label: 'Passive' },
                  ]}
                />
              </div>

              <GlassSelect
                label={<span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">Tracking Mode</span>}
                value={mode}
                options={modeSelectOptions}
                onValueChange={(val) => {
                  if (val) setMode(val as TrackingMode);
                }}
                className="!w-full !gap-1.5"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-microgoal"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Session Micro-Goal (optional)
              </label>
              <GlassInput
                id="manual-microgoal"
                size="md"
                material="tinted"
                type="text"
                maxLength={LIMITS.MICRO_GOAL_MAX}
                value={microGoal}
                onValueChange={setMicroGoal}
                clearLabel="Clear session micro-goal"
                placeholder="Specific milestone tackled in this session"
                className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-note"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Notes (optional)
              </label>
              <textarea
                id="manual-note"
                rows={2}
                maxLength={LIMITS.NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Key takeaways, breakthroughs, or context"
                className="w-full px-4 py-2.5 text-sm rounded-2xl bg-[#F3F1EB] dark:bg-[#24231E] border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] resize-none transition-colors"
              />
            </div>

            {!manualModalSession ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="manual-next-step"
                  className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  <span>Next Tiny Step for future you (optional)</span>
                  <span className="font-display tabular-nums text-xs">
                    {nextTinyStep.length}/{LIMITS.NEXT_TINY_STEP_MAX}
                  </span>
                </label>
                <GlassInput
                  id="manual-next-step"
                  size="md"
                  material="tinted"
                  type="text"
                  maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                  value={nextTinyStep}
                  onValueChange={setNextTinyStep}
                  clearLabel="Clear next tiny step"
                  placeholder="Concrete 2-minute starting action for your next session"
                  className="!w-full bg-[#F3F1EB] dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                />
              </div>
            ) : null}
          </form>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose variant="quiet">Cancel</GlassDialogClose>
          <button
            type="submit"
            form="manual-session-form"
            data-glass-pick=""
            disabled={saving}
            className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E4B] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white"
          >
            {saving ? 'Saving...' : manualModalSession ? 'Save Changes' : 'Save Entry'}
          </button>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
