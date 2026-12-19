import type { FallbackProps } from 'react-error-boundary'

const getMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Unknown error'

export const ErrorFallback = ({ error, resetErrorBoundary }: FallbackProps) => (
  <div
    role="alert"
    className="m-6 rounded-lg border border-red-300 bg-red-50 p-6 text-red-900"
  >
    <h2 className="font-semibold">Something went wrong</h2>
    <p className="mt-2 text-sm">{getMessage(error)}</p>
    <button
      type="button"
      onClick={resetErrorBoundary}
      className="mt-4 rounded-md border border-red-300 px-3 py-1.5 text-sm"
    >
      Try again
    </button>
  </div>
)
