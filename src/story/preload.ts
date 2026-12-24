const cache = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = cache.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error(`Failed to load ${src}`))
      img.src = src
    })
    cache.set(src, p)
  }
  return p
}

/** Resolves when `urls` are loaded (errors are swallowed so one bad file never blocks the story). */
export async function preload(urls: string[], onProgress?: (done: number, total: number) => void) {
  let done = 0
  await Promise.all(
    urls.map((u) =>
      loadImage(u)
        .catch(() => undefined)
        .then(() => onProgress?.(++done, urls.length)),
    ),
  )
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
