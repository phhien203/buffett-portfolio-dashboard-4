import { Info, X } from 'lucide-react'
import * as React from 'react'

import { money, percent } from './chartFormat'
import type { Period, Point } from './performance'

interface PerformanceGuideProps {
  period: Period
  last: Point | undefined
}

export const PerformanceGuide = ({ period, last }: PerformanceGuideProps) => {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const gap = last ? (last.portfolio - last.spy) * 100 : 0
  return (
    <>
      <button
        type="button"
        className="info"
        aria-label="How to read portfolio performance"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Info size={16} />
      </button>
      <dialog
        ref={dialog}
        className="performance-guide"
        aria-labelledby="guide-title"
      >
        <form method="dialog" className="float-right">
          <button type="submit" className="info" aria-label="Close guide">
            <X size={18} />
          </button>
        </form>
        <h2 id="guide-title">How to read portfolio performance</h2>
        <p>
          The{' '}
          <strong className="text-(--portfolio-line)">royal blue line</strong>{' '}
          follows a simulated portfolio based on Berkshire Hathaway’s public
          stock holdings. The{' '}
          <strong className="text-[#606469]">gray line</strong> follows SPY, a
          fund that tracks the S&amp;P 500 index.
        </p>
        {last && (
          <section className="bg-muted rounded-lg p-3">
            <h3>
              What would $10,000 be worth? ·{' '}
              <span className="num">{period}</span>
            </h3>
            <dl className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1">
              <dt>Est. portfolio</dt>
              <dd className="num">{percent(last.portfolio)}</dd>
              <dd className="num">{money(10000 * (1 + last.portfolio))}</dd>
              <dt>SPY</dt>
              <dd className="num">{percent(last.spy)}</dd>
              <dd className="num">{money(10000 * (1 + last.spy))}</dd>
            </dl>
            <p>
              As of <span className="num">{last.date}</span>, the difference in
              returns was <strong className="num">{gap.toFixed(2)} pp</strong>.
            </p>
          </section>
        )}
        <h3>What does “pp” mean?</h3>
        <p>
          Percentage points measure the gap between the two returns. Subtract
          SPY’s return from the portfolio’s. A positive gap means the portfolio
          finished ahead; a negative gap means SPY did.
        </p>
        <h3>How do I compare dates?</h3>
        <p>
          Dates run left to right. Both lines start at 0%. The vertical axis
          shows cumulative return: divide the value on a given day by the
          starting value, subtract one and express the result as a percentage. A
          5Y return covers all five years.
        </p>
        <p>
          M means months, Y means years and YTD starts at the previous year’s
          final close. Each label on the time axis is a trading day. The range
          is independent of the selected quarter. Hover or use the arrow keys to
          compare declines and recoveries on the same day.
        </p>
        <p>
          An IEX label marks an estimate updated every minute during trading. It
          applies IEX price changes to the previous close’s simulated weights.
          Missing quotes keep their last values. Adjusted closing prices replace
          the estimate after the session.
        </p>
        <h3>How is the portfolio estimated?</h3>
        <p>
          Berkshire can file Form 13F up to 45 days after quarter-end. The model
          adopts the reported weights at the first market close after each
          filing date to avoid using information before it was public. Between
          filings, weights drift with adjusted prices from Alpaca, which account
          for dividends and stock splits.
        </p>
        <p>
          Actual returns can differ. The filings omit cash, private businesses
          and other assets, and do not reveal exact trade dates or prices. The
          simulation excludes fees and taxes. Missing prices at rebalancing
          leave that allocation in cash; later gaps use the last known price.
        </p>
      </dialog>
    </>
  )
}
