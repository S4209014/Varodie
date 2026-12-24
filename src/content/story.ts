import type { Accent, Slide } from './types'
import chapters from './chapters.json'
import { getMedia } from './media'

/**
 * Built from the Assets/ folders (see scripts/optimize-media.mjs): each chapter folder becomes a run of slides in
 * numbered order, the file name is the caption, and a numbered sub-folder becomes one collage.
 * Chapter 1 is pixel style, a "level complete" interlude flips to the romantic calligraphy for chapter 2.
 */
export const YEAR = 2026

const ACCENTS: Accent[] = ['pink', 'cyan', 'yellow', 'purple', 'green']
// Chapter 2 has no chip.
const CHAPTER_TAGS = ['CHAPTER 1']

const body: Slide[] = []
chapters.forEach((chapter, ci) => {
  if (ci === 1) {
    body.push({
      type: 'interlude', theme: 'romance', accent: 'pink',
      pixelText: 'LEVEL COMPLETE',
      title: 'And then it became something more',
      subtitle: 'Chapter two',
    })
  }
  chapter.slides.forEach((g, i) => {
    const accent = ACCENTS[(i + ci * 2) % ACCENTS.length]
    // Chapter 1 photo 8 is a screenshot with its own text up top, which the chip would cover.
    const tag = ci === 0 && g.position === 8 ? undefined : CHAPTER_TAGS[ci]
    const theme = ci === 1 && i === 0 ? ('romance' as const) : undefined
    if (g.media.length > 1) {
      const slideshow = ci === 0 && g.position === 5
      body.push({ type: 'collage', accent, tag, theme, media: g.media, captions: g.captions, slideshow })
      return
    }
    const id = g.media[0]
    const caption = g.captions[0]
    const media = getMedia(id)
    // The framed card is 3:4, so only give it photos close to that shape; taller ones would lose their top and bottom.
    const card = i % 3 === 1 && media.type === 'photo' && media.w / media.h > 0.68
    if (media.type === 'video') body.push({ type: 'video', media: id, accent, tag, theme, subtitle: caption })
    else body.push({ type: 'photo', media: id, accent, tag, theme, layout: card ? 'card' : 'full', subtitle: caption })
  })
})

export const story: Slide[] = [
  {
    type: 'intro',
    accent: 'pink',
    kicker: 'PLAYER 1 + PLAYER 2',
    title: 'OUR YEAR',
    subtitle: 'The wrapped you never asked for',
  },
  ...body,
  {
    type: 'outro', accent: 'pink',
    title: 'Here is to us',
    subtitle: "Thank you for the best year, I wouldn't have done it with anyone else and I can't wait to spend next year with you too.",
  },
]
