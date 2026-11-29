import { expect, mock, test } from 'claude-code/testing'

import { boardAfter, compare, drawingOf, drawingSvg, levelsOf, petSvg, touchedBy, trailLine, NOTHING } from './pure'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const TOOL = 'mcp__studio__whiteboard'

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = {
    saved: { ...init } as Record<string, unknown>,
    files: {} as Record<string, string>,
    next: {} as Record<string, string>,
    opened: [] as string[],
    toasts: [] as string[],
    tools: [] as string[],
    filled: [] as string[],
    fails: false,
    asked: 0,
  }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => {
    w.tools.push(e.name)

    return { value: { tool: `mcp__studio__${e.name}` } }
  })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: '## main...origin/main\n M a.ts\n', stderr: '' } }))
  on('fs.read', (_: unknown, e: { path: string }) => {
    const found = Object.keys(w.files).find(k => e.path.endsWith(k))

    if (found === undefined) {
      throw new Error('missing')
    }

    return { value: w.files[found] }
  })
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.toast', (_: unknown, e: { text: string }) => {
    w.toasts.push(e.text)

    return { value: undefined }
  })
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('prompt.submit', (_: unknown, e: { text: string }) => ({ text: e.text }))
  on('model.complete', () => {
    w.asked += 1

    return { value: { isAnswered: true, text: 'The page now loads faster.', usage: {} } }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_: unknown, e: any) => {
    const name = Object.keys(w.next).find(k => String(e.file_path ?? '').endsWith(k))

    if (name !== undefined) {
      w.files[name] = w.next[name] ?? ''
    }

    return w.fails ? { isError: true, result: 'x', text: 'x' } : { result: {}, text: 'ok' }
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['app row'] }))

  return w
}

const words = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => (n.children ?? []).join('')).join('\n')
const done = (answer: string) => ({ answer, durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' }) as const
const turn = ($: any) => $.turn.start({ text: 'go', turnId: 't' })
const run = ($: any, command: string) => $.command.run({ command, args: '' })
const pane = (requestId: string, plugin = 'studio') =>
  ({ plugin, component: 'Pane', requestId, surface: 'desktop', props: { title: 'x', isFocused: false, bodyColumns: 100, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } }) as any
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: false, maxRows: 12, bodyColumns: 80 } } as any
const reply = (text: string) => ({ plugin: 'studio', component: 'AssistantMessage', surface: 'desktop', requestId: 'r', props: { text, isFirstOfReply: true } }) as any

test('Claude can draw on the whiteboard, and what it draws is cleaned', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  expect(w.tools).toEqual(['whiteboard'])

  const out = await $.tool.call({
    tool: TOOL,
    title: 'Login <flow>',
    nodes: [{ id: 'a', label: 'Browser' }, { id: 'b', label: 'Server' }],
    edges: [{ from: 'a', to: 'b', label: 'asks' }, { from: 'a', to: 'nowhere' }],
  } as any)
  expect(String((out as any).result)).toContain('2 boxes, 1 arrows')
  expect(w.opened).toEqual(['studio-whiteboard'])

  const ui = await $.ui.mount(pane('studio-whiteboard'))
  const svg = String((await ui.find({ type: 'Svg' }))?.props.source)
  expect(svg).toContain('Login &lt;flow&gt;')
  expect(svg).toContain('Browser')
  await ui.press({ key: 'wb-ask' })
  expect(w.filled[0]).toContain('Login <flow>')
  await ui.unmount()
})

test('the whiteboard says so when it is switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { off: ['whiteboard'] })
  await $.session.start(START)
  const out = await $.tool.call({ tool: TOOL, title: 't', nodes: [{ id: 'a', label: 'A' }] } as any)

  expect(String((out as any).result)).toContain('switched off')
  expect(w.opened).toEqual([])
})

