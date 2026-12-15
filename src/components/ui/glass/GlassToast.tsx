import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastAction {
  label: string;
  onAction?: () => void;
  onClick?: () => void;
}

export interface ToastOptions {
  duration?: number;
  action?: ToastAction;
}

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
  action?: ToastAction;
}

type Listener = (items: ToastItem[]) => void;

const listeners = new Set<Listener>();
let items: ToastItem[] = [];
const timers = new Map<string, number>();

function notify() {
  for (const listener of listeners) listener(items);
}

function removeToast(id: string) {
  const t = timers.get(id);
  if (t !== undefined) {
    window.clearTimeout(t);
    timers.delete(id);
  }
  items = items.filter((item) => item.id !== id);
  notify();
}

function addToast(message: string, tone: 'info' | 'success' | 'error', options?: ToastOptions) {
  const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const duration = options?.duration ?? 4000;
  items = [...items.slice(-2), { id, message, tone, action: options?.action }];
  notify();

  if (duration > 0 && typeof window !== 'undefined') {
    const handle = window.setTimeout(() => removeToast(id), duration);
    timers.set(id, handle);
  }
  return id;
}

function dismissAll() {
  for (const t of timers.values()) window.clearTimeout(t);
  timers.clear();
  items = [];
  notify();
}

export const toast = Object.assign(
  (message: string, options?: ToastOptions) => addToast(message, 'info', options),
  {
    success: (message: string, options?: ToastOptions) => addToast(message, 'success', options),
    error: (message: string, options?: ToastOptions) => addToast(message, 'error', options),
    info: (message: string, options?: ToastOptions) => addToast(message, 'info', options),
    dismiss: dismissAll,
  },
);

export interface GlassToasterProps {
  side?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  offset?: number;
  title?: string;
}

/**
 * Lightweight GPU-composited toast stack — zero WebGL canvases,
 * crisp pill presentation with Undo action support.
 */
export function GlassToaster({ offset = 84, title = 'Notifications' }: GlassToasterProps) {
  const [list, setList] = useState<ToastItem[]>(items);

  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  if (list.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={title}
      aria-live="polite"
      style={{ bottom: `calc(${offset}px + env(safe-area-inset-bottom))` }}
      className="pointer-events-none fixed right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] sm:left-auto z-50 flex flex-col items-end gap-2"
    >
      {list.map((item) => (
        <div
          key={item.id}
          role={item.tone === 'error' ? 'alert' : 'status'}
          className="pointer-events-auto flex w-full sm:w-auto sm:max-w-sm items-center gap-2.5 rounded-xl border border-black/[0.08] bg-[#23221D] px-3.5 py-2.5 text-[13px] font-medium text-[#F2F0E9] shadow-[0_10px_28px_rgba(27,26,23,0.22)] dark:border-white/[0.12] dark:bg-[#2E2C26] dark:text-[#ECE9E1] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)] hb-view-enter"
        >
          {item.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#7CC7A6]" />
          ) : item.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#E8A294]" />
          ) : (
            <Info className="w-4 h-4 shrink-0 text-[#A8A294]" />
          )}

          <span className="min-w-0 flex-1 leading-snug">{item.message}</span>

          {item.action ? (
            <button
              type="button"
              onClick={() => {
                (item.action?.onAction ?? item.action?.onClick)?.();
                removeToast(item.id);
              }}
              className="hb-hit-y shrink-0 cursor-pointer rounded-full bg-[#1C5A45]/12 dark:bg-[#63B995]/20 px-2.5 py-1 text-xs font-semibold text-[#A8A294] hover:bg-[#1C5A45]/20 dark:hover:bg-[#63B995]/30 transition-colors"
            >
              {item.action.label}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => removeToast(item.id)}
            aria-label="Dismiss notification"
            className="hb-hit-y shrink-0 cursor-pointer rounded-md p-1 opacity-60 hover:opacity-100 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
