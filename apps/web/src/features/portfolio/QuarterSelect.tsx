'use client'

import { useRouter } from 'next/navigation'
import * as React from 'react'

import {
  NativeSelect,
  NativeSelectOption,
} from '@/common/components/ui/NativeSelect'
import { quarterLabel } from './history'

interface QuarterSelectProps {
  current: string
  dates: string[]
}

export const QuarterSelect = ({ current, dates }: QuarterSelectProps) => {
  const router = useRouter()
  const [quarter, setQuarter] = React.useOptimistic(current)

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const date = event.currentTarget.value
    React.startTransition(() => {
      setQuarter(date)
      router.push(`/?quarter=${date}`, { scroll: false })
    })
  }

  return (
    <div className="controls">
      <label htmlFor="quarter">Reporting quarter</label>
      <NativeSelect id="quarter" value={quarter} onChange={handleChange}>
        {dates.map((date) => (
          <NativeSelectOption key={date} value={date}>
            {quarterLabel(date)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}
