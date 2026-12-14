/**
 * Lazily-loaded Firebase cloud layer.
 *
 * This module is the ONLY place that imports the Firebase SDK, and it is
 * loaded via dynamic import() — guests who never sign in never download or
 * parse the ~645 kB Firebase chunk. It loads when:
 *   - a persisted auth hint suggests a returning signed-in user, or
 *   - the user taps "Sign in with Google".
 */
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { LIMITS, sanitizeText } from './validation';
import type { WorkspaceSnapshot } from './seedData';
import type {
  BankKind,
  Category,
  MasteryBank,
  SessionQuality,
  TimeSession,
  TrackingMode,
  UserPreferences,
} from '../types/cadence';

export interface CloudUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
}

function toCloudUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): { db: Firestore; offlinePersistenceEnabled: boolean } {
  try {
    const instance = initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId,
    );
    return { db: instance, offlinePersistenceEnabled: true };
  } catch {
    return {
      db: getFirestore(app, firebaseConfig.firestoreDatabaseId),
      offlinePersistenceEnabled: false,
    };
  }
}

const firestoreSetup = createFirestoreInstance();
const db = firestoreSetup.db;
export const isFirestoreOfflinePersistenceEnabled = firestoreSetup.offlinePersistenceEnabled;
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export interface AuthWatchHandlers {
  onUser: (user: CloudUser | null) => void;
  onRedirectSignedIn: () => void;
  onRedirectError: (error: unknown) => void;
}

/** Start listening to auth state, recovering any pending redirect sign-in. */
export function watchAuth(handlers: AuthWatchHandlers): () => void {
  void getRedirectResult(auth)
    .then((result) => {
      if (result?.user) handlers.onRedirectSignedIn();
    })
    .catch((error) => handlers.onRedirectError(error));
  return onAuthStateChanged(auth, (firebaseUser) => {
    handlers.onUser(toCloudUser(firebaseUser));
  });
}

/**
 * Popup sign-in with redirect fallback for popup-blocked environments.
 * Resolves 'signed-in' or 'redirecting'; throws the original error otherwise
 * so the caller can toast based on error.code.
 */
