import { queryOptions } from '@tanstack/react-query'

import { getGuestbookEntries } from '../server/functions'

export const guestbookKeys = {
  all: ['guestbook'] as const,
  entries: () => [...guestbookKeys.all, 'entries'] as const,
}

export const guestbookQueryOptions = () =>
  queryOptions({
    queryKey: guestbookKeys.entries(),
    queryFn: () => getGuestbookEntries(),
  })
