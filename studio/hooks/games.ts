// The waiting games: Snake's rules, the spin wheel, coin and dice, and guess-the-time. No engine calls.

import { esc, fit, INK, PANEL_WIDTH, svg, text } from './design'
import type { Picture } from './look'

// ------------------------------------------------------------------ snake

export type Cell = readonly [number, number]
export type Snake = { body: Cell[]; dir: Cell; next: Cell; food: Cell; score: number; isOver: boolean; isStarted: boolean; seed: number }

export const BOARD = { cols: 18, rows: 12 } as const
export const SNAKE_MS = 140

// a small repeatable random number, so a game can be replayed in a test
const nextSeed = (seed: number) => (Math.imul(seed, 1103515245) + 12345) >>> 0

const placeFood = (body: readonly Cell[], seed: number): { food: Cell; seed: number } => {
  let s = seed

  for (let tries = 0; tries < 400; tries += 1) {
    s = nextSeed(s)
    const cell: Cell = [s % BOARD.cols, (s >>> 8) % BOARD.rows]

    if (!body.some(b => b[0] === cell[0] && b[1] === cell[1])) {
      return { food: cell, seed: s }
    }
  }

  return { food: [0, 0], seed: s }
}

export const newSnake = (seed = 7): Snake => {
  const body: Cell[] = [[4, 6], [5, 6], [6, 6]]
  const placed = placeFood(body, seed)

  return { body, dir: [1, 0], next: [1, 0], food: placed.food, score: 0, isOver: false, isStarted: false, seed: placed.seed }
}

const KEYS: Record<string, Cell> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }

/** A key turns the snake, starts it, or starts a new game once one is over; turning back on itself is ignored. */
export const steer = (g: Snake, key: string): Snake => {
  if (g.isOver) {
    return key === 'return' || key === ' ' || key === 'space' ? { ...newSnake(g.seed), isStarted: true } : g
  }
  const want = KEYS[key.toLowerCase()]

  if (want === undefined) {
    return g
  }
  const isBack = want[0] === -g.dir[0] && want[1] === -g.dir[1]

  return { ...g, next: isBack ? g.next : want, isStarted: true }
}

/** One move: the head goes on, eats, grows, or hits a wall or itself. */
export const stepSnake = (g: Snake): Snake => {
  if (!g.isStarted || g.isOver) {
    return g
  }
  const head = g.body[g.body.length - 1]!
  const to: Cell = [head[0] + g.next[0], head[1] + g.next[1]]
  const isEating = to[0] === g.food[0] && to[1] === g.food[1]
  // the tail moves away this step unless the snake grows
  const rest = isEating ? g.body : g.body.slice(1)
  const isHit = to[0] < 0 || to[1] < 0 || to[0] >= BOARD.cols || to[1] >= BOARD.rows || rest.some(b => b[0] === to[0] && b[1] === to[1])

  if (isHit) {
    return { ...g, dir: g.next, isOver: true }
  }
  const body = [...rest, to]

  if (!isEating) {
    return { ...g, body, dir: g.next }
  }
  const placed = placeFood(body, g.seed)

  return { ...g, body, dir: g.next, food: placed.food, seed: placed.seed, score: g.score + 1 }
}

/** What each cell of the board shows. */
export const boardOf = (g: Snake): ('empty' | 'body' | 'head' | 'food')[][] =>
  Array.from({ length: BOARD.rows }, (_, y) =>
    Array.from({ length: BOARD.cols }, (_, x) => {
      const at = g.body.findIndex(b => b[0] === x && b[1] === y)

      return at === g.body.length - 1 ? 'head' : at >= 0 ? 'body' : g.food[0] === x && g.food[1] === y ? 'food' : 'empty'
    }),
  )

// ------------------------------------------------------------------ spin wheel

export const DEFAULT_CHOICES = ['Write tests', 'Fix a bug', 'Tidy up the code', 'Write docs', 'Something new', 'Take a break'] as const

/** Choices from a comma list: trimmed, short, no repeats, two to twelve. */
export const choicesOf = (said: string): string[] =>
  said
    .split(/[,\n]/)
    .map(x => x.replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40))
    .filter((x, i, all) => x !== '' && all.indexOf(x) === i)
    .slice(0, 12)

const SLICES = [INK.blue, INK.teal, INK.violet, INK.pink, INK.gold, INK.coral]

