import React, { type ReactNode } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select';
import { Check, ChevronDown } from 'lucide-react';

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

/**
 * Pure GPU-composited Liquid Glass select dropdown built on accessible UI SDK primitives.
 * Zero WebGL canvases, zero DOM snapshots, instant open/close with native backdrop-blur glass.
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
  const controlled = value !== undefined ? { value } : {};
  const initial = defaultValue !== undefined ? { defaultValue } : {};

  return (
    <Select
      {...controlled}
      {...initial}
      onValueChange={(next: unknown) => onValueChange?.((next as string | null) ?? null)}
      placeholder={placeholder}
      disabled={disabled}
      name={name}
    >
      <div className={`flex w-64 flex-col gap-1.5 ${className}`}>
        <SelectLabel className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
          {label}
        </SelectLabel>
        <SelectTrigger className="flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-full border border-black/[0.1] bg-[#F3F1EB] pr-3.5 pl-4 text-sm font-medium text-[#191816] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1px_3px_rgba(0,0,0,0.05)] outline-none select-none transition-[border-color,background-color,box-shadow,transform] duration-150 hover:border-black/[0.18] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/45 dark:focus-visible:ring-[#34A07B]/50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.13] dark:bg-[#161513] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.3)] dark:hover:border-white/[0.22]">
          <span className="min-w-0 truncate text-left">
            <SelectValue />
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden="true" />
        </SelectTrigger>
      </div>

      <SelectContent
        sideOffset={8}
        className="z-50 w-[var(--anchor-width)] min-w-[var(--anchor-width)] overflow-hidden rounded-[24px] border border-black/[0.1] bg-white/[0.9] p-1.5 text-sm text-[#191816] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_rgba(0,0,0,0.14)] backdrop-blur-2xl backdrop-saturate-[180%] outline-none transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 dark:border-white/[0.14] dark:bg-[#1B1A18]/[0.92] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_48px_rgba(0,0,0,0.52)]"
      >
        <SelectList className="max-h-72 overflow-y-auto overscroll-contain rounded-[18px] outline-none space-y-0.5">
          {options.map((o) => (
            <SelectItem
              key={o.value}
              value={o.value}
              disabled={o.disabled}
              className="group relative flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-2 font-medium outline-none select-none transition-colors duration-100 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/[0.06] data-[selected]:font-semibold data-[selected]:text-[#1F5E4B] dark:data-[highlighted]:bg-white/[0.09] dark:data-[selected]:text-[#6EE7B7]"
            >
              <span className="truncate">{o.label}</span>
              <Check
                aria-hidden="true"
                className="w-4 h-4 shrink-0 opacity-0 group-data-[selected]:opacity-100 text-[#1F5E4B] dark:text-[#6EE7B7]"
              />
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}

export default GlassSelect;
