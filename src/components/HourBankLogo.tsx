import { useId } from 'react';

interface HourBankMarkProps {
  className?: string;
}

export function HourBankMark({ className = 'w-7 h-7' }: HourBankMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `hb-bg-${uid}`;
  const creamId = `hb-cream-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="48" y1="32" x2="464" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#256F58" />
          <stop offset="100%" stopColor="#154436" />
        </linearGradient>
        <linearGradient
          id={creamId}
          x1="256"
          y1="120"
          x2="256"
          y2="390"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EAE5DC" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${bgId})`} />
      <rect
        x="20"
        y="20"
        width="472"
        height="472"
        rx="98"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
        strokeWidth="4"
      />
      <path
        d="M 164 122 H 348 Q 366 122 354 136 L 268 232 Q 256 245 244 232 L 158 136 Q 146 122 164 122 Z"
        fill={`url(#${creamId})`}
      />
      <rect x="210" y="262" width="92" height="28" rx="14" fill="#86EFAC" />
      <rect
        x="176"
        y="306"
        width="160"
        height="30"
        rx="15"
        fill={`url(#${creamId})`}
        fillOpacity="0.88"
      />
      <rect x="144" y="352" width="224" height="34" rx="17" fill={`url(#${creamId})`} />
    </svg>
  );
}

interface HourBankLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export function HourBankLogo({
  size = 'sm',
  showTagline = false,
  className = '',
}: HourBankLogoProps) {
  const markSize =
    size === 'lg' ? 'w-12 h-12' : size === 'md' ? 'w-9 h-9' : 'w-7 h-7';
  const titleClass =
    size === 'lg'
      ? 'text-2xl font-semibold tracking-tight'
      : size === 'md'
        ? 'text-lg font-semibold tracking-tight'
        : 'text-[17px] font-semibold tracking-tight';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <HourBankMark className={`${markSize} shadow-xs rounded-[22%]`} />
      <span className="flex flex-col text-left leading-none">
        <span
          className={`font-display text-[#191816] dark:text-[#F2EFE9] whitespace-nowrap ${titleClass}`}
        >
          HourBank
        </span>
        {showTagline ? (
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#5F5B53] dark:text-[#A39E93] whitespace-nowrap">
            Mastery Studio
          </span>
        ) : null}
      </span>
    </span>
  );
}
