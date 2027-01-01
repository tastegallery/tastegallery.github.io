import { promises as fs } from "node:fs"
import path from "node:path"
import { fetchCover } from "@/lib/cover"
import { emptyWeek, isEmpty, isWeekStart, readWeeks, SLOTS, type Song, type Weeks } from "@/lib/weeks"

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

const isSlot = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < SLOTS

function cleanSong(v: unknown): Song | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  const keys = ["name", "artist", "artwork", "preview", "link"] as const
  if (typeof s.id !== "string" || !/^sc-\d+$/.test(s.id) || keys.some((k) => typeof s[k] !== "string")) return null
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

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null)
  const { week, slot } = body ?? {}
  let song = cleanSong(body?.song)
  if (
    !isWeekStart(week) ||
    !isSlot(slot) ||
    (body.song !== null && !song)
  ) {
    return Response.json({ error: "That isn't a valid pick." }, { status: 400 })
  }
  try {
    if (song) song = await storeCover(song)
  } catch {
    return Response.json({ error: "Couldn't download the cover. Pick the song again." }, { status: 502 })
  }
  return update((weeks) => {
    weeks[week] ??= emptyWeek()
    weeks[week][slot] = song
  })
}

/** Swaps two places in a week. Either one may be empty. */
export async function PATCH(request: Request) {
  const { week, from, to } = (await request.json().catch(() => null)) ?? {}
  if (!isWeekStart(week) || !isSlot(from) || !isSlot(to)) return Response.json({ error: "That isn't a valid move." }, { status: 400 })
  return update((weeks) => {
    const w = weeks[week]
    if (w) [w[from], w[to]] = [w[to], w[from]]
  })
}

/** Adds a week before it has started. */
export async function POST(request: Request) {
  const { week } = (await request.json().catch(() => null)) ?? {}
  if (!isWeekStart(week)) return Response.json({ error: "That isn't a valid week." }, { status: 400 })
  return update((weeks) => {
    weeks[week] ??= emptyWeek()
  })
}

/** Takes an added week away again. A week with songs in it is left alone. */
export async function DELETE(request: Request) {
  const { week } = (await request.json().catch(() => null)) ?? {}
  if (!isWeekStart(week)) return Response.json({ error: "That isn't a valid week." }, { status: 400 })
  return update((weeks) => {
    if (isEmpty(weeks[week])) delete weeks[week]
  })
}
