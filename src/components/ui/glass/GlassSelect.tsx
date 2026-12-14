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
        className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
          className="h-11 w-full cursor-pointer appearance-none truncate rounded-full border border-black/[0.1] bg-[#F3F1EB] pr-10 pl-4 text-sm font-medium text-[#191816] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1px_3px_rgba(0,0,0,0.05)] outline-none select-none transition-[border-color,background-color,box-shadow] duration-150 hover:border-black/[0.18] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.13] dark:bg-[#161513] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.3)] dark:hover:border-white/[0.22] dark:focus-visible:ring-[#34A07B]/50"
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
