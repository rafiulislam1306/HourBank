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
      className="fixed bottom-[4.5rem] lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg border border-black/10 bg-[#23221D] px-3 py-2 text-xs font-medium text-[#F2F0E9] shadow-[0_8px_24px_rgba(27,26,23,0.2)]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline — tracking locally until connection returns.</span>
    </div>
  );
};
