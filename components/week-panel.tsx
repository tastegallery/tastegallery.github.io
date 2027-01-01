"use client"

/* eslint-disable @next/next/no-img-element */
import * as React from "react"
import { Pencil, Plus } from "lucide-react"
import { SLOTS, type Song, type Week } from "@/lib/weeks"
import { PlayRing } from "./play-icon"
import type { Preview } from "./use-preview"

type Drag = { from: number; over: number | null; dx: number; dy: number }

type Props = {
  week: Week
  preview: Preview
  /** Left out on the public site, where nothing can be changed. */
  edit?: { open: (slot: number) => void; move: (from: number, to: number) => void }
}

/** How long a finger rests on a cover before it lifts. Shorter touches scroll, swipe or play. */
const HOLD = 350

/** Six places for songs. Drag a cover (hold it first on a touch screen), or press Shift and an arrow key, to swap it with another place. */
export function WeekPanel({ week, preview, edit }: Props) {
  const root = React.useRef<HTMLDivElement>(null)
  const [drag, setDrag] = React.useState<Drag | null>(null)
  const press = React.useRef<{ slot: number; x: number; y: number; moved: boolean; touch: boolean } | null>(null)
  const hold = React.useRef(0)
  const justDragged = React.useRef(false)
  /** Where each cover was before a move, so it can glide from there to its new place. */
  const glide = React.useRef<Map<string, DOMRect> | null>(null)
  const focus = React.useRef<number | null>(null)

  const covers = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-song]") ?? [])]
  const remember = () => {
    glide.current = new Map(covers().map((el) => [el.dataset.song!, el.getBoundingClientRect()]))
  }

  React.useLayoutEffect(() => {
    const before = glide.current
    if (before) {
      glide.current = null
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        for (const el of covers()) {
          const was = before.get(el.dataset.song!)
          const now = el.getBoundingClientRect()
          const dx = was ? was.left - now.left : 0
          const dy = was ? was.top - now.top : 0
          if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.7,.2,1)" })
        }
      }
    }
    if (focus.current !== null) {
      root.current?.querySelector<HTMLElement>(`[data-slot="${focus.current}"] .cover`)?.focus()
      focus.current = null
    }
  })

  // Once a cover is lifted, the same touch must not also scroll the page or swipe to another week.
  React.useEffect(() => {
    const el = root.current!
    const keepStill = (e: TouchEvent) => {
      if (press.current?.moved && e.cancelable) e.preventDefault()
    }
    const keepWeek = (e: TouchEvent) => {
      if (justDragged.current) e.stopPropagation()
    }
    el.addEventListener("touchmove", keepStill, { passive: false })
    el.addEventListener("touchend", keepWeek)
    return () => {
      el.removeEventListener("touchmove", keepStill)
      el.removeEventListener("touchend", keepWeek)
      window.clearTimeout(hold.current)
    }
  }, [])

  const slotAt = (x: number, y: number) => {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-slot]")
    return cell && root.current?.contains(cell) ? Number(cell.dataset.slot) : null
  }

  const release = (drop: boolean) => {
    window.clearTimeout(hold.current)
    press.current = null
    if (!drag) return
    justDragged.current = true
    remember()
    setDrag(null)
    if (drop && drag.over !== null && drag.over !== drag.from) edit?.move(drag.from, drag.over)
  }

  const handlers = (slot: number): React.ComponentProps<"button"> =>
    edit
      ? {
          onPointerDown: (e) => {
            justDragged.current = false
            if (e.button !== 0) return
            const touch = e.pointerType !== "mouse"
            const p = { slot, x: e.clientX, y: e.clientY, moved: false, touch }
            press.current = p
            window.clearTimeout(hold.current)
            if (!touch) return
            const el = e.currentTarget
            const id = e.pointerId
            hold.current = window.setTimeout(() => {
              if (press.current !== p) return
              p.moved = true
              el.setPointerCapture(id)
              navigator.vibrate?.(12)
              setDrag({ from: slot, over: slot, dx: 0, dy: 0 })
            }, HOLD)
          },
          onPointerMove: (e) => {
            const p = press.current
            if (!p) return
            const dx = e.clientX - p.x
            const dy = e.clientY - p.y
            if (!p.moved) {
              if (Math.hypot(dx, dy) < (p.touch ? 10 : 6)) return
              if (p.touch) {
                window.clearTimeout(hold.current)
                press.current = null
                return
              }
              p.moved = true
              // Keeps the move with this cover, so passing over the index doesn't switch weeks.
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            setDrag({ from: slot, over: slotAt(e.clientX, e.clientY), dx, dy })
          },
          onPointerUp: () => release(true),
          onPointerCancel: () => release(false),
          onPointerLeave: () => {
            if (press.current?.moved) return
            window.clearTimeout(hold.current)
            press.current = null
          },
          onContextMenu: (e) => {
            if (press.current?.touch) e.preventDefault()
          },
          onKeyDown: (e) => {
            if (e.key === "Escape") release(false)
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]
            if (!step || !e.shiftKey) return
            e.preventDefault()
            const to = slot + step
            if (to < 0 || to >= SLOTS) return
            remember()
            focus.current = to
            edit.move(slot, to)
          },
        }
      : {}

  return (
    <div ref={root} className="picks">
      {week.map((song, slot) => (
        <div key={slot} className="cell" data-slot={slot} data-over={drag && drag.over === slot && drag.from !== slot ? "1" : "0"}>
          {song ? (
            <Pick
              song={song}
              preview={preview}
              onEdit={edit && (() => edit.open(slot))}
              offset={drag?.from === slot ? drag : null}
              cover={handlers(slot)}
              onPlay={() => {
                if (!justDragged.current) preview.toggle(song)
                justDragged.current = false
              }}
            />
          ) : edit ? (
            <button type="button" aria-label={`Add song ${slot + 1}`} title="Add a song" onClick={() => edit.open(slot)} className="slot">
              <Plus size={24} strokeWidth={1.25} />
            </button>
          ) : (
            <div className="slot" />
          )}
        </div>
      ))}
    </div>
  )
}

