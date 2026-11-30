import { expect, mock, test } from 'claude-code/testing'

import { BOARD, boardOf, bucketOf, choicesOf, diceOf, guessScoreOf, newSnake, NO_GUESSES, rollSvg, rollText, scoreGuess, SNAKE_MS, stepSnake, steer, wheelSvg } from './games'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const GAMES = { plugin: 'studio', component: 'Pane', requestId: 'studio-games', surface: 'desktop', props: { title: 'Games', isFocused: true, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: true, maxRows: 40, bodyColumns: 80 } } as any

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, toasts: [] as string[], filled: [] as string[] }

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
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('ui.message', () => ({}))
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const run = ($: any, command: string, args = '') => $.command.run({ command, args } as any).then((r: any) => String(r.text))
const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')

test('snake moves, turns, eats, grows and ends at a wall', () => {
  let g = newSnake()
  expect(stepSnake(g)).toBe(g)
  g = steer(g, 'left')
  // turning back on itself is ignored
  expect(g.next).toEqual([1, 0])
  expect(g.isStarted).toBe(true)
  g = stepSnake(g)
  expect(g.body.at(-1)).toEqual([7, 6])
  expect(g.body).toHaveLength(3)

  // put food right ahead: it is eaten and the snake grows
  g = stepSnake({ ...g, food: [8, 6] })
  expect([g.score, g.body.length]).toEqual([1, 4])
  expect(g.food).not.toEqual([8, 6])

  g = steer(g, 'w')
  while (!g.isOver) {
    g = stepSnake({ ...g, food: [0, BOARD.rows - 1] })
  }
  expect(g.body.at(-1)![1]).toBe(0)
  expect(steer(g, 'x')).toBe(g)
  expect(steer(g, 'return').isOver).toBe(false)
  expect(boardOf(newSnake()).flat().filter(c => c === 'head')).toHaveLength(1)
})

test('wheel, coin, dice and guess rules', () => {
  expect(choicesOf(' tests ,docs,, tests, a\u0001b ')).toEqual(['tests', 'docs', 'ab'])
  expect(diceOf('')).toEqual({ count: 1, sides: 6 })
  expect(diceOf('2d6')).toEqual({ count: 2, sides: 6 })
  expect(diceOf('d20')).toEqual({ count: 1, sides: 20 })
  expect(diceOf('11d6')).toBeNull()
  expect(diceOf('2d1')).toBeNull()
  expect(diceOf('two')).toBeNull()
  expect(rollText({ kind: 'dice', faces: [4, 6], sides: 6 })).toBe('2d6: 4 + 6 = 10')
  expect(rollText({ kind: 'coin', faces: [2], sides: 2 })).toBe('Tails')
  expect([bucketOf(30_000), bucketOf(60_000), bucketOf(300_000), bucketOf(300_001)]).toEqual(['short', 'mid', 'mid', 'long'])
  let s = scoreGuess(NO_GUESSES, 'mid', 90_000)
  expect(s).toEqual({ next: { points: 10, streak: 1, best: 1, played: 1, right: 1 }, isRight: true })
  s = scoreGuess(s.next, 'short', 400_000)
  expect(s.next).toEqual({ points: 10, streak: 0, best: 1, played: 2, right: 1 })
  expect(guessScoreOf({ points: -1, streak: 'x' })).toEqual(NO_GUESSES)

  const moving = wheelSvg(['a', 'b <c>', 'd'], 1, true).source
  expect(moving).toContain('b &lt;c&gt;')
  expect(moving).toContain('fill="freeze"')
  expect(wheelSvg(['a', 'b'], 0, false).source).not.toContain('<animate')
  expect(rollSvg({ kind: 'dice', faces: [1, 6], sides: 6 }, false).source).not.toContain('<animate')
  expect(rollSvg({ kind: 'coin', faces: [1], sides: 2 }, true).source).toContain('Heads')
})

test('snake plays in the panel with keys and its own clock, and the best score is kept', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { snakeBest: 2 })
  await $.session.start(START)
  expect(await run($, 'games')).toContain('Games opened')
  const ui: any = await $.ui.mount(GAMES)
  const said = async () => ((await ui.findAll({ type: 'Text', in: 'snake' })) as any[]).map(n => (n.children ?? []).join('')).join('\n')
  expect(await said()).toContain('Score 0 · best 2')
  expect(await said()).toContain('Click the board')

  await ui.key({ key: 'up', in: 'snake' })
  // straight up from the middle hits the top wall
  await ui.advance(SNAKE_MS * 10)
  expect(await said()).toContain('Game over')
  await ui.key({ key: 'return', in: 'snake' })
  expect(await said()).toContain('Arrow keys or WASD')
  await ui.post({ score: 9 }, { in: 'snake' })
  expect(w.saved.snakeBest).toBe(9)
  await ui.post({ score: 3 }, { in: 'snake' })
  expect(w.saved.snakeBest).toBe(9)
  await ui.unmount()
})

test('/spin, /flip and /roll open their tab and say the result', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { [`todos:${''}`]: undefined })
  await $.session.start(START)
  const won = await run($, 'spin', 'tests, docs, dark mode')
  expect(['The wheel says: tests', 'The wheel says: docs', 'The wheel says: dark mode']).toContain(won)
  const ui = await $.ui.mount(GAMES)
  expect(await pictures(ui)).toContain('dark mode')
  await ui.press({ key: 'wheel-use' })
  expect(w.filled[0]).toMatch(/^Let's work on this next: (tests|docs|dark mode)$/)

  expect(['Heads.', 'Tails.']).toContain(await run($, 'flip'))
  expect(await run($, 'roll', '2d6')).toMatch(/^2d6: \d \+ \d = \d+\.$/)
  expect(await run($, 'roll', '99')).toContain('Roll one to ten dice')
  await ui.press({ key: 'dice-d20' })
  expect(await pictures(ui)).toMatch(/d20: \d+/)
  await ui.press({ key: 'games-tab-guess' })
  await ui.unmount()
})

test('guess the time: buttons for the first 20 seconds, then scored at the end', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const band = await $.ui.mount(BAND)
  await $.turn.start({ text: 'go', turnId: 't' })
  expect(await band.find({ key: 'guess-mid' })).toBeDefined()
  await band.press({ key: 'guess-mid' })
  expect(await band.find({ key: 'guess-mid' })).toBeUndefined()
  await clock.advance(90_000)
  await $.turn.complete({ answer: 'ok', durationMs: 90_000, isAborted: false, turnId: 't', reason: 'answer' } as any)
  expect(w.toasts.join(' ')).toContain('Right: it took 1 to 5 min. +10 points (10), 1 in a row.')
  expect(guessScoreOf(w.saved.guess).points).toBe(10)

  // a task where nobody guessed in time scores nothing
  await $.turn.start({ text: 'go', turnId: 't2' })
  await clock.advance(21_000)
  expect(await band.find({ key: 'guess-short' })).toBeUndefined()
  await $.turn.complete({ answer: 'ok', durationMs: 21_000, isAborted: false, turnId: 't2', reason: 'answer' } as any)
  expect(guessScoreOf(w.saved.guess).played).toBe(1)
  await band.unmount()
})
