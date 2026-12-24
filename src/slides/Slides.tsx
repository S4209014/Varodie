import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type {
  CollageSlide, InterludeSlide, IntroSlide, OutroSlide, PhotoSlide, QuoteSlide, Slide, StatSlide, VideoSlide,
} from '../content/types'
import { getMedia, getPhoto, getVideo, isOddShape } from '../content/media'
import { accentOf } from '../theme/colors'
import { PixelImage } from '../fx/PixelImage'
import { PixelParticles } from '../fx/PixelParticles'
import { Petals } from '../fx/Petals'
import { GridFloor } from '../fx/Overlays'
import { Caption, Chip, DialogBox, Flourish, Heading, PixelText, ScriptText, Sub } from '../ui/Text'
import { ThemeContext, useStory, useTheme } from '../story/context'
import { audio } from '../audio/engine'

const vars = (s: Slide, theme: 'pixel' | 'romance'): CSSProperties => {
  const a = accentOf(s.accent, theme)
  return { ['--accent' as string]: a.main, ['--accent-dark' as string]: a.dark } as CSSProperties
}

type Kind = 'stars' | 'hearts' | 'confetti'

/** Animated background: retro grid + pixel sprites, or soft glow + drifting petals. */
function Backdrop({ slide, kind = 'stars' }: { slide: Slide; kind?: Kind }) {
  const theme = useTheme()
  const colors = accentOf(slide.accent, theme).particles
  return (
    <>
      <div className="bg-gradient" />
      {theme === 'romance' ? (
        <Petals colors={colors} />
      ) : (
        <>
          <GridFloor />
          <PixelParticles kind={kind} colors={colors} />
        </>
      )}
    </>
  )
}

function Shell({ slide, children, className = '', as }: { slide: Slide; children: ReactNode; className?: string; as?: 'pixel' | 'romance' }) {
  const ctxTheme = useTheme()
  const theme = as ?? ctxTheme
  return (
    <div className={`slide ${className}`} data-theme={theme} style={vars(slide, theme)}>
      {children}
    </div>
  )
}

function Headline({ title, subtitle }: { title?: string; subtitle?: string }) {
  const theme = useTheme()
  return (
    <div className="headline">
      {title && <Heading text={title} delay={0.4} />}
      {theme === 'romance' && title && subtitle && <Flourish />}
      {subtitle && <Caption text={subtitle} delay={title ? 900 : 500} />}
    </div>
  )
}

function IntroView({ slide }: { slide: IntroSlide }) {
  return (
    <Shell slide={slide} className="center">
      <Backdrop slide={slide} />
      <motion.p className="kicker" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        {slide.kicker}
      </motion.p>
      <Heading text={slide.title} delay={0.5} size="xl" />
      <motion.div className="wrapped-badge" initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: -4 }} transition={{ delay: 1.5, type: 'spring', stiffness: 260, damping: 12 }}>
        WRAPPED
      </motion.div>
      <Sub text={slide.subtitle} delay={2.2} />
      <p className="press-start blink">TAP TO CONTINUE ▶</p>
    </Shell>
  )
}

