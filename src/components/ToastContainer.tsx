import { X } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useCadence();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-sm shadow-sm transition-all duration-150 ${
            toast.tone === 'error'
              ? 'bg-white dark:bg-[#1C1B18] border-[#B91C1C]/40 text-[#B91C1C] dark:text-[#F87171]'
              : toast.tone === 'success'
                ? 'bg-white dark:bg-[#1C1B18] border-[#1F5E4B]/35 dark:border-[#34A07B]/40 text-[#191816] dark:text-[#F2EFE9]'
                : 'bg-white dark:bg-[#1C1B18] border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] p-1 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
