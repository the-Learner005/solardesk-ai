// Company pictures: made smaller on the device before upload, and shown with
// the login token (a plain <img src> cannot send it).

import { useEffect, useState } from 'react'
import { apiFile } from '@/lib/api'

export class NotAnImageError extends Error {}

/**
 * Shrinks a photo so its longest side is at most maxSide pixels, as PNG
 * (keeps a clear background, for logos) or JPEG (smaller, for photos).
 * A 6 MB phone photo becomes a few hundred KB.
 */
export async function shrinkImage(file: File, { maxSide, type }: { maxSide: number; type: string }): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new NotAnImageError()
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new NotAnImageError()
  if (type === 'image/jpeg') {
    context.fillStyle = '#ffffff' // JPEG has no clear background
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new NotAnImageError())), type, 0.88),
  )
}

/** A picture from the API as a local URL for <img>. Null while loading or when there is none. */
export function useApiImage(path: string | null): string | null {
  // Remembers which address the URL belongs to, so an old picture is never shown for a new address.
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null)
  useEffect(() => {
    if (!path) return
    let made: string | null = null
    let cancelled = false
    apiFile(path)
      .then((blob) => {
        if (cancelled) return
        made = URL.createObjectURL(blob)
        setLoaded({ path, url: made })
      })
      .catch(() => undefined) // no picture: the card says "None yet"
    return () => {
      cancelled = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [path])
  return path && loaded?.path === path ? loaded.url : null
}
