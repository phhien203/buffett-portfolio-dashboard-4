import * as React from 'react'

import { useSignGuestbook } from '../api/mutations'
import { SignGuestbookInput } from '../schema'

// React 19 form Action: no per-field state, pending state via the mutation.
export const SignGuestbookForm = () => {
  const signGuestbook = useSignGuestbook()
  const [error, setError] = React.useState<string | null>(null)
  const errorId = React.useId()

  const handleSubmit = async (formData: FormData) => {
    const parsed = SignGuestbookInput.safeParse({
      message: formData.get('message'),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid message')
      return
    }
    setError(null)
    await signGuestbook.mutateAsync(parsed.data)
  }

  return (
    <form action={handleSubmit} className="space-y-2">
      <label htmlFor="message" className="block text-sm font-medium">
        Message
      </label>
      <textarea
        id="message"
        name="message"
        required
        maxLength={280}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border p-2"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={signGuestbook.isPending}
        className="bg-brand rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {signGuestbook.isPending ? 'Signing…' : 'Sign'}
      </button>
    </form>
  )
}
