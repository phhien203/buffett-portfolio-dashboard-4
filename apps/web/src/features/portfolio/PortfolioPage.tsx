import type * as React from 'react'

interface PortfolioPageProps {
  children: React.ReactNode
}

/** Full-screen frame shared by the dashboard and its loading state. */
export const PortfolioPage = ({ children }: PortfolioPageProps) => (
  <main className="portfolio">
    <header>
      <div className="cap">BERKSHIRE HATHAWAY</div>
      <h1>The reported portfolio</h1>
    </header>
    {children}
  </main>
)
