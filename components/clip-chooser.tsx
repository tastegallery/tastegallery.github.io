"use client"

import * as React from "react"
import { bars, loudness } from "@/lib/waveform"
import { CLIP, type Song } from "@/lib/weeks"
import { PlayRing } from "./play-icon"
import type { Preview } from "./use-preview"

const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")

/** A waveform as fine upright lines, like an engraving. */
function Lines({ values, width = 1, className }: { values: number[]; width?: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${values.length} 100`} preserveAspectRatio="none" className={"absolute inset-0 size-full " + (className ?? "")} aria-hidden="true">
      <path
        d={values.map((v, i) => `M${i + 0.5} ${(50 - v * 48).toFixed(1)}V${(50 + v * 48).toFixed(1)}`).join("")}
        stroke="currentColor"
        strokeWidth={width}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

const inset = (from: number, to: number) => ({ clipPath: `inset(0 ${(1 - to) * 100}% 0 ${from * 100}%)` })

type Props = {
  song: Song
  preview: Preview
  saving: boolean
  error: string
  onSave: (song: Song) => void
  /** Links beside the save button. */
  children: React.ReactNode
}

/** Chooses which 15 seconds of a song play. */
export function ClipChooser({ song, preview, saving, error, onSave, children }: Props) {
  const [start, setStart] = React.useState(song.start ?? 0)
  const [wave, setWave] = React.useState<number[] | null>(null)
  const clip = { ...song, start }
  const status = preview.statusOf(song)
  const track = preview.trackOf(song)
  const length = track?.seconds ?? 0
  const loaded = !!track

  // Play right away: it is how the song's length is found, and what you want to hear.
  const begin = React.useEffectEvent(() => preview.toggle(clip))
  React.useEffect(() => {
    begin()
  }, [])

  const readWave = React.useEffectEvent(() => loudness(track?.wave))
  React.useEffect(() => {
    if (!loaded) return
    let current = true
    // Without a waveform the slider still works, over an even line.
    readWave()
      .catch(() => [0.3])
      .then((w) => current && setWave(w))
    return () => {
      current = false
    }
  }, [loaded])

  // Moving the frame plays from the new spot once it settles.
  const settle = React.useRef(0)
  React.useEffect(() => () => window.clearTimeout(settle.current), [])
  const move = (value: number) => {
    setStart(value)
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => preview.toggle({ ...song, start: value }), 300)
  }

  const from = length ? start / length : 0
  const to = length ? Math.min(1, (start + CLIP) / length) : 1
  const whole = React.useMemo(() => wave && bars(wave, 160), [wave])
  const close = React.useMemo(() => wave && bars(wave, 96, from, to), [wave, from, to])
  const progress = status ? preview.progress : 0

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h3 className="line-clamp-2 font-serif text-[26px] leading-[1.15] tracking-[-0.01em]">{song.name}</h3>
      <p className="mt-1 text-sm text-black/60">{song.artist}</p>

      {status === "failed" || !track || !whole || !close ? (
        <p role="status" className="grid flex-1 place-items-center text-center text-[15px] text-black/60">
          {status === "failed" ? "SoundCloud won't play this one in this browser. Try another upload of it." : "Listening…"}
        </p>
      ) : (
        <div className="my-auto">
          <div className="relative h-32" aria-hidden="true">
            <Lines values={close} width={1.5} className="text-black/25" />
            <div className="absolute inset-0" style={{ ...inset(0, progress), transition: progress ? "clip-path .25s linear" : "none" }}>
              <Lines values={close} width={1.5} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between font-serif text-xl">
            <span>{clock(start)}</span>
            <span>{clock(Math.min(length, start + CLIP))}</span>
          </div>

          <div className="@container relative mt-7 h-14">
            <Lines values={whole} className="text-black/25" />
            <div className="absolute inset-0" style={inset(from, to)}>
              <Lines values={whole} />
            </div>
            <input
              type="range"
              aria-label="Where your 15 seconds start"
              aria-valuetext={clock(start)}
              min={0}
              max={Math.max(0, Math.floor(length - CLIP))}
              value={start}
              onChange={(e) => move(Number(e.target.value))}
              className="clip-range absolute inset-0 z-10 size-full"
              style={{ ["--thumb" as string]: `${(to - from) * 100}cqw` }}
            />
            <div className="clip-frame pointer-events-none absolute inset-y-0" style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }} />
          </div>
          <p className="mt-3 text-[13px] text-black/60">Drag the frame to the 15 seconds you like most.</p>
        </div>
      )}

      {error && <p role="alert" className="mb-3 font-semibold">{error}</p>}
      {status === "blocked" && <p role="status" className="mb-3 text-sm">Your phone needs one tap in the player below: choose Listen in browser.</p>}
      <div className={"flex items-center gap-5 text-sm " + (status === "blocked" ? "mb-60" : "")}>
        <button type="button" aria-label={status === "playing" ? "Pause" : "Play your 15 seconds"} onClick={() => preview.toggle(clip)} className="mr-auto rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
          <PlayRing status={status} progress={progress} size={48} />
        </button>
        {children}
        <button type="button" disabled={saving || !track || status === "failed"} onClick={() => onSave(clip)} className="rounded bg-black px-5 py-2.5 font-serif text-base text-white disabled:opacity-40">
          {saving ? "Saving…" : "Save song"}
        </button>
      </div>
    </div>
  )
}
