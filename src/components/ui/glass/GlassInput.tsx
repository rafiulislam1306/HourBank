import React, { useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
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
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'onChange'> & {
  onValueChange?: (value: string) => void;
};

const sizes: Record<GlassInputSize, { h: number; pad: number; text: string; icon: string }> = {
  sm: { h: 36, pad: 12, text: 'text-[16px] sm:text-[13px]', icon: '[&_svg]:size-3.5' },
  md: { h: 44, pad: 14, text: 'text-[16px] sm:text-sm', icon: '[&_svg]:size-4' },
  lg: { h: 48, pad: 16, text: 'text-[16px]', icon: '[&_svg]:size-[18px]' },
};

/**
 * input field on a native <input>: pill border,
 * specular inner sheen, clear button, no UI-kit runtime cost.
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
  type = 'text',
  inputMode,
  enterKeyHint,
  autoCapitalize,
  autoComplete,
  className = '',
  inputClassName = '',
  ...rest
}: GlassInputProps) {
  // Android keyboard defaults: numeric pad for numbers, a sensible
  // enter-key label, and no autocapitalize surprises in search/email.
  // Every default is overridable per field.
  const resolvedInputMode =
    inputMode ??
    (type === 'number'
      ? 'numeric'
      : type === 'search'
        ? 'search'
        : type === 'email'
          ? 'email'
          : type === 'tel'
            ? 'tel'
            : type === 'url'
              ? 'url'
              : undefined);
  const resolvedEnterKeyHint =
    enterKeyHint ?? (type === 'number' ? 'done' : type === 'search' ? 'search' : undefined);
  const resolvedAutoCapitalize =
    autoCapitalize ?? (type === 'search' || type === 'email' || type === 'url' ? 'none' : undefined);
  const s = sizes[size];
  const inputRef = useRef<HTMLInputElement>(null);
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
      ? 'bg-white dark:bg-[#1B1A17] text-[#1B1A17] dark:text-[#ECE9E1]'
      : '';

  const handleClear = () => {
    setHasText(false);
    onValueChange?.('');
    inputRef.current?.focus();
  };

  return (
    <div
      style={{ height: s.h, paddingLeft: s.pad, paddingRight: showClear ? 6 : s.pad }}
      className={`hb-input-shell relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-[10px] border border-[#DDD9CC] dark:border-[#37342C] shadow-[0_1px_2px_rgba(27,26,23,0.04)] dark:shadow-none transition-[border-color,box-shadow,background-color] duration-150 focus-within:border-[#1C5A45]/70 dark:focus-within:border-[#63B995]/70 focus-within:ring-[3px] focus-within:ring-[#1C5A45]/15 dark:focus-within:ring-[#63B995]/20 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40 ${s.text} ${s.icon} ${width} ${defaultSurface} ${className}`}
    >
      {start ? (
        <span className="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none">
          {start}
        </span>
      ) : null}

      <input
        ref={inputRef}
        type={type}
        inputMode={resolvedInputMode}
        enterKeyHint={resolvedEnterKeyHint}
        autoCapitalize={resolvedAutoCapitalize}
        autoComplete={autoComplete ?? 'off'}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(e) => {
          setHasText(e.target.value !== '');
          onValueChange?.(e.target.value);
        }}
        className={`h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-[#736E60] dark:placeholder:text-[#8A8474] disabled:cursor-not-allowed ${inputClassName}`}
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
          className="hb-hit-y inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.07] dark:bg-white/[0.12] text-current/70 hover:bg-black/[0.12] dark:hover:bg-white/[0.18] hover:text-current transition-[transform,background-color] duration-150 active:scale-90"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export default GlassInput;
