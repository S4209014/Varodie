import { createContext, useContext } from 'react'
import type { Theme } from '../content/types'

export interface StoryState {
  index: number
  paused: boolean
  muted: boolean
  /** Slide length in seconds. */
  duration: number
}

export const StoryContext = createContext<StoryState>({ index: 0, paused: false, muted: false, duration: 5 })
export const useStory = () => useContext(StoryContext)

/** Theme of the slide being rendered (provided per slide, so an exiting slide keeps its own look). */
export const ThemeContext = createContext<Theme>('pixel')
export const useTheme = () => useContext(ThemeContext)
