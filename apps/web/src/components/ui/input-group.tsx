import type { ComponentProps } from 'react';

import { cn } from 'cn';

export function InputGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-group"
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-input bg-card p-2 focus-within:border-ring',
        className,
      )}
      {...props}
    />
  );
}

export function InputGroupTextarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="input-group-control"
      className={cn(
        'min-h-12 w-full resize-y rounded-md bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
