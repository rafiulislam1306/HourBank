// Firestore security-rules tests: the "Dirty Dozen" from security_spec.md
// plus positive controls. Runs against the Firestore emulator only —
// never against a real project. See README.md in this folder.
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';

const PROJECT_ID = 'hourbank-rules-test';
let testEnv;

const category = (uid, overrides = {}) => ({
  id: 'cat-1',
  ownerId: uid,
  name: 'Engineering',
  color: '#1C5A45',
  sortOrder: 0,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const bank = (uid, overrides = {}) => ({
  id: 'bank-1',
  ownerId: uid,
  categoryId: 'cat-1',
  name: 'Rust',
  kind: 'skill',
  color: '#1C5A45',
  targetTotalMinutes: 6000,
  sprintSizeMinutes: 1200,
  nextTinyStep: 'Write one test',
  archived: false,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const session = (uid, overrides = {}) => {
  const startedAt = Date.now() - 900_000;
  return {
    id: 'sess-1',
    ownerId: uid,
    projectId: 'bank-1',
    categoryId: 'cat-1',
    mode: 'starter15',
    quality: 'stretch',
    microGoal: 'One test',
    note: '',
    startedAt,
    endedAt: startedAt + 900_000,
    durationSeconds: 900,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
};

const verified = (uid) =>
  testEnv.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true }).firestore();
const unverified = (uid) =>
  testEnv.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: false }).firestore();

async function seedUserA() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const ts = Timestamp.now();
    await setDoc(doc(db, 'users/userA/categories/cat-1'), {
      ...category('userA'),
      createdAt: ts,
      updatedAt: ts,
    });
    await setDoc(doc(db, 'users/userA/projects/bank-1'), {
      ...bank('userA'),
      createdAt: ts,
      updatedAt: ts,
    });
    await setDoc(doc(db, 'users/userA/sessions/sess-1'), {
      ...session('userA'),
      createdAt: ts,
      updatedAt: ts,
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedUserA();
});

describe('positive controls', () => {
  test('owner can read own session and create a valid category/bank/session chain', async () => {
    const db = verified('userB');
    await assertSucceeds(setDoc(doc(db, 'users/userB/categories/cat-1'), category('userB')));
    await assertSucceeds(setDoc(doc(db, 'users/userB/projects/bank-1'), bank('userB')));
    await assertSucceeds(setDoc(doc(db, 'users/userB/sessions/sess-1'), session('userB')));
    const snap = await assertSucceeds(getDoc(doc(verified('userA'), 'users/userA/sessions/sess-1')));
    assert.equal(snap.exists(), true);
  });
});

describe('Dirty Dozen (all must be PERMISSION_DENIED)', () => {
  test('1. cross-user read', async () => {
    await assertFails(getDoc(doc(verified('userB'), 'users/userA/sessions/sess-1')));
  });

  test('2. identity spoofing on create', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/categories/cat-2'), {
        ...category('userB'),
        id: 'cat-2',
      }),
    );
  });

  test('3. unverified email write', async () => {
    await assertFails(
      setDoc(doc(unverified('userC'), 'users/userC/categories/cat-1'), category('userC')),
    );
  });

  test('4. shadow field injection', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/projects/bank-2'), {
        ...bank('userA'),
        id: 'bank-2',
        isAdmin: true,
      }),
    );
  });

  test('5. orphaned project (missing category)', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/projects/bank-2'), {
        ...bank('userA'),
        id: 'bank-2',
        categoryId: 'missing-cat',
      }),
    );
  });

  test('6. orphaned session (missing project)', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/sessions/sess-2'), {
        ...session('userA'),
        id: 'sess-2',
        projectId: 'missing-proj',
      }),
    );
  });

  test('7. immutable field tampering on update', async () => {
    await assertFails(
      updateDoc(doc(verified('userA'), 'users/userA/sessions/sess-1'), {
        ownerId: 'userB',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  test('8. oversized note', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/sessions/sess-2'), {
        ...session('userA'),
        id: 'sess-2',
        note: 'x'.repeat(5000),
      }),
    );
  });

  test('9. invalid quality enum', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/sessions/sess-2'), {
        ...session('userA'),
        id: 'sess-2',
        quality: 'junk',
      }),
    );
  });

  test('10. inverted timestamps / zero duration', async () => {
    const s = session('userA');
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/sessions/sess-2'), {
        ...s,
        id: 'sess-2',
        endedAt: s.startedAt - 1000,
        durationSeconds: 0,
      }),
    );
  });

  test('11. ID poisoning', async () => {
    const badId = `${'a'.repeat(300)}!`;
    await assertFails(
      setDoc(doc(verified('userA'), `users/userA/categories/${badId}`), {
        ...category('userA'),
        id: badId,
      }),
    );
  });

  test('12. client-spoofed timestamp', async () => {
    await assertFails(
      setDoc(doc(verified('userA'), 'users/userA/categories/cat-2'), {
        ...category('userA'),
        id: 'cat-2',
        createdAt: Timestamp.fromMillis(Date.now() - 7 * 24 * 60 * 60 * 1000),
      }),
    );
  });
});
