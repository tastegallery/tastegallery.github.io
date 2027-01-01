import { promises as fs } from "node:fs"
import path from "node:path"
import { isFriendUrl } from "@/lib/friends"

const FILE = process.env.FRIENDS_FILE || path.join(process.cwd(), "data", "friends.json")

export async function GET() {
  try {
    return Response.json(JSON.parse(await fs.readFile(FILE, "utf8")))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return Response.json([])
    return Response.json({ error: `Couldn't read ${FILE}. Check that it is valid JSON.` }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const list: unknown = await request.json().catch(() => null)
  if (!Array.isArray(list) || list.length > 200 || !list.every(isFriendUrl)) {
    return Response.json({ error: "That isn't a valid list of friends." }, { status: 400 })
  }
  try {
    await fs.writeFile(FILE, JSON.stringify([...new Set(list)], null, 2) + "\n")
    return Response.json(list)
  } catch {
    return Response.json({ error: `Couldn't save to ${FILE}.` }, { status: 500 })
  }
}
