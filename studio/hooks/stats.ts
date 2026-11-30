// This year's counts (when tasks finish, words written), the year-so-far slides and the trophy shelf. No engine calls.

import { badgeIcon } from './badges'
import type { Badge } from './badges'
import { card, CONTENT_TOP, esc, frame, heading, INK, PAD, PANEL_WIDTH, svg, text } from './design'
import type { Picture } from './look'

export type Stats = {
  year: number
  tasks: number
  /** finished tasks by hour of the day, 0 to 23 */
  hours: number[]
  /** finished tasks by weekday, Sunday first */
  weekdays: number[]
  wordsYou: number
  wordsClaude: number
  /** the longest streak reached this year, and the days it ran, as day numbers */
  bestRun: number
  bestFrom: number
  bestTo: number
  /** tool calls this month, by tool, and the month they belong to (1 to 12) */
  month: number
  tools: Record<string, number>
  /** files edited this year, by language */
  langs: Record<string, number>
  /** files that did not exist before Claude wrote them */
  created: number
}

export const emptyStats = (year: number): Stats => ({ year, tasks: 0, hours: Array(24).fill(0), weekdays: Array(7).fill(0), wordsYou: 0, wordsClaude: 0, bestRun: 0, bestFrom: 0, bestTo: 0, month: 0, tools: {}, langs: {}, created: 0 })

const count = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
const counts = (x: unknown, n: number) => Array.from({ length: n }, (_, i) => count(Array.isArray(x) ? x[i] : 0))
// a short name to count by: letters, digits and a few marks, at most 40 kept
const tallyOf = (x: unknown): Record<string, number> =>
  Object.fromEntries(
    (typeof x === 'object' && x !== null && !Array.isArray(x) ? Object.entries(x) : [])
      .filter(([k, v]) => /^[\w#+. -]{1,40}$/.test(k) && count(v) > 0)
      .slice(0, 40)
      .map(([k, v]) => [k, count(v)]),
  )

export const statsOf = (v: unknown): Stats => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>

  return {
    year: count(raw.year),
    tasks: count(raw.tasks),
    hours: counts(raw.hours, 24),
    weekdays: counts(raw.weekdays, 7),
    wordsYou: count(raw.wordsYou),
    wordsClaude: count(raw.wordsClaude),
    bestRun: count(raw.bestRun),
    bestFrom: count(raw.bestFrom),
    bestTo: count(raw.bestTo),
    month: count(raw.month),
    tools: tallyOf(raw.tools),
    langs: tallyOf(raw.langs),
    created: count(raw.created),
  }
}

/** The same counts as they stand in a given year: a new year starts from nothing. */
export const inYear = (s: Stats, year: number): Stats => (s.year === year ? s : emptyStats(year))

/** A tool's plain name: an MCP tool by its own last part. */
export const toolName = (tool: string): string => {
  const plain = tool.startsWith('mcp__') ? tool.split('__').slice(2).join('_') || tool : tool

  return plain.replace(/[^\w#+. -]/g, '').slice(0, 40) || 'tool'
}

const LANGS: Record<string, string> = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', md: 'Markdown', mdx: 'Markdown', css: 'CSS', scss: 'CSS', sass: 'CSS', less: 'CSS',
  html: 'HTML', htm: 'HTML', json: 'JSON', swift: 'Swift', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin',
  rb: 'Ruby', php: 'PHP', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++', cs: 'C#', sh: 'Shell', zsh: 'Shell', bash: 'Shell',
  yml: 'YAML', yaml: 'YAML', sql: 'SQL', toml: 'TOML', vue: 'Vue', svelte: 'Svelte', dart: 'Dart', lua: 'Lua', r: 'R', ipynb: 'Python',
}

/** The language of a file, from how its name ends; 'Other' when it is not one listed. */
export const langOf = (path: string): string => {
  const name = path.split('/').pop() ?? ''
  const ext = name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : ''

  return LANGS[ext] ?? 'Other'
}

export type TurnCounts = { year: number; month: number; tools: Record<string, number>; langs: Record<string, number>; created: number }

const merged = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => {
  const out = { ...a }

  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] ?? 0) + v
  }

  return tallyOf(Object.fromEntries(Object.entries(out).sort((x, y) => y[1] - x[1])))
}

