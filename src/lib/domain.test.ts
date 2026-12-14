import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeManualTimeRange,
  continueStarterAsStopwatch,
  createIdleTimerDraft,
  formatClock,
  formatDurationHuman,
  getElapsedMs,
  getNextPomodoroState,
  getRemainingMs,
  isCountdownComplete,
  pauseTimer,
  startTimer,
} from './timerEngine';
import {
  computeBankMetrics,
  computeBounceBackStats,
  computeMilestoneLedger,
  computeSmallAreaFraming,
  computeSprintSegments,
  computeWeeklyRhythm,
  getNextRoundBankName,
  getRecommendedSprintHours,
} from './masteryEngine';
import {
  sanitizeActiveTimerDraft,
  sanitizeWorkspaceSnapshot,
  validateMasteryBankInput,
  validateSessionInput,
} from './validation';
import { createSeedWorkspace, isSampleOnlyWorkspace } from './seedData';
import { hasPersistedAuthHint } from './authHint';
import { DEFAULT_PREFERENCES, type Category, type MasteryBank, type TimeSession } from '../types/cadence';

test('wall-clock timer tracks accurately across pause/resume without interval ticks', () => {
  const t0 = 1_700_000_000_000;
  let draft = createIdleTimerDraft('stopwatch', 'bank_1', DEFAULT_PREFERENCES);
  draft = startTimer(draft, DEFAULT_PREFERENCES, t0);
  assert.equal(getElapsedMs(draft, t0 + 95_000), 95_000);

  draft = pauseTimer(draft, t0 + 120_000);
  assert.equal(draft.status, 'paused');
  assert.equal(getElapsedMs(draft, t0 + 500_000), 120_000);

  draft = startTimer(draft, DEFAULT_PREFERENCES, t0 + 500_000);
  assert.equal(getElapsedMs(draft, t0 + 560_000), 180_000);
  assert.equal(formatClock(getElapsedMs(draft, t0 + 560_000)), '03:00');
});

test('15m starter and Pomodoro countdowns complete accurately and transition cycles', () => {
  const t0 = 1_700_000_000_000;
  let starter = createIdleTimerDraft('starter15', 'bank_1', DEFAULT_PREFERENCES);
  starter = startTimer(starter, DEFAULT_PREFERENCES, t0);
  assert.equal(getRemainingMs(starter, t0 + 5 * 60_000), 10 * 60_000);
  assert.equal(isCountdownComplete(starter, t0 + 15 * 60_000 - 1), false);
  assert.equal(isCountdownComplete(starter, t0 + 15 * 60_000), true);

  // Pomodoro cycle transitions
  assert.deepEqual(getNextPomodoroState('focus', 1, DEFAULT_PREFERENCES), {
    phase: 'short_break',
    cycleCount: 1,
  });
  assert.deepEqual(getNextPomodoroState('short_break', 1, DEFAULT_PREFERENCES), {
    phase: 'focus',
    cycleCount: 2,
  });
  assert.deepEqual(getNextPomodoroState('focus', 4, DEFAULT_PREFERENCES), {
    phase: 'long_break',
    cycleCount: 4,
  });
  assert.deepEqual(getNextPomodoroState('long_break', 4, DEFAULT_PREFERENCES), {
    phase: 'focus',
    cycleCount: 1,
  });
});

test('Small-Area progress framing counts up below 50% and counts down from 50% onward', () => {
  const belowHalf = computeSmallAreaFraming(14.5 * 60, 100 * 60);
  assert.equal(belowHalf.mode, 'earned');
  assert.equal(belowHalf.fullText, '14.5h banked');
  assert.equal(belowHalf.progressPercent, 15);

  const atHalf = computeSmallAreaFraming(50 * 60, 100 * 60);
  assert.equal(atHalf.mode, 'remaining');
  assert.equal(atHalf.fullText, '50.0h remaining');

  const aboveHalf = computeSmallAreaFraming(61.5 * 60, 100 * 60);
  assert.equal(aboveHalf.mode, 'remaining');
  assert.equal(aboveHalf.fullText, '38.5h remaining');
  assert.equal(aboveHalf.progressPercent, 62);

  const nearlyDone = computeSmallAreaFraming(5999, 6000);
  assert.equal(nearlyDone.mode, 'remaining');
  assert.equal(nearlyDone.progressPercent, 99);
  assert.equal(nearlyDone.fullText, '<0.1h remaining');

  const complete = computeSmallAreaFraming(100 * 60, 100 * 60);
  assert.equal(complete.mode, 'completed');
  assert.equal(complete.progressPercent, 100);
});

