import { useEffect, useRef } from 'react'
import { useStory } from '../story/context'
import { prefersReducedMotion } from '../story/preload'

interface Petal { x: number; y: number; s: number; vy: number; sway: number; phase: number; rot: number; vr: number; color: string; alpha: number }
interface Dust { x: number; y: number; r: number; phase: number; speed: number }

/** Slow drifting rose petals and twinkling gold dust. Full-resolution canvas (not pixelated). */
export function Petals({ colors, count = 14, className = 'petals' }: { colors: string[]; count?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { paused } = useStory()
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const rand = (a: number, b: number) => a + Math.random() * (b - a)
    let W = 0
    let H = 0
    const resize = () => {
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const make = (anywhere: boolean): Petal => ({
      x: rand(0, 1), y: anywhere ? rand(0, 1) : rand(-0.15, -0.02), s: rand(0.014, 0.034),
      vy: rand(0.028, 0.06), sway: rand(0.02, 0.06), phase: rand(0, 6.28), rot: rand(0, 6.28), vr: rand(-0.9, 0.9),
      color: colors[Math.floor(Math.random() * colors.length)], alpha: rand(0.45, 0.85),
    })
    const petals = Array.from({ length: count }, () => make(true))
    const dust: Dust[] = Array.from({ length: 26 }, () => ({ x: rand(0, 1), y: rand(0, 1), r: rand(0.6, 1.8), phase: rand(0, 6.28), speed: rand(0.8, 2) }))
    const still = prefersReducedMotion()
    let t = 0
    let last = performance.now()
    let raf = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!pausedRef.current && !still) t += dt
      ctx.clearRect(0, 0, W, H)

      for (const d of dust) {
        const a = 0.25 + 0.55 * Math.max(0, Math.sin(t * d.speed + d.phase))
        ctx.fillStyle = `rgba(233, 207, 161, ${a})`
        ctx.beginPath()
        ctx.arc(d.x * W, d.y * H, d.r, 0, 6.283)
        ctx.fill()
      }

      for (const p of petals) {
        if (!pausedRef.current && !still) {
          p.y += p.vy * dt
          p.rot += p.vr * dt
          if (p.y > 1.1) Object.assign(p, make(false))
        }
        const px = (p.x + Math.sin(t * 0.8 + p.phase) * p.sway) * W
        const size = p.s * W
        ctx.save()
        ctx.translate(px, p.y * H)
        ctx.rotate(p.rot)
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(t * 0.9 + p.phase))), 1) // tumbling
        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.moveTo(0, -size)
        ctx.bezierCurveTo(size * 0.95, -size * 0.55, size * 0.8, size * 0.55, 0, size)
        ctx.bezierCurveTo(-size * 0.8, size * 0.55, -size * 0.95, -size * 0.55, 0, -size)
        ctx.fill()
        ctx.restore()
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [colors, count])

  return <canvas ref={ref} className={className} />
}