/** A turn's tool calls, languages edited and files created, added in; a new month starts its tool counts over. */
export const addTurn = (before: Stats, t: TurnCounts): Stats => {
  const s = inYear(before, t.year)
  const tools = s.month === t.month ? s.tools : {}

  return { ...s, month: t.month, tools: merged(tools, t.tools), langs: merged(s.langs, t.langs), created: s.created + t.created }
}

export const favouriteTool = (s: Stats, month: number): { name: string; n: number } | null => {
  if (s.month !== month) {
    return null
  }
  const top = Object.entries(s.tools).sort((a, b) => b[1] - a[1])[0]

  return top === undefined ? null : { name: top[0], n: top[1] }
}

/** The languages largest first, the fifth and after joined as Other. */
export const langShares = (s: Stats): { name: string; n: number }[] => {
  const all = Object.entries(s.langs).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n }))
  const named = all.filter(x => x.name !== 'Other')
  const rest = [...named.slice(4), ...all.filter(x => x.name === 'Other')].reduce((sum, x) => sum + x.n, 0)

  return [...named.slice(0, 4), ...(rest > 0 ? [{ name: 'Other', n: rest }] : [])]
}

export const wordsIn = (said: string): number => said.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length

export type Finish = { year: number; hour: number; weekday: number; day: number; run: number; words: number }

export const addFinish = (before: Stats, f: Finish): Stats => {
  const s = inYear(before, f.year)
  const hours = [...s.hours]
  const weekdays = [...s.weekdays]
  hours[f.hour] = (hours[f.hour] ?? 0) + 1
  weekdays[f.weekday] = (weekdays[f.weekday] ?? 0) + 1
  const isBest = f.run > s.bestRun

  return {
    ...s,
    tasks: s.tasks + 1,
    hours,
    weekdays,
    wordsClaude: s.wordsClaude + f.words,
    bestRun: isBest ? f.run : s.bestRun,
    bestFrom: isBest ? f.day - f.run + 1 : s.bestFrom,
    bestTo: isBest ? f.day : s.bestTo,
  }
}

export const addTyped = (before: Stats, year: number, words: number): Stats => {
  const s = inYear(before, year)

  return { ...s, wordsYou: s.wordsYou + words }
}

/** The index of the largest count, or null when every count is zero. */
const topOf = (list: readonly number[]): number | null => {
  const most = Math.max(0, ...list)

  return most === 0 ? null : list.indexOf(most)
}

export const busiestHour = (s: Stats): number | null => topOf(s.hours)
export const favouriteDay = (s: Stats): number | null => topOf(s.weekdays)

export const hourName = (h: number): string => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`)
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const

/** A day number as "3 March". */
export const dateOf = (day: number): string => {
  const at = new Date(day * 86_400_000)

  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`
}

export const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

// ------------------------------------------------------------------ the trophy shelf

export const SHELF_SIZE = 5

/** The shelf as kept: earned badges only, no repeats, at most five. */
export const shelfOf = (v: unknown, earned: readonly string[]): string[] =>
  (Array.isArray(v) ? v : []).filter((x, i, all): x is string => typeof x === 'string' && earned.includes(x) && all.indexOf(x) === i).slice(0, SHELF_SIZE)

export type ShelfMove = 'put' | 'off' | 'left' | 'right'

