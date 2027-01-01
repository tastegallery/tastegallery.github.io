"use client"

import * as React from "react"
import { Check, Plus } from "lucide-react"
import { Avatar } from "./avatar"

/** `avatar` is left out where people have no pictures. */
export type Person = { id: string; name: string; avatar?: string | null }

type Props = {
  /** The first name on the line, for the site's or the visitor's own songs. */
  self: string
  selfAvatar?: string | null
  friends: Person[]
  /** Whoever is being viewed, or null for `self`. */
  viewing: Person | null
  onView: (id: string | null) => Promise<void>
  /** Adds whoever was typed in, and may return something to tell the person. Left out when friends can't be added. */
  onAdd?: (text: string) => Promise<string | void>
  /** A name to start the box with, from someone's link. */
  invite?: string
  /** Opens the window with friend requests. Left out when there are none. */
  requests?: { label: string; waiting: boolean; onOpen: () => void }
  /** Left out when the person being viewed can't be removed. */
  onRemove?: () => Promise<void>
  placeholder: string
  /** Sits at the far end of the line. */
  children?: React.ReactNode
}

/** One line of names above the index. Choosing one shows that person's songs. */
export function PeopleBar({ self, selfAvatar, friends, viewing, onView, onAdd, invite = "", requests, onRemove, placeholder, children }: Props) {
  const [adding, setAdding] = React.useState(!!invite)
  const [text, setText] = React.useState(invite)
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [worked, setWorked] = React.useState(false)
  // Whose Remove button was pressed once and now asks to be sure.
  const [sure, setSure] = React.useState("")
  React.useEffect(() => {
    if (!sure) return
    const timer = window.setTimeout(() => setSure(""), 5000)
    return () => window.clearTimeout(timer)
  }, [sure])
  React.useEffect(() => {
    if (!note) return
    const timer = window.setTimeout(() => setNote(""), 5000)
    return () => window.clearTimeout(timer)
  }, [note])

  const known = !viewing || friends.some((f) => f.id === viewing.id)

  const attempt = async (work: () => Promise<string | void>) => {
    setBusy(true)
    setNote("")
    try {
      return { said: (await work()) ?? "" }
    } catch (e) {
      setWorked(false)
      setNote((e as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const close = () => {
    setAdding(false)
    setText("")
    setNote("")
  }

  const name = (person: Person | null) => {
    const avatar = person ? person.avatar : selfAvatar
    const on = (viewing?.id ?? null) === (person?.id ?? null)
    return (
      <button
        key={person?.id ?? ""}
        type="button"
        aria-current={on ? "true" : undefined}
        onClick={() => attempt(() => onView(person?.id ?? null))}
        className={"flex shrink-0 items-center gap-2 transition-colors hover:text-black " + (on ? "text-black" : "text-black/40")}
      >
        {avatar !== undefined && <Avatar name={person?.name ?? self} src={avatar} size={24} />}
        {person?.name ?? self}
      </button>
    )
  }

  return (
    <div className="people" aria-busy={busy}>
      <p className="wordmark">TasteGallery</p>
      <div className="flex min-w-0 flex-1 items-center gap-5">
        <nav aria-label="People" className="flex min-w-0 items-center gap-5 overflow-x-auto [scrollbar-width:none]">
        {name(null)}
        {friends.map(name)}
        {viewing && !known && name(viewing)}
      </nav>
      {onAdd && viewing && !known && (
        <button type="button" onClick={() => attempt(() => onAdd(viewing.name))} className="line-button shrink-0">
          Add friend
        </button>
      )}
      {onAdd &&
        (adding ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const done = text.trim() && (await attempt(() => onAdd(text)))
              if (!done) return
              close()
              setWorked(true)
              setNote(done.said)
            }}
            className="shrink-0"
          >
            <input
              autoFocus
              aria-label={"Friend's " + placeholder}
              placeholder={placeholder}
              enterKeyHint="send"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={text}
              readOnly={busy}
              onChange={(e) => {
                setText(e.target.value)
                setNote("")
              }}
              onKeyDown={(e) => e.key === "Escape" && close()}
              onBlur={() => !text && close()}
              className="w-36 rounded-none border-b border-black/30 bg-transparent outline-none placeholder:text-black/40 focus:border-black max-sm:text-base"
            />
          </form>
        ) : (
          <button type="button" aria-label="Add a friend" title="Add a friend" onClick={() => setAdding(true)} className="-m-1.5 flex shrink-0 items-center gap-1.5 p-1.5 text-black/40 hover:text-black">
            <Plus size={15} strokeWidth={1.5} />
            {!friends.length && !viewing && "Add a friend"}
          </button>
        ))}
      {requests && !adding && (
        <button type="button" onClick={requests.onOpen} className={"shrink-0 " + (requests.waiting ? "line-button" : "text-black/40 hover:text-black")}>
          {requests.label}
        </button>
      )}
      {viewing && onRemove && !adding && (
        <button
          type="button"
          onBlur={() => setSure("")}
          onClick={async () => {
            if (sure !== viewing.id) return setSure(viewing.id)
            setSure("")
            if (!(await attempt(onRemove))) return
            setWorked(true)
            setNote(`${viewing.name} was removed.`)
          }}
          className="line-button shrink-0"
        >
          {sure === viewing.id ? "Yes, remove" : "Remove friend"}
        </button>
      )}
      {note && (
        <span role={worked ? "status" : "alert"} className="people-note min-w-0 truncate" title={note}>
          {worked && <Check size={15} strokeWidth={1.5} className="mr-1.5 inline align-[-2px]" />}
          {note}
        </span>
      )}
      </div>
      {children && <div className="flex shrink-0 items-center gap-5">{children}</div>}
    </div>
  )
}
