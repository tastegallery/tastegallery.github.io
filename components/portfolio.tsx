"use client"

import * as React from "react"
import { Plus } from "lucide-react"
import IndexListCarousel from "@/components/ui/index-list-carousel"
import { emptyWeek, isEmpty, listWeeks, weekAt, weekRange, weeksStarted, type Song, type Week, type Weeks } from "@/lib/weeks"
import { SongPicker } from "./song-picker"
import type { Preview } from "./use-preview"
import { WeekPanel } from "./week-panel"

function caption(week: Week): string {
  const songs = week.filter((s): s is Song => !!s)
  return songs.length ? [...new Set(songs.map((s) => s.artist))].join(", ") : "No songs yet"
}

type Save = (week: string, songs: Week | null) => Promise<void>

/** Weeks that show a change at once, save it behind the scenes, and go back if saving fails. */
export function useWeeks(store: (week: string, songs: Week | null) => Promise<Week | null>) {
  const [weeks, setWeeks] = React.useState<Weeks | null>(null)
  const queue = React.useRef<Promise<unknown>>(Promise.resolve())

  const save: Save = async (week, songs) => {
    const before = weeks?.[week]
    const put = (value: Week | null | undefined, only?: Week | null) =>
      setWeeks((all) => {
        if (!all || (only !== undefined && (all[week] ?? null) !== only)) return all
        const next = { ...all }
        if (value) next[week] = value
        else delete next[week]
        return next
      })
    put(songs)
    const saving = queue.current.then(() => store(week, songs))
    queue.current = saving.catch(() => {})
    try {
      const stored = await saving
      if (stored) put(stored, songs)
    } catch (e) {
      put(before, songs)
      throw e
    }
  }
  return { weeks, setWeeks, save }
}

/** One person's weeks. Without `save` they can be played but not changed. `owner` names whose they are, if not the visitor's. */
export function Portfolio({ weeks, preview, owner, save }: { weeks: Weeks; preview: Preview; owner?: string; save?: Save }) {
  const [started] = React.useState(() => weeksStarted(new Date()))
  const [notice, setNotice] = React.useState("")
  const [editing, setEditing] = React.useState<{ week: string; slot: number } | null>(null)

  const ids = listWeeks(weeks, started)
  const last = ids[ids.length - 1]
  const attempt = (week: string, songs: Week | null) => {
    setNotice("")
    save?.(week, songs).catch((e: Error) => setNotice(e.message))
  }

  return (
    <>
      <IndexListCarousel
        ariaLabel={owner ? `${owner}'s weeks` : "Weeks"}
        label={owner ? `${owner}'s index` : undefined}
        initial={ids.length - 1}
        listEnd={
          save && (
            <div className="flex flex-none items-center justify-between gap-5 py-4 text-[13px] whitespace-nowrap text-black/60">
              <button type="button" onClick={() => attempt(weekAt(ids.length), emptyWeek())} className="flex items-center gap-2 py-1 hover:text-black">
                <Plus size={16} strokeWidth={1.5} /> Add new week
              </button>
              {ids.length > started && isEmpty(weeks[last]) && (
                <button type="button" onClick={() => attempt(last, null)} className="py-1 hover:text-black">
                  Remove {weekRange(last)}
                </button>
              )}
              {notice && <span role="alert">{notice}</span>}
            </div>
          )
        }
        slides={ids.map((id) => {
          const week = weeks[id] ?? emptyWeek()
          return {
            title: weekRange(id),
            caption: caption(week),
            render: () => (
              <WeekPanel
                week={week}
                preview={preview}
                edit={
                  save && {
                    open: (slot) => setEditing({ week: id, slot }),
                    move: (from, to) => {
                      const next = [...week]
                      ;[next[from], next[to]] = [next[to], next[from]]
                      attempt(id, next)
                    },
                  }
                }
              />
            ),
          }
        })}
      />
      {editing && save && (
        <SongPicker
          key={editing.week + editing.slot}
          title={`Song ${editing.slot + 1}, ${weekRange(editing.week)}`}
          current={weeks[editing.week]?.[editing.slot] ?? null}
          preview={preview}
          onPick={(song) => save(editing.week, (weeks[editing.week] ?? emptyWeek()).map((s, i) => (i === editing.slot ? song : s)))}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
