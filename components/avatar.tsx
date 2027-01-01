"use client"

import * as React from "react"

/** Someone's picture, or the first letter of their name. Decorative: the name is always next to it. */
export function Avatar({ name, src, size }: { name: string; src: string | null; size: number }) {
  const [broken, setBroken] = React.useState<string | null>(null)
  return (
    <span aria-hidden className="grid shrink-0 place-items-center overflow-hidden rounded-full border border-black/15 font-serif text-black uppercase" style={{ width: size, height: size, fontSize: size * 0.5, lineHeight: 1 }}>
      {src && src !== broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setBroken(src)} className="size-full object-cover" />
      ) : (
        name[0]
      )}
    </span>
  )
}