export const moveOnShelf = (list: readonly string[], id: string, move: ShelfMove): string[] => {
  const at = list.indexOf(id)

  if (move === 'put') {
    return at >= 0 || list.length >= SHELF_SIZE ? [...list] : [...list, id]
  }

  if (at < 0) {
    return [...list]
  }

  if (move === 'off') {
    return list.filter(x => x !== id)
  }
  const to = move === 'left' ? at - 1 : at + 1

  if (to < 0 || to >= list.length) {
    return [...list]
  }
  const next = [...list]
  next[at] = list[to]!
  next[to] = id

  return next
}

/** The shelf row drawn on the profile card: the chosen badges, then empty places. */
export const shelfRow = (badges: readonly Badge[], y: number): string => {
  const slot = 48
  const gap = 10
  const left = (PANEL_WIDTH - (SHELF_SIZE * slot + (SHELF_SIZE - 1) * gap)) / 2

  return Array.from({ length: SHELF_SIZE }, (_, i) => {
    const x = left + i * (slot + gap)
    const b = badges[i]

    return b === undefined
      ? `<rect x="${x}" y="${y}" width="${slot}" height="${slot}" rx="12" fill="none" stroke="${INK.track}" stroke-width="1.5" stroke-dasharray="4 4"/>`
      : `<rect x="${x}" y="${y}" width="${slot}" height="${slot}" rx="12" fill="#1B2040" stroke="${b.color}" stroke-width="1.8"/>${badgeIcon(b.icon, b.color, x + 9, y + 9, 1.25)}`
  }).join('')
}

// ------------------------------------------------------------------ pictures

// enters from below while movement runs; without it the element is simply there
const rise = (isMoving: boolean, delay: number, inner: string) => {
  if (!isMoving) {
    return inner
  }
  const timing = `keyTimes="0;${(delay / (delay + 0.45)).toFixed(3)};1" dur="${(delay + 0.45).toFixed(2)}s" fill="freeze"`

  return `<g><animate attributeName="opacity" values="0;0;1" ${timing}/><animateTransform attributeName="transform" type="translate" values="0 14;0 14;0 0" ${timing}/>${inner}</g>`
}

/** Busiest hours and the words written, this year. */
export const statsSvg = (s: Stats, isMoving: boolean, month = s.month): Picture => {
  const width = PANEL_WIDTH
  const height = 572
  const inner = width - PAD * 2
  const top = busiestHour(s)
  const tool = favouriteTool(s, month)
  const most = Math.max(1, ...s.hours)
  const chartTop = CONTENT_TOP + 34
  const floor = chartTop + 84
  const step = (inner - 20) / 24
  const bars = s.hours
    .map((n, h) => {
      const tall = n === 0 ? 2 : Math.max(4, Math.round((n / most) * 80))
      const x = PAD + 10 + h * step
      const grow = isMoving ? `<animate attributeName="height" values="0;${tall}" dur="0.8s" fill="freeze"/><animate attributeName="y" values="${floor};${floor - tall}" dur="0.8s" fill="freeze"/>` : ''

      return `<rect x="${(x + 1).toFixed(1)}" y="${floor - tall}" width="${(step - 2).toFixed(1)}" height="${tall}" rx="2" fill="${h === top ? INK.teal : n === 0 ? INK.track : INK.blue}">${grow}</rect>`
    })
    .join('')
  const ticks = [0, 6, 12, 18, 23].map(h => text(PAD + 10 + h * step + step / 2, floor + 16, 11, INK.muted, String(h), 'text-anchor="middle"')).join('')
  const most2 = Math.max(1, s.wordsYou, s.wordsClaude)
  const wordsTop = floor + 34
  const words = (y: number, label: string, n: number, color: string) => {
    const full = inner - 24
    const filled = n === 0 ? 0 : Math.max(10, Math.round((n / most2) * full))
    const grow = isMoving ? `<animate attributeName="width" values="0;${filled}" dur="1s" fill="freeze"/>` : ''

    return [
      text(PAD + 12, y + 16, 12, INK.sub, label),
      text(PAD + inner - 12, y + 16, 18, color, thousands(n), 'text-anchor="end" font-weight="700"'),
      `<rect x="${PAD + 12}" y="${y + 26}" width="${full}" height="10" rx="5" fill="${INK.track}"/><rect x="${PAD + 12}" y="${y + 26}" width="${filled}" height="10" rx="5" fill="${color}">${grow}</rect>`,
    ].join('')
  }

  return {
    width,
    height,
    source: svg(width, height, [
      frame('st', width, height, { isMoving }),
      heading('Stats', `This year · ${s.tasks} ${s.tasks === 1 ? 'task' : 'tasks'} finished`),
      card(PAD, CONTENT_TOP, inner, floor + 24 - CONTENT_TOP),
      text(PAD + 12, CONTENT_TOP + 22, 12, INK.sub, top === null ? 'Busiest hour: no tasks yet' : `Busiest hour: ${hourName(top)}`),
      bars,
      ticks,
      card(PAD, wordsTop - 6, inner, 104),
      words(wordsTop, 'Words you wrote', s.wordsYou, INK.pink),
      words(wordsTop + 52, 'Words Claude wrote', s.wordsClaude, INK.blue),
      languages(s, wordsTop + 106, inner, isMoving),
      small(PAD, wordsTop + 250, (inner - 8) / 2, 'Favourite tool this month', tool === null ? '–' : tool.name, tool === null ? 'Counted from now on' : `${thousands(tool.n)} ${tool.n === 1 ? 'call' : 'calls'}`, INK.gold),
      small(PAD + (inner + 8) / 2, wordsTop + 250, (inner - 8) / 2, 'Files created', thousands(s.created), 'this year', INK.teal),
    ]),
  }
}

