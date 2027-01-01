const HOSTS = [".sndcdn.com"]

/** Downloads a cover, from SoundCloud's image servers only. */
export async function fetchCover(address: string) {
  const url = new URL(address)
  if (url.protocol !== "https:" || !HOSTS.some((h) => url.hostname.endsWith(h))) throw new Error("Unknown image server")
  const get = (from: string) => fetch(from, { signal: AbortSignal.timeout(15_000), redirect: "error" })
  let res = await get(url.href)
  // Some older covers were never made in the bigger sizes.
  if (res.status === 404) res = await get(url.href.replace(/-t\d+x\d+\./, "-large."))
  const type = res.headers.get("content-type")?.split(";")[0] ?? ""
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[type]
  if (!res.ok || !ext) throw new Error("No image")
  return { bytes: new Uint8Array(await res.arrayBuffer()), type, ext }
}
