"use client"

import * as React from "react"
import { addFriend, loadMe, loadPortfolio, loginProblem, removeFriend, saveWeek, supabase, type Me, type Profile } from "@/lib/account"
import type { Week, Weeks } from "@/lib/weeks"
import { AccountDialog } from "./account-dialog"
import { PeopleBar } from "./people-bar"
import { Portfolio, useWeeks } from "./portfolio"
import { usePreview } from "./use-preview"
import { Welcome } from "./welcome"

const store = async (week: string, songs: Week | null) => {
  await saveWeek(week, songs)
  return songs
}
const person = (p: Profile) => ({ id: p.username, name: p.username, avatar: p.avatar })

/** The site with accounts. Visitors are asked to log in, unless they follow someone's link. */
export function AccountApp() {
  const { weeks, setWeeks, save } = useWeeks(store)
  const [me, setMe] = React.useState<Omit<Me, "weeks"> | null>(null)
  const [viewing, setViewing] = React.useState<(Profile & { weeks: Weeks }) | null>(null)
  const [ready, setReady] = React.useState(false)
  const [linked, setLinked] = React.useState(false)
  const [error, setError] = React.useState(loginProblem)
  // Logged in, but without a username yet.
  const [nameless, setNameless] = React.useState(false)
  const [account, setAccount] = React.useState(false)
  const preview = usePreview()

  // Follow a shared link such as ?u=name.
  React.useEffect(() => {
    const name = new URLSearchParams(location.search).get("u")
    if (loginProblem) history.replaceState(null, "", location.pathname)
    const follow = async () => {
      if (name) setViewing(await loadPortfolio(name))
    }
    follow()
      .catch((e: Error) => setError(e.message))
      .finally(() => setLinked(true))
  }, [])

  const enter = React.useCallback(
    (found: Me | null) => {
      setMe(found && { username: found.username, avatar: found.avatar, friends: found.friends })
      setWeeks(found?.weeks ?? null)
    },
    [setWeeks],
  )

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
          enter(found)
          setNameless(!!next && !found)
          if (!next) setAccount(false)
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

  if (!ready || !linked) return null

  const view = async (name: string | null) => {
    const next = name ? await loadPortfolio(name) : null
    preview.stop()
    setError("")
    setViewing(next)
    history.replaceState(null, "", location.pathname + (next ? "?u=" + next.username : ""))
    return next
  }
  const own = viewing?.username === me?.username ? null : viewing
  const shown = own?.weeks ?? weeks

  if (!shown || (!me && !own)) {
    return (
      <Welcome
        key={String(nameless)}
        nameless={nameless}
        problem={error}
        onNamed={async () => {
          enter(await loadMe())
          setNameless(false)
          setError("")
        }}
      />
    )
  }

  const change = (next: Partial<Profile>) => {
    if (!me) return
    // The address may hold the old name, from following one's own link.
    if (viewing?.username === me.username) {
      setViewing(null)
      history.replaceState(null, "", location.pathname)
    }
    setMe({ ...me, ...next })
  }

  return (
    <main>
      <h1 className="sr-only">Favorite songs, week by week</h1>
      <PeopleBar
        self={me ? "You" : "TasteList"}
        selfAvatar={me?.avatar ?? (me ? null : undefined)}
        friends={(me?.friends ?? []).map(person)}
        viewing={own && person(own)}
        placeholder="Username"
        onView={async (name) => void (await view(name))}
        onAdd={
          me
            ? async (text) => {
                const friend = await view(await addFriend(text))
                if (friend) setMe({ ...me, friends: [...me.friends.filter((f) => f.username !== friend.username), friend] })
              }
            : undefined
        }
        onRemove={
          me && own && me.friends.some((f) => f.username === own.username)
            ? async () => {
                await removeFriend(own.username)
                setMe({ ...me, friends: me.friends.filter((f) => f.username !== own.username) })
                await view(null)
              }
            : undefined
        }
      >
        {error && <span role="alert">{error}</span>}
        <button type="button" onClick={() => (me ? setAccount(true) : view(null))} className={me ? "text-black/40 hover:text-black" : ""}>
          {me ? me.username : nameless ? "Choose a username" : "Log in"}
        </button>
      </PeopleBar>
      <Portfolio key={own ? "u-" + own.username : "own"} weeks={shown} preview={preview} save={me && !own ? save : undefined} />
      {account && me && <AccountDialog me={me} onChange={change} onClose={() => setAccount(false)} />}
    </main>
  )
}