/** The pivot: a pixel "level complete" screen dissolves away to reveal the romantic style underneath. */
function InterludeView({ slide }: { slide: InterludeSlide }) {
  useEffect(() => {
    const id = window.setTimeout(audio.pivot, 3100)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <>
      <Shell slide={slide} className="center interlude">
        <Backdrop slide={slide} />
        <ScriptText text={slide.title} className="h-lg" />
        <Flourish />
        <ScriptText text={slide.subtitle} className="sub" />
      </Shell>
      {/* Sibling (not child) so it keeps the full pixel look; it dissolves away on a timer. */}
      <ThemeContext.Provider value="pixel">
        <Shell slide={{ ...slide, accent: 'pink' }} as="pixel" className="center pixel-layer">
          <Backdrop slide={slide} />
          <PixelText text={slide.pixelText} delay={0.3} className="big" />
          <p className="press-start blink">LOADING NEXT CHAPTER…</p>
        </Shell>
      </ThemeContext.Provider>
    </>
  )
}

function PhotoView({ slide }: { slide: PhotoSlide }) {
  const photo = getPhoto(slide.media)
  const theme = useTheme()
  const odd = isOddShape(photo)
  const romance = theme === 'romance'
  if ((slide.layout ?? 'full') === 'card') {
    return (
      <Shell slide={slide} className="card-layout">
        <Backdrop slide={slide} kind="hearts" />
        {slide.tag && <Chip>{slide.tag}</Chip>}
        <motion.div
          className="polaroid"
          initial={romance ? { y: 40, scale: 0.94, opacity: 0 } : { y: -300, rotate: 10, opacity: 0 }}
          animate={romance ? { y: 0, scale: 1, rotate: -1.5, opacity: 1 } : { y: 0, rotate: -2, opacity: 1 }}
          transition={romance ? { duration: 1.2, ease: 'easeOut' } : { type: 'spring', stiffness: 160, damping: 13, delay: 0.1 }}
        >
          <PixelImage src={photo.src} w={540} h={720} mode={odd ? 'contain' : 'cover'} />
        </motion.div>
        <Headline title={slide.title} subtitle={slide.subtitle} />
      </Shell>
    )
  }
  return (
    <Shell slide={slide} className="full-layout">
      <PixelImage src={photo.src} mode={odd ? 'contain' : 'cover'} className="fill" />
      <div className="scrim" />
      {romance && <Petals colors={accentOf(slide.accent, 'romance').particles} count={9} />}
      {slide.tag && <Chip>{slide.tag}</Chip>}
      <Headline title={slide.title} subtitle={slide.subtitle} />
    </Shell>
  )
}

function VideoView({ slide }: { slide: VideoSlide }) {
  const video = getVideo(slide.media)
  const { paused } = useStory()
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    audio.duck(true)
    return () => audio.duck(false)
  }, [])

  // The <video> is always muted; its soundtrack goes through the audio engine, kept in step with the picture.
  useEffect(() => {
    const el = ref.current!
    let stop: (() => void) | undefined
    const silence = () => {
      stop?.()
      stop = undefined
    }
    const sound = () => {
      silence()
      stop = audio.playClip(video.src, () => el.currentTime)
    }
    el.addEventListener('playing', sound)
    const quiet = ['pause', 'waiting', 'ended'] as const
    quiet.forEach((e) => el.addEventListener(e, silence))
    if (!el.paused && el.readyState > 2) sound()
    return () => {
      el.removeEventListener('playing', sound)
      quiet.forEach((e) => el.removeEventListener(e, silence))
      silence()
    }
  }, [video.src])

  useEffect(() => {
    const el = ref.current!
    el.muted = true // React's `muted` attribute alone isn't reliable for autoplay
    if (paused) el.pause()
    else el.play().catch(() => undefined)
  }, [paused])

  return (
    <Shell slide={slide} className="full-layout">
      <video ref={ref} className="fill video" src={video.src} poster={video.poster} muted playsInline preload="auto" onPlaying={() => setPlaying(true)} />
      {!playing && <PixelImage src={video.poster} className="fill" revealMs={700} />}
      <div className="scrim" />
      {slide.tag && <Chip>{slide.tag}</Chip>}
      <div className="rec"><i />REC</div>
      <Headline title={slide.title} subtitle={slide.subtitle} />
    </Shell>
  )
}

function CountUp({ to, ms = 1800, delay = 500 }: { to: number; ms?: number; delay?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms))
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
      else audio.reveal()
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, delay])
  return <>{v.toLocaleString()}</>
}

