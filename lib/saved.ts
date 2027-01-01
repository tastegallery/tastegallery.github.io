import { readFileSync } from "node:fs"
import path from "node:path"
import { isFriendUrl } from "./friends"
import { isWeekStart, readWeeks, type Weeks } from "./weeks"

// What the published site is built from.
const file = (name: string) => path.join(process.cwd(), "data", name)

export const savedWeeks = (): Weeks =>
  Object.fromEntries(
    Object.entries(readWeeks(JSON.parse(readFileSync(process.env.SONGS_FILE || file("weeks.json"), "utf8")))).filter(([key]) => isWeekStart(key)),
  )

export function savedFriends(): string[] {
  const list: unknown = JSON.parse(readFileSync(process.env.FRIENDS_FILE || file("friends.json"), "utf8"))
  return Array.isArray(list) ? list.filter(isFriendUrl) : []
}
