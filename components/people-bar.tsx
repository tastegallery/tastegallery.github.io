"use client"

import * as React from "react"
import { Plus } from "lucide-react"
import { friendName, friendUrl, loadFriend } from "@/lib/friends"

type Props = {
  /** The name for this site's own songs. */
  self: string
  friends: string[]
  /** The friend being viewed, or null for this site's own songs. */
  viewing: string | null
  canRemove: (url: string) => boolean
  onView: (url: string | null) => Promise<void>
  onAdd: (url: string) => Promise<void>
  onRemove: (url: string) => Promise<void>
}

/** One line of names above the index. Choosing one shows that person's songs. */
export function PeopleBar({ self, friends, viewing, canRemove, onView, onAdd, onRemove }: Props) {
  const [adding, setAdding] = React.useState(false)
  const [text, setText] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")

  const attempt = async (work: () => Promise<void>) => {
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
  const close = () => {
    setAdding(false)
    setText("")
    setNote("")
  }
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const url = friendUrl(text)
    if (!url) return setNote("Enter a GitHub username or a site link.")
    const done = await attempt(async () => {
      await loadFriend(url)
      if (!friends.includes(url)) await onAdd(url)
      await onView(url)
    })
    if (done) close()
  }

  const name = (url: string | null, label: string) => (
    <button
      key={label}
      type="button"
      aria-current={viewing === url ? "true" : undefined}
      onClick={() => attempt(() => onView(url))}
      className={"shrink-0 transition-colors hover:text-black " + (viewing === url ? "text-black" : "text-black/40")}
    >
      {label}
    </button>
  )

  return (
    <div className="people" aria-busy={busy}>
      <nav aria-label="People" className="flex min-w-0 items-center gap-5 overflow-x-auto [scrollbar-width:none]">
        {name(null, self)}
        {friends.map((url) => name(url, friendName(url)))}
      </nav>
      {adding ? (
        <form onSubmit={add} className="shrink-0">
          <input
            autoFocus
            aria-label="Friend's GitHub username or site link"
            placeholder="GitHub username"
            value={text}
            readOnly={busy}
            onChange={(e) => {
              setText(e.target.value)
              setNote("")
            }}
            onKeyDown={(e) => e.key === "Escape" && close()}
            onBlur={() => !text && close()}
            className="w-36 border-b border-black/30 bg-transparent outline-none placeholder:text-black/40 focus:border-black"
          />
        </form>
      ) : (
        <button type="button" aria-label="Add a friend" title="Add a friend" onClick={() => setAdding(true)} className="-m-1.5 shrink-0 p-1.5 text-black/40 hover:text-black">
          <Plus size={15} strokeWidth={1.5} />
        </button>
      )}
      {viewing && !adding && canRemove(viewing) && (
        <button type="button" onClick={() => attempt(() => onRemove(viewing))} className="shrink-0 text-black/40 hover:text-black">
          Remove {friendName(viewing)}
        </button>
      )}
      {note && <span role="alert" className="min-w-0 truncate" title={note}>{note}</span>}
    </div>
  )
}
