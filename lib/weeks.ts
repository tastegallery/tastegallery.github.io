export const SLOTS = 6

export type Song = {
  /** "sc-123" for SoundCloud. Songs saved before Apple search was removed have "am-123". */
  id: string
  name: string
  artist: string
  /** A remote address until the song is saved, then a file under /covers. */
  artwork: string
  /** What the player loads. */
  preview: string
  link: string
  /** Where the clip starts, in seconds. */
  start?: number
}
export type Week = (Song | null)[]
/** Keyed by the day the week starts on, as YYYY-MM-DD. */
export type Weeks = Record<string, Week>

export const emptyWeek = (): Week => Array(SLOTS).fill(null)

/** Reads saved weeks. Ones from when songs were split into two kinds become a single list. */
export function readWeeks(saved: Record<string, Week | Record<string, Week>>): Weeks {
  return Object.fromEntries(
    Object.entries(saved).map(([key, week]) => {
      if (Array.isArray(week)) return [key, week]
      const songs = [...week.nonElectronic, ...week.electronic].filter(Boolean)
      return [key, emptyWeek().map((_, i) => songs[i] ?? null)]
    }),
  )
}

/** How much of a song plays, in seconds. */
export const CLIP = 15

export const isSoundCloud = (song: Song) => song.id.startsWith("sc-")

/** Week 1 starts here, and every week after it is seven days later. */
export const FIRST_WEEK = "2027-01-01"

// Dates are handled at UTC midnight so daylight saving never shifts a week.
const DAY = 86_400_000
const parse = (key: string) => new Date(key + "T00:00:00Z")
const weeksSinceFirst = (ms: number) => (ms - parse(FIRST_WEEK).getTime()) / (7 * DAY)

/** The start of week `i`, counting from 0. */
export const weekAt = (i: number) => new Date(parse(FIRST_WEEK).getTime() + i * 7 * DAY).toISOString().slice(0, 10)

/** How many weeks have started by `today`. Never less than 1. */
export function weeksStarted(today: Date): number {
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.max(1, Math.floor(weeksSinceFirst(now)) + 1)
}

/** Weeks to list, oldest first: every one that has started, plus any added ahead of time. */
export function listWeeks(weeks: Weeks, started: number): string[] {
  const added = Object.keys(weeks).filter(isWeekStart).map((k) => weeksSinceFirst(parse(k).getTime()) + 1)
  return Array.from({ length: Math.max(started, ...added) }, (_, i) => weekAt(i))
}

export const isEmpty = (week: Week | undefined) => !week?.some(Boolean)

export function isWeekStart(key: unknown): key is string {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const n = weeksSinceFirst(parse(key).getTime())
  return Number.isInteger(n) && n >= 0
}

export function weekRange(key: string): string {
  const start = parse(key)
  const end = new Date(start.getTime() + 6 * DAY)
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { ...o, timeZone: "UTC" })
  const sameMonth = start.getUTCMonth() === end.getUTCMonth()
  return f(start, { month: "short", day: "numeric" }) + " – " + f(end, sameMonth ? { day: "numeric" } : { month: "short", day: "numeric" })
}
