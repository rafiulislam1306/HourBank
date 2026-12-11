import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { GlassCard } from '@/components/liquid-glass/glass-card';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <GlassCard
      role="status"
      aria-live="polite"
      material="tinted"
      className="fixed bottom-24 lg:bottom-5 left-4 z-50 flex items-center gap-2 !rounded-full bg-[#B45309] dark:bg-[#92400E] px-4 py-2 text-xs font-medium text-white"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — tracking locally until connection returns.</span>
    </GlassCard>
  );
};
