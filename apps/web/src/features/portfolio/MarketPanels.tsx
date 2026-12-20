'use client'

import { PortfolioMovers } from './PortfolioMovers'
import { PortfolioPerformance } from './PortfolioPerformance'
import { useMarket } from './useMarket'

export const MarketPanels = () => {
  const market = useMarket()
  return (
    <>
      <PortfolioPerformance
        market={typeof market === 'object' ? market : null}
      />
      <PortfolioMovers data={market} />
    </>
  )
}