/** The wheel, turning several times and stopping with the chosen slice under the pointer at the top. */
export const wheelSvg = (choices: readonly string[], picked: number, isMoving: boolean): Picture => {
  const width = PANEL_WIDTH
  const height = 330
  const cx = width / 2
  const cy = 160
  const r = 120
  const n = Math.max(1, choices.length)
  const slice = 360 / n
  const point = (deg: number, radius: number) => {
    const a = ((deg - 90) * Math.PI) / 180

    return `${(cx + Math.cos(a) * radius).toFixed(1)} ${(cy + Math.sin(a) * radius).toFixed(1)}`
  }
  const slices = choices
    .map((c, i) => {
      const from = i * slice
      const to = from + slice
      const large = slice > 180 ? 1 : 0
      const path = n === 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SLICES[0]}"/>` : `<path d="M${cx} ${cy}L${point(from, r)}A${r} ${r} 0 ${large} 1 ${point(to, r)}Z" fill="${SLICES[i % SLICES.length]}" stroke="${INK.ground}" stroke-width="2"/>`
      const mid = from + slice / 2
      const label = `<text x="${cx}" y="${cy - r + 26}" font-size="${n > 8 ? 10 : 12}" fill="${INK.ground}" font-family="-apple-system, Segoe UI, sans-serif" font-weight="700" text-anchor="middle" transform="rotate(${mid.toFixed(1)} ${cx} ${cy})">${esc(fit(c, n > 8 ? 10 : 14))}</text>`

      return path + label
    })
    .join('')
  // the chosen slice's middle ends at the top, after four whole turns
  const end = 360 * 4 + (360 - (picked + 0.5) * slice)
  const turn = isMoving
    ? `<animateTransform attributeName="transform" type="rotate" values="0 ${cx} ${cy};${end.toFixed(1)} ${cx} ${cy}" dur="2.6s" calcMode="spline" keyTimes="0;1" keySplines="0.1 0.7 0.2 1" fill="freeze"/>`
    : ''
  const still = isMoving ? '' : ` transform="rotate(${(end % 360).toFixed(1)} ${cx} ${cy})"`
  const winner = choices[picked] ?? ''

  return {
    width,
    height,
    source: svg(width, height, [
      `<rect width="${width}" height="${height}" rx="16" fill="${INK.ground}"/>`,
      `<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="${INK.card}"/>`,
      `<g${still}>${turn}${slices}</g>`,
      `<circle cx="${cx}" cy="${cy}" r="16" fill="${INK.ground}" stroke="${INK.gold}" stroke-width="3"/>`,
      `<path d="M${cx - 12} ${cy - r - 18}h24l-12 22z" fill="${INK.gold}"/>`,
      `<g${isMoving ? ' opacity="0"' : ''}>${isMoving ? '<animate attributeName="opacity" values="0;1" dur="0.3s" begin="2.6s" fill="freeze"/>' : ''}${text(cx, height - 22, 18, INK.gold, esc(fit(winner, 34)), 'text-anchor="middle" font-weight="800"')}</g>`,
    ]),
  }
}

// ------------------------------------------------------------------ coin and dice

export type Roll = { kind: 'coin' | 'dice'; faces: number[]; sides: number }

/** "2d6", "d20", "3" or nothing: how many dice and how many sides, within bounds. */
export const diceOf = (said: string): { count: number; sides: number } | null => {
  const m = /^\s*(\d{0,2})\s*(?:d\s*(\d{1,3}))?\s*$/i.exec(said)

  if (m === null) {
    return null
  }
  const count = m[1] === '' ? 1 : Number(m[1])
  const sides = m[2] === undefined ? 6 : Number(m[2])

  return count >= 1 && count <= 10 && sides >= 2 && sides <= 100 ? { count, sides } : null
}

export const rollText = (r: Roll): string =>
  r.kind === 'coin'
    ? r.faces[0] === 1 ? 'Heads' : 'Tails'
    : r.faces.length === 1
      ? `d${r.sides}: ${r.faces[0]}`
      : r.faces.length > 4
        ? `${r.faces.length}d${r.sides}: total ${r.faces.reduce((a, b) => a + b, 0)}`
        : `${r.faces.length}d${r.sides}: ${r.faces.join(' + ')} = ${r.faces.reduce((a, b) => a + b, 0)}`

const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
}

