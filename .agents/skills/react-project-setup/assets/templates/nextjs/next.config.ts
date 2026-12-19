import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  // Static shell + streamed dynamic holes; caching is explicit via 'use cache'.
  cacheComponents: true,
  // Link prefetches fetch only the static shell, never dynamic data.
  partialPrefetching: true,
  reactCompiler: true,
}

export default nextConfig
