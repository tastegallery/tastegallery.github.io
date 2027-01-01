"use client"

import * as React from "react"

/*
 * Index List Carousel by @kedhareswer on 21st.dev. Big numbered titles on one
 * side, one panel on the other. Hover, focus or tap a title and the panels
 * crossfade. The active row opens to show its caption.
 *
 * The list is the original. The panel differs: it shows any content through
 * `render` instead of one image, so the painted landscapes and autoplay are gone,
 * and it fades instead of wiping.
 */

export type Slide = {
  title: string
  caption?: string
  /** Panel content. Called for weeks already opened and the ones next to the open one. */
  render: () => React.ReactNode
}

export type IndexListCarouselProps = {
  slides: Slide[]
  /** Small label above the list. */
  label?: string
  /** Row that is open at first, and again whenever this changes. */
  initial?: number
  /** Sits after the last row. */
  listEnd?: React.ReactNode
  ariaLabel?: string
}

export function wrap(i: number, n: number): number {
  return n ? ((i % n) + n) % n : 0
}

export function pad2(n: number): string {
  return n < 10 ? "0" + n : String(n)
}

const IL_CSS = `
.il-root{--il-ink:var(--foreground);--il-muted:color-mix(in srgb,var(--il-ink) 60%,transparent);--il-faint:color-mix(in srgb,var(--il-ink) 28%,transparent);--il-line:color-mix(in srgb,var(--il-ink) 12%,transparent);position:relative;width:100%;height:100svh;display:grid;grid-template-columns:minmax(260px,42%) 1fr;gap:clamp(16px,3vw,48px);padding:max(44px,min(4vw,56px)) clamp(16px,4vw,56px) clamp(16px,4vw,56px);box-sizing:border-box;overflow:hidden;background:var(--background);color:var(--il-ink)}
.il-list{position:relative;display:flex;flex-direction:column;justify-content:safe center;min-height:0;overflow:auto;scrollbar-width:none}
.il-list::-webkit-scrollbar{display:none}
.il-label{display:flex;justify-content:space-between;margin-bottom:clamp(12px,2.4vh,24px);font:500 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--il-muted)}
.il-row{appearance:none;flex:none;display:grid;grid-template-columns:auto 1fr;column-gap:14px;align-items:baseline;width:100%;padding:10px 0;border:0;border-bottom:1px solid var(--il-line);background:transparent;color:var(--il-faint);text-align:left;cursor:pointer;transition:color .35s ease,padding .45s cubic-bezier(.2,.7,.2,1)}
.il-row:first-of-type{border-top:1px solid var(--il-line)}
.il-row:hover{color:var(--il-ink)}
.il-row[data-on='1']{color:var(--il-ink);padding-left:12px}
.il-row:focus-visible{outline:2px solid var(--il-ink);outline-offset:-2px}
.il-num{font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.1em;color:var(--il-muted)}
.il-title{font:500 clamp(22px,3.2vw,44px)/1.1 ui-serif,Georgia,'Times New Roman',serif;letter-spacing:-.01em}
.il-more{grid-column:2;display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.7,.2,1)}
.il-row[data-on='1'] .il-more{grid-template-rows:1fr}
.il-more>span{overflow:hidden;font:400 13px/1.45 ui-sans-serif,system-ui,sans-serif;color:var(--il-muted);padding-top:2px}
.il-pane{position:relative;min-height:0;min-width:0;overflow:hidden;container-type:size}
.il-layer{position:absolute;inset:0;visibility:hidden;opacity:0;transition:opacity .6s ease,visibility 0s linear .6s}
.il-layer[data-on='1']{visibility:visible;z-index:1;opacity:1;transition:opacity .6s ease,visibility 0s}
.il-whose{display:none}
@media (max-width:720px){
  .il-whose{display:block;margin:4px 0 -8px;font:500 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--il-muted)}
  .il-root{--il-w:calc(100vw - 32px);--il-cols:2;--il-rows:3;--il-gap:14px;display:flex;flex-direction:column;height:auto;min-height:100svh;gap:18px;padding:92px 16px calc(28px + env(safe-area-inset-bottom));overflow:visible}
  .il-list{flex:none;flex-direction:row;justify-content:flex-start;align-items:baseline;gap:26px;margin:0 -16px;padding:4px 16px 12px;overflow:auto hidden;border-bottom:1px solid var(--il-line)}
  .il-label,.il-more{display:none}
  .il-row,.il-row:first-of-type,.il-row[data-on='1']{width:auto;padding:0;border:0;column-gap:8px;white-space:nowrap}
  .il-title{font-size:30px}
  .il-pane{flex:none;touch-action:pan-y;height:calc(((var(--il-w) - (var(--il-cols) - 1)*var(--il-gap))/var(--il-cols) + 62px)*var(--il-rows) + (var(--il-rows) - 1)*var(--il-gap))}
}
@media (min-width:520px) and (max-width:720px){.il-root{--il-cols:3;--il-rows:2}}
@media (prefers-reduced-motion:reduce){.il-row,.il-more{transition:none!important}}
`

