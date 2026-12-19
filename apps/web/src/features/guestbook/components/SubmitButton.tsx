'use client'

import { useFormStatus } from 'react-dom'

export const SubmitButton = () => {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      className="bg-brand rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
    >
      {pending ? 'Signing…' : 'Sign'}
    </button>
  )
}
