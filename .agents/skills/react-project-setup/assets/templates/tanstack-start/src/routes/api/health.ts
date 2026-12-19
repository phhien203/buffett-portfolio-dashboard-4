import { createFileRoute } from '@tanstack/react-router'

// Server route: a plain HTTP endpoint for non-React callers (uptime checks,
// webhooks, mobile clients). UI code calls server functions instead.
export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: () => Response.json({ status: 'ok' }),
    },
  },
})
