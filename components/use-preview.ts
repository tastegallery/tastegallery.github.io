"use client"

import * as React from "react"
import { findSong } from "@/lib/itunes"
import type { Song } from "@/lib/weeks"

export type Preview = ReturnType<typeof usePreview>

/** One shared audio player, so only one song ever plays at a time. */
export function usePreview() {
  const audio = React.useRef<HTMLAudioElement | null>(null)
  const [song, setSong] = React.useState<Song | null>(null)
  const [playing, setPlaying] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [failed, setFailed] = React.useState(false)
  const wanted = React.useRef(0)

  React.useEffect(() => {
    const a = new Audio()
    audio.current = a
    a.onplay = () => setPlaying(true)
    a.onpause = () => setPlaying(false)
    a.onended = () => setProgress(0)
    a.ontimeupdate = () => setProgress(a.duration ? a.currentTime / a.duration : 0)
    return () => a.pause()
  }, [])

  const toggle = async (next: Song) => {
    const a = audio.current
    if (!a) return
    if (song?.id === next.id && !failed) {
      if (a.paused) a.play().catch(() => setFailed(true))
      else a.pause()
      return
    }
    const turn = ++wanted.current
    const start = async (src: string) => {
      a.src = src
      await a.play()
    }
    setSong(next)
    setFailed(false)
    setProgress(0)
    try {
      await start(next.preview)
    } catch {
      // The saved link may have expired: ask for a new one and try once more.
      if (turn !== wanted.current) return
      try {
        const fresh = await findSong(next.id)
        if (!fresh) throw new Error("gone")
        if (turn === wanted.current) await start(fresh.preview)
      } catch {
        if (turn === wanted.current) setFailed(true)
      }
    }
  }

  return { song, playing, progress, failed, toggle, isPlaying: (s: Song) => playing && song?.id === s.id }
}
