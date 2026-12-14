interface HourBankMarkProps {
  className?: string;
}

/**
 * HourBank mark: an hourglass funnel emptying into banked layers.
 * Flat pine + cream, no gradients — legible from 16px favicon to splash.
 */
export function HourBankMark({ className = 'w-7 h-7' }: HourBankMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="512" height="512" rx="112" fill="#1C5A45" />
      {/* Funnel: time flowing in */}
      <path d="M156 118h200l-72 104a16 16 0 0 1-24 0L156 118Z" fill="#F4F1E8" />
      {/* Banked layers, widening as hours accumulate */}
      <rect x="216" y="268" width="80" height="30" rx="6" fill="#F4F1E8" fillOpacity="0.55" />
      <rect x="184" y="318" width="144" height="32" rx="6" fill="#F4F1E8" fillOpacity="0.78" />
      <rect x="148" y="370" width="216" height="34" rx="6" fill="#F4F1E8" />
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
    size === 'lg' ? 'w-11 h-11' : size === 'md' ? 'w-8 h-8' : 'w-7 h-7';
  const titleClass =
    size === 'lg'
      ? 'text-[22px] font-semibold'
      : size === 'md'
        ? 'text-[17px] font-semibold'
        : 'text-[16px] font-semibold';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <HourBankMark className={`${markSize} rounded-[22%]`} />
      <span className="flex flex-col text-left leading-none">
        <span
          className={`font-display tracking-[-0.03em] text-[#1B1A17] dark:text-[#ECE9E1] whitespace-nowrap ${titleClass}`}
        >
          HourBank
        </span>
        {showTagline ? (
          <span className="mt-1.5 text-[11px] font-medium tracking-[0.08em] uppercase text-[#736E60] dark:text-[#8A8474] whitespace-nowrap">
            Mastery Studio
          </span>
        ) : null}
      </span>
    </span>
  );
}
