// Firestore error helpers with NO Firebase SDK imports, so they can live in
// the initial bundle while the SDK itself loads lazily (see ./cloud.ts).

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
 * Error text has a way of ending up in screenshots and bug reports, so it
 * carries only the message, Firebase error code, operation, and a
 * uid-redacted path — never email/uid/provider info.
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
