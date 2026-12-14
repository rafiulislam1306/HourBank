import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Play,
  Pencil,
  Trash2,
  Plus,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { toLocalDateKey } from '../lib/masteryEngine';
import {
  formatDurationHuman,
  formatHours,
  formatTimeRange,
} from '../lib/timerEngine';
import { ConfirmDialog } from './ConfirmDialog';
import { StudioCard, SECONDARY_GLASS_BTN, TINTED_GLASS_INPUT } from './StudioCard';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/ui/glass/GlassButtonGroup';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import { GlassSelect, type GlassSelectOption } from '@/components/ui/glass/GlassSelect';
import type { SessionQuality, TimeSession, TrackingMode } from '../types/cadence';

type DateRangeFilter = 'today' | '7d' | '30d' | 'all';

function formatReadableDayHeading(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function TimeLogView() {
  const {
    categories,
    banks,
    sessions,
    preferences,
    openManualModal,
    deleteSession,
    launchBankInFocus,
  } = useCadence();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [bankFilter, setBankFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState<'all' | SessionQuality>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TrackingMode>('all');
  const [rangeFilter, setRangeFilter] = useState<DateRangeFilter>('all');
  const [sessionToDelete, setSessionToDelete] = useState<TimeSession | null>(null);
  // Render in windows so a multi-year history never freezes the tab.
  const PAGE_SIZE = 60;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, categoryFilter, bankFilter, qualityFilter, modeFilter, rangeFilter]);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.id, b])), [banks]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const todayKey = toLocalDateKey(Date.now());

  const handleCategoryChange = (nextCategory: string | null) => {
    const val = nextCategory ?? 'all';
    setCategoryFilter(val);
    if (val !== 'all' && bankFilter !== 'all') {
      const selected = bankMap.get(bankFilter);
      if (selected && selected.categoryId !== val) {
        setBankFilter('all');
      }
    }
  };

  const categoryOptions = useMemo<GlassSelectOption[]>(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ],
    [categories],
  );

  const bankOptions = useMemo<GlassSelectOption[]>(() => {
    const filteredBanks =
      categoryFilter === 'all'
        ? banks
        : banks.filter((b) => b.categoryId === categoryFilter);

    const opts: GlassSelectOption[] = [
      {
        value: 'all',
        label: categoryFilter === 'all' ? 'All Banks' : 'All in Category',
      },
    ];

    for (const b of filteredBanks) {
      opts.push({
        value: b.id,
        label: b.archived ? `${b.name} (Archived)` : b.name,
      });
    }

    return opts;
  }, [banks, categoryFilter]);

  const qualityOptions = useMemo<GlassSelectOption[]>(
    () => [
      { value: 'all', label: 'All Quality' },
      { value: 'stretch', label: 'Stretch Work' },
      { value: 'passive', label: 'Passive / Maintenance' },
    ],
    [],
  );

  const modeOptions = useMemo<GlassSelectOption[]>(
    () => [
      { value: 'all', label: 'All Modes' },
      { value: 'starter15', label: `${preferences.starterMinutes}m Starter` },
      { value: 'stopwatch', label: 'Stopwatch' },
      { value: 'pomodoro', label: 'Pomodoro' },
      { value: 'manual', label: 'Manual' },
    ],
    [preferences.starterMinutes],
  );

  const filteredSessions = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return sessions
      .filter((s) => {
        if (rangeFilter === 'today' && toLocalDateKey(s.startedAt) !== todayKey) return false;
        if (rangeFilter === '7d' && s.endedAt < now - 7 * 86400_000) return false;
        if (rangeFilter === '30d' && s.endedAt < now - 30 * 86400_000) return false;

        const bank = bankMap.get(s.projectId);
        const catId = bank?.categoryId ?? s.categoryId;
        if (categoryFilter !== 'all' && catId !== categoryFilter) return false;
        if (bankFilter !== 'all' && s.projectId !== bankFilter) return false;
        if (qualityFilter !== 'all' && s.quality !== qualityFilter) return false;
        if (modeFilter !== 'all' && s.mode !== modeFilter) return false;

        if (q) {
          const catName = categoryMap.get(catId)?.name ?? '';
          const haystack = `${bank?.name ?? ''} ${catName} ${s.microGoal} ${s.note}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.startedAt - a.startedAt);
  }, [
    sessions,
    rangeFilter,
    todayKey,
    categoryFilter,
    bankFilter,
    qualityFilter,
    modeFilter,
    searchQuery,
    bankMap,
    categoryMap,
  ]);

  const visibleSessions = useMemo(
    () => filteredSessions.slice(0, visibleCount),
    [filteredSessions, visibleCount],
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, TimeSession[]>();
    for (const s of visibleSessions) {
      const key = toLocalDateKey(s.startedAt);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [visibleSessions]);

  const summary = useMemo(() => {
    let totalSec = 0;
    let stretchSec = 0;
    for (const s of filteredSessions) {
      totalSec += s.durationSeconds;
      if (s.quality === 'stretch') stretchSec += s.durationSeconds;
    }
    const stretchPct = totalSec > 0 ? Math.round((stretchSec / totalSec) * 100) : 0;
    return { totalMinutes: totalSec / 60, stretchPct };
  }, [filteredSessions]);

  const hasActiveFilters = Boolean(
    searchQuery ||
      categoryFilter !== 'all' ||
      bankFilter !== 'all' ||
      qualityFilter !== 'all' ||
      modeFilter !== 'all' ||
      rangeFilter !== 'all',
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Header & Summary */}
      <div className="space-y-1">
        <h1 className="hb-page-title">Time Log</h1>
        <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] tabular-nums">
          <span>{filteredSessions.length} entries</span>
          <span aria-hidden="true"> · </span>
          <span className="font-display font-medium text-[#191816] dark:text-[#F2EFE9]">
            {formatHours(summary.totalMinutes)}
          </span>
          <span> total</span>
          <span aria-hidden="true"> · </span>
          <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">
            {summary.stretchPct}% stretch
          </span>
        </p>
      </div>

      {/* Filter Bar */}
      <StudioCard className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <GlassInput
              size="md"
              material="tinted"
              start={<Search />}
              aria-label="Search time log"
              value={searchQuery}
              onValueChange={setSearchQuery}
              placeholder="Search banks, goals, or notes..."
              clearLabel="Clear search"
              className={`!w-full ${TINTED_GLASS_INPUT}`}
            />
          </div>

          <GlassTabs
            key={preferences.theme}
            size="sm"
            aria-label="Date range filter"
            value={rangeFilter}
            onValueChange={(val) => setRangeFilter(val as DateRangeFilter)}
            highlightClassName="bg-white dark:bg-[#2C2A24]"
            className="w-full sm:w-auto [&_[role=radio]]:flex-1 sm:[&_[role=radio]]:flex-none"
            options={[
              { value: 'today', label: 'Today' },
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
              { value: 'all', label: 'All' },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 items-center">
          <GlassSelect
            label={<span className="sr-only">Filter by category</span>}
            value={categoryFilter}
            options={categoryOptions}
            onValueChange={handleCategoryChange}
            className="!w-full !gap-0"
          />

          <GlassSelect
            label={<span className="sr-only">Filter by Mastery Bank</span>}
            value={bankFilter}
            options={bankOptions}
            onValueChange={(val) => setBankFilter(val ?? 'all')}
            className="!w-full !gap-0"
          />

          <GlassSelect
            label={<span className="sr-only">Filter by practice quality</span>}
            value={qualityFilter}
            options={qualityOptions}
            onValueChange={(val) => setQualityFilter((val ?? 'all') as 'all' | SessionQuality)}
            className="!w-full !gap-0"
          />

          <GlassSelect
            label={<span className="sr-only">Filter by tracking mode</span>}
            value={modeFilter}
            options={modeOptions}
            onValueChange={(val) => setModeFilter((val ?? 'all') as 'all' | TrackingMode)}
            className="!w-full !gap-0"
          />
        </div>

        {hasActiveFilters ? (
          <div className="flex justify-end pt-0.5">
            <GlassButton
              size="sm"
              material="tinted"
              className={SECONDARY_GLASS_BTN}
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setBankFilter('all');
                setQualityFilter('all');
                setModeFilter('all');
                setRangeFilter('all');
              }}
            >
              Clear filters
            </GlassButton>
          </div>
        ) : null}
      </StudioCard>

      {/* Grouped Ledger */}
      {groupedByDate.length === 0 ? (
        <StudioCard className="px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
            No matching sessions found
          </p>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            Adjust your filters above or log a new session into one of your Mastery Banks.
          </p>
          <div className="flex justify-center">
            <GlassButton
              size="md"
              material="tinted"
              icon={<Plus />}
              iconPosition="start"
              onClick={() => openManualModal(null)}
              className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
            >
              Log First Entry
            </GlassButton>
          </div>
        </StudioCard>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([dateKey, daySessions]) => {
            const dayTotalSec = daySessions.reduce((sum, s) => sum + s.durationSeconds, 0);
            return (
              <section key={dateKey} aria-label={formatReadableDayHeading(dateKey, todayKey)} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 className="text-xs font-semibold text-[#5F5B53] dark:text-[#A39E93]">
                    <span>{formatReadableDayHeading(dateKey, todayKey)}</span>
                    <span className="font-normal text-[#8E897F] dark:text-[#7F7A70] tabular-nums">
                      {' '}
                      · {daySessions.length} {daySessions.length === 1 ? 'session' : 'sessions'}
                    </span>
                  </h2>
                  <span className="text-xs font-display tabular-nums font-medium text-[#191816] dark:text-[#F2EFE9]">
                    {formatDurationHuman(dayTotalSec)}
                  </span>
                </div>

                <StudioCard className="p-1.5">
                  <ul className="rounded-[22px] overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {daySessions.map((sess) => {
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
                              <p className="text-xs text-[#191816]/80 dark:text-[#F2EFE9]/80 pl-4 leading-snug">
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

                            {sess.note ? (
                              <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4 pt-0.5 leading-relaxed">
                                {sess.note}
                              </p>
                            ) : null}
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
                                onClick={() =>
                                  launchBankInFocus(sess.projectId, undefined, sess.microGoal)
                                }
                                aria-label={`Continue ${bank?.name ?? 'session'}`}
                                title="Continue in Focus Studio"
                                className="!px-0 w-10"
                              >
                                <Play />
                              </GlassButtonGroupItem>
                              <GlassButtonGroupSeparator />
                              <GlassButtonGroupItem
                                onClick={() => openManualModal(sess)}
                                aria-label={`Edit entry for ${bank?.name ?? 'bank'}`}
                                title="Edit entry"
                                className="!px-0 w-10"
                              >
                                <Pencil />
                              </GlassButtonGroupItem>
                              <GlassButtonGroupSeparator />
                              <GlassButtonGroupItem
                                onClick={() => setSessionToDelete(sess)}
                                aria-label={`Delete entry for ${bank?.name ?? 'bank'}`}
                                title="Delete entry"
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
              </section>
            );
          })}
        </div>
      )}

      {filteredSessions.length > visibleCount ? (
        <div className="flex flex-col items-center gap-2 pt-1">
          <GlassButton
            size="md"
            material="tinted"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE * 2)}
            className={SECONDARY_GLASS_BTN}
          >
            Show more sessions
          </GlassButton>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums">
            Showing {visibleSessions.length} of {filteredSessions.length}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        title="Delete this session?"
        description="This entry will be permanently removed from your Mastery Bank history."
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
