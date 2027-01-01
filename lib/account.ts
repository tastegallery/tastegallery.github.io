import { createClient } from "@supabase/supabase-js"
import { cleanWeeks } from "./friends"
import type { Week, Weeks } from "./weeks"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? ""

/** Accounts are on when the site is built with a Supabase project. Otherwise songs live in files. */
export const ACCOUNTS = !!url && !!key

// Read before the client starts, as it may tidy the address.
const returned = typeof location === "undefined" ? null : new URLSearchParams(location.search)

/** Why coming back from Google didn't log the person in, if it didn't. */
export const loginProblem = !returned?.has("error") ? "" : returned.get("error") === "access_denied" ? "Log-in was cancelled." : "Logging in didn't work. Try again."

export const supabase = ACCOUNTS ? createClient(url, key, { auth: { flowType: "pkce" } }) : null

// The database's own messages are written for people; anything else gets a plain one.
async function call<T>(name: string, args: object = {}): Promise<T> {
  const { data, error } = await supabase!.rpc(name, args)
  if (!error) return data as T
  // The site is newer than its database.
  if (error.code === "PGRST202") throw new Error("This isn't switched on yet. Try again later.")
  throw new Error(error.code === "P0001" ? error.message : "Couldn't reach TasteGallery. Check your connection, then try again.")
}

export type Profile = { username: string; avatar: string | null }
export type Me = Profile & {
  weeks: Weeks
  friends: Profile[]
  /** People waiting for an answer. */
  requests: Profile[]
  /** Usernames that haven't answered yet. */
  sent: string[]
}

export async function loadMe(): Promise<Me | null> {
  const me = await call<Me | null>("me")
  return me && { ...me, weeks: cleanWeeks(me.weeks), requests: me.requests ?? [], sent: me.sent ?? [] }
}

const portfolios = new Map<string, Profile & { weeks: Weeks }>()

/** A friend's songs. */
export async function loadPortfolio(username: string): Promise<Profile & { weeks: Weeks }> {
  const known = portfolios.get(username)
  if (known) return known
  const found = await call<(Profile & { weeks: unknown }) | null>("portfolio", { name: username })
  if (!found) throw new Error(`You and ${username} aren't friends anymore.`)
  const person = { ...found, weeks: cleanWeeks(found.weeks) }
  portfolios.set(username, person)
  return person
}

/** Drops songs kept from people who are no longer friends. */
export function forgetOthers(friends: Profile[]) {
  for (const name of portfolios.keys()) if (!friends.some((f) => f.username === name)) portfolios.delete(name)
}

const INVITE = "tastelist-invite"

/** The username in a link such as ?u=name. Kept through logging in, which leaves the page. */
export function readInvite(): string {
  const name = (new URLSearchParams(location.search).get("u") ?? sessionStorage.getItem(INVITE) ?? "").toLowerCase()
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return ""
  sessionStorage.setItem(INVITE, name)
  return name
}
export const forgetInvite = () => sessionStorage.removeItem(INVITE)

export const saveWeek = (day: string, list: Week | null) => call<void>("save_week", { day, list })
export const requestFriend = (name: string) => call<"friends" | "sent">("request_friend", { name: name.trim().replace(/^@/, "") })
export const answerRequest = (name: string, accept: boolean) => call<void>("answer_request", { name, accept })
export const removeFriend = (name: string) => call<void>("remove_friend", { name })

export const setAvatar = (picture: string | null) => call<void>("set_avatar", { picture })
export const changeUsername = (name: string) => call<string>("change_username", { name })

/** Leaves for Google, which sends the person back here logged in. */
export async function logIn() {
  const { error } = await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } })
  if (error) throw new Error("Couldn't open the log-in page. Try again in a minute.")
}

export const logOut = () => supabase!.auth.signOut({ scope: "local" })

export async function deleteAccount() {
  await call<void>("delete_account")
  await logOut()
}
