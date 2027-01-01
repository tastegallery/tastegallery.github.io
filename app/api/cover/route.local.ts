import type { NextRequest } from "next/server"
import { fetchCover } from "@/lib/cover"

// Covers in the search results come through here instead of straight from the image servers.
export async function GET(request: NextRequest) {
  try {
    const { bytes, type } = await fetchCover(request.nextUrl.searchParams.get("url") ?? "")
    return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "max-age=86400" } })
  } catch {
    return new Response(null, { status: 404 })
  }
}
