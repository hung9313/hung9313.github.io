import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-normal tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary/15 text-primary font-medium',
        secondary: 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
        outline: 'border border-border/70 bg-transparent text-muted-foreground',
        danger: 'bg-red-50 text-red-700 font-medium',
        amber: 'bg-amber-100/75 text-amber-800 font-medium',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
