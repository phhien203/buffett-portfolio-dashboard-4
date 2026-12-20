import * as React from 'react'

import { Portfolio } from '@/features/portfolio/Portfolio'
import { PortfolioPage } from '@/features/portfolio/PortfolioPage'
import { PortfolioSkeleton } from '@/features/portfolio/PortfolioSkeleton'

const HomePage = ({ searchParams }: PageProps<'/'>) => (
  <PortfolioPage>
    <React.Suspense fallback={<PortfolioSkeleton />}>
      <Portfolio searchParams={searchParams} />
    </React.Suspense>
  </PortfolioPage>
)
export default HomePage
