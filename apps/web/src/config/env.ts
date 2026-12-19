import 'server-only'
import { z } from 'zod'

const ServerEnv = z.object({
  APP_NAME: z.string().default('Buffett Portfolio Dashboard'),
})

// Server-only, validated once. Client code reads NEXT_PUBLIC_* values through a separate schema.
export const env = ServerEnv.parse(process.env)
