import type { NextConfig } from "next"

// GITHUB_PAGES=1 builds the read-only site. Pages only hosts static files, so
// the saving route (route.local.ts) is left out of that build.
const pages = process.env.GITHUB_PAGES === "1"

const nextConfig: NextConfig = {
  devIndicators: false,
  pageExtensions: pages ? ["tsx", "ts"] : ["tsx", "ts", "local.ts"],
  ...(pages && { output: "export" as const, basePath: "/TasteList" }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
