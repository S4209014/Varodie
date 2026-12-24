import { useEffect, useMemo, useState } from 'react'

/** Scanlines + vignette + faint flicker over the whole frame. */
export function CRTOverlay() {
  return <div className="crt" aria-hidden />
}

const COLS = 9
const ROWS = 16

/** Block-dissolve that "uncovers" a new slide. Re-mount (via key) on each slide change. */
export function PixelTransition({ color }: { color: string }) {
  const cells = useMemo(
    () => Array.from({ length: COLS * ROWS }, () => Math.round(Math.random() * 280)),
    [],
  )
  // Remove it once it has played: some phones leave the last frame of the animation on screen.
  const [done, setDone] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 600)
    return () => window.clearTimeout(id)
  }, [])
  if (done) return null
  return (
    <div className="transition" aria-hidden style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, ['--tc' as string]: color }}>
      {cells.map((d, i) => (
        <i key={i} style={{ animationDelay: `${d}ms` }} />
      ))}
    </div>
  )
}

/** Retrowave scrolling grid floor, used behind non-photo slides. */
export function GridFloor() {
  return (
    <div className="grid-floor" aria-hidden>
      <div />
    </div>
  )
}

/** Soft vignette + fine film grain: the romantic counterpart to the CRT overlay. */
export function GrainOverlay() {
  return <div className="grain" aria-hidden />
}
