import { hasRoomFor } from '@/lib/assetBytes'

/**
 * Upload validation (IMAGE-GENERATION-SPEC §19.3, completing PRD FR-42).
 *
 * Pure apart from the two injected effects, so the rules are testable in
 * jsdom, which cannot decode images. A file that does not decode is refused
 * rather than stored: an unreadable blob in the library renders as a broken
 * image nobody can explain.
 */
export const ACCEPTED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export type Decoder = (file: Blob) => Promise<{ width: number; height: number }>
export type UploadCheck = { ok: true; width: number; height: number } | { ok: false; reason: string }

export const decodeImage: Decoder = async (file) => {
  const bitmap = await createImageBitmap(file)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

export async function validateUpload(
  file: File,
  { decode = decodeImage, hasRoom = hasRoomFor }: { decode?: Decoder; hasRoom?: (bytes: number) => Promise<boolean> } = {},
): Promise<UploadCheck> {
  if (!(ACCEPTED_UPLOAD_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, reason: 'Use a JPEG, PNG or WebP image.' }
  }
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, reason: 'That image is over 10 MB.' }
  let size: { width: number; height: number }
  try {
    size = await decode(file)
  } catch {
    return { ok: false, reason: 'That file is not a readable image.' }
  }
  if (!(await hasRoom(file.size))) {
    return { ok: false, reason: 'Not enough image storage to keep it.' }
  }
  return { ok: true, ...size }
}
