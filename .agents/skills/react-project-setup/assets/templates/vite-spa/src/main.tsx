import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/app/App'
import { env } from '@/config/env'

import '@/styles/global.css'

const enableMocking = async () => {
  if (!env.VITE_USE_MOCKS) return
  const { worker } = await import('@/mocks/browser')
  await worker.start({ onUnhandledFrame: 'bypass' })
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing #root element')

await enableMocking()

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
