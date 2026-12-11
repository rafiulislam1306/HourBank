import React, { useEffect, useState } from 'react';
import { Flame, BookOpen, ArrowRight, Play, X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { formatDurationHuman } from '../lib/timerEngine';
import { LIMITS } from '../lib/validation';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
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

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving || !pendingWrapUp) return;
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
    <GlassDialog
      open={Boolean(pendingWrapUp)}
      onOpenChange={(next) => {
        if (!next && pendingWrapUp) {
          setConfirmDiscard(true);
        }
      }}
    >
      <GlassDialogContent
        onKeyDown={handleKeyDown}
        className="!w-[min(32rem,calc(100%-2rem))] !rounded-[32px] !p-6"
      >
        {pendingWrapUp ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <GlassDialogTitle className="!text-lg">Session Wrap-Up</GlassDialogTitle>
                <GlassDialogDescription className="!mt-0 !text-xs">
                  <span>{bank?.name ?? 'Mastery Bank'}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatDurationHuman(pendingWrapUp.durationSeconds)}
                  </span>
                  {pendingWrapUp.microGoal ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{pendingWrapUp.microGoal}</span>
                    </>
                  ) : null}
                </GlassDialogDescription>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                aria-label="Discard session"
                className="p-1.5 rounded-full text-current/60 hover:text-current hover:bg-current/10 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto space-y-5 pr-0.5">
              {confirmDiscard ? (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-[#B91C1C]/10 border border-[#B91C1C]/25 flex flex-wrap items-center justify-between gap-3"
                >
                  <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                    Discard this {formatDurationHuman(pendingWrapUp.durationSeconds)} session
                    without banking it?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-current/10 hover:bg-current/15 transition-colors"
                    >
                      Keep Editing
                    </button>
                    <button
                      type="button"
                      onClick={discardWrapUp}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white transition-colors"
                    >
                      Yes, Discard
                    </button>
                  </div>
                </div>
              ) : null}

              <form id="wrapup-form" onSubmit={handleSubmit} className="space-y-4">
                {/* Purposeful Practice Quality Tag */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium opacity-70">
                    How did this session feel? (Purposeful practice guardrail)
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setQuality('stretch')}
                      aria-pressed={quality === 'stretch'}
                      className={`text-left p-3.5 rounded-2xl border transition-colors ${
                        quality === 'stretch'
                          ? 'border-[#15803D] bg-[#15803D]/10 dark:border-[#34A07B] dark:bg-[#34A07B]/15'
                          : 'border-current/12 bg-current/[0.03] hover:border-current/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                        <Flame className="w-4 h-4 shrink-0" />
                        <span>Stretch Work</span>
                      </div>
                      <p className="mt-1 text-xs opacity-70 leading-relaxed">
                        Focused problem-solving, active recall, self-correction, or pushing past
                        comfort.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuality('passive')}
                      aria-pressed={quality === 'passive'}
                      className={`text-left p-3.5 rounded-2xl border transition-colors ${
                        quality === 'passive'
                          ? 'border-[#B45309] bg-[#B45309]/10 dark:border-[#F59E0B] dark:bg-[#F59E0B]/15'
                          : 'border-current/12 bg-current/[0.03] hover:border-current/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#B45309] dark:text-[#FBBF24]">
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span>Passive / Maintenance</span>
                      </div>
                      <p className="mt-1 text-xs opacity-70 leading-relaxed">
                        Tutorials, light reading, comfortable repetition, or routine organizing.
                      </p>
                    </button>
                  </div>
                </fieldset>

                {/* Next Tiny Step Breadcrumb (Hemingway Bridge) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="wrapup-next-step"
                    className="flex items-center justify-between text-xs font-medium opacity-70"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
                  />
                </div>

                {/* Optional Session Note */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="wrapup-note"
                    className="block text-xs font-medium opacity-70"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] resize-none"
                  />
                </div>
              </form>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-current/10">
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="h-10 px-4 text-sm font-medium rounded-full text-current/70 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-current/10 transition-colors whitespace-nowrap"
              >
                Discard
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                {pendingWrapUp.fromCompletion && pendingWrapUp.mode === 'starter15' ? (
                  <button
                    type="button"
                    onClick={keepGoingFromWrapUp}
                    className="inline-flex h-11 items-center gap-1.5 px-4 text-sm font-semibold rounded-full bg-current/10 hover:bg-current/15 text-[#1F5E4B] dark:text-[#34A07B] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Keep Going</span>
                  </button>
                ) : null}
                <GlassDialogClose
                  type="submit"
                  form="wrapup-form"
                  variant="solid"
                  disabled={saving}
                  className="!h-11 !px-5 !text-sm !bg-[#1F5E4B] hover:!bg-[#184B3C] dark:!bg-[#1E6E56] dark:hover:!bg-[#248064] !text-white"
                >
                  <span>{saving ? 'Banking...' : 'Bank Session'}</span>
                  <ArrowRight className="w-4 h-4" />
                </GlassDialogClose>
              </div>
            </div>
          </>
        ) : null}
      </GlassDialogContent>
    </GlassDialog>
  );
}