function StatView({ slide }: { slide: StatSlide }) {
  const romance = useTheme() === 'romance'
  return (
    <Shell slide={slide} className="center">
      <Backdrop slide={slide} kind="confetti" />
      {slide.tag && <Chip>{slide.tag}</Chip>}
      <motion.p className="kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        {slide.label}
      </motion.p>
      <motion.div
        className="big-number"
        initial={romance ? { opacity: 0, scale: 0.92 } : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={romance ? { duration: 1.2, delay: 0.4 } : { type: 'spring', stiffness: 200, damping: 12, delay: 0.4 }}
      >
        <CountUp to={slide.value} />
        {slide.suffix}
      </motion.div>
      {romance && <Flourish />}
      <Sub text={slide.subtitle} delay={romance ? 1.8 : 2.4} />
    </Shell>
  )
}

/** Calls back with 0..n-1, giving each an equal share of the slide. Time spent paused doesn't count. */
function useSteps(n: number) {
  const { paused, duration } = useStory()
  const [step, setStep] = useState(0)
  const left = useRef((duration / Math.max(1, n)) * 1000)
  useEffect(() => {
    if (paused || step >= n - 1) return
    const started = performance.now()
    let fired = false
    const id = window.setTimeout(() => {
      fired = true
      left.current = (duration / n) * 1000
      setStep((s) => s + 1)
    }, left.current)
    return () => {
      window.clearTimeout(id)
      if (!fired) left.current -= performance.now() - started
    }
  }, [paused, step, n, duration])
  return step
}

/** A grouped folder played as a mini slideshow: one full-screen photo and its caption at a time. */
function SlideshowView({ slide }: { slide: CollageSlide }) {
  const n = slide.media.length
  const i = useSteps(n)
  const photo = getPhoto(slide.media[i])
  return (
    <Shell slide={slide} className="full-layout">
      <AnimatePresence initial={false}>
        <motion.div key={i} className="fill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <PixelImage src={photo.src} mode={isOddShape(photo) ? 'contain' : 'cover'} className="fill" />
        </motion.div>
      </AnimatePresence>
      <div className="scrim" />
      {slide.tag && <Chip>{slide.tag}</Chip>}
      <div className="headline" key={i}>
        {slide.captions[i] && <Caption text={slide.captions[i]} delay={i === 0 ? 900 : 300} />}
      </div>
    </Shell>
  )
}

function CollageView({ slide }: { slide: CollageSlide }) {
  const romance = useTheme() === 'romance'
  const { paused, duration } = useStory()
  const n = slide.captions.length
  const [ci, setCi] = useState(0)
  // Several captions take turns, evenly spread over the slide's length.
  useEffect(() => {
    if (paused || n < 2 || ci >= n - 1) return
    const id = window.setTimeout(() => setCi((c) => c + 1), (duration / n) * 1000)
    return () => window.clearTimeout(id)
  }, [paused, ci, n, duration])
  const count = slide.media.length
  return (
    <Shell slide={slide} className="collage-layout">
      <Backdrop slide={slide} kind="confetti" />
      {slide.tag && <Chip>{slide.tag}</Chip>}
      <div className={`collage n${count}`}>
        {slide.media.map((id, i) => {
          const m = getMedia(id)
          const src = m.type === 'video' ? m.poster : m.src
          return (
            <motion.div
              key={id}
              className="tile"
              initial={romance ? { opacity: 0, y: 24, rotate: 0 } : { scale: 0, rotate: i % 2 ? 18 : -18 }}
              animate={romance ? { opacity: 1, y: 0, rotate: [-1.5, 1.2, -1, 1.5][i % 4] } : { scale: 1, rotate: [-3, 2, -2, 3][i % 4] }}
              transition={romance ? { delay: 0.3 + i * 0.5, duration: 1.1, ease: 'easeOut' } : { delay: 0.3 + i * 0.35, type: 'spring', stiffness: 300, damping: 14 }}
              onAnimationStart={() => window.setTimeout(audio.reveal, 0)}
            >
              <img src={src} alt="" draggable={false} />
            </motion.div>
          )
        })}
      </div>
      <div className="headline" key={ci}>
        <Caption text={slide.captions[ci]} delay={ci === 0 ? 900 : 200} />
      </div>
    </Shell>
  )
}

function QuoteView({ slide }: { slide: QuoteSlide }) {
  const romance = useTheme() === 'romance'
  return (
    <Shell slide={slide} className="center">
      <Backdrop slide={slide} kind="stars" />
      <motion.div className="quote-mark" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={romance ? { duration: 1.2 } : { type: 'spring', stiffness: 300, damping: 12 }}>
        “
      </motion.div>
      {romance ? (
        <Caption text={slide.text} speaker={slide.speaker} delay={700} />
      ) : (
        <DialogBox text={slide.text} speaker={slide.speaker} delay={500} />
      )}
    </Shell>
  )
}

function OutroView({ slide, onReplay }: { slide: OutroSlide; onReplay?: () => void }) {
  const photo = slide.media ? getPhoto(slide.media) : undefined
  const romance = useTheme() === 'romance'
  return (
    <Shell slide={slide} className="center outro">
      <Backdrop slide={slide} kind="hearts" />
      {photo && (
        <motion.div
          className="polaroid small"
          initial={romance ? { opacity: 0, scale: 0.9 } : { scale: 0, rotate: 12 }}
          animate={romance ? { opacity: 1, scale: 1, rotate: 2 } : { scale: 1, rotate: 3 }}
          transition={romance ? { duration: 1.4, delay: 0.2 } : { type: 'spring', stiffness: 180, damping: 12, delay: 0.2 }}
        >
          <PixelImage src={photo.src} w={540} h={720} />
        </motion.div>
      )}
      <Heading text={slide.title} delay={romance ? 1 : 0.8} size="lg" />
      {romance && <Flourish />}
      <Sub text={slide.subtitle} delay={romance ? 3 : 2.4} />
      <motion.button
        className="btn replay"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: romance ? 1 : 3 }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onReplay}
      >
        ↻ {romance ? 'Relive it' : 'PLAY AGAIN'}
      </motion.button>
    </Shell>
  )
}

export function SlideView({ slide, onReplay }: { slide: Slide; onReplay: () => void }) {
  switch (slide.type) {
    case 'intro': return <IntroView slide={slide} />
    case 'interlude': return <InterludeView slide={slide} />
    case 'photo': return <PhotoView slide={slide} />
    case 'video': return <VideoView slide={slide} />
    case 'stat': return <StatView slide={slide} />
    case 'collage': return slide.slideshow ? <SlideshowView slide={slide} /> : <CollageView slide={slide} />
    case 'quote': return <QuoteView slide={slide} />
    case 'outro': return <OutroView slide={slide} onReplay={onReplay} />
  }
}
