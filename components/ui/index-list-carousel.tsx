"use client"

import * as React from "react"

/*
 * Index List Carousel, adapted from @kedhareswer on 21st.dev.
 * Big titles on one side, one panel on the other. Hover, focus or tap a title
 * and its panel wipes in over the last one: from the right going down the
 * list, from the left going back up.
 *
 * Changes from the original: a panel can be any content (`render`) rather than
 * only an image, the list has header and footer slots, and hovering waits a
 * moment so crossing the list doesn't switch rows. The painted placeholder
 * landscapes and autoplay are gone, since panels here are interactive.
 */

export type Slide = {
  title: string
  /** Shown before the title. */
  number?: string
  caption?: string
  image?: string
  alt?: string
  /** Panel content. Only called while the panel can be seen. */
  render?: () => React.ReactNode
}

export type IndexListCarouselProps = {
  slides: Slide[]
  header?: React.ReactNode
  /** Sits after the last row and scrolls with the list. */
  listEnd?: React.ReactNode
  footer?: React.ReactNode
  /** ms the pointer must rest on a row before it opens. */
  hoverDelay?: number
  className?: string
  ariaLabel?: string
}

export function wrap(i: number, n: number): number {
  return n ? ((i % n) + n) % n : 0
}

/** A hidden panel waits clipped on the side it will wipe in from. */
export function layerOf(i: number, active: number, previous: number): "on" | "was" | "after" | "before" {
  return i === active ? "on" : i === previous ? "was" : i > active ? "after" : "before"
}

const IL_CSS = `
.il-root{position:relative;width:100%;height:100svh;display:grid;grid-template-columns:minmax(300px,36%) 1fr;overflow:hidden}
.il-side{display:flex;flex-direction:column;min-height:0;min-width:0}
.il-list{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;padding:0 clamp(16px,2.4vw,36px)}
.il-row{display:grid;grid-template-columns:2.2em 1fr;align-items:baseline;width:100%;padding:9px 0;text-align:left;cursor:pointer;color:color-mix(in srgb,var(--foreground) 62%,transparent);transition:color .25s ease}
.il-row:hover,.il-row[data-on='1']{color:var(--foreground)}
.il-row:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
.il-num{font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}
.il-title{font-size:clamp(25px,2.7vw,42px);line-height:1.05;font-weight:600;font-stretch:78%;letter-spacing:-.015em;transition:font-weight .25s ease}
.il-row[data-on='1'] .il-title{font-weight:800}
.il-more{grid-column:2;display:grid;grid-template-rows:0fr;transition:grid-template-rows .4s cubic-bezier(.2,.7,.2,1)}
.il-row[data-on='1'] .il-more{grid-template-rows:1fr}
.il-more>span{overflow:hidden;font-size:15px;line-height:1.45}
.il-pane{position:relative;min-height:0;min-width:0;overflow:hidden}
.il-layer{position:absolute;inset:0;visibility:hidden}
.il-layer>img{width:100%;height:100%;object-fit:cover}
.il-layer[data-l='on']{visibility:visible;z-index:2;clip-path:inset(0 0 0 0);transition:clip-path .7s cubic-bezier(.7,0,.2,1)}
.il-layer[data-l='was']{visibility:visible;z-index:1}
.il-layer[data-l='after']{clip-path:inset(0 0 0 100%)}
.il-layer[data-l='before']{clip-path:inset(0 100% 0 0)}
@media (max-width:800px){
  .il-root{height:auto;overflow:visible;grid-template-columns:1fr}
  .il-side{display:contents}
  .il-head{order:0}
  .il-pane{order:1;height:calc(66vw + 210px)}
  .il-list{order:2;overflow:visible;padding-block:16px}
  .il-foot{order:3;position:sticky;bottom:0;z-index:5}
}
@media (prefers-reduced-motion:reduce){.il-layer,.il-row,.il-title,.il-more{transition:none!important}}
`

export default function IndexListCarousel({
  slides,
  header,
  listEnd,
  footer,
  hoverDelay = 140,
  className,
  ariaLabel = "Index",
}: IndexListCarouselProps) {
  const [{ active, previous }, setState] = React.useState({ active: 0, previous: -1 })
  const rows = React.useRef<(HTMLButtonElement | null)[]>([])
  const timer = React.useRef(0)

  const show = (i: number) => {
    window.clearTimeout(timer.current)
    setState((s) => (s.active === i ? s : { active: i, previous: s.active }))
  }
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
    if (!d) return
    e.preventDefault()
    rows.current[wrap(i + d, slides.length)]?.focus()
  }

  return (
    <div className={["il-root", className].filter(Boolean).join(" ")}>
      <style>{IL_CSS}</style>
      <div className="il-side">
        <div className="il-head">{header}</div>
        <nav className="il-list" aria-label={ariaLabel}>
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
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return
                window.clearTimeout(timer.current)
                timer.current = window.setTimeout(() => show(i), hoverDelay)
              }}
              onPointerLeave={() => window.clearTimeout(timer.current)}
              onFocus={() => show(i)}
              onClick={() => show(i)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="il-num">{s.number}</span>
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
        <div className="il-foot">{footer}</div>
      </div>
      <div className="il-pane">
        {slides.map((s, i) => {
          const layer = layerOf(i, active, previous)
          const visible = layer === "on" || layer === "was"
          return (
            <section key={i} className="il-layer" data-l={layer} inert={layer !== "on"} aria-label={s.title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {visible && (s.render ? s.render() : s.image ? <img src={s.image} alt={s.alt ?? s.title} /> : null)}
            </section>
          )
        })}
      </div>
    </div>
  )
}
