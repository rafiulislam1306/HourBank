import React, { useState } from 'react';
import { Download, Smartphone, X, Check } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { GlassButton } from '@/components/ui/glass/GlassButton';
import { SECONDARY_GLASS_BTN } from './StudioCard';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/ui/glass/GlassDialog';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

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
        <GlassButton
          size="md"
          material="tinted"
          icon={<Download />}
          iconPosition="start"
          onClick={() => void install()}
          className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
        >
          Install HourBank App
        </GlassButton>
      );
    }

    return (
      <GlassButton
        size="sm"
        material="tinted"
        icon={<Download />}
        iconPosition="start"
        onClick={() => void install()}
        className="w-full bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
      >
        Install App
      </GlassButton>
    );
  }

  // iOS Safari & Settings manual install guide flow
  if (isIOS || variant === 'settings') {
    const label = isIOS
      ? 'Install on iOS'
      : isAndroid
        ? 'Install on Android'
        : 'Install on Phone';

    return (
      <>
        <GlassButton
          size={variant === 'settings' ? 'md' : 'sm'}
          material="tinted"
          icon={<Smartphone className="text-[#1F5E4B] dark:text-[#34A07B]" />}
          iconPosition="start"
          onClick={() => setShowGuide(true)}
          className={`${SECONDARY_GLASS_BTN} ${variant === 'sidebar' ? 'w-full' : ''}`}
        >
          {label}
        </GlassButton>

        <GlassDialog
          open={showGuide}
          onOpenChange={(next) => {
            if (!next) setShowGuide(false);
          }}
        >
          <GlassDialogContent
            tint={0.86}
            blur={20}
            className="!w-[min(24rem,calc(100%-2rem))] !rounded-[32px] !p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <GlassDialogTitle className="!text-base">
                {isIOS ? 'Install HourBank on iPhone / iPad' : 'Install HourBank on Android'}
              </GlassDialogTitle>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-full text-current/60 hover:text-current hover:bg-current/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-xs opacity-80 leading-relaxed">
                <li>
                  Open HourBank in <strong className="font-semibold">Safari</strong>.
                </li>
                <li>
                  Tap the <strong className="font-semibold">Share</strong> icon in the bottom
                  toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="font-semibold">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-xs opacity-80 leading-relaxed">
                <li>
                  Open HourBank in <strong className="font-semibold">Chrome on Android</strong>.
                </li>
                <li>
                  Tap the <strong className="font-semibold">three-dot menu</strong> in the top right
                  corner.
                </li>
                <li>
                  Tap <strong className="font-semibold">Install app</strong> or{' '}
                  <strong className="font-semibold">Add to Home screen</strong>.
                </li>
              </ol>
            )}

            <GlassDialogFooter>
              <GlassDialogClose
                variant="solid"
                className="!bg-[#1F5E4B] hover:!bg-[#184B3C] dark:!bg-[#1E6E56] dark:hover:!bg-[#248064] !text-white"
              >
                Got it
              </GlassDialogClose>
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      </>
    );
  }

  return null;
};
