import { expect, mock, test } from 'claude-code/testing'

import { isBuildCommand, isTestCommand, stepsDone } from './pure'
import { gainOf, hoursName, hoursOf, isQuietAt, nextOf, rangeOf } from './sounds'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const

const world = (on: (...args: any[]) => unknown, saved: Record<string, unknown> = {}) => {
  const w = { saved, played: [] as string[], fails: false }
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('env.get', () => ({ value: '/home/someone' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('fs.exists', () => ({ value: false }))
  on('audio.play', (_: unknown, e: any) => {
    w.played.push(JSON.stringify(e))

    return { value: undefined }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('tool.call', () => (w.fails ? { isError: true, result: 'x', text: 'x' } : { result: {}, text: 'ok' }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.notice', () => ({ value: undefined }))

  return w
}

const bash = ($: any, command: string) => $.tool.call({ tool: 'Bash', tool_use_id: 'b', command } as any)
const files = (played: string[]) => played.map(x => /sounds\/(\w+)\.wav/.exec(x)?.[1] ?? x)

test('quiet hours run over midnight, and builds are told from other commands', async () => {
  expect(isQuietAt('22-8', 23)).toBe(true)
  expect(isQuietAt('22-8', 3)).toBe(true)
  expect(isQuietAt('22-8', 8)).toBe(false)
  expect(isQuietAt('0-9', 0)).toBe(true)
  expect(isQuietAt('off', 3)).toBe(false)
  expect(rangeOf('25-3')).toBeNull()
  expect(hoursOf('7-7')).toBe('off')
  expect(hoursName('22-8')).toBe('22:00 to 8:00')
  expect(nextOf(['a', 'b'], 'b')).toBe('a')
  expect(gainOf('low')).toBeLessThan(gainOf('loud'))
  expect(isBuildCommand('cd app && npm run build')).toBe(true)
  expect(isBuildCommand('tsc -p .')).toBe(true)
  expect(isBuildCommand('grep build notes.txt')).toBe(false)
  expect(isTestCommand('npm test')).toBe(true)
})

test('a failed test or build sounds once a turn, and passing tests play a tune', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  w.fails = true
  await bash($, 'grep nothing file')
  expect(w.played).toEqual([])
  await bash($, 'npm test')
  await bash($, 'npm run build')
  expect(files(w.played)).toEqual(['error'])
  w.fails = false
  await bash($, 'npm test')
  await bash($, 'npm test')
  expect(files(w.played)).toEqual(['error', 'tests'])
  await $.turn.start({ text: 'go', turnId: 't2' })
  await bash($, 'npm test')
  expect(files(w.played)).toEqual(['error', 'tests', 'tests'])
})

test('quiet hours hold sounds back, but not the ones asked for', async ($, on) => {
  const now = new Date(2026, 0, 1, 23, 30).getTime()
  mock.clock(on, { now })
  const w = world(on, { soundHours: '22-8', soundVolume: 'low' })
  await $.session.start(START)
  await bash($, 'npm test')
  expect(w.played).toEqual([])
  await $.command.run({ command: 'helpers', args: 'sounds' } as any)
  expect(files(w.played)[0]).toBe('done')
  expect(w.played[0]).toContain('0.3')
})

test('volume and quiet hours can be typed', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const say = async (args: string) => ((await $.command.run({ command: 'helpers', args } as any)) as any).text as string

  expect(await say('volume loud')).toBe('Volume: loud.')
  expect(await say('volume 11')).toContain('low, medium')
  expect(await say('quiet 23-7')).toBe('Quiet hours: 23:00 to 7:00.')
  expect(await say('quiet noon')).toContain('22-8')
  expect(w.saved.soundVolume).toBe('loud')
  expect(w.saved.soundHours).toBe('23-7')
  expect(await say('quiet off')).toBe('Quiet hours: Off.')
})

test('steps finished are counted from either kind of task list', () => {
  expect(stepsDone('mcp__ccd_turn__update_plan', { advance: true }, 0)).toEqual({ finished: 1, doneNow: 1 })
  expect(stepsDone('mcp__ccd_turn__update_plan', { done: [2, 3], start: 4 }, 1)).toEqual({ finished: 2, doneNow: 3 })
  expect(stepsDone('mcp__ccd_turn__update_plan', { items: [{ status: 'completed' }, { status: 'in_progress' }] }, 0)).toEqual({ finished: 1, doneNow: 1 })
  expect(stepsDone('TodoWrite', { todos: [{ status: 'completed' }, { status: 'completed' }] }, 1)).toEqual({ finished: 1, doneNow: 2 })
  expect(stepsDone('Read', { file_path: 'a' }, 3)).toEqual({ finished: 0, doneNow: 3 })
})

test('each finished step ticks a note higher, and a push whooshes once', async ($, on) => {
  mock.clock(on, { now: Date.UTC(2026, 0, 1, 12) })
  const w = world(on, { soundHours: 'off' })
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' } as any)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', tool_use_id: 'p', items: [{ content: 'a', status: 'in_progress' }, { content: 'b', status: 'pending' }] } as any)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', tool_use_id: 'p', advance: true } as any)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', tool_use_id: 'p', advance: true } as any)
  await bash($, 'git push origin main')
  await bash($, 'git push origin main')
  // a subagent's steps make no sound
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', tool_use_id: 'p', advance: true, agentId: 'helper' } as any)
  expect(files(w.played)).toEqual(['tick1', 'tick2', 'whoosh'])
})

test('ticks and the whoosh can be switched off', async ($, on) => {
  mock.clock(on, { now: Date.UTC(2026, 0, 1, 12) })
  const w = world(on, { soundHours: 'off', off: ['ticks', 'whoosh'] })
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' } as any)
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', tool_use_id: 'p', advance: true } as any)
  await bash($, 'git push')
  expect(files(w.played)).toEqual([])
})
