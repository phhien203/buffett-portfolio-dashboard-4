import * as React from 'react'

import { marketResult, refreshInterval } from './movers'
import type { MarketResult } from './movers'

export const useMarket = () => {
  const [data, setData] = React.useState<
    MarketResult | 'demo' | 'error' | null
  >(null)
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let controller: AbortController | undefined
    const refresh = async (signal: AbortSignal) => {
      let delay = refreshInterval
      try {
        const res = await fetch('/api/movers', { signal, cache: 'no-store' })
        if (!res.ok) throw new Error('Market data unavailable')
        const result =
          res.status === 204 ? 'demo' : marketResult.parse(await res.json())
        if (signal.aborted) return
        setData(result)
        if (result !== 'demo') delay = result.refreshAfterMs
      } catch {
        if (signal.aborted) return
        setData('error')
      }
      timer = setTimeout(() => {
        void refresh(signal)
      }, delay)
    }
    const stop = () => {
      controller?.abort()
      clearTimeout(timer)
    }
    const handleVisibility = () => {
      stop()
      if (document.hidden) return
      controller = new AbortController()
      void refresh(controller.signal)
    }
    handleVisibility()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      stop()
    }
  }, [])
  return data
}
