import React, { useId } from 'react';
import { Switch as SwitchControl } from '@ui-sdk/react/switch';

export type GlassSwitchProps = {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  description?: string;
  theme?: 'light' | 'dark';
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  labelSide?: 'left' | 'right';
  disabled?: boolean;
  name?: string;
};

/**
 * Pure GPU-composited iOS switch — silky translate3d thumb glide,
 * subtle specular rim, zero canvas or WebGL overhead.
 */
export function Switch({
  checked = false,
  onChange,
  label,
  description,
  color = '#1C5A45',
  disabled = false,
  name,
}: GlassSwitchProps) {
  const id = useId();

  return (
    <div className="flex min-h-12 w-full items-center justify-between gap-4">
      {label ? (
        <label
          htmlFor={id}
          className={`flex min-w-0 flex-1 flex-col gap-0.5 select-none ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <span className="text-sm font-medium text-[#1B1A17] dark:text-[#ECE9E1]">{label}</span>
          {description ? (
            <span className="text-xs text-[#5E5A4F] dark:text-[#A8A294] leading-relaxed">
              {description}
            </span>
          ) : null}
        </label>
      ) : null}

      <SwitchControl
        id={id}
        name={name}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next: boolean) => onChange?.(next)}
        style={checked ? { backgroundColor: color } : undefined}
        className={`group relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full p-[3px] border transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-2 focus-visible:ring-[#1C5A45]/50 dark:focus-visible:ring-[#63B995]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
          checked
            ? 'border-black/10 dark:border-white/15'
            : 'border-transparent bg-[#D8D4C8] dark:bg-[#3A382F]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none block h-[25px] w-[25px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:w-[29px] ${
            checked ? 'translate-x-[20px] group-active:translate-x-[16px]' : 'translate-x-0'
          }`}
        />
      </SwitchControl>
    </div>
  );
}

export default Switch;
