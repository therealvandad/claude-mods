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
