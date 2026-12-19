import type { Metadata } from 'next'
import type * as React from 'react'

import './globals.css'

export const metadata: Metadata = {
  title: { default: '__APP_TITLE__', template: '%s · __APP_TITLE__' },
}

interface RootLayoutProps {
  children: React.ReactNode
}

const RootLayout = ({ children }: RootLayoutProps) => (
  <html lang="en">
    <body className="bg-background text-foreground min-h-dvh antialiased">
      {children}
    </body>
  </html>
)

export default RootLayout
