import React, { useEffect, useState } from 'react';
import { TrendingUp, BookOpen, ArrowRight, Play, X } from 'lucide-react';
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
      onBackRequest={() => {
        // Android Back must never silently discard a finished session:
        // first press asks, second press (confirm showing) steps back
        // to the wrap-up form. Discarding stays an explicit tap.
        setConfirmDiscard((prev) => !prev);
        return true;
      }}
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
        className="!w-[min(32rem,calc(100%-2rem))] !rounded-2xl !p-6"
      >
        {pendingWrapUp ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <GlassDialogTitle className="!text-lg">Wrap-up</GlassDialogTitle>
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
                className="shrink-0 w-10 !h-10 !px-0 bg-[#EAE7DE] dark:bg-[#2C2A24] text-[#1B1A17] dark:text-[#ECE9E1]"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5 pb-1">
              <form id="wrapup-form" onSubmit={handleSubmit} className="space-y-4">
                {/* Purposeful Practice Quality Tag */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]">
                    How did it feel?
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setQuality('stretch')}
                      aria-pressed={quality === 'stretch'}
                      className={`text-left p-3.5 rounded-2xl border transition-colors ${
                        quality === 'stretch'
                          ? 'border-[#2A7A5E] bg-[#2A7A5E]/10 dark:border-[#63B995] dark:bg-[#63B995]/15'
                          : 'border-current/12 bg-current/[0.03] hover:border-current/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#2A7A5E] dark:text-[#63B995]">
                        <TrendingUp className="w-4 h-4 shrink-0" />
                        <span>Stretch</span>
                      </div>
                      <p className="mt-1 text-xs opacity-70 leading-relaxed">
                        Hard problems, active recall, feedback.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuality('passive')}
                      aria-pressed={quality === 'passive'}
                      className={`text-left p-3.5 rounded-2xl border transition-colors ${
                        quality === 'passive'
                          ? 'border-[#9A6A1F] bg-[#9A6A1F]/10 dark:border-[#C98F2D] dark:bg-[#C98F2D]/15'
                          : 'border-current/12 bg-current/[0.03] hover:border-current/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#9A6A1F] dark:text-[#D9A441]">
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span>Passive</span>
                      </div>
                      <p className="mt-1 text-xs opacity-70 leading-relaxed">
                        Tutorials, reading, routine review.
                      </p>
                    </button>
                  </div>
                </fieldset>

                {/* Next Tiny Step Breadcrumb (Hemingway Bridge) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="wrapup-next-step"
                    className="flex items-center justify-between text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]"
                  >
                    <span>Next step</span>
                    <span className="font-display tabular-nums text-xs">
                      {nextTinyStep.length}/{LIMITS.NEXT_TINY_STEP_MAX}
                    </span>
                  </label>
                  <GlassInput
                    id="wrapup-next-step"
                    enterKeyHint="next"
                    size="md"
                    material="tinted"
                    type="text"
                    maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                    value={nextTinyStep}
                    onValueChange={setNextTinyStep}
                    clearLabel="Clear next tiny step"
                    placeholder="One 2-minute action"
                    className="!w-full bg-white/95 dark:bg-[#23221D] text-[#1B1A17] dark:text-[#ECE9E1]"
                  />
                </div>

                {/* Optional Session Note */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="wrapup-note"
                    className="block text-xs font-medium text-[#5E5A4F] dark:text-[#A8A294]"
                  >
                    Note (optional)
                  </label>
                  <textarea
                    id="wrapup-note"
                    rows={2}
                    enterKeyHint="enter"
                    maxLength={LIMITS.NOTE_MAX}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="What clicked?"
                    className="w-full px-4 py-2.5 text-base sm:text-sm rounded-2xl bg-white/95 dark:bg-[#23221D] border border-black/10 dark:border-white/15 text-[#1B1A17] dark:text-[#ECE9E1] placeholder:text-[#736E60] focus:outline-none focus:border-[#1C5A45] dark:focus:border-[#63B995] resize-none transition-colors"
                  />
                </div>
              </form>
            </div>

            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.09]">
              {confirmDiscard ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#B3402E]/10 dark:bg-[#E08A7A]/12 border border-[#B3402E]/20 dark:border-[#E08A7A]/25 px-3.5 py-2.5"
                >
                  <p className="text-xs font-medium text-[#B3402E] dark:text-[#E08A7A]">
                    Discard this {formatDurationHuman(pendingWrapUp.durationSeconds)} session?
                  </p>
                  <div className="flex items-center gap-2 ml-auto">
                    <GlassButton
                      size="sm"
                      material="tinted"
                      onClick={() => setConfirmDiscard(false)}
                      className="bg-[#EAE7DE] dark:bg-[#2C2A24] text-[#1B1A17] dark:text-[#ECE9E1]"
                    >
                      Keep
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      onClick={discardWrapUp}
                      className="bg-[#B3402E] text-white dark:bg-[#DC2626]"
                    >
                      Discard
                    </GlassButton>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <GlassButton
                    size="md"
                    material="tinted"
                    onClick={() => setConfirmDiscard(true)}
                    className="whitespace-nowrap bg-[#EAE7DE] dark:bg-[#2C2A24] text-[#5E5A4F] dark:text-[#A8A294] hover:text-[#B3402E] dark:hover:text-[#E08A7A]"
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
                        className="whitespace-nowrap bg-[#E7EFEA] dark:bg-[#1E2E27] text-[#1C5A45] dark:text-[#7CC7A6]"
                      >
                        Keep going
                      </GlassButton>
                    ) : null}
                    <button
                      type="submit"
                      form="wrapup-form"
                      data-glass-pick=""
                      disabled={saving}
                      className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-5 text-sm font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C5A45] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 bg-[#1C5A45] hover:bg-[#164A39] dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] text-white"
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