test('the creature watches, cheers, then naps', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await words(ui)).toContain('Pip is napping')
  await turn($)
  expect(await words(ui)).toContain('Pip is watching')
  await $.tool.call({ tool: 'Bash', tool_use_id: 'a', command: 'npm test' } as any)
  expect(await words(ui)).toContain('Pip saw the tests pass')
  w.fails = true
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b', command: 'npm test' } as any)
  expect(await words(ui)).toContain('Pip saw something fail')
  await $.turn.complete(done('ok'))
  await clock.advance(13_000)
  expect(await words(ui)).toContain('Pip is napping')
  await ui.unmount()
})

test('board, before and after, and what changed', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  w.files = { 'a.ts': 'one\ntwo\nthree' }
  w.next = { 'a.ts': 'one\nTWO\nthree' }
  await $.session.start(START)
  await turn($)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: [{ content: 'Read', status: 'completed' }, { content: 'Fix', status: 'in_progress' }] } as any)
  await $.tool.call({ tool: 'Edit', tool_use_id: 'e', file_path: '/work/demo/a.ts', old_string: 'two', new_string: 'TWO' } as any)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'c', command: 'npm install left-pad && rm -rf build && curl https://example.com/x' } as any)
  await $.turn.complete(done('Changed it.'))

  const under = await $.ui.mount(reply('Changed it.'))
  expect(await words(under)).toContain('This turn installed npm left-pad · deleted build · contacted example.com')
  await under.unmount()

  await run($, 'board')
  const ui = await $.ui.mount(pane('studio'))
  expect(await words(ui)).toContain('Doing · 1')
  expect(await words(ui)).toContain('▸ Fix')
  await ui.press({ key: 'tab-compare' })
  expect(await words(ui)).toContain('TWO')
  expect(await words(ui)).toContain('two')
  await ui.press({ key: 'tab-changed' })
  expect(await words(ui)).toContain('left-pad')
  await ui.unmount()
})

test('a summary is only made when chosen, for long replies', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const long = 'word '.repeat(400)
  await $.turn.complete(done(long))
  expect(w.asked).toBe(0)

  const shared = await $.ui.mount(pane('mod-settings', 'mod-manager'))
  await shared.press({ key: 'st-summary', plugin: 'studio' })
  await shared.unmount()
  await $.turn.complete(done(long))
  expect(w.asked).toBe(1)
  const ui = await $.ui.mount(reply(long))
  expect(await words(ui)).toContain('In short: The page now loads faster.')
  await ui.unmount()
})

test('the briefing is told once a day', async ($, on) => {
  mock.clock(on, { now: Date.parse('2026-01-02T09:00:00Z') })
  const w = world(on)
  await $.session.start(START)
  const key = Object.keys(w.saved).find(k => k.startsWith('briefed:'))

  expect(w.toasts).toEqual(['Briefing: Now on branch main, 1 uncommitted file. (/brief for more)'])
  expect(w.saved[key ?? '']).toBe('2026-01-02')
  await $.session.start(START)
  expect(w.toasts).toHaveLength(1)
})

test('the readings and drawings themselves', async () => {
  expect(boardAfter([{ label: 'a', status: 'in_progress' }, { label: 'b', status: 'pending' }], 'mcp__ccd_turn__update_plan', { advance: true }).map(c => c.status)).toEqual(['completed', 'in_progress'])
  expect(compare('x', '', 'new line').after).toEqual(['new line'])
  expect(trailLine(touchedBy(NOTHING, 'ls -la && echo http://localhost:3000'))).toBe('')
  const d = drawingOf({ title: 't', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }] })
  expect(d === null ? 0 : Math.max(...levelsOf(d).values())).toBeLessThan(2)
  expect(drawingOf({ title: 't', nodes: [] })).toBeNull()
  const picture = d === null ? '' : drawingSvg(d).source

  for (const svg of [picture, petSvg('asleep', true), petSvg('happy', false), petSvg('sad', true)]) {
    expect(svg).not.toMatch(/="[^"<>]*"[A-Za-z]/)
  }
})
