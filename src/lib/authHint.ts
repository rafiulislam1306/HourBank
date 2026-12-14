/**
 * Synchronous "might this visitor be signed in?" check that does NOT load
 * the Firebase SDK.
 *
 * Firebase Auth persists the signed-in user in web storage under keys like
 * `firebase:authUser:<apiKey>:[DEFAULT]`, and a pending redirect sign-in
 * under `firebase:pendingRedirect:...` in session storage. If neither is
 * present, the visitor is definitely a guest and we can skip downloading
 * ~645 kB of Firebase JS entirely. If either is present, we load the cloud
 * module immediately and let the real auth listener decide.
 */
export function hasPersistedAuthHint(
  local: Pick<Storage, 'length' | 'key'> | null,
  session: Pick<Storage, 'length' | 'key'> | null,
): boolean {
  const scan = (storage: Pick<Storage, 'length' | 'key'> | null): boolean => {
    if (!storage) return false;
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key) continue;
        if (key.startsWith('firebase:authUser:') || key.startsWith('firebase:pendingRedirect')) {
          return true;
        }
      }
    } catch {
      // Storage can throw in hardened/private contexts; treat as no hint.
    }
    return false;
  };
  return scan(local) || scan(session);
}

export function browserHasPersistedAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  let local: Storage | null = null;
  let session: Storage | null = null;
  try {
    local = window.localStorage;
  } catch {
    local = null;
  }
  try {
    session = window.sessionStorage;
  } catch {
    session = null;
  }
  return hasPersistedAuthHint(local, session);
}
