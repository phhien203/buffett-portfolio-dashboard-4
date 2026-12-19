'use client'

import * as React from 'react'

interface TruncatedTextProps {
  children: string
  lines?: number
}

// Clamps long text and offers "Show more" only when it actually overflows.
// Depends on real layout (ResizeObserver, scrollHeight), so it is tested in
// browser mode — see TruncatedText.browser.test.tsx.
export const TruncatedText = ({ children, lines = 3 }: TruncatedTextProps) => {
  const textRef = React.useRef<HTMLParagraphElement>(null)
  const [isExpanded, setIsExpanded] = React.useState(false)
  const [isOverflowing, setIsOverflowing] = React.useState(false)
  const textId = React.useId()

  React.useLayoutEffect(() => {
    const element = textRef.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      setIsOverflowing(element.scrollHeight > element.clientHeight + 1)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const handleToggle = () => setIsExpanded((expanded) => !expanded)

  return (
    <div>
      <p
        id={textId}
        ref={textRef}
        className={isExpanded ? undefined : 'line-clamp-(--lines)'}
        style={{ '--lines': lines } as React.CSSProperties}
      >
        {children}
      </p>
      {isExpanded || isOverflowing ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={textId}
          onClick={handleToggle}
          className="text-sm font-medium underline"
        >
          {isExpanded ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </div>
  )
}
