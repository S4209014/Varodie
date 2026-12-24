import { useEffect, useRef } from 'react'
import { loadImage, prefersReducedMotion } from '../story/preload'
import { useTheme } from '../story/context'

interface Props {
  src: string
  /** Logical canvas size; CSS scales it to fill its container. */
  w?: number
  h?: number
  /** "cover" crops to fill; "contain" fits the whole image over a pixelated, blurred copy of itself. */
  mode?: 'cover' | 'contain'
  /** Milliseconds for the blocky -> sharp reveal. */
  revealMs?: number
  className?: string
}

// Resolution (pixels across) for each reveal step, ending in the full image.
const STEPS = [5, 8, 13, 22, 38, 64, 110, 190]

/** Photo that resolves from big blocks to sharp, like an old console loading a picture. */
export function PixelImage({ src, w = 540, h = 960, mode = 'cover', revealMs = 900, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const soft = useTheme() === 'romance' // romance: gentle blur-to-sharp instead of pixel blocks

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const small = document.createElement('canvas')
    const sctx = small.getContext('2d')!
    let cancelled = false
    const timers: number[] = []

    const layout = (img: HTMLImageElement, fit: 'cover' | 'contain', scale = 1) => {
      const k = (fit === 'cover' ? Math.max : Math.min)(w / img.naturalWidth, h / img.naturalHeight) * scale
      const dw = img.naturalWidth * k
      const dh = img.naturalHeight * k
      return { dx: (w * scale - dw) / 2, dy: (h * scale - dh) / 2, dw, dh }
    }

    loadImage(src)
      .then((img) => {
        if (cancelled) return

        const drawBackdrop = () => {
          small.width = 24
          small.height = Math.round((24 * h) / w)
          const l = layout(img, 'cover', small.width / w)
          sctx.imageSmoothingEnabled = true
          sctx.drawImage(img, l.dx, l.dy, l.dw, l.dh)
          ctx.imageSmoothingEnabled = soft
          ctx.drawImage(small, 0, 0, w, h)
          ctx.fillStyle = soft ? 'rgba(26,5,16,0.4)' : 'rgba(13,2,33,0.45)'
          ctx.fillRect(0, 0, w, h)
        }

        const draw = (res: number | null) => {
          ctx.clearRect(0, 0, w, h)
          if (mode === 'contain') drawBackdrop()
          if (res === null) {
            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            const l = layout(img, mode)
            ctx.drawImage(img, l.dx, l.dy, l.dw, l.dh)
            return
          }
          small.width = res
          small.height = Math.max(1, Math.round((res * h) / w))
          sctx.clearRect(0, 0, small.width, small.height)
          sctx.imageSmoothingEnabled = true
          const l = layout(img, mode, res / w)
          sctx.drawImage(img, l.dx, l.dy, l.dw, l.dh)
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(small, 0, 0, w, h)
        }

        if (soft || prefersReducedMotion() || revealMs <= 0) return draw(null)
        const per = revealMs / (STEPS.length + 1)
        ;[...STEPS, null].forEach((res, i) => timers.push(window.setTimeout(() => !cancelled && draw(res), i * per)))
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
      timers.forEach(clearTimeout)
    }
  }, [src, w, h, mode, revealMs, soft])

  return <canvas ref={ref} width={w} height={h} className={`${className ?? ''}${soft ? ' soft-reveal' : ''}`} />
}
