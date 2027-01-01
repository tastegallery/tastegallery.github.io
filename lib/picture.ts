const SIZE = 160

/** Crops a chosen photo to a small square, light enough to be stored with the profile. */
export async function squarePicture(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw new Error("That picture can't be opened. Try a JPG or PNG.")
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.imageSmoothingQuality = "high"
  const side = Math.min(image.width, image.height)
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  image.close()
  return canvas.toDataURL("image/jpeg", 0.8)
}
