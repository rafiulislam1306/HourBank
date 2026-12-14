import React, { useEffect, useState } from 'react';
import { Flame, BookOpen, ArrowRight, Play, X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { formatDurationHuman } from '../lib/timerEngine';
import { LIMITS } from '../lib/validation';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/ui/glass/GlassDialog';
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
        tint={0.86}
        blur={20}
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
                  <span className="font-display tabular-nums font-semibold">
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
              <GlassButton
                size="sm"
                material="tinted"
                icon={<X />}
                aria-label="Discard session"
                onClick={() => setConfirmDiscard(true)}
                className="shrink-0 w-10 !h-10 !px-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5 pb-1">
              <form id="wrapup-form" onSubmit={handleSubmit} className="space-y-4">
                {/* Purposeful Practice Quality Tag */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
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
                    className="flex items-center justify-between text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                  >
                    <span>Next Tiny Step for future you</span>
                    <span className="font-display tabular-nums text-xs">
                      {nextTinyStep.length}/{LIMITS.NEXT_TINY_STEP_MAX}
                    </span>
                  </label>
                  <GlassInput
                    id="wrapup-next-step"
                    size="md"
                    material="tinted"
                    type="text"
                    maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                    value={nextTinyStep}
                    onValueChange={setNextTinyStep}
                    clearLabel="Clear next tiny step"
                    placeholder="e.g., Open auth.ts and write one unit test for token refresh"
                    className="!w-full bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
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
                    className="w-full px-4 py-2.5 text-sm rounded-2xl bg-white/95 dark:bg-[#24231E] border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] resize-none transition-colors"
                  />
                </div>
              </form>
            </div>

            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.09]">
              {confirmDiscard ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#B91C1C]/10 dark:bg-[#F87171]/12 border border-[#B91C1C]/20 dark:border-[#F87171]/25 px-3.5 py-2.5"
                >
                  <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                    Discard this {formatDurationHuman(pendingWrapUp.durationSeconds)} session?
                  </p>
                  <div className="flex items-center gap-2 ml-auto">
                    <GlassButton
                      size="sm"
                      material="tinted"
                      onClick={() => setConfirmDiscard(false)}
                      className="bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
                    >
                      Keep Editing
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      onClick={discardWrapUp}
                      className="bg-[#B91C1C] text-white dark:bg-[#DC2626]"
                    >
                      Yes, Discard
                    </GlassButton>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <GlassButton
                    size="md"
                    material="tinted"
                    onClick={() => setConfirmDiscard(true)}
                    className="whitespace-nowrap bg-[#ECEAE3] dark:bg-[#2A2823] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                  >
                    Discard
                  </GlassButton>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {pendingWrapUp.fromCompletion && pendingWrapUp.mode === 'starter15' ? (
                      <GlassButton
                        size="md"
                        material="tinted"
                        icon={<Play className="fill-current" />}
                        iconPosition="start"
                        onClick={keepGoingFromWrapUp}
                        className="whitespace-nowrap bg-[#E3EDE8] dark:bg-[#1E3A30] text-[#1F5E4B] dark:text-[#6EE7B7]"
                      >
                        Keep Going
                      </GlassButton>
                    ) : null}
                    <button
                      type="submit"
                      form="wrapup-form"
                      data-glass-pick=""
                      disabled={saving}
                      className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E4B] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white"
                    >
                      <span>{saving ? 'Banking...' : 'Bank Session'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}
      </GlassDialogContent>
    </GlassDialog>
  );
}
