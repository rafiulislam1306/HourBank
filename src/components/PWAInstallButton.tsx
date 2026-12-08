import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X, Check } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  // Suppress ambient install button when already running in standalone app mode
  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
          <Check className="w-3.5 h-3.5" />
          <span>Installed on this device</span>
        </div>
      );
    }
    return null;
  }

  // Native Chromium / Android / Desktop install prompt
  if (isInstallable) {
    if (variant === 'settings') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install HourBank App</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  // iOS Safari flow (beforeinstallprompt is not supported by WebKit)
  if (isIOS || variant === 'settings') {
    const label = isIOS
      ? 'Install on iOS'
      : isAndroid
        ? 'Install on Android'
        : 'Install on Phone';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'settings'
              ? 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap'
              : 'w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#EBE8E1] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B]" />
          <span>{label}</span>
        </button>

        {showGuide ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          >
            <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3
                  id="pwa-guide-title"
                  className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]"
                >
                  {isIOS ? 'Install HourBank on iPhone / iPad' : 'Install HourBank on Android'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="list-decimal list-inside space-y-2 text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  <li>
                    Open HourBank in <strong className="text-[#191816] dark:text-[#F2EFE9]">Safari</strong>.
                  </li>
                  <li>
                    Tap the <strong className="text-[#191816] dark:text-[#F2EFE9]">Share</strong> icon in the bottom toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-[#191816] dark:text-[#F2EFE9]">Add to Home Screen</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-2 text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  <li>
                    Open HourBank in <strong className="text-[#191816] dark:text-[#F2EFE9]">Chrome on Android</strong>.
                  </li>
                  <li>
                    Tap the <strong className="text-[#191816] dark:text-[#F2EFE9]">three-dot menu</strong> in the top right corner.
                  </li>
                  <li>
                    Tap <strong className="text-[#191816] dark:text-[#F2EFE9]">Install app</strong> or{' '}
                    <strong className="text-[#191816] dark:text-[#F2EFE9]">Add to Home screen</strong>.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
};
