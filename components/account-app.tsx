"use client"

import * as React from "react"
import { forgetInvite, forgetOthers, loadMe, loadPortfolio, loginProblem, readInvite, removeFriend, requestFriend, saveWeek, supabase, type Me, type Profile } from "@/lib/account"
import type { Week, Weeks } from "@/lib/weeks"
import { AccountDialog } from "./account-dialog"
import { FriendsDialog } from "./friends-dialog"
import { PeopleBar } from "./people-bar"
import { Portfolio, useWeeks } from "./portfolio"
import { usePreview } from "./use-preview"
import { Welcome } from "./welcome"

const store = async (week: string, songs: Week | null) => {
  await saveWeek(week, songs)
  return songs
}
const person = (p: Profile) => ({ id: p.username, name: p.username, avatar: p.avatar })

/** The site with accounts. Everyone logs in to see their own songs and their friends'. */
export function AccountApp() {
  const { weeks, setWeeks, save } = useWeeks(store)
  const [me, setMe] = React.useState<Omit<Me, "weeks"> | null>(null)
  const [viewing, setViewing] = React.useState<(Profile & { weeks: Weeks }) | null>(null)
  const [ready, setReady] = React.useState(false)
  const [error, setError] = React.useState(loginProblem)
  // Logged in, but without a username yet.
  const [nameless, setNameless] = React.useState(false)
  const [account, setAccount] = React.useState(false)
  const [friendsOpen, setFriendsOpen] = React.useState(false)
  const [invite, setInvite] = React.useState("")
  const preview = usePreview()

  const enter = React.useCallback(
    async (found: Me | null) => {
      const name = readInvite()
      setInvite(name)
      if (found) {
        // A link to a friend opens their songs. A link to anyone else offers to add them.
        if (found.friends.some((f) => f.username === name)) {
          setInvite("")
          setViewing(await loadPortfolio(name))
        } else {
          history.replaceState(null, "", location.pathname)
          if (name === found.username) setInvite("")
        }
        forgetInvite()
      }
      setMe(found && { username: found.username, avatar: found.avatar, friends: found.friends, requests: found.requests, sent: found.sent })
      setWeeks(found?.weeks ?? null)
    },
    [setWeeks],
  )

  const refresh = React.useCallback(async () => {
    const found = await loadMe()
    if (!found) return
    forgetOthers(found.friends)
    setMe((now) => now && { ...now, friends: found.friends, requests: found.requests, sent: found.sent })
    // Someone who ended the friendship no longer shares their songs.
    setViewing((now) => (now && found.friends.some((f) => f.username === now.username) ? now : null))
  }, [])

  // The address follows whose songs are open.
  const open = viewing?.username
  React.useEffect(() => {
    if (me) history.replaceState(null, "", location.pathname + (open ? "?u=" + open : ""))
  }, [me, open])

  // Look for new requests and answers when coming back to the page.
  React.useEffect(() => {
    const back = () => {
      if (!document.hidden) refresh().catch(() => {})
    }
    document.addEventListener("visibilitychange", back)
    return () => document.removeEventListener("visibilitychange", back)
  }, [refresh])

  // Load the account whenever someone logs in, and clear it when they log out.
  React.useEffect(() => {
    let user: string | null | undefined
    const { data } = supabase!.auth.onAuthStateChange((_, session) => {
      const next = session?.user.id ?? null
      if (next === user) return
      const left = !!user && !next
      user = next
      // Supabase asks that its own functions are not called from inside this one.
      window.setTimeout(async () => {
        try {
          const found = next ? await loadMe() : null
          if (user !== next) return
          if (loginProblem && !next) history.replaceState(null, "", location.pathname)
          await enter(found)
          setNameless(!!next && !found)
          if (!next) {
            setAccount(false)
            setFriendsOpen(false)
          }
          if (left) {
            setViewing(null)
            history.replaceState(null, "", location.pathname)
          }
        } catch (e) {
          setError((e as Error).message)
        }
        setReady(true)
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [enter])

  if (!ready) return null

  const view = async (name: string | null) => {
    const next = name ? await loadPortfolio(name) : null
    preview.stop()
    setError("")
    setViewing(next)
  }
  const shown = viewing?.weeks ?? weeks

  if (!shown || !me) {
    return (
      <Welcome
        key={String(nameless)}
        nameless={nameless}
        invite={invite}
        problem={error}
        onNamed={async () => {
          await enter(await loadMe())
          setNameless(false)
          setError("")
        }}
      />
    )
  }

  const change = (next: Partial<Profile>) => setMe({ ...me, ...next })

  return (
    <main>
      <h1 className="sr-only">Favorite songs, week by week</h1>
      <PeopleBar
        self="You"
        selfAvatar={me.avatar}
        friends={me.friends.map(person)}
        viewing={viewing && person(viewing)}
        placeholder="Username"
        onView={view}
        invite={invite}
        onAdd={async (text) => {
          const name = text.trim().replace(/^@/, "").toLowerCase()
          if (me.friends.some((f) => f.username === name)) return `You and ${name} are already friends.`
          if (me.sent.includes(name)) return `Already sent. Waiting for ${name}.`
          const result = await requestFriend(name)
          await refresh()
          return result === "friends" ? `You and ${name} are now friends.` : `Friend request sent to ${name}.`
        }}
        requests={
          me.requests.length || me.sent.length
            ? {
                label: me.requests.length ? `${me.requests.length} request${me.requests.length === 1 ? "" : "s"}` : `${me.sent.length} sent`,
                waiting: me.requests.length > 0,
                onOpen: () => setFriendsOpen(true),
              }
            : undefined
        }
        onRemove={
          viewing
            ? async () => {
                await removeFriend(viewing.username)
                await refresh()
                await view(null)
              }
            : undefined
        }
      >
        {error && <span role="alert">{error}</span>}
        <button type="button" onClick={() => setAccount(true)} className="text-black/40 hover:text-black">
          {me.username}
        </button>
      </PeopleBar>
      <Portfolio key={viewing ? "u-" + viewing.username : "own"} weeks={shown} preview={preview} owner={viewing?.username} save={viewing ? undefined : save} />
      {account && <AccountDialog me={me} onChange={change} onClose={() => setAccount(false)} />}
      {friendsOpen && (
        <FriendsDialog
          requests={me.requests}
          sent={me.sent}
          onChange={refresh}
          onClose={() => setFriendsOpen(false)}
        />
      )}
    </main>
  )
}
