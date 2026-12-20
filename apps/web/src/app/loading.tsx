import { PortfolioPage } from '@/features/portfolio/PortfolioPage'
import { PortfolioSkeleton } from '@/features/portfolio/PortfolioSkeleton'

const Loading = () => (
  <PortfolioPage>
    <PortfolioSkeleton />
  </PortfolioPage>
)

export default Loading
