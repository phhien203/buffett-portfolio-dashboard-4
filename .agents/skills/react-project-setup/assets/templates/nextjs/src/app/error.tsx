'use client'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

// Route-level error boundary. Must be a Client Component.
const ErrorPage = ({ error, reset }: ErrorPageProps) => (
  <main role="alert" className="mx-auto max-w-2xl p-6">
    <h1 className="text-2xl font-semibold">Something went wrong</h1>
    {error.digest ? (
      <p className="mt-2 text-sm opacity-70">Reference: {error.digest}</p>
    ) : null}
    <button
      type="button"
      onClick={reset}
      className="mt-4 rounded-md border px-3 py-1.5 text-sm"
    >
      Try again
    </button>
  </main>
)

export default ErrorPage