const SLICE_COLORS = [INK.blue, INK.teal, INK.violet, INK.pink, INK.muted]

/** The languages of edited files as a ring, with a legend beside it. */
const languages = (s: Stats, top: number, inner: number, isMoving: boolean): string => {
  const shares = langShares(s)
  const total = shares.reduce((sum, x) => sum + x.n, 0)
  const cx = PAD + 66
  const cy = top + 66
  const r = 42
  const round = 2 * Math.PI * r
  let start = 0
  const slices = shares
    .map((x, i) => {
      const len = (x.n / total) * round
      const gap = shares.length > 1 ? 2 : 0
      const grow = isMoving ? `<animate attributeName="stroke-dasharray" values="0 ${round.toFixed(1)};${Math.max(0, len - gap).toFixed(1)} ${(round - len + gap).toFixed(1)}" dur="0.9s" fill="freeze"/>` : ''
      const out = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${SLICE_COLORS[i] ?? INK.muted}" stroke-width="16" stroke-dasharray="${Math.max(0, len - gap).toFixed(1)} ${(round - len + gap).toFixed(1)}" stroke-dashoffset="${(-start).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})">${grow}</circle>`
      start += len

      return out
    })
    .join('')
  const legend = shares
    .map((x, i) => {
      const y = top + 26 + i * 22

      return `<rect x="${PAD + 132}" y="${y - 9}" width="10" height="10" rx="3" fill="${SLICE_COLORS[i] ?? INK.muted}"/>${text(PAD + 148, y, 12, INK.sub, esc(x.name))}${text(PAD + inner - 12, y, 12, INK.text, `${Math.round((x.n / total) * 100)}%`, 'text-anchor="end" font-weight="600"')}`
    })
    .join('')

  return [
    card(PAD, top, inner, 132),
    total === 0
      ? text(PAD + inner / 2, top + 70, 13, INK.sub, 'Languages show once Claude edits files', 'text-anchor="middle"')
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK.track}" stroke-width="16"/>${slices}${text(cx, cy + 4, 18, INK.text, String(Object.keys(s.langs).filter(k => k !== 'Other').length), 'text-anchor="middle" font-weight="700"')}${text(cx, cy + 18, 10, INK.sub, 'languages', 'text-anchor="middle"')}${legend}`,
  ].join('')
}

