import { useEffect, useRef } from 'react'
import { useStory } from '../story/context'
import { prefersReducedMotion } from '../story/preload'

export type ParticleKind = 'stars' | 'hearts' | 'confetti'

interface Props {
  kind: ParticleKind
  colors: string[]
  count?: number
  className?: string
}

const W = 108
const H = 192

const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
const STAR_BIG = ['..X..', '..X..', 'XXXXX', '..X..', '..X..']
const STAR_SMALL = ['.X.', 'XXX', '.X.']

interface P {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  phase: number
  size: number
}

function sprite(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, color: string) {
  ctx.fillStyle = color
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) if (row[rx] === 'X') ctx.fillRect(Math.round(x) + rx, Math.round(y) + ry, 1, 1)
  })
}

/** Low-res canvas of drifting pixel sprites: twinkling stars, rising hearts or falling confetti. */
export function PixelParticles({ kind, colors, count = 28, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { paused } = useStory()
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const rand = (a: number, b: number) => a + Math.random() * (b - a)
    const make = (anywhere: boolean): P => ({
      x: rand(0, W),
      y: anywhere ? rand(0, H) : kind === 'hearts' ? H + 8 : -4,
      vx: kind === 'confetti' ? rand(-4, 4) : rand(-2, 2),
      vy: kind === 'hearts' ? -rand(8, 22) : kind === 'confetti' ? rand(14, 34) : 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      phase: rand(0, Math.PI * 2),
      size: Math.random() < 0.35 ? 1 : 0,
    })
    const ps = Array.from({ length: count }, () => make(true))
    const still = prefersReducedMotion()
    let last = performance.now()
    let t = 0
    let raf = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!pausedRef.current && !still) t += dt
      ctx.clearRect(0, 0, W, H)
      for (const p of ps) {
        if (!pausedRef.current && !still) {
          p.y += p.vy * dt
          p.x += (p.vx + Math.sin(t * 2 + p.phase) * (kind === 'stars' ? 0 : 6)) * dt
          if (p.y < -10 || p.y > H + 10) Object.assign(p, make(false))
        }
        if (kind === 'stars') {
          const on = Math.sin(t * 3 + p.phase) > -0.2
          if (on) sprite(ctx, p.size ? STAR_BIG : STAR_SMALL, p.x, p.y, p.color)
          else ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 1, 1, 1)
        } else if (kind === 'hearts') sprite(ctx, HEART, p.x, p.y, p.color)
        else {
          ctx.fillStyle = p.color
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size ? 3 : 2, p.size ? 2 : 3)
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [kind, colors, count])

  return <canvas ref={ref} width={W} height={H} className={className ?? 'particles'} />
}
