import { useSuspenseQuery } from '@tanstack/react-query'

import { healthQueryOptions } from './api/queries'
import { WelcomeCard } from './components/WelcomeCard'

export const HomePage = () => {
  const { data: health } = useSuspenseQuery(healthQueryOptions())

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-3xl font-bold tracking-tight">__APP_TITLE__</h1>
      <WelcomeCard status={health.status} version={health.version} />
    </main>
  )
}
