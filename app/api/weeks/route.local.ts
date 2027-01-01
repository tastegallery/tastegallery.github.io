import { promises as fs } from "node:fs"
import path from "node:path"
import { emptyWeek, isMonday, SIDES, SLOTS, type Side, type Song, type Weeks } from "@/lib/weeks"

const FILE = process.env.SONGS_FILE || path.join(process.cwd(), "data", "weeks.json")

// Only a missing file counts as "nothing saved". A damaged one throws, so it is never overwritten.
async function read(): Promise<Weeks> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {}
    throw e
  }
}

function cleanSong(v: unknown): Song | null {
  if (!v || typeof v !== "object") return null
  const s = v as Record<string, unknown>
  const keys = ["name", "artist", "album", "genre", "artwork", "preview", "link"] as const
  if (typeof s.id !== "number" || keys.some((k) => typeof s[k] !== "string")) return null
  return { id: s.id, ...(Object.fromEntries(keys.map((k) => [k, s[k]])) as Omit<Song, "id">) }
}

// Saves run one after another so two quick picks can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve()

export async function GET() {
  try {
    return Response.json(await read())
  } catch {
    return Response.json({ error: `Couldn't read ${FILE}. Check that it is valid JSON.` }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null)
  const { week, side, slot } = body ?? {}
  const song = cleanSong(body?.song)
  if (
    !isMonday(week) ||
    !SIDES.includes(side) ||
    !Number.isInteger(slot) || slot < 0 || slot >= SLOTS ||
    (body.song !== null && !song)
  ) {
    return Response.json({ error: "That isn't a valid pick." }, { status: 400 })
  }
  const save = queue.then(async () => {
    const weeks = await read()
    const entry = (weeks[week] ??= emptyWeek())
    entry[side as Side][slot] = song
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
