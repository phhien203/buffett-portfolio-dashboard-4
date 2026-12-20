import type * as React from 'react'

import { cn } from '@/common/lib/cn'

/**
 * Placeholder shape for content that is still loading. It is hidden from
 * assistive technology; pair it with a status message such as an `<output>`.
 */
const Skeleton = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    data-slot="skeleton"
    aria-hidden="true"
    className={cn(
      'bg-muted-foreground/12 animate-pulse rounded-md motion-reduce:animate-none',
      className,
    )}
    {...props}
  />
)

export { Skeleton }
