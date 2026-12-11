import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';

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
}