test('20-hour sprint segmentation splits a 100h bank into five 20h blocks accurately', () => {
  const sprints = computeSprintSegments(45 * 60, 100 * 60, 20 * 60);
  assert.equal(sprints.length, 5);
  assert.equal(sprints[0].completed, true);
  assert.equal(sprints[1].completed, true);
  assert.equal(sprints[2].completed, false);
  assert.equal(sprints[2].fillRatio, 0.25);
  assert.equal(sprints[3].fillRatio, 0);
  assert.equal(sprints[4].fillRatio, 0);
});

test('Bounce-Back count and recovery speed measure true missed calendar days across pauses', () => {
  const day = (iso: string) => new Date(`${iso}T10:00:00`).getTime();
  const mkSession = (id: string, iso: string): TimeSession => ({
    id,
    projectId: 'bank_1',
    categoryId: 'cat_1',
    mode: 'starter15',
    quality: 'stretch',
    microGoal: '',
    note: '',
    startedAt: day(iso),
    endedAt: day(iso) + 1800_000,
    durationSeconds: 1800,
    createdAtMs: day(iso),
    updatedAtMs: day(iso),
  });

  // Active days: Jan 1, Jan 2 (0 missed), Jan 6 (3 missed -> Bounce-Back), Jan 11 (4 missed -> Bounce-Back)
  const sessions = [
    mkSession('s1', '2026-01-01'),
    mkSession('s2', '2026-01-02'),
    mkSession('s3', '2026-01-06'),
    mkSession('s4', '2026-01-11'),
  ];
  const stats = computeBounceBackStats(sessions, day('2026-01-13'));
  assert.equal(stats.activeDaysCount, 4);
  assert.equal(stats.bounceBackCount, 2);
  assert.equal(stats.pauseCount, 2);
  assert.equal(stats.medianRecoveryDays, 3.5);
  assert.equal(stats.averageRecoveryDays, 3.5);
  assert.equal(stats.daysSinceLastSession, 2);

  // Consecutive daily practice -> zero pauses, null recovery speed
  const dailyStats = computeBounceBackStats(
    [mkSession('d1', '2026-02-01'), mkSession('d2', '2026-02-02'), mkSession('d3', '2026-02-03')],
    day('2026-02-03'),
  );
  assert.equal(dailyStats.activeDaysCount, 3);
  assert.equal(dailyStats.pauseCount, 0);
  assert.equal(dailyStats.bounceBackCount, 0);
  assert.equal(dailyStats.medianRecoveryDays, null);
});

