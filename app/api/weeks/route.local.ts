import { promises as fs } from "node:fs"
import path from "node:path"
import { fetchCover } from "@/lib/cover"
import { isEmpty, isWeekStart, readWeeks, SLOTS, type Song, type Week, type Weeks } from "@/lib/weeks"

const FILE = process.env.SONGS_FILE || path.join(process.cwd(), "data", "weeks.json")

// Only a missing file counts as "nothing saved". A damaged one throws, so it is never overwritten.
async function read(): Promise<Weeks> {
  try {
    return readWeeks(JSON.parse(await fs.readFile(FILE, "utf8")))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {}
    throw e
  }
}

function cleanSong(v: unknown): Song | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  const keys = ["name", "artist", "artwork", "preview", "link"] as const
  if (typeof s.id !== "string" || !/^(sc|am)-\d+$/.test(s.id) || keys.some((k) => typeof s[k] !== "string")) return null
  const song = { id: s.id, ...(Object.fromEntries(keys.map((k) => [k, s[k]])) as Omit<Song, "id">) }
  return Number.isInteger(s.start) && (s.start as number) >= 0 ? { ...song, start: s.start as number } : song
}

// The cover is stored with the site, so showing it never depends on another server.
async function storeCover(song: Song): Promise<Song> {
  if (song.artwork.startsWith("/covers/") || !song.artwork) return song
  const { bytes, ext } = await fetchCover(song.artwork)
  const dir = process.env.COVERS_DIR || path.join(process.cwd(), "public", "covers")
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, `${song.id}.${ext}`), bytes)
  return { ...song, artwork: `/covers/${song.id}.${ext}` }
}

// Saves run one after another so two quick picks can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve()

async function update(change: (weeks: Weeks) => void) {
  const save = queue.then(async () => {
    const weeks = await read()
    change(weeks)
    await fs.mkdir(path.dirname(FILE), { recursive: true })
    await fs.writeFile(FILE + ".tmp", JSON.stringify(weeks, null, 2))
    await fs.rename(FILE + ".tmp", FILE)
    return weeks
  })
  queue = save.catch(() => {})
  try {
    return Response.json(await save)
  } catch {
    return Response.json({ error: `Couldn't save to ${FILE}.` }, { status: 500 })
  }
}

export async function GET() {
  try {
    return Response.json(await read())
  } catch {
    return Response.json({ error: `Couldn't read ${FILE}. Check that it is valid JSON.` }, { status: 500 })
  }
}

/** Saves one week, or takes an empty one away when `songs` is null. */
export async function PUT(request: Request) {
  const { week, songs } = (await request.json().catch(() => null)) ?? {}
  const list = Array.isArray(songs) ? songs.map(cleanSong) : null
  const valid = songs === null || (list?.length === SLOTS && list.every((s, i) => s || songs[i] === null))
  if (!isWeekStart(week) || !valid) return Response.json({ error: "That isn't a valid week." }, { status: 400 })
  let stored: Week | null
  try {
    stored = list && (await Promise.all(list.map((s) => s && storeCover(s))))
  } catch {
    return Response.json({ error: "Couldn't download the cover. Pick the song again." }, { status: 502 })
  }
  return update((weeks) => {
    if (stored) weeks[week] = stored
    else if (isEmpty(weeks[week])) delete weeks[week]
  })
}
