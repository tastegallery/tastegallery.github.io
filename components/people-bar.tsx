"use client"

import * as React from "react"
import { Plus } from "lucide-react"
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
  /** Adds and opens whoever was typed in. Left out when friends can't be added. */
  onAdd?: (text: string) => Promise<void>
  /** Opens a window for friends and requests, in place of typing a name here. */
  onFriends?: () => void
  requests?: number
  /** Left out when the person being viewed can't be removed. */
  onRemove?: () => Promise<void>
  placeholder: string
  /** Sits at the far end of the line. */
  children?: React.ReactNode
}

/** One line of names above the index. Choosing one shows that person's songs. */
export function PeopleBar({ self, selfAvatar, friends, viewing, onView, onAdd, onFriends, requests = 0, onRemove, placeholder, children }: Props) {
  const [adding, setAdding] = React.useState(false)
  const [text, setText] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState("")
  const known = !viewing || friends.some((f) => f.id === viewing.id)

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
      <nav aria-label="People" className="flex min-w-0 items-center gap-5 overflow-x-auto [scrollbar-width:none]">
        {name(null)}
        {friends.map(name)}
        {viewing && !known && name(viewing)}
      </nav>
      {onAdd && viewing && !known && (
        <button type="button" onClick={() => attempt(() => onAdd(viewing.name))} className="btn btn-s shrink-0">
          Add friend
        </button>
      )}
      {onAdd &&
        (adding ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (text.trim() && (await attempt(() => onAdd(text)))) close()
            }}
            className="shrink-0"
          >
            <input
              autoFocus
              aria-label={"Friend's " + placeholder}
              placeholder={placeholder}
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
          <button type="button" aria-label="Add a friend" title="Add a friend" onClick={() => setAdding(true)} className="btn btn-s shrink-0">
            <Plus size={15} strokeWidth={1.5} />
            {!friends.length && !viewing && "Add a friend"}
          </button>
        ))}
      {onFriends && (
        <button type="button" aria-label={requests ? undefined : "Add a friend"} onClick={onFriends} className={"btn btn-s shrink-0" + (viewing && !requests ? " max-sm:hidden!" : "")}>
          {requests ? (
            `${requests} request${requests === 1 ? "" : "s"}`
          ) : (
            <>
              <Plus size={15} strokeWidth={1.5} />
              {!friends.length && "Add a friend"}
            </>
          )}
        </button>
      )}
      {viewing && onRemove && !adding && (
        <button type="button" onClick={() => attempt(onRemove)} className="btn btn-s shrink-0">
          Remove<span className="max-sm:hidden"> {viewing.name}</span>
        </button>
      )}
      {note && (
        <span role="alert" className="people-note min-w-0 truncate" title={note}>
          {note}
        </span>
      )}
      {children && <div className="ml-auto flex shrink-0 items-center gap-5">{children}</div>}
    </div>
  )
}
