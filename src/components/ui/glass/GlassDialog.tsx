import React, { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type HTMLAttributes, type ReactNode } from 'react';
import { lockDocumentScroll } from '@/lib/scrollLock';
import { registerBackLayer } from '@/lib/backLayers';
import { useVisualViewport } from '@/hooks/useVisualViewport';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  type AlertDialogProps,
} from '@ui-sdk/react/alert-dialog';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  type DialogProps,
} from '@ui-sdk/react/dialog';

const DialogCtx = createContext<{ alert: boolean; open: boolean }>({
  alert: false,
  open: false,
});

export type GlassDialogProps = (
  | (Omit<DialogProps, 'presentation'> & { alert?: false })
  | (AlertDialogProps & { alert: true })
) & {
  /**
   * Android Back pressed while open. Return true to handle it without
   * closing (e.g. show a discard confirmation); the dialog stays open
   * and the next Back press is intercepted again. Return false/void to
   * request close through onOpenChange as usual.
   */
  onBackRequest?: () => boolean;
};

export function GlassDialog(props: GlassDialogProps) {
  // Track open state here (controlled or not) so GlassDialogContent can lock
  // background scroll ONLY while the dialog is actually open. The content
  // wrapper stays mounted while closed in several views; locking on mount
  // froze page scrolling app-wide (see lib/scrollLock.ts).
  const [internalOpen, setInternalOpen] = useState(props.defaultOpen ?? false);
  const open = props.open ?? internalOpen;
  const handleOpenChange = (next: boolean, details: unknown) => {
    setInternalOpen(next);
    (props.onOpenChange as ((open: boolean, details: unknown) => void) | undefined)?.(
      next,
      details,
    );
  };

  // Android Back closes this dialog instead of exiting the app. The
  // epoch bump re-registers after a vetoed close (parent kept `open`
  // true, or onBackRequest handled it) so the next Back is caught too.
  const [backEpoch, setBackEpoch] = useState(0);
  const backHandlerRef = useRef<() => void>(() => {});
  backHandlerRef.current = () => {
    const handled = props.onBackRequest?.() === true;
    if (!handled) handleOpenChange(false, { reason: 'android-back' });
    setBackEpoch((e) => e + 1);
  };
  useEffect(() => {
    if (!open) return;
    return registerBackLayer(() => backHandlerRef.current());
  }, [open, backEpoch]);

  if (props.alert) {
    const { alert: _, onBackRequest: _back, ...rest } = props;
    return (
      <DialogCtx.Provider value={{ alert: true, open }}>
        <AlertDialog {...rest} open={open} onOpenChange={handleOpenChange} />
      </DialogCtx.Provider>
    );
  }
  const { alert: _, onBackRequest: _back, ...rest } = props;
  return (
    <DialogCtx.Provider value={{ alert: false, open }}>
      <Dialog {...rest} open={open} onOpenChange={handleOpenChange} />
    </DialogCtx.Provider>
  );
}

export type GlassDialogContentProps = {
  children?: ReactNode;
  className?: string;
  dim?: number;
  tint?: number;
  blur?: number;
} & Omit<ComponentProps<typeof DialogContent>, 'children' | 'className' | 'render'>;

const MOTION =
  'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.98] data-[starting-style]:translate-y-1 data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-150 motion-reduce:transition-none';

/**
 * modal dialog on accessible UI SDK top-layer primitives.
 * Deliberately NO backdrop-filter: a 40px blur over a near-full-screen panel
 * must re-raster on every scroll frame inside the dialog and was measured
 * dropping mobile scroll to ~32fps. The surface is opaque with
 * border, inset highlight, and shadow carrying the glass look instead —
 * visually near-identical, since the old 92% surface hid the blur anyway.
 */
