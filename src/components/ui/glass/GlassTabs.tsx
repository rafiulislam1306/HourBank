import React, { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control';

export type GlassTabOption<T extends string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  'aria-label'?: string;
};

export type GlassTabsProps<T extends string> = {
  options: readonly GlassTabOption<T>[];
  value: T | null;
  onValueChange: (value: T) => void;
  'aria-label': string;
  orientation?: 'horizontal' | 'vertical';
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  highlightClassName?: string;
  className?: string;
};

const sizes = {
  sm: 'h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5',
  md: 'h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4',
  lg: 'h-10 px-4 text-sm gap-2 [&_svg]:size-4',
};

const stacked = {
  sm: 'rounded-[18px]',
  md: 'rounded-[20px]',
  lg: 'rounded-[24px]',
};

/**
 * Pure GPU-composited sliding Liquid Glass segmented control.
 * Moves the sculpted active pill via hardware-accelerated transform with zero WebGL/canvas cost.
 */
export function GlassTabs<T extends string>({
  options,
  value,
  onValueChange,
  orientation = 'horizontal',
  name,
  size = 'md',
  highlightClassName = 'bg-white dark:bg-[#2C2A24]',
  className = '',
  ...aria
}: GlassTabsProps<T>) {
  const vertical = orientation === 'vertical';
  const corners = /(^|\s)!?rounded-/.test(className)
    ? ''
    : vertical
      ? stacked[size]
      : 'rounded-full';

  const trackRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const hasMeasuredRef = useRef(false);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const activeEl = track.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
    if (!activeEl) {
      setPill(null);
      return;
    }
    setPill({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
    });
    hasMeasuredRef.current = true;
  }, []);

  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    return () => ro.disconnect();
  }, [measure, value, options.length]);

  return (
    <SegmentedControl<T>
      ref={trackRef}
      aria-label={aria['aria-label']}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      orientation={orientation}
      name={name}
      className={`relative isolate inline-flex ${vertical ? 'flex-col items-stretch' : 'items-center'} gap-1 ${corners} bg-black/[0.055] dark:bg-white/[0.08] p-1 border border-black/[0.05] dark:border-white/[0.07] shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)] ${className}`}
    >
      {pill ? (
        <span
          aria-hidden="true"
          style={{
            width: pill.width,
            height: pill.height,
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
          }}
          className={`pointer-events-none absolute left-0 top-0 z-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_10px_rgba(0,0,0,0.35)] border border-black/[0.05] dark:border-white/[0.1] ${
            hasMeasuredRef.current
              ? 'transition-[transform,width,height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
              : ''
          } ${highlightClassName}`}
        />
      ) : null}

      {options.map((o) => {
        const selected = o.value === value;
        return (
          <SegmentedControlItem
            key={o.value}
            value={o.value}
            aria-label={o['aria-label']}
            className={`relative z-10 inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 [&_svg]:shrink-0 ${sizes[size]} ${
              selected
                ? 'text-[#191816] dark:text-[#F2EFE9]'
                : 'text-[#5F5B53] hover:text-[#191816] dark:text-[#A39E93] dark:hover:text-[#F2EFE9]'
            }`}
          >
            {o.icon ? <span className="flex">{o.icon}</span> : null}
            {o.label !== undefined && o.label !== null && o.label !== '' ? (
              <span>{o.label}</span>
            ) : null}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}

export default GlassTabs;
