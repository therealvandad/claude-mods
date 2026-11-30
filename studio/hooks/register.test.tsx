import { expect, mock, test } from 'claude-code/testing'

import { branchOf, dayOf, keyOf, addBuilding, gardenSvg, keptCommand, linksIn, boardAfter, chartOf, chartSvg, citySvg, compare, drawingOf, drawingSvg, failingTests, levelsOf, petSvg, touchedBy, trailLine, warningsIn, NOTHING } from './pure'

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
    failText: 'x',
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

    return w.fails ? { isError: true, result: 'x', text: w.failText } : { result: {}, text: 'ok' }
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
  expect(w.tools).toEqual(['whiteboard', 'chart', 'todos'])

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

test('a warning in a reply is boxed above it; an ordinary reply is untouched', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(reply('Done. Careful: this will permanently delete the old table.'))
  expect(await words(ui)).toContain('⚠ Careful: this will permanently delete the old table.')
  await ui.unmount()
  const plain = await $.ui.mount(reply('All good.'))
  expect(await words(plain)).toBe('app row')
  await plain.unmount()
})

test('failing tests become a checklist that a passing run ticks off, and the city grows', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  w.next = { 'a.ts': 'x' }
  w.files = { 'a.ts': '' }
  await $.session.start(START)
  await turn($)
  w.fails = true
  w.failText = '  ✗ adds numbers [3ms]\n  ✗ saves the file'
  await $.tool.call({ tool: 'Bash', tool_use_id: 't1', command: 'npm test' } as any)
  await run($, 'failing')
  const list = await $.ui.mount(pane('studio'))
  expect(await words(list)).toContain('0 of 2 fixed')
  await list.press({ key: 'fix-1' })
  expect(w.filled).toEqual(['Fix this failing test and run it again: saves the file'])
  w.fails = false
  await $.tool.call({ tool: 'Edit', tool_use_id: 'e', file_path: '/work/demo/a.ts', old_string: '', new_string: 'x' } as any)
  await $.tool.call({ tool: 'Bash', tool_use_id: 't2', command: 'npm test' } as any)
  await $.turn.complete(done('Fixed.'))
  expect(await words(list)).toContain('2 of 2 fixed')
  await list.unmount()

  expect(Object.keys(w.saved).some(k => k.startsWith('city:'))).toBe(true)
  await run($, 'city')
  const ui = await $.ui.mount(pane('studio'))
  expect(await words(ui)).toContain('1 building: 1 with passing tests, 0 on fire')
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain('Code city')
  await ui.unmount()
})

test('Claude can show a chart, and bad numbers draw nothing', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const out = await $.tool.call({ tool: 'mcp__studio__chart', title: 'Sales', labels: ['a', 'b'], values: [3, 7] } as any)
  expect(String((out as any).result)).toContain('2 values')
  expect(w.opened).toEqual(['studio-chart'])
  const ui = await $.ui.mount(pane('studio-chart'))
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain('Sales')
  await ui.unmount()
  const bad = await $.tool.call({ tool: 'mcp__studio__chart', title: 'x', labels: ['a'], values: [-1] } as any)
  expect(String((bad as any).result)).toContain('Nothing was drawn')
})

test('the focus timer offers a break and then ends', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.command.run({ command: 'pomodoro', args: '2' } as any)
  const band = await $.ui.mount(BAND)
  expect(await words(band)).toContain('Focus: 2 min left')
  await clock.advance(60_000)
  expect(await words(band)).toContain('Focus: 1 min left')
  await clock.advance(60_000)
  expect(await words(band)).toContain('Break: 5 min left')
  await clock.advance(5 * 60_000)
  expect(await words(band)).not.toContain('min left')
  expect(w.toasts.slice(1)).toEqual(['Time for a 5 minute break.', 'Break over. Back to it when you are ready.'])
  await band.unmount()
})

test('the new readings and pictures', async () => {
  expect(failingTests('  ✗ adds numbers [3ms]\n(fail) saves the file\nFAILED tests/a.py::test_x - boom\n--- FAIL: TestY (0.0s)\nok')).toEqual(['adds numbers', 'saves the file', 'tests/a.py::test_x', 'TestY'])
  expect(warningsIn('```\nwarning: in code\n```\nNothing here.')).toEqual([])
  expect(chartOf({ labels: [], values: [] })).toBeNull()
  const c = chartOf({ title: '<t>', kind: 'line', labels: ['a', 'b'], values: [0, 0] })
  const pictures = [c === null ? '' : chartSvg(c).source, citySvg(addBuilding(addBuilding([], 3, 'failed'), 20, 'none'), true).source]

  expect(pictures[0]).toContain('&lt;t&gt;')
  for (const svg of pictures) {
    expect(svg).not.toMatch(/="[^"<>]*"[A-Za-z]/)
    expect(svg).not.toContain('NaN')
  }
})

