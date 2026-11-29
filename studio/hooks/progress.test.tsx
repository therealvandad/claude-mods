import { expect, mock, test } from 'claude-code/testing'

import { barSvgOf, cardSvg, clockOf, guessLeft, IDLE, kindOf, ringSvg, started, viewOf, withAction, withPlan } from './progress'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: true, maxRows: 40, bodyColumns: 80 } } as any
const PLAN = 'mcp__ccd_turn__update_plan'
const ITEMS = [
  { content: 'Read <the> files', status: 'in_progress' },
  { content: 'Change them', status: 'pending' },
  { content: 'Run the tests', status: 'pending' },
]

const world = (on: (...args: any[]) => unknown, saved: Record<string, unknown> = {}) => {
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: saved[e.key] }))
  on('store.set', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))
}

const turn = ($: any) => $.turn.start({ text: 'go', turnId: 't' })
const done = (reason: string) => ({ answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason }) as any
const call = ($: any, tool: string, input: Record<string, unknown> = {}) => $.tool.call({ tool, tool_use_id: 'x', ...input } as any)
const words = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => (n.children ?? []).join('')).join('\n')
// the card's box has no key, since a key of its own would make hover watch the hidden box itself
const cardBox = async (ui: any) => (await ui.findAll({ type: 'Box' })).find((n: any) => n.props.display !== undefined) as any
const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')

test('time left is only guessed once a step is done, and dropped when it runs over', async () => {
  const two = [{ label: 'a', status: 'completed' }, { label: 'b', status: 'in_progress' }]
  const none = [{ label: 'a', status: 'in_progress' }, { label: 'b', status: 'pending' }]
  const p = { ...started(0), isPlanned: true, stepAt: 60_000, now: 80_000 }

  expect(guessLeft(p, none)).toBeNull()
  expect(guessLeft(p, two)).toBe(40_000)
  expect(guessLeft({ ...p, now: 130_000 }, two)).toBeNull()
  expect(guessLeft({ ...p, isPlanned: false }, two)).toBeNull()
  expect(clockOf(134_000)).toBe('2:14')
  expect(clockOf(3_725_000)).toBe('1:02:05')
  expect(kindOf('Bash', true)).toBe('test')
  expect(kindOf('Grep', false)).toBe('read')
  expect(kindOf('mcp__x__y', false)).toBe('other')
})

test('the timeline merges neighbours and stays bounded', async () => {
  let p = started(0)
  p = withAction(withAction(withAction(p, 'read'), 'read'), 'edit')
  expect(p.parts).toEqual([{ kind: 'read', n: 2 }, { kind: 'edit', n: 1 }])

  for (let i = 0; i < 200; i += 1) {
    p = withAction(p, i % 2 === 0 ? 'run' : 'read')
  }
  expect(p.parts.length).toBe(48)
  expect(p.parts.reduce((sum, x) => sum + x.n, 0)).toBe(203)
  expect(withPlan(IDLE, [], [], 5).isPlanned).toBe(false)
  const card = cardSvg(viewOf({ ...p, isPlanned: true }, [{ label: 'A <b> & a very long step name that cannot fit in the card at all', status: 'in_progress' }]), 480)
  expect(card.source).toContain('A &lt;b&gt; &amp;')
  expect(card.source).toContain('…')
})

test('the strip follows the task list, hides the card until hover, and pins on click', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'progress' })).toBeUndefined()

  await turn($)
  expect(await words(ui)).toContain('Thinking')
  await call($, PLAN, { items: ITEMS })
  await call($, 'Read', { file_path: '/work/demo/a.ts' })
  await clock.advance(60_000)
  await call($, PLAN, { advance: true })
  await clock.advance(10_000)

  expect(await words(ui)).toContain('1/3  Change them')
  expect(await words(ui)).toContain('1:10, about 1:50 left (guess)')
  expect(await pictures(ui)).toContain('Next: Run the tests')
  let card = await cardBox(ui)
  expect(card.props.display).toBe('none')
  expect(JSON.stringify(await $.ui.render(BAND))).toContain('"hover":{"display":"flex"}')

  await ui.press({ key: 'progress-pin' })
  card = await cardBox(ui)
  expect(card.props.display).toBe('flex')
  expect(JSON.stringify(await $.ui.render(BAND))).not.toContain('"hover":{"display":"flex"}')

  await call($, 'mcp__ccd_turn__wrap_up')
  await $.turn.complete(done('answer'))
  expect(await words(ui)).toContain('Done')
  // over a minute long, so the finish card stays 30 seconds
  await clock.advance(31_000)
  expect(await ui.find({ key: 'progress' })).toBeUndefined()
  await ui.unmount()
})

test('a turn without a task list shows time and actions, and last turn\'s list is not reused', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  await turn($)
  await call($, PLAN, { items: ITEMS })
  await $.turn.complete(done('answer'))

  await turn($)
  const ui = await $.ui.mount(BAND)
  await call($, 'Bash', { command: 'ls' })
  await call($, 'Bash', { command: 'npm test' })
  await clock.advance(5000)
  expect(await words(ui)).toContain('Running tests')
  expect(await words(ui)).toContain('0:05, 2 actions')
  expect(await words(ui)).not.toContain('left (guess)')
  await $.turn.complete(done('interrupted'))
  expect(await words(ui)).toContain('Stopped')
  await ui.unmount()
})

test('the strip can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on, { off: ['progress'] })
  await $.session.start(START)
  await turn($)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'progress' })).toBeUndefined()
  await ui.unmount()
})

test('movement carries on across redraws, and can be left out', async () => {
  const view = viewOf({ ...started(0), isPlanned: true, now: 7500, stepAt: 7500 }, [{ label: 'a', status: 'completed' }, { label: 'b', status: 'in_progress' }])
  const moving = cardSvg(view, 520, { seconds: 7.5, fromShare: 0 }).source

  expect(moving).toContain('begin="-1.50s"')
  expect(moving).toContain('attributeName="stroke-dasharray"')
  expect(cardSvg(view, 520).source).not.toContain('<animate')
  expect(ringSvg(0.5).source).not.toContain('<animate')
  expect(barSvgOf([{ kind: 'read', n: 1 }], 300, { seconds: 3 }).source).toContain('begin="-1.00s"')
})
