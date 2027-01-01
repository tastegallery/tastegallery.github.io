"use client"

import * as React from "react"
import { friendName, friendUrl, loadFriend } from "@/lib/friends"
import type { Week, Weeks } from "@/lib/weeks"
import { PeopleBar } from "./people-bar"
import { Portfolio, useWeeks } from "./portfolio"
import { usePreview } from "./use-preview"

export type Published = { owner: string; weeks: Weeks; friends: string[] }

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

const storeInFile = async (week: string, songs: Week | null) => (await api<Weeks>("/api/weeks", "PUT", { week, songs }))[week] ?? null
const person = (url: string) => ({ id: url, name: friendName(url) })

/**
 * The site without accounts. `published` holds the saved songs on the read-only
 * public site; without it, songs load from disk and can be edited.
 */
export function WeeklySongs({ published }: { published?: Published }) {
  const { weeks, setWeeks, save } = useWeeks(storeInFile)
  const [error, setError] = React.useState("")
  const [friends, setFriends] = React.useState<string[]>([])
  const [friend, setFriend] = React.useState<{ url: string; weeks: Weeks } | null>(null)
  const preview = usePreview()

  React.useEffect(() => {
    const load = async (): Promise<[Weeks, string[]]> =>
      published ? [published.weeks, [...new Set([...published.friends, ...visitorFriends()])]] : Promise.all([api<Weeks>("/api/weeks"), api<string[]>("/api/friends")])
    load()
      .then(([body, people]) => {
        setFriends(people)
        setWeeks(body)
      })
      .catch((e: Error) => setError(e.message))
  }, [published, setWeeks])

  if (error) return <p role="alert" className="p-8">{error}</p>
  if (!weeks) return null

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

  return (
    <main>
      <h1 className="sr-only">Favorite songs, week by week</h1>
      <PeopleBar
        self={published?.owner ?? "You"}
        friends={friends.map(person)}
        viewing={friend && person(friend.url)}
        placeholder="GitHub username"
        onView={view}
        onAdd={async (text) => {
          const url = friendUrl(text)
          if (!url) throw new Error("Enter a GitHub username or a site link.")
          await loadFriend(url)
          if (!friends.includes(url)) await keepFriends([...friends, url])
          await view(url)
        }}
        onRemove={
          friend && !published?.friends.includes(friend.url)
            ? async () => {
                await keepFriends(friends.filter((f) => f !== friend.url))
                await view(null)
              }
            : undefined
        }
      />
      <Portfolio key={friend?.url ?? "own"} weeks={friend?.weeks ?? weeks} preview={preview} owner={friend ? friendName(friend.url) : undefined} save={published || friend ? undefined : save} />
    </main>
  )
}
