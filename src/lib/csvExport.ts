import type { Category, MasteryBank, TimeSession } from '../types/cadence';
import { toLocalDateKey } from './masteryEngine';

function escapeCsvCell(raw: string | number): string {
  let str = String(raw ?? '');
  // Prevent CSV formula injection in spreadsheet tools
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatIsoTime(epochMs: number): string {
  const d = new Date(epochMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function serializeSessionsToCsv(
  sessions: TimeSession[],
  banks: MasteryBank[],
  categories: Category[],
): string {
  const bankMap = new Map(banks.map((b) => [b.id, b]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const headers = [
    'Date',
    'Start',
    'End',
    'Duration (min)',
    'Hours',
    'Category',
    'Mastery Bank',
    'Kind',
    'Mode',
    'Quality',
    'Micro-Goal',
    'Note',
  ];

  const rows = sessions.map((s) => {
    const bank = bankMap.get(s.projectId);
    const cat = catMap.get(bank?.categoryId ?? s.categoryId);
    const durationMin = Math.round((s.durationSeconds / 60) * 100) / 100;
    const hours = Math.round((s.durationSeconds / 3600) * 1000) / 1000;
    const modeLabel =
      s.mode === 'starter15'
        ? '15m Starter'
        : s.mode === 'pomodoro'
          ? 'Pomodoro'
          : s.mode === 'stopwatch'
            ? 'Stopwatch'
            : 'Manual';
    const qualityLabel = s.quality === 'stretch' ? 'Stretch Work' : 'Passive / Maintenance';

    return [
      toLocalDateKey(s.startedAt),
      formatIsoTime(s.startedAt),
      formatIsoTime(s.endedAt),
      durationMin,
      hours,
      cat?.name ?? 'Uncategorized',
      bank?.name ?? 'Deleted Bank',
      bank?.kind ?? 'project',
      modeLabel,
      qualityLabel,
      s.microGoal ?? '',
      s.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
