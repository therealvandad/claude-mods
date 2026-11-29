// When a sound may play and how loud. No engine calls.

export type Volume = 'low' | 'medium' | 'normal' | 'loud'
export type SoundSet = { volume: Volume; hours: string }

export const VOLUMES: readonly { id: Volume; name: string; gain: number }[] = [
  { id: 'low', name: 'Low', gain: 0.3 },
  { id: 'medium', name: 'Medium', gain: 0.6 },
  { id: 'normal', name: 'Normal', gain: 1 },
  { id: 'loud', name: 'Loud', gain: 1.8 },
]

/** The quiet hours the button steps through; any other pair can be typed. */
export const HOUR_CHOICES = ['off', '21-7', '22-8', '23-7', '0-9'] as const

export const DEFAULT_SOUND: SoundSet = { volume: 'normal', hours: 'off' }

export const volumeOf = (v: unknown): Volume => VOLUMES.find(x => x.id === v)?.id ?? 'normal'
export const gainOf = (volume: Volume): number => VOLUMES.find(x => x.id === volume)?.gain ?? 1

/** `22-8` as from and to, or null for anything else, including `off`. */
export const rangeOf = (text: unknown): [number, number] | null => {
  const found = /^(\d{1,2})-(\d{1,2})$/.exec(typeof text === 'string' ? text.trim() : '')
  const [from, to] = [Number(found?.[1]), Number(found?.[2])]

  return found !== null && from <= 23 && to <= 23 && from !== to ? [from, to] : null
}

export const hoursOf = (v: unknown): string => {
  const range = rangeOf(v)

  return range === null ? 'off' : `${range[0]}-${range[1]}`
}

/** True inside the quiet stretch, which may run over midnight. */
export const isQuietAt = (hours: string, hour: number): boolean => {
  const range = rangeOf(hours)

  if (range === null) {
    return false
  }
  const [from, to] = range

  return from < to ? hour >= from && hour < to : hour >= from || hour < to
}

export const hoursName = (hours: string): string => {
  const range = rangeOf(hours)

  return range === null ? 'Off' : `${range[0]}:00 to ${range[1]}:00`
}

export const nextOf = <T>(list: readonly T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]!

const BUILD = /^((npm|pnpm|yarn|bun)\s+(run\s+)?build|tsc|vite\s+build|make(\s+(build|all))?$|(cargo|go|swift|dotnet)\s+build|xcodebuild|(\.\/)?gradlew?\s+(build|assemble))(?![\w.-])/

/** Whether one command's words are a build. */
export const isBuildWords = (words: string): boolean => BUILD.test(words.replace(/^(npx|bunx|pnpm exec)\s+/, ''))
