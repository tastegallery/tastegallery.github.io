import { createClient } from "@supabase/supabase-js"
import { cleanWeeks } from "./friends"
import type { Week, Weeks } from "./weeks"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? ""

/** Accounts are on when the site is built with a Supabase project. Otherwise songs live in files. */
export const ACCOUNTS = !!url && !!key

// Read before the client starts, as it may tidy the address.
const returned = typeof location === "undefined" ? null : new URLSearchParams(location.search)

/** Why coming back from Google or GitHub didn't log the person in, if it didn't. */
export const loginProblem = !returned?.has("error") ? "" : returned.get("error") === "access_denied" ? "Log-in was cancelled." : "Logging in didn't work. Try again."

export const supabase = ACCOUNTS ? createClient(url, key, { auth: { flowType: "pkce" } }) : null

// The database's own messages are written for people; anything else gets a plain one.
async function call<T>(name: string, args: object = {}): Promise<T> {
  const { data, error } = await supabase!.rpc(name, args)
  if (!error) return data as T
  throw new Error(error.code === "P0001" ? error.message : "Couldn't reach TasteList. Check your connection, then try again.")
}

export type Me = { username: string; weeks: Weeks; friends: string[] }

export async function loadMe(): Promise<Me | null> {
  const me = await call<Me | null>("me")
  return me && { ...me, weeks: cleanWeeks(me.weeks) }
}

const portfolios = new Map<string, Weeks>()

export async function loadPortfolio(name: string): Promise<{ username: string; weeks: Weeks }> {
  const username = name.trim().replace(/^@/, "").toLowerCase()
  const known = portfolios.get(username)
  if (known) return { username, weeks: known }
  const found = await call<{ username: string; weeks: unknown } | null>("portfolio", { name: username })
  if (!found) throw new Error(`Nobody here is called ${username}.`)
  const weeks = cleanWeeks(found.weeks)
  portfolios.set(username, weeks)
  return { username: found.username, weeks }
}

export const saveWeek = (day: string, list: Week | null) => call<void>("save_week", { day, list })
export const addFriend = (name: string) => call<string>("add_friend", { name: name.trim().replace(/^@/, "") })
export const removeFriend = (name: string) => call<void>("remove_friend", { name })

export const changeUsername = (name: string) => call<string>("change_username", { name })

export type Provider = "google" | "github"

/** Leaves for Google or GitHub, which send the person back here logged in. */
export async function logIn(provider: Provider) {
  const { error } = await supabase!.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })
  if (error) throw new Error("Couldn't open the log-in page. Try again in a minute.")
}

export const logOut = () => supabase!.auth.signOut({ scope: "local" })

export async function deleteAccount() {
  await call<void>("delete_account")
  await logOut()
}
