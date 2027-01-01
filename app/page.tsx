import { readFileSync } from "node:fs"
import path from "node:path"
import { WeeklySongs } from "@/components/weekly-songs"
import type { Weeks } from "@/lib/weeks"

export default function Page() {
  // The published site carries the saved songs inside the page and can't be edited.
  const published: Weeks | undefined =
    process.env.GITHUB_PAGES === "1"
      ? JSON.parse(readFileSync(process.env.SONGS_FILE || path.join(process.cwd(), "data", "weeks.json"), "utf8"))
      : undefined
  return <WeeklySongs published={published} />
}
