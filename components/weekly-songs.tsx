"use client"

/* eslint-disable @next/next/no-img-element */
import * as React from "react"
import { Pause, Pencil, Play, Plus } from "lucide-react"
import IndexListCarousel from "@/components/ui/index-list-carousel"
import { addWeeks, emptyWeek, mondayOf, SIDES, weekNumber, weekRange, type Side, type Song, type Week, type Weeks } from "@/lib/weeks"
import { SongPicker } from "./song-picker"
import { usePreview, type Preview } from "./use-preview"

const SIDE_NAME: Record<Side, string> = { nonElectronic: "Non-electronic", electronic: "Electronic" }
type Slot = { week: string; side: Side; slot: number }

function caption(week: Week): string {
  const songs = SIDES.flatMap((s) => week[s]).filter((s): s is Song => !!s)
  if (!songs.length) return "No songs yet"
  if (songs.length < 6) return `${songs.length} of 6 songs picked`
  return [...new Set(songs.map((s) => s.artist))].join(", ")
}

function Cover({ song, preview, onEdit }: { song: Song; preview: Preview; onEdit?: () => void }) {
  const playing = preview.isPlaying(song)
  const current = preview.song?.id === song.id
  return (
    <div className="group min-w-0">
      <div className="relative aspect-square">
        <button
          type="button"
          aria-label={`${playing ? "Pause" : "Play"} ${song.name} by ${song.artist}`}
          onClick={() => preview.toggle(song)}
          className="cover absolute inset-0 bg-foreground/25"
        >
          <img src={song.artwork} alt="" className="size-full object-cover" />
          <span className="absolute bottom-2 left-2 grid size-10 place-items-center rounded-full bg-foreground text-white">
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
          </span>
          {current && (
            <span className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-white" style={{ transform: `scaleX(${preview.progress})` }} />
          )}
        </button>
        {onEdit && (
          <button type="button" aria-label={`Change ${song.name}`} title="Change song" onClick={onEdit} className="edit cover absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-foreground text-white">
            <Pencil size={16} />
          </button>
        )}
      </div>
      <p className="mt-2 truncate leading-tight font-bold" title={song.name}>{song.name}</p>
      <p className="truncate text-[15px] leading-snug" title={song.artist}>{song.artist}</p>
    </div>
  )
}

function WeekPanel({ id, week, preview, onEdit }: { id: string; week: Week; preview: Preview; onEdit?: (s: Slot) => void }) {
  return (
    <div className="grid h-full grid-rows-2">
      {SIDES.map((side) => (
        <div key={side} className="band" data-side={side}>
          <div className="band-in">
            <h2 className="mb-3 text-[22px] leading-none font-extrabold [font-stretch:78%]">{SIDE_NAME[side]}</h2>
            <div className="covers">
              {week[side].map((song, slot) =>
                song ? (
                  <Cover key={slot} song={song} preview={preview} onEdit={onEdit && (() => onEdit({ week: id, side, slot }))} />
                ) : !onEdit ? (
                  <div key={slot} className="empty aspect-square self-start" />
                ) : (
                  <button
                    key={slot}
                    type="button"
                    aria-label={`Add ${SIDE_NAME[side].toLowerCase()} song ${slot + 1}`}
                    onClick={() => onEdit({ week: id, side, slot })}
                    className="empty cover hover:bg-white/20 flex aspect-square flex-col items-center justify-center gap-1 self-start font-semibold"
                  >
                    <Plus size={26} />
                    Add a song
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function NowPlaying({ preview }: { preview: Preview }) {
  const { song, failed } = preview
  return (
    <div className="flex h-20 items-center gap-3 bg-foreground px-[clamp(16px,2.4vw,36px)] text-background">
      {song ? (
        <>
          <button type="button" aria-label={preview.playing ? "Pause" : "Play"} onClick={() => preview.toggle(song)} className="grid size-11 shrink-0 place-items-center rounded-full bg-background text-foreground">
            {preview.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
          </button>
          <div className="min-w-0 flex-1" role="status">
            <p className="truncate font-bold">{song.name}</p>
            <p className="truncate text-[15px]">{failed ? "This preview won't play. Try again." : song.artist}</p>
          </div>
          {song.link && (
            <a href={song.link} target="_blank" rel="noreferrer" className="shrink-0 text-sm underline underline-offset-4">
              Apple Music
            </a>
          )}
        </>
      ) : (
        <p>Press play on any cover to hear a 30-second preview.</p>
      )}
    </div>
  )
}

/** `published` holds the saved songs on the read-only public site; without it, songs load from disk and can be edited. */
export function WeeklySongs({ published }: { published?: Weeks }) {
  const [weeks, setWeeks] = React.useState<Weeks | null>(null)
  const [error, setError] = React.useState("")
  const [thisWeek, setThisWeek] = React.useState("")
  const [shown, setShown] = React.useState(published ? 1 : 4)
  const [editing, setEditing] = React.useState<Slot | null>(null)
  const preview = usePreview()

  React.useEffect(() => {
    const load = async (): Promise<Weeks> => {
      if (published) return published
      const res = await fetch("/api/weeks")
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      return body
    }
    load()
      .then((body) => {
        setThisWeek(mondayOf(new Date()))
        setWeeks(body)
      })
      .catch((e: Error) => setError(e.message))
  }, [published])

  if (error) return <p role="alert" className="p-8 text-lg">{error}</p>
  if (!weeks) return <p className="p-8 text-lg">Loading your weeks…</p>

  // Every week from this one back to the oldest with songs, and at least `shown` of them.
  const oldest = Object.keys(weeks).filter((k) => SIDES.some((s) => weeks[k][s].some(Boolean))).sort()[0]
  const ids: string[] = []
  for (let k = thisWeek; ids.length < shown || (oldest && k >= oldest); k = addWeeks(k, -1)) ids.push(k)

  const save = async (song: Song | null) => {
    const res = await fetch("/api/weeks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...editing, song }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(body.error)
    setWeeks(body)
  }

  return (
    <main>
      <IndexListCarousel
        ariaLabel="Weeks"
        slides={ids.map((id) => {
          const week = weeks[id] ?? emptyWeek()
          return {
            number: String(weekNumber(id)),
            title: weekRange(id),
            caption: caption(week),
            render: () => <WeekPanel id={id} week={week} preview={preview} onEdit={published ? undefined : setEditing} />,
          }
        })}
        header={
          <h1 className="px-[clamp(16px,2.4vw,36px)] pt-7 pb-5 text-lg leading-snug font-semibold">
            My favorite songs, week by week
          </h1>
        }
        listEnd={
          !published && <button type="button" onClick={() => setShown(ids.length + 1)} className="my-4 flex items-center gap-2 py-2 font-semibold underline underline-offset-4">
            <Plus size={18} /> Add an earlier week
          </button>
        }
        footer={<NowPlaying preview={preview} />}
      />
      {editing && (
        <SongPicker
          key={editing.week + editing.side + editing.slot}
          title={`${SIDE_NAME[editing.side]}, ${weekRange(editing.week)}`}
          current={weeks[editing.week]?.[editing.side][editing.slot] ?? null}
          preview={preview}
          onPick={save}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  )
}