/** The coin spinning to its face, or the dice tumbling to theirs. */
export const rollSvg = (r: Roll, isMoving: boolean): Picture => {
  const width = PANEL_WIDTH
  const height = 200
  const cy = 90
  const body =
    r.kind === 'coin'
      ? (() => {
          const heads = r.faces[0] === 1
          const coin = `<circle cx="0" cy="0" r="52" fill="${INK.gold}" stroke="#C99A2E" stroke-width="4"/>${text(0, 7, 20, '#633806', heads ? 'Heads' : 'Tails', 'text-anchor="middle" font-weight="800"')}`
          const spin = isMoving ? '<animateTransform attributeName="transform" type="scale" values="1 1;0.05 1;1 1;0.05 1;1 1;0.05 1;1 1" dur="1.1s" fill="freeze" additive="sum"/>' : ''

          return `<g transform="translate(${width / 2} ${cy})"><g>${spin}${coin}</g></g>`
        })()
      : r.faces
          .map((face, i) => {
            const gap = 12
            // as large as fits the panel, never more than 60
            const size = Math.min(60, Math.floor((width - 40 - gap * (r.faces.length - 1)) / r.faces.length))
            const total = r.faces.length * size + (r.faces.length - 1) * gap
            const x = (width - total) / 2 + i * (size + gap) + size / 2
            const pips = r.sides === 6 ? (PIPS[face] ?? []).map(([dx, dy]) => `<circle cx="${dx * size * 0.26}" cy="${dy * size * 0.26}" r="${size * 0.08}" fill="${INK.ground}"/>`).join('') : text(0, size * 0.16, size * 0.42, INK.ground, String(face), 'text-anchor="middle" font-weight="800"')
            const tumble = isMoving ? `<animateTransform attributeName="transform" type="rotate" values="0;${720 + (i % 2) * 360}" dur="${(0.7 + i * 0.12).toFixed(2)}s" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.7 0.3 1" fill="freeze" additive="sum"/>` : ''

            return `<g transform="translate(${x.toFixed(1)} ${cy})"><g>${tumble}<rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="${size * 0.18}" fill="${INK.text}"/>${pips}</g></g>`
          })
          .join('')

  return {
    width,
    height,
    source: svg(width, height, [`<rect width="${width}" height="${height}" rx="16" fill="${INK.ground}"/>`, body, text(width / 2, height - 24, 16, INK.text, esc(rollText(r)), 'text-anchor="middle" font-weight="700"')]),
  }
}

// ------------------------------------------------------------------ guess the time

export type Bucket = 'short' | 'mid' | 'long'
export const BUCKETS: readonly { id: Bucket; label: string }[] = [
  { id: 'short', label: 'Under a minute' },
  { id: 'mid', label: '1 to 5 min' },
  { id: 'long', label: 'Over 5 min' },
]
export const GUESS_WINDOW_MS = 20_000
export const GUESS_POINTS = 10

export const bucketOf = (ms: number): Bucket => (ms < 60_000 ? 'short' : ms <= 300_000 ? 'mid' : 'long')

export type GuessScore = { points: number; streak: number; best: number; played: number; right: number }
export const NO_GUESSES: GuessScore = { points: 0, streak: 0, best: 0, played: 0, right: 0 }

export const guessScoreOf = (v: unknown): GuessScore => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)

  return { points: n(raw.points), streak: n(raw.streak), best: n(raw.best), played: n(raw.played), right: n(raw.right) }
}

export const scoreGuess = (s: GuessScore, guess: Bucket, ms: number): { next: GuessScore; isRight: boolean } => {
  const isRight = bucketOf(ms) === guess
  const streak = isRight ? s.streak + 1 : 0

  return { next: { points: s.points + (isRight ? GUESS_POINTS : 0), streak, best: Math.max(s.best, streak), played: s.played + 1, right: s.right + (isRight ? 1 : 0) }, isRight }
}

// ------------------------------------------------------------------ the secret code

export const SECRET = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'] as const

/** The last keys pressed, kept as long as the code, and whether they spell it. */
export const typed = (kept: readonly string[], key: string): { keys: string[]; isSecret: boolean } => {
  const keys = [...kept, key.toLowerCase()].slice(-SECRET.length)

  return { keys, isSecret: keys.length === SECRET.length && keys.every((k, i) => k === SECRET[i]) }
}

// ------------------------------------------------------------------ 2048

