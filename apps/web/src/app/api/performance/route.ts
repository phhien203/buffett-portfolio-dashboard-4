import { connection } from 'next/server'

import { performanceData } from '@/features/portfolio/performanceData'

export const GET = async () => {
  await connection()
  try {
    const data = await performanceData()
    if (!data) return new Response(null, { status: 204 })
    return Response.json(data)
  } catch {
    return new Response(null, { status: 503 })
  }
}
