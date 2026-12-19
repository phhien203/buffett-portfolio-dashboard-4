import * as React from 'react'

import { Portfolio } from '@/features/portfolio/Portfolio'

const HomePage = ({ searchParams }: PageProps<'/'>) => (
  <main className="portfolio">
    <header>
      <div className="cap">
        BERKSHIRE HATHAWAY &nbsp; / &nbsp; INVESTMENT EXPLORER
      </div>
      <h1>The reported portfolio</h1>
      <p>
        Explore the companies Berkshire Hathaway held at the end of each
        quarter.
      </p>
    </header>
    <React.Suspense fallback={<output>Loading Berkshire’s report…</output>}>
      <Portfolio searchParams={searchParams} />
    </React.Suspense>
  </main>
)
export default HomePage
