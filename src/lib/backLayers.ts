/**
 * Android back-button / back-gesture handling for overlay layers.
 *
 * Android users expect Back to close the top dialog/drawer/tutorial, not
 * exit the installed PWA. Each open layer pushes one sentinel history
 * entry (same URL, tagged state). A Back press pops that entry and we
 * close the top layer instead of leaving the app. When a layer closes
 * any other way (X, Escape, backdrop, action button) we consume its
 * sentinel with a suppressed history.back() so the next Back press
 * behaves as if the layer had never been opened — no dead entries the
 * user has to press through, and no leaks across open/close cycles.
 *
 * Two sequencing hazards shaped this implementation:
 *
 * 1. Closing one layer and opening another in the same tick (Guide →
 *    Log time, Guide → Tutorial): history.back() followed synchronously
 *    by pushState() does NOT cancel the traversal in Chrome — it lands
 *    on the entry below and strands the new layer's sentinel as a
 *    forward entry, so the next Back exits the app. Registrations made
 *    while a suppressed traversal is in flight are therefore queued and
 *    pushed only after that popstate resolves.
 *
 * 2. A layer closed while a newer layer sits above it (buried sentinel):
 *    its entry cannot be consumed until traversal reaches it. It is
 *    marked dead; when a Back press lands on it we treat that press as
 *    "close the current top layer" (or skip straight through when no
 *    layer is open), so one press always does exactly one visible thing.
 *
 * A layer may veto the close (e.g. Wrap-up asks "Discard session?"
 * first): the dialog re-registers after a veto, which pushes a fresh
 * sentinel, so the next Back press is intercepted again.
 */

export interface BackLayerEnv {
  pushState: (state: unknown) => void;
  back: () => void;
  currentState: () => unknown;
  onPopState: (cb: (state: unknown) => void) => () => void;
  /** Schedule a fallback flush if a suppressed traversal never resolves. */
  setTimer: (cb: () => void, ms: number) => () => void;
}

interface Layer {
  id: number;
  onBack: () => void;
  /** Sentinel actually pushed (false while queued behind a traversal). */
  pushed: boolean;
  /** Entry was consumed by a real Back press. */
  poppedByBack: boolean;
  /** Unregistered; ignore late callbacks. */
  dead: boolean;
}

const STATE_KEY = '__hbBackLayer';

function tokenOf(state: unknown): number | null {
  if (state && typeof state === 'object' && STATE_KEY in state) {
    const value = (state as Record<string, unknown>)[STATE_KEY];
    return typeof value === 'number' ? value : null;
  }
  return null;
}

export interface BackLayerStack {
  /** Register an open layer; returns an idempotent unregister function. */
  register: (onBack: () => void) => () => void;
  /** Number of layers currently registered (tests/diagnostics). */
  readonly depth: number;
}

export function createBackLayerStack(env: BackLayerEnv): BackLayerStack {
  let nextId = 1;
  const layers: Layer[] = [];
  const deadTokens = new Set<number>();
  /** Suppressed traversals we initiated and have not yet seen resolve. */
  let suppressions = 0;
  let cancelFallback: (() => void) | null = null;
  let listening = false;

  const top = () => layers[layers.length - 1];

  function flushQueue() {
    if (suppressions > 0) return;
    for (const layer of layers) {
      if (!layer.pushed && !layer.dead) {
        layer.pushed = true;
        env.pushState({ [STATE_KEY]: layer.id });
      }
    }
  }

  function armFallback() {
    cancelFallback?.();
    // A suppressed history.back() resolves on the next task in practice.
    // If it somehow never does (entry already at history start), flush
    // queued layers anyway rather than leaving them without a sentinel.
    cancelFallback = env.setTimer(() => {
      cancelFallback = null;
      if (suppressions > 0) {
        suppressions = 0;
        flushQueue();
      }
    }, 800);
  }

  function suppressedBack() {
    suppressions += 1;
    env.back();
    armFallback();
  }

  function handlePopState(state: unknown) {
    const token = tokenOf(state);

    if (suppressions > 0) {
      // Our own traversal resolving. If it landed on a dead buried
      // sentinel, keep consuming until current entry matches the top
      // open layer (or the base entry when nothing is open).
      suppressions -= 1;
      if (token !== null && deadTokens.has(token)) {
        deadTokens.delete(token);
        suppressedBack();
        return;
      }
      if (suppressions === 0) {
        cancelFallback?.();
        cancelFallback = null;
        flushQueue();
      }
      return;
    }

    if (token !== null && deadTokens.has(token)) {
      // Back landed on a sentinel whose layer already closed beneath a
      // newer one. The press still means "close what's on top"; then
      // consume the dead entry so the following press is aligned.
      deadTokens.delete(token);
      const layer = top();
      if (layer) {
        layers.pop();
        layer.poppedByBack = true;
        layer.dead = true;
        layer.onBack();
      }
      suppressedBack();
      return;
    }

    const layer = top();
    if (layer && layer.pushed) {
      // Normal case: Back popped the top layer's sentinel (current entry
      // is now the layer below, or base). Close only the top layer.
      layers.pop();
      layer.poppedByBack = true;
      layer.dead = true;
      layer.onBack();
      return;
    }

    if (token !== null && !layers.some((l) => l.id === token)) {
      // Forward navigation into an old sentinel, or a sentinel from a
      // previous session of the stack. Mark dead so a later Back skips
      // it instead of appearing to do nothing.
      deadTokens.add(token);
    }
    // No layer open: let Back do its natural thing (leave the app).
  }

  function ensureListening() {
    if (listening) return;
    listening = true;
    env.onPopState(handlePopState);
  }

  return {
    get depth() {
      return layers.length;
    },
    register(onBack) {
      ensureListening();
      const layer: Layer = {
        id: nextId++,
        onBack,
        pushed: false,
        poppedByBack: false,
        dead: false,
      };
      layers.push(layer);
      flushQueue();
      let unregistered = false;
      return () => {
        if (unregistered) return;
        unregistered = true;
        const idx = layers.indexOf(layer);
        if (idx !== -1) layers.splice(idx, 1);
        if (layer.poppedByBack || !layer.pushed) {
          // Back already consumed the entry, or it was never pushed
          // (queued behind a traversal that has not resolved yet).
          layer.dead = true;
          return;
        }
        layer.dead = true;
        if (tokenOf(env.currentState()) === layer.id) {
          // Top entry is ours: consume it so Back stays aligned.
          suppressedBack();
        } else {
          // Buried under a newer layer (or a traversal is in flight):
          // skip it when traversal eventually lands on it.
          deadTokens.add(layer.id);
        }
      };
    },
  };
}

const browserStack =
  typeof window !== 'undefined'
    ? createBackLayerStack({
        pushState: (state) => window.history.pushState(state, ''),
        back: () => window.history.back(),
        currentState: () => window.history.state,
        onPopState: (cb) => {
          const handler = (e: PopStateEvent) => cb(e.state);
          window.addEventListener('popstate', handler);
          return () => window.removeEventListener('popstate', handler);
        },
        setTimer: (cb, ms) => {
          const id = window.setTimeout(cb, ms);
          return () => window.clearTimeout(id);
        },
      })
    : null;

/**
 * Intercept the Android Back button/gesture while a layer is open.
 * `onBack` should close the layer (or veto by staying open and
 * re-registering). Returns an idempotent unregister function.
 */
export function registerBackLayer(onBack: () => void): () => void {
  if (!browserStack) return () => {};
  return browserStack.register(onBack);
}
