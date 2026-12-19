import { http, HttpResponse } from 'msw/http'

// Default happy-path handlers shared by the dev mock worker and the test server.
// Tests override per-case with `server.use(...)`.
export const handlers = [
  http.get('*/health', () =>
    HttpResponse.json({ status: 'ok', version: '1.0.0' }),
  ),
]
