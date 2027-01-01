export type Side = "nonElectronic" | "electronic"
export const SIDES: Side[] = ["nonElectronic", "electronic"]
export const SLOTS = 3

export type Song = {
  id: number
  name: string
  artist: string
  album: string
  genre: string
  artwork: string
  preview: string
  link: string
}
export type Week = Record<Side, (Song | null)[]>
/** Keyed by the Monday the week starts on, as YYYY-MM-DD. */
export type Weeks = Record<string, Week>

export const emptyWeek = (): Week => ({
  nonElectronic: Array(SLOTS).fill(null),
  electronic: Array(SLOTS).fill(null),
})

// Dates are handled at UTC midnight so daylight saving never shifts a week.
const DAY = 86_400_000
const parse = (key: string) => new Date(key + "T00:00:00Z")
const toKey = (d: Date) => d.toISOString().slice(0, 10)

export function mondayOf(local: Date): string {
  const d = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()))
  return toKey(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY))
}

export const addWeeks = (key: string, n: number) => toKey(new Date(parse(key).getTime() + n * 7 * DAY))

export function isMonday(key: unknown): key is string {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const d = parse(key)
  return !isNaN(d.getTime()) && toKey(d) === key && d.getUTCDay() === 1
}

/** ISO week number: the week belongs to the year its Thursday falls in. */
export function weekNumber(key: string): number {
  const thursday = new Date(parse(key).getTime() + 3 * DAY)
  return Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / (7 * DAY)) + 1
}

export function weekRange(key: string): string {
  const start = parse(key)
  const end = new Date(start.getTime() + 6 * DAY)
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { ...o, timeZone: "UTC" })
  const sameMonth = start.getUTCMonth() === end.getUTCMonth()
  return f(start, { month: "short", day: "numeric" }) + " – " + f(end, sameMonth ? { day: "numeric" } : { month: "short", day: "numeric" })
}
