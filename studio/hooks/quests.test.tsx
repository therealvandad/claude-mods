import { expect, mock, test } from 'claude-code/testing'

import { dayNumber, NOTHING_YET, savedOf, xpOf } from './badges'
import { advance, challengeOf, isCommitCommand, isDocsPath, NO_QUESTS, profileSvg, questsOf, questsSvg, recordsSvg, rolled, spanOf, titleOf, weekOf } from './quests'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-trophies', surface: 'desktop', props: { title: 'Trophies', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
const NOON = new Date(2026, 5, 15, 12, 0, 0).getTime()

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, toasts: [] as string[] }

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
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', (_: unknown, e: { text: string }) => {
    w.toasts.push(e.text)

    return { value: undefined }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')
const turn = (day: number, extra: Partial<{ isPassed: boolean; isCommit: boolean; isDocs: boolean; ms: number; files: number }> = {}) => ({ day, isPassed: false, isCommit: false, isDocs: false, ms: 1000, files: 0, ...extra })

test('commits and docs are told apart from commands that only look like them', async () => {
  for (const command of ['git commit -m "x"', 'TZ=UTC git commit -q', 'cd a && git -C /x commit -am y', 'git add . ; git -c user.name="a b" commit']) {
    expect(isCommitCommand(command)).toBe(true)
  }

  for (const command of ['git commit --dry-run', 'git log --grep commit', 'echo git commit', 'git commit-tree x', 'ls']) {
    expect(isCommitCommand(command)).toBe(false)
  }
  expect(isDocsPath('/work/README.md')).toBe(true)
  expect(isDocsPath('/work/docs/api.html')).toBe(true)
  expect(isDocsPath('/work/a.ts')).toBe(false)
  expect(isDocsPath('/home/x/.claude/projects/p/memory/note.md')).toBe(false)
})

test('quests pay once a day, and yesterday is forgotten', async () => {
  const day = 20_000
  const first = advance(NO_QUESTS, turn(day, { isPassed: true, isCommit: true, ms: 90_000, files: 3 }))
  expect(first.xp).toBe(30)
  expect(first.said).toBe('Quests done: Pass a test run, Make a commit (+30 XP).')
  const again = advance(first.next, turn(day, { isPassed: true }))
  expect([again.xp, again.said, again.next.dayTasks]).toEqual([0, '', 2])
  const tomorrow = rolled(again.next, day + 1)
  expect([tomorrow.tests, tomorrow.commit, tomorrow.dayTasks]).toEqual([false, false, 0])
  // records stay
  expect([tomorrow.bestDay, tomorrow.longestMs, tomorrow.mostFiles]).toEqual([2, 90_000, 3])
  expect(questsOf({ day: 'x', tests: 1, bestDay: -2 })).toEqual(NO_QUESTS)
})

test('the weekly challenge changes by week and pays once', async () => {
  // weeks start on Monday
  const monday = dayNumber(NOON)
  expect(weekOf(monday)).toBe(weekOf(monday + 6))
  expect(weekOf(monday + 7)).toBe(weekOf(monday) + 1)
  expect(weekOf(monday - 1)).toBe(weekOf(monday) - 1)

  // a week whose challenge is working on four days
  let day = monday
  while (weekOf(day) % 3 !== 2) {
    day += 7
  }
  let q = NO_QUESTS
  let paid = 0
  for (const offset of [0, 0, 1, 2, 3, 4]) {
    const step = advance(q, turn(day + offset))
    q = step.next
    paid += step.xp
  }
  expect(challengeOf(q)).toEqual({ label: 'Work on 4 days', goal: 4, done: 4 })
  expect(paid).toBe(100)
  expect(rolled(q, day + 7).weekDays).toBe(0)
})

test('titles, times and the three drawings', async () => {
  expect([titleOf(1), titleOf(4), titleOf(5), titleOf(30)]).toEqual(['Newcomer', 'Tinkerer', 'Builder', 'Legend'])
  expect([spanOf(4000), spanOf(23 * 60_000), spanOf(65 * 60_000)]).toEqual(['4 s', '23 min', '1 h 5 min'])
  expect(xpOf(1, { ...NOTHING_YET, extra: 45 })).toBe(55)

  const pet = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 52" width="66" height="52"></svg>'
  const card = profileSvg({ tasks: 100, today: 5, saved: NOTHING_YET, name: 'A <b>', hat: 'Party hat', pet }, true)
  expect(card.source).toContain('Builder')
  expect(card.source).toContain('Level 5 · A &lt;b&gt; in the party hat')
  expect(card.source).toContain('width="99" height="78"')
  expect(profileSvg({ tasks: 0, today: 5, saved: NOTHING_YET, name: 'Pip', hat: 'No hat', pet }, false).source).not.toContain('<animate')
  expect(questsSvg({ ...NO_QUESTS, day: 5, tests: true }, 5, false).source).toContain('Done')
  expect(questsSvg(NO_QUESTS, 5, false).source).not.toContain('<animate')
  expect(recordsSvg({ ...NO_QUESTS, longestMs: 23 * 60_000 }, NOTHING_YET, false).source).toContain('23 min')
})

test('a task with a passing test, a commit and a docs edit finishes all three quests', async ($, on) => {
  mock.clock(on, { now: NOON })
  const w = world(on)
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  await $.tool.call({ tool: 'Bash', tool_use_id: 'a', command: 'npm test' } as any)
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b', command: 'git commit -m done' } as any)
  await $.tool.call({ tool: 'Write', tool_use_id: 'c', file_path: '/work/demo/README.md', content: 'x' } as any)
  await $.turn.complete({ answer: 'ok', durationMs: 120_000, isAborted: false, turnId: 't', reason: 'answer' } as any)

  const q = questsOf(w.saved.quests)
  expect([q.tests, q.commit, q.docs, q.longestMs, q.mostFiles, q.dayTasks]).toEqual([true, true, true, 120_000, 1, 1])
  expect(savedOf(w.saved.badges).extra).toBe(45)
  expect(w.toasts.join(' ')).toContain('Quests done: Pass a test run, Make a commit, Write some docs (+45 XP).')

  await $.command.run({ command: 'trophies', args: '' } as any)
  const ui = await $.ui.mount(PANE)
  expect(await pictures(ui)).toContain('Newcomer')
  await ui.press({ key: 'trophy-tab-quests' })
  expect(await pictures(ui)).toContain('This week')
  await ui.press({ key: 'trophy-tab-records' })
  expect(await pictures(ui)).toContain('2 min')
  await ui.unmount()
})
