import type { z } from 'zod'

import { env } from '@/config/env'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface RequestOptions {
  signal?: AbortSignal
  headers?: Record<string, string>
}

const request = async <TSchema extends z.ZodType>(
  method: string,
  path: string,
  schema: TSchema,
  { signal, headers }: RequestOptions = {},
  body?: unknown,
): Promise<z.infer<TSchema>> => {
  const response = await fetch(`${env.VITE_API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? null : JSON.stringify(body),
    signal: signal ?? null,
  })

  if (!response.ok) {
    throw new ApiError(
      `Request failed: ${method} ${path} (${response.status})`,
      response.status,
    )
  }

  const json: unknown = response.status === 204 ? null : await response.json()
  // Trust boundary: every response is validated before the app sees it.
  return schema.parse(json)
}

// The only module that talks to `fetch`. Swap the transport here, nowhere else.
export const apiClient = {
  get: <T extends z.ZodType>(
    path: string,
    schema: T,
    options?: RequestOptions,
  ) => request('GET', path, schema, options),
  post: <T extends z.ZodType>(
    path: string,
    body: unknown,
    schema: T,
    options?: RequestOptions,
  ) => request('POST', path, schema, options, body),
  put: <T extends z.ZodType>(
    path: string,
    body: unknown,
    schema: T,
    options?: RequestOptions,
  ) => request('PUT', path, schema, options, body),
  delete: <T extends z.ZodType>(
    path: string,
    schema: T,
    options?: RequestOptions,
  ) => request('DELETE', path, schema, options),
}
