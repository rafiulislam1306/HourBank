import type { Category, MasteryBank, TimeSession } from '../types/cadence';

export interface WorkspaceSnapshot {
  categories: Category[];
  banks: MasteryBank[];
  sessions: TimeSession[];
}

export function createSeedWorkspace(nowMs: number = Date.now()): WorkspaceSnapshot {
  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;
  const minMs = 60 * 1000;

  const atDayOffset = (daysAgo: number, hourOfDay: number, minuteOfDay = 0): number => {
    const d = new Date(nowMs - daysAgo * dayMs);
    d.setHours(hourOfDay, minuteOfDay, 0, 0);
    return d.getTime();
  };

  const categories: Category[] = [
    {
      id: 'cat_engineering',
      name: 'Engineering',
      color: '#1F5E4B',
      sortOrder: 0,
      createdAtMs: nowMs - 45 * dayMs,
      updatedAtMs: nowMs - 45 * dayMs,
    },
    {
      id: 'cat_skills',
      name: 'Skill Practice',
      color: '#3B5284',
      sortOrder: 1,
      createdAtMs: nowMs - 45 * dayMs,
      updatedAtMs: nowMs - 45 * dayMs,
    },
    {
      id: 'cat_creative',
      name: 'Creative Studio',
      color: '#A6722E',
      sortOrder: 2,
      createdAtMs: nowMs - 40 * dayMs,
      updatedAtMs: nowMs - 40 * dayMs,
    },
  ];

  const banks: MasteryBank[] = [
    {
      id: 'bank_rust_systems',
      categoryId: 'cat_skills',
      name: 'Rust Systems Architecture',
      kind: 'skill',
      color: '#1F5E4B',
      targetTotalMinutes: 100 * 60, // 100h bank -> >=50% banked to show Small-Area countdown ("38.5h remaining")
      sprintSizeMinutes: 20 * 60,
      nextTinyStep: 'Write non-blocking ring buffer unit test in src/channel.rs',
      archived: false,
      createdAtMs: nowMs - 42 * dayMs,
      updatedAtMs: nowMs - 1 * dayMs,
    },
    {
      id: 'bank_cadence_build',
      categoryId: 'cat_engineering',
      name: 'Distributed Task Engine',
      kind: 'project',
      color: '#3B5284',
      targetTotalMinutes: 50 * 60, // 50h bank -> <50% banked to show Small-Area count-up ("14.5h banked")
      sprintSizeMinutes: 20 * 60,
      nextTinyStep: 'Add exponential backoff retry queue for failed worker jobs',
      archived: false,
      createdAtMs: nowMs - 30 * dayMs,
      updatedAtMs: nowMs - 2 * hourMs,
    },
    {
      id: 'bank_japanese_n3',
      categoryId: 'cat_skills',
      name: 'Japanese N3 Reading',
      kind: 'skill',
      color: '#A6722E',
      targetTotalMinutes: 20 * 60, // 20h starter bank broken into four 5h sprints
      sprintSizeMinutes: 5 * 60,
      nextTinyStep: 'Read 2 short news essays without furigana and mine 5 sentences',
      archived: false,
      createdAtMs: nowMs - 20 * dayMs,
      updatedAtMs: nowMs - 3 * dayMs,
    },
  ];

  const mkSess = (
    id: string,
    projectId: string,
    categoryId: string,
    daysAgo: number,
    startHour: number,
    durationMin: number,
    mode: TimeSession['mode'],
    quality: TimeSession['quality'],
    microGoal: string,
    note: string,
  ): TimeSession => {
    const startedAt = atDayOffset(daysAgo, startHour, 15);
    const durationSeconds = Math.round(durationMin * 60);
    const endedAt = startedAt + durationSeconds * 1000;
    return {
      id,
      projectId,
      categoryId,
      mode,
      quality,
      microGoal,
      note,
      startedAt,
      endedAt,
      durationSeconds,
      createdAtMs: endedAt,
      updatedAtMs: endedAt,
    };
  };

  // Deliberately spaced across days with natural gaps (3-5 days) so Bounce-Backs,
  // Recovery Speed, Small-Area 50% flip, and 20h Milestone Ledger are all authentic.
  const sessions: TimeSession[] = [
    // Historical Rust foundation blocks pushing total to 61.5h (3,690 min) -> 38.5h remaining!
    mkSess('sess_01', 'bank_rust_systems', 'cat_skills', 38, 9, 600, 'manual', 'stretch', 'Memory ownership & lifetimes', 'Completed Rustonomicon chapter drills and custom Vec'),
    mkSess('sess_02', 'bank_rust_systems', 'cat_skills', 34, 10, 660, 'manual', 'stretch', 'Traits & zero-cost abstractions', 'Built generic iterator combinators from scratch'),
    mkSess('sess_03', 'bank_rust_systems', 'cat_skills', 29, 9, 600, 'manual', 'stretch', 'Concurrency & Send/Sync', 'Implemented lock-free counter and benchmarked contention'),
    mkSess('sess_04', 'bank_rust_systems', 'cat_skills', 24, 14, 480, 'manual', 'passive', 'Async runtime internals', 'Read Tokio scheduler architecture notes and diagrams'),
    mkSess('sess_05', 'bank_rust_systems', 'cat_skills', 19, 9, 630, 'manual', 'stretch', 'Custom Future polling', 'Wrote minimal single-threaded executor'),
    mkSess('sess_06', 'bank_rust_systems', 'cat_skills', 14, 10, 480, 'stopwatch', 'stretch', 'TCP frame parser', 'Zero-copy byte slicing parser with fuzz tests'),
    mkSess('sess_07', 'bank_rust_systems', 'cat_skills', 9, 16, 150, 'pomodoro', 'stretch', 'Error taxonomy cleanup', 'Refactored thiserror enums and backtrace propagation'),
    mkSess('sess_08', 'bank_rust_systems', 'cat_skills', 4, 10, 90, 'stopwatch', 'stretch', 'Benchmark ring buffer', 'Measured throughput under 4-thread producer load'),

    // Distributed Task Engine totaling 14.5h (870 min) -> below 50%, counts UP ("14.5h banked")
    mkSess('sess_09', 'bank_cadence_build', 'cat_engineering', 22, 11, 240, 'stopwatch', 'stretch', 'Worker heartbeat protocol', 'Designed lease renewal and dead-letter handoff'),
    mkSess('sess_10', 'bank_cadence_build', 'cat_engineering', 15, 13, 210, 'pomodoro', 'stretch', 'SQLite WAL queue prototype', 'Implemented atomic claim query with busy timeout'),
    mkSess('sess_11', 'bank_cadence_build', 'cat_engineering', 10, 9, 180, 'manual', 'passive', 'Review observability patterns', 'Sketched metrics schema and failure modes'),
    mkSess('sess_12', 'bank_cadence_build', 'cat_engineering', 5, 15, 150, 'stopwatch', 'stretch', 'Graceful shutdown hooks', 'Drained in-flight jobs on SIGTERM cleanly'),
    mkSess('sess_13', 'bank_cadence_build', 'cat_engineering', 1, 10, 60, 'pomodoro', 'stretch', 'Idempotency key middleware', 'Prevented duplicate execution on client retry'),
    mkSess('sess_14', 'bank_cadence_build', 'cat_engineering', 0, 9, 30, 'starter15', 'stretch', 'Kick off retry queue stub', 'Started 15m starter, kept momentum into full 30m'),

    // Japanese N3 Reading totaling 6.5h (390 min) -> below 50%, counts UP ("6.5h banked")
    mkSess('sess_15', 'bank_japanese_n3', 'cat_skills', 18, 19, 120, 'pomodoro', 'stretch', 'Grammar drills (~わけだ / ~ばかり)', 'Wrote 12 original example sentences from memory'),
    mkSess('sess_16', 'bank_japanese_n3', 'cat_skills', 12, 20, 90, 'manual', 'passive', 'Podcast shadowing commute', 'Listened to slow Japanese conversation episode'),
    mkSess('sess_17', 'bank_japanese_n3', 'cat_skills', 6, 19, 120, 'pomodoro', 'stretch', 'Short story reading without lookup', 'Read 4 pages and summarized paragraphs in Japanese'),
    mkSess('sess_18', 'bank_japanese_n3', 'cat_skills', 2, 20, 45, 'starter15', 'stretch', 'Kanji recall sprint', 'Reviewed 40 N3 compounds and wrote tricky ones'),
    mkSess('sess_19', 'bank_japanese_n3', 'cat_skills', 0, 8, 15, 'starter15', 'passive', 'Morning article skim', 'Quick warm-up reading over coffee'),
  ].map((s) => {
    // Ensure today's sessions never lie in the future if local time is early morning
    if (s.endedAt > nowMs) {
      const shift = s.endedAt - (nowMs - 10 * minMs);
      return {
        ...s,
        startedAt: s.startedAt - shift,
        endedAt: s.endedAt - shift,
        createdAtMs: s.endedAt - shift,
        updatedAtMs: s.endedAt - shift,
      };
    }
    return s;
  });

  return { categories, banks, sessions };
}

