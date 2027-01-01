import { LoaderCircle, Pause, Play } from "lucide-react"
import type { Preview } from "./use-preview"

type Status = ReturnType<Preview["statusOf"]>

export function PlayIcon({ status, size }: { status: Status; size: number }) {
  if (status === "loading") return <LoaderCircle size={size} strokeWidth={1.5} className="animate-spin" />
  if (status === "playing") return <Pause size={size} fill="currentColor" strokeWidth={0} />
  return <Play size={size} fill="currentColor" strokeWidth={0} className="translate-x-[6%]" />
}

/** A play button drawn as a fine ring that fills as the 15 seconds go by. */
export function PlayRing({ status, progress, size }: { status: Status; progress: number; size: number }) {
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="24" cy="24" r="23" strokeWidth="1" opacity="0.45" />
        <circle
          cx="24"
          cy="24"
          r="23"
          strokeWidth="2"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - (status ? progress : 0)}
          opacity={status && progress ? 1 : 0}
          style={{ transition: progress ? "stroke-dashoffset .25s linear" : "none" }}
        />
      </svg>
      <PlayIcon status={status} size={size * 0.38} />
    </span>
  )
}