test('Milestone ledger and bank metrics compute stretch ratio, milestones, and ETA', () => {
  const now = new Date('2026-05-15T12:00:00').getTime();
  const bank: MasteryBank = {
    id: 'bank_rust',
    categoryId: 'cat_eng',
    name: 'Rust Systems',
    kind: 'skill',
    color: '#1C5A45',
    targetTotalMinutes: 40 * 60,
    sprintSizeMinutes: 20 * 60,
    nextTinyStep: 'Implement async channel',
    archived: false,
    createdAtMs: now - 20 * 86400_000,
    updatedAtMs: now,
  };

  const sessions: TimeSession[] = [
    {
      id: 's1',
      projectId: 'bank_rust',
      categoryId: 'cat_eng',
      mode: 'stopwatch',
      quality: 'stretch',
      microGoal: 'Ownership exercises',
      note: 'Hard borrow checker drills',
      startedAt: now - 10 * 86400_000,
      endedAt: now - 10 * 86400_000 + 15 * 3600_000,
      durationSeconds: 15 * 3600,
      createdAtMs: now - 10 * 86400_000,
      updatedAtMs: now - 10 * 86400_000,
    },
    {
      id: 's2',
      projectId: 'bank_rust',
      categoryId: 'cat_eng',
      mode: 'pomodoro',
      quality: 'passive',
      microGoal: 'Read docs',
      note: 'Skimmed tokio guide',
      startedAt: now - 3 * 86400_000,
      endedAt: now - 3 * 86400_000 + 5 * 3600_000,
      durationSeconds: 5 * 3600,
      createdAtMs: now - 3 * 86400_000,
      updatedAtMs: now - 3 * 86400_000,
    },
  ];

  const metrics = computeBankMetrics(bank, sessions, now);
  assert.equal(metrics.totalMinutes, 1200);
  assert.equal(metrics.stretchRatioPercent, 75);
  assert.equal(metrics.completedSprints, 1);
  assert.equal(metrics.smallArea.mode, 'remaining');
  assert.ok(metrics.estimatedFinishDate instanceof Date);

  const ledger = computeMilestoneLedger([bank], sessions);
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].milestoneHours, 20);
  assert.equal(ledger[0].sprintNumber, 1);
  assert.equal(ledger[0].isFullBankComplete, false);
});

test('Validation guards reject invalid bank targets and inverted session timestamps', () => {
  assert.ok(
    validateMasteryBankInput({
      name: '',
      categoryId: 'cat_1',
      kind: 'skill',
      color: '#1C5A45',
      targetHours: 100,
      sprintHours: 20,
      nextTinyStep: '',
    }),
  );
  assert.equal(
    validateMasteryBankInput({
      name: 'Piano Improvisation',
      categoryId: 'cat_1',
      kind: 'skill',
      color: '#1C5A45',
      targetHours: 100,
      sprintHours: 20,
      nextTinyStep: 'Practice ii-V-I in F major',
    }),
    null,
  );
  assert.ok(
    validateSessionInput({
      projectId: 'bank_1',
      mode: 'manual',
      quality: 'stretch',
      startedAt: 1_700_000_060_000,
      endedAt: 1_700_000_000_000,
      durationSeconds: 60,
      microGoal: '',
      note: '',
    }),
  );
  assert.equal(formatDurationHuman(5400), '1h 30m');
});

test('15m starter rolls seamlessly into running stopwatch via Keep Going without losing time', () => {
  const t0 = 1_700_000_000_000;
  let starter = createIdleTimerDraft('starter15', 'bank_1', DEFAULT_PREFERENCES);
  starter = startTimer(starter, DEFAULT_PREFERENCES, t0);
  const tFinish = t0 + 15 * 60_000;
  starter = pauseTimer(starter, tFinish);

  const continued = continueStarterAsStopwatch(starter, tFinish + 5_000);
  assert.equal(continued.mode, 'stopwatch');
  assert.equal(continued.status, 'running');
  assert.equal(continued.targetDurationMs, null);
  assert.equal(getElapsedMs(continued, tFinish + 65_000), 16 * 60_000);
});

test('Manual time range wraps midnight-crossing blocks into the next day cleanly', () => {
  const sameDay = computeManualTimeRange('2026-05-10', '09:15', '10:00');
  assert.ok(sameDay);
  assert.equal(sameDay.crossesMidnight, false);
  assert.equal(sameDay.durationMinutes, 45);

  const acrossMidnight = computeManualTimeRange('2026-05-10', '23:30', '00:45');
  assert.ok(acrossMidnight);
  assert.equal(acrossMidnight.crossesMidnight, true);
  assert.equal(acrossMidnight.durationMinutes, 75);
  assert.equal(acrossMidnight.endedAt - acrossMidnight.startedAt, 75 * 60_000);
});

