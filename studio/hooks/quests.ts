// Daily quests, the weekly challenge, personal records and the profile card. No engine calls.

import { badgesOf, enter, FONT, levelOf, levelStart, runNow, text, xpOf } from './badges'
import type { Badge, Saved } from './badges'
import { shelfRow } from './stats'
import { BANNER_WIDTH, safe } from './look'
import type { Picture } from './look'

export type Quests = {
  /** the day the daily part counts, as a day number */
  day: number
  dayTasks: number
  tests: boolean
  commit: boolean
  docs: boolean
  /** weeks start on Monday */
  week: number
  weekTasks: number
  weekPassed: number
  weekDays: number
  weekLastDay: number
  weekPaid: boolean
  /** failed steps today */
  dayErrors: number
  /** files changed and task runs with passing tests today */
  dayFiles: number
  dayPassed: number
  bestDay: number
  longestMs: number
  mostFiles: number
}

export const NO_QUESTS: Quests = { day: 0, dayTasks: 0, tests: false, commit: false, docs: false, week: 0, weekTasks: 0, weekPassed: 0, weekDays: 0, weekLastDay: 0, weekPaid: false, dayErrors: 0, dayFiles: 0, dayPassed: 0, bestDay: 0, longestMs: 0, mostFiles: 0 }

export const questsOf = (v: unknown): Quests => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const out = { ...NO_QUESTS } as Record<string, number | boolean>

  for (const [key, empty] of Object.entries(NO_QUESTS)) {
    const x = raw[key]
    out[key] = typeof empty === 'boolean' ? x === true : typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0
  }

  return out as Quests
}

// day 0 was a Thursday
export const weekOf = (day: number): number => Math.floor((day + 3) / 7)

/** The same record as it stands on a given day: yesterday's quests and last week's counts are gone. */
export const rolled = (q: Quests, today: number): Quests => {
  const day = q.day === today ? q : { ...q, day: today, dayTasks: 0, tests: false, commit: false, docs: false, dayErrors: 0, dayFiles: 0, dayPassed: 0 }

  return day.week === weekOf(today) ? day : { ...day, week: weekOf(today), weekTasks: 0, weekPassed: 0, weekDays: 0, weekLastDay: 0, weekPaid: false }
}

export const QUEST_XP = 15
export const WEEK_XP = 100

export const DAILY = [
  { id: 'tests', label: 'Pass a test run' },
  { id: 'commit', label: 'Make a commit' },
  { id: 'docs', label: 'Write some docs' },
] as const

const WEEKLY = [
  { label: 'Finish 25 tasks', goal: 25, count: (q: Quests) => q.weekTasks },
  { label: 'Pass tests in 10 tasks', goal: 10, count: (q: Quests) => q.weekPassed },
  { label: 'Work on 4 days', goal: 4, count: (q: Quests) => q.weekDays },
] as const

/** This week's challenge: a different one each week, in turn. */
export const challengeOf = (q: Quests) => {
  const c = WEEKLY[q.week % WEEKLY.length]!

  return { label: c.label, goal: c.goal, done: Math.min(c.count(q), c.goal) }
}