type PickProps = {
  song: Song
  preview: Preview
  onEdit?: () => void
  onPlay: () => void
  offset: { dx: number; dy: number } | null
  cover: React.ComponentProps<"button">
}

function Pick({ song, preview, onEdit, onPlay, offset, cover }: PickProps) {
  const status = preview.statusOf(song)
  return (
    <div className="pick" data-song={song.id} data-drag={offset ? "1" : "0"} style={offset ? { transform: `translate(${offset.dx}px, ${offset.dy}px)` } : undefined}>
      <div className="art">
        <button
          type="button"
          aria-label={`${status === "playing" ? "Pause" : "Play"} ${song.name} by ${song.artist}`}
          className="cover absolute inset-0"
          data-movable={onEdit ? "1" : "0"}
          {...cover}
          onClick={onPlay}
        >
          {song.artwork && <img src={(song.artwork.startsWith("/") ? process.env.NEXT_PUBLIC_BASE : "") + song.artwork} alt=""
              draggable={false}
              onError={(e) => {
                // Some older covers were never made in the bigger size.
                const smaller = e.currentTarget.src.replace(/-t\d+x\d+\./, "-large.")
                if (smaller !== e.currentTarget.src) e.currentTarget.src = smaller
              }}
              className="size-full object-cover"
            />}
          <span className="over absolute inset-0 grid place-items-center bg-black/35 text-white" data-show={status === "loading" ? "1" : "0"}>
            <PlayRing status={status} progress={preview.progress} size={52} />
          </span>
          {status === "playing" && <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-white" style={{ transform: `scaleX(${preview.progress})` }} />}
        </button>
        {onEdit && (
          <button type="button" aria-label={`Change ${song.name}`} title="Change song" onClick={onEdit} className="over mouse-edit absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-white text-black">
            <Pencil size={13} strokeWidth={1.5} />
          </button>
        )}
      </div>
      {onEdit && (
        <button type="button" aria-label={`Change ${song.name}`} onClick={onEdit} className="touch-edit float-right -mr-2 size-9 place-items-center text-black/50">
          <Pencil size={15} strokeWidth={1.5} />
        </button>
      )}
      <p className="mt-1.5 line-clamp-2 text-[13px] leading-tight font-medium" title={song.name}>
        <a href={song.link || undefined} target="_blank" rel="noreferrer" draggable={false} className="hover:underline">{song.name}</a>
      </p>
      <p className="truncate text-[13px] leading-snug text-black/60" title={song.artist}>{status === "failed" ? "Won't play in this browser" : status === "blocked" ? "Tap Listen in browser" : song.artist}</p>
    </div>
  )
}