export type Tiles = { cells: number[]; score: number; isOver: boolean; seed: number }

const spawn = (cells: readonly number[], seed: number): { cells: number[]; seed: number } => {
  const empty = cells.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0)

  if (empty.length === 0) {
    return { cells: [...cells], seed }
  }
  const s = nextSeed(seed)
  const out = [...cells]
  out[empty[s % empty.length]!] = (s >>> 8) % 10 === 0 ? 4 : 2

  return { cells: out, seed: s }
}

export const newTiles = (seed = 11): Tiles => {
  const a = spawn(Array(16).fill(0), seed)
  const b = spawn(a.cells, a.seed)

  return { cells: b.cells, score: 0, isOver: false, seed: b.seed }
}

/** One line slid towards its start: tiles close up, equal neighbours merge once. */
export const slideLine = (line: readonly number[]): { line: number[]; gained: number } => {
  const kept = line.filter(v => v !== 0)
  const out: number[] = []
  let gained = 0

  for (let i = 0; i < kept.length; i += 1) {
    if (kept[i] === kept[i + 1]) {
      out.push(kept[i]! * 2)
      gained += kept[i]! * 2
      i += 1
    } else {
      out.push(kept[i]!)
    }
  }

  return { line: [...out, ...Array(line.length - out.length).fill(0)], gained }
}

const LINES: Record<'left' | 'right' | 'up' | 'down', number[][]> = {
  left: [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => r * 4 + c)),
  right: [0, 1, 2, 3].map(r => [3, 2, 1, 0].map(c => r * 4 + c)),
  up: [0, 1, 2, 3].map(c => [0, 1, 2, 3].map(r => r * 4 + c)),
  down: [0, 1, 2, 3].map(c => [3, 2, 1, 0].map(r => r * 4 + c)),
}

const canMove = (cells: readonly number[]): boolean =>
  cells.includes(0) || cells.some((v, i) => (i % 4 < 3 && cells[i + 1] === v) || (i < 12 && cells[i + 4] === v))

/** A slide in one direction; a slide that moves nothing changes nothing. */
export const slideTiles = (t: Tiles, key: string): Tiles => {
  const way = ({ up: 'up', down: 'down', left: 'left', right: 'right', w: 'up', s: 'down', a: 'left', d: 'right' } as const)[key.toLowerCase() as 'up']

  if (t.isOver) {
    return key === 'return' ? newTiles(t.seed) : t
  }

  if (way === undefined) {
    return t
  }
  const cells = [...t.cells]
  let gained = 0

  for (const idx of LINES[way]) {
    const slid = slideLine(idx.map(i => t.cells[i]!))
    slid.line.forEach((v, k) => {
      cells[idx[k]!] = v
    })
    gained += slid.gained
  }

  if (cells.every((v, i) => v === t.cells[i])) {
    return t
  }
  const placed = spawn(cells, t.seed)

  return { cells: placed.cells, score: t.score + gained, isOver: !canMove(placed.cells), seed: placed.seed }
}

// ------------------------------------------------------------------ bug shooter

export const SKY = { cols: 20, rows: 14 } as const
export const SHOOTER_MS = 90

export type Enemy = { x: number; y: number; label: string; width: number }
export type Shooter = { ship: number; shots: (readonly [number, number])[]; enemies: Enemy[]; score: number; lives: number; wave: number; tick: number; isOver: boolean; isStarted: boolean }

const FALLBACK_FAILS = ['npm run build', 'pytest', 'tsc', 'cargo test', 'make', 'go vet', 'eslint', 'jest']

/** A short name for a failed command, to fit an enemy: the first word or two, at most eight letters. */
export const enemyLabel = (command: string): string => command.trim().split(/\s+/).slice(0, 2).join(' ').replace(/[^\w .:/-]/g, '').slice(0, 8) || 'bug'

const waveOf = (wave: number, labels: readonly string[]): Enemy[] => {
  const pool = labels.length > 0 ? labels : FALLBACK_FAILS
  const count = Math.min(6, 2 + wave)

  return Array.from({ length: count }, (_, i) => {
    const label = enemyLabel(pool[(i + wave) % pool.length]!)
    const width = Math.max(2, Math.ceil(label.length / 2))
    const x = (i * 7 + wave * 3) % Math.max(1, SKY.cols - width)

    return { x, y: -(i % 3) * 2, label, width }
  })
}