// a git commit as its own command, with any settings or options before the word
export const isCommitCommand = (command: string): boolean =>
  /(^|&&|;|\||\n)\s*(\w+=("[^"]*"|'[^']*'|[^\s"'])*\s+)*git(\s+-[cC]\s+("[^"]*"|'[^']*'|[^\s"'])+|\s+--?[\w-]+(=\S+)?)*\s+commit(\s|$)/.test(command) && !/\s--dry-run\b/.test(command)

// Claude's own memory and plan files are not docs you wrote
export const isDocsPath = (path: string): boolean => !/\/\.claude\//.test(path) && (/\.(md|mdx|rst|adoc)$/i.test(path) || /(^|\/)docs\//i.test(path))

export type Turn = { day: number; isPassed: boolean; isCommit: boolean; isDocs: boolean; ms: number; files: number; errors?: number }

/** One finished task: the record afterwards, the experience it earned from quests, and what to say. */
export const advance = (before: Quests, turn: Turn): { next: Quests; xp: number; said: string } => {
  const q = rolled(before, turn.day)
  const next: Quests = {
    ...q,
    dayTasks: q.dayTasks + 1,
    dayErrors: q.dayErrors + (turn.errors ?? 0),
    dayFiles: q.dayFiles + turn.files,
    dayPassed: q.dayPassed + (turn.isPassed ? 1 : 0),
    tests: q.tests || turn.isPassed,
    commit: q.commit || turn.isCommit,
    docs: q.docs || turn.isDocs,
    weekTasks: q.weekTasks + 1,
    weekPassed: q.weekPassed + (turn.isPassed ? 1 : 0),
    weekDays: q.weekDays + (q.weekLastDay === turn.day ? 0 : 1),
    weekLastDay: turn.day,
    bestDay: Math.max(q.bestDay, q.dayTasks + 1),
    longestMs: Math.max(q.longestMs, Math.max(0, Math.round(turn.ms))),
    mostFiles: Math.max(q.mostFiles, turn.files),
  }
  const fresh = DAILY.filter(d => next[d.id] && !q[d.id])
  const week = challengeOf(next)
  const isWeekDone = !q.weekPaid && week.done >= week.goal
  const xp = fresh.length * QUEST_XP + (isWeekDone ? WEEK_XP : 0)
  const said = [
    fresh.length > 0 ? `${fresh.length === 1 ? 'Quest' : 'Quests'} done: ${fresh.map(d => d.label).join(', ')} (+${fresh.length * QUEST_XP} XP).` : '',
    isWeekDone ? `Weekly challenge done: ${week.label} (+${WEEK_XP} XP).` : '',
  ].filter(Boolean).join(' ')

  return { next: isWeekDone ? { ...next, weekPaid: true } : next, xp, said }
}

/** The seven ranks, lowest first: the level each starts at and its own name. */
export const RANKS: readonly { from: number; name: string }[] = [
  { from: 1, name: 'Newcomer' },
  { from: 3, name: 'Tinkerer' },
  { from: 5, name: 'Builder' },
  { from: 8, name: 'Engineer' },
  { from: 12, name: 'Architect' },
  { from: 18, name: 'Wizard' },
  { from: 25, name: 'Legend' },
]

/** Names the person gave the ranks, by rank, '' where the rank keeps its own. */
export const ranksOf = (v: unknown): string[] =>
  RANKS.map((_, i) => {
    const x = Array.isArray(v) ? v[i] : ''

    return typeof x === 'string' ? rankName(x) : ''
  })

/** A rank name short and plain enough for the card: letters, digits, spaces and a few marks. */
export const rankName = (v: string): string => [...v.replace(/[^\p{L}\p{M}\p{N} '&.-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 18).join('')

export const rankIndex = (level: number): number => RANKS.reduce((at, r, i) => (level >= r.from ? i : at), 0)

export const titleOf = (level: number, names: readonly string[] = []): string => {
  const at = rankIndex(level)

  return names[at] || RANKS[at]!.name
}

export const spanOf = (ms: number): string => {
  const seconds = Math.round(ms / 1000)

  if (seconds < 60) {
    return `${seconds} s`
  }
  const minutes = Math.round(seconds / 60)

  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

// ------------------------------------------------------------------ pictures

const frame = (id: string, height: number, isMoving: boolean, glow: string, border: string) => {
  const drift = isMoving ? `<animate attributeName="cx" values="${BANNER_WIDTH - 50};60;${BANNER_WIDTH - 50}" dur="13s" repeatCount="indefinite"/>` : ''

  return [
    `<defs><clipPath id="${id}c"><rect width="${BANNER_WIDTH}" height="${height}" rx="16"/></clipPath>`,
    `<radialGradient id="${id}g"><stop offset="0" stop-color="${glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4FF0C8"/><stop offset="0.55" stop-color="#6AA8FF"/><stop offset="1" stop-color="#C58BFF"/></linearGradient></defs>`,
    `<g clip-path="url(#${id}c)"><rect width="${BANNER_WIDTH}" height="${height}" fill="#0D1020"/><circle cx="${BANNER_WIDTH - 50}" cy="10" r="160" fill="url(#${id}g)">${drift}</circle><rect width="${BANNER_WIDTH}" height="4" fill="url(#${id}b)"/></g>`,
    border === '' ? '' : `<rect x="1" y="1" width="${BANNER_WIDTH - 2}" height="${height - 2}" rx="15" fill="none" stroke="${border}" stroke-width="2"/>`,
  ].join('')
}

const svg = (height: number, said: readonly string[]): Picture => ({
  width: BANNER_WIDTH,
  height,
  source: [`<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${height}" viewBox="0 0 ${BANNER_WIDTH} ${height}">`, ...said, '</svg>'].join(''),
})

const bar = (id: string, y: number, share: number, color: string, isMoving: boolean) => {
  const inner = BANNER_WIDTH - 40
  const filled = share > 0 ? Math.max(12, Math.round(Math.min(1, share) * inner)) : 0
  const grow = isMoving ? `<animate attributeName="width" values="0;${filled}" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1" dur="1.1s" fill="freeze"/>` : ''

  return `<rect x="20" y="${y}" width="${inner}" height="12" rx="6" fill="#252A47"/><rect x="20" y="${y}" width="${filled}" height="12" rx="6" fill="${color === '' ? `url(#${id}b)` : color}">${grow}</rect>`
}

const centered = (y: number, size: number, color: string, said: string, weight = '400') => text(BANNER_WIDTH / 2, y, size, color, said, `text-anchor="middle" font-weight="${weight}"`)

export type Profile = { tasks: number; today: number; saved: Saved; name: string; hat: string; pet: string; shelf?: readonly Badge[]; ranks?: readonly string[] }

/** The profile card: the creature, the title that comes with the level and the main counts. */
export const profileSvg = (p: Profile, isMoving: boolean): Picture => {
  const height = 404
  const xp = xpOf(p.tasks, p.saved)
  const level = levelOf(xp)
  const middle = BANNER_WIDTH / 2
  const ring = isMoving
    ? `<circle cx="${middle}" cy="82" r="62" fill="none" stroke="url(#prb)" stroke-width="3" stroke-dasharray="70 40"><animateTransform attributeName="transform" type="rotate" from="0 ${middle} 82" to="360 ${middle} 82" dur="14s" repeatCount="indefinite"/></circle>`
    : `<circle cx="${middle}" cy="82" r="62" fill="none" stroke="url(#prb)" stroke-width="3"/>`
  // the creature's own drawing, placed inside the ring at one and a half times its size
  const pet = p.pet.replace('width="66" height="52"', `x="${middle - 53}" y="40" width="99" height="78" overflow="visible"`)
  const figure = (x: number, n: number, label: string, color: string) =>
    `${text(x, 294, 30, color, String(n), 'text-anchor="middle" font-weight="700"')}${text(x, 314, 12, '#C3CAE6', label, 'text-anchor="middle"')}`
  const who = p.hat === 'No hat' ? p.name : `${p.name} in the ${p.hat.toLowerCase()}`
  const show = (delay: number, inner: string) => (isMoving ? enter(delay, inner) : inner)

  return svg(height, [
    frame('pr', height, isMoving, '#7F77DD', '#C58BFF'),
    `<circle cx="${middle}" cy="82" r="55" fill="#1B2040"/>`,
    ring,
    pet,
    show(0.1, centered(186, titleOf(level, p.ranks).length > 12 ? 30 : 38, '#F4F6FF', safe(titleOf(level, p.ranks), 18), '800')),
    show(0.2, centered(208, 13, '#C3CAE6', `Level ${level} · ${safe(who, 36)}`)),
    bar('pr', 226, (xp - levelStart(level)) / (levelStart(level + 1) - levelStart(level)), '', isMoving),
    centered(256, 11, '#7C83A6', `${xp} XP, ${levelStart(level + 1) - xp} more to level ${level + 1}`),
    show(0.3, figure(70, p.tasks, p.tasks === 1 ? 'task' : 'tasks', '#4FF0C8')),
    show(0.4, figure(middle, runNow(p.saved, p.today), 'day streak', '#FFD36A')),
    show(0.5, figure(BANNER_WIDTH - 70, badgesOf(p.tasks, p.saved).filter(b => b.isEarned).length, 'badges', '#FF7FB0')),
    show(0.6, shelfRow(p.shelf ?? [], 334)),
  ])
}

/** Today's three quests and the week's challenge. */
export const questsSvg = (quests: Quests, today: number, isMoving: boolean): Picture => {
  const q = rolled(quests, today)
  const height = 322
  const row = (d: (typeof DAILY)[number], i: number) => {
    const y = 54 + i * 52
    const isDone = q[d.id]
    const tick = isMoving
      ? `<path d="M31 ${y + 22}l5 5 9-10" fill="none" stroke="#0D1020" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="24"><animate attributeName="stroke-dashoffset" values="24;24;0" keyTimes="0;0.6;1" dur="${(0.9 + i * 0.2).toFixed(1)}s" fill="freeze"/></path>`
      : `<path d="M31 ${y + 22}l5 5 9-10" fill="none" stroke="#0D1020" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
    const mark = isDone ? `<circle cx="38" cy="${y + 22}" r="12" fill="#4FF0C8"/>${tick}` : `<circle cx="38" cy="${y + 22}" r="11" fill="none" stroke="#7C83A6" stroke-width="2"/>`

    return [
      `<rect x="16" y="${y}" width="${BANNER_WIDTH - 32}" height="44" rx="12" fill="#171B30"${isDone ? ' stroke="#4FF0C8" stroke-width="1.6"' : ''}/>`,
      mark,
      text(60, y + 28, 16, isDone ? '#F4F6FF' : '#C3CAE6', d.label, 'font-weight="600"'),
      text(BANNER_WIDTH - 30, y + 27, 13, isDone ? '#4FF0C8' : '#7C83A6', isDone ? 'Done' : `+${QUEST_XP} XP`, 'text-anchor="end"'),
    ].join('')
  }
  const week = challengeOf(q)

  return svg(height, [
    frame('qs', height, isMoving, '#1D9E75', ''),
    text(16, 38, 22, '#F4F6FF', "Today's quests", 'font-weight="700"'),
    ...DAILY.map((d, i) => (isMoving ? enter(0.08 + i * 0.1, row(d, i)) : row(d, i))),
    text(16, 244, 22, '#F4F6FF', 'This week', 'font-weight="700"'),
    text(20, 270, 14, '#C3CAE6', week.label),
    text(BANNER_WIDTH - 20, 270, 14, q.weekPaid ? '#4FF0C8' : '#C3CAE6', q.weekPaid ? 'Done' : `${week.done} of ${week.goal}`, 'text-anchor="end" font-weight="700"'),
    bar('qs', 282, week.done / week.goal, '#C58BFF', isMoving),
    text(20, 312, 11, '#7C83A6', `Worth ${WEEK_XP} XP. A new challenge each Monday.`),
  ])
}

/** Four personal bests. */
export const recordsSvg = (q: Quests, saved: Saved, isMoving: boolean): Picture => {
  const height = 262
  const tile = (i: number, value: string, label: string, color: string) => {
    const x = 16 + (i % 2) * 168
    const y = 54 + Math.floor(i / 2) * 98

    return [
      `<rect x="${x}" y="${y}" width="160" height="90" rx="12" fill="#171B30"/><rect x="${x}" y="${y + 20}" width="4" height="50" rx="2" fill="${color}"/>`,
      text(x + 18, y + 50, value.length > 7 ? 24 : 34, color, value, 'font-weight="700"'),
      text(x + 18, y + 72, 12, '#C3CAE6', label),
    ].join('')
  }
  const tiles = [
    tile(0, String(q.bestDay), 'tasks in one day', '#6AA8FF'),
    tile(1, spanOf(q.longestMs), 'longest task', '#FF7FB0'),
    tile(2, String(q.mostFiles), 'files in one task', '#C58BFF'),
    tile(3, String(saved.best), 'longest streak', '#FFD36A'),
  ]

  return svg(height, [
    frame('rc', height, isMoving, '#D4537E', ''),
    text(16, 38, 22, '#F4F6FF', 'Personal records', 'font-weight="700"'),
    ...tiles.map((t, i) => (isMoving ? enter(0.08 + i * 0.1, t) : t)),
  ])
}
