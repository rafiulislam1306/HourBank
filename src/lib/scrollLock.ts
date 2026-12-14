/**
 * Ref-counted document scroll lock.
 *
 * One shared counter for every overlay (dialogs, guide drawer) so nested
 * overlays compose and the previous `overflow` value is restored exactly
 * once, when the last lock is released. Each acquire returns an idempotent
 * release function: calling it twice (StrictMode double effects, Activity
 * hide/show, unmount races) can never drive the count negative or restore
 * a stale value.
 *
 * History: the previous per-dialog effect ran on mount even when the dialog
 * was closed (the content wrapper stays mounted), and each instance saved
 * its own `prev` overflow. Visiting Banks mounted two closed dialogs that
 * locked the page; hiding the view then restored `prev: 'hidden'` from the
 * second instance, leaving the whole app unscrollable with no dialog open.
 */

export interface ScrollLockTarget {
  style: { overflow: string };
}

export interface ScrollLock {
  /** Acquire the lock; returns an idempotent release function. */
  acquire: () => () => void;
  /** Current number of holders (for tests/diagnostics). */
  readonly count: number;
}

export function createScrollLock(getTarget: () => ScrollLockTarget): ScrollLock {
  let count = 0;
  let previousOverflow = '';

  return {
    get count() {
      return count;
    },
    acquire() {
      const target = getTarget();
      if (count === 0) {
        previousOverflow = target.style.overflow;
        target.style.overflow = 'hidden';
      }
      count += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        count = Math.max(0, count - 1);
        if (count === 0) {
          target.style.overflow = previousOverflow;
        }
      };
    },
  };
}

const documentScrollLock = createScrollLock(() => document.documentElement);

/** Lock background (document) scrolling while an overlay is open. */
export function lockDocumentScroll(): () => void {
  return documentScrollLock.acquire();
}
