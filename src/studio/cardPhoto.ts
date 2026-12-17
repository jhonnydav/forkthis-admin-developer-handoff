const uploadTypes = ['image/jpeg', 'image/png', 'image/webp']

export function cardPhotoUrl(value: string, base: string): string {
  if (!value) return ''
  if (value.startsWith("/img/") || /^https?:\/\//i.test(value) || /^data:image\/(?:jpeg|png|webp);base64,/i.test(value)) return value
  return base + value
}

export async function prepareCardPhoto(file: File): Promise<string> {
  if (!uploadTypes.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a JPG, PNG or WebP up to 10 MB.')
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This file could not be opened as an image.') })
  try {
    const ratio = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not prepare the photo.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    let result = canvas.toDataURL('image/jpeg', .83)
    if (result.length > 350_000) result = canvas.toDataURL('image/jpeg', .62)
    if (result.length > 420_000) throw new Error('This photo is too detailed for local storage. Try a smaller image.')
    return result
  } finally { bitmap.close() }
}
