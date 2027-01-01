"use client"

import * as React from "react"
import { addFriend, loadMe, loadPortfolio, loginProblem, removeFriend, saveWeek, supabase } from "@/lib/account"
import type { Week, Weeks } from "@/lib/weeks"
import { AccountDialog, type AccountView } from "./account-dialog"
import { PeopleBar } from "./people-bar"
import { Portfolio, useWeeks } from "./portfolio"
import { usePreview } from "./use-preview"
import type { Published } from "./weekly-songs"

const store = async (week: string, songs: Week | null) => {
  await saveWeek(week, songs)
  return songs
}
const person = (name: string) => ({ id: name, name })

/** The site with accounts. Visitors see `example` until they log in or follow someone's link. */
export function AccountApp({ example }: { example: Published }) {
  const { weeks, setWeeks, save } = useWeeks(store)
  const [me, setMe] = React.useState<{ username: string; friends: string[] } | null>(null)
  const [viewing, setViewing] = React.useState<{ username: string; weeks: Weeks } | null>(null)
  const [ready, setReady] = React.useState(false)
  const [error, setError] = React.useState(loginProblem)
  // Logged in, but without a username yet.
  const [nameless, setNameless] = React.useState(false)
  const [dialog, setDialog] = React.useState<AccountView | null>(null)
  const preview = usePreview()

  // Follow a shared link such as ?u=name.
  React.useEffect(() => {
    const name = new URLSearchParams(location.search).get("u")
    if (loginProblem) history.replaceState(null, "", location.pathname)
    if (name) loadPortfolio(name).then(setViewing, (e: Error) => setError(e.message))
  }, [])

  // Load the account whenever someone logs in, and clear it when they log out.
  React.useEffect(() => {
    let user: string | null | undefined
    const { data } = supabase!.auth.onAuthStateChange((_, session) => {
      const next = session?.user.id ?? null
      if (next === user) return
      user = next
      // Supabase asks that its own functions are not called from inside this one.
      window.setTimeout(async () => {
        try {
          const account = next ? await loadMe() : null
          if (user !== next) return
          setMe(account && { username: account.username, friends: account.friends })
          setWeeks(account?.weeks ?? null)
          setNameless(!!next && !account)
          if (next) setError("")
          if (next && !account) setDialog("username")
        } catch (e) {
          setError((e as Error).message)
        }
        setReady(true)
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [setWeeks])

  if (!ready) return null

  const view = async (name: string | null) => {
    const next = name ? await loadPortfolio(name) : null
    preview.stop()
    setError("")
    setViewing(next)
    history.replaceState(null, "", location.pathname + (next ? "?u=" + next.username : ""))
  }
  const rename = (username: string) => {
    if (!me) {
      setMe({ username, friends: [] })
      setWeeks({})
      setNameless(false)
      return
    }
    // The address may hold the old name, from following one's own link.
    if (viewing?.username === me.username) {
      setViewing(null)
      history.replaceState(null, "", location.pathname)
    }
    setMe({ ...me, username })
  }
  const own = viewing?.username === me?.username ? null : viewing
  const shown = own?.weeks ?? weeks ?? example.weeks

  return (
    <main>
      <h1 className="sr-only">Favorite songs, week by week</h1>
      <PeopleBar
        self={me ? "You" : example.owner}
        friends={(me?.friends ?? []).map(person)}
        viewing={own && person(own.username)}
        placeholder="Username"
        onView={view}
        onAdd={
          me
            ? async (text) => {
                const name = await addFriend(text)
                setMe({ ...me, friends: me.friends.includes(name) ? me.friends : [...me.friends, name] })
                await view(name)
              }
            : undefined
        }
        onRemove={
          me && own && me.friends.includes(own.username)
            ? async () => {
                await removeFriend(own.username)
                setMe({ ...me, friends: me.friends.filter((f) => f !== own.username) })
                await view(null)
              }
            : undefined
        }
      >
        {error && <span role="alert">{error}</span>}
        {me ? (
          <button type="button" onClick={() => setDialog("account")} className="text-black/40 hover:text-black">
            {me.username}
          </button>
        ) : (
          <button type="button" onClick={() => setDialog(nameless ? "username" : "login")}>{nameless ? "Choose a username" : "Log in"}</button>
        )}
      </PeopleBar>
      <Portfolio key={own ? "u-" + own.username : me ? "own" : "example"} weeks={shown} preview={preview} save={me && !own ? save : undefined} />
      {dialog && <AccountDialog view={dialog} username={me?.username} onRename={rename} onClose={() => setDialog(null)} />}
    </main>
  )
}