export async function signInWithGoogle(): Promise<'signed-in' | 'redirecting'> {
  try {
    await signInWithPopup(auth, googleProvider);
    return 'signed-in';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return 'redirecting';
    }
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function tsToMs(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value;
  if (value && typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  return fallback;
}

export interface WorkspaceHandlers {
  onCategories: (list: Category[]) => void;
  onBanks: (list: MasteryBank[]) => void;
  onSessions: (list: TimeSession[]) => void;
  onPreferences: (patch: Partial<UserPreferences>) => void;
  onLoadError: (error: unknown) => void;
  onCollectionSettled: (which: 'cats' | 'banks' | 'sessions') => void;
}

/** Real-time subscriptions for one signed-in user's workspace. */
export function subscribeWorkspace(uid: string, handlers: WorkspaceHandlers): () => void {
  const catsPath = `users/${uid}/categories`;
  const banksPath = `users/${uid}/projects`;
  const sessionsPath = `users/${uid}/sessions`;
  const prefsPath = `users/${uid}/settings/preferences`;

  const unsubCats = onSnapshot(
    query(collection(db, catsPath), where('ownerId', '==', uid), limit(100)),
    (snap) => {
      const list: Category[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            color: String(data.color ?? '#1C5A45'),
            sortOrder: Number(data.sortOrder ?? 0),
            createdAtMs: tsToMs(data.createdAt, Date.now()),
            updatedAtMs: tsToMs(data.updatedAt, Date.now()),
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      handlers.onCategories(list);
      handlers.onCollectionSettled('cats');
    },
    (error) => {
      handlers.onCollectionSettled('cats');
      handlers.onLoadError(error);
    },
  );

  const unsubBanks = onSnapshot(
    query(collection(db, banksPath), where('ownerId', '==', uid), limit(200)),
    (snap) => {
      const list: MasteryBank[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            categoryId: String(data.categoryId ?? ''),
            name: String(data.name ?? ''),
            kind: (data.kind === 'skill' ? 'skill' : 'project') as BankKind,
            color: String(data.color ?? '#1C5A45'),
            targetTotalMinutes: Number(data.targetTotalMinutes ?? 6000),
            sprintSizeMinutes: Number(data.sprintSizeMinutes ?? 1200),
            nextTinyStep: String(data.nextTinyStep ?? ''),
            archived: Boolean(data.archived),
            createdAtMs: tsToMs(data.createdAt, Date.now()),
            updatedAtMs: tsToMs(data.updatedAt, Date.now()),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      handlers.onBanks(list);
      handlers.onCollectionSettled('banks');
    },
    (error) => {
      handlers.onCollectionSettled('banks');
      handlers.onLoadError(error);
    },
  );

  // NOTE (scale): sessions load unbounded because bank totals, insights,
  // and backup export must stay exact. At ~2 sessions/day that is ~730
  // docs/year — fine for years. Before adding a limit(), introduce
  // server-side aggregates (per-bank totals + monthly rollups) so totals
  // stay correct; a bare limit would silently corrupt progress.
  const unsubSessions = onSnapshot(
    query(collection(db, sessionsPath), where('ownerId', '==', uid)),
    (snap) => {
      const list: TimeSession[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            projectId: String(data.projectId ?? ''),
            categoryId: String(data.categoryId ?? ''),
            mode: (['starter15', 'stopwatch', 'pomodoro', 'manual'].includes(data.mode)
              ? data.mode
              : 'stopwatch') as TrackingMode,
            quality: (data.quality === 'passive' ? 'passive' : 'stretch') as SessionQuality,
            microGoal: String(data.microGoal ?? ''),
            note: String(data.note ?? ''),
            startedAt: Number(data.startedAt ?? Date.now()),
            endedAt: Number(data.endedAt ?? Date.now()),
            durationSeconds: Number(data.durationSeconds ?? 60),
            createdAtMs: tsToMs(data.createdAt, Date.now()),
            updatedAtMs: tsToMs(data.updatedAt, Date.now()),
          };
        })
        .sort((a, b) => b.startedAt - a.startedAt);
      handlers.onSessions(list);
      handlers.onCollectionSettled('sessions');
    },
    (error) => {
      handlers.onCollectionSettled('sessions');
      handlers.onLoadError(error);
    },
  );

  // One-time preferences fetch; offline-without-cache keeps local preferences.
  void (async () => {
    try {
      const prefSnap = await getDoc(doc(db, prefsPath));
      if (prefSnap.exists()) {
        const data = prefSnap.data();
        handlers.onPreferences({
          starterMinutes: Number(data.starterMinutes),
          pomodoroFocusMinutes: Number(data.pomodoroFocusMinutes),
          pomodoroShortBreakMinutes: Number(data.pomodoroShortBreakMinutes),
          pomodoroLongBreakMinutes: Number(data.pomodoroLongBreakMinutes),
          pomodoroCyclesBeforeLongBreak: Number(data.pomodoroCyclesBeforeLongBreak),
          weeklyTargetDays: Number(data.weeklyTargetDays),
          soundEnabled: data.soundEnabled as boolean,
          theme: data.theme === 'dark' ? 'dark' : 'light',
        });
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (code === 'unavailable' || msg.includes('offline') || !navigator.onLine) {
        return;
      }
      handlers.onLoadError(error);
    }
  })();

  return () => {
    unsubCats();
    unsubBanks();
    unsubSessions();
  };
}

// --- Write helpers (server timestamps added here so callers stay SDK-free) ---

type DocData = Record<string, unknown>;

export async function createDoc(path: string, data: DocData): Promise<void> {
  await setDoc(doc(db, path), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateDocFields(path: string, data: DocData): Promise<void> {
  await updateDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
}

export async function setDocFields(path: string, data: DocData): Promise<void> {
  await setDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteDocAt(path: string): Promise<void> {
  await deleteDoc(doc(db, path));
}

/** Delete many docs in <=400-op batches, in the given order. */
export async function deleteDocs(paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 400) {
    const batch = writeBatch(db);
    for (const path of paths.slice(i, i + 400)) {
      batch.delete(doc(db, path));
    }
    await batch.commit();
  }
}

export interface ExistingWorkspaceIds {
  categoryIds: ReadonlySet<string>;
  bankIds: ReadonlySet<string>;
  sessionIds: ReadonlySet<string>;
}

/**
 * Write workspace records to the cloud account in <=400-op batches
 * (categories -> banks -> sessions) so Firestore existsAfter() rules succeed.
 *
 * Records whose id already exists are written as rule-compliant updates
 * (only the fields update rules allow; createdAt/ownerId untouched), new
 * records as creates. Callers that must never overwrite (merge imports,
 * resumable local->cloud import) pass only missing records, so every write
 * is a create and retries are idempotent.
 */
export async function writeWorkspace(
  uid: string,
  data: WorkspaceSnapshot,
  existing: ExistingWorkspaceIds = {
    categoryIds: new Set(),
    bankIds: new Set(),
    sessionIds: new Set(),
  },
): Promise<void> {
  const commitInChunks = async <T,>(
    items: T[],
    applyItem: (batch: ReturnType<typeof writeBatch>, item: T) => void,
  ) => {
    for (let i = 0; i < items.length; i += 400) {
      const batch = writeBatch(db);
      for (const item of items.slice(i, i + 400)) {
        applyItem(batch, item);
      }
      await batch.commit();
    }
  };

  await commitInChunks(data.categories, (batch, cat) => {
    const ref = doc(db, `users/${uid}/categories/${cat.id}`);
    const fields = {
      name: sanitizeText(cat.name, LIMITS.CATEGORY_NAME_MAX),
      color: cat.color,
      sortOrder: cat.sortOrder,
      updatedAt: serverTimestamp(),
    };
    if (existing.categoryIds.has(cat.id)) {
      batch.update(ref, fields);
    } else {
      batch.set(ref, { id: cat.id, ownerId: uid, ...fields, createdAt: serverTimestamp() });
    }
  });

  await commitInChunks(data.banks, (batch, bank) => {
    const ref = doc(db, `users/${uid}/projects/${bank.id}`);
    const fields = {
      categoryId: bank.categoryId,
      name: sanitizeText(bank.name, LIMITS.BANK_NAME_MAX),
      kind: bank.kind,
      color: bank.color,
      targetTotalMinutes: bank.targetTotalMinutes,
      sprintSizeMinutes: bank.sprintSizeMinutes,
      nextTinyStep: sanitizeText(bank.nextTinyStep, LIMITS.NEXT_TINY_STEP_MAX),
      archived: bank.archived,
      updatedAt: serverTimestamp(),
    };
    if (existing.bankIds.has(bank.id)) {
      batch.update(ref, fields);
    } else {
      batch.set(ref, { id: bank.id, ownerId: uid, ...fields, createdAt: serverTimestamp() });
    }
  });

  await commitInChunks(data.sessions, (batch, s) => {
    const ref = doc(db, `users/${uid}/sessions/${s.id}`);
    const fields = {
      projectId: s.projectId,
      categoryId: s.categoryId,
      mode: s.mode,
      quality: s.quality,
      microGoal: sanitizeText(s.microGoal, LIMITS.MICRO_GOAL_MAX),
      note: sanitizeText(s.note, LIMITS.NOTE_MAX),
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      durationSeconds: Math.max(
        1,
        Math.min(LIMITS.MAX_DURATION_SECONDS, Math.round(s.durationSeconds)),
      ),
      updatedAt: serverTimestamp(),
    };
    if (existing.sessionIds.has(s.id)) {
      batch.update(ref, fields);
    } else {
      batch.set(ref, { id: s.id, ownerId: uid, ...fields, createdAt: serverTimestamp() });
    }
  });
}

/** Create-only import of records known to be missing from the cloud. */
export async function importWorkspace(uid: string, guestData: WorkspaceSnapshot): Promise<void> {
  await writeWorkspace(uid, guestData);
}