test('Weekly Rhythm tracks active days in current Mon-Sun week with built-in buffer days', () => {
  // 2026-05-14 is Thursday (Mon=May 11 .. Sun=May 17)
  const now = new Date('2026-05-14T15:00:00').getTime();
  const mk = (id: string, iso: string, minutes: number): TimeSession => {
    const start = new Date(`${iso}T10:00:00`).getTime();
    return {
      id,
      projectId: 'bank_1',
      categoryId: 'cat_1',
      mode: 'starter15',
      quality: 'stretch',
      microGoal: '',
      note: '',
      startedAt: start,
      endedAt: start + minutes * 60_000,
      durationSeconds: minutes * 60,
      createdAtMs: start,
      updatedAtMs: start,
    };
  };

  const sessions = [
    mk('prev_week', '2026-05-10', 60), // Sunday of previous week -> excluded
    mk('mon', '2026-05-11', 30),
    mk('mon_2', '2026-05-11', 15), // same day -> still 1 active day
    mk('wed', '2026-05-13', 45),
    mk('thu', '2026-05-14', 20),
  ];

  const rhythm = computeWeeklyRhythm(sessions, now, 4);
  assert.equal(rhythm.days.length, 7);
  assert.equal(rhythm.days[0].label, 'Mon');
  assert.equal(rhythm.activeDaysThisWeek, 3);
  assert.equal(rhythm.targetDays, 4);
  assert.equal(rhythm.bufferDays, 3);
  assert.equal(rhythm.remainingTargetDays, 1);
  assert.equal(rhythm.metTarget, false);
  assert.equal(rhythm.totalMinutesThisWeek, 110);
  assert.equal(rhythm.days[3].isToday, true);
  assert.equal(rhythm.days[4].isFuture, true);
});

test('Next-sprint distance, recommended sprint sizing, and Round 2 naming work cleanly', () => {
  const now = new Date('2026-05-15T12:00:00').getTime();
  const bank: MasteryBank = {
    id: 'bank_outreach',
    categoryId: 'cat_1',
    name: 'Client Outreach',
    kind: 'project',
    color: '#1C5A45',
    targetTotalMinutes: 20 * 60,
    sprintSizeMinutes: 5 * 60,
    nextTinyStep: 'Send 2 personalized emails',
    archived: false,
    createdAtMs: now - 10 * 86400_000,
    updatedAtMs: now,
  };
  const sessions: TimeSession[] = [
    {
      id: 's1',
      projectId: 'bank_outreach',
      categoryId: 'cat_1',
      mode: 'starter15',
      quality: 'stretch',
      microGoal: '',
      note: '',
      startedAt: now - 3 * 86400_000,
      endedAt: now - 3 * 86400_000 + 6.5 * 3600_000,
      durationSeconds: 6.5 * 3600,
      createdAtMs: now - 3 * 86400_000,
      updatedAtMs: now - 3 * 86400_000,
    },
  ];
  const metrics = computeBankMetrics(bank, sessions, now);
  assert.equal(metrics.sprints.length, 4);
  assert.equal(metrics.completedSprints, 1);
  assert.equal(metrics.nextSprintIndex, 2);
  assert.equal(metrics.minutesToNextSprint, 210); // 3.5h left to finish Sprint 2 (10h mark)
  assert.equal(metrics.daysSinceLastWorked, 3);
  assert.ok(metrics.rollingWeeklyHours > 0);

  assert.equal(getRecommendedSprintHours(20), 5);
  assert.equal(getRecommendedSprintHours(30), 5);
  assert.equal(getRecommendedSprintHours(50), 10);
  assert.equal(getRecommendedSprintHours(100), 20);

  assert.equal(getNextRoundBankName('Client Outreach'), 'Client Outreach — Round 2');
  assert.equal(getNextRoundBankName('Client Outreach — Round 2'), 'Client Outreach — Round 3');
});

