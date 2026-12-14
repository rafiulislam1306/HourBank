import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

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
export const db = firestoreSetup.db;
export const isFirestoreOfflinePersistenceEnabled = firestoreSetup.offlinePersistenceEnabled;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code: string | null;
  operationType: OperationType;
  /** Document path with the user id segment redacted, safe to log. */
  path: string | null;
}

export function getFirestoreErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

function redactPath(path: string | null): string | null {
  if (!path) return null;
  // users/<uid>/... -> users/<uid-redacted>/... so logs never carry account ids.
  return path.replace(/^users\/[^/]+/, 'users/<uid-redacted>');
}

/**
 * Logs and rethrows a Firestore failure without account details.
 *
 * The previous version embedded the signed-in user's email, uid, and provider
 * info in both the console log and the thrown error message. None of that is
 * needed to debug a failed read/write, and error text has a way of ending up
 * in screenshots and bug reports.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    code: getFirestoreErrorCode(error),
    operationType,
    path: redactPath(path),
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(
    `Firestore ${operationType} failed${errInfo.code ? ` (${errInfo.code})` : ''}: ${errInfo.error}`,
  );
}
