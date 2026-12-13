import React, { createContext, useContext, type ComponentProps, type HTMLAttributes, type ReactNode } from 'react';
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

const AlertCtx = createContext(false);

export type GlassDialogProps =
  | (Omit<DialogProps, 'presentation'> & { alert?: false })
  | (AlertDialogProps & { alert: true });

export function GlassDialog(props: GlassDialogProps) {
  if (props.alert) {
    const { alert: _, ...rest } = props;
    return (
      <AlertCtx.Provider value={true}>
        <AlertDialog {...rest} />
      </AlertCtx.Provider>
    );
  }
  const { alert: _, ...rest } = props;
  return (
    <AlertCtx.Provider value={false}>
      <Dialog {...rest} />
    </AlertCtx.Provider>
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
  'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.95] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-150 motion-reduce:transition-none';

/**
 * Pure GPU-composited frosted Liquid Glass modal dialog built on accessible UI SDK top-layer primitives.
 * Zero WebGL canvases or DOM snapshots — opens and closes instantaneously at 60–120fps.
 */
export function GlassDialogContent({
  children,
  className = '',
  dim: _dim,
  tint: _tint,
  blur: _blur,
  ...rest
}: GlassDialogContentProps) {
  const isAlert = useContext(AlertCtx);
  const Backdrop = isAlert ? AlertDialogBackdrop : DialogBackdrop;
  const Content = isAlert ? AlertDialogContent : DialogContent;
  const defaultWidth = isAlert
    ? 'w-[min(22rem,calc(100%-2rem))]'
    : 'w-[min(30rem,calc(100%-2rem))]';

  return (
    <>
      <Backdrop className="fixed inset-0 m-0 size-auto border-0 bg-black/35 dark:bg-black/55 backdrop-blur-[4px] p-0 transition-opacity duration-200 ease-out data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-150" />
      <Content
        className={`fixed inset-0 m-auto flex h-fit max-h-[min(calc(100dvh-2rem),46rem)] flex-col gap-4 overflow-hidden rounded-[32px] border border-black/[0.1] bg-white/[0.92] px-6 py-5 text-[#191816] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_24px_64px_rgba(0,0,0,0.18)] backdrop-blur-2xl backdrop-saturate-[180%] outline-none dark:border-white/[0.14] dark:bg-[#1B1A18]/[0.94] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_28px_72px_rgba(0,0,0,0.6)] ${defaultWidth} ${MOTION} ${className}`}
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
  const isAlert = useContext(AlertCtx);
  const Title = isAlert ? AlertDialogTitle : DialogTitle;
  return (
    <Title
      className={`text-lg font-semibold leading-snug tracking-[-0.015em] text-[#191816] dark:text-[#F2EFE9] ${className}`}
      {...rest}
    />
  );
}

export function GlassDialogDescription({
  className = '',
  ...rest
}: ComponentProps<typeof DialogDescription>) {
  const isAlert = useContext(AlertCtx);
  const Description = isAlert ? AlertDialogDescription : DialogDescription;
  return (
    <Description
      className={`text-sm leading-relaxed text-[#5F5B53] dark:text-[#A39E93] ${className}`}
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
      className={`mt-1 flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.09] ${className}`}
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
    'bg-[#ECE9E1] hover:bg-[#E2DFD5] text-[#191816] dark:bg-[#272622] dark:hover:bg-[#31302B] dark:text-[#F2EFE9] border border-black/[0.07] dark:border-white/[0.1]',
  solid:
    'bg-[#1F5E4B] hover:bg-[#184B3C] text-white dark:bg-[#1E6E56] dark:hover:bg-[#248064] border border-black/[0.08] dark:border-white/[0.12]',
  destructive:
    'bg-[#B91C1C]/12 hover:bg-[#B91C1C]/20 text-[#B91C1C] dark:bg-[#F87171]/15 dark:hover:bg-[#F87171]/25 dark:text-[#F87171] border border-[#B91C1C]/20 dark:border-[#F87171]/25',
};

export function GlassDialogClose({
  variant = 'quiet',
  className = '',
  ...rest
}: GlassDialogCloseProps) {
  const isAlert = useContext(AlertCtx);
  const Close = isAlert ? AlertDialogClose : DialogClose;
  return (
    <Close
      className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap outline-none transition-[background-color,transform] duration-150 select-none active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 disabled:cursor-not-allowed disabled:opacity-40 ${closeVariants[variant]} ${className}`}
      {...rest}
    />
  );
}
