import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { toLocalDateKey } from '../lib/masteryEngine';
import { computeManualTimeRange } from '../lib/timerEngine';
import { LIMITS, validateSessionInput } from '../lib/validation';
import { StudioSelect, type StudioSelectOption } from './StudioSelect';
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

  const bankSelectOptions = useMemo<StudioSelectOption[]>(() => {
    const opts: StudioSelectOption[] = [];
    const seen = new Set<string>();
    for (const cat of categories) {
      const catBanks = availableBanks.filter((b) => b.categoryId === cat.id);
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
    for (const b of availableBanks) {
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
  }, [categories, availableBanks]);

  const modeSelectOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: 'manual', label: 'Manual Entry' },
      { value: 'starter15', label: '15m Starter' },
      { value: 'stopwatch', label: 'Stopwatch' },
      { value: 'pomodoro', label: 'Pomodoro' },
    ],
    [],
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

  useEffect(() => {
    if (!isManualModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeManualModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isManualModalOpen, closeManualModal]);

  if (!isManualModalOpen) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-session-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeManualModal();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="manual-session-title"
            className="text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]"
          >
            {manualModalSession ? 'Edit Logged Session' : 'Log Time Manually'}
          </h2>
          <button
            type="button"
            onClick={closeManualModal}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-[#B91C1C]/8 border border-[#B91C1C]/25 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]"
            >
              {error}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              id="manual-bank-label"
              htmlFor="manual-bank-select"
              className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
            >
              Mastery Bank
            </label>
            <StudioSelect
              id="manual-bank-select"
              ariaLabelledBy="manual-bank-label"
              value={projectId}
              options={bankSelectOptions}
              placeholder="Select a Mastery Bank..."
              onChange={(nextId) => {
                setProjectId(nextId);
                if (!manualModalSession) {
                  const chosen = banks.find((b) => b.id === nextId);
                  setNextTinyStep(chosen?.nextTinyStep ?? '');
                }
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="manual-date"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Date
              </label>
              <input
                id="manual-date"
                type="date"
                value={dateKey}
                onChange={(e) => {
                  setDateKey(e.target.value);
                  syncDurationFromTimes(e.target.value, startTime, endTime);
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-start"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Start Time
              </label>
              <input
                id="manual-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  syncDurationFromTimes(dateKey, e.target.value, endTime);
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-end"
                className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                <span>End Time</span>
                {crossesMidnight ? (
                  <span className="text-[11px] font-medium text-[#1F5E4B] dark:text-[#34A07B]">
                    Next day
                  </span>
                ) : null}
              </label>
              <input
                id="manual-end"
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  syncDurationFromTimes(dateKey, startTime, e.target.value);
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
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
              <input
                id="manual-hours"
                type="number"
                min={0}
                max={23}
                value={durationHours}
                onChange={(e) => {
                  setDurationHours(e.target.value);
                  syncEndTimeFromDuration(startTime, e.target.value, durationMinutes);
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="manual-minutes"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Duration Minutes
              </label>
              <input
                id="manual-minutes"
                type="number"
                min={0}
                max={59}
                value={durationMinutes}
                onChange={(e) => {
                  setDurationMinutes(e.target.value);
                  syncEndTimeFromDuration(startTime, durationHours, e.target.value);
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>
          </div>

          {/* Quality + Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                Practice Quality
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 min-h-[42px] items-stretch rounded-lg bg-[#F2F0EB] dark:bg-[#24221E]">
                <button
                  type="button"
                  onClick={() => setQuality('stretch')}
                  className={`flex items-center justify-center px-2 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap ${
                    quality === 'stretch'
                      ? 'bg-white dark:bg-[#1C1B18] text-[#15803D] dark:text-[#4ADE80] shadow-xs'
                      : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  Stretch Work
                </button>
                <button
                  type="button"
                  onClick={() => setQuality('passive')}
                  className={`flex items-center justify-center px-2 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap ${
                    quality === 'passive'
                      ? 'bg-white dark:bg-[#1C1B18] text-[#B45309] dark:text-[#FBBF24] shadow-xs'
                      : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  Passive
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                id="manual-mode-label"
                htmlFor="manual-mode"
                className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                Tracking Mode
              </label>
              <StudioSelect
                id="manual-mode"
                ariaLabelledBy="manual-mode-label"
                value={mode}
                options={modeSelectOptions}
                onChange={(val) => setMode(val as TrackingMode)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="manual-microgoal"
              className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
            >
              Session Micro-Goal (optional)
            </label>
            <input
              id="manual-microgoal"
              type="text"
              maxLength={LIMITS.MICRO_GOAL_MAX}
              value={microGoal}
              onChange={(e) => setMicroGoal(e.target.value)}
              placeholder="Specific milestone tackled in this session"
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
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
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] resize-none"
            />
          </div>

          {!manualModalSession ? (
            <div className="space-y-1.5">
              <label
                htmlFor="manual-next-step"
                className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
              >
                <span>Next Tiny Step for future you (optional)</span>
                <span className="font-mono tabular-nums text-[11px]">
                  {nextTinyStep.length}/{LIMITS.NEXT_TINY_STEP_MAX}
                </span>
              </label>
              <input
                id="manual-next-step"
                type="text"
                maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                value={nextTinyStep}
                onChange={(e) => setNextTinyStep(e.target.value)}
                placeholder="Concrete 2-minute starting action for your next session"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeManualModal}
              className="px-4 py-2 text-sm font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving...' : manualModalSession ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