test('local workspace sanitizer drops malformed records and clamps out-of-range values', () => {
  const sanitized = sanitizeWorkspaceSnapshot({
    categories: [
      { id: 'cat_ok', name: '  Engineering  ', color: 'not-a-color', sortOrder: -5 },
      { id: 'bad id!', name: 'Broken', color: '#1C5A45', sortOrder: 1 },
      { id: 'cat_ok', name: 'Duplicate', color: '#1C5A45', sortOrder: 2 },
      'garbage',
    ],
    banks: [
      {
        id: 'bank_ok',
        categoryId: 'cat_ok',
        name: 'Rust',
        kind: 'skill',
        color: '#3B5284',
        targetTotalMinutes: 999999999,
        sprintSizeMinutes: 999999999,
        nextTinyStep: 'Read chapter 4',
        archived: false,
      },
      { id: 'bank_no_name', categoryId: 'cat_ok', name: '   ' },
    ],
    sessions: [
      {
        id: 'sess_ok',
        projectId: 'bank_ok',
        categoryId: 'cat_ok',
        mode: 'nonsense',
        quality: 'nonsense',
        microGoal: 'Drills',
        note: '',
        startedAt: 1700000000000,
        endedAt: 1699999999000,
        durationSeconds: 999999,
      },
      { id: 'sess_orphan', projectId: 'bank_missing', startedAt: 1700000000000, endedAt: 1700000060000, durationSeconds: 60 },
    ],
  });

  assert.ok(sanitized);
  assert.equal(sanitized.categories.length, 1);
  assert.equal(sanitized.categories[0]?.name, 'Engineering');
  assert.equal(sanitized.categories[0]?.color, '#1C5A45');
  assert.equal(sanitized.categories[0]?.sortOrder, 0);
  assert.equal(sanitized.banks.length, 1);
  assert.equal(sanitized.banks[0]?.targetTotalMinutes, 600000);
  assert.ok((sanitized.banks[0]?.sprintSizeMinutes ?? Infinity) <= 60000);
  assert.equal(sanitized.sessions.length, 1);
  assert.equal(sanitized.sessions[0]?.mode, 'stopwatch');
  assert.equal(sanitized.sessions[0]?.quality, 'stretch');
  assert.equal(sanitized.sessions[0]?.durationSeconds, 86400);
  assert.ok((sanitized.sessions[0]?.endedAt ?? 0) >= (sanitized.sessions[0]?.startedAt ?? 0));
  assert.equal(sanitizeWorkspaceSnapshot(null), null);
  assert.equal(sanitizeWorkspaceSnapshot({ categories: [] }), null);
  assert.deepEqual(sanitizeWorkspaceSnapshot({ categories: [], banks: [], sessions: [] }), {
    categories: [],
    banks: [],
    sessions: [],
  });
});

test('active timer draft sanitizer parks a running timer with no segment start', () => {
  const parked = sanitizeActiveTimerDraft({
    status: 'running',
    mode: 'pomodoro',
    phase: 'bogus',
    cycleCount: 500,
    projectId: 'bank_1',
    microGoal: 'Focus',
    segmentStartedAt: null,
    accumulatedMs: -100,
    targetDurationMs: 1500000,
    sessionOriginStartedAt: null,
  });
  assert.ok(parked);
  assert.equal(parked.status, 'paused');
  assert.equal(parked.phase, 'focus');
  assert.equal(parked.cycleCount, 99);
  assert.equal(parked.accumulatedMs, 0);
  assert.equal(sanitizeActiveTimerDraft({ status: 'running', mode: 'bogus' }), null);
  assert.equal(sanitizeActiveTimerDraft('nope'), null);
});

test('sample-only workspace detection ignores untouched seed data but catches edits', () => {
  const seed = createSeedWorkspace(1700000000000);
  assert.equal(isSampleOnlyWorkspace(seed), true);
  assert.equal(
    isSampleOnlyWorkspace({ ...seed, sessions: seed.sessions.slice(0, 3) }),
    true,
  );
  assert.equal(
    isSampleOnlyWorkspace({
      ...seed,
      banks: seed.banks.map((bank, index) =>
        index === 0 ? { ...bank, name: 'My Real Bank' } : bank,
      ),
    }),
    false,
  );
  assert.equal(
    isSampleOnlyWorkspace({
      ...seed,
      sessions: [
        ...seed.sessions,
        {
          id: 'sess_mine',
          projectId: seed.banks[0]?.id ?? 'bank_rust_systems',
          categoryId: 'cat_skills',
          mode: 'manual',
          quality: 'stretch',
          microGoal: 'Mine',
          note: '',
          startedAt: 1700000000000,
          endedAt: 1700003600000,
          durationSeconds: 3600,
          createdAtMs: 1700003600000,
          updatedAtMs: 1700003600000,
        },
      ],
    }),
    false,
  );
});


