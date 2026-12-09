import { useEffect } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-4">
        <h2
          id="confirm-dialog-title"
          className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9]"
        >
          {title}
        </h2>
        <p className="text-sm text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
          {description}
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium rounded-lg text-white focus-visible:outline-none focus-visible:ring-2 transition-colors whitespace-nowrap ${
              destructive
                ? 'bg-[#B91C1C] hover:bg-[#991B1B] focus-visible:ring-[#B91C1C]/45'
                : 'bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
