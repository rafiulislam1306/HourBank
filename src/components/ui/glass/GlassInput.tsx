import React, { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Input, InputGroup, createInputController } from '@ui-sdk/react/input';
import { X } from 'lucide-react';
import type { GlassMaterial } from './GlassButton';

export type GlassInputSize = 'sm' | 'md' | 'lg';

export type GlassInputProps = {
  size?: GlassInputSize;
  start?: ReactNode;
  end?: ReactNode;
  clearable?: boolean;
  clearLabel?: string;
  material?: GlassMaterial;
  className?: string;
  inputClassName?: string;
} & Omit<ComponentProps<typeof Input>, 'className' | 'size' | 'render'>;

const sizes: Record<GlassInputSize, { h: number; pad: number; text: string; icon: string }> = {
  sm: { h: 36, pad: 12, text: 'text-[16px] sm:text-[13px]', icon: '[&_svg]:size-3.5' },
  md: { h: 44, pad: 14, text: 'text-[16px] sm:text-sm', icon: '[&_svg]:size-4' },
  lg: { h: 48, pad: 16, text: 'text-[16px]', icon: '[&_svg]:size-[18px]' },
};

/**
 * Pure GPU-composited Liquid Glass input field — crisp frosted pill border,
 * specular inner sheen, smooth clear button, zero WebGL canvases.
 */
export function GlassInput({
  size = 'md',
  start,
  end,
  clearable = true,
  clearLabel = 'Clear',
  material = 'tinted',
  value,
  defaultValue,
  onValueChange,
  disabled,
  readOnly,
  className = '',
  inputClassName = '',
  ...rest
}: GlassInputProps) {
  const s = sizes[size];
  const controllerRef = useRef(createInputController());
  const [hasText, setHasText] = useState(() => {
    const initial = value ?? defaultValue;
    return initial !== undefined && initial !== null && String(initial) !== '';
  });

  const showClear =
    clearable &&
    !disabled &&
    !readOnly &&
    (value !== undefined ? String(value) !== '' : hasText);

  const width = /(^|\s)!?(w-|max-w-full)/.test(className) ? '' : 'w-72 max-w-full';
  const defaultSurface =
    material === 'clear'
      ? 'bg-white/80 dark:bg-[#171614]/85 text-[#191816] dark:text-[#F2EFE9]'
      : '';

  const handleClear = () => {
    controllerRef.current.clear();
    setHasText(false);
    onValueChange?.('', { reason: 'clear' } as never);
    controllerRef.current.focus();
  };

  return (
    <InputGroup
      style={{ height: s.h, paddingLeft: s.pad, paddingRight: showClear ? 6 : s.pad }}
      className={`relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full border border-black/[0.1] dark:border-white/[0.13] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04),0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.35),0_1px_0_rgba(255,255,255,0.06)] transition-[border-color,box-shadow,background-color] duration-150 focus-within:border-[#1F5E4B]/60 dark:focus-within:border-[#34A07B]/65 focus-within:ring-2 focus-within:ring-[#1F5E4B]/20 dark:focus-within:ring-[#34A07B]/25 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40 ${s.text} ${s.icon} ${width} ${defaultSurface} ${className}`}
    >
      {start ? (
        <span className="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none">
          {start}
        </span>
      ) : null}

      <Input
        controller={controllerRef.current}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        readOnly={readOnly}
        onValueChange={(next, details) => {
          setHasText(next !== '');
          onValueChange?.(next, details);
        }}
        className={`h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/45 disabled:cursor-not-allowed ${inputClassName}`}
        {...rest}
      />

      {end ? (
        <span className="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none">
          {end}
        </span>
      ) : null}

      {showClear ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label={clearLabel}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.07] dark:bg-white/[0.12] text-current/70 hover:bg-black/[0.12] dark:hover:bg-white/[0.18] hover:text-current transition-[transform,background-color] duration-150 active:scale-90"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </InputGroup>
  );
}

export default GlassInput;
