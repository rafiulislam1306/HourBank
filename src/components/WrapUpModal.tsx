import React, { useEffect, useState } from 'react';
import { Flame, BookOpen, ArrowRight, Play, X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { formatDurationHuman } from '../lib/timerEngine';
import { LIMITS } from '../lib/validation';
import type { SessionQuality } from '../types/cadence';

export function WrapUpModal() {
  const { pendingWrapUp, banks, completeWrapUp, keepGoingFromWrapUp, discardWrapUp } = useCadence();
  const [quality, setQuality] = useState<SessionQuality>('stretch');
  const [note, setNote] = useState('');
  const [nextTinyStep, setNextTinyStep] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const bank = pendingWrapUp ? banks.find((b) => b.id === pendingWrapUp.projectId) : null;

  useEffect(() => {
    if (!pendingWrapUp) return;
    setQuality('stretch');
    setNote('');
    setNextTinyStep(bank?.nextTinyStep ?? '');
    setSaving(false);
    setConfirmDiscard(false);
  }, [pendingWrapUp, bank?.nextTinyStep]);

  useEffect(() => {
    if (!pendingWrapUp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmDiscard((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingWrapUp]);

  if (!pendingWrapUp) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await completeWrapUp({ quality, note, nextTinyStep });
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      void handleSubmit();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wrapup-modal-title"
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="wrapup-modal-title"
              className="text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]"
            >
              Session Wrap-Up
            </h2>
            <p className="text-sm text-[#5F5B53] dark:text-[#A39E93]">
              <span>{bank?.name ?? 'Mastery Bank'}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums font-medium text-[#191816] dark:text-[#F2EFE9]">
                {formatDurationHuman(pendingWrapUp.durationSeconds)}
              </span>
              {pendingWrapUp.microGoal ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{pendingWrapUp.microGoal}</span>
                </>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDiscard(true)}
            aria-label="Discard session"
            className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmDiscard ? (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#B91C1C]/8 border border-[#B91C1C]/25 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
              Discard this {formatDurationHuman(pendingWrapUp.durationSeconds)} session without
              banking it?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={discardWrapUp}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white transition-colors"
              >
                Yes, Discard
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Purposeful Practice Quality Tag */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
              How did this session feel? (Purposeful practice guardrail)
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setQuality('stretch')}
                aria-pressed={quality === 'stretch'}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  quality === 'stretch'
                    ? 'border-[#15803D] bg-[#15803D]/8 dark:border-[#34A07B] dark:bg-[#34A07B]/12'
                    : 'border-[#E6E3DC] dark:border-[#2D2B26] hover:border-[#C9C4B8] dark:hover:border-[#423F38]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  <Flame className="w-4 h-4 shrink-0" />
                  <span>Stretch Work</span>
                </div>
                <p className="mt-1 text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Focused problem-solving, active recall, self-correction, or pushing past comfort.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setQuality('passive')}
                aria-pressed={quality === 'passive'}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  quality === 'passive'
                    ? 'border-[#B45309] bg-[#B45309]/8 dark:border-[#F59E0B] dark:bg-[#F59E0B]/12'
                    : 'border-[#E6E3DC] dark:border-[#2D2B26] hover:border-[#C9C4B8] dark:hover:border-[#423F38]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Passive / Maintenance</span>
                </div>
                <p className="mt-1 text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Tutorials, light reading, comfortable repetition, or routine organizing.
                </p>
              </button>
            </div>
          </fieldset>

          {/* Next Tiny Step Breadcrumb (Hemingway Bridge) */}
          <div className="space-y-1.5">
            <label
              htmlFor="wrapup-next-step"
              className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
            >
              <span>Next Tiny Step for future you</span>
              <span className="font-mono tabular-nums text-[11px]">
                {nextTinyStep.length}/{LIMITS.NEXT_TINY_STEP_MAX}
              </span>
            </label>
            <input
              id="wrapup-next-step"
              type="text"
              maxLength={LIMITS.NEXT_TINY_STEP_MAX}
              value={nextTinyStep}
              onChange={(e) => setNextTinyStep(e.target.value)}
              placeholder="e.g., Open auth.ts and write one unit test for token refresh"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
            />
          </div>

          {/* Optional Session Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="wrapup-note"
              className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
            >
              Session reflection / feedback (optional)
            </label>
            <textarea
              id="wrapup-note"
              rows={2}
              maxLength={LIMITS.NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What clicked, what mistake did you catch, or what stays open?"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="px-3.5 py-2 text-sm font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap"
            >
              Discard
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              {pendingWrapUp.fromCompletion && pendingWrapUp.mode === 'starter15' ? (
                <button
                  type="button"
                  onClick={keepGoingFromWrapUp}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#1F5E4B] dark:border-[#34A07B] text-[#1F5E4B] dark:text-[#34A07B] hover:bg-[#1F5E4B]/8 dark:hover:bg-[#34A07B]/12 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Keep Going</span>
                </button>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <span>{saving ? 'Banking...' : 'Bank Session'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
