import type { Metadata } from 'next'
import { Poppins, Roboto_Mono } from 'next/font/google'
import type * as React from 'react'

import './globals.css'

// One family for text and one for figures. Roboto Mono gives prices and
// percentages equal-width digits, so columns of numbers line up.
const sans = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-text',
})
const mono = Roboto_Mono({ subsets: ['latin'], variable: '--font-figures' })

export const metadata: Metadata = {
  title: {
    default: 'Buffett Portfolio Dashboard',
    template: '%s · Buffett Portfolio Dashboard',
  },
}

interface RootLayoutProps {
  children: React.ReactNode
}

const RootLayout = ({ children }: RootLayoutProps) => (
  <html lang="en" className={`${sans.variable} ${mono.variable}`}>
    <body className="bg-background text-foreground min-h-dvh font-sans antialiased">
      {children}
    </body>
  </html>
)

export default RootLayout
