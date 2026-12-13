import React from 'react';

export interface StudioCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Lightweight GPU-composited frosted card surface matching HourBank's Liquid Glass aesthetic
 * without per-card CPU DOM snapshots or scroll listeners. True real-time WebGL2 `clear` glass
 * is reserved for floating overlays (top bar, bottom dock, drawers, popups).
 */
export function StudioCard({ children, className = '', ...rest }: StudioCardProps) {
  const hasRounded = /(^|\s)!?rounded-/.test(className);
  const corners = hasRounded ? '' : 'rounded-[28px]';

  return (
    <div
      className={`relative ${corners} border border-black/[0.08] bg-white/[0.86] text-[#191816] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_10px_28px_rgba(0,0,0,0.06),0_2px_6px_rgba(0,0,0,0.03)] dark:border-white/[0.11] dark:bg-[#1E1D1B]/[0.92] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_32px_rgba(0,0,0,0.36)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Shared tinted surface class for secondary Liquid Glass buttons (zero DOM snapshots). */
export const SECONDARY_GLASS_BTN =
  'bg-[#ECE9E1] dark:bg-[#272622] text-[#191816] dark:text-[#F2EFE9]';

/** Shared tinted surface class for Liquid Glass inputs (keeps droplet clear button, zero DOM snapshots). */
export const TINTED_GLASS_INPUT =
  'bg-[#F3F1EB] dark:bg-[#151412] text-[#191816] dark:text-[#F2EFE9]';
