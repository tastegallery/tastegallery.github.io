"use client"

import * as React from "react"
import { X } from "lucide-react"
import { answerRequest, removeFriend, type Me } from "@/lib/account"
import { Avatar } from "./avatar"

type Props = {
  requests: Me["requests"]
  sent: Me["sent"]
  /** Fetches friends and requests again after a change. */
  onChange: () => Promise<void>
  onClose: () => void
}

/** Answering people who asked to be friends, and taking back requests. */
export function FriendsDialog({ requests, sent, onChange, onClose }: Props) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")

  React.useEffect(() => dialog.current?.showModal(), [])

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
      aria-label="Friend requests"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto w-[min(440px,94vw)] rounded border border-black/30 bg-white p-0 text-black backdrop:bg-white/80 max-sm:mt-4"
    >
      <div className="p-7 text-sm">
        <div className="mb-7 flex items-center justify-between">
          <h2 className="font-serif text-3xl tracking-[-0.01em]">Requests</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="-m-2.5 grid size-10 place-items-center text-black/60 hover:text-black">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {requests.map((p) => (
          <div key={p.username} className="flex items-center gap-4 border-t border-black/15 py-3">
            <Avatar name={p.username} src={p.avatar} size={32} />
            <span className="min-w-0 flex-1 truncate">{p.username}</span>
            <button type="button" disabled={busy} aria-label={`Accept ${p.username}`} onClick={() => attempt(async () => (await answerRequest(p.username, true), `You and ${p.username} are friends.`))} className="line-button">
              Accept
            </button>
            <button type="button" disabled={busy} aria-label={`Decline ${p.username}`} onClick={() => attempt(async () => (await answerRequest(p.username, false), ""))} className="line-button">
              Decline
            </button>
          </div>
        ))}

        {!requests.length && !sent.length && !note && <p className="text-black/60">No requests right now.</p>}
        {note && <p role="status" className="mt-4">{note}</p>}

        {sent.length > 0 && (
          <div className={requests.length ? "mt-7" : ""}>
            <h3 className="mb-2 text-[13px] text-black/60">Waiting for an answer</h3>
            {sent.map((name) => (
              <div key={name} className="flex items-center gap-4 border-t border-black/15 py-3">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <button type="button" disabled={busy} aria-label={`Cancel the request to ${name}`} onClick={() => attempt(async () => (await removeFriend(name), ""))} className="line-button">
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
