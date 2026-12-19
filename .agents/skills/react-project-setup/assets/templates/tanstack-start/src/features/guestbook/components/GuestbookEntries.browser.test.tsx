import { describe, expect, it } from 'vite-plus/test'
import { render } from 'vitest-browser-react'

import { GuestbookEntries } from './GuestbookEntries'

// Browser mode: entries render <TruncatedText>, which measures layout with
// ResizeObserver — something jsdom does not implement.
describe('GuestbookEntries', () => {
  it('lists every message in the order given', async () => {
    const screen = await render(
      <GuestbookEntries
        entries={[
          { id: '2', message: 'Second', createdAt: '2026-01-02T00:00:00Z' },
          { id: '1', message: 'First', createdAt: '2026-01-01T00:00:00Z' },
        ]}
      />,
    )

    await expect
      .element(screen.getByRole('listitem').first())
      .toHaveTextContent('Second')
    expect(screen.getByRole('listitem').elements()).toHaveLength(2)
  })

  it('invites the visitor to write the first entry when empty', async () => {
    const screen = await render(<GuestbookEntries entries={[]} />)

    await expect.element(screen.getByText(/be the first/i)).toBeVisible()
  })
})