/** A small card with a label, one large value and a note. */
const small = (x: number, y: number, width: number, label: string, value: string, note: string, color: string): string =>
  [
    card(x, y, width, 78),
    text(x + 12, y + 20, 11, INK.sub, esc(label)),
    text(x + 12, y + 48, value.length > 12 ? 16 : 22, color, esc(value.length > 16 ? `${value.slice(0, 15)}…` : value), 'font-weight="700"'),
    text(x + 12, y + 66, 11, INK.muted, esc(note)),
  ].join('')

export const SLIDES = 5

/** One slide of the year so far. */
export const yearSvg = (s: Stats, slide: number, isMoving: boolean): Picture => {
  const width = PANEL_WIDTH
  const height = 320
  const middle = width / 2
  const at = ((slide % SLIDES) + SLIDES) % SLIDES
  const hour = busiestHour(s)
  const day = favouriteDay(s)
  const shown: { label: string; big: string; line: string; note: string; color: string } = [
    { label: 'Tasks you finished', big: thousands(s.tasks), line: s.tasks === 1 ? 'task' : 'tasks', note: `in ${s.year}`, color: INK.teal },
    { label: 'Your longest streak', big: String(s.bestRun), line: 'days in a row', note: s.bestRun === 0 ? 'Finish a task to start one' : `From ${dateOf(s.bestFrom)} to ${dateOf(s.bestTo)}`, color: INK.gold },
    { label: 'Your busiest hour', big: hour === null ? '–' : hourName(hour), line: 'is when most tasks finish', note: hour === null ? 'Counted from now on' : `${s.hours[hour]} tasks at that hour`, color: INK.blue },
    { label: 'Your favourite day', big: day === null ? '–' : WEEKDAYS[day]!, line: 'gets the most done', note: day === null ? 'Counted from now on' : `${s.weekdays[day]} tasks on ${WEEKDAYS[day]}s`, color: INK.violet },
    { label: 'Words written', big: thousands(s.wordsYou + s.wordsClaude), line: 'between you and Claude', note: `${thousands(s.wordsYou)} by you, ${thousands(s.wordsClaude)} by Claude`, color: INK.pink },
  ][at]!
  const size = shown.big.length > 7 ? 46 : 64
  const dots = Array.from({ length: SLIDES }, (_, i) => {
    const w = i === at ? 20 : 8
    const x = middle - (SLIDES * 8 + 12 + (SLIDES - 1) * 8) / 2 + i * 16 + (i > at ? 12 : 0)

    return `<rect x="${x}" y="${height - PAD - 22}" width="${w}" height="8" rx="4" fill="${i === at ? shown.color : INK.muted}"/>`
  }).join('')

  return {
    width,
    height,
    source: svg(width, height, [
      frame('yr', width, height, { isMoving, glow: shown.color }),
      heading('Your year so far', `${s.year} · slide ${at + 1} of ${SLIDES}`),
      card(PAD, CONTENT_TOP, width - PAD * 2, height - CONTENT_TOP - PAD),
      rise(isMoving, 0.05, text(middle, CONTENT_TOP + 36, 14, INK.sub, esc(shown.label), 'text-anchor="middle"')),
      rise(isMoving, 0.15, text(middle, CONTENT_TOP + 36 + size + 12, size, shown.color, esc(shown.big), 'text-anchor="middle" font-weight="800"')),
      rise(isMoving, 0.3, text(middle, CONTENT_TOP + 36 + size + 44, 17, INK.text, esc(shown.line), 'text-anchor="middle" font-weight="600"')),
      rise(isMoving, 0.4, text(middle, CONTENT_TOP + 36 + size + 70, 12, INK.sub, esc(shown.note), 'text-anchor="middle"')),
      dots,
    ]),
  }
}
