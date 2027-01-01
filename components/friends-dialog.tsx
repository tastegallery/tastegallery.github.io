"use client"

import * as React from "react"
import { X } from "lucide-react"
import { answerRequest, removeFriend, requestFriend, type Me } from "@/lib/account"
import { Avatar } from "./avatar"
import { UsernameField } from "./welcome"

type Props = {
  requests: Me["requests"]
  sent: Me["sent"]
  /** A username to start with, from someone's link. */
  invite: string
  /** Fetches friends and requests again after a change. */
  onChange: () => Promise<void>
  onClose: () => void
}

/** Asking people to be friends, and answering those who asked. */
export function FriendsDialog({ requests, sent, invite, onChange, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const form = React.useRef<HTMLFormElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")

  React.useEffect(() => {
    dialog.current?.showModal()
    if (!dialog.current?.querySelector("[data-request]")) form.current?.querySelector("input")?.focus()
  }, [])

  const attempt = async (work: () => Promise<string>) => {
    setBusy(true)
    setNote("")
    try {
      const done = await work()
      await onChange()
      setNote(done)
    } catch (e) {
      setNote((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Friends"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto w-[min(440px,94vw)] border border-black bg-white p-0 text-black backdrop:bg-white/80 max-sm:mt-4"
    >
      <div className="p-7 text-sm">
        <div className="mb-7 flex items-center justify-between">
          <h2 className="font-serif text-3xl tracking-[-0.01em]">Friends</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="btn btn-icon">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {requests.map((p) => (
          <div key={p.username} data-request className="flex items-center gap-3 border-t border-black/15 py-3">
            <Avatar name={p.username} src={p.avatar} size={32} />
            <span className="min-w-0 flex-1 truncate">{p.username}</span>
            <button type="button" disabled={busy} aria-label={`Accept ${p.username}`} onClick={() => attempt(async () => (await answerRequest(p.username, true), `You and ${p.username} are friends.`))} className="btn btn-s">
              Accept
            </button>
            <button type="button" disabled={busy} aria-label={`Decline ${p.username}`} onClick={() => attempt(async () => (await answerRequest(p.username, false), ""))} className="btn btn-s">
              Decline
            </button>
          </div>
        ))}

        <form
          ref={form}
          className={requests.length ? "mt-6" : ""}
          onSubmit={(e) => {
            e.preventDefault()
            const name = String(new FormData(e.currentTarget).get("username") ?? "").trim().replace(/^@/, "").toLowerCase()
            attempt(async () => {
              const result = await requestFriend(name)
              form.current?.reset()
              return result === "friends" ? `You and ${name} are friends.` : `Request sent to ${name}.`
            })
          }}
        >
          <UsernameField label="Friend's username" value={invite} />
          <button type="submit" disabled={busy} className="btn mt-5">
            Send request
          </button>
        </form>
        {note && <p role="status" className="mt-4">{note}</p>}

        {sent.length > 0 && (
          <div className="mt-7">
            <h3 className="mb-2 text-[13px] text-black/60">Waiting for an answer</h3>
            {sent.map((name) => (
              <div key={name} className="flex items-center gap-3 border-t border-black/15 py-3">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <button type="button" disabled={busy} aria-label={`Cancel the request to ${name}`} onClick={() => attempt(async () => (await removeFriend(name), ""))} className="btn btn-s">
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </dialog>
  )
}
