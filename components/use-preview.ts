"use client"

import * as React from "react"
import { createWidget, type Widget } from "@/lib/soundcloud"
import { CLIP, isSoundCloud, type Song } from "@/lib/weeks"

export type Preview = ReturnType<typeof usePreview>

/** `blocked`: the phone wants a tap on SoundCloud's own play button first, so that player is showing. */
type Status = "loading" | "playing" | "paused" | "failed" | "blocked"

const touchScreen = () => matchMedia("(hover: none)").matches
const HIDDEN = "position:fixed;left:0;bottom:0;width:300px;height:120px;border:0;opacity:0;pointer-events:none;z-index:-1"
const SHOWN = "position:fixed;left:0;right:0;bottom:0;width:100%;height:calc(240px + env(safe-area-inset-bottom));border:0;background:#fff;box-shadow:0 -1px 0 rgb(0 0 0/.15);z-index:2147483647"

/**
 * One shared player, so only one song ever plays at a time. New songs all come
 * from SoundCloud; the plain audio part plays ones saved earlier from Apple.
 */
export function usePreview() {
  const [song, setSong] = React.useState<Song | null>(null)
  const [status, setStatus] = React.useState<Status>("paused")
  const [progress, setProgress] = React.useState(0)
  const audio = React.useRef<HTMLAudioElement | null>(null)
  const widget = React.useRef<{ player: Widget; frame: HTMLIFrameElement; ready: boolean; loaded: string } | null>(null)
  const appleId = React.useRef("")
  /** The part being played, in ms. `seeking` until the SoundCloud player has jumped there. */
  const clip = React.useRef({ start: 0, seeking: false, done: false })
  const [track, setTrack] = React.useState<{ id: string; seconds: number; wave?: string } | null>(null)
  const turn = React.useRef(0)
  const source = React.useRef<"apple" | "soundcloud">("apple")
  const giveUp = React.useRef(0)
  const ask = React.useRef(0)

  React.useEffect(() => {
    const a = new Audio()
    audio.current = a
    const on = (f: () => void) => () => {
      if (source.current === "apple") f()
    }
    a.onplaying = on(() => setStatus("playing"))
    a.onpause = on(() => setStatus("paused"))
    const finish = () => {
      clip.current.done = true
      setStatus("paused")
      setProgress(0)
    }
    a.onended = on(finish)
    a.ontimeupdate = on(() => {
      if (clip.current.done) return
      const into = a.currentTime - clip.current.start / 1000
      if (into >= CLIP) {
        a.pause()
        finish()
      } else setProgress(Math.max(0, into / CLIP))
    })
    return () => {
      a.pause()
      window.clearTimeout(giveUp.current)
      widget.current?.frame.remove()
      widget.current = null
    }
  }, [])

  const playApple = async (next: Song, mine: number) => {
    const a = audio.current!
    const start = next.start ?? 0
    if (appleId.current !== next.id) {
      await new Promise<void>((resolve, reject) => {
        a.onloadedmetadata = () => resolve()
        a.onerror = () => reject(new Error("No preview"))
        a.src = next.preview
      })
      if (mine !== turn.current) return
      appleId.current = next.id
    }
    clip.current = { start: start * 1000, seeking: false, done: false }
    a.currentTime = start
    await a.play()
  }

  const playSoundCloud = async (next: Song, mine: number) => {
    // The player only jumps once it is playing, so it stays silent until it gets there.
    const start = () => {
      const w = widget.current
      if (mine !== turn.current || !w) return
      w.loaded = next.id
      clip.current = { start: (next.start ?? 0) * 1000, seeking: true, done: false }
      w.player.getDuration((ms) => {
        w.player.getCurrentSound((sound) => {
          if (mine === turn.current) setTrack({ id: next.id, seconds: ms / 1000, wave: sound?.waveform_url })
        })
      })
      w.player.setVolume(0)
      w.player.play()
      w.player.seekTo(clip.current.start)
      // iPhones may only allow sound after a tap inside SoundCloud's player itself.
      window.clearTimeout(ask.current)
      if (touchScreen()) {
        ask.current = window.setTimeout(() => {
          if (mine !== turn.current || !clip.current.seeking || widget.current !== w) return
          window.clearTimeout(giveUp.current)
          w.frame.style.cssText = SHOWN
          setStatus("blocked")
        }, 4000)
      }
    }
    if (widget.current?.ready) {
      if (widget.current.loaded === next.id) start()
      else widget.current.player.load(next.preview, { callback: start })
      return
    }
    widget.current?.frame.remove()
    widget.current = null
    const { frame, player } = await createWidget(next.preview)
    if (mine !== turn.current) {
      frame.remove()
      return
    }
    const entry = { player, frame, ready: false, loaded: "" }
    widget.current = entry
    const on = (event: string, f: (e: { currentPosition?: number }) => void) =>
      player.bind(event, (e) => {
        if (source.current === "soundcloud" && widget.current === entry) f(e)
      })
    player.bind("ready", () => {
      if (entry.ready) return
      entry.ready = true
      start()
    })
    const finish = () => {
      clip.current.done = true
      setStatus("paused")
      setProgress(0)
    }
    on("play", () => {
      if (clip.current.seeking) player.seekTo(clip.current.start)
      else setStatus("playing")
    })
    on("pause", () => {
      if (!clip.current.seeking) setStatus("paused")
      // A track this browser may not play is paused at once and marked as such.
      player.getCurrentSound((sound) => {
        if (sound?.playable === false && source.current === "soundcloud" && widget.current === entry) setStatus("failed")
      })
    })
    // Ending before it ever got going is how the player skips a track it may not play.
    on("finish", () => (clip.current.seeking ? setStatus("failed") : finish()))
    on("playProgress", (e) => {
      const c = clip.current
      const into = (e.currentPosition ?? 0) - c.start
      if (c.done) return
      if (c.seeking) {
        if (into < -500 || into > 3000) return
        c.seeking = false
        window.clearTimeout(giveUp.current)
        window.clearTimeout(ask.current)
        entry.frame.style.cssText = HIDDEN
        player.setVolume(100)
        setStatus("playing")
      }
      if (into >= CLIP * 1000) {
        player.pause()
        finish()
      } else setProgress(Math.max(0, into / (CLIP * 1000)))
    })
    on("error", () => setStatus("failed"))
  }

  const toggle = async (next: Song) => {
    const sc = isSoundCloud(next)
    const replay = clip.current.done
    if (song?.id === next.id && song.start === next.start && !replay && (status === "playing" || status === "paused")) {
      const p = sc ? widget.current?.player : audio.current
      if (status === "playing") p?.pause()
      else await p?.play()
      return
    }
    const mine = ++turn.current
    // Quiet whatever was playing before the new source starts reporting.
    audio.current?.pause()
    if (appleId.current !== next.id) appleId.current = ""
    if (widget.current?.ready) widget.current.player.pause()
    source.current = sc ? "soundcloud" : "apple"
    setSong(next)
    setProgress(0)
    setStatus("loading")
    window.clearTimeout(giveUp.current)
    window.clearTimeout(ask.current)
    if (widget.current) widget.current.frame.style.cssText = HIDDEN
    try {
      if (sc) {
        giveUp.current = window.setTimeout(() => mine === turn.current && setStatus("failed"), 15_000)
        await playSoundCloud(next, mine)
      } else await playApple(next, mine)
    } catch {
      if (mine === turn.current) setStatus("failed")
    }
  }

  const statusOf = (s: Song): Status | null => (song?.id === s.id ? status : null)
  const stop = () => {
    turn.current++
    window.clearTimeout(giveUp.current)
    window.clearTimeout(ask.current)
    audio.current?.pause()
    if (widget.current) widget.current.frame.style.cssText = HIDDEN
    if (widget.current?.ready) widget.current.player.pause()
    setStatus("paused")
    setProgress(0)
    setSong(null)
  }
  const trackOf = (s: Song) => (track?.id === s.id ? track : null)
  return { progress, toggle, stop, statusOf, trackOf }
}
