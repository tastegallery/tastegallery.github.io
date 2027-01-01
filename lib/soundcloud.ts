import type { Song } from "./weeks"

// SoundCloud's embedded player: https://developers.soundcloud.com/docs/api/html5-widget
// It needs no account, plays tracks, and can list what is on an artist, playlist or likes page.

type Sound = {
  id: number
  title?: string
  permalink_url?: string
  artwork_url?: string | null
  waveform_url?: string
  playable?: boolean
  user?: { username?: string; avatar_url?: string | null }
}
export type Widget = {
  play(): void
  pause(): void
  seekTo(ms: number): void
  setVolume(percent: number): void
  getDuration(callback: (ms: number) => void): void
  getCurrentSound(callback: (sound: Sound | null) => void): void
  getSounds(callback: (sounds: Sound[]) => void): void
  load(url: string, options: { callback: () => void }): void
  bind(event: string, listener: (e: { currentPosition?: number }) => void): void
}
declare global {
  interface Window {
    SC?: { Widget: (frame: HTMLIFrameElement) => Widget }
  }
}

let script: Promise<void> | undefined
const loadScript = () =>
  (script ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script")
    s.src = "https://w.soundcloud.com/player/api.js"
    s.onload = () => resolve()
    s.onerror = () => {
      script = undefined
      reject(new Error("SoundCloud's player didn't load"))
    }
    document.head.append(s)
  }))

/** Puts a hidden SoundCloud player on the page. */
export async function createWidget(url: string) {
  await loadScript()
  const frame = document.createElement("iframe")
  frame.src = "https://w.soundcloud.com/player/?" + new URLSearchParams({ url, auto_play: "false" })
  frame.allow = "autoplay; encrypted-media"
  frame.title = "SoundCloud player"
  frame.tabIndex = -1
  frame.setAttribute("aria-hidden", "true")
  frame.style.cssText = "position:fixed;left:0;bottom:0;width:300px;height:120px;border:0;opacity:0;pointer-events:none;z-index:-1"
  document.body.append(frame)
  return { frame, player: window.SC!.Widget(frame) }
}

/** An error whose message is written for the person using the site. */
export class SongError extends Error {}

/** `blocked` tracks only play on SoundCloud itself. */
export type Found = Song & { blocked?: boolean }
export type List = { url: string; name: string; isArtist: boolean }

/** The SoundCloud address inside some pasted text, if there is one. */
export const soundCloudLink = (text: string) =>
  text.match(/(?:https?:\/\/)?(?:(?:www|m|on)\.)?soundcloud\.com\/[^\s?#]+/i)?.[0].replace(/^(?:https?:\/\/)?(?:(?:www|m)\.)?/i, "https://").replace(/\/$/, "")

const ARTIST_PAGES = ["likes", "tracks", "popular-tracks", "albums", "sets", "reposts"]

/** Works out whether a link is one track or a list of them. */
export async function resolve(link: string, signal: AbortSignal): Promise<{ track: Found } | { list: List }> {
  // Pages under an artist can't be described themselves, so the artist is looked up instead.
  const [, artist, page, rest] = link.match(/^https:\/\/soundcloud\.com\/([^/]+)\/([^/]+)(\/.*)?$/) ?? []
  const isArtistPage = !!page && !rest && ARTIST_PAGES.includes(page)
  const target = isArtistPage ? "https://soundcloud.com/" + artist : link

  const res = await fetch("https://soundcloud.com/oembed?" + new URLSearchParams({ format: "json", url: target }), { signal })
  if (res.status === 403) throw new SongError("The uploader doesn't let this play on other sites.")
  if (res.status === 404) throw new SongError("SoundCloud can't find that page. Check the link, and that it's public.")
  if (!res.ok) throw new Error(String(res.status))
  const d = (await res.json()) as { title: string; author_name: string; thumbnail_url?: string; html: string }
  const src = d.html.match(/src="([^"]+)"/)?.[1].replaceAll("&amp;", "&")
  const url = src && new URL(src).searchParams.get("url")
  if (!url) throw new Error("No player")

  const by = " by " + d.author_name
  const title = d.title.endsWith(by) ? d.title.slice(0, -by.length) : d.title
  const id = url.match(/tracks[/:](?:soundcloud:tracks:)?(\d+)/)?.[1]
  if (id) {
    return { track: { id: "sc-" + id, name: title, artist: d.author_name, artwork: d.thumbnail_url ?? "", preview: url, link } }
  }
  if (/\/users\//.test(url)) {
    return page === "likes"
      ? { list: { url: target + "/likes", name: d.author_name + "’s likes", isArtist: false } }
      : { list: { url: isArtistPage ? target : link.startsWith("https://on.") ? url : link, name: d.author_name, isArtist: true } }
  }
  return { list: { url: link.startsWith("https://on.") ? url : link, name: title, isArtist: false } }
}

const toSong = (s: Sound): Found => {
  const art = s.artwork_url || s.user?.avatar_url || ""
  return {
    id: "sc-" + s.id,
    name: s.title ?? "",
    artist: s.user?.username ?? "",
    artwork: art.includes("default_avatar") ? "" : art.replace("-large.", "-t500x500."),
    preview: "https://api.soundcloud.com/tracks/" + s.id,
    link: s.permalink_url ?? "",
    blocked: s.playable === false,
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Lists the tracks on a page. SoundCloud sends them a few at a time, so
 * `onTracks` is called with the growing list until it stops growing.
 */
export async function listTracks(url: string, onTracks: (tracks: Found[]) => void, signal: AbortSignal): Promise<void> {
  const { frame, player } = await createWidget(url)
  try {
    let count = 0
    let still = 0
    for (let i = 0; i < 40 && still < (count ? 6 : 16) && !signal.aborted; i++) {
      await wait(700)
      const sounds = await Promise.race([new Promise<Sound[]>((r) => player.getSounds((s) => r(s ?? []))), wait(1500).then(() => [])])
      const tracks = sounds.filter((s) => s.title && s.permalink_url).map(toSong)
      if (signal.aborted) return
      if (tracks.length > count) {
        count = tracks.length
        still = 0
        onTracks(tracks)
      } else still++
    }
    if (!count && !signal.aborted) throw new SongError("There are no tracks to show here. The page may be private or empty.")
  } finally {
    frame.remove()
  }
}
