import { lazy } from 'react';

// Modals load on first use (or on intent preload) instead of weighing down
// first paint. Once mounted they stay mounted so close animations still run.
export const loadWelcomeTutorialModal = () =>
  import('./WelcomeTutorialModal').then((m) => ({ default: m.WelcomeTutorialModal }));
export const loadWrapUpModal = () =>
  import('./WrapUpModal').then((m) => ({ default: m.WrapUpModal }));
export const loadManualSessionModal = () =>
  import('./ManualSessionModal').then((m) => ({ default: m.ManualSessionModal }));

export const WelcomeTutorialModal = lazy(loadWelcomeTutorialModal);
export const WrapUpModal = lazy(loadWrapUpModal);
export const ManualSessionModal = lazy(loadManualSessionModal);

/** Warm the manual-log modal when the user shows intent (hover/focus). */
export function preloadManualSessionModal(): void {
  void loadManualSessionModal();
}

/** Warm the wrap-up modal before a running timer finishes. */
export function preloadWrapUpModal(): void {
  void loadWrapUpModal();
}
