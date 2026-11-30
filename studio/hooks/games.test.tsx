import { expect, mock, test } from 'claude-code/testing'

import { buyPlot, enemyLabel, farmOf, farmSvg, growFarm, harvest, newShooter, newTiles, NEW_FARM, RIPE, SECRET, SHOOTER_MS, skyOf, slideLine, slideTiles, stepShooter, steerShip, typed, BOARD, boardOf, bucketOf, choicesOf, diceOf, guessScoreOf, newSnake, NO_GUESSES, rollSvg, rollText, scoreGuess, SNAKE_MS, stepSnake, steer, wheelSvg } from './games'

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

test('2048 slides, merges once per pair, adds a tile and ends when stuck', () => {
  expect(slideLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], gained: 8 })
  expect(slideLine([0, 4, 4, 8])).toEqual({ line: [8, 8, 0, 0], gained: 8 })
  expect(slideLine([2, 0, 0, 2])).toEqual({ line: [4, 0, 0, 0], gained: 4 })
  const start = newTiles()
  expect(start.cells.filter(v => v > 0)).toHaveLength(2)
  const t = { cells: [2, 2, 0, 0, ...Array(12).fill(0)], score: 0, isOver: false, seed: 5 }
  const moved = slideTiles(t, 'left')
  expect(moved.cells[0]).toBe(4)
  expect(moved.score).toBe(4)
  expect(moved.cells.filter(v => v > 0)).toHaveLength(2)
  // a slide that moves nothing changes nothing
  expect(slideTiles({ ...t, cells: [4, ...Array(15).fill(0)] }, 'left').cells[0]).toBe(4)
  const stuck = { cells: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], score: 0, isOver: false, seed: 1 }
  expect(slideTiles(stuck, 'up')).toBe(stuck)
  expect(slideTiles({ ...stuck, isOver: true }, 'return').isOver).toBe(false)
})

test('the shooter moves, fires, hits, loses lives and starts a new wave', () => {
  expect(enemyLabel('npm run build --watch')).toBe('npm run')
  expect(enemyLabel('  ')).toBe('bug')
  let g = newShooter(['pytest -k auth'])
  expect(g.enemies[0]?.label).toBe('pytest -')
  g = steerShip(g, 'left')
  expect([g.ship, g.isStarted]).toEqual([9, true])
  // one enemy straight above the ship: a shot climbs and hits it
  g = { ...g, enemies: [{ x: 9, y: 5, label: 'tsc', width: 2 }, { x: 0, y: 0, label: 'x', width: 1 }] }
  g = steerShip(g, ' ')
  for (let i = 0; i < 12; i += 1) {
    g = stepShooter(g)
  }
  expect(g.score).toBe(10)
  expect(g.enemies.some(e => e.label === 'tsc')).toBe(false)
  // an enemy that lands costs a life
  const landing = stepShooter({ ...g, tick: 8, enemies: [{ x: 0, y: 12, label: 'make', width: 2 }, { x: 5, y: 0, label: 'y', width: 1 }] })
  expect(landing.lives).toBe(g.lives - 1)
  const wave = stepShooter({ ...g, enemies: [] })
  expect([wave.wave, wave.enemies.length > 0]).toEqual([2, true])
  expect(skyOf(newShooter()).flat().filter(c => c.kind === 'ship')).toHaveLength(1)
})

test('the farm grows the least grown plot first, harvests and sells plots', () => {
  let f = growFarm(NEW_FARM, 3)
  expect(f.plots.slice(0, 4)).toEqual([1, 1, 1, 0])
  f = growFarm(f, 6 * RIPE)
  expect(f.plots.every(v => v === RIPE)).toBe(true)
  const done = harvest(f)
  expect([done.crops, done.farm.coins, done.farm.plots.every(v => v === 0)]).toEqual([6, 30, true])
  expect(buyPlot({ ...done.farm, coins: 59 })).toBeNull()
  expect(buyPlot({ ...done.farm, coins: 60 })?.plots).toHaveLength(7)
  expect(farmOf({ plots: [99, -1, 'x'] }).plots).toEqual([RIPE, 0, 0, 0, 0, 0])
  expect(farmSvg(f, false).source).toContain('6 ripe crops ready to harvest')
  expect(farmSvg(f, false).source).not.toContain('<animate')
})

test('the secret code is spotted wherever it is typed, and only once whole', () => {
  let keys: string[] = ['x', 'up']
  let found = false

  for (const k of SECRET) {
    const t = typed(keys, k)
    keys = t.keys
    found = t.isSecret
  }
  expect(found).toBe(true)
  expect(typed(['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b'], 'x').isSecret).toBe(false)
})

test('2048 and the shooter play in their tabs, the farm grows from tool calls, and the code unlocks the pixel creature', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  for (let i = 0; i < 5; i += 1) {
    await $.tool.call({ tool: 'Read', tool_use_id: `r${i}`, file_path: '/a' } as any)
  }
  await $.turn.complete({ answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any)
  expect(farmOf(w.saved.farm).plots.filter(v => v > 0)).toHaveLength(5)

  await run($, 'games')
  const ui: any = await $.ui.mount(GAMES)
  await ui.press({ key: 'games-tab-2048' })
  const tiles = async () => ((await ui.findAll({ type: 'Text', in: 'tiles' })) as any[]).map(n => JSON.stringify(n)).join('')
  expect(await tiles()).toContain('Score 0')
  for (const k of SECRET) {
    await ui.key({ key: k, in: 'tiles' })
  }
  expect(w.saved.secret).toBe(true)
  expect(w.toasts.join(' ')).toContain('You found the secret')
  expect(String(((await $.command.run({ command: 'creature', args: 'pixel' } as any)) as any).text)).toBe('Rainbow pixel it is.')

  await ui.press({ key: 'games-tab-shooter' })
  await ui.key({ key: 'right', in: 'shooter' })
  await ui.advance(SHOOTER_MS * 5)
  const sky = ((await ui.findAll({ type: 'Text', in: 'shooter' })) as any[]).map(n => JSON.stringify(n)).join('')
  expect(sky).toContain('wave 1')
  await ui.press({ key: 'games-tab-farm' })
  expect(await pictures(ui)).toContain('Idle farm')
  expect(await ui.find({ key: 'farm-harvest' })).toBeUndefined()
  await ui.unmount()
})

test('the secret creature and halo stay hidden until found', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on)
  await $.session.start(START)
  expect(String(((await $.command.run({ command: 'creature', args: 'pixel' } as any)) as any).text)).toContain('Choose one of')
})
