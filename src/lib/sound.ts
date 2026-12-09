/**
 * Calm studio audio chime, mobile audio unlock, gentle haptic vibration,
 * and PWA-compatible completion notifications. Zero external audio assets required.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Call inside a direct user gesture (e.g. tapping Start/Resume) so mobile
 * browsers unlock Web Audio for the end-of-timer chime later.
 */
export function unlockStudioAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const silentBuffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore autoplay unlock errors silently
  }
}

export function playStudioChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerNotes = () => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm triad

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.9);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.95);
      });
    };

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(triggerNotes)
        .catch(() => {});
    } else {
      triggerNotes();
    }
  } catch {
    // Audio playback may be blocked prior to gesture; fail silently
  }
}

export function triggerCompletionVibration(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate([180, 90, 180]);
  } catch {
    // Ignore unsupported or restricted vibration calls
  }
}

export type NotificationSupportState = 'unsupported' | NotificationPermission;

export function getNotificationPermissionState(): NotificationSupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (window.Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export async function sendTimerNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;

  const base = import.meta.env.BASE_URL || '/';
  const icon = `${base}pwa-192x192.png`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon,
          badge: icon,
          tag: 'hourbank-timer-complete',
        });
        return;
      }
    }
  } catch {
    // Fall back to standard Notification constructor
  }

  try {
    new window.Notification(title, {
      body,
      icon,
      tag: 'hourbank-timer-complete',
    });
  } catch {
    // Ignore restricted Notification constructor on some mobile browsers
  }
}
