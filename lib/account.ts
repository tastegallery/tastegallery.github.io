import { createClient } from "@supabase/supabase-js"
import { cleanWeeks } from "./friends"
import type { Week, Weeks } from "./weeks"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? ""

/** Accounts are on when the site is built with a Supabase project. Otherwise songs live in files. */
export const ACCOUNTS = !!url && !!key

export const supabase = ACCOUNTS ? createClient(url, key) : null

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

const authMessage = (e: { code?: string; message: string }) =>
  ({
    invalid_credentials: "That email and password don't match.",
    user_already_exists: "There's already an account with that email. Log in instead.",
    email_exists: "There's already an account with that email. Log in instead.",
    weak_password: "Choose a longer password, at least 8 characters.",
    email_address_invalid: "That email address doesn't look right.",
    over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
    email_not_confirmed: "Open the link in the email we sent you first, then log in.",
  })[e.code ?? ""] ?? "Something went wrong. Try again in a minute."

export async function logIn(email: string, password: string) {
  const { error } = await supabase!.auth.signInWithPassword({ email, password })
  if (error) throw new Error(authMessage(error))
}

/** Returns false when the person must open an email before they can log in. */
export async function signUp(username: string, email: string, password: string): Promise<boolean> {
  const name = username.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,20}$/.test(name)) throw new Error("Usernames are 3 to 20 letters, numbers or underscores.")
  if (password.length < 8) throw new Error("Choose a longer password, at least 8 characters.")
  if (!(await call<boolean>("username_free", { name }))) throw new Error(`${name} is taken. Try another username.`)
  const { data, error } = await supabase!.auth.signUp({ email, password, options: { data: { username: name } } })
  if (error) throw new Error(authMessage(error))
  return !!data.session
}

export const logOut = () => supabase!.auth.signOut({ scope: "local" })

export async function deleteAccount() {
  await call<void>("delete_account")
  await logOut()
}
