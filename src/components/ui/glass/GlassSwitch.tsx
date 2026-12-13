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
 * Pure GPU-composited iOS Liquid Glass switch — silky translate3d thumb glide,
 * subtle specular rim, zero canvas or WebGL overhead.
 */
export function Switch({
  checked = false,
  onChange,
  label,
  description,
  color = '#1F5E4B',
  disabled = false,
  name,
}: GlassSwitchProps) {
  const id = useId();

  return (
    <div className="flex w-full items-center justify-between gap-4">
      {label ? (
        <label
          htmlFor={id}
          className={`flex min-w-0 flex-1 flex-col gap-0.5 select-none ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <span className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">{label}</span>
          {description ? (
            <span className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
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
        className={`group relative inline-flex h-[30px] w-[52px] shrink-0 cursor-pointer items-center rounded-full p-[3px] border transition-[background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
          checked
            ? 'border-black/10 dark:border-white/15 shadow-[inset_0_1px_2px_rgba(0,0,0,0.16)]'
            : 'border-black/10 dark:border-white/14 bg-black/[0.12] dark:bg-white/[0.16] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none block h-[22px] w-[26px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:w-[30px] ${
            checked ? 'translate-x-[18px] group-active:translate-x-[14px]' : 'translate-x-0'
          }`}
        />
      </SwitchControl>
    </div>
  );
}

export default Switch;
