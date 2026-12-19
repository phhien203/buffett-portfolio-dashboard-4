import { render } from '@testing-library/react'
import type { RenderOptions } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type * as React from 'react'

// Wrap app-wide client providers here once they exist (theme, query cache…).
const customRender = (
  ui: React.ReactElement,
  options: Omit<RenderOptions, 'wrapper'> = {},
) => ({
  user: userEvent.setup(),
  ...render(ui, options),
})

export { customRender as render }
export { screen, waitFor, within } from '@testing-library/react'
