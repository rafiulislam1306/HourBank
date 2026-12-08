import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#B45309] dark:bg-[#92400E] px-3.5 py-2 text-xs font-medium text-white border border-[#92400E]/40"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — tracking locally until connection returns.</span>
    </div>
  );
};