test('persisted auth hint gates lazy Firebase loading', () => {
  const fakeStorage = (keys: string[]) => ({
    length: keys.length,
    key: (i: number) => keys[i] ?? null,
  });
  // Pure guest: no Firebase keys -> SDK never loads.
  assert.equal(hasPersistedAuthHint(fakeStorage(['cadence_guest_workspace_v1']), fakeStorage([])), false);
  assert.equal(hasPersistedAuthHint(null, null), false);
  // Returning signed-in user.
  assert.equal(
    hasPersistedAuthHint(fakeStorage(['firebase:authUser:api-key:[DEFAULT]']), fakeStorage([])),
    true,
  );
  // Pending redirect sign-in recovery.
  assert.equal(
    hasPersistedAuthHint(fakeStorage([]), fakeStorage(['firebase:pendingRedirect:api-key'])),
    true,
  );
  // Unrelated firebase keys (e.g. installations) do not force a load.
  assert.equal(
    hasPersistedAuthHint(fakeStorage(['firebase:installations:api-key']), fakeStorage([])),
    false,
  );
});

import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  backupFilename,
  createBackup,
  parseBackupText,
  planBackupImport,
  serializeBackup,
} from './backup';
import { computeMissingWorkspaceRecords } from './validation';

test('backup export is versioned, deterministic, and round-trips through import parsing', () => {
  const seed = createSeedWorkspace(1700000000000);
  const backup = createBackup(seed, DEFAULT_PREFERENCES, {
    keepScreenAwake: true,
    notificationsEnabled: false,
  }, new Date('2026-12-14T10:00:00'));
  assert.equal(backup.format, BACKUP_FORMAT);
  assert.equal(backup.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(backupFilename(new Date(2026, 11, 14)), 'hourbank-backup-2026-12-14.json');
  const text = serializeBackup(backup);
  assert.ok(!/token|password|apiKey/i.test(text));
  const parsed = parseBackupText(text);
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.backup.counts, { categories: 3, banks: 3, sessions: 19 });
  assert.equal(parsed.backup.exportedAt, backup.exportedAt);
  assert.deepEqual(parsed.backup.preferences, DEFAULT_PREFERENCES);
  // Deterministic: same input, same bytes.
  assert.equal(serializeBackup(createBackup(seed, DEFAULT_PREFERENCES, {
    keepScreenAwake: true,
    notificationsEnabled: false,
  }, new Date('2026-12-14T10:00:00'))), text);
});

test('backup parser rejects malformed, foreign, newer, and orphaned files whole', () => {
  assert.equal(parseBackupText('not json').ok, false);
  assert.equal(parseBackupText('{"format":"other-app","workspace":{}}').ok, false);
  const newer = parseBackupText(JSON.stringify({
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION + 1,
    workspace: { categories: [], banks: [], sessions: [] },
  }));
  assert.equal(newer.ok, false);
  if (!newer.ok) assert.match(newer.error, /newer format/);

  const seed = createSeedWorkspace(1700000000000);
  const orphan = parseBackupText(JSON.stringify({
    categories: seed.categories,
    banks: seed.banks,
    sessions: [
      ...seed.sessions,
      { ...seed.sessions[0], id: 'sess_orphan', projectId: 'bank_missing' },
    ],
  }));
  assert.equal(orphan.ok, false);
  if (!orphan.ok) assert.match(orphan.error, /could not be validated/);

  const duplicate = parseBackupText(JSON.stringify({
    categories: seed.categories,
    banks: [...seed.banks, seed.banks[0]],
    sessions: seed.sessions,
  }));
  assert.equal(duplicate.ok, false);

  const orphanBank = parseBackupText(JSON.stringify({
    categories: [],
    banks: seed.banks,
    sessions: [],
  }));
  assert.equal(orphanBank.ok, false);
  if (!orphanBank.ok) assert.match(orphanBank.error, /category that is not in the file/);

  // Tolerant: a raw older workspace shape still parses.
  const raw = parseBackupText(JSON.stringify(seed));
  assert.ok(raw.ok);
  assert.equal(raw.backup.schemaVersion, null);
});

