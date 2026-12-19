'use client'

import {
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel as AccordionPanelPrimitive,
  Accordion as AccordionPrimitive,
  AccordionTrigger as AccordionTriggerPrimitive,
} from '@ui-sdk/react/accordion'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import * as React from 'react'

import { cn } from '@/common/lib/cn'

const Accordion = ({
  className,
  collapsible = true,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive>) => (
  <AccordionPrimitive
    collapsible={collapsible}
    className={cn('flex w-full flex-col', className)}
    {...props}
  />
)

const AccordionItem = ({
  className,
  ...props
}: React.ComponentProps<typeof AccordionItemPrimitive>) => (
  <AccordionItemPrimitive
    className={cn('not-last:border-b', className)}
    {...props}
  />
)

const AccordionTrigger = ({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AccordionTriggerPrimitive>, 'children'> & {
  children?: React.ReactNode
}) => (
  <AccordionHeaderPrimitive className="flex">
    <AccordionTriggerPrimitive
      className={cn(
        'group/accordion-trigger focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:after:border-ring **:data-[slot=accordion-trigger-icon]:text-muted-foreground relative flex flex-1 items-start justify-between rounded-lg border border-transparent py-2.5 text-left text-sm font-medium transition-all outline-none hover:underline focus-visible:ring-3 aria-disabled:pointer-events-none aria-disabled:opacity-50 **:data-[slot=accordion-trigger-icon]:ml-auto **:data-[slot=accordion-trigger-icon]:size-4',
        className,
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon
        data-slot="accordion-trigger-icon"
        className="pointer-events-none shrink-0 group-aria-expanded/accordion-trigger:hidden"
      />
      <ChevronUpIcon
        data-slot="accordion-trigger-icon"
        className="pointer-events-none hidden shrink-0 group-aria-expanded/accordion-trigger:inline"
      />
    </AccordionTriggerPrimitive>
  </AccordionHeaderPrimitive>
)

const AccordionContent = ({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof AccordionPanelPrimitive>, 'children'> & {
  children?: React.ReactNode
}) => (
  <AccordionPanelPrimitive
    // The project has no tw-animate-css, so animate the measured height
    // the way the UI SDK docs show instead of the keyframe classes.
    className="h-(--accordion-panel-height) overflow-hidden text-sm transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"
    {...props}
  >
    <div
      className={cn(
        '[&_a]:hover:text-foreground pt-0 pb-2.5 [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4',
        className,
      )}
    >
      {children}
    </div>
  </AccordionPanelPrimitive>
)

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