export function GlassDialogContent({
  children,
  className = '',
  dim: _dim,
  tint: _tint,
  blur: _blur,
  ...rest
}: GlassDialogContentProps) {
  const { alert: isAlert, open } = useContext(DialogCtx);
  // Lock background scroll ONLY while open: without this, touch scrolling
  // inside the dialog chains to the page behind it on mobile, which feels
  // like the dialog is fighting the finger. This wrapper stays mounted
  // while closed in several views, so locking on mount (the old behavior)
  // froze page scrolling everywhere. Shared ref-counted lock composes
  // across nested dialogs and the guide drawer.
  useEffect(() => {
    if (!open) return;
    return lockDocumentScroll();
  }, [open]);
  const Backdrop = isAlert ? AlertDialogBackdrop : DialogBackdrop;
  const Content = isAlert ? AlertDialogContent : DialogContent;
  const defaultWidth = isAlert
    ? 'w-[min(22rem,calc(100%-2rem))]'
    : 'w-[min(30rem,calc(100%-2rem))]';

  // Keep the dialog (and its footer action) above the Android keyboard:
  // cap height to the visual viewport and shift up by half the covered
  // slice. 100svh stays the cap when no keyboard is open, so URL-bar
  // show/hide never relayouts the dialog mid-scroll.
  const vv = useVisualViewport();
  const keyboardShift =
    vv.keyboardOpen && typeof window !== 'undefined'
      ? vv.offsetTop + (vv.height - window.innerHeight) / 2
      : 0;

  return (
    <>
      <Backdrop className="fixed inset-0 m-0 size-auto border-0 bg-[#1B1A17]/40 dark:bg-black/60 p-0 transition-opacity duration-200 ease-out data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-150" />
      <Content
        style={{
          maxWidth:
            'calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 1rem)',
          maxHeight: vv.keyboardOpen
            ? `min(calc(${Math.round(vv.height)}px - 1rem), 46rem)`
            : 'min(calc(100svh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom)), 46rem)',
          ...(keyboardShift !== 0
            ? { transform: `translateY(${Math.round(keyboardShift)}px)` }
            : null),
        }}
        className={`fixed inset-0 m-auto flex h-fit flex-col gap-4 overflow-hidden rounded-[20px] border border-black/[0.08] bg-white px-6 py-5 text-[#1B1A17] shadow-[0_16px_40px_rgba(27,26,23,0.16),0_2px_8px_rgba(27,26,23,0.08)] outline-none dark:border-white/[0.1] dark:bg-[#1F1E1A] dark:text-[#ECE9E1] dark:shadow-[0_20px_48px_rgba(0,0,0,0.55)] ${defaultWidth} ${MOTION} ${className}`}
        {...rest}
      >
        {children}
      </Content>
    </>
  );
}

export function GlassDialogTitle({
  className = '',
  ...rest
}: ComponentProps<typeof DialogTitle>) {
  const { alert: isAlert } = useContext(DialogCtx);
  const Title = isAlert ? AlertDialogTitle : DialogTitle;
  return (
    <Title
      className={`text-[17px] font-semibold leading-snug tracking-[-0.018em] text-[#1B1A17] dark:text-[#ECE9E1] ${className}`}
      {...rest}
    />
  );
}

export function GlassDialogDescription({
  className = '',
  ...rest
}: ComponentProps<typeof DialogDescription>) {
  const { alert: isAlert } = useContext(DialogCtx);
  const Description = isAlert ? AlertDialogDescription : DialogDescription;
  return (
    <Description
      className={`text-sm leading-relaxed text-[#5E5A4F] dark:text-[#A8A294] ${className}`}
      {...rest}
    />
  );
}

export function GlassDialogFooter({
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mt-1 flex shrink-0 flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.09] ${className}`}
      {...rest}
    />
  );
}

export type GlassDialogCloseProps = {
  variant?: 'quiet' | 'solid' | 'destructive';
  className?: string;
} & Omit<ComponentProps<typeof DialogClose>, 'className' | 'render'>;

const closeVariants: Record<'quiet' | 'solid' | 'destructive', string> = {
  quiet:
    'bg-white hover:bg-[#F6F5F1] text-[#1B1A17] dark:bg-[#23221D] dark:hover:bg-[#31302B] dark:text-[#ECE9E1] border border-[#DDD9CC] dark:border-[#37342C]',
  solid:
    'bg-[#1C5A45] hover:bg-[#164A39] text-white dark:bg-[#226B52] dark:hover:bg-[#2A7A5E] border border-black/[0.08] dark:border-white/[0.12]',
  destructive:
    'bg-[#B3402E]/12 hover:bg-[#B3402E]/20 text-[#B3402E] dark:bg-[#E08A7A]/15 dark:hover:bg-[#E08A7A]/25 dark:text-[#E08A7A] border border-[#B3402E]/20 dark:border-[#E08A7A]/25',
};

export function GlassDialogClose({
  variant = 'quiet',
  className = '',
  ...rest
}: GlassDialogCloseProps) {
  const { alert: isAlert } = useContext(DialogCtx);
  const Close = isAlert ? AlertDialogClose : DialogClose;
  return (
    <Close
      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-[550] whitespace-nowrap outline-none transition-[background-color,transform] duration-150 select-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#1C5A45]/50 dark:focus-visible:ring-[#63B995]/50 disabled:cursor-not-allowed disabled:opacity-40 ${closeVariants[variant]} ${className}`}
      {...rest}
    />
  );
}
