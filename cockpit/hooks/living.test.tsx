import { expect, mock, test } from 'claude-code/testing'

import { buildMine, premiumColors, scene, setMine } from './premium'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const SCENE = { plugin: 'cockpit', component: 'Backdrop', surface: 'desktop', props: { scene: 'aurora' } } as any
const done = { answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as const

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, themes: [] as any[], fails: false }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1000, percent: 5 }, rateLimits: [], cost: { usd: 0 } } }))
  on('theme.set', (_: unknown, e: unknown) => {
    w.themes.push(e)

    return { value: { isDrawn: true } }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => (w.fails ? { isError: true, result: '1 failed', text: '1 failed' } : { result: {}, text: '3 passed' }))

  return w
}

const source = async (ui: any) => String((await ui.find({ type: 'Svg' }))?.props.source)

test('the backdrop lights up while working, turns with the test result and calms again', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(SCENE)

  expect(await source(ui)).not.toContain('url(#mood)')
  await $.turn.start({ text: 'go', turnId: 't' } as any)
  expect(await source(ui)).toContain('#7fd8ff')
  w.fails = true
  await $.tool.call({ tool: 'Bash', tool_use_id: 'a', command: 'npm test' } as any)
  expect(await source(ui)).toContain('#ff6f61')
  w.fails = false
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b', command: 'npm test' } as any)
  expect(await source(ui)).toContain('#4ee59a')
  await $.turn.complete(done)
  expect(await source(ui)).toContain('#4ee59a')
  await clock.advance(10_000)
  expect(await source(ui)).not.toContain('url(#mood)')
  await $.command.run({ command: 'bar', args: 'living off' } as any)
  await $.turn.start({ text: 'go', turnId: 'u' } as any)
  expect(await source(ui)).not.toContain('url(#mood)')
  await ui.unmount()
})

test('sound is off until chosen; then its ambience plays only while Claude works', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  expect(JSON.stringify(w.themes)).not.toContain('"sound"')
  await $.command.run({ command: 'bar', args: 'sound on' } as any)
  const last = () => JSON.stringify(w.themes[w.themes.length - 1])
  expect(last()).toContain('"cues"')
  expect(last()).not.toContain('"ambience"')
  await $.turn.start({ text: 'go', turnId: 't' } as any)
  expect(last()).toContain('"ambience"')
  await $.turn.complete(done)
  expect(last()).not.toContain('"ambience"')
})

test('a look built from two colors is accepted and uses them', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const out = await $.command.run({ command: 'bar', args: 'mylook #ff8800 #00aa88' } as any)

  expect(out.text).toContain('My look is on')
  expect(JSON.stringify(w.themes[w.themes.length - 1])).toContain('"scene":"mine"')
  for (const [a, b] of [['#ff8800', '#00aa88'], ['#ffffff', '#ffffff'], ['#000000', '#000000'], ['#ffff00', '#ff00ff']] as const) {
    setMine(a, b)
    expect(premiumColors('mine').problems.filter(x => x.startsWith("Desktop won't paint")), a + b).toEqual([])
  }
  setMine('#ff8800', '#00aa88')
  expect(scene('mine', true)).toContain('#ff8800')
  expect(buildMine('nonsense', '#000000').label).toBe('My look')
})
