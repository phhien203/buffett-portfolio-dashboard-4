import Link from 'next/link'

const NotFound = () => (
  <main className="mx-auto max-w-2xl p-6">
    <h1 className="text-2xl font-semibold">Page not found</h1>
    <Link href="/" className="mt-4 inline-block underline">
      Back home
    </Link>
  </main>
)

export default NotFound
