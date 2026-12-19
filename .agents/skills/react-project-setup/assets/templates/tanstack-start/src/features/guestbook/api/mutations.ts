import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'

import type { SignGuestbookInput } from '../schema'
import { signGuestbook } from '../server/functions'
import { guestbookKeys } from './queries'

export const useSignGuestbook = () => {
  const queryClient = useQueryClient()
  const sign = useServerFn(signGuestbook)

  return useMutation({
    mutationFn: (data: SignGuestbookInput) => sign({ data }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: guestbookKeys.all }),
  })
}
