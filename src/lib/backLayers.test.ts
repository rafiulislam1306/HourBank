import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackLayerStack, type BackLayerEnv } from './backLayers';

/**
 * Fake session history: entries + index, traversals resolve only when
 * the test flushes them (mirroring Chrome's async popstate, including
 * the back()-then-pushState() stranding behavior).
 */
function fakeHistory() {
  const entries: unknown[] = [null];
  let index = 0;
  const listeners = new Set<(state: unknown) => void>();
  const pendingTraversals: number[] = [];
  const timers: { cb: () => void; cancelled: boolean }[] = [];

  const env: BackLayerEnv = {
    pushState: (state) => {
      entries.length = index + 1;
      entries.push(state);
      index += 1;
    },
    back: () => {
      pendingTraversals.push(-1);
    },
    currentState: () => entries[index],
    onPopState: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    setTimer: (cb) => {
      const t = { cb, cancelled: false };
      timers.push(t);
      return () => {
        t.cancelled = true;
      };
    },
  };

  return {
    env,
    get index() {
      return index;
    },
    get length() {
      return entries.length;
    },
    get state() {
      return entries[index];
    },
    /** User presses Android Back. */
    userBack() {
      if (index > 0) {
        index -= 1;
        for (const cb of [...listeners]) cb(entries[index]);
      }
    },
    /** Resolve queued programmatic traversals (popstate delivery). */
    flush() {
      while (pendingTraversals.length > 0) {
        const delta = pendingTraversals.shift()!;
        const next = Math.min(entries.length - 1, Math.max(0, index + delta));
        if (next !== index) {
          index = next;
          for (const cb of [...listeners]) cb(entries[index]);
        }
      }
    },
    fireTimers() {
      for (const t of timers) if (!t.cancelled) t.cb();
    },
  };
}

describe('back layer stack', () => {
  test('back closes the top layer only, then the next, then exits', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closed: string[] = [];
    stack.register(() => closed.push('guide'));
    stack.register(() => closed.push('confirm'));
    assert.equal(h.length, 3);

    h.userBack();
    assert.deepEqual(closed, ['confirm']);
    assert.equal(stack.depth, 1);

    h.userBack();
    assert.deepEqual(closed, ['confirm', 'guide']);
    assert.equal(stack.depth, 0);
    assert.equal(h.index, 0);
  });

  test('programmatic close consumes its sentinel (no dead back press)', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closed: string[] = [];
    const unregister = stack.register(() => closed.push('dialog'));

    unregister(); // closed via X
    h.flush(); // suppressed traversal resolves
    assert.equal(h.index, 0);
    assert.deepEqual(closed, []);

    // Next back is a natural exit: nothing intercepts it.
    h.userBack();
    assert.deepEqual(closed, []);
  });

  test('close + open in same tick queues the new sentinel (guide -> log)', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closed: string[] = [];
    const closeGuide = stack.register(() => closed.push('guide'));

    closeGuide(); // guide onClose: suppressed history.back() in flight
    stack.register(() => closed.push('manual')); // manual opens same tick
    h.flush(); // traversal resolves, queued sentinel pushes

    assert.equal(h.index, 1);
    h.userBack();
    assert.deepEqual(closed, ['manual']);
    assert.equal(h.index, 0);
  });

  test('repeated open/close cycles do not leak entries', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    for (let i = 0; i < 5; i++) {
      const unregister = stack.register(() => {});
      unregister();
      h.flush();
      assert.equal(h.index, 0);
    }
    assert.equal(stack.depth, 0);
  });

  test('buried layer closed under a newer one is skipped on back', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closed: string[] = [];
    const closeLower = stack.register(() => closed.push('lower'));
    stack.register(() => closed.push('upper'));

    closeLower(); // buried sentinel marked dead
    h.userBack(); // lands on dead entry: closes upper, consumes dead
    assert.deepEqual(closed, ['upper']);
    h.flush();
    assert.equal(h.index, 0);
    assert.equal(stack.depth, 0);
  });

  test('vetoed close can re-register and intercept the next back', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    let confirmShown = false;
    const closed: string[] = [];
    const register = () =>
      stack.register(() => {
        if (!confirmShown) {
          confirmShown = true;
          register(); // stay open, fresh sentinel
        } else {
          closed.push('wrapup');
        }
      });
    register();

    h.userBack(); // shows discard confirm, stays open
    assert.equal(confirmShown, true);
    assert.deepEqual(closed, []);
    assert.equal(h.index, 1);

    h.userBack(); // second back closes
    assert.deepEqual(closed, ['wrapup']);
    assert.equal(h.index, 0);
  });

  test('queued layer unregistered before flush never pushes', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closeFirst = stack.register(() => {});
    closeFirst();
    const closeSecond = stack.register(() => {});
    closeSecond(); // closed again before its sentinel pushed
    h.flush();
    assert.equal(h.index, 0);
    assert.equal(stack.depth, 0);
  });

  test('fallback timer flushes queue if traversal never resolves', () => {
    const h = fakeHistory();
    const stack = createBackLayerStack(h.env);
    const closed: string[] = [];
    const closeFirst = stack.register(() => {});
    closeFirst();
    stack.register(() => closed.push('second'));
    // Traversal never delivered; fallback fires instead.
    h.fireTimers();
    assert.equal(h.index, 2);
    h.userBack();
    assert.deepEqual(closed, ['second']);
  });
});
