import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { computeNextMove } from './coaching';
import type { MasteryBank, TimeSession } from '../types/cadence';

const DAY = 24 * 60 * 60 * 1000;
// Fixed "now": Wednesday 2026-12-16 12:00 local.
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime();
const OPTS = { weeklyTargetDays: 4, starterMinutes: 15 };

function bank(partial: Partial<MasteryBank>): MasteryBank {
  return {
    id: 'bank-1',
    categoryId: 'cat-1',
    name: 'Rust',
    kind: 'skill',
    color: '#1C5A45',
    targetTotalMinutes: 6000,
    sprintSizeMinutes: 1200,
    nextTinyStep: 'Write one test',
    archived: false,
    createdAtMs: NOW - 90 * DAY,
    updatedAtMs: NOW - DAY,
    ...partial,
  };
}

function session(partial: Partial<TimeSession>): TimeSession {
  const startedAt = partial.startedAt ?? NOW - DAY;
  const durationSeconds = partial.durationSeconds ?? 1800;
  return {
    id: `sess-${startedAt}-${durationSeconds}`,
    projectId: 'bank-1',
    categoryId: 'cat-1',
    mode: 'starter15',
    quality: 'stretch',
    microGoal: '',
    note: '',
    startedAt,
    endedAt: startedAt + durationSeconds * 1000,
    durationSeconds,
    createdAtMs: startedAt,
    updatedAtMs: startedAt,
    ...partial,
  };
}

describe('computeNextMove', () => {
  test('returns null with no active banks', () => {
    assert.equal(computeNextMove([], [], NOW, OPTS), null);
    assert.equal(computeNextMove([bank({ archived: true })], [], NOW, OPTS), null);
  });

  test('first-step for a never-started bank, carrying its tiny step', () => {
    const move = computeNextMove([bank({})], [], NOW, OPTS);
    assert.equal(move?.kind, 'first-step');
    assert.equal(move?.microGoal, 'Write one test');
  });

  test('comeback after a gap picks the most recently worked bank', () => {
    const banks = [bank({}), bank({ id: 'bank-2', name: 'Japanese' })];
    const sessions = [
      session({ projectId: 'bank-1', startedAt: NOW - 10 * DAY }),
      session({ projectId: 'bank-2', startedAt: NOW - 4 * DAY }),
    ];
    const move = computeNextMove(banks, sessions, NOW, OPTS);
    assert.equal(move?.kind, 'comeback');
    assert.equal(move?.bankId, 'bank-2');
    assert.ok(move?.reason.includes('zero catch-up owed'));
  });

  test('close-to-sprint beats neglected and weekly gap', () => {
    // 19.75h banked of a 20h sprint: 15 minutes from Sprint 1.
    const sessions = [
      session({ startedAt: NOW - DAY, durationSeconds: 19.75 * 3600 }),
    ];
    const move = computeNextMove([bank({})], sessions, NOW, OPTS);
    assert.equal(move?.kind, 'close-sprint');
    assert.ok(move?.headline.includes('Sprint 1'));
  });

  test('neglected bank after a week, when worked yesterday elsewhere', () => {
    const banks = [bank({}), bank({ id: 'bank-2', name: 'Japanese' })];
    const sessions = [
      session({ projectId: 'bank-1', startedAt: NOW - 9 * DAY }),
      session({ projectId: 'bank-2', startedAt: NOW - DAY }),
      // keep bank-2 far from a sprint boundary and rhythm already met-ish
      session({ projectId: 'bank-2', startedAt: NOW - 2 * DAY }),
      session({ projectId: 'bank-2', startedAt: NOW - 3 * DAY }),
    ];
    const move = computeNextMove(banks, sessions, NOW, OPTS);
    assert.equal(move?.kind, 'neglected');
    assert.equal(move?.bankId, 'bank-1');
  });

  test('rest is a valid answer: banked today and rhythm met -> null', () => {
    const sessions = [0, 1, 2, 3].map((d) =>
      session({ startedAt: NOW - d * DAY, durationSeconds: 900 }),
    );
    assert.equal(computeNextMove([bank({})], sessions, NOW, OPTS), null);
  });

  test('never suggests a completed bank', () => {
    const sessions = [session({ startedAt: NOW - 5 * DAY, durationSeconds: 100 * 3600 })];
    assert.equal(computeNextMove([bank({})], sessions, NOW, OPTS), null);
  });

  test('language is guilt-free', () => {
    const scenarios = [
      computeNextMove([bank({})], [], NOW, OPTS),
      computeNextMove([bank({})], [session({ startedAt: NOW - 6 * DAY })], NOW, OPTS),
      computeNextMove(
        [bank({})],
        [session({ startedAt: NOW - DAY, durationSeconds: 19.9 * 3600 })],
        NOW,
        OPTS,
      ),
    ];
    for (const move of scenarios) {
      const text = `${move?.headline} ${move?.reason}`.toLowerCase();
      for (const banned of ['streak', 'overdue', 'behind', 'debt', 'failed', 'lazy', 'should have']) {
        assert.ok(!text.includes(banned), banned);
      }
    }
  });
});
