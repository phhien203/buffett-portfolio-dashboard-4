'use client'

import {
  TooltipArrow as TooltipArrowPrimitive,
  TooltipContent as TooltipContentPrimitive,
  Tooltip as TooltipPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from '@ui-sdk/react/tooltip'
import type * as React from 'react'

import { cn } from '@/common/lib/cn'

const Tooltip = ({
  delay = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive>) => (
  <TooltipPrimitive delay={delay} {...props} />
)

const TooltipTrigger = (
  props: React.ComponentProps<typeof TooltipTriggerPrimitive>,
) => <TooltipTriggerPrimitive {...props} />

type TooltipContentProps = Omit<
  React.ComponentProps<typeof TooltipContentPrimitive>,
  'children'
> & { children?: React.ReactNode }

const TooltipContent = ({
  className,
  side = 'top',
  sideOffset = 4,
  children,
  ...props
}: TooltipContentProps) => (
  <TooltipContentPrimitive
    side={side}
    sideOffset={sideOffset}
    className={cn(
      'bg-foreground text-background data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards data-closed:zoom-out-95 data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md px-3 py-1.5 text-xs data-starting-style:opacity-0',
      className,
    )}
    {...props}
  >
    {children}
    <TooltipArrowPrimitive className="bg-foreground fill-foreground size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] data-[side=bottom]:top-1 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5" />
  </TooltipContentPrimitive>
)

export { Tooltip, TooltipContent, TooltipTrigger }
