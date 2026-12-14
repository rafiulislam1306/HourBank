import { useMemo, useState } from 'react';
import { Compass, Play, X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { computeNextMove } from '../lib/coaching';
import { toLocalDateKey } from '../lib/masteryEngine';
import { StudioCard, SECONDARY_GLASS_BTN } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';

const DISMISS_KEY = 'hourbank-next-move-dismissed';

/**
 * One evidence-based, guilt-free next move with one-tap start.
 * Dismissal lasts for the rest of the local day; a different suggestion
 * tomorrow is a fresh decision, never a nag.
 */
export function NextMoveCard() {
  const { banks, sessions, preferences, timerDraft, startBankNow } = useCadence();
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });

  const move = useMemo(
    () =>
      timerDraft.status === 'idle'
        ? computeNextMove(banks, sessions, Date.now(), {
            weeklyTargetDays: preferences.weeklyTargetDays,
            starterMinutes: preferences.starterMinutes,
          })
        : null,
    [banks, sessions, preferences.weeklyTargetDays, preferences.starterMinutes, timerDraft.status],
  );

  if (!move) return null;
  const dismissKey = `${toLocalDateKey(Date.now())}:${move.kind}:${move.bankId}`;
  if (dismissedKey === dismissKey) return null;

  const dismiss = () => {
    setDismissedKey(dismissKey);
    try {
      window.localStorage.setItem(DISMISS_KEY, dismissKey);
    } catch {
      // Dismissal still applies for this session.
    }
  };

  return (
    <StudioCard
      role="region"
      aria-label="Suggested next move"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 sm:px-5 !rounded-xl !bg-[#EFF3EE] !border-[#DCE5DC] dark:!bg-[#1A2620] dark:!border-[#27382E] !shadow-none"
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Compass className="w-4 h-4 mt-0.5 shrink-0 text-[#1C5A45] dark:text-[#63B995]" />
        <div className="min-w-0 space-y-0.5">
          <div className="hb-eyebrow">Next move</div>
          <p className="text-sm font-semibold text-[#1B1A17] dark:text-[#ECE9E1] leading-snug">
            {move.headline}
          </p>
          <p className="text-[13px] text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
            {move.reason}
            {move.microGoal ? (
              <>
                {' '}
                Next tiny step: <span className="text-[#1B1A17] dark:text-[#ECE9E1]">{move.microGoal}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <GlassButton
          size="sm"
          material="tinted"
          icon={<Play className="fill-current" />}
          iconPosition="start"
          onClick={() => startBankNow(move.bankId, 'starter15', move.microGoal)}
          className="whitespace-nowrap bg-[#1C5A45] text-white dark:bg-[#226B52]"
        >
          Start {move.starterMinutes}m
        </GlassButton>
        <GlassButton
          size="sm"
          material="tinted"
          icon={<X />}
          onClick={dismiss}
          aria-label="Dismiss suggestion for today"
          className={`w-9 !h-9 !px-0 ${SECONDARY_GLASS_BTN}`}
        />
      </div>
    </StudioCard>
  );
}
