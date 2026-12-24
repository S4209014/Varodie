import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { resolveThemes, slideDuration, slideImages, type Slide } from '../content/types'
import { SlideView } from '../slides/Slides'
import { CRTOverlay, GrainOverlay, PixelTransition } from '../fx/Overlays'
import { accentOf } from '../theme/colors'
import { StoryContext, ThemeContext } from './context'
import { loadImage } from './preload'
import { audio } from '../audio/engine'

const HOLD_MS = 220
const LEFT_ZONE = 0.3

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3.5v6h3L11 19z" fill="currentColor" stroke="none" />
      {muted ? (
        <path d="m16 9.5 5 5m0-5-5 5" />
      ) : (
        <>
          <path className="wave" d="M15.5 9.2a4 4 0 0 1 0 5.6" />
          <path className="wave" d="M18.3 6.5a8 8 0 0 1 0 11" />
        </>
      )}
    </svg>
  )
}

export function StoryPlayer({ slides, initialIndex = 0 }: { slides: Slide[]; initialIndex?: number }) {
  const [index, setIndex] = useState(Math.min(initialIndex, slides.length - 1))
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(audio.muted)
  const last = slides.length - 1
  const themes = useMemo(() => resolveThemes(slides), [slides])
  const durations = useMemo(() => slides.map((s, i) => slideDuration(s, themes[i])), [slides, themes])
  const duration = durations[index]

  const barRefs = useRef<(HTMLDivElement | null)[]>([])
  const pausedRef = useRef(false)
  pausedRef.current = paused
  const manual = useRef(false) // paused via keyboard, survives tab visibility changes
  const held = useRef(false)

  const go = useCallback(
    (to: number, sfx: 'next' | 'back') => {
      const clamped = Math.max(0, Math.min(last, to))
      setIndex((cur) => {
        if (clamped !== cur) audio[sfx]()
        return clamped
      })
    },
    [last],
  )

  // Slide clock: drives the active progress bar and advances when it fills.
  useEffect(() => {
    let elapsed = 0
    let prev = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const dt = now - prev
      prev = now
      if (!pausedRef.current) elapsed += dt / 1000
      const p = Math.min(1, elapsed / duration)
      const bar = barRefs.current[index]
      if (bar) bar.style.transform = `scaleX(${p})`
      if (p >= 1 && index < last) go(index + 1, 'next')
      else if (p < 1 || index < last) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, duration, last, go])

  // Warm the cache for the next few slides.
  useEffect(() => {
    slides.slice(index + 1, index + 4).flatMap(slideImages).forEach((u) => void loadImage(u).catch(() => undefined))
  }, [index, slides])

  // Pause when the tab is hidden; keyboard controls for desktop.
  useEffect(() => {
    const vis = () => setPaused(document.hidden || manual.current)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1, 'next')
      else if (e.key === 'ArrowLeft') go(index - 1, 'back')
      else if (e.key === ' ') {
        e.preventDefault()
        manual.current = !manual.current
        setPaused(manual.current)
        audio.pause()
      }
    }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('keydown', key)
    }
  }, [go, index])

  // Pointer gestures: tap left/right, press-and-hold to pause, horizontal swipe.
  const gesture = useRef<{ x: number; timer: number } | null>(null)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = false
    gesture.current = {
      x: e.clientX,
      timer: window.setTimeout(() => {
        held.current = true
        setPaused(true)
      }, HOLD_MS),
    }
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    window.clearTimeout(g.timer)
    if (held.current) {
      held.current = false
      setPaused(manual.current || document.hidden)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - g.x
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'back')
    else go(index + ((e.clientX - rect.left) / rect.width < LEFT_ZONE ? -1 : 1), (e.clientX - rect.left) / rect.width < LEFT_ZONE ? 'back' : 'next')
  }
  const cancel = () => {
    if (gesture.current) window.clearTimeout(gesture.current.timer)
    gesture.current = null
    if (held.current) {
      held.current = false
      setPaused(manual.current || document.hidden)
    }
  }

  const toggleMute = () => {
    audio.setMuted(!audio.muted)
    setMuted(audio.muted)
  }

  const slide = slides[index]
  const theme = themes[index]
  // Keep SFX voices in sync with the look (chiptune blips vs soft bells).
  useEffect(() => audio.setTheme(theme), [theme])
  // The interlude is a pixel -> romance moment, so it still gets the pixel dissolve.
  const soft = theme === 'romance' && slide.type !== 'interlude'

  return (
    <StoryContext.Provider value={{ index, paused, muted, duration }}>
      <div className="story" data-theme={theme}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={index} className="slide-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: soft ? 0.7 : 0.12 }}>
            <ThemeContext.Provider value={theme}>
              <SlideView slide={slide} onReplay={() => go(0, 'back')} />
            </ThemeContext.Provider>
          </motion.div>
        </AnimatePresence>

        {!soft && <PixelTransition key={`t${index}`} color={accentOf(slide.accent, 'pixel').dark} />}
        {theme === 'romance' ? <GrainOverlay /> : <CRTOverlay />}

        <div className="tap-layer" onPointerDown={down} onPointerUp={up} onPointerCancel={cancel} />

        <div className="hud">
          <div className="bars">
            {slides.map((_, i) => (
              <div key={i} className="bar">
                <div
                  className="bar-fill"
                  ref={(el) => {
                    barRefs.current[i] = el
                  }}
                  style={{ transform: `scaleX(${i < index ? 1 : 0})` }}
                />
              </div>
            ))}
          </div>
          <div className="hud-row">
            <span className="hud-title">OUR YEAR</span>
            <span className="hud-spacer" />
            {paused && <span className="paused-tag">PAUSED</span>}
            <button className="icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
              <SoundIcon muted={muted} />
            </button>
          </div>
        </div>
      </div>
    </StoryContext.Provider>
  )
}
