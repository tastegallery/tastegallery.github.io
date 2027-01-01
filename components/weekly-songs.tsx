"use client"

import * as React from "react"
import { Plus } from "lucide-react"
import IndexListCarousel from "@/components/ui/index-list-carousel"
import { emptyWeek, isEmpty, listWeeks, weekAt, weekRange, weeksStarted, type Song, type Week, type Weeks } from "@/lib/weeks"
import { loadFriend } from "@/lib/friends"
import { PeopleBar } from "./people-bar"
import { SongPicker } from "./song-picker"
import { usePreview } from "./use-preview"
import { WeekPanel } from "./week-panel"

type Slot = { week: string; slot: number }

function caption(week: Week): string {
  const songs = week.filter((s): s is Song => !!s)
  return songs.length ? [...new Set(songs.map((s) => s.artist))].join(", ") : "No songs yet"
}

type Published = { owner: string; weeks: Weeks; friends: string[] }

async function api<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(path, { method, ...(data !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }) })
  const body = await res.json()
  if (!res.ok) throw new Error(body.error)
  return body
}

// Friends added on the public site are kept in the visitor's own browser.
const STORE = "tastelist-friends"
const visitorFriends = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]")
  } catch {
    return []
  }
}

/** `published` holds the saved songs on the read-only public site; without it, songs load from disk and can be edited. */
export function WeeklySongs({ published }: { published?: Published }) {
  const [weeks, setWeeks] = React.useState<Weeks | null>(null)
  const [started, setStarted] = React.useState(1)
  const [notice, setNotice] = React.useState("")
  const [error, setError] = React.useState("")
  const [editing, setEditing] = React.useState<Slot | null>(null)
  const [friends, setFriends] = React.useState<string[]>([])
  const [friend, setFriend] = React.useState<{ url: string; weeks: Weeks } | null>(null)
  const preview = usePreview()

  React.useEffect(() => {
    const load = async (): Promise<[Weeks, string[]]> =>
      published ? [published.weeks, [...new Set([...published.friends, ...visitorFriends()])]] : Promise.all([api<Weeks>("/api/weeks"), api<string[]>("/api/friends")])
    load()
      .then(([body, people]) => {
        setStarted(weeksStarted(new Date()))
        setFriends(people)
        setWeeks(body)
      })
      .catch((e: Error) => setError(e.message))
  }, [published])

  if (error) return <p role="alert" className="p-8">{error}</p>
  if (!weeks) return null

  const shown = friend?.weeks ?? weeks
  const editable = !published && !friend
  const ids = listWeeks(shown, started)
  const last = ids[ids.length - 1]
  const removable = ids.length > started && isEmpty(weeks[last])

  const view = async (url: string | null) => {
    const next = url ? { url, weeks: await loadFriend(url) } : null
    preview.stop()
    setFriend(next)
  }
  const keepFriends = async (next: string[]) => {
    if (published) localStorage.setItem(STORE, JSON.stringify(next.filter((f) => !published.friends.includes(f))))
    else await api("/api/friends", "PUT", next)
    setFriends(next)
  }

  const send = (method: "PUT" | "POST" | "PATCH" | "DELETE", data: object) => api<Weeks>("/api/weeks", method, data)
  const save = async (song: Song | null) => setWeeks(await send("PUT", { ...editing, song }))
  const changeWeeks = (method: "POST" | "DELETE", week: string) => {
    setNotice("")
    send(method, { week }).then(setWeeks, (e: Error) => setNotice(e.message))
  }
  // Shown at once and saved behind it. If saving fails, the same swap puts it back.
  const move = (week: string, from: number, to: number) => {
    const swap = () =>
      setWeeks((all) => {
        if (!all?.[week]) return all
        const w = [...all[week]]
        ;[w[from], w[to]] = [w[to], w[from]]
        return { ...all, [week]: w }
      })
    setNotice("")
    swap()
    send("PATCH", { week, from, to }).catch((e: Error) => {
      swap()
      setNotice(e.message)
    })
  }

  return (
    <main>
      <h1 className="sr-only">My favorite songs, week by week</h1>
      <PeopleBar
        self={published?.owner ?? "You"}
        friends={friends}
        viewing={friend?.url ?? null}
        canRemove={(url) => !published?.friends.includes(url)}
        onView={view}
        onAdd={(url) => keepFriends([...friends, url])}
        onRemove={async (url) => {
          await keepFriends(friends.filter((f) => f !== url))
          await view(null)
        }}
      />
      <IndexListCarousel
        key={friend?.url ?? "own"}
        ariaLabel="Weeks"
        initial={ids.length - 1}
        listEnd={
          editable && (
            <div className="flex flex-none items-center justify-between py-4 text-[13px] text-black/60">
              <button type="button" onClick={() => changeWeeks("POST", weekAt(ids.length))} className="flex items-center gap-2 py-1 hover:text-black">
                <Plus size={16} strokeWidth={1.5} /> Add new week
              </button>
              {removable && (
                <button type="button" onClick={() => changeWeeks("DELETE", last)} className="py-1 hover:text-black">
                  Remove {weekRange(last)}
                </button>
              )}
              {notice && <span role="alert">{notice}</span>}
            </div>
          )
        }
        slides={ids.map((id) => {
          const week = shown[id] ?? emptyWeek()
          return {
            title: weekRange(id),
            caption: caption(week),
            render: () => (
              <WeekPanel
                week={week}
                preview={preview}
                edit={!editable ? undefined : { open: (slot) => setEditing({ week: id, slot }), move: (from, to) => move(id, from, to) }}
              />
            ),
          }
        })}
      />
      {editing && (
        <SongPicker
          key={editing.week + editing.slot}
          title={`Song ${editing.slot + 1}, ${weekRange(editing.week)}`}
          current={weeks[editing.week]?.[editing.slot] ?? null}
          preview={preview}
          onPick={save}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  )
}
