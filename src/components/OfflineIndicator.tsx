import React from 'react';
import { CloudUpload, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useCadence } from '../context/CadenceContext';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { pendingCloudWrites } = useCadence();

  if (isOnline && pendingCloudWrites === 0) return null;

  const queued = pendingCloudWrites > 0;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-50 flex items-center gap-2 rounded-lg border border-black/10 bg-[#23221D] px-3 py-2 text-xs font-medium text-[#F2F0E9] shadow-[0_8px_24px_rgba(27,26,23,0.2)]"
    >
      {queued ? (
        <CloudUpload className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>
        {queued
          ? isOnline
            ? `Syncing ${pendingCloudWrites} change${pendingCloudWrites === 1 ? '' : 's'}…`
            : `Offline — ${pendingCloudWrites} change${pendingCloudWrites === 1 ? '' : 's'} queued here.`
          : 'Offline — saved on this device.'}
      </span>
    </div>
  );
};
