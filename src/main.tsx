import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () =>
      registerSW({
        immediate: true,
        // autoUpdate already skipWaiting+clientsClaim; also poll for new
        // deploys so a long-lived PWA session never stays on a stale build.
        onRegisteredSW(_url, registration) {
          if (!registration) return;
          const check = () => void registration.update().catch(() => undefined);
          window.setInterval(check, 60 * 60 * 1000);
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') check();
          });
        },
        // A new build activated. Reloading immediately is right when the
        // user is just looking at the app, but not mid-dialog, mid-form,
        // or mid-timer (a pending wrap-up is not persisted). Defer until
        // the app is hidden or the user is idle again — the new build
        // then loads fresh on return instead of yanking the screen.
        onNeedReload() {
          const busy = () => {
            if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return true;
            const active = document.activeElement;
            if (
              active &&
              (active.tagName === 'INPUT' ||
                active.tagName === 'TEXTAREA' ||
                active.tagName === 'SELECT')
            ) {
              return true;
            }
            try {
              const raw = localStorage.getItem('cadence_active_timer_v1');
              if (raw && JSON.parse(raw)?.status === 'running') return true;
            } catch {
              // ignore malformed timer draft
            }
            return false;
          };
          if (!busy()) {
            window.location.reload();
            return;
          }
          const retry = () => {
            if (document.visibilityState === 'hidden' || !busy()) {
              document.removeEventListener('visibilitychange', retry);
              window.clearInterval(poll);
              window.location.reload();
            }
          };
          const poll = window.setInterval(retry, 15_000);
          document.addEventListener('visibilitychange', retry);
        },
      }),
    { once: true },
  );
}

// When the Android keyboard opens over a form, keep the focused field
// visible inside its scroll container (dialog scroller or page).
if (typeof window !== 'undefined' && window.visualViewport) {
  document.addEventListener('focusin', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    window.setTimeout(() => {
      const vv = window.visualViewport;
      if (!vv || vv.height >= window.innerHeight * 0.85) return;
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 320);
  });
}

createRoot(document.getElementById('root')!).render(<App />);
