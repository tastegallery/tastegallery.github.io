import type { Song } from "./weeks"

type Track = Record<string, string | number | undefined>

async function get(path: string, signal?: AbortSignal): Promise<Song[]> {
  const res = await fetch("https://itunes.apple.com/" + path, { signal })
  if (!res.ok) throw new Error(String(res.status))
  const { results } = (await res.json()) as { results: Track[] }
  return results
    .filter((t) => t.trackId && t.previewUrl && t.artworkUrl100)
    .map((t) => ({
      id: Number(t.trackId),
      name: String(t.trackName),
      artist: String(t.artistName),
      album: String(t.collectionName ?? ""),
      genre: String(t.primaryGenreName ?? ""),
      artwork: String(t.artworkUrl100).replace("100x100bb", "600x600bb"),
      preview: String(t.previewUrl),
      link: String(t.trackViewUrl ?? ""),
    }))
}

export const searchSongs = (q: string, signal: AbortSignal) =>
  get("search?" + new URLSearchParams({ term: q, media: "music", entity: "song", limit: "25" }), signal)

/** Looks a song up again, for when its saved preview link has expired. */
export const findSong = async (id: number): Promise<Song | undefined> => (await get("lookup?id=" + id))[0]
