import { describe, expect, it } from 'vite-plus/test'

import { render, screen } from '@/test/render'
import { SubmitButton } from './SubmitButton'

describe('SubmitButton', () => {
  it('lets the visitor submit when the form is idle', () => {
    render(
      <form>
        <SubmitButton />
      </form>,
    )

    expect(screen.getByRole('button', { name: 'Sign' })).toBeEnabled()
  })
})