/**
 * True when a guest workspace still contains only the untouched sample data
 * (records may have been deleted, but nothing was added or edited). Used to
 * avoid prompting a first-time signed-in user to "import" sample banks they
 * never created into their cloud account.
 */
export function isSampleOnlyWorkspace(snapshot: WorkspaceSnapshot): boolean {
  const seed = createSeedWorkspace(0);
  const seedCategories = new Map(seed.categories.map((c) => [c.id, c]));
  const seedBanks = new Map(seed.banks.map((b) => [b.id, b]));
  const seedSessions = new Map(seed.sessions.map((s) => [s.id, s]));

  const categoriesUntouched = snapshot.categories.every((cat) => {
    const sample = seedCategories.get(cat.id);
    return sample !== undefined && sample.name === cat.name && sample.color === cat.color;
  });
  const banksUntouched = snapshot.banks.every((bank) => {
    const sample = seedBanks.get(bank.id);
    return (
      sample !== undefined &&
      sample.categoryId === bank.categoryId &&
      sample.name === bank.name &&
      sample.kind === bank.kind &&
      sample.color === bank.color &&
      sample.targetTotalMinutes === bank.targetTotalMinutes &&
      sample.sprintSizeMinutes === bank.sprintSizeMinutes &&
      sample.nextTinyStep === bank.nextTinyStep &&
      sample.archived === bank.archived
    );
  });
  const sessionsUntouched = snapshot.sessions.every((session) => {
    const sample = seedSessions.get(session.id);
    return (
      sample !== undefined &&
      sample.projectId === session.projectId &&
      sample.categoryId === session.categoryId &&
      sample.mode === session.mode &&
      sample.quality === session.quality &&
      sample.microGoal === session.microGoal &&
      sample.note === session.note &&
      sample.durationSeconds === session.durationSeconds
    );
  });

  return categoriesUntouched && banksUntouched && sessionsUntouched;
}
