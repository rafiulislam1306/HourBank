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
      }),
    { once: true },
  );
}

createRoot(document.getElementById('root')!).render(<App />);
