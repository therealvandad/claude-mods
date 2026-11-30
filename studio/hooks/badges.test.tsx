import { expect, mock, test } from 'claude-code/testing'

import { badgesOf, dayNumber, gained, levelOf, levelStart, NOTHING_YET, record, runNow, savedOf, trophySvg, wallSvg, xpOf } from './badges'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: false, maxRows: 40, bodyColumns: 80 } } as any
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-trophies', surface: 'desktop', props: { title: 'Badges', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
// midday, so that no test depends on the time zone it runs in for the night and early badges
const NOON = new Date(2026, 5, 15, 12, 0, 0).getTime()

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, opened: [] as string[], toasts: [] as string[] }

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
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.toast', (_: unknown, e: { text: string }) => {
    w.toasts.push(e.text)

    return { value: undefined }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_: unknown, e: { command?: string }) => (e.command?.includes('fail') === true ? { result: {}, isError: true, text: 'no' } : { result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const finish = async ($: any, commands: string[] = []) => {
  await $.turn.start({ text: 'go', turnId: 't' })

  for (const command of commands) {
    await $.tool.call({ tool: 'Bash', tool_use_id: 'x', command } as any)
  }
  await $.turn.complete({ answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any)
}

const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')

test('each level needs a hundred more than the one before', async () => {
  expect([levelStart(1), levelStart(2), levelStart(3), levelStart(4), levelStart(5)]).toEqual([0, 100, 300, 600, 1000])
  expect(levelOf(0)).toBe(1)
  expect(levelOf(99)).toBe(1)
  expect(levelOf(100)).toBe(2)
  expect(levelOf(720)).toBe(4)
  expect(xpOf(72, { ...NOTHING_YET, bonus: 2 })).toBe(730)
})

test('a streak grows day by day, breaks after a gap and keeps its best', async () => {
  const at = (day: number, extra: Partial<{ hour: number; isPassed: boolean; isSlain: boolean }> = {}) => ({ day, hour: 12, isPassed: false, isSlain: false, ...extra })
  let s = record(NOTHING_YET, at(100))
  s = record(s, at(100))
  expect(s.run).toBe(1)
  s = record(record(s, at(101)), at(102))
  expect(s.run).toBe(3)
  expect(runNow(s, 103)).toBe(3)
  expect(runNow(s, 104)).toBe(0)
  s = record(s, at(110))
  expect([s.run, s.best]).toEqual([1, 3])
  // a time zone moved the day back
  expect(record(s, at(109)).run).toBe(1)
  expect(record(s, at(109)).lastDay).toBe(110)
  expect(record(s, at(111, { hour: 2 })).night).toBe(true)
  expect(record(s, at(111, { hour: 6 })).early).toBe(true)
  expect(record(s, at(111, { hour: 8 })).early).toBe(false)
  expect(dayNumber(new Date(2026, 5, 16, 1).getTime()) - dayNumber(new Date(2026, 5, 15, 23).getTime())).toBe(1)
  expect(savedOf({ run: 'x', bonus: -3, night: 1 })).toEqual(NOTHING_YET)
})

test('new badges and levels are told once, and the drawings hold', async () => {
  const before = { tasks: 9, saved: { ...NOTHING_YET, run: 1, best: 1, lastDay: 5 } }
  const after = { tasks: 10, saved: before.saved }
  expect(gained(before, after)).toBe('Level 2 reached. Badge earned: Ten done. Type /trophies to see them.')
  expect(gained(after, after)).toBeNull()
  expect(badgesOf(72, NOTHING_YET).find(b => b.id === 'century')?.note).toBe('72 of 100')

  const moving = wallSvg(72, { ...NOTHING_YET, run: 5, best: 9, lastDay: 20 }, 20, true)
  expect(moving.source).toContain('Level 4')
  expect(moving.source).toContain('longest streak')
  expect(moving.source).toContain('<animate')
  expect(wallSvg(0, NOTHING_YET, 20, false).source).not.toContain('<animate')
  expect(trophySvg(480, true).source).toContain('<animate')
  expect(trophySvg(480, false).source).not.toContain('<animate')
})

test('finishing tasks counts, a red test turned green is a bug slain, and the wall opens', async ($, on) => {
  mock.clock(on, { now: NOON })
  const w = world(on)
  await $.session.start(START)
  await finish($, ['npm test -- fail', 'npm test'])

  const kept = savedOf(w.saved.badges)
  expect(w.saved.creatureTasks).toBe(1)
  expect(kept).toEqual({ ...NOTHING_YET, bonus: 1, run: 1, best: 1, lastDay: dayNumber(NOON), slayer: true, extra: 15 })
  expect(w.toasts.join(' ')).toContain('Badges earned: First task, Bug slayer.')

  await $.command.run({ command: 'trophies', args: '' } as any)
  expect(w.opened).toEqual(['studio-trophies'])
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'trophy-tab-badges' })
  expect(await pictures(ui)).toContain('Bug slayer')
  expect(await pictures(ui)).not.toContain('tasks finished')
  await ui.unmount()
})

test('the 100th task brings its card, once', async ($, on) => {
  mock.clock(on, { now: NOON })
  const w = world(on, { creatureTasks: 99 })
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'century' })).toBeUndefined()

  await finish($)
  expect(await ui.find({ key: 'century' })).toBeDefined()
  expect(await pictures(ui)).toContain('tasks finished')
  expect(savedOf(w.saved.badges).century).toBe(true)

  await ui.press({ key: 'century-close' })
  expect(await ui.find({ key: 'century' })).toBeUndefined()
  await finish($)
  expect(await ui.find({ key: 'century' })).toBeUndefined()
  await ui.unmount()
})

test('with badges switched off nothing is announced, and the card waits', async ($, on) => {
  mock.clock(on, { now: NOON })
  const w = world(on, { creatureTasks: 99, off: ['badges'] })
  await $.session.start(START)
  await finish($)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'century' })).toBeUndefined()
  expect(savedOf(w.saved.badges).century).toBe(false)
  expect(w.toasts.join(' ')).not.toContain('/trophies')
  await ui.unmount()
})