export const newShooter = (labels: readonly string[] = []): Shooter => ({ ship: Math.floor(SKY.cols / 2), shots: [], enemies: waveOf(1, labels), score: 0, lives: 3, wave: 1, tick: 0, isOver: false, isStarted: false })

/** A key moves the ship, fires, or starts a new game once one is over. */
export const steerShip = (g: Shooter, key: string, labels: readonly string[] = []): Shooter => {
  const k = key.toLowerCase()

  if (g.isOver) {
    return k === 'return' ? { ...newShooter(labels), isStarted: true } : g
  }

  if (k === 'left' || k === 'a') {
    return { ...g, ship: Math.max(0, g.ship - 1), isStarted: true }
  }

  if (k === 'right' || k === 'd') {
    return { ...g, ship: Math.min(SKY.cols - 1, g.ship + 1), isStarted: true }
  }

  if (k === ' ' || k === 'space' || k === 'up' || k === 'w') {
    return g.shots.length >= 4 ? { ...g, isStarted: true } : { ...g, shots: [...g.shots, [g.ship, SKY.rows - 2] as const], isStarted: true }
  }

  return g
}

/** One tick: shots fly up, enemies drift down (faster each wave), hits score, a landing costs a life. */
export const stepShooter = (g: Shooter, labels: readonly string[] = []): Shooter => {
  if (!g.isStarted || g.isOver) {
    return g
  }
  const tick = g.tick + 1
  let shots = g.shots.map(([x, y]) => [x, y - 1] as const).filter(([, y]) => y >= 0)
  const every = Math.max(3, 10 - g.wave)
  let enemies = tick % every === 0 ? g.enemies.map(e => ({ ...e, y: e.y + 1 })) : g.enemies
  let score = g.score

  for (const e of enemies) {
    const hit = shots.find(([x, y]) => y === e.y && x >= e.x && x < e.x + e.width)

    if (hit !== undefined) {
      shots = shots.filter(s => s !== hit)
      enemies = enemies.filter(x => x !== e)
      score += 10 * g.wave
    }
  }
  const landed = enemies.filter(e => e.y >= SKY.rows - 1)
  const lives = g.lives - landed.length
  enemies = enemies.filter(e => e.y < SKY.rows - 1)

  if (lives <= 0) {
    return { ...g, shots, enemies, score, lives: 0, tick, isOver: true }
  }

  if (enemies.length === 0) {
    return { ...g, shots: [], enemies: waveOf(g.wave + 1, labels), score: score + 50, lives, wave: g.wave + 1, tick }
  }

  return { ...g, shots, enemies, score, lives, tick }
}

/** What each cell of the sky shows, with the letters of an enemy's name. */
export const skyOf = (g: Shooter): { kind: 'empty' | 'ship' | 'shot' | 'enemy'; text: string }[][] =>
  Array.from({ length: SKY.rows }, (_, y) =>
    Array.from({ length: SKY.cols }, (_, x) => {
      const e = g.enemies.find(en => en.y === y && x >= en.x && x < en.x + en.width)

      if (e !== undefined) {
        const at = (x - e.x) * 2

        return { kind: 'enemy' as const, text: (e.label.slice(at, at + 2) + '  ').slice(0, 2) }
      }

      if (y === SKY.rows - 1 && x === g.ship) {
        return { kind: 'ship' as const, text: '▲ ' }
      }

      return g.shots.some(([sx, sy]) => sx === x && sy === y) ? { kind: 'shot' as const, text: '│ ' } : { kind: 'empty' as const, text: '  ' }
    }),
  )

// ------------------------------------------------------------------ idle farm

export type Farm = { plots: number[]; coins: number; harvested: number }
export const RIPE = 12
export const FARM_MAX = 18
export const NEW_FARM: Farm = { plots: Array(6).fill(0), coins: 0, harvested: 0 }

export const farmOf = (v: unknown): Farm => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
  const plots = Array.isArray(raw.plots) ? raw.plots.slice(0, FARM_MAX).map(x => Math.min(RIPE, n(x))) : []

  return { plots: plots.length >= 6 ? plots : [...plots, ...Array(6 - plots.length).fill(0)], coins: n(raw.coins), harvested: n(raw.harvested) }
}

