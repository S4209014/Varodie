import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useStory, useTheme } from '../story/context'
import { prefersReducedMotion } from '../story/preload'

/** Headline whose letters bounce in one by one. */
export function PixelText({ text, delay = 0, className = '' }: { text: string; delay?: number; className?: string }) {
  const reduce = prefersReducedMotion()
  let n = 0
  return (
    <h2 className={`pixel-text ${className}`} aria-label={text}>
      {text.split(' ').map((word, wi) => (
        <span key={wi} className="word" aria-hidden>
          {[...word].map((ch, ci) => {
            const i = n++
            return (
              <motion.span
                key={ci}
                className="letter"
                initial={reduce ? false : { y: -28, opacity: 0, scale: 1.6 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ delay: delay + i * 0.045, type: 'spring', stiffness: 520, damping: 16 }}
              >
                {ch}
              </motion.span>
            )
          })}
        </span>
      ))}
    </h2>
  )
}

export function useTypewriter(text: string, delayMs = 400, msPerChar = 32) {
  const { paused } = useStory()
  const [count, setCount] = useState(prefersReducedMotion() ? text.length : 0)
  useEffect(() => {
    if (paused || count >= text.length) return
    const id = window.setTimeout(() => setCount((c) => c + 1), count === 0 ? delayMs : msPerChar)
    return () => window.clearTimeout(id)
  }, [paused, count, text, delayMs, msPerChar])
  return { shown: text.slice(0, count), done: count >= text.length }
}

/** RPG-style dialogue box with typewriter text and a blinking continue arrow. */
export function DialogBox({ text, speaker, delay = 600 }: { text: string; speaker?: string; delay?: number }) {
  const { shown, done } = useTypewriter(text, delay * 1)
  return (
    <motion.div
      className="dialog"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: delay / 1000 - 0.3, type: 'spring', stiffness: 300, damping: 24 }}
    >
      {speaker && <span className="dialog-name">{speaker}</span>}
      <p>
        {shown}
        {!done && <span className="caret">█</span>}
        <span className="untyped">{text.slice(shown.length)}</span>
      </p>
      {done && <span className="dialog-arrow">▼</span>}
    </motion.div>
  )
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <motion.span className="chip" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 400, damping: 22 }}>
      {children}
    </motion.span>
  )
}

/** Calligraphy text. It appears all at once, with no writing animation. */
export function ScriptText({ text, className = '' }: { text: string; className?: string }) {
  const length = className.includes('sub') ? (text.length > 90 ? 'xlong' : text.length > 48 ? 'long' : '') : ''
  return <p className={`script ${className} ${length}`}>{text}</p>
}

/** Hand-drawn style divider. */
export function Flourish() {
  return (
    <svg className="flourish" viewBox="0 0 200 24" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M4 14 C 28 14 40 4 58 8 C 70 11 66 19 58 16 C 52 14 56 10 62 11 C 76 14 84 14 92 12" />
        <path d="M196 14 C 172 14 160 4 142 8 C 130 11 134 19 142 16 C 148 14 144 10 138 11 C 124 14 116 14 108 12" />
        <path d="M100 19 C 93 13 91 9 94 7 C 97 5 100 8 100 8 C 100 8 103 5 106 7 C 109 9 107 13 100 19 Z" />
      </g>
    </svg>
  )
}

type Size = 'xl' | 'lg' | 'md'
/** Headline that adapts to the slide's theme: bouncing pixel letters or calligraphy. */
export function Heading({ text, delay = 0.4, size = 'md' }: { text: string; delay?: number; size?: Size }) {
  const theme = useTheme()
  if (theme === 'romance') return <ScriptText text={text} className={`h-${size}`} />
  return <PixelText text={text} delay={delay} className={size === 'xl' ? 'mega' : size === 'lg' ? 'big' : ''} />
}

/** Subtitle: RPG dialog box in pixel mode, calligraphy in romance mode. `delay` in ms. */
export function Caption({ text, speaker, delay = 900 }: { text: string; speaker?: string; delay?: number }) {
  const theme = useTheme()
  if (theme === 'pixel') return <DialogBox text={text} speaker={speaker} delay={delay} />
  return (
    <div className="r-caption">
      <ScriptText text={text} className="sub" />
      {speaker && <span className="r-speaker">— {speaker}</span>}
    </div>
  )
}

/** Single supporting line (intro/stat/outro). `delay` in seconds. */
export function Sub({ text, delay = 1 }: { text: string; delay?: number }) {
  const theme = useTheme()
  if (theme === 'romance') return <ScriptText text={text} className="sub" />
  return (
    <motion.p className="subtitle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }}>
      {text}
    </motion.p>
  )
}
