import { useMemo, useState } from 'react';
import {
  Search,
  Download,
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
import { downloadCsvFile, serializeSessionsToCsv } from '../lib/csvExport';
import { ConfirmDialog } from './ConfirmDialog';
import { StudioSelect, type StudioSelectOption } from './StudioSelect';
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
    openManualModal,
    deleteSession,
    launchBankInFocus,
    pushToast,
  } = useCadence();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [bankFilter, setBankFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState<'all' | SessionQuality>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TrackingMode>('all');
  const [rangeFilter, setRangeFilter] = useState<DateRangeFilter>('all');
  const [sessionToDelete, setSessionToDelete] = useState<TimeSession | null>(null);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.id, b])), [banks]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const todayKey = toLocalDateKey(Date.now());

  const handleCategoryChange = (nextCategory: string) => {
    setCategoryFilter(nextCategory);
    if (nextCategory !== 'all' && bankFilter !== 'all') {
      const selected = bankMap.get(bankFilter);
      if (selected && selected.categoryId !== nextCategory) {
        setBankFilter('all');
      }
    }
  };

  const categoryOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((c) => ({
        value: c.id,
        label: c.name,
        color: c.color,
      })),
    ],
    [categories],
  );

  const bankOptions = useMemo<StudioSelectOption[]>(() => {
    const filteredBanks =
      categoryFilter === 'all'
        ? banks
        : banks.filter((b) => b.categoryId === categoryFilter);

    const opts: StudioSelectOption[] = [
      {
        value: 'all',
        label: categoryFilter === 'all' ? 'All Mastery Banks' : 'All Banks in Category',
      },
    ];

    if (categoryFilter === 'all') {
      const seen = new Set<string>();
      for (const cat of categories) {
        const catBanks = filteredBanks.filter((b) => b.categoryId === cat.id);
        for (const b of catBanks) {
          seen.add(b.id);
          opts.push({
            value: b.id,
            label: b.name,
            group: cat.name,
            color: b.color,
            meta: b.archived ? 'Archived' : undefined,
          });
        }
      }
      for (const b of filteredBanks) {
        if (!seen.has(b.id)) {
          opts.push({
            value: b.id,
            label: b.name,
            group: 'Uncategorized',
            color: b.color,
            meta: b.archived ? 'Archived' : undefined,
          });
        }
      }
    } else {
      for (const b of filteredBanks) {
        opts.push({
          value: b.id,
          label: b.name,
          color: b.color,
          meta: b.archived ? 'Archived' : undefined,
        });
      }
    }

    return opts;
  }, [banks, categories, categoryFilter]);

  const qualityOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: 'all', label: 'All Quality Tags' },
      { value: 'stretch', label: 'Stretch Work', color: '#15803D' },
      { value: 'passive', label: 'Passive / Maintenance', color: '#B45309' },
    ],
    [],
  );

  const modeOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: 'all', label: 'All Modes' },
      { value: 'starter15', label: '15m Starter' },
      { value: 'stopwatch', label: 'Stopwatch' },
      { value: 'pomodoro', label: 'Pomodoro' },
      { value: 'manual', label: 'Manual' },
    ],
    [],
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

  const groupedByDate = useMemo(() => {
    const map = new Map<string, TimeSession[]>();
    for (const s of filteredSessions) {
      const key = toLocalDateKey(s.startedAt);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredSessions]);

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

  const handleExportCsv = () => {
    if (filteredSessions.length === 0) {
      pushToast('No sessions match the current filters to export.');
      return;
    }
    const csv = serializeSessionsToCsv(filteredSessions, banks, categories);
    downloadCsvFile(csv, `hourbank-time-log-${todayKey}.csv`);
    pushToast(`Exported ${filteredSessions.length} sessions to CSV.`, 'success');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">Time Log</h1>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] tabular-nums">
            <span>{filteredSessions.length} entries</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono font-medium text-[#191816] dark:text-[#F2EFE9]">
              {formatHours(summary.totalMinutes)}
            </span>
            <span> total</span>
            <span aria-hidden="true"> · </span>
            <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">
              {summary.stretchPct}% stretch
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => openManualModal(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Time</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E897F] pointer-events-none" />
            <input
              type="search"
              aria-label="Search time log"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search banks, micro-goals, or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B]"
            />
          </div>

          <div
            role="group"
            aria-label="Date range filter"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E]"
          >
            {(
              [
                ['today', 'Today'],
                ['7d', '7d'],
                ['30d', '30d'],
                ['all', 'All'],
              ] as [DateRangeFilter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRangeFilter(val)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap ${
                  rangeFilter === val
                    ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
          <StudioSelect
            ariaLabel="Filter by category"
            size="sm"
            value={categoryFilter}
            options={categoryOptions}
            onChange={handleCategoryChange}
            activeHighlight={categoryFilter !== 'all'}
            className="w-full sm:w-auto sm:min-w-[148px]"
          />

          <StudioSelect
            ariaLabel="Filter by Mastery Bank"
            size="sm"
            value={bankFilter}
            options={bankOptions}
            onChange={setBankFilter}
            activeHighlight={bankFilter !== 'all'}
            className="w-full sm:w-auto sm:min-w-[168px]"
          />

          <StudioSelect
            ariaLabel="Filter by practice quality"
            size="sm"
            value={qualityFilter}
            options={qualityOptions}
            onChange={(val) => setQualityFilter(val as 'all' | SessionQuality)}
            activeHighlight={qualityFilter !== 'all'}
            className="w-full sm:w-auto sm:min-w-[148px]"
          />

          <StudioSelect
            ariaLabel="Filter by tracking mode"
            size="sm"
            value={modeFilter}
            options={modeOptions}
            onChange={(val) => setModeFilter(val as 'all' | TrackingMode)}
            activeHighlight={modeFilter !== 'all'}
            className="w-full sm:w-auto sm:min-w-[132px]"
          />

          {(searchQuery ||
            categoryFilter !== 'all' ||
            bankFilter !== 'all' ||
            qualityFilter !== 'all' ||
            modeFilter !== 'all' ||
            rangeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setBankFilter('all');
                setQualityFilter('all');
                setModeFilter('all');
                setRangeFilter('all');
              }}
              className="col-span-2 sm:col-span-1 justify-self-start text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Grouped Ledger */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
            No matching sessions found
          </p>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            Adjust your filters above or log a new session into one of your Mastery Banks.
          </p>
          <div>
            <button
              type="button"
              onClick={() => openManualModal(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Entry</span>
            </button>
          </div>
        </div>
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
                  <span className="text-xs font-mono tabular-nums font-medium text-[#191816] dark:text-[#F2EFE9]">
                    {formatDurationHuman(dayTotalSec)}
                  </span>
                </div>

                <ul className="rounded-xl overflow-hidden bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] divide-y divide-[#E6E3DC] dark:divide-[#2D2B26]">
                  {daySessions.map((sess) => {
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
                            <p className="text-xs text-[#191816]/85 dark:text-[#F2EFE9]/85 pl-4 sm:hidden line-clamp-1">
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

                          {sess.note ? (
                            <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] pl-4 pt-0.5 line-clamp-2 sm:line-clamp-1">
                              {sess.note}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 pl-4 sm:pl-0 pt-0.5 sm:pt-0">
                          <span className="font-mono tabular-nums text-sm font-medium text-[#191816] dark:text-[#F2EFE9] sm:mr-2">
                            {formatDurationHuman(sess.durationSeconds)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                launchBankInFocus(sess.projectId, undefined, sess.microGoal)
                              }
                              aria-label={`Continue ${bank?.name ?? 'session'}`}
                              title="Continue in Focus Studio"
                              className="p-2 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#1F5E4B] dark:hover:text-[#34A07B] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openManualModal(sess)}
                              aria-label={`Edit entry for ${bank?.name ?? 'bank'}`}
                              className="p-2 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSessionToDelete(sess)}
                              aria-label={`Delete entry for ${bank?.name ?? 'bank'}`}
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
              </section>
            );
          })}
        </div>
      )}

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
