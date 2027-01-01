"use client"

/* eslint-disable @next/next/no-img-element */
import * as React from "react"
import { X } from "lucide-react"
import { ACCOUNTS } from "@/lib/account"
import { listTracks, resolve, SongError, soundCloudLink, type Found, type List } from "@/lib/soundcloud"
import { isSoundCloud, type Song } from "@/lib/weeks"
import { ClipChooser } from "./clip-chooser"
import { PlayIcon } from "./play-icon"
import type { Preview } from "./use-preview"

type Props = {
  title: string
  current: Song | null
  preview: Preview
  onPick: (song: Song | null) => Promise<void>
  onClose: () => void
}

const thumb = (s: Song) => {
  const url = s.artwork.replace("t500x500", "t200x200")
  return ACCOUNTS ? url : "/api/cover?url=" + encodeURIComponent(url)
}

// Pages opened before are remembered in this browser; their tracks, until the site is reloaded.
const STORE = "tastelist-lists"
const tracksOf = new Map<string, Found[]>()
const readLists = (): List[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]")
  } catch {
    return []
  }
}

const message = (e: unknown) => (e instanceof SongError ? e.message : "Couldn't reach SoundCloud. Check your connection, then try again.")

/** Finds a song on SoundCloud, then chooses its 15 seconds. Opens on the second step for a song already saved. */
export function SongPicker({ title, current, preview, onPick, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const [query, setQuery] = React.useState("")
  const [lists, setLists] = React.useState<List[]>(readLists)
  const [open, setOpen] = React.useState<List | null>(null)
  const [tracks, setTracks] = React.useState<Found[]>([])
  const [loading, setLoading] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [clipping, setClipping] = React.useState<Song | null>(current && isSoundCloud(current) ? current : null)
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState("")
  const busy = React.useRef<AbortController | null>(null)
  const q = query.trim()

  React.useEffect(() => {
    // On touch screens it opens as a plain sheet: a modal one would block SoundCloud's player, which some phones need tapped.
    const sheet = matchMedia("(hover: none)").matches
    if (sheet) dialog.current?.show()
    else dialog.current?.showModal()
    document.documentElement.style.overflow = sheet ? "hidden" : ""
    return () => {
      document.documentElement.style.overflow = ""
      busy.current?.abort()
    }
  }, [])

  const keep = (next: List[]) => {
    setLists(next)
    localStorage.setItem(STORE, JSON.stringify(next))
  }

  const begin = () => {
    busy.current?.abort()
    busy.current = new AbortController()
    setNote("")
    return busy.current.signal
  }

  const openList = async (list: List) => {
    const signal = begin()
    setQuery("")
    setOpen(list)
    setTracks(tracksOf.get(list.url) ?? [])
    input.current?.focus()
    if (tracksOf.has(list.url)) return setLoading(false)
    setLoading(true)
    let found: Found[] = []
    try {
      await listTracks(
        list.url,
        (t) => {
          found = t
          setTracks(t)
        },
        signal,
      )
      if (!signal.aborted) tracksOf.set(list.url, found)
    } catch (e) {
      if (!signal.aborted) setNote(message(e))
    }
    if (!signal.aborted) setLoading(false)
  }

  const closeList = () => {
    begin()
    setOpen(null)
    setQuery("")
    setLoading(false)
  }

  const follow = async (link: string) => {
    const signal = begin()
    setLoading(true)
    try {
      const found = await resolve(link, signal)
      if (signal.aborted) return
      if ("track" in found) {
        setLoading(false)
        setQuery("")
        setClipping(found.track)
        return
      }
      const { list } = found
      keep([list, ...readLists().filter((l) => l.url !== list.url)].slice(0, 12))
      await openList(list)
    } catch (e) {
      if (signal.aborted) return
      setNote(message(e))
      setLoading(false)
    }
  }

  const type = (text: string) => {
    setQuery(text)
    const link = soundCloudLink(text)
    if (link) follow(link)
    else if (!open) begin()
  }

  // After a visit to SoundCloud, a link copied there is picked up on the way back.
  const visiting = React.useRef(false)
  const returned = React.useEffectEvent(async () => {
    if (!visiting.current || document.hidden) return
    const link = soundCloudLink(await navigator.clipboard.readText().catch(() => ""))
    if (!link) return
    visiting.current = false
    type(link)
  })
  React.useEffect(() => {
    const back = () => returned()
    window.addEventListener("focus", back)
    document.addEventListener("visibilitychange", back)
    return () => {
      window.removeEventListener("focus", back)
      document.removeEventListener("visibilitychange", back)
    }
  }, [])

  const paste = async () => {
    const text = await navigator.clipboard.readText().catch(() => "")
    if (soundCloudLink(text)) type(text)
    else setNote("There's no SoundCloud link on your clipboard. Copy one in SoundCloud with Share, then Copy Link.")
  }

  const visit = () => {
    visiting.current = true
    const left = window.screenX + Math.max(0, window.outerWidth - 560)
    window.open("https://soundcloud.com/search/sounds?" + new URLSearchParams({ q }), "soundcloud", `popup,width=540,height=${window.outerHeight - 80},left=${left},top=${window.screenY + 40}`)
    setNote("On SoundCloud, choose Share, then Copy Link. Come back here and it fills in.")
  }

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

  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const isLink = !!soundCloudLink(q)
  const pool = open ? tracks : words.length ? [...new Map([...tracksOf.values()].flat().map((t) => [t.id, t])).values()] : []
  const shown = isLink ? [] : pool.filter((t) => words.every((w) => (t.name + " " + t.artist).toLowerCase().includes(w)))

  let status = note
  if (!status && isLink && loading) status = "Opening the link…"
  else if (!status && open && loading && !tracks.length) status = "Getting the tracks…"
  else if (!status && !open && !q && !lists.length) status = "Paste a link to a track, an artist, a playlist or your likes."
  else if (!status && words.length && !isLink && !shown.length) status = open ? `Nothing here matches “${q}”.` : "None of the pages you've opened have this song."

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={() => {
        preview.stop()
        onClose()
      }}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="sheet m-auto h-[min(620px,92svh)] w-[min(560px,94vw)] overflow-hidden rounded border border-black/30 bg-white p-0 text-black backdrop:bg-white/80"
    >
      <div className="flex h-full flex-col p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:p-7">
        <div className="mb-6 flex items-center justify-between gap-4 text-sm text-black/60">
          <h2>{title}</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="-m-2.5 grid size-10 place-items-center hover:text-black">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        {clipping ? (
          <ClipChooser key={clipping.id} song={clipping} preview={preview} saving={saving} error={saveError} onSave={pick}>
            {clipping === current && (
              <button type="button" disabled={saving} onClick={() => pick(null)} className="line-button">
                Remove
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                preview.stop()
                setClipping(null)
                setSaveError("")
              }}
              className="line-button"
            >
              {clipping === current ? "Replace" : "Back"}
            </button>
          </ClipChooser>
        ) : (
          <>
            <input
              ref={input}
              autoFocus
              type="text"
              aria-label="SoundCloud link, or words to look for"
              placeholder={open ? "Find in this list" : "Paste a SoundCloud link"}
              value={query}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && q && !isLink && !shown.length && visit()}
              className="w-full border-b border-black/30 pb-2 font-serif text-[28px] tracking-[-0.01em] outline-none placeholder:text-black/30 focus:border-black"
            />
            {!open && !q && (
              <button type="button" onClick={paste} className="paste mt-4 self-start rounded bg-black px-5 py-2.5 font-serif text-base text-white">
                Paste link
              </button>
            )}
            {open && (
              <div className="flex items-baseline gap-5 pt-4 text-sm">
                <p className="min-w-0 truncate">
                  {open.name}
                  <span className="ml-2 text-black/60 tabular-nums">{tracks.length || ""}</span>
                </p>
                {loading && tracks.length > 0 && <span className="text-black/60">Getting more…</span>}
                {open.isArtist && /^https:\/\/soundcloud\.com\/[^/]+$/.test(open.url) && (
                  <button type="button" onClick={() => follow(open.url + "/likes")} className="line-button shrink-0">
                    Their likes
                  </button>
                )}
                <button type="button" onClick={closeList} className="line-button ml-auto shrink-0">
                  All lists
                </button>
              </div>
            )}
            <p role="status" className={status ? "pt-4 text-sm text-black/60" : "sr-only"}>
              {status}
            </p>
            <ul className="mt-2 min-h-0 flex-1 overflow-auto [scrollbar-width:thin]" aria-label={open ? open.name : q ? "Tracks" : "Your lists"}>
              {!open && !q
                ? lists.map((l) => (
                    <li key={l.url} className="result flex items-center">
                      <button type="button" onClick={() => openList(l)} className="min-w-0 flex-1 truncate py-3 text-left font-serif text-xl">
                        {l.name}
                      </button>
                      <button type="button" aria-label={`Forget ${l.name}`} title="Forget this list" onClick={() => keep(lists.filter((x) => x.url !== l.url))} className="grid size-9 place-items-center text-black/40 hover:text-black">
                        <X size={15} strokeWidth={1.5} />
                      </button>
                    </li>
                  ))
                : shown.map((s) => (
                    <li key={s.id} className="result flex items-center gap-4 py-2.5">
                      <button
                        type="button"
                        disabled={s.blocked}
                        aria-label={(preview.statusOf(s) === "playing" ? "Pause " : "Play ") + s.name}
                        onClick={() => preview.toggle(s)}
                        className="relative size-13 shrink-0 overflow-hidden rounded-xs bg-black/10"
                      >
                        {s.artwork && <img src={thumb(s)} alt="" loading="lazy" className="size-full object-cover" />}
                        {!s.blocked && (
                          <span className="absolute inset-0 grid place-items-center bg-black/35 text-white">
                            <PlayIcon status={preview.statusOf(s)} size={18} />
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={s.blocked}
                        onClick={() => setClipping(s)}
                        className="min-w-0 flex-1 self-stretch text-left disabled:cursor-default disabled:opacity-45"
                      >
                        <span className="line-clamp-2 font-serif text-lg leading-tight">{s.name}</span>
                        <span className="block truncate text-[13px] text-black/60">
                          {s.blocked ? "Only plays on SoundCloud" : preview.statusOf(s) === "failed" ? "Won't play in this browser" : s.artist}
                        </span>
                      </button>
                    </li>
                  ))}
            </ul>
            <div className="mt-4 flex gap-5 text-sm">
              {q && !isLink && (
                <button type="button" onClick={visit} className="line-button min-w-0 truncate">
                  Search SoundCloud for “{q}”
                </button>
              )}
              {current && (
                <button type="button" disabled={saving} onClick={() => pick(null)} className="line-button ml-auto shrink-0">
                  Remove current song
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
