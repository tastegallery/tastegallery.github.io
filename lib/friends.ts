import { emptyWeek, isWeekStart, type Song, type Weeks } from "./weeks"

// Every TasteGallery site publishes its songs at /weeks.json. A friend is the
// address of their site, and their songs are read straight from it.

const USERNAME = /^[a-z\d](?:[a-z\d-]{0,38})$/i

/** Turns a GitHub username, a GitHub link or a site link into a site's address. */
export function friendUrl(text: string): string | null {
  const t = text.trim().replace(/^@/, "")
  const user = USERNAME.test(t) ? t : t.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)/i)?.[1]
  if (user) return USERNAME.test(user) ? `https://${user.toLowerCase()}.github.io/TasteGallery` : null
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t)
    if (!url.hostname.includes(".") || url.username || url.port) return null
    const path = url.pathname.replace(/\/(index\.html)?$/, "")
    return "https://" + url.hostname + (path || (url.hostname.endsWith(".github.io") ? "/TasteGallery" : ""))
  } catch {
    return null
  }
}

export const isFriendUrl = (v: unknown): v is string => typeof v === "string" && v.length < 300 && friendUrl(v) === v

export const friendName = (url: string) => new URL(url).hostname.replace(/\.github\.io$/, "").replace(/^www\./, "")

// Someone else's file: only what a song needs is kept, and only addresses it should point to.
function cleanSong(v: unknown, site: string): Song | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  const text = (k: string) => (typeof s[k] === "string" ? (s[k] as string).slice(0, 500) : "")
  const id = text("id")
  const preview = text("preview")
  const source = id.startsWith("sc-") ? /^https:\/\/api\.soundcloud\.com\// : /^https:\/\/[\w.-]+\.apple\.com\//
  if (!/^(sc|am)-\d+$/.test(id) || !source.test(preview)) return null
  return {
    id,
    name: text("name"),
    artist: text("artist"),
    artwork: /^\/covers\/[\w-]+\.\w+$/.test(text("artwork")) ? site + text("artwork") : /^https:\/\/[\w-]+\.sndcdn\.com\//.test(text("artwork")) ? text("artwork") : "",
    preview,
    link: text("link").startsWith("https://") ? text("link") : "",
    start: Number.isInteger(s.start) && (s.start as number) >= 0 ? (s.start as number) : 0,
  }
}

/** Keeps only what is a real week with real songs. `site` is where covers stored with the songs live. */
export function cleanWeeks(body: unknown, site = ""): Weeks {
  const weeks: Weeks = {}
  if (!body || typeof body !== "object") return weeks
  const yearAhead = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10)
  for (const [key, week] of Object.entries(body)) {
    if (isWeekStart(key) && key < yearAhead && Array.isArray(week)) weeks[key] = emptyWeek().map((_, i) => cleanSong(week[i], site))
  }
  return weeks
}

const loaded = new Map<string, Weeks>()

/** Reads a friend's weeks. The error message is written for the person adding them. */
export async function loadFriend(site: string): Promise<Weeks> {
  const known = loaded.get(site)
  if (known) return known
  const name = friendName(site)
  let res: Response
  try {
    res = await fetch(site + "/weeks.json", { cache: "no-cache", signal: AbortSignal.timeout(10_000) })
  } catch {
    throw new Error(`Couldn't reach ${name}'s site.`)
  }
  const body: unknown = res.ok ? await res.json().catch(() => null) : null
  if (!body || typeof body !== "object") throw new Error(`${name} hasn't published a TasteGallery yet.`)
  const weeks = cleanWeeks(body, site)
  loaded.set(site, weeks)
  return weeks
}
