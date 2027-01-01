"use client"

/* eslint-disable @next/next/no-img-element */
import * as React from "react"
import { Pause, Play, X } from "lucide-react"
import { searchSongs } from "@/lib/itunes"
import type { Song } from "@/lib/weeks"
import type { Preview } from "./use-preview"

type Props = {
  title: string
  current: Song | null
  preview: Preview
  onPick: (song: Song | null) => Promise<void>
  onClose: () => void
}

export function SongPicker({ title, current, preview, onPick, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [query, setQuery] = React.useState("")
  const [result, setResult] = React.useState<{ q: string; songs: Song[]; error?: string }>({ q: "", songs: [] })
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState("")
  const q = query.trim()

  React.useEffect(() => {
    dialog.current?.showModal()
  }, [])

  React.useEffect(() => {
    if (q.length < 2) return
    const stop = new AbortController()
    const t = window.setTimeout(async () => {
      try {
        setResult({ q, songs: await searchSongs(q, stop.signal) })
      } catch {
        if (!stop.signal.aborted) setResult({ q, songs: [], error: "Couldn't search Apple's catalog. Wait a minute, then change your search to try again." })
      }
    }, 400)
    return () => {
      window.clearTimeout(t)
      stop.abort()
    }
  }, [q])

  const pick = async (song: Song | null) => {
    setSaving(true)
    setSaveError("")
    try {
      await onPick(song)
      dialog.current?.close()
    } catch (e) {
      setSaveError((e as Error).message)
      setSaving(false)
    }
  }

  let status = ""
  if (q.length < 2) status = "Search by song, artist or both."
  else if (result.q !== q) status = "Searching…"
  else if (result.error) status = result.error
  else if (!result.songs.length) status = `No songs with a preview match “${q}”. Try adding the artist.`

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto h-[min(680px,90svh)] w-[min(560px,94vw)] overflow-hidden bg-background p-0 text-foreground backdrop:bg-foreground/60"
    >
      <div className="flex h-full flex-col p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold [font-stretch:78%]">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="-m-2 grid size-10 place-items-center">
            <X size={22} />
          </button>
        </div>
        <input
          autoFocus
          type="search"
          aria-label="Search for a song"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full border-2 border-foreground bg-white px-3 py-2.5 text-lg outline-none focus:border-(--cobalt)"
        />
        <p role="status" className={status ? "py-4" : "sr-only"}>
          {status}
        </p>
        {saveError && <p role="alert" className="py-3 font-semibold">{saveError}</p>}
        <ul className="-mx-2 mt-2 min-h-0 flex-1 overflow-auto" aria-label="Results">
          {!status &&
            result.songs.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-2 py-1.5 hover:bg-white">
                <button
                  type="button"
                  aria-label={(preview.isPlaying(s) ? "Pause " : "Play ") + s.name}
                  onClick={() => preview.toggle(s)}
                  className="relative size-14 shrink-0"
                >
                  <img src={s.artwork.replace("600x600bb", "200x200bb")} alt="" className="size-full" />
                  <span className="absolute inset-0 grid place-items-center bg-foreground/45 text-white">
                    {preview.isPlaying(s) ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                  </span>
                </button>
                <button type="button" disabled={saving} onClick={() => pick(s)} className="min-w-0 flex-1 self-stretch text-left">
                  <span className="block truncate font-bold">{s.name}</span>
                  <span className="block truncate text-[15px]">{s.artist}</span>
                </button>
                <span className="max-w-28 shrink-0 text-right text-sm">{s.genre}</span>
              </li>
            ))}
        </ul>
        {current && (
          <button type="button" disabled={saving} onClick={() => pick(null)} className="mt-3 self-start py-1 font-semibold underline underline-offset-4">
            Remove “{current.name}”
          </button>
        )}
      </div>
    </dialog>
  )
}
