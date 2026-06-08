import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "livedukaan.server.tcagro.com" },
    ],
  },
  output: "standalone",
}

export default nextConfig
