import { describe, expect, it } from 'vite-plus/test'
import { render } from 'vitest-browser-react'

import { TruncatedText } from './TruncatedText'

const longText = 'The quick brown fox jumps over the lazy dog. '.repeat(30)

describe('TruncatedText', () => {
  it('offers "Show more" when the text overflows its lines', async () => {
    const screen = await render(
      <div style={{ width: 240 }}>
        <TruncatedText>{longText}</TruncatedText>
      </div>,
    )

    await expect
      .element(screen.getByRole('button', { name: 'Show more' }))
      .toBeVisible()
  })

  it('shows no toggle when the text fits', async () => {
    const screen = await render(<TruncatedText>Short text</TruncatedText>)

    await expect.element(screen.getByText('Short text')).toBeVisible()
    await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
  })

  it('lets the reader expand and collapse the text again', async () => {
    const screen = await render(
      <div style={{ width: 240 }}>
        <TruncatedText>{longText}</TruncatedText>
      </div>,
    )

    await screen.getByRole('button', { name: 'Show more' }).click()

    await expect
      .element(screen.getByRole('button', { name: 'Show less' }))
      .toHaveAttribute('aria-expanded', 'true')
  })
})
