'use client'

import * as React from 'react'

import type { SignGuestbookState } from '../schema'
import { signGuestbook } from '../server/actions'
import { SubmitButton } from './SubmitButton'

const initialState: SignGuestbookState = { error: null }

// The only client island on the page: the form. The entry list stays a Server Component.
export const SignGuestbookForm = () => {
  const [state, formAction] = React.useActionState(signGuestbook, initialState)
  const errorId = React.useId()

  return (
    <form action={formAction} className="space-y-2">
      <label htmlFor="message" className="block text-sm font-medium">
        Message
      </label>
      <textarea
        id="message"
        name="message"
        required
        maxLength={280}
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? errorId : undefined}
        className="w-full rounded-md border p-2"
      />
      {state.error ? (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      ) : null}
      <SubmitButton />
    </form>
  )
}
