// The pictures that head the What's new and Go panels. Text beside them stays the app's own, so it follows
// the theme; the banner is dark in every theme and carries its own light text.

import { accent, INK } from './design'

export type Picture = { source: string; width: number; height: number }
export type Stat = { n: number; label: string; color: string }
export type BannerExtra = { stats?: readonly Stat[]; bars?: readonly number[]; isMoving?: boolean }

export const BANNER_WIDTH = 360
export const DAYS_SHOWN = 14

export const GROUP_COLORS: Record<string, string> = {
  New: '#1D9E75',
  Fixed: '#BA7517',
  Changed: '#378ADD',
  'Behind the scenes': '#888780',
  'Most used': '#7F77DD',
  'Settings and look': '#D4537E',
  'Your work': '#1D9E75',
  Lists: '#378ADD',
  Pictures: '#BA7517',
  'Focus and quiet': '#D85A30',
}

export const STAT_COLORS: Record<string, string> = { New: INK.teal, Fixed: INK.gold, Changed: INK.blue }

export const colorOf = (group: string): string => GROUP_COLORS[group] ?? '#888780'

const FONT = 'font-family="-apple-system, Segoe UI, sans-serif"'

// names come from folders, so what XML cannot hold is dropped and the rest is escaped
export const safe = (s: string, most: number): string => {
  const clean = s.replace(/[\u0000-\u001f\ud800-\udfff￾￿]/g, '')

  return (clean.length > most ? `${clean.slice(0, most - 1)}…` : clean).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const drift = (name: string, from: number, to: number, seconds: number) =>
  `<animate attributeName="${name}" values="${from};${to};${from}" dur="${seconds}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.4 0 0.6 1;0.4 0 0.6 1"/>`

/** How many of these dates (YYYY-MM-DD) fall on each of the last days, oldest first. */
export const perDay = (dates: readonly string[], now: number, days = DAYS_SHOWN): number[] => {
  const day = (at: number) => {
    const d = new Date(at)

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  return Array.from({ length: days }, (_, i) => {
    const wanted = day(now - (days - 1 - i) * 86_400_000)

    return dates.filter(x => x === wanted).length
  })
}

const aurora = (id: string, width: number, height: number, isMoving: boolean): string => {
  const glows = [
    { color: '#7F77DD', cx: width - 70, to: width - 190, cy: 6, r: 120, seconds: 11 },
    { color: '#1D9E75', cx: width - 200, to: width - 80, cy: height, r: 110, seconds: 14 },
    { color: '#D4537E', cx: 60, to: 170, cy: height + 10, r: 90, seconds: 17 },
  ]
  const shades = glows
    .map((g, i) => `<radialGradient id="${id}${i}"><stop offset="0" stop-color="${g.color}" stop-opacity="0.62"/><stop offset="1" stop-color="${g.color}" stop-opacity="0"/></radialGradient>`)
    .join('')
  const lights = glows
    .map((g, i) => `<circle cx="${g.cx}" cy="${g.cy}" r="${g.r}" fill="url(#${id}${i})">${isMoving ? drift('cx', g.cx, g.to, g.seconds) : ''}</circle>`)
    .join('')
  const stars = [
    [214, 22],
    [262, 44],
    [306, 18],
    [338, 56],
    [238, 70],
  ]
    .map(
      ([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="1.6" fill="#ffffff" fill-opacity="0.8">${isMoving ? `<animate attributeName="fill-opacity" values="0.15;1;0.15" dur="${3 + i * 0.7}s" repeatCount="indefinite"/>` : ''}</circle>`,
    )
    .join('')

  const shooting = isMoving
    ? `<g opacity="0"><path d="M${width - 10} 4l34-17" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/><circle cx="${width - 10}" cy="4" r="2.6" fill="#ffffff"/><animateTransform attributeName="transform" type="translate" values="0 0;-190 95;-190 95" keyTimes="0;0.16;1" dur="5.5s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0.9;0;0" keyTimes="0;0.12;0.17;1" dur="5.5s" repeatCount="indefinite"/></g>`
    : ''

  return `<defs>${shades}<clipPath id="${id}clip"><rect width="${width}" height="${height}" rx="16"/></clipPath></defs><g clip-path="url(#${id}clip)"><rect width="${width}" height="${height}" fill="${INK.ground}"/>${lights}${stars}${shooting}</g>`
}

export const bannerSvg = (title: string, subtitle: string, extra: BannerExtra = {}): Picture => {
  const { stats = [], bars = [], isMoving = false } = extra
  const width = BANNER_WIDTH
  const hasBars = bars.some(n => n > 0)
  const height = hasBars ? 210 : stats.length > 0 ? 148 : 96
  const id = `nb${title.replace(/[^a-z]/gi, '').toLowerCase()}`
  // the same accent stripe along the top as every other panel
  const stripe = `<defs>${accent(id)}</defs><rect width="${width}" height="4" fill="url(#${id}a)" clip-path="url(#${id}clip)"/>`
  const numbers = stats
    .map((s, i) => {
      const x = 18 + i * 86

      return `<text x="${x}" y="115" ${FONT} font-size="28" font-weight="700" fill="${s.color}">${Math.round(s.n)}</text><text x="${x}" y="134" ${FONT} font-size="13" fill="${INK.sub}">${safe(s.label, 12)}</text>`
    })
    .join('')
  const most = Math.max(1, ...bars)
  const chart = hasBars
    ? bars
        .slice(-DAYS_SHOWN)
        .map((n, i) => {
          const tall = n === 0 ? 3 : 8 + Math.round((n / most) * 26)
          const grow = isMoving
            ? `<animate attributeName="height" from="0" to="${tall}" dur="0.7s" fill="freeze"/><animate attributeName="y" from="184" to="${184 - tall}" dur="0.7s" fill="freeze"/>`
            : ''

          return `<rect x="${18 + i * 23.5}" y="${184 - tall}" width="18" height="${tall}" rx="3" fill="${n === 0 ? INK.track : INK.blue}">${grow}</rect>`
        })
        .join('') + `<text x="18" y="201" ${FONT} font-size="11" fill="${INK.muted}">commits per day, last ${DAYS_SHOWN} days</text>`
    : ''

  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${aurora(id, width, height, isMoving)}${stripe}<text x="18" y="53" ${FONT} font-size="28" font-weight="700" fill="${INK.text}">${safe(title, 22)}</text><text x="18" y="76" ${FONT} font-size="14" fill="${INK.sub}">${safe(subtitle, 46)}</text>${numbers}${chart}</svg>`,
    width,
    height,
  }
}

export const barSvg = (color: string): Picture => ({
  source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6 22" width="6" height="22"><rect width="6" height="22" rx="3" fill="${color}"/></svg>`,
  width: 6,
  height: 22,
})
