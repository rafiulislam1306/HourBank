import { useEffect, useRef } from 'react';
import { useCadence } from '../context/CadenceContext';

declare global {
  interface Window {
    __HB_BOOT_AT__?: number;
  }
}

const MIN_SPLASH_MS = 0; // a ready app should never wait on the splash
const MAX_SPLASH_MS = 2400;
const EXIT_DURATION_MS = 220;

export function SplashController() {
  const { authReady, isLoadingData } = useCadence();
  const dismissedRef = useRef(false);

  const dismissSplash = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    const el = document.getElementById('app-splash');
    if (!el) return;
    el.classList.add('hb-splash-exit');
    window.setTimeout(() => {
      el.remove();
    }, EXIT_DURATION_MS);
  };

  // Safety timeout so an offline/slow auth handshake never stalls the splash screen
  useEffect(() => {
    const safetyTimer = window.setTimeout(dismissSplash, MAX_SPLASH_MS);
    return () => window.clearTimeout(safetyTimer);
  }, []);

  // Dismiss smoothly once initial auth & workspace state are ready
  useEffect(() => {
    if (dismissedRef.current) return;
    if (!authReady || isLoadingData) return;

    const params = new URLSearchParams(window.location.search);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minMs = params.get('autostart') === '1' || reducedMotion ? 0 : MIN_SPLASH_MS;
    const bootAt = window.__HB_BOOT_AT__ ?? Date.now();
    const remaining = Math.max(0, minMs - (Date.now() - bootAt));

    const timer = window.setTimeout(dismissSplash, remaining);
    return () => window.clearTimeout(timer);
  }, [authReady, isLoadingData]);

  return null;
}
