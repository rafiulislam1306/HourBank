import React, { Children, cloneElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { Button } from '@ui-sdk/react/button';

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
} & Omit<ComponentProps<typeof Button>, 'children' | 'className' | 'render'>;

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3.5 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-4 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-14 gap-2.5 px-7 text-base [&_svg]:size-5',
};

const materialClasses: Record<GlassMaterial, string> = {
  clear:
    'border border-black/[0.09] bg-white/75 text-[#191816] backdrop-blur-md backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_rgba(0,0,0,0.06)] hover:bg-white/90 dark:border-white/[0.14] dark:bg-white/[0.1] dark:text-[#F2EFE9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_10px_rgba(0,0,0,0.3)] dark:hover:bg-white/[0.15]',
  tinted:
    'border border-black/[0.07] dark:border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_2px_8px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_3px_12px_rgba(0,0,0,0.32)] hover:brightness-[1.04] dark:hover:brightness-[1.08]',
};

/**
 * Pure GPU-composited Liquid Glass button — crisp specular inner highlight,
 * tactile spring press feedback, zero WebGL canvases or DOM snapshots.
 */
export function GlassButton({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  asChild = false,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonProps) {
  const own = asChild
    ? `${(Children.only(children) as ReactElement<{ className?: string }>).props.className ?? ''} ${className}`
    : className;
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full';

  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none transition-[transform,filter,background-color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/50 dark:focus-visible:ring-[#34A07B]/50 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${materialClasses[material]}`;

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
    <Button type={type} className={`${classes} ${className}`} {...rest}>
      {content(children)}
    </Button>
  );
}

export default GlassButton;
