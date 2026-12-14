import React from 'react';

export interface StudioCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Lightweight GPU-composited card surface matching HourBank's aesthetic
 * without per-card CPU DOM snapshots or scroll listeners. True real-time WebGL2 `clear` glass
 * is reserved for floating overlays (top bar, bottom dock, drawers, popups).
 */
export function StudioCard({ children, className = '', ...rest }: StudioCardProps) {
  const hasRounded = /(^|\s)!?rounded-/.test(className);
  const corners = hasRounded ? '' : 'rounded-2xl';

  return (
    <div
      className={`relative ${corners} border border-[#E2DFD4] bg-white text-[#1B1A17] shadow-[0_1px_2px_rgba(27,26,23,0.04)] dark:border-[#2C2A24] dark:bg-[#1B1A17] dark:text-[#ECE9E1] dark:shadow-none ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Shared tinted surface class for secondary buttons (zero DOM snapshots). */
export const SECONDARY_GLASS_BTN =
  'bg-[#EFEDE6] dark:bg-[#23221D] text-[#1B1A17] dark:text-[#ECE9E1]';

/** Shared tinted surface class for inputs (keeps droplet clear button, zero DOM snapshots). */
export const TINTED_GLASS_INPUT =
  'bg-white dark:bg-[#1B1A17] text-[#1B1A17] dark:text-[#ECE9E1]';
