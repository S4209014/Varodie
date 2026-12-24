// Background music from a real track (public/audio, made by `npm run media`), video soundtracks and synthesized SFX.
// Everything is mixed in one AudioContext. Phones stop a playing <audio> element when a <video> makes sound, so
// neither is used for sound: songs and video soundtracks are decoded and played as buffers, and videos stay muted.
// Set MUSIC_SRC to null to fall back to a generated chiptune loop.
import type { Theme } from '../content/types'

export const MUSIC_SRC: string | null = 'audio/zara-bluemoon.mp3'
/** Takes over from MUSIC_SRC when chapter 2 (the romance theme) starts. */
const ROMANCE_SRC = 'audio/2-careless-whisper.mp3'
const MUSIC_LEVEL = 0.6
const MUSIC_DUCKED = 0.1

/** Downloads are started early and shared; decoding waits for the AudioContext. */
const downloads = new Map<string, Promise<ArrayBuffer>>()
function download(src: string) {
  let p = downloads.get(src)
  if (!p) {
    p = fetch(src).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${src}`)
      return r.arrayBuffer()
    })
    p.catch(() => downloads.delete(src))
    downloads.set(src, p)
  }
  return p
}
if (MUSIC_SRC) [MUSIC_SRC, ROMANCE_SRC].forEach((s) => void download(s).catch(() => undefined))

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

// Am - F - C - G, one bar each (16 sixteenth-note steps).
const CHORDS = [
  { root: 57, tones: [0, 3, 7, 12] },
  { root: 53, tones: [0, 4, 7, 12] },
  { root: 60, tones: [0, 4, 7, 12] },
  { root: 55, tones: [0, 4, 7, 12] },
]
const ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 3, 2]
const STEP = 60 / 112 / 4

class AudioEngine {
  private ctx?: AudioContext
  private master!: GainNode
  private music!: GainNode
  private sfxBus!: GainNode
  private song?: { src: string; node: AudioBufferSourceNode; startedAt: number; offset: number }
  private buffers = new Map<string, Promise<AudioBuffer>>()
  private swap?: number
  private track = MUSIC_SRC
  private resumeAt = 0 // where the chapter 1 song left off
  private ducked = false
  private timer?: number
  private nextTime = 0
  private step = 0
  muted = false
  theme: Theme = 'pixel'

  get started() {
    return !!this.ctx
  }

  /** Must be called from a user gesture (the start tap). */
  start() {
    if (this.ctx) {
      this.wake()
      return
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback' // iOS: don't let the ring/silent switch mute the story
    this.ctx = new Ctor()
    void this.ctx.resume()
    // Phones suspend or "interrupt" audio (calls, app switching); any tap or key brings it back.
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, () => this.wake(), true)
    this.master = this.ctx.createGain()
    this.music = this.ctx.createGain()
    this.sfxBus = this.ctx.createGain()
    this.music.gain.value = MUSIC_SRC ? 0 : 0.5
    this.sfxBus.gain.value = 0.8
    this.music.connect(this.master)
    this.sfxBus.connect(this.master)
    this.master.connect(this.ctx.destination)
    this.master.gain.value = this.muted ? 0 : 1

    if (this.track) {
      void this.playSong(this.track, 0, 1.5) // slow fade-in
    } else {
      this.nextTime = this.ctx.currentTime + 0.1
      this.timer = window.setInterval(() => this.schedule(), 80)
    }
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) void this.ctx.suspend()
      else void this.ctx.resume()
    })
  }

  private wake() {
    if (this.ctx && !document.hidden && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined)
  }

  private load(src: string) {
    let p = this.buffers.get(src)
    if (!p) {
      // decodeAudioData takes ownership of its input, so hand it a copy.
      p = download(src).then((data) => this.ctx!.decodeAudioData(data.slice(0)))
      p.catch(() => this.buffers.delete(src))
      this.buffers.set(src, p)
    }
    return p
  }

  private async playSong(src: string, offset: number, fade: number) {
    const buffer = await this.load(src).catch(() => undefined)
    const ctx = this.ctx!
    if (!buffer || this.track !== src || this.song?.src === src) return
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.loop = true
    node.connect(this.music)
    node.start(0, offset % buffer.duration)
    this.song = { src, node, startedAt: ctx.currentTime, offset }
    this.music.gain.setTargetAtTime(this.level, ctx.currentTime, fade)
  }

  /** Play a video's soundtrack from `at()` seconds in. Returns a function that stops it. */
  playClip(src: string, at: () => number) {
    let node: AudioBufferSourceNode | undefined
    let stopped = false
    if (this.ctx) {
      void this.load(src)
        .then((buffer) => {
          const offset = at()
          if (stopped || offset >= buffer.duration) return
          node = this.ctx!.createBufferSource()
          node.buffer = buffer
          node.connect(this.master)
          node.start(0, offset)
        })
        .catch(() => undefined) // a clip with no soundtrack just plays silently
    }
    return () => {
      stopped = true
      node?.stop()
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05)
  }

  /** Lower the music under video audio. */
  duck(on: boolean) {
    this.ducked = on
    if (this.ctx) this.music.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.25)
  }

  private get level() {
    return this.ducked ? MUSIC_DUCKED : MUSIC_SRC ? MUSIC_LEVEL : 0.5
  }

  /** Fade out, change song, fade back in. */
  private switchTrack(src: string) {
    if (src === this.track) return
    this.track = src
    if (!this.ctx) return
    window.clearTimeout(this.swap)
    this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
    this.swap = window.setTimeout(() => {
      const song = this.song
      // If we flipped back before the swap happened, the song is still playing: just carry on.
      if (song?.src === src) return void this.music.gain.setTargetAtTime(this.level, this.ctx!.currentTime, 0.3)
      // Chapter 1's song resumes where it was; Careless Whisper always starts from the top.
      if (song?.src === MUSIC_SRC) this.resumeAt = song.offset + this.ctx!.currentTime - song.startedAt
      song?.node.stop()
      this.song = undefined
      void this.playSong(src, src === MUSIC_SRC ? this.resumeAt : 0, 0.3)
    }, 400)
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, bus: GainNode, endFreq?: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(vol, start + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    osc.connect(g).connect(bus)
    osc.start(start)
    osc.stop(start + dur + 0.02)
  }

  private schedule() {
    const ctx = this.ctx!
    while (this.nextTime < ctx.currentTime + 0.3) {
      const bar = Math.floor(this.step / 16) % CHORDS.length
      const s = this.step % 16
      const chord = CHORDS[bar]
      const lead = chord.root + 12 + chord.tones[ARP[s]]
      this.tone(midi(lead), this.nextTime, STEP * 1.6, 'square', 0.045, this.music)
      if (s % 4 === 0) this.tone(midi(chord.root - 12), this.nextTime, STEP * 3.2, 'triangle', 0.16, this.music)
      if (s % 8 === 4) this.tone(midi(chord.root + 24 + chord.tones[(s / 4) % 4]), this.nextTime, STEP * 2, 'square', 0.025, this.music)
      this.nextTime += STEP
      this.step++
    }
  }

  private sfx(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.15, endFreq?: number, delay = 0) {
    if (!this.ctx) return
    this.tone(freq, this.ctx.currentTime + delay, dur, type, vol, this.sfxBus, endFreq)
  }

  /** Soft sine "bell" with a quiet overtone, used by the romantic theme. */
  private bell(freq: number, delay = 0, vol = 0.1) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + delay
    this.tone(freq, t, 0.7, 'sine', vol, this.sfxBus)
    this.tone(freq * 2, t, 0.35, 'sine', vol * 0.3, this.sfxBus)
  }

  private get soft() {
    return this.theme === 'romance'
  }

  setTheme(t: Theme) {
    this.theme = t
    if (MUSIC_SRC) this.switchTrack(t === 'romance' ? ROMANCE_SRC : MUSIC_SRC)
  }

  next = () => (this.soft ? this.bell(784) : this.sfx(660, 0.07, 'square', 0.12, 990))
  back = () => (this.soft ? this.bell(587) : this.sfx(520, 0.07, 'square', 0.12, 330))
  pause = () => (this.soft ? this.bell(440, 0, 0.08) : this.sfx(330, 0.05, 'triangle', 0.14))
  start_ = () => {
    ;[392, 523, 659, 784].forEach((f, i) => this.sfx(f, 0.12, 'square', 0.14, undefined, i * 0.07))
  }
  reveal = () => (this.soft ? (this.bell(988, 0, 0.07), this.bell(1319, 0.12, 0.05)) : this.sfx(880, 0.12, 'square', 0.08, 1320))
  /** The pixel -> romance pivot: a rising arpeggio that settles into bells. */
  pivot = () => {
    ;[523, 659, 784, 1047].forEach((f, i) => this.sfx(f, 0.1, 'square', 0.1, undefined, i * 0.08))
    ;[784, 988, 1319].forEach((f, i) => this.bell(f, 0.5 + i * 0.18, 0.09))
  }

  dispose() {
    if (this.timer) window.clearInterval(this.timer)
  }
}

export const audio = new AudioEngine()
