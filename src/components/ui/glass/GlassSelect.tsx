import React, { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export type GlassSelectOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

export type GlassSelectProps = {
  label: ReactNode;
  options: GlassSelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  className?: string;
};

/** Flatten a rich option label (color dot + text) to plain text for <option>. */
function labelToText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(labelToText).join('');
  if (React.isValidElement(node)) {
    return labelToText((node.props as { children?: ReactNode }).children);
  }
  return '';
}

/**
 * Glass-styled native <select>.
 *
 * Deliberately native: the OS picker opens instantly on mobile, keyboard and
 * screen-reader behavior come for free, and it drops ~57 kB of popup
 * positioning code from the initial bundle compared with a custom dropdown.
 * The closed control keeps the same pill look as the rest of the system.
 */
export function GlassSelect({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  disabled,
  name,
  className = '',
}: GlassSelectProps) {
  const id = useId();
  const controlled = value !== undefined ? { value: value ?? '' } : {};
  const initial = defaultValue !== undefined ? { defaultValue: defaultValue ?? '' } : {};

  return (
    <div className={`flex w-64 flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={id}
        className="text-[13px] font-medium text-[#5E5A4F] dark:text-[#A8A294]"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          name={name}
          disabled={disabled}
          {...controlled}
          {...initial}
          onChange={(e) => onValueChange?.(e.target.value === '' ? null : e.target.value)}
          className="min-h-11 w-full cursor-pointer appearance-none truncate rounded-[10px] border border-[#DDD9CC] bg-white py-2 pr-10 pl-3.5 text-base sm:text-sm font-medium text-[#1B1A17] shadow-[0_1px_2px_rgba(27,26,23,0.04)] outline-none select-none transition-[border-color,background-color,box-shadow] duration-150 hover:border-black/[0.18] focus-visible:ring-2 focus-visible:ring-[#1C5A45]/45 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#37342C] dark:bg-[#1B1A17] dark:text-[#ECE9E1] dark:shadow-none dark:hover:border-white/[0.22] dark:focus-visible:ring-[#63B995]/50"
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {labelToText(o.label)}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 opacity-60"
        />
      </div>
    </div>
  );
}

export default GlassSelect;
