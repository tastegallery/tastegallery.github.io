import type { NextConfig } from "next"

// GITHUB_PAGES=1 builds the read-only site. Pages only hosts static files, so
// the saving route (route.local.ts) is left out of that build.
const pages = process.env.GITHUB_PAGES === "1"

// Pages serves a repo at /its-name, except one called username.github.io, which gets the root.
const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "TasteGallery"
const base = pages && !repo.toLowerCase().endsWith(".github.io") ? "/" + repo : ""

const nextConfig: NextConfig = {
  devIndicators: false,
  env: { NEXT_PUBLIC_BASE: base },
  pageExtensions: pages ? ["tsx", "ts"] : ["tsx", "ts", "local.ts"],
  ...(pages && { output: "export" as const, basePath: base }),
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
