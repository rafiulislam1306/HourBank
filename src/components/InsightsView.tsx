import { useMemo } from 'react';
import { Award, ArrowUpRight, Flame, BookOpen, RefreshCw, Calendar } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import {
  computeBankMetrics,
  computeBounceBackStats,
  computeMilestoneLedger,
  computeWeeklyRhythm,
} from '../lib/masteryEngine';
import { formatDurationHuman, formatHours } from '../lib/timerEngine';
import { SprintBar } from './SprintBar';
import { StudioCard } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';

export function InsightsView() {
  const { banks, sessions, preferences, setActiveView } = useCadence();
  const nowMs = useMemo(() => Date.now(), [banks, sessions]);

  const totals = useMemo(() => {
    let totalSec = 0;
    let stretchSec = 0;
    let passiveSec = 0;
    for (const s of sessions) {
      totalSec += s.durationSeconds;
      if (s.quality === 'stretch') stretchSec += s.durationSeconds;
      else passiveSec += s.durationSeconds;
    }
    const stretchPct = totalSec > 0 ? Math.round((stretchSec / totalSec) * 100) : 0;
    const passivePct = totalSec > 0 ? 100 - stretchPct : 0;
    return {
      totalMinutes: totalSec / 60,
      stretchMinutes: stretchSec / 60,
      passiveMinutes: passiveSec / 60,
      stretchPct,
      passivePct,
    };
  }, [sessions]);

  const bounceStats = useMemo(() => computeBounceBackStats(sessions, nowMs), [sessions, nowMs]);
  const weeklyRhythm = useMemo(
    () => computeWeeklyRhythm(sessions, nowMs, preferences.weeklyTargetDays),
    [sessions, nowMs, preferences.weeklyTargetDays],
  );

  const activeBankMetrics = useMemo(
    () =>
      banks
        .filter((b) => !b.archived)
        .map((bank) => ({
          bank,
          metrics: computeBankMetrics(bank, sessions, nowMs),
        }))
        .sort((a, b) => b.metrics.totalMinutes - a.metrics.totalMinutes),
    [banks, sessions, nowMs],
  );

  const milestones = useMemo(() => computeMilestoneLedger(banks, sessions), [banks, sessions]);

  if (sessions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <StudioCard className="px-6 py-12 text-center space-y-4">
          <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Guilt-Free Insights
          </h1>
          <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] max-w-md mx-auto leading-relaxed">
            Log your first session to unlock deliberate practice stretch ratios, recovery speed,
            weekly rhythm, and your sprint milestone ledger.
          </p>
          <div className="flex justify-center">
            <GlassButton
              size="md"
              material="tinted"
              icon={<ArrowUpRight />}
              iconPosition="end"
              onClick={() => setActiveView('focus')}
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
            >
              Open Focus Studio
            </GlassButton>
          </div>
        </StudioCard>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-7">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">
          Guilt-Free Insights
        </h1>
        <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
          Monotonic progress, purposeful practice quality, and recovery momentum — zero streak
          penalties.
        </p>
      </div>

      {/* 4-Column Monotonic & Recovery Liquid Glass KPI Strip */}
      <StudioCard
        role="region"
        aria-label="Key insights summary"
        className="grid grid-cols-2 lg:grid-cols-4"
      >
        <div className="p-4 sm:p-5 space-y-1 border-b border-r lg:border-b-0 border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
            Total Banked
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap">
            {formatHours(totals.totalMinutes)}
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums leading-snug">
            <span className="whitespace-nowrap">{sessions.length} sessions</span>
            <span aria-hidden="true"> · </span>
            <span className="whitespace-nowrap">{bounceStats.activeDaysCount} active days</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-b lg:border-b-0 lg:border-r border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
            Stretch Ratio
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#15803D] dark:text-[#4ADE80] whitespace-nowrap">
            {totals.stretchPct}%
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums leading-snug whitespace-nowrap">
            <span className="font-mono">{formatHours(totals.stretchMinutes)}</span> stretch
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1 border-r border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
            <RefreshCw className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
            <span>Bounce-Backs</span>
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap">
            {bounceStats.bounceBackCount}
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-snug">
            Returns after 2+ missed days
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <div className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
            Recovery Speed
          </div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap">
            {bounceStats.medianRecoveryDays !== null
              ? `${bounceStats.medianRecoveryDays}d`
              : bounceStats.activeDaysCount >= 2 && bounceStats.pauseCount === 0
                ? 'Daily'
                : '—'}
          </div>
          <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums leading-snug">
            {bounceStats.averageRecoveryDays !== null
              ? `Avg ${bounceStats.averageRecoveryDays}d off before returning`
              : bounceStats.activeDaysCount >= 2 && bounceStats.pauseCount === 0
                ? 'Zero missed days so far'
                : 'Building your rhythm'}
          </div>
        </div>
      </StudioCard>

      {/* Weekly Rhythm with Built-In Buffer Days */}
      <StudioCard
        role="region"
        aria-label="Weekly rhythm and buffer days"
        className="p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
              <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
                Weekly Rhythm
              </h2>
            </div>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Aiming for {weeklyRhythm.targetDays} active day
              {weeklyRhythm.targetDays === 1 ? '' : 's'}/week with{' '}
              {weeklyRhythm.bufferDays} guilt-free buffer day
              {weeklyRhythm.bufferDays === 1 ? '' : 's'} built in — adjust anytime in Settings.
            </p>
          </div>
          <div className="flex items-baseline gap-2 font-mono tabular-nums whitespace-nowrap">
            <span className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
              {weeklyRhythm.activeDaysThisWeek} / {weeklyRhythm.targetDays} days
            </span>
            <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              · {formatHours(weeklyRhythm.totalMinutesThisWeek)} this week
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weeklyRhythm.days.map((d) => {
            const compactDuration =
              d.minutes >= 60
                ? `${Number((d.minutes / 60).toFixed(1))}h`
                : `${Math.max(1, Math.round(d.minutes))}m`;
            return (
              <div
                key={d.dateKey}
                title={
                  d.hasSession
                    ? `${d.label}: ${formatDurationHuman(Math.round(d.minutes * 60))}`
                    : d.isFuture
                      ? `${d.label}: Upcoming`
                      : `${d.label}: Buffer / rest day`
                }
                className={`min-w-0 rounded-2xl px-1 sm:px-2 py-2 sm:py-2.5 text-center border transition-colors ${
                  d.hasSession
                    ? 'border-[#1F5E4B]/28 dark:border-[#34A07B]/35 bg-[#1F5E4B]/[0.09] dark:bg-[#34A07B]/[0.16]'
                    : d.isToday
                      ? 'border-[#1F5E4B]/45 dark:border-[#34A07B]/50 bg-black/[0.03] dark:bg-white/[0.06]'
                      : 'border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`text-[10px] sm:text-[11px] font-medium ${
                    d.hasSession || d.isToday
                      ? 'text-[#1F5E4B] dark:text-[#34A07B]'
                      : 'text-[#5F5B53] dark:text-[#A39E93]'
                  }`}
                >
                  {d.label}
                </div>
                <div className="mt-1 text-[10px] sm:text-xs font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap">
                  {d.hasSession ? compactDuration : d.isFuture ? '·' : 'Rest'}
                </div>
              </div>
            );
          })}
        </div>
      </StudioCard>

      {/* Stretch vs. Passive Breakdown */}
      <StudioCard
        role="region"
        aria-label="Stretch versus passive breakdown"
        className="p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Purposeful Practice Balance
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Distinguishing active skill-stretching work with feedback from passive tutorials and
              maintenance.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93]">
            Target guide: 70%+ Stretch
          </span>
        </div>

        {/* Clean Two-Tone Proportional Bar */}
        <div
          role="img"
          aria-label={`${totals.stretchPct}% stretch work, ${totals.passivePct}% passive maintenance`}
          className="h-3.5 w-full rounded-full overflow-hidden flex bg-black/[0.07] dark:bg-white/[0.09]"
        >
          <div
            className="h-full bg-[#15803D] dark:bg-[#34A07B] transition-all duration-300"
            style={{ width: `${totals.stretchPct}%` }}
          />
          <div
            className="h-full bg-[#B45309] dark:bg-[#D97706] transition-all duration-300"
            style={{ width: `${totals.passivePct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-0 sm:divide-x divide-black/[0.06] dark:divide-white/[0.08] pt-1">
          <div className="flex items-center justify-between gap-3 text-sm sm:pr-6">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
              <span className="font-medium text-[#191816] dark:text-[#F2EFE9]">Stretch Work</span>
            </div>
            <span className="font-mono tabular-nums text-[#191816] dark:text-[#F2EFE9] shrink-0">
              {formatHours(totals.stretchMinutes)}{' '}
              <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                ({totals.stretchPct}%)
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm sm:pl-6">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
              <span className="font-medium text-[#191816] dark:text-[#F2EFE9]">
                Passive / Maintenance
              </span>
            </div>
            <span className="font-mono tabular-nums text-[#191816] dark:text-[#F2EFE9] shrink-0">
              {formatHours(totals.passiveMinutes)}{' '}
              <span className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                ({totals.passivePct}%)
              </span>
            </span>
          </div>
        </div>
      </StudioCard>

      {/* Active Banks Progress & Rolling 30-Day Finish Projections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <StudioCard
          role="region"
          aria-label="Active banks pace and projections"
          className="lg:col-span-7 p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Active Banks &amp; Rolling Pace
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Estimated finish dates use your rolling 30-day pace and hide gently when paused.
            </p>
          </div>

          {activeBankMetrics.length === 0 ? (
            <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] py-4">
              No active Mastery Banks yet.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {activeBankMetrics.map(({ bank, metrics }) => {
                const weeklyPaceText =
                  metrics.rollingWeeklyHours > 0
                    ? `~${metrics.rollingWeeklyHours}h/wk`
                    : '<0.1h/wk';
                return (
                  <li key={bank.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 mt-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: bank.color }}
                        />
                        <span className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9] leading-snug">
                          {bank.name}
                        </span>
                      </div>
                      <span className="text-sm font-mono tabular-nums font-medium text-[#191816] dark:text-[#F2EFE9] shrink-0 whitespace-nowrap">
                        {metrics.smallArea.fullText}
                      </span>
                    </div>

                    <SprintBar sprints={metrics.sprints} color={bank.color} compact />

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-[#15803D] dark:text-[#4ADE80] font-medium font-mono">
                          {metrics.stretchRatioPercent}% stretch
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {metrics.completedSprints}/{metrics.sprints.length} sprints
                        </span>
                      </span>

                      <span className="font-mono whitespace-nowrap">
                        {metrics.smallArea.mode === 'completed'
                          ? 'Bank completed'
                          : metrics.estimatedFinishDate
                            ? `${weeklyPaceText} · Est. ${metrics.estimatedFinishDate.toLocaleDateString(
                                undefined,
                                { month: 'short', day: 'numeric', year: 'numeric' },
                              )}`
                            : 'Ready whenever you return'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </StudioCard>

        {/* Chronological Milestone Ledger */}
        <StudioCard
          role="region"
          aria-label="Milestone ledger"
          className="lg:col-span-5 p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]">
              Milestone Ledger
            </h2>
            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
              Permanent record of every completed sprint block.
            </p>
          </div>

          {milestones.length === 0 ? (
            <div className="py-6 text-center space-y-1.5">
              <Award className="w-6 h-6 mx-auto text-[#8E897F]" />
              <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
                First sprint milestone ahead
              </p>
              <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                Each completed sprint milestone is permanently etched here.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {milestones.map((ev) => (
                <li key={ev.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 mt-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: ev.bankColor }}
                      />
                      <span className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9] leading-snug">
                        {ev.bankName}
                      </span>
                    </div>
                    <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4 mt-0.5 leading-snug">
                      <span className="whitespace-nowrap">
                        Sprint {ev.sprintNumber} ({ev.milestoneHours}h mark)
                      </span>
                      {ev.isFullBankComplete ? (
                        <span className="text-[#15803D] dark:text-[#4ADE80] font-medium whitespace-nowrap">
                          {' '}
                          · Bank Complete
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <time className="text-xs font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93] shrink-0 whitespace-nowrap pt-0.5">
                    {new Date(ev.completedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </StudioCard>
      </div>
    </div>
  );
}