test('links and working commands are collected, private ones are not', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'a', command: 'npm run build' } as any)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b', command: 'export API_KEY=abc' } as any)
  await $.turn.complete(done('See https://example.com/docs. And https://x.test/?token=1'))
  await run($, 'ran')
  const ui = await $.ui.mount(pane('studio'))
  await ui.press({ key: 'kept-0' })
  await ui.press({ key: 'tab-links' })
  await ui.press({ key: 'kept-0' })

  expect(w.filled).toEqual(['Run `npm run build` and tell me the result.', 'https://example.com/docs'])
  expect(await ui.find({ type: 'Button', key: 'kept-1' })).toBeUndefined()
  await ui.unmount()
})

test('the to-do list is shared by you and Claude', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.command.run({ command: 'mytodo', args: 'buy a domain' } as any)
  const listed = await $.tool.call({ tool: 'mcp__studio__todos', action: 'add', text: 'write tests' } as any)
  expect(String((listed as any).result)).toBe('1. [open] buy a domain\n2. [open] write tests')
  const after = await $.tool.call({ tool: 'mcp__studio__todos', action: 'done', id: 1 } as any)
  expect(String((after as any).result)).toContain('1. [done] buy a domain')
  await $.command.run({ command: 'mytodo', args: '' } as any)
  const ui = await $.ui.mount(pane('studio'))
  expect(await words(ui)).toContain('✓ buy a domain')
  await ui.press({ key: 'remove-1' })
  expect(await words(ui)).not.toContain('buy a domain')
  expect(Object.keys(w.saved).some(k => k.startsWith('todos:'))).toBe(true)
  await ui.unmount()
})

test('the stretch reminder is off until switched on; the garden counts finished tasks', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const before = w.toasts.length
  await clock.advance(46 * 60_000)
  expect(w.toasts.length).toBe(before)
  await $.command.run({ command: 'breaks', args: '' } as any)
  await clock.advance(46 * 60_000)
  expect(w.toasts.slice(before)).toEqual(['Time to stretch and drink some water.'])
  await $.command.run({ command: 'breaks', args: '' } as any)
  await clock.advance(46 * 60_000)
  expect(w.toasts.slice(before)).toHaveLength(1)

  await $.turn.complete(done('one'))
  await $.turn.complete(done('two'))
  await run($, 'garden')
  const ui = await $.ui.mount(pane('studio'))
  expect(await words(ui)).toContain('2 finished tasks in this project')
  await ui.unmount()
  expect(gardenSvg(99, true).source.match(/<g class="s/g)).toHaveLength(40)
  expect(gardenSvg(3, false).source).not.toMatch(/="[^"<>]*"[A-Za-z]/)
  expect(linksIn('go to https://a.dev/x).')).toEqual(['https://a.dev/x'])
  expect(keptCommand('curl -H "Authorization: x" y')).toBe('')
})

test('a quick follow-up keeps the creature awake, and subagents leave mood and board alone', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await turn($)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'a', command: 'npm test' } as any)
  await $.turn.complete(done('ok'))
  // the next message comes before the 12-second nap
  await clock.advance(5_000)
  await turn($)
  await clock.advance(10_000)
  expect(await words(ui)).toContain('Pip is watching')

  await $.tool.call({ tool: 'TodoWrite', tool_use_id: 'b', todos: [{ content: 'Main step', status: 'in_progress' }] } as any)
  await $.tool.call({ tool: 'TodoWrite', tool_use_id: 'c', agentId: 'sub', todos: [{ content: 'Sub step', status: 'pending' }] } as any)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'd', agentId: 'sub', command: 'npm test' } as any)
  expect(await words(ui)).toContain('Pip is watching')
  await run($, 'board')
  const board = await $.ui.mount(pane('studio'))
  expect(await words(board)).toContain('Main step')
  expect(await words(board)).not.toContain('Sub step')
  await board.unmount()
  await ui.unmount()
})

test('switched-off parts stop counting and say so', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { off: ['garden'] })
  await $.session.start(START)
  await $.turn.complete(done('one'))
  expect(Object.keys(w.saved).some(k => k.startsWith('flowers:'))).toBe(false)
  expect(w.saved.creatureTasks).toBe(1)
  await run($, 'garden')
  const ui = await $.ui.mount(pane('studio'))
  expect(await words(ui)).toContain('switched off')
  await ui.unmount()
})

test('dates are local, broken stored cities are cleaned, and a dotted branch is named whole', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 0, 2, 23, 30).getTime() })
  const w = world(on, { [`city:${keyOf('/work/demo')}`]: [{ floors: 'x' }, null, { floors: 3, state: 'odd' }] })
  await $.session.start(START)
  expect(w.saved[`briefed:${keyOf('/work/demo')}`]).toBe('2026-01-02')
  expect(dayOf(new Date(2026, 0, 2, 0, 10).getTime())).toBe('2026-01-02')
  expect(branchOf('## release/1.2...origin/release/1.2 [ahead 1]')).toBe('release/1.2')
  expect(branchOf('## No commits yet on main')).toBe('main')
  expect(branchOf('## main')).toBe('main')
  await run($, 'city')
  const ui = await $.ui.mount(pane('studio'))
  const svg = (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('')
  expect(svg).not.toContain('NaN')
  await ui.unmount()
  expect(chartOf({ title: 'a\u0001b', labels: ['x'], values: [1] })?.title).toBe('a b')
})
