import type { Health } from '../api/queries'

interface WelcomeCardProps {
  status: Health['status']
  version: string
}

const statusLabel: Record<Health['status'], string> = {
  ok: 'OK',
  degraded: 'Degraded',
  down: 'Down',
}

export const WelcomeCard = ({ status, version }: WelcomeCardProps) => (
  <section
    aria-labelledby="welcome-title"
    className="rounded-lg border p-6 shadow-sm"
  >
    <h2 id="welcome-title" className="text-lg font-semibold">
      Welcome
    </h2>
    <p className="mt-2 text-sm">
      API status: {statusLabel[status]}{' '}
      <span className="opacity-70">(v{version})</span>
    </p>
  </section>
)
