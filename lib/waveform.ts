/** How loud a SoundCloud track is from start to end, each value between 0 and 1. */
export async function loudness(wave = ""): Promise<number[]> {
  const res = await fetch(wave.replace(/\.png$/, ".json"))
  if (!res.ok) throw new Error(String(res.status))
  const { samples } = (await res.json()) as { samples: number[] }
  // Club tracks sit near full volume throughout, so the usual range is stretched to show breaks and drops.
  const sorted = [...samples].sort((a, b) => a - b)
  const low = sorted[Math.floor(sorted.length * 0.12)] * 0.85
  const high = sorted[sorted.length - 1] || 1
  return samples.map((v) => Math.max(0, (v - low) / (high - low || 1)))
}

/** Averages part of a waveform down to `count` bars. */
export function bars(values: number[], count: number, from = 0, to = 1): number[] {
  const a = from * values.length
  const step = ((to - from) * values.length) / count
  return Array.from({ length: count }, (_, i) => {
    const first = Math.min(values.length - 1, Math.floor(a + i * step))
    const part = values.slice(first, Math.max(first + 1, Math.floor(a + (i + 1) * step)))
    const mean = part.reduce((x, y) => x + y, 0) / part.length
    return Math.max(0.03, Math.pow(mean, 1.5))
  })
}
