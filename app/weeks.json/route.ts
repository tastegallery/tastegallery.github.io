import { savedWeeks } from "@/lib/saved"

// Published next to the site, so friends' sites can read it.
export const dynamic = "force-static"

export const GET = () => Response.json(savedWeeks())
