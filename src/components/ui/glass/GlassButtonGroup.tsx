import React, { createContext, useContext, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import type { GlassMaterial } from './GlassButton';

export type GlassButtonGroupSize = 'sm' | 'md' | 'lg';

const SizeContext = createContext<GlassButtonGroupSize>('md');

export type GlassButtonGroupProps = {
  children?: ReactNode;
  material?: GlassMaterial;
  size?: GlassButtonGroupSize;
  className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>;

const groupHeights: Record<GlassButtonGroupSize, string> = {
  sm: 'h-10',
  md: 'h-11',
  lg: 'h-12',
};

const itemSizes: Record<GlassButtonGroupSize, string> = {
  sm: 'px-2.5 text-xs [&_svg]:size-3.5',
  md: 'px-3.5 text-sm [&_svg]:size-4',
  lg: 'px-4 text-[15px] [&_svg]:size-[18px]',
};

/**
 * Unified GPU-composited capsule button group with crisp hairline separators.
 */
export function GlassButtonGroup({
  children,
  material = 'tinted',
  size = 'md',
  className = '',
  ...rest
}: GlassButtonGroupProps) {
  const surface =
    material === 'clear'
      ? 'bg-white dark:bg-[#23221D]'
      : '';

  return (
    <SizeContext.Provider value={size}>
      <div
        role="toolbar"
        className={`inline-flex shrink-0 items-center overflow-hidden rounded-[10px] border border-[#DDD9CC] dark:border-[#37342C] shadow-[0_1px_2px_rgba(27,26,23,0.05)] dark:shadow-none ${groupHeights[size]} ${surface} ${className}`}
        {...rest}
      >
        {children}
      </div>
    </SizeContext.Provider>
  );
}

export type GlassButtonGroupItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children?: ReactNode;
};

export function GlassButtonGroupItem({
  children,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonGroupItemProps) {
  const size = useContext(SizeContext);
  return (
    <button
      type={type}
      className={`inline-flex h-full cursor-pointer items-center justify-center gap-1.5 font-medium whitespace-nowrap select-none outline-none transition-[background-color,color,transform] duration-150 hover:bg-black/[0.06] active:scale-[0.97] dark:hover:bg-white/[0.09] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1C5A45]/50 dark:focus-visible:ring-[#63B995]/50 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:shrink-0 ${itemSizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GlassButtonGroupSeparator({ className = '' }: { className?: string }) {
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      className={`h-4 w-px shrink-0 bg-black/[0.1] dark:bg-white/[0.14] ${className}`}
    />
  );
}
