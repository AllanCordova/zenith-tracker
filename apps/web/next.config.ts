import type { NextConfig } from "next";

const apiInternalUrl = (
  process.env.API_INTERNAL_URL || "http://127.0.0.1:3001"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      {
        source: "/entrar",
        destination: "/login",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/auth/:path*", destination: `${apiInternalUrl}/auth/:path*` },
      {
        source: "/billing/:path*",
        destination: `${apiInternalUrl}/billing/:path*`,
      },
      {
        source: "/payments/:path*",
        destination: `${apiInternalUrl}/payments/:path*`,
      },
      {
        source: "/student/:path*",
        destination: `${apiInternalUrl}/student/:path*`,
      },
      {
        source: "/trainer/:path*",
        destination: `${apiInternalUrl}/trainer/:path*`,
      },
      { source: "/docs", destination: `${apiInternalUrl}/docs` },
      {
        source: "/docs/:path*",
        destination: `${apiInternalUrl}/docs/:path*`,
      },
      { source: "/docs-json", destination: `${apiInternalUrl}/docs-json` },
    ];
  },
};

export default nextConfig;
