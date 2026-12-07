import type { ComponentProps } from 'react';

import { cn } from 'cn';

export function Message({ className, ...props }: ComponentProps<'article'>) {
  return (
    <article
      data-slot="message"
      className={cn('flex min-w-0 flex-col gap-1.5 text-sm', className)}
      {...props}
    />
  );
}

export function Bubble({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="bubble"
      className={cn(
        'max-w-full rounded-xl bg-muted px-3 py-2.5 leading-relaxed wrap-break-word',
        className,
      )}
      {...props}
    />
  );
}
