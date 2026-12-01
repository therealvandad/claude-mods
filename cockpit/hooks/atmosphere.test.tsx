import { expect, test } from 'claude-code/testing'

import { atmosphereLayer, atmosphereOf, ATMOSPHERES, CONSTELLATION_MAX, fireScale, streakOf } from './atmosphere'
import type { Air } from './atmosphere'
import { scene } from './premium'
import { scapeOf, SCAPES, soundFor } from './sound'

const AIR: Air = { isMoving: true, mood: 'idle', hour: 14, month: 5, actions: 3 }

// a cheap well-formedness check: every tag opened is closed in order
const isWellFormed = (svg: string) => {
  const stack: string[] = []

  for (const [, closing, name, , selfClosing] of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (selfClosing === '/') {
      continue
    }

    if (closing === '/') {
      if (stack.pop() !== name) {
        return false
      }
    } else {
      stack.push(name!)
    }
  }

  return stack.length === 0
}

test('every atmosphere draws well formed, moving or still, and off draws nothing', () => {
  expect(atmosphereOf('lava')).toBe('lava')
  expect(atmosphereOf('nope')).toBe('off')
  expect(atmosphereLayer('off', AIR)).toBe('')

  for (const name of ATMOSPHERES.filter(n => n !== 'off')) {
    for (const isMoving of [true, false]) {
      for (const mood of ['idle', 'working', 'failed', 'passed'] as const) {
        const layer = atmosphereLayer(name, { ...AIR, isMoving, mood })
        expect(isWellFormed(layer)).toBe(true)
        expect(layer).not.toMatch(/NaN|undefined/)

        if (!isMoving) {
          expect(layer).not.toContain('<animate')
        }
      }
    }
    expect(isWellFormed(scene('aurora', true, 'idle', null, atmosphereLayer(name, AIR)))).toBe(true)
  }
})

test('the seasons follow the month, the weather the tests, the constellation the actions', () => {
  expect(atmosphereLayer('seasons', { ...AIR, month: 0 })).toContain('#EEF2FF')
  expect(atmosphereLayer('seasons', { ...AIR, month: 9 })).toContain('#E07A2E')
  expect(atmosphereLayer('seasons', { ...AIR, month: 6, hour: 23 })).toContain('#FFF3A0')
  expect(atmosphereLayer('weather', { ...AIR, mood: 'failed' })).toContain('#9FB8FF')
  expect(atmosphereLayer('weather', { ...AIR, mood: 'passed' })).toContain('atsun')
  const lines = (n: number) => (atmosphereLayer('constellation', { ...AIR, actions: n }).match(/<path /g) ?? []).length
  expect([lines(0), lines(3), lines(500)]).toEqual([0, 3, CONSTELLATION_MAX])
  // the starfield moves faster while Claude works
  expect(atmosphereLayer('stars', { ...AIR, mood: 'working' })).toContain('dur="45.0s"')
})

test('the sky follows the hour, the planet the steps, the campfire the streak', () => {
  expect(atmosphereLayer('sky', { ...AIR, hour: 13 })).toContain('#FFD36A')
  expect(atmosphereLayer('sky', { ...AIR, hour: 23 })).toContain('#EEF2FF')
  expect(atmosphereLayer('planet', { ...AIR, steps: { done: 2, total: 4 } })).toContain('stroke="#FFD36A"')
  expect(atmosphereLayer('planet', { ...AIR, steps: { done: 0, total: 0 } })).not.toContain('stroke="#FFD36A"')
  expect([fireScale(0), fireScale(5), fireScale(100)].map(n => Math.round(n * 100) / 100)).toEqual([0.8, 1.9, 3])
  expect((atmosphereLayer('campfire', { ...AIR, streak: 4 }).match(/<circle cx="[^"]+" cy="860" r="[0-9.]+" fill="#FFD36A"/g) ?? []).length).toBe(12)
  const day = (d: number) => new Date(2026, 10, d, 12).getTime()
  const keys = (list: number[]) => Object.fromEntries(list.map(d => [`2026-11-${String(d).padStart(2, '0')}`, {}]))
  expect(streakOf(keys([27, 28, 29, 30]), day(30))).toBe(4)
  // today not started yet: yesterday's run still counts
  expect(streakOf(keys([27, 28, 29]), day(30))).toBe(3)
  expect(streakOf(keys([25, 26]), day(30))).toBe(0)
})

test('every soundscape plays only while Claude works, with layers the app takes', () => {
  for (const scape of SCAPES) {
    const working = soundFor(true, scape)
    expect((working.ambience?.layers ?? []).length).toBeGreaterThan(0)
    expect(soundFor(false, scape).ambience).toBeUndefined()

    for (const layer of working.ambience?.layers ?? []) {
      expect((layer as { gain?: number }).gain ?? 0.5).toBeLessThanOrEqual(1)
    }
  }
  expect(scapeOf('train')).toBe('train')
  expect(scapeOf('disco')).toBe('hum')
})
