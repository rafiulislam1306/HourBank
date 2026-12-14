import React, { Children, cloneElement, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';

export type GlassMaterial = 'clear' | 'tinted';
export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export type GlassButtonProps = {
  children?: ReactNode;
  material?: GlassMaterial;
  size?: GlassButtonSize;
  icon?: ReactNode;
  iconPosition?: 'start' | 'end';
  tint?: number;
  pull?: boolean;
  asChild?: boolean;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>;

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3 text-[13px] [&_svg]:size-4',
  md: 'h-10 gap-2 px-4 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-5 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-[52px] gap-2.5 px-6 text-base [&_svg]:size-5',
};

const materialClasses: Record<GlassMaterial, string> = {
  clear:
    'border border-[#DDD9CC] bg-white text-[#1B1A17] shadow-[0_1px_2px_rgba(27,26,23,0.05)] hover:bg-[#F6F5F1] dark:border-[#37342C] dark:bg-[#23221D] dark:text-[#ECE9E1] dark:shadow-none dark:hover:bg-[#2A2923]',
  tinted:
    'border border-black/[0.08] dark:border-white/[0.1] shadow-[0_1px_2px_rgba(27,26,23,0.06)] dark:shadow-none hover:brightness-[1.05] dark:hover:brightness-[1.1]',
};

/**
 * button on a native <button>: specular inner highlight,
 * tactile press feedback, no UI-kit runtime in the initial bundle.
 */
export function GlassButton({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  asChild = false,
  tint: _tint,
  pull: _pull,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonProps) {
  const own = asChild
    ? `${(Children.only(children) as ReactElement<{ className?: string }>).props.className ?? ''} ${className}`
    : className;
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-[10px]';

  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-[550] tracking-[-0.006em] whitespace-nowrap select-none outline-none transition-[transform,filter,background-color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-[#1C5A45]/45 dark:focus-visible:ring-[#63B995]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F5F1] dark:focus-visible:ring-offset-[#121110] disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${materialClasses[material]}`;

  const content = (label: ReactNode) => (
    <>
      {icon && iconPosition === 'start' ? icon : null}
      {label}
      {icon && iconPosition === 'end' ? icon : null}
    </>
  );

  if (asChild) {
    const child = Children.only(children) as ReactElement<{
      className?: string;
      children?: ReactNode;
    }>;
    return cloneElement(
      child,
      {
        ...rest,
        className: `${classes} ${child.props.className ?? ''} ${className}`,
      } as Record<string, unknown>,
      content(child.props.children),
    );
  }

  return (
    <button type={type} className={`${classes} ${className}`} {...rest}>
      {content(children)}
    </button>
  );
}

export default GlassButton;
