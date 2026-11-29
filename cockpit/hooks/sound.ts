// A quiet sound set. The app plays it once the person presses the speaker in the session's title bar.
import type { ThemeSound } from 'claude-code'

export const soundFor = (isWorking: boolean): ThemeSound => ({
  ...(isWorking
    ? {
        ambience: {
          layers: [
            { wave: 'brown', drone: true, gain: 0.12 },
            { wave: 'sine', notes: ['A2', 'E3'], drone: true, gain: 0.06 },
          ],
        },
      }
    : {}),
  cues: {
    done: { layers: [{ wave: 'bell', notes: ['E5', 'G5', 'C6'], step: 0.12, gain: 0.25 }] },
    ask: { layers: [{ wave: 'bell', notes: ['A5', 'D6'], step: 0.16, gain: 0.25 }] },
    error: { layers: [{ wave: 'sine', notes: ['D3', 'A2'], step: 0.14, gain: 0.25 }] },
    send: { layers: [{ wave: 'sine', notes: ['C6'], gain: 0.12 }] },
  },
})
