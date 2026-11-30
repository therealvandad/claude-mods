import { expect, test } from 'claude-code/testing'

import { atmosphereLayer, atmosphereOf, ATMOSPHERES, CONSTELLATION_MAX } from './atmosphere'
import type { Air } from './atmosphere'
import { scene } from './premium'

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