test('backup merge adds only missing records and never overwrites existing ones', () => {
  const seed = createSeedWorkspace(1700000000000);
  const editedCurrent = {
    ...seed,
    banks: seed.banks.map((bank, index) =>
      index === 0 ? { ...bank, name: 'Renamed Locally', updatedAtMs: bank.updatedAtMs + 999999 } : bank,
    ),
  };
  const incoming = {
    categories: [...seed.categories, { id: 'cat_new', name: 'New', color: '#3B5284', sortOrder: 3, createdAtMs: 1700000000000, updatedAtMs: 1700000000000 }],
    banks: [
      ...seed.banks,
      {
        id: 'bank_new', categoryId: 'cat_new', name: 'New Bank', kind: 'skill' as const,
        color: '#3B5284', targetTotalMinutes: 1200, sprintSizeMinutes: 300,
        nextTinyStep: 'Start', archived: false,
        createdAtMs: 1700000000000, updatedAtMs: 1700000000000,
      },
    ],
    sessions: [
      ...seed.sessions,
      {
        id: 'sess_new', projectId: 'bank_new', categoryId: 'cat_wrong', mode: 'manual' as const,
        quality: 'stretch' as const, microGoal: '', note: '',
        startedAt: 1700000000000, endedAt: 1700003600000, durationSeconds: 3600,
        createdAtMs: 1700003600000, updatedAtMs: 1700003600000,
      },
    ],
  };
  const plan = planBackupImport(editedCurrent, incoming, 'merge');
  assert.deepEqual(
    { c: plan.added.categories.length, b: plan.added.banks.length, s: plan.added.sessions.length },
    { c: 1, b: 1, s: 1 },
  );
  assert.equal(plan.skipped.banks, 3);
  // Existing (newer, renamed) record wins over the backup copy.
  assert.equal(plan.finalWorkspace.banks.find((b) => b.id === seed.banks[0]?.id)?.name, 'Renamed Locally');
  // Imported session category is normalized to its bank's category.
  assert.equal(plan.finalWorkspace.sessions.find((s) => s.id === 'sess_new')?.categoryId, 'cat_new');
  assert.deepEqual(plan.removed, { categories: 0, banks: 0, sessions: 0 });

  const replace = planBackupImport(editedCurrent, seed, 'replace');
  assert.deepEqual(replace.finalWorkspace.banks.map((b) => b.id).sort(), seed.banks.map((b) => b.id).sort());
  assert.equal(replace.removed.banks, 0);

  const replaceEmpty = planBackupImport(seed, { categories: [], banks: [], sessions: [] }, 'replace');
  assert.deepEqual(replaceEmpty.removed, { categories: 3, banks: 3, sessions: 19 });
});

test('resumable import computes exactly the records still missing from the target', () => {
  const seed = createSeedWorkspace(1700000000000);
  // Simulate a partial import: categories + banks arrived, sessions did not.
  const partialCloud = { categories: seed.categories, banks: seed.banks, sessions: [] };
  const missing = computeMissingWorkspaceRecords(seed, partialCloud);
  assert.equal(missing.categories.length, 0);
  assert.equal(missing.banks.length, 0);
  assert.equal(missing.sessions.length, 19);
  assert.equal(missing.total, 19);
  // Retry after completion: nothing left, so no duplicates can be written.
  assert.equal(computeMissingWorkspaceRecords(seed, seed).total, 0);
  // Empty cloud: everything is missing.
  assert.equal(
    computeMissingWorkspaceRecords(seed, { categories: [], banks: [], sessions: [] }).total,
    25,
  );
});
