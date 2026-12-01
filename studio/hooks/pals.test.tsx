import { expect, mock, test } from 'claude-code/testing'

import { hatArt, HATS, isUnlocked, justUnlocked, nameOf, walkSvg } from './hats'
import { petSvg, saysOf } from './pure'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: true, maxRows: 40, bodyColumns: 80 } } as any
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-creature', surface: 'desktop', props: { title: 'Creature', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} } } as any

const world = (on: (...args: any[]) => unknown, saved: Record<string, unknown> = {}) => {
  const w = { saved, toasts: [] as string[] }
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.toast', (_: unknown, e: { text: string }) => {
    w.toasts.push(e.text)

    return { value: undefined }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const words = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => (n.children ?? []).join('')).join('\n')
const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')
const done = { answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any

test('hats unlock by tasks, and names are tidied', async () => {
  expect(isUnlocked('party', 0)).toBe(true)
  expect(isUnlocked('cap', 4)).toBe(false)
  expect(justUnlocked(5)?.id).toBe('cap')
  expect(justUnlocked(6)).toBeUndefined()
  expect(nameOf('  Bis \n cuit  ')).toBe('Bis cuit')
  expect(nameOf('')).toBe('Pip')
  expect(nameOf('x'.repeat(40)).length).toBe(16)
  expect(saysOf('$& Max', 'asleep')).toBe('$& Max is napping')

  for (const h of HATS.slice(1)) {
    expect(hatArt(h.id)).not.toBe('')
    expect(petSvg('happy', true, 'cat', h.id)).toContain(hatArt(h.id))
  }
  expect(petSvg('happy', true, 'pip', 'none', true)).toContain('class="heart"')
  expect(petSvg('happy', false, 'pip', 'none', true)).not.toContain('class="heart"')
  const walk = walkSvg(petSvg('watching', true), 500)
  expect(walk.width).toBe(500)
  expect(walk.source).toContain('translateX(434px)')
})

test('the creature walks while Claude works, and can be petted', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await pictures(ui)).not.toContain('class="walk"')

  await $.turn.start({ text: 'go', turnId: 't' })
  expect(await pictures(ui)).toContain('class="walk"')
  await ui.press({ key: 'band-pet' })
  expect(await words(ui)).toContain('Pip loves that')
  expect(await pictures(ui)).not.toContain('class="walk"')
  await clock.advance(4500)
  expect(await pictures(ui)).toContain('class="walk"')
  await ui.unmount()
})

test('walking can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on, { off: ['walk'] })
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  const ui = await $.ui.mount(BAND)
  expect(await pictures(ui)).not.toContain('class="walk"')
  await ui.unmount()
})

test('a name and a hat are kept, and a locked hat stays locked', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { creatureTasks: 4 })
  await $.session.start(START)
  await $.command.run({ command: 'creature', args: 'name Biscuit' } as any)
  expect(w.saved.creatureName).toBe('Biscuit')

  const pane = await $.ui.mount(PANE)
  await pane.press({ key: 'hat-cap' })
  expect(w.saved.creatureHat).toBeUndefined()
  expect(w.toasts[0]).toContain('unlocks at 5')

  await $.turn.complete(done)
  expect(w.saved.creatureTasks).toBe(5)
  expect(w.toasts.some(x => x.includes('New hat for Biscuit: Cap'))).toBe(true)
  await pane.press({ key: 'hat-cap' })
  expect(w.saved.creatureHat).toBe('cap')
  expect(await pictures(pane)).toContain(hatArt('cap'))
  await pane.unmount()
})

test('petting plays the creature\'s own noise, unless noises are off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const played: string[] = []
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  const saved: Record<string, unknown> = { creature: 'fox' }
  on('store.get', (_: unknown, e: { key: string }) => ({ value: saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('audio.play', (_: unknown, e: any) => {
    played.push(String(e.asset ?? e.sound?.asset ?? JSON.stringify(e)))

    return { value: undefined }
  })
  on('ui.toast', () => ({ value: undefined }))
  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true } as any)
  await $.command.run({ command: 'creature', args: 'pet' } as any)
  expect(played.join(' ')).toContain('sounds/creature-fox.wav')
  saved.off = ['noises']
  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true } as any)
  await $.command.run({ command: 'creature', args: 'pet' } as any)
  expect(played).toHaveLength(1)
})
