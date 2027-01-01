"use client"

import * as React from "react"
import { X } from "lucide-react"
import { changeUsername, deleteAccount, logOut, setAvatar, type Profile } from "@/lib/account"
import { squarePicture } from "@/lib/picture"
import { Avatar } from "./avatar"
import { primary, UsernameField } from "./welcome"

type Props = { me: Profile; onChange: (change: Partial<Profile>) => void; onClose: () => void }

/** The few things an account can do. */
export function AccountDialog({ me, onChange, onClose }: Props) {
  const { username, avatar } = me
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [sure, setSure] = React.useState(false)
  const [renaming, setRenaming] = React.useState(false)

  React.useEffect(() => {
    dialog.current?.showModal()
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

  const savePicture = (picture: () => Promise<string | null>) =>
    attempt(async () => {
      const next = await picture()
      await setAvatar(next)
      onChange({ avatar: next })
    })
  const leave = async () => {
    if (await attempt(logOut)) dialog.current?.close()
  }

  const link = location.origin + location.pathname + "?u=" + username

  return (
    <dialog
      ref={dialog}
      aria-label="Your account"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto w-[min(440px,94vw)] rounded border border-black/30 bg-white p-0 text-black backdrop:bg-white/80 max-sm:mt-4"
    >
      <div className="p-7">
        <div className="mb-7 flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={username} src={avatar} size={64} />
            <div className="min-w-0">
              <h2 className="truncate font-serif text-3xl tracking-[-0.01em]">{username}</h2>
              <div className="mt-1 flex gap-4 text-sm">
                <label className="line-button cursor-pointer has-[:focus-visible]:outline-2">
                  {avatar ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ""
                      if (file) savePicture(() => squarePicture(file))
                    }}
                  />
                </label>
                {avatar && (
                  <button type="button" disabled={busy} onClick={() => savePicture(async () => null)} className="line-button">
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="-m-2.5 grid size-10 place-items-center text-black/60 hover:text-black">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
          <div className="text-sm">
            {renaming ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const name = String(new FormData(e.currentTarget).get("username") ?? "")
                  if (!(await attempt(async () => onChange({ username: await changeUsername(name) })))) return
                  setRenaming(false)
                  setNote("Username changed. Invite links with your old one no longer work.")
                }}
                className="mb-7"
              >
                <UsernameField label="New username" value={username} />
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
                className="line-button mb-6 block"
              >
                Change username
              </button>
            )}
            <p className="text-black/60">Send a friend this link so they can add you.</p>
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
      </div>
    </dialog>
  )
}
