import type { Accent, Theme } from '../content/types'

type Palette = { main: string; dark: string; particles: string[] }

const PIXEL: Record<Accent, Palette> = {
  pink: { main: '#ff4d8d', dark: '#4a0d3a', particles: ['#ff4d8d', '#ff9ec4', '#ffd23f'] },
  cyan: { main: '#3ee6ff', dark: '#06304a', particles: ['#3ee6ff', '#b6f6ff', '#ff4d8d'] },
  yellow: { main: '#ffd23f', dark: '#4a2f06', particles: ['#ffd23f', '#fff1a8', '#ff7a3d'] },
  green: { main: '#7cff6b', dark: '#08361f', particles: ['#7cff6b', '#d4ffc9', '#3ee6ff'] },
  purple: { main: '#a78bfa', dark: '#2a0f5c', particles: ['#a78bfa', '#ddd0ff', '#ff4d8d'] },
}

// Same accent names, mapped to a warm romantic palette: rose, champagne, gold, peach, mauve.
const ROMANCE: Record<Accent, Palette> = {
  pink: { main: '#f2a6b8', dark: '#4a0f26', particles: ['#f2a6b8', '#e8869f', '#fbd9e0'] },
  cyan: { main: '#e9cfa1', dark: '#3a2312', particles: ['#e9cfa1', '#f5e3c2', '#f2a6b8'] },
  yellow: { main: '#d9b36c', dark: '#3b2a0c', particles: ['#d9b36c', '#f0d9a0', '#f2a6b8'] },
  green: { main: '#f0b9a0', dark: '#4a1f14', particles: ['#f0b9a0', '#fbd9e0', '#d9b36c'] },
  purple: { main: '#cfa5d6', dark: '#35113f', particles: ['#cfa5d6', '#f2a6b8', '#fbd9e0'] },
}

export const accentOf = (a: Accent = 'pink', theme: Theme = 'pixel') => (theme === 'romance' ? ROMANCE : PIXEL)[a]
