// A quiet sound set. The app plays it once the person presses the speaker in the session's title bar.
import type { ThemeSound } from 'claude-code'

export type Scape = 'hum' | 'rain' | 'ocean' | 'forest' | 'cafe'

export const SCAPES: readonly Scape[] = ['hum', 'rain', 'ocean', 'forest', 'cafe']

export const scapeOf = (v: unknown): Scape => (SCAPES.includes(v as Scape) ? (v as Scape) : 'hum')

const AMBIENCE: Record<Scape, NonNullable<ThemeSound['ambience']>> = {
  hum: { layers: [{ wave: 'brown', drone: true, gain: 0.12 }, { wave: 'sine', notes: ['A2', 'E3'], drone: true, gain: 0.06 }] },
  rain: { layers: [{ wave: 'pink', drone: true, gain: 0.14 }, { wave: 'crackle', drone: true, gain: 0.05 }] },
  ocean: { layers: [{ wave: 'brown', drone: true, gain: 0.2 }, { wave: 'pink', drone: true, gain: 0.04 }] },
  forest: { layers: [{ wave: 'pink', drone: true, gain: 0.05 }, { wave: 'sine', notes: ['E6', 'G6', 'A6'], scatter: 0.3, gain: 0.05 }] },
  cafe: { layers: [{ wave: 'brown', drone: true, gain: 0.14 }, { wave: 'crackle', drone: true, gain: 0.03 }, { wave: 'triangle', notes: ['C3', 'G3', 'E3'], scatter: 0.08, gain: 0.03 }] },
}

export const soundFor = (isWorking: boolean, scape: Scape = 'hum'): ThemeSound => ({
  ...(isWorking ? { ambience: AMBIENCE[scape] } : {}),
  cues: {
    done: { layers: [{ wave: 'bell', notes: ['E5', 'G5', 'C6'], step: 0.12, gain: 0.25 }] },
    ask: { layers: [{ wave: 'bell', notes: ['A5', 'D6'], step: 0.16, gain: 0.25 }] },
    error: { layers: [{ wave: 'sine', notes: ['D3', 'A2'], step: 0.14, gain: 0.25 }] },
    send: { layers: [{ wave: 'sine', notes: ['C6'], gain: 0.12 }] },
  },
})
