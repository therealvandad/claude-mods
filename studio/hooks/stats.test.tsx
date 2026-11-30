import { expect, mock, test } from 'claude-code/testing'

import { addFinish, addTyped, busiestHour, dateOf, emptyStats, favouriteDay, hourName, inYear, moveOnShelf, shelfOf, statsOf, statsSvg, wordsIn, yearSvg } from './stats'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-trophies', surface: 'desktop', props: { title: 'Trophies', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
// a Wednesday afternoon, local time
const AFTERNOON = new Date(2026, 5, 17, 15, 20).getTime()

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown> }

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
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.submit', (_: unknown, e: { text: string }) => ({ text: e.text }))
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')

test('counts by hour and weekday, words, and the best streak of the year', () => {
  let s = emptyStats(2026)
  s = addFinish(s, { year: 2026, hour: 15, weekday: 3, day: 100, run: 2, words: 40 })
  s = addFinish(s, { year: 2026, hour: 15, weekday: 3, day: 101, run: 3, words: 10 })
  s = addFinish(s, { year: 2026, hour: 9, weekday: 4, day: 102, run: 1, words: 0 })
  s = addTyped(s, 2026, wordsIn('fix the `bug` please — now!'))

  expect([s.tasks, busiestHour(s), favouriteDay(s), s.wordsClaude, s.wordsYou]).toEqual([3, 15, 3, 50, 5])
  expect([s.bestRun, s.bestFrom, s.bestTo]).toEqual([3, 99, 101])
  expect(inYear(s, 2027).tasks).toBe(0)
  expect(addFinish(s, { year: 2027, hour: 1, weekday: 0, day: 500, run: 1, words: 0 }).tasks).toBe(1)
  expect([hourName(0), hourName(9), hourName(12), hourName(15)]).toEqual(['midnight', '9 am', 'noon', '3 pm'])
  expect(busiestHour(emptyStats(2026))).toBeNull()
  expect(statsOf({ hours: [1, 'x', -2], year: 'no' }).hours.slice(0, 3)).toEqual([1, 0, 0])
  expect(dateOf(Math.floor(Date.UTC(2026, 2, 3) / 86_400_000))).toBe('3 March')
})

test('the shelf keeps five earned badges and moves them', () => {
  expect(shelfOf(['first', 'x', 'first', 'ten', 7], ['first', 'ten'])).toEqual(['first', 'ten'])
  let list = ['a', 'b', 'c']
  list = moveOnShelf(list, 'c', 'left')
  expect(list).toEqual(['a', 'c', 'b'])
  expect(moveOnShelf(list, 'a', 'left')).toEqual(['a', 'c', 'b'])
  expect(moveOnShelf(list, 'c', 'off')).toEqual(['a', 'b'])
  expect(moveOnShelf(['a', 'b', 'c', 'd', 'e'], 'f', 'put')).toHaveLength(5)
})

test('the drawings hold and stay still without movement', () => {
  const s = addFinish(emptyStats(2026), { year: 2026, hour: 15, weekday: 3, day: 100, run: 4, words: 1234 })
  expect(statsSvg(s, true).source).toContain('Busiest hour: 3 pm')
  expect(statsSvg(s, true).source).toContain('1,234')
  expect(statsSvg(s, false).source).not.toContain('<animate')

  for (let slide = 0; slide < 5; slide += 1) {
    expect(yearSvg(s, slide, false).source).not.toMatch(/NaN|undefined|<animate/)
  }
  expect(yearSvg(s, 1, true).source).toContain('days in a row')
  expect(yearSvg(s, -1, false).source).toContain('Words written')
})

test('typing and finishing tasks count, and the tabs, slides and shelf work', async ($, on) => {
  mock.clock(on, { now: AFTERNOON })
  const w = world(on, { creatureTasks: 9 })
  await $.session.start(START)
  await $.prompt.submit({ text: 'make the garden bigger please' } as any)
  await $.turn.start({ text: 'go', turnId: 't' })
  await $.turn.complete({ answer: 'Done: the garden has more room now.', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any)

  const kept = statsOf(w.saved.stats)
  expect([kept.tasks, kept.wordsYou, kept.wordsClaude, busiestHour(kept), favouriteDay(kept)]).toEqual([1, 5, 7, 15, 3])

  await $.command.run({ command: 'trophies', args: '' } as any)
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'trophy-tab-stats' })
  expect(await pictures(ui)).toContain('Busiest hour: 3 pm')
  await ui.press({ key: 'trophy-tab-year' })
  expect(await pictures(ui)).toContain('Tasks you finished')
  await ui.press({ key: 'year-next' })
  expect(await pictures(ui)).toContain('Your longest streak')
  await ui.press({ key: 'year-back' })
  await ui.press({ key: 'year-back' })
  expect(await pictures(ui)).toContain('Words written')

  // ten tasks earned First task and Ten done
  await ui.press({ key: 'trophy-tab-badges' })
  await ui.press({ key: 'shelf-put-ten' })
  await ui.press({ key: 'shelf-put-first' })
  await ui.press({ key: 'shelf-left-first' })
  expect(w.saved.shelf).toEqual(['first', 'ten'])
  expect(await ui.find({ key: 'shelf-put-fifty' })).toBeUndefined()
  await ui.press({ key: 'trophy-tab-profile' })
  expect(await pictures(ui)).toContain('stroke-dasharray="4 4"')
  await ui.unmount()
})
