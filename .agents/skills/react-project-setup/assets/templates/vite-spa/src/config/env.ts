import { z } from 'zod'

const Env = z.object({
  VITE_API_URL: z.url(),
  VITE_USE_MOCKS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
})

// Fail fast at startup with a readable error instead of `undefined` deep in the app.
export const env = Env.parse(import.meta.env)
export type Env = z.infer<typeof Env>
