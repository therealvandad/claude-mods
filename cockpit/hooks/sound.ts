// A quiet sound set. The app plays it once the person presses the speaker in the session's title bar.
import type { ThemeSound } from 'claude-code'

export type Scape = 'hum' | 'rain' | 'ocean' | 'forest' | 'cafe' | 'lofi' | 'thunder' | 'space' | 'train'

export const SCAPES: readonly Scape[] = ['hum', 'rain', 'ocean', 'forest', 'cafe', 'lofi', 'thunder', 'space', 'train']

export const scapeOf = (v: unknown): Scape => (SCAPES.includes(v as Scape) ? (v as Scape) : 'hum')

const AMBIENCE: Record<Scape, NonNullable<ThemeSound['ambience']>> = {
  hum: { layers: [{ wave: 'brown', drone: true, gain: 0.12 }, { wave: 'sine', notes: ['A2', 'E3'], drone: true, gain: 0.06 }] },
  rain: { layers: [{ wave: 'pink', drone: true, gain: 0.14 }, { wave: 'crackle', drone: true, gain: 0.05 }] },
  ocean: { layers: [{ wave: 'brown', drone: true, gain: 0.2 }, { wave: 'pink', drone: true, gain: 0.04 }] },
  forest: { layers: [{ wave: 'pink', drone: true, gain: 0.05 }, { wave: 'sine', notes: ['E6', 'G6', 'A6'], scatter: 0.3, gain: 0.05 }] },
  cafe: { layers: [{ wave: 'brown', drone: true, gain: 0.14 }, { wave: 'crackle', drone: true, gain: 0.03 }, { wave: 'triangle', notes: ['C3', 'G3', 'E3'], scatter: 0.08, gain: 0.03 }] },
  // soft chords through a muffled speaker, over the crackle of a record
  lofi: {
    layers: [
      { wave: 'crackle', drone: true, gain: 0.05 },
      { wave: 'brown', drone: true, gain: 0.06, filter: { type: 'lowpass', hz: 300 } },
      { wave: 'triangle', notes: ['D4', 'F4', 'A4', 'C5', 'E4', 'G4'], scatter: 0.7, gain: 0.05, attack: 0.08, release: 1.6, filter: { type: 'lowpass', hz: 1200 } },
      { wave: 'sine', notes: ['D2', 'A2', 'F2', 'C2'], scatter: 0.25, gain: 0.07, attack: 0.05, release: 1.2 },
    ],
  },
  // steady rain and a far roll of thunder now and then
  thunder: {
    layers: [
      { wave: 'pink', drone: true, gain: 0.13, filter: { type: 'lowpass', hz: 3000 } },
      { wave: 'brown', scatter: 0.05, gain: 0.45, attack: 0.4, release: 3.6, filter: { type: 'lowpass', hz: 180 } },
    ],
  },
  // a low hum of machines, slow swells and distant pings
  space: {
    layers: [
      { wave: 'brown', drone: true, gain: 0.08, filter: { type: 'lowpass', hz: 160 } },
      { wave: 'sine', notes: ['A1', 'E2'], drone: true, gain: 0.06, tremolo: { hz: 0.12, depth: 0.6 } },
      { wave: 'bell', notes: ['E6', 'B6', 'A6'], scatter: 0.1, gain: 0.035, release: 2.5 },
    ],
  },
  // the rumble of the carriage and the clack of the rails
  train: {
    layers: [
      { wave: 'brown', drone: true, gain: 0.16, filter: { type: 'lowpass', hz: 420 } },
      { wave: 'white', drone: true, gain: 0.05, filter: { type: 'bandpass', hz: 1800 }, tremolo: { hz: 2.2, depth: 0.85 } },
      { wave: 'sine', notes: ['G1'], drone: true, gain: 0.05, tremolo: { hz: 0.3, depth: 0.3 } },
    ],
  },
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
