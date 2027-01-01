"use client"

import * as React from "react"
import { X } from "lucide-react"
import { changeUsername, deleteAccount, logIn, logOut, signUp } from "@/lib/account"

export type AccountView = "login" | "signup" | "account"

const field = "w-full rounded-none border-b border-black/30 bg-transparent pb-2 font-serif text-2xl outline-none placeholder:text-black/30 focus:border-black"
const primary = "rounded bg-black px-5 py-2.5 font-serif text-base text-white disabled:opacity-40"

type Props = {
  view: AccountView
  username?: string
  onSwitch: (v: AccountView) => void
  onRename: (name: string) => void
  onClose: () => void
}

/** Logging in, signing up, and the few things an account can do. */
export function AccountDialog({ view, username, onSwitch, onRename, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [sure, setSure] = React.useState(false)
  const [renaming, setRenaming] = React.useState(false)

  React.useEffect(() => dialog.current?.showModal(), [])

  const attempt = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setNote("")
    try {
      await work()
      return true
    } catch (e) {
      setNote((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const get = (k: string) => String(data.get(k) ?? "")
    let ready = true
    const done = await attempt(async () => {
      if (view === "signup") ready = await signUp(get("username"), get("email"), get("password"))
      else await logIn(get("email"), get("password"))
    })
    if (!done) return
    if (ready) dialog.current?.close()
    else setNote("Check your email and open the link to finish signing up.")
  }

  const link = username ? location.origin + location.pathname + "?u=" + username : ""
  const title = { login: "Log in", signup: "Sign up", account: username ?? "" }[view]

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto w-[min(440px,94vw)] rounded border border-black/30 bg-white p-0 text-black backdrop:bg-white/80 max-sm:mt-4"
    >
      <div className="p-7">
        <div className="mb-7 flex items-center justify-between">
          <h2 className="font-serif text-3xl tracking-[-0.01em]">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="-m-2.5 grid size-10 place-items-center text-black/60 hover:text-black">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        {view === "account" ? (
          <div className="text-sm">
            {renaming ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const name = String(new FormData(e.currentTarget).get("username") ?? "")
                  const done = await attempt(async () => onRename(await changeUsername(name)))
                  if (!done) return
                  setRenaming(false)
                  setNote("Username changed. Links with your old one no longer work.")
                }}
                className="mb-7"
              >
                <input name="username" required autoFocus aria-label="New username" defaultValue={username} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} className={field} />
                <div className="mt-4 flex items-center gap-5">
                  <button type="submit" disabled={busy} className={primary}>
                    Save username
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenaming(false)
                      setNote("")
                    }}
                    className="line-button"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRenaming(true)
                  setSure(false)
                  setNote("")
                }}
                className="line-button -mt-4 mb-6 block"
              >
                Change username
              </button>
            )}
            <p className="text-black/60">Anyone with this link can see your songs.</p>
            <p className="mt-2 font-serif text-lg leading-snug break-all">{link}</p>
            <div className="mt-6 flex items-center gap-5">
              <button type="button" onClick={() => attempt(() => navigator.clipboard.writeText(link)).then((ok) => setNote(ok ? "Link copied." : "Select the link above to copy it."))} className={primary}>
                Copy link
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await attempt(logOut)) dialog.current?.close()
                }}
                className="line-button"
              >
                Log out
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!sure) return setSure(true)
                  if (await attempt(deleteAccount)) dialog.current?.close()
                }}
                className="line-button ml-auto"
              >
                {sure ? "Delete everything" : "Delete account"}
              </button>
            </div>
            {sure && !note && <p role="alert" className="mt-4">This deletes your songs and friends for good. Click again to go ahead.</p>}
            {note && <p role="status" className="mt-4">{note}</p>}
          </div>
        ) : (
          <form onSubmit={submit} key={view} className="flex flex-col gap-6">
            {view === "signup" && (
              <input name="username" required autoFocus aria-label="Username" placeholder="Username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} className={field} />
            )}
            <input name="email" type="email" required autoFocus={view === "login"} aria-label="Email" placeholder="Email" autoComplete="email" className={field} />
            <input name="password" type="password" required aria-label="Password" placeholder="Password" autoComplete={view === "signup" ? "new-password" : "current-password"} className={field} />
            {note && <p role="alert" className="text-sm">{note}</p>}
            <div className="flex items-center gap-5 text-sm">
              <button type="submit" disabled={busy} className={primary}>
                {title}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNote("")
                  onSwitch(view === "signup" ? "login" : "signup")
                }}
                className="line-button"
              >
                {view === "signup" ? "I have an account" : "Make an account"}
              </button>
            </div>
            {view === "signup" && <p className="text-[13px] text-black/60">Your songs can be seen by anyone who knows your username. Your email stays private.</p>}
          </form>
        )}
      </div>
    </dialog>
  )
}