const open = (s: { seen: number[] }, i: number) => ({ active: i, seen: s.seen.includes(i) ? s.seen : [...s.seen, i] })

export default function IndexListCarousel({ slides, label = "Index", initial = 0, listEnd, ariaLabel = "Index" }: IndexListCarouselProps) {
  // Opened panels stay in place, so each one can fade out from wherever its fade had got to.
  const [{ active, seen }, setState] = React.useState({ active: initial, seen: [initial] })
  const [opened, setOpened] = React.useState(initial)
  if (opened !== initial) {
    setOpened(initial)
    setState((s) => open(s, initial))
  }
  const rows = React.useRef<(HTMLButtonElement | null)[]>([])

  const show = (i: number) => setState((s) => (s.active === i ? s : open(s, i)))

  // Keeps the open row in view: down the list, or along it on a phone.
  const list = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    const row = rows.current[active]
    const box = list.current
    if (!row || !box) return
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: row.offsetLeft - 16, behavior: "smooth" })
    else if (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) row.scrollIntoView({ block: "nearest" })
  }, [active])

  // On a phone, swiping the panel sideways goes to the next or previous row.
  const swipe = React.useRef<{ x: number; y: number; at: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp } : null
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = swipe.current
    swipe.current = null
    if (!from || e.timeStamp - from.at > 600) return
    const dx = e.changedTouches[0].clientX - from.x
    const dy = e.changedTouches[0].clientY - from.y
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const to = active + (dx < 0 ? 1 : -1)
    if (to >= 0 && to < slides.length) show(to)
  }

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
    if (!d) return
    e.preventDefault()
    rows.current[wrap(i + d, slides.length)]?.focus()
  }

  return (
    <div className="il-root">
      <style>{IL_CSS}</style>
      {label !== "Index" && <p className="il-whose">{label}</p>}
      <nav ref={list} className="il-list" aria-label={ariaLabel}>
        <div className="il-label" aria-hidden="true">
          <span>{label}</span>
          <span>{pad2(slides.length)}</span>
        </div>
        {slides.map((s, i) => (
          <button
            key={i}
            ref={(el) => {
              rows.current[i] = el
            }}
            type="button"
            className="il-row"
            data-on={i === active ? "1" : "0"}
            aria-current={i === active ? "true" : undefined}
            onMouseEnter={() => show(i)}
            onFocus={() => show(i)}
            onClick={() => show(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span className="il-num">{pad2(i + 1)}</span>
            <span className="il-title">{s.title}</span>
            {s.caption ? (
              <span className="il-more">
                <span>{s.caption}</span>
              </span>
            ) : null}
          </button>
        ))}
        {listEnd}
      </nav>
      <div className="il-pane" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {slides.map((s, i) => {
          // Neighbors are ready early, so their covers have loaded before they fade in.
          const ready = seen.includes(i) || Math.abs(i - active) === 1
          return (
            <section key={i} className="il-layer" data-on={i === active ? "1" : "0"} inert={i !== active} aria-label={s.title}>
              {ready && s.render()}
            </section>
          )
        })}
      </div>
    </div>
  )
}
