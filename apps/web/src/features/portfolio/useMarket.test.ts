import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vite-plus/test'

import { marketSchedule } from './movers'
import { useMarket } from './useMarket'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('uses the next opening, a minute, or an imminent early close', () => {
  const clock = {
    is_open: false,
    next_open: '2026-11-27T09:30:00-05:00',
    next_close: '2026-11-27T13:00:00-05:00',
  }
  const open = Date.parse(clock.next_open)
  const close = Date.parse(clock.next_close)
  expect(marketSchedule(clock, open - 86400000).until).toBe(open)
  clock.is_open = true
  expect(marketSchedule(clock, open).until).toBe(open + 60000)
  expect(marketSchedule(clock, close - 5000).until).toBe(close)
})

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

it('waits for reopening, pauses when hidden and refreshes on return', async () => {
  vi.useFakeTimers()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const request = vi.fn<typeof fetch>(async () =>
    Response.json({
      refreshAfterMs: 3600000,
      open: false,
      updated: '',
      session: '',
      report: '',
      count: 1,
      covered: 1,
      change: 0,
      ratio: 0,
      movers: [],
    }),
  )
  vi.stubGlobal('fetch', request)
  const { unmount } = renderHook(useMarket)
  await advance(3599999)
  expect(request).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  await advance(3600000)
  expect(request).toHaveBeenCalledTimes(2)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await advance(0)
  expect(request).toHaveBeenCalledTimes(3)
  unmount()
  await advance(3600000)
  expect(request).toHaveBeenCalledTimes(3)
})