/** Tool calls water the plots one after another: the least grown first, ripe ones wait. */
export const growFarm = (f: Farm, calls: number): Farm => {
  const plots = [...f.plots]

  for (let i = 0; i < calls; i += 1) {
    let at = -1

    plots.forEach((v, k) => {
      if (v < RIPE && (at < 0 || v < plots[at]!)) {
        at = k
      }
    })

    if (at < 0) {
      break
    }
    plots[at] = plots[at]! + 1
  }

  return { ...f, plots }
}

export const COIN_PER_CROP = 5
export const plotPrice = (size: number): number => 10 * size

export const harvest = (f: Farm): { farm: Farm; crops: number } => {
  const crops = f.plots.filter(v => v >= RIPE).length

  return { farm: { plots: f.plots.map(v => (v >= RIPE ? 0 : v)), coins: f.coins + crops * COIN_PER_CROP, harvested: f.harvested + crops }, crops }
}

export const buyPlot = (f: Farm): Farm | null => {
  const price = plotPrice(f.plots.length)

  return f.plots.length >= FARM_MAX || f.coins < price ? null : { ...f, plots: [...f.plots, 0], coins: f.coins - price }
}

const CROPS = [
  { fruit: INK.gold, name: 'corn' },
  { fruit: '#FF5F5F', name: 'tomato' },
  { fruit: INK.violet, name: 'berry' },
] as const

/** The farm: soil plots, each crop at its stage, and the coins. */
export const farmSvg = (f: Farm, isMoving: boolean): Picture => {
  const width = PANEL_WIDTH
  const perRow = 6
  const cell = 48
  const gap = 8
  const rows = Math.ceil(f.plots.length / perRow)
  const top = 64
  const height = top + rows * (cell + gap) + 46
  const left = (width - (perRow * cell + (perRow - 1) * gap)) / 2
  const plots = f.plots
    .map((v, i) => {
      const x = left + (i % perRow) * (cell + gap)
      const y = top + Math.floor(i / perRow) * (cell + gap)
      const mx = x + cell / 2
      const base = y + cell - 8
      const crop = CROPS[i % CROPS.length]!
      const stem = v === 0 ? '' : `<path d="M${mx} ${base}V${base - Math.min(30, 6 + v * 2)}" stroke="#4f9a64" stroke-width="3" stroke-linecap="round"/>`
      const leaves = v >= 4 ? `<path d="M${mx} ${base - 10}q-10-2-12-10q10 0 12 8zM${mx} ${base - 16}q10-2 12-10q-10 0-12 8z" fill="#5fbf7a"/>` : v > 0 ? `<path d="M${mx} ${base - 6}q-6-1-7-6q6 0 7 5z" fill="#5fbf7a"/>` : ''
      const ripe = v >= RIPE
      const fruit = v >= 8 ? `<circle cx="${mx}" cy="${base - 30}" r="${ripe ? 7 : 4}" fill="${ripe ? crop.fruit : '#9fd9a8'}">${ripe && isMoving ? `<animate attributeName="r" values="7;8.5;7" dur="1.6s" begin="${(i * 0.13).toFixed(2)}s" repeatCount="indefinite"/>` : ''}</circle>` : ''

      return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="8" fill="#3B2A1A"/><rect x="${x + 4}" y="${base - 2}" width="${cell - 8}" height="4" rx="2" fill="#2A1D12"/>${stem}${leaves}${fruit}${ripe ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="8" fill="none" stroke="${INK.gold}" stroke-width="2"/>` : ''}`
    })
    .join('')
  const ripe = f.plots.filter(v => v >= RIPE).length

  return {
    width,
    height,
    source: svg(width, height, [
      `<rect width="${width}" height="${height}" rx="16" fill="${INK.ground}"/>`,
      `<rect x="12" y="${top - 10}" width="${width - 24}" height="${rows * (cell + gap) + 12}" rx="12" fill="#1E4434"/>`,
      text(16, 32, 20, INK.text, 'Idle farm', 'font-weight="700"'),
      text(width - 16, 32, 18, INK.gold, `${f.coins} coins`, 'text-anchor="end" font-weight="800"'),
      plots,
      text(16, height - 18, 12, INK.sub, ripe > 0 ? `${ripe} ripe ${ripe === 1 ? 'crop' : 'crops'} ready to harvest` : 'Each tool call Claude makes helps a plot grow'),
      text(width - 16, height - 18, 12, INK.muted, `${f.harvested} harvested`, 'text-anchor="end"'),
    ]),
  }
}
