"use client"

import * as React from "react"
import { X } from "lucide-react"
import { changeUsername, deleteAccount, logIn, logOut, type Provider } from "@/lib/account"

export type AccountView = "login" | "username" | "account"

const PROVIDERS: [Provider, string][] = [
  ["google", "Google"],
  ["github", "GitHub"],
]

const field = "w-full rounded-none border-b border-black/30 bg-transparent pb-2 font-serif text-2xl outline-none placeholder:text-black/30 focus:border-black"
const primary = "rounded bg-black px-5 py-2.5 font-serif text-base text-white disabled:opacity-40"

type Props = {
  view: AccountView
  username?: string
  onRename: (name: string) => void
  onClose: () => void
}

/** Logging in, choosing a username, and the few things an account can do. */
export function AccountDialog({ view, username, onRename, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [sure, setSure] = React.useState(false)
  const [renaming, setRenaming] = React.useState(false)

  React.useEffect(() => {
    dialog.current?.showModal()
    dialog.current?.querySelector("input")?.focus()
  }, [])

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

  const saveName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get("username") ?? "")
    return attempt(async () => onRename(await changeUsername(name)))
  }
  const nameField = (label: string) => (
    <input name="username" required autoFocus aria-label={label} placeholder="Username" defaultValue={username} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} className={field} />
  )
  const leave = async () => {
    if (await attempt(logOut)) dialog.current?.close()
  }

  const link = username ? location.origin + location.pathname + "?u=" + username : ""
  const title = { login: "Log in", username: "Choose a username", account: username ?? "" }[view]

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
                  if (!(await saveName(e))) return
                  setRenaming(false)
                  setNote("Username changed. Links with your old one no longer work.")
                }}
                className="mb-7"
              >
                {nameField("New username")}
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
                onClick={leave}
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
        ) : view === "username" ? (
          <form
            onSubmit={async (e) => {
              if (await saveName(e)) dialog.current?.close()
            }}
            className="flex flex-col gap-6 text-sm"
          >
            {nameField("Username")}
            {note && <p role="alert">{note}</p>}
            <div className="flex items-center gap-5">
              <button type="submit" disabled={busy} className={primary}>
                Save username
              </button>
              <button type="button" disabled={busy} onClick={leave} className="line-button">
                Log out
              </button>
            </div>
            <p className="text-[13px] text-black/60">Friends find you by this name, and anyone who knows it can see your songs. You can change it later.</p>
          </form>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            {PROVIDERS.map(([id, name]) => (
              <button key={id} type="button" disabled={busy} onClick={() => attempt(() => logIn(id))} className={primary}>
                Continue with {name}
              </button>
            ))}
            {note && <p role="alert">{note}</p>}
            <p className="mt-3 text-[13px] text-black/60">New here? This makes your account too. Your email stays private.</p>
          </div>
        )}
      </div>
    </dialog>
  )
}
