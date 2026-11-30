// Experience, levels, streaks and badges, with the drawings that show them. No engine calls.

import { BANNER_WIDTH } from './look'
import type { Picture } from './look'

/** What is kept besides the count of finished tasks, which the hats already keep. */
export type Saved = {
  /** tasks that ended with passing tests */
  bonus: number
  /** the last day a task was finished, as a day number; `run` is 0 while there is none */
  lastDay: number
  run: number
  best: number
  night: boolean
  early: boolean
  slayer: boolean
  /** the 100th-task card has been shown */
  century: boolean
  /** a day with three finished tasks and no failed step */
  clean: boolean
  /** experience from quests and weekly challenges */
  extra: number
}

export const NOTHING_YET: Saved = { bonus: 0, lastDay: 0, run: 0, best: 0, night: false, early: false, slayer: false, century: false, clean: false, extra: 0 }

export const savedOf = (v: unknown): Saved => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const count = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)

  return {
    bonus: count(raw.bonus),
    lastDay: count(raw.lastDay),
    run: count(raw.run),
    best: count(raw.best),
    night: raw.night === true,
    early: raw.early === true,
    slayer: raw.slayer === true,
    century: raw.century === true,
    clean: raw.clean === true,
    extra: count(raw.extra),
  }
}

/** The calendar day where the person is, counted from 1970, so that neighbouring days differ by one. */
export const dayNumber = (ms: number): number => {
  const date = new Date(ms)

  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

export type Finished = { day: number; hour: number; isPassed: boolean; isSlain: boolean }

export const record = (s: Saved, done: Finished): Saved => {
  // an earlier day than the last one (a time zone moved) counts as the same day
  const run = s.run === 0 ? 1 : done.day <= s.lastDay ? s.run : done.day === s.lastDay + 1 ? s.run + 1 : 1

  return {
    ...s,
    bonus: s.bonus + (done.isPassed ? 1 : 0),
    lastDay: s.run === 0 ? done.day : Math.max(s.lastDay, done.day),
    run,
    best: Math.max(s.best, run),
    night: s.night || done.hour < 5,
    early: s.early || (done.hour >= 5 && done.hour < 8),
    slayer: s.slayer || done.isSlain,
  }
}

export const runNow = (s: Saved, today: number): number => (s.run > 0 && today - s.lastDay <= 1 ? s.run : 0)

export const xpOf = (tasks: number, s: Saved): number => tasks * 10 + s.bonus * 5 + s.extra
/** The experience at which a level starts: each level needs 100 more than the one before. */
export const levelStart = (level: number): number => 50 * level * (level - 1)
export const levelOf = (xp: number): number => {
  let level = 1

  while (xp >= levelStart(level + 1)) {
    level += 1
  }

  return level
}

type Icon = 'flag' | 'star' | 'rocket' | 'trophy' | 'moon' | 'sunrise' | 'bug' | 'crown' | 'flame' | 'calendar' | 'diamond' | 'check'
export type Badge = { id: string; name: string; icon: Icon; color: string; isEarned: boolean; note: string }

export const badgesOf = (tasks: number, s: Saved): Badge[] => {
  const level = levelOf(xpOf(tasks, s))
  const badge = (id: string, name: string, icon: Icon, color: string, isEarned: boolean, waiting: string, earned = 'Earned'): Badge => ({ id, name, icon, color, isEarned, note: isEarned ? earned : waiting })
  const counted = (n: number, of: number) => `${Math.min(n, of)} of ${of}`

  return [
    badge('first', 'First task', 'flag', '#4FF0C8', tasks >= 1, 'Finish one'),
    badge('ten', 'Ten done', 'star', '#6AA8FF', tasks >= 10, counted(tasks, 10)),
    badge('fifty', 'Fifty done', 'rocket', '#C58BFF', tasks >= 50, counted(tasks, 50)),
    badge('century', 'Century', 'trophy', '#FFD36A', tasks >= 100, counted(tasks, 100)),
    badge('night', 'Night owl', 'moon', '#FF7FB0', s.night, 'After midnight', 'After midnight'),
    badge('early', 'Early bird', 'sunrise', '#FFB45F', s.early, 'Before 8 am', 'Before 8 am'),
    badge('slayer', 'Bug slayer', 'bug', '#FF8F5F', s.slayer, 'Red, then green', 'Red, then green'),
    badge('fivehundred', 'Five hundred', 'crown', '#FFD36A', tasks >= 500, counted(tasks, 500)),
    badge('streak3', '3-day streak', 'flame', '#FFD36A', s.best >= 3, counted(s.best, 3)),
    badge('streak7', '7-day streak', 'flame', '#FF8F5F', s.best >= 7, counted(s.best, 7)),
    badge('streak30', '30-day streak', 'calendar', '#FF7FB0', s.best >= 30, counted(s.best, 30)),
    badge('level10', 'Level 10', 'diamond', '#4FF0C8', level >= 10, `Level ${level} of 10`),
    badge('clean', 'Clean day', 'check', '#4FF0C8', s.clean, '3 tasks, no errors', '3 tasks, no errors'),
  ]
}

/** What one more finished task is worth telling: new badges and a new level, or null. */
export const gained = (before: { tasks: number; saved: Saved }, after: { tasks: number; saved: Saved }): string | null => {
  const had = new Set(badgesOf(before.tasks, before.saved).filter(b => b.isEarned).map(b => b.id))
  const fresh = badgesOf(after.tasks, after.saved).filter(b => b.isEarned && !had.has(b.id))
  const level = levelOf(xpOf(after.tasks, after.saved))
  const said = [
    level > levelOf(xpOf(before.tasks, before.saved)) ? `Level ${level} reached.` : '',
    fresh.length > 0 ? `${fresh.length === 1 ? 'Badge' : 'Badges'} earned: ${fresh.map(b => b.name).join(', ')}.` : '',
  ].filter(Boolean)

  return said.length === 0 ? null : `${said.join(' ')} Type /trophies to see them.`
}

// ------------------------------------------------------------------ pictures

export const FONT = 'font-family="-apple-system, Segoe UI, sans-serif"'

// drawn in a 24 by 24 box
const ICONS: Record<Icon, string> = {
  flag: '<path d="M5 22V3m0 1h13l-3 4.5 3 4.5H5" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  star: '<path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.5 5.800 21l1.4-7L2 9.300l7-.8z" stroke="none"/>',
  rocket: '<path d="M12 1c5 3 6 9 4 15H8C6 10 7 4 12 1zM8 11l-4 5v3l4-2zm8 0l4 5v3l-4-2zM10 18h4l-2 5z" stroke="none"/><circle cx="12" cy="8" r="2.2" fill="#0D1020" stroke="none"/>',
  trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0zm4 11h2v4h3v3H8v-3h3z" stroke="none"/><path d="M7 5H3c0 4 2 6 4 6m10-6h4c0 4-2 6-4 6" fill="none" stroke-width="2"/>',
  moon: '<path d="M15 2a10 10 0 1 0 7 15A9 9 0 0 1 15 2z" stroke="none"/>',
  sunrise: '<path d="M6 17a6 6 0 0 1 12 0z" stroke="none"/><path d="M2 21h20M12 3v4M3.500 9l3 2.500M20.500 9l-3 2.500" fill="none" stroke-width="2.4" stroke-linecap="round"/>',
  bug: '<ellipse cx="12" cy="14" rx="6" ry="8" stroke="none"/><circle cx="12" cy="4.500" r="3" stroke="none"/><path d="M2 9l5 3M2 15h5M3 22l5-4M22 9l-5 3M22 15h-5M21 22l-5-4" fill="none" stroke-width="2" stroke-linecap="round"/>',
  crown: '<path d="M3 19V6l5 5 4-8 4 8 5-5v13z" stroke="none"/>',
  flame: '<path d="M12 1c1 6 8 8 8 14a8 8 0 0 1-16 0c0-3 1-5 3-7 0 3 1 4 3 4-2-4 0-8 2-11z" stroke="none"/>',
  calendar: '<path d="M3 6h18v15H3z" fill="none" stroke-width="2.4" stroke-linejoin="round"/><path d="M3 11h18M8 2v6M16 2v6" fill="none" stroke-width="2.4" stroke-linecap="round"/><path d="M8 15h8v3H8z" stroke="none"/>',
  diamond: '<path d="M6 3h12l5 7-11 12L1 10z" stroke="none"/><path d="M1 10h22M8 10l4 11 4-11" fill="none" stroke="#0D1020" stroke-width="1.2"/>',
  check: '<circle cx="12" cy="12" r="10.5" stroke="none"/><path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#0D1020" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
}

// starts hidden only where movement runs: without it the element is simply there
export const enter = (delay: number, inner: string) => {
  const timing = `keyTimes="0;${(delay / (delay + 0.4)).toFixed(3)};1" dur="${(delay + 0.4).toFixed(2)}s" fill="freeze"`

  return `<g><animate attributeName="opacity" values="0;0;1" ${timing}/><animateTransform attributeName="transform" type="translate" values="0 12;0 12;0 0" ${timing}/>${inner}</g>`
}

export const text = (x: number, y: number, size: number, color: string, said: string, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${FONT} ${extra}>${said}</text>`

const COLUMNS = 3
const CELL = { width: 104, height: 92, gap: 8, left: 16, top: 178 }

/** A badge's icon in its color, its 24-unit square placed at x, y and scaled. */
export const badgeIcon = (icon: Icon, color: string, x: number, y: number, scale: number): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})" fill="${color}" stroke="${color}">${ICONS[icon]}</g>`

const cellOf = (b: Badge, i: number, isMoving: boolean): string => {
  const x = CELL.left + (i % COLUMNS) * (CELL.width + CELL.gap)
  const y = CELL.top + Math.floor(i / COLUMNS) * (CELL.height + CELL.gap)
  const middle = x + CELL.width / 2
  const color = b.isEarned ? b.color : '#6B7194'
  const shine = isMoving && b.isEarned
    ? `<rect x="${x}" y="${y}" width="${CELL.width}" height="${CELL.height}" rx="12" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0"><animate attributeName="opacity" values="0;0.8;0;0" keyTimes="0;0.08;0.2;1" dur="6s" begin="${(1 + i * 0.25).toFixed(2)}s" repeatCount="indefinite"/></rect>`
    : ''

  return [
    `<rect x="${x}" y="${y}" width="${CELL.width}" height="${CELL.height}" rx="12" fill="${b.isEarned ? '#1B2040' : '#141830'}" stroke="${b.isEarned ? b.color : '#2A3052'}" stroke-width="${b.isEarned ? 1.8 : 1}"/>`,
    shine,
    `<g transform="translate(${middle - 18} ${y + 10}) scale(1.5)" fill="${color}" stroke="${color}">${ICONS[b.icon]}</g>`,
    text(middle, y + 66, 14, b.isEarned ? '#F4F6FF' : '#A7AECB', b.name, 'font-weight="700" text-anchor="middle"'),
    text(middle, y + 82, 11, b.isEarned ? '#C3CAE6' : '#7C83A6', b.note, 'text-anchor="middle"'),
  ].join('')
}

/** The wall: level and experience, the two streaks and every badge. */
export const wallSvg = (tasks: number, s: Saved, today: number, isMoving: boolean): Picture => {
  const width = BANNER_WIDTH
  const badges = badgesOf(tasks, s)
  const height = CELL.top + Math.ceil(badges.length / COLUMNS) * (CELL.height + CELL.gap) + 8
  const xp = xpOf(tasks, s)
  const level = levelOf(xp)
  const share = (xp - levelStart(level)) / (levelStart(level + 1) - levelStart(level))
  const inner = width - 32
  const filled = share > 0 ? Math.max(12, Math.round(share * inner)) : 0
  const grow = isMoving ? `<animate attributeName="width" values="0;${filled}" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1" dur="1.1s" fill="freeze"/>` : ''
  const drift = (from: number, to: number, seconds: number) => (isMoving ? `<animate attributeName="cx" values="${from};${to};${from}" dur="${seconds}s" repeatCount="indefinite"/>` : '')
  const streak = (x: number, n: number, label: string, color: string) =>
    `<rect x="${x}" y="108" width="160" height="58" rx="12" fill="#171B30"/>${text(x + 14, 148, 32, color, String(n), 'font-weight="700"')}${text(x + 20 + String(n).length * 18, 142, 12, '#C3CAE6', label)}`

  return {
    width,
    height,
    source: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      '<defs><linearGradient id="bx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4FF0C8"/><stop offset="0.55" stop-color="#6AA8FF"/><stop offset="1" stop-color="#C58BFF"/></linearGradient>',
      `<clipPath id="bc"><rect width="${width}" height="${height}" rx="16"/></clipPath>`,
      '<radialGradient id="bv"><stop offset="0" stop-color="#7F77DD" stop-opacity="0.55"/><stop offset="1" stop-color="#7F77DD" stop-opacity="0"/></radialGradient></defs>',
      `<g clip-path="url(#bc)"><rect width="${width}" height="${height}" fill="#0D1020"/><circle cx="${width - 50}" cy="6" r="150" fill="url(#bv)">${drift(width - 50, 120, 12)}</circle><rect width="${width}" height="4" fill="url(#bx)"/></g>`,
      text(16, 48, 36, '#F4F6FF', `Level ${level}`, 'font-weight="700"'),
      text(16, 70, 13, '#C3CAE6', `${xp} XP, ${levelStart(level + 1) - xp} more to level ${level + 1}`),
      `<rect x="16" y="82" width="${inner}" height="12" rx="6" fill="#252A47"/><rect x="16" y="82" width="${filled}" height="12" rx="6" fill="url(#bx)">${grow}</rect>`,
      streak(16, runNow(s, today), 'days in a row', '#FFD36A'),
      streak(184, s.best, 'longest streak', '#4FF0C8'),
      ...badges.map((b, i) => (isMoving ? enter(0.1 + i * 0.07, cellOf(b, i, true)) : cellOf(b, i, false))),
      '</svg>',
    ].join(''),
  }
}

export const TROPHY_HEIGHT = 200

/** The card for the 100th task. */
export const trophySvg = (width: number, isMoving: boolean): Picture => {
  const middle = width / 2
  const confetti = isMoving
    ? Array.from({ length: 34 }, (_, i) => {
        const x = (i * 83 + 29) % width
        const color = ['#FFD36A', '#FF7FB0', '#4FF0C8', '#6AA8FF', '#C58BFF'][i % 5]!
        const timing = `dur="${(2 + (i % 5) * 0.35).toFixed(2)}s" begin="${((i % 9) * 0.24).toFixed(2)}s" repeatCount="4"`

        return `<rect x="${x}" y="-12" width="6" height="11" rx="1.5" fill="${color}"><animate attributeName="y" values="-12;${TROPHY_HEIGHT + 14}" ${timing}/></rect>`
      }).join('')
    : ''
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 0L-13-190H13z" fill="#FFD36A" opacity="0.09" transform="rotate(${i * 30})"/>`).join('')
  const turn = isMoving ? '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="24s" repeatCount="indefinite"/>' : ''
  const cup = (x: number) => `<g transform="translate(${x} 62) scale(3)" fill="#FFD36A" stroke="#FFD36A">${ICONS.trophy}</g>`

  return {
    width,
    height: TROPHY_HEIGHT,
    source: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${TROPHY_HEIGHT}" viewBox="0 0 ${width} ${TROPHY_HEIGHT}">`,
      `<defs><clipPath id="tc"><rect width="${width}" height="${TROPHY_HEIGHT}" rx="16"/></clipPath></defs>`,
      `<g clip-path="url(#tc)"><rect width="${width}" height="${TROPHY_HEIGHT}" fill="#171226"/><g transform="translate(${middle} 100)"><g>${turn}${rays}</g></g></g>`,
      `<rect x="1" y="1" width="${width - 2}" height="${TROPHY_HEIGHT - 2}" rx="15" fill="none" stroke="#FFD36A" stroke-width="2"/>`,
      cup(middle - 160),
      cup(middle + 88),
      text(middle, 112, 76, '#FFD36A', '100', 'font-weight="800" text-anchor="middle"'),
      text(middle, 144, 22, '#F4F6FF', 'tasks finished', 'font-weight="700" text-anchor="middle"'),
      text(middle, 172, 13, '#C3CAE6', 'The Century badge and the crown hat are yours.', 'text-anchor="middle"'),
      confetti,
      '</svg>',
    ].join(''),
  }
}
