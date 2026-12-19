import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

import { apiClient } from '@/common/lib/apiClient'

const Health = z.object({
  status: z.enum(['ok', 'degraded', 'down']),
  version: z.string(),
})
export type Health = z.infer<typeof Health>

export const homeKeys = {
  all: ['home'] as const,
  health: () => [...homeKeys.all, 'health'] as const,
}

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: homeKeys.health(),
    queryFn: ({ signal }) => apiClient.get('/health', Health, { signal }),
    staleTime: 60_000,
  })
