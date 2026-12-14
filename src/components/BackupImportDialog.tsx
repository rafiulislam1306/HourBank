import { lazy, Suspense, useEffect, useState } from 'react';
import type { BackupImportMode, BackupImportPlan, ParsedBackup } from '../lib/backup';
import { GlassButton } from '@/components/ui/glass/GlassButton';

export interface BackupImportDialogProps {
  open: boolean;
  backup: ParsedBackup | null;
  mergePlan: BackupImportPlan | null;
  replacePlan: BackupImportPlan | null;
  currentCounts: { categories: number; banks: number; sessions: number };
  isCloudMode: boolean;
  busy: boolean;
  onExportFirst: () => void;
  onConfirm: (mode: BackupImportMode) => void;
  onCancel: () => void;
}

function countLine(counts: { categories: number; banks: number; sessions: number }): string {
  return `${counts.banks} Mastery Bank${counts.banks === 1 ? '' : 's'} · ${counts.sessions} session${counts.sessions === 1 ? '' : 's'} · ${counts.categories} categor${counts.categories === 1 ? 'y' : 'ies'}`;
}

// Heavy dialog primitive loads only when an import preview is first shown.
const BackupImportDialogInner = lazy(async () => {
  const m = await import('@/components/ui/glass/GlassDialog');
  const {
    GlassDialog,
    GlassDialogContent,
    GlassDialogDescription,
    GlassDialogFooter,
    GlassDialogTitle,
  } = m;

  return {
    default: function Inner(props: BackupImportDialogProps) {
      const {
        open,
        backup,
        mergePlan,
        replacePlan,
        currentCounts,
        isCloudMode,
        busy,
        onExportFirst,
        onConfirm,
        onCancel,
      } = props;
      const [mode, setMode] = useState<BackupImportMode>('merge');
      useEffect(() => {
        if (open) setMode('merge');
      }, [open, backup]);

      if (!backup || !mergePlan || !replacePlan) return null;
      const exportedLabel = backup.exportedAt
        ? new Date(backup.exportedAt).toLocaleString(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'an older HourBank export';

      const optionClass = (selected: boolean) =>
        `flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 ${
          selected
            ? 'border-[#1F5E4B]/50 bg-[#E9EFEA] dark:border-[#34A07B]/50 dark:bg-[#22332B]'
            : 'border-black/[0.09] bg-white/60 hover:bg-white/90 dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:bg-white/[0.09]'
        }`;

      return (
        <GlassDialog
          open={open}
          onOpenChange={(next) => {
            if (!next && !busy) onCancel();
          }}
        >
          <GlassDialogContent className="w-[min(28rem,calc(100%-2rem))]">
            <GlassDialogTitle>Import this backup?</GlassDialogTitle>
            <GlassDialogDescription>
              Backup from {exportedLabel}: {countLine(backup.counts)}. Your current{' '}
              {isCloudMode ? 'cloud' : 'local'} workspace has {countLine(currentCounts)}.
            </GlassDialogDescription>

            <div role="radiogroup" aria-label="Import mode" className="space-y-2.5">
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'merge'}
                onClick={() => setMode('merge')}
                className={optionClass(mode === 'merge')}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    mode === 'merge'
                      ? 'border-[#1F5E4B] dark:border-[#34A07B]'
                      : 'border-black/25 dark:border-white/30'
                  }`}
                >
                  {mode === 'merge' ? (
                    <span className="size-2.5 rounded-full bg-[#1F5E4B] dark:bg-[#34A07B]" />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    Merge — recommended
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[#5F5B53] dark:text-[#A39E93]">
                    Adds {mergePlan.added.total} missing record
                    {mergePlan.added.total === 1 ? '' : 's'} and keeps everything you already
                    have. Records that already exist are never overwritten
                    {mergePlan.skipped.categories + mergePlan.skipped.banks + mergePlan.skipped.sessions > 0
                      ? ` (${mergePlan.skipped.categories + mergePlan.skipped.banks + mergePlan.skipped.sessions} already present)`
                      : ''}
                    . Current preferences stay as they are.
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === 'replace'}
                onClick={() => setMode('replace')}
                className={optionClass(mode === 'replace')}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    mode === 'replace'
                      ? 'border-[#B91C1C] dark:border-[#F87171]'
                      : 'border-black/25 dark:border-white/30'
                  }`}
                >
                  {mode === 'replace' ? (
                    <span className="size-2.5 rounded-full bg-[#B91C1C] dark:bg-[#F87171]" />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#B91C1C] dark:text-[#F87171]">
                    Replace everything
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[#5F5B53] dark:text-[#A39E93]">
                    Your workspace becomes exactly this backup. This removes{' '}
                    {replacePlan.removed.banks} bank{replacePlan.removed.banks === 1 ? '' : 's'},{' '}
                    {replacePlan.removed.sessions} session
                    {replacePlan.removed.sessions === 1 ? '' : 's'}, and{' '}
                    {replacePlan.removed.categories} categor
                    {replacePlan.removed.categories === 1 ? 'y' : 'ies'} that are not in the
                    backup, and applies the backup&apos;s preferences. This cannot be undone.
                  </span>
                </span>
              </button>
            </div>

            <GlassDialogFooter>
              <button
                type="button"
                onClick={onExportFirst}
                disabled={busy}
                className="mr-auto inline-flex h-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-semibold text-[#1F5E4B] outline-none transition-colors hover:bg-[#E9EFEA] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 disabled:opacity-40 dark:text-[#6EE7B7] dark:hover:bg-[#22332B]"
              >
                Export current first
              </button>
              <GlassButton
                size="md"
                material="tinted"
                onClick={onCancel}
                disabled={busy}
                className="bg-[#ECE9E1] text-[#191816] dark:bg-[#272622] dark:text-[#F2EFE9]"
              >
                Cancel
              </GlassButton>
              <GlassButton
                size="md"
                material="tinted"
                onClick={() => onConfirm(mode)}
                disabled={busy}
                className={
                  mode === 'replace'
                    ? 'bg-[#B91C1C] text-white dark:bg-[#991B1B]'
                    : 'bg-[#1F5E4B] text-white dark:bg-[#1E6E56]'
                }
              >
                {busy ? 'Importing…' : mode === 'merge' ? 'Merge Backup' : 'Replace Workspace'}
              </GlassButton>
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      );
    },
  };
});

export function BackupImportDialog(props: BackupImportDialogProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (props.open) setMounted(true);
  }, [props.open]);
  if (!mounted && !props.open) return null;
  return (
    <Suspense fallback={null}>
      <BackupImportDialogInner {...props} />
    </Suspense>
  );
}
