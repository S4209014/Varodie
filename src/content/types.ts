import { getMedia } from './media'

export type Accent = 'pink' | 'cyan' | 'yellow' | 'green' | 'purple'

/** 'pixel' = 8-bit look, 'romance' = calligraphy, petals and gold. Set on a slide; later slides inherit it. */
export type Theme = 'pixel' | 'romance'

interface Base {
  theme?: Theme
  accent?: Accent
  /** Seconds. Defaults per slide type; video slides default to the clip length. */
  duration?: number
  /** Small chapter chip, e.g. "JAN" or "CHAPTER 2". */
  tag?: string
}

export interface IntroSlide extends Base {
  type: 'intro'
  kicker: string
  title: string
  subtitle: string
}

export interface PhotoSlide extends Base {
  type: 'photo'
  media: string
  /** "full" = full-bleed with Ken Burns zoom, "card" = framed photo on a retro backdrop. */
  layout?: 'full' | 'card'
  title?: string
  subtitle?: string
}

export interface VideoSlide extends Base {
  type: 'video'
  media: string
  title?: string
  subtitle?: string
}

export interface StatSlide extends Base {
  type: 'stat'
  label: string
  value: number
  suffix?: string
  subtitle: string
}

export interface CollageSlide extends Base {
  type: 'collage'
  /** 2-4 images. */
  media: string[]
  /** One caption, or several that take turns while the collage is on screen. */
  captions: string[]
  /** Show one photo at a time, each with its own caption, instead of all at once. */
  slideshow?: boolean
}

export interface QuoteSlide extends Base {
  type: 'quote'
  speaker?: string
  text: string
}

export interface OutroSlide extends Base {
  type: 'outro'
  media?: string
  title: string
  subtitle: string
}

/** The pivot: pixel "level complete" screen that dissolves into the romantic style. */
export interface InterludeSlide extends Base {
  type: 'interlude'
  pixelText: string
  title: string
  subtitle: string
}

export type Slide =
  | IntroSlide
  | InterludeSlide
  | PhotoSlide
  | VideoSlide
  | StatSlide
  | CollageSlide
  | QuoteSlide
  | OutroSlide

type Timed = Exclude<Slide['type'], 'video'>
const DEFAULT_SECONDS: Record<Timed, number> = {
  intro: 6,
  interlude: 10,
  photo: 5.5,
  stat: 5,
  collage: 6,
  quote: 6,
  outro: 8,
}
// Romance slides linger a little longer.
const ROMANCE_SECONDS: Record<Timed, number> = {
  intro: 7,
  interlude: 10,
  photo: 7.5,
  stat: 6,
  collage: 7.5,
  quote: 8,
  outro: 10,
}

/** Resolve each slide's theme: the last explicit `theme` at or before it (default pixel). */
export function resolveThemes(slides: Slide[]): Theme[] {
  let cur: Theme = 'pixel'
  return slides.map((s) => (cur = s.theme ?? cur))
}

/** Extra reading time for long captions. */
const readTime = (text = '') => Math.max(0, text.length - 30) * 0.045

export function slideDuration(s: Slide, theme: Theme = 'pixel'): number {
  if (s.duration) return s.duration
  if (s.type === 'collage') return 5 + s.captions.length * 3 + s.captions.reduce((n, c) => n + readTime(c), 0) / 2
  if (s.type === 'photo') return (theme === 'romance' ? ROMANCE_SECONDS : DEFAULT_SECONDS).photo + readTime(s.subtitle)
  if (s.type === 'video') {
    const m = getMedia(s.media)
    return Math.max(m.type === 'video' ? m.duration : 8, 4) + 0.3
  }
  return (theme === 'romance' ? ROMANCE_SECONDS : DEFAULT_SECONDS)[s.type]
}

/** Every still image a slide needs, for preloading. */
export function slideImages(s: Slide): string[] {
  const src = (id: string) => {
    const m = getMedia(id)
    return m.type === 'video' ? m.poster : m.src
  }
  switch (s.type) {
    case 'photo':
    case 'video':
      return [src(s.media)]
    case 'collage':
      return s.media.map(src)
    case 'outro':
      return s.media ? [src(s.media)] : []
    default:
      return []
  }
}
