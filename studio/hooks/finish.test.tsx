import { expect, mock, test } from 'claude-code/testing'

import { CREATURES, creatureOf } from './creatures'
import { petSvg } from './pure'
import { finishSvg, isBig, started, withAction } from './progress'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: true, maxRows: 40, bodyColumns: 80 } } as any
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-creature', surface: 'desktop', props: { title: 'Creature', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any

const world = (on: (...args: any[]) => unknown, saved: Record<string, unknown> = {}) => {
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return saved
}

const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')
const done = { answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any

test('every creature draws a face for every mood', async () => {
  const drawn = new Set(CREATURES.map(c => petSvg('happy', false, c.id)))
  expect(drawn.size).toBe(CREATURES.length)

  for (const c of CREATURES) {
    for (const mood of ['asleep', 'watching', 'happy', 'sad'] as const) {
      expect(petSvg(mood, true, c.id)).toContain('viewBox="0 0 66 52"')
    }
  }
  expect(creatureOf('unicorn')).toBe('pip')
})

test('big means long or busy, and fireworks stay away from failed tests', async () => {
  const quick = { ...started(0), state: 'done' as const, now: 5000 }
  expect(isBig(quick)).toBe(false)
  expect(isBig({ ...quick, now: 61_000 })).toBe(true)
  expect(isBig({ ...quick, actions: 15 })).toBe(true)
  expect(isBig({ ...quick, now: 61_000, state: 'stopped' })).toBe(false)
  const p = { ...withAction(quick, 'edit'), files: 2, tests: 'passed' as const, now: 61_000 }
  expect(finishSvg(p, 520, true).source).toContain('<animate')
  expect(finishSvg(p, 520, true).source).toContain('files edited')
  expect(finishSvg(p, 520, false).source).not.toContain('class="fx"')
  expect(finishSvg({ ...p, tests: 'failed' }, 520, true).source).not.toContain('class="fx"')
  expect(finishSvg(p, 520, true, false).source).not.toContain('<animate')
})

test('a long task ends on an open finish card', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'x', command: 'npm test' } as any)
  await clock.advance(90_000)
  await $.turn.complete(done)
  const ui = await $.ui.mount(BAND)

  expect(await pictures(ui)).toContain('last test run')
  expect(await pictures(ui)).toContain('1:30')
  expect(((await ui.findAll({ type: 'Box' })).find((n: any) => n.props.display !== undefined) as any).props.display).toBe('flex')
  await clock.advance(31_000)
  expect(await ui.find({ key: 'progress' })).toBeUndefined()
  await ui.unmount()
})

test('a creature can be picked and is remembered', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const saved = world(on)
  await $.session.start(START)
  expect(((await $.command.run({ command: 'creature', args: 'unicorn' } as any)) as any).text).toContain('Choose one of')
  await $.command.run({ command: 'creature', args: 'fox' } as any)
  expect(saved.creature).toBe('fox')

  const pane = await $.ui.mount(PANE)
  await pane.press({ key: 'creature-dragon' })
  expect(saved.creature).toBe('dragon')
  await pane.unmount()
  const band = await $.ui.mount(BAND)
  expect(await pictures(band)).toContain(petSvg('asleep', true, 'dragon'))
  await band.unmount()
})
