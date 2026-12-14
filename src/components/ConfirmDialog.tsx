import { lazy, Suspense, useEffect, useState } from 'react';

// The dialog primitive is heavy; load it only when a confirmation is first
// needed instead of on every first paint. Stays mounted afterwards so the
// close animation still runs.
const GlassDialogParts = lazy(async () => {
  const m = await import('@/components/ui/glass/GlassDialog');
  return {
    default: function ConfirmDialogInner(props: ConfirmDialogProps) {
      const {
        GlassDialog,
        GlassDialogClose,
        GlassDialogContent,
        GlassDialogDescription,
        GlassDialogFooter,
        GlassDialogTitle,
      } = m;
      const {
        open,
        title,
        description,
        confirmLabel = 'Confirm',
        destructive = false,
        secondaryLabel,
        onSecondary,
        onConfirm,
        onCancel,
      } = props;
      return (
        <GlassDialog
          alert
          open={open}
          onOpenChange={(next) => {
            if (!next) onCancel();
          }}
        >
          <GlassDialogContent className="w-[min(24rem,calc(100%-2rem))]">
            <GlassDialogTitle>{title}</GlassDialogTitle>
            <GlassDialogDescription>{description}</GlassDialogDescription>
            <GlassDialogFooter>
              {secondaryLabel && onSecondary ? (
                <button
                  type="button"
                  onClick={onSecondary}
                  className="mr-auto inline-flex h-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-semibold text-[#1F5E4B] outline-none transition-colors hover:bg-[#E9EFEA] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:text-[#6EE7B7] dark:hover:bg-[#22332B]"
                >
                  {secondaryLabel}
                </button>
              ) : null}
              <GlassDialogClose variant="quiet" onClick={onCancel}>
                Cancel
              </GlassDialogClose>
              <GlassDialogClose
                variant={destructive ? 'destructive' : 'solid'}
                onClick={onConfirm}
                className={
                  destructive
                    ? ''
                    : '!bg-[#1F5E4B] hover:!bg-[#184B3C] dark:!bg-[#1E6E56] dark:hover:!bg-[#248064] !text-white'
                }
              >
                {confirmLabel}
              </GlassDialogClose>
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      );
    },
  };
});

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** Optional extra action (e.g. "Export backup first"); dialog stays open. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (props.open) setMounted(true);
  }, [props.open]);
  if (!mounted && !props.open) return null;
  return (
    <Suspense fallback={null}>
      <GlassDialogParts {...props} />
    </Suspense>
  );
}
