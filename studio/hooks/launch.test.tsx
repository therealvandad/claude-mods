import { expect, mock, test } from 'claude-code/testing'

import { available, ENTRIES, matching, mostUsed } from './launch'

declare function setTimeout(done: (value: unknown) => void, ms: number): unknown

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const GO = { plugin: 'studio', component: 'Pane', requestId: 'studio-go', surface: 'desktop', props: { title: 'Go', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: false, maxRows: 12, bodyColumns: 80 } } as any

const world = (on: (...args: any[]) => unknown, commands: string[], init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, opened: [] as string[], filled: [] as string[] }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('command.list', () => ({ value: commands.map(name => ({ name, description: '' })) }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }))
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const labels = async (ui: any) => (await ui.findAll({ type: 'Button' })).map((b: any) => b.props.label)

test('/go lists only tools that exist, and search narrows them', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, ['board', 'garden', 'bar'])
  await $.session.start(START)
  await $.command.run({ command: 'go', args: '' } as any)
  expect(w.opened).toEqual(['studio-go'])

  const ui = await $.ui.mount(GO)
  const all = await labels(ui)
  expect(all).toContain('Task board')
  expect(all).toContain('Aurora Glass')
  expect(all).not.toContain('Notes')
  await ui.input({ key: 'go-search', text: 'flowers', kind: 'change' } as any)
  expect(await labels(ui)).toEqual(['Task garden'])
  await ui.input({ key: 'go-search', text: 'zzz', kind: 'change' } as any)
  expect(await labels(ui)).toEqual([])
  await ui.unmount()
})

test('what you use rises to the top and is remembered', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, ['board', 'garden'], { uses: { garden: 3 } })
  await $.session.start(START)
  await $.command.run({ command: 'go', args: '' } as any)
  const ui = await $.ui.mount(GO)
  expect((await labels(ui))[0]).toBe('Task garden')
  expect((await ui.find({ type: 'Button', key: 'top-garden' }))?.props.hotkey).toBe('1')
  await ui.press({ key: 'go-board' })
  expect(w.saved.uses).toEqual({ garden: 3, board: 1 })
  await ui.unmount()
})

test('the creature line has a way in', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, ['board'])
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'band-go' })
  expect(w.opened).toEqual(['studio-go'])
  await ui.unmount()
})

test('entries are unique and findable by what they do', async () => {
  expect(new Set(ENTRIES.map(e => e.id)).size).toBe(ENTRIES.length)
  expect(matching(ENTRIES, 'commit message')[0]?.command).toBe('changes')
  expect(matching(ENTRIES, 'theme planet')[0]?.label).toBe('Deep Space')
  expect(available([])).toEqual([])
  expect(mostUsed(ENTRIES, {})).toEqual([])
})

test('pressing an entry runs its command with its arguments', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, ['bar'])
  const ran: string[] = []
  on('command.run', { command: 'bar' }, (_: unknown, e: { args: string }) => {
    ran.push(e.args)

    return { text: 'ok' }
  })
  await $.session.start(START)
  await $.command.run({ command: 'go', args: '' } as any)
  const ui = await $.ui.mount(GO)
  await ui.press({ key: 'go-bar-colors-space' })
  // the call is queued, so give it a moment
  await new Promise(r => setTimeout(r, 200))
  expect(ran).toEqual(['colors space'])
  expect(w.filled).toEqual([])
  await ui.unmount()
})
