import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { story, YEAR } from './content/story'
import { slideImages } from './content/types'
import { StoryPlayer } from './story/StoryPlayer'
import { loadImage, preload } from './story/preload'
import { PixelParticles } from './fx/PixelParticles'
import { CRTOverlay, GridFloor } from './fx/Overlays'
import { audio } from './audio/engine'

const EAGER = 6 // images that must be ready before "press start" appears

function StartScreen({ onStart }: { onStart: () => void }) {
  const [progress, setProgress] = useState(0)
  const ready = progress >= 1

  useEffect(() => {
    const urls = [...new Set(story.flatMap(slideImages))]
    const eager = urls.slice(0, EAGER)
    void preload(eager, (d, t) => setProgress(d / t))
    urls.slice(EAGER).forEach((u) => void loadImage(u).catch(() => undefined))
  }, [])

  return (
    <div className="story start" style={{ ['--accent' as string]: '#ff4d8d', ['--accent-dark' as string]: '#4a0d3a' }}>
      <div className="slide center">
        <div className="bg-gradient" />
        <GridFloor />
        <PixelParticles kind="stars" colors={['#ff4d8d', '#3ee6ff', '#ffd23f']} />
        <motion.p className="kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          A RETRO RECAP
        </motion.p>
        <h1 className="pixel-text mega">
          <span className="word"><span className="letter">{YEAR}</span></span>
          <span className="word"><span className="letter">WRAPPED</span></span>
        </h1>
        {ready ? (
          <motion.button className="btn" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={() => { audio.start(); audio.start_(); onStart() }}>
            ▶ PRESS START
          </motion.button>
        ) : (
          <div className="loader" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
            <div style={{ width: `${Math.max(6, progress * 100)}%` }} />
            <span>LOADING…</span>
          </div>
        )}
        <p className="hint">sound on for the full experience</p>
      </div>
      <CRTOverlay />
    </div>
  )
}

export default function App() {
  // Dev shortcut: ?slide=5 jumps straight into the story at that slide.
  const jump = new URLSearchParams(location.search).get('slide')
  const [started, setStarted] = useState(jump !== null)
  return (
    <div className="stage">
      <div className="frame">
        {started ? <StoryPlayer slides={story} initialIndex={Number(jump) || 0} /> : <StartScreen onStart={() => setStarted(true)} />}
      </div>
    </div>
  )
}
