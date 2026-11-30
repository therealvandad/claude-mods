// Atmospheres: a layer drawn over a premium look's backdrop, in its 1600 by 1000 space. Some follow the
// season or the clock, some react to what Claude is doing. No engine calls.

import type { Mood } from './premium'

export const ATMOSPHERES = ['off', 'aurora', 'stars', 'seasons', 'weather', 'constellation', 'grid', 'lava', 'code'] as const
export type Atmosphere = (typeof ATMOSPHERES)[number]

export const ATMOSPHERE_NAMES: Record<Atmosphere, string> = {
  off: 'None',
  aurora: 'Northern lights',
  stars: 'Starfield',
  seasons: 'Seasons',
  weather: 'Weather',
  constellation: 'Constellation',
  grid: 'Grid floor',
  lava: 'Lava lamp',
  code: 'Code rain',
}

export const atmosphereOf = (v: unknown): Atmosphere => (ATMOSPHERES.includes(v as Atmosphere) ? (v as Atmosphere) : 'off')

export type Air = { isMoving: boolean; mood: Mood; hour: number; month: number; actions: number }

const W = 1600
const H = 1000

// a small repeatable random number, so a drawing is the same each time it is drawn
const rand = (seed: number) => {
  let s = seed >>> 0

  return () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0

    return (s >>> 8) / 16777216
  }
}

const f = (n: number) => n.toFixed(1)
const loop = (attr: string, values: string, seconds: number, begin = 0) => `<animate attributeName="${attr}" values="${values}" dur="${f(seconds)}s" begin="-${f(begin)}s" repeatCount="indefinite"/>`
const slide = (values: string, seconds: number, begin = 0) => `<animateTransform attributeName="transform" type="translate" values="${values}" dur="${f(seconds)}s" begin="-${f(begin)}s" repeatCount="indefinite"/>`

const aurora = (a: Air): string => {
  const bands = [
    { y: 220, color: '#4FF0C8', seconds: 18 },
    { y: 300, color: '#6AA8FF', seconds: 24 },
    { y: 380, color: '#C58BFF', seconds: 30 },
  ]

  return `<defs><filter id="atb" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="38"/></filter></defs><g filter="url(#atb)" opacity="0.55">${bands
    .map((b, i) => {
      const d = (shift: number) => `M-200 ${b.y + shift}C300 ${b.y - 160 - shift} 700 ${b.y + 140 + shift} 1100 ${b.y - 60} S1700 ${b.y + 90 - shift} 1900 ${b.y - 40}L1900 ${b.y + 120}C1400 ${b.y + 200} 700 ${b.y + 40} -200 ${b.y + 160}Z`

      return `<path d="${d(0)}" fill="${b.color}" opacity="0.7">${a.isMoving ? `<animate attributeName="d" values="${d(0)};${d(60)};${d(0)}" dur="${b.seconds}s" begin="-${i * 5}s" repeatCount="indefinite"/>${loop('opacity', '0.45;0.85;0.45', b.seconds / 2, i * 3)}` : ''}</path>`
    })
    .join('')}</g>`
}

const stars = (a: Air): string => {
  const r = rand(64)
  const field = Array.from({ length: 140 }, () => `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(0.6 + r() * 1.8)}" fill="#ffffff" opacity="${f(0.25 + r() * 0.6)}"/>`).join('')
  // two copies side by side, so the drift wraps around with no seam
  const seconds = a.mood === 'working' ? 45 : 140

  return `<g opacity="0.8"><g>${a.isMoving ? slide(`0 0;-${W} 0`, seconds) : ''}${field}<g transform="translate(${W} 0)">${field}</g></g></g>`
}

const fall = (count: number, seed: number, draw: (i: number) => string, seconds: [number, number], sway: number): string => {
  const r = rand(seed)

  return Array.from({ length: count }, (_, i) => {
    const x = r() * W
    const dur = seconds[0] + r() * (seconds[1] - seconds[0])
    const start = r() * dur
    const drift = (r() - 0.5) * sway

    return `<g transform="translate(${f(x)} ${f(r() * H)})"><g>${slide(`0 -${H + 60};${f(drift)} 60`, dur, start)}${draw(i)}</g></g>`
  }).join('')
}

const seasonOf = (month: number): 'winter' | 'spring' | 'summer' | 'autumn' => (month === 11 || month <= 1 ? 'winter' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : 'autumn')

const seasons = (a: Air): string => {
  const season = seasonOf(a.month)
  const isNight = a.hour >= 20 || a.hour < 6
  const still = (count: number, draw: (i: number) => string) => {
    const r = rand(9)

    return Array.from({ length: count }, (_, i) => `<g transform="translate(${f(r() * W)} ${f(r() * H)})">${draw(i)}</g>`).join('')
  }

  if (season === 'summer' && isNight) {
    const r = rand(68)

    return Array.from({ length: 36 }, (_, i) => {
      const x = r() * W
      const y = 300 + r() * 650

      return `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="#FFF3A0" opacity="0.2">${a.isMoving ? `${loop('opacity', '0.1;0.95;0.1', 2 + r() * 3, r() * 4)}${slide(`0 0;${f((r() - 0.5) * 80)} ${f((r() - 0.5) * 60)};0 0`, 8 + r() * 6, r() * 8)}` : ''}</circle>`
    }).join('')
  }
  const pieces: Record<typeof season, (i: number) => string> = {
    winter: i => `<circle r="${7 + (i % 3) * 2}" fill="#EEF2FF" opacity="0.85"/>`,
    spring: i => `<ellipse rx="15" ry="8" fill="${i % 2 === 0 ? '#FFB6D0' : '#FFD9E6'}" opacity="0.85" transform="rotate(${i * 37})"/>`,
    summer: () => '<circle r="6" fill="#FFF3C4" opacity="0.6"/>',
    autumn: i => `<path d="M0-22C15-15 20 5 0 22C-20 5-15-15 0-22Z" fill="${['#E07A2E', '#C9472B', '#E8B04A'][i % 3]}" opacity="0.9" transform="rotate(${i * 53})"/>`,
  }
  const count = season === 'winter' ? 70 : 40
  const speed: Record<typeof season, [number, number]> = { winter: [10, 18], spring: [12, 20], summer: [18, 30], autumn: [9, 15] }

  return `<g>${a.isMoving ? fall(count, 63, pieces[season], speed[season], season === 'autumn' ? 260 : 120) : still(count, pieces[season])}</g>`
}

const weather = (a: Air): string => {
  if (a.mood === 'failed') {
    const r = rand(62)
    const rain = Array.from({ length: 90 }, () => {
      const x = r() * (W + 200)
      const y = r() * H

      return `<path d="M${f(x)} ${f(y)}l-14 44" stroke="#9FB8FF" stroke-width="3" opacity="0.5">${a.isMoving ? slide(`0 -${H};-120 0`, 0.7 + r() * 0.4, r()) : ''}</path>`
    }).join('')

    return `<rect width="${W}" height="${H}" fill="#0A1026" opacity="0.35"/><ellipse cx="500" cy="40" rx="700" ry="150" fill="#2A3150" opacity="0.7"/><ellipse cx="1250" cy="20" rx="600" ry="130" fill="#252B47" opacity="0.7"/>${rain}`
  }

  if (a.mood === 'passed' || a.mood === 'win' || a.mood === 'done') {
    const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 0L-60 -900H60Z" fill="#FFD36A" opacity="0.08" transform="rotate(${i * 30})"/>`).join('')

    return `<defs><radialGradient id="atsun"><stop offset="0" stop-color="#FFE7A8" stop-opacity="0.7"/><stop offset="1" stop-color="#FFE7A8" stop-opacity="0"/></radialGradient></defs><circle cx="1400" cy="120" r="420" fill="url(#atsun)"/><g transform="translate(1400 120)"><g>${a.isMoving ? '<animateTransform attributeName="transform" type="rotate" values="0;360" dur="90s" repeatCount="indefinite"/>' : ''}${rays}</g></g>`
  }
  const clouds = a.mood === 'working' ? 5 : 3
  const r = rand(75)

  return Array.from({ length: clouds }, (_, i) => {
    const y = 60 + r() * 260
    const scale = 0.7 + r() * 0.8
    const cloud = `<g transform="scale(${f(scale)})" opacity="0.28" fill="#E6EBFF"><ellipse cx="0" cy="0" rx="120" ry="44"/><ellipse cx="-70" cy="10" rx="80" ry="34"/><ellipse cx="80" cy="12" rx="90" ry="36"/></g>`
    const seconds = (a.mood === 'working' ? 60 : 140) + i * 20

    return `<g transform="translate(0 ${f(y)})"><g>${a.isMoving ? slide(`-300 0;${W + 300} 0`, seconds, r() * seconds) : `<g transform="translate(${f(r() * W)} 0)"></g>`}${a.isMoving ? cloud : ''}</g>${a.isMoving ? '' : `<g transform="translate(${f(200 + i * 500)} 0)">${cloud}</g>`}</g>`
  }).join('')
}

export const CONSTELLATION_MAX = 40

const constellation = (a: Air): string => {
  const r = rand(71)
  const points = Array.from({ length: CONSTELLATION_MAX + 1 }, (_, i) => {
    // a path that wanders across the sky without crossing itself much
    const x = 120 + ((i * 37) % 34) * 40 + r() * 30
    const y = 120 + r() * 600

    return [x, y] as const
  })
  const lines = Math.min(CONSTELLATION_MAX, Math.max(0, a.actions))
  const drawn = points
    .slice(0, lines)
    .map(([x, y], i) => {
      const [nx, ny] = points[i + 1]!
      const length = Math.hypot(nx - x, ny - y)
      const isNewest = i === lines - 1

      return `<path d="M${f(x)} ${f(y)}L${f(nx)} ${f(ny)}" stroke="#C3CAE6" stroke-width="1.6" opacity="0.45"${isNewest && a.isMoving ? ` stroke-dasharray="${f(length)}" stroke-dashoffset="${f(length)}"><animate attributeName="stroke-dashoffset" values="${f(length)};0" dur="1.2s" fill="freeze"/></path>` : '/>'}`
    })
    .join('')
  const dots = points
    .map(([x, y], i) => `<circle cx="${f(x)}" cy="${f(y)}" r="${i <= lines ? 3.2 : 1.6}" fill="#ffffff" opacity="${i <= lines ? 0.85 : 0.25}">${i === lines && a.isMoving ? loop('opacity', '0.25;1;0.25', 2.4) : ''}</circle>`)
    .join('')

  return drawn + dots
}

const grid = (a: Air): string => {
  const horizon = 600
  const vx = W / 2
  const verticals = Array.from({ length: 25 }, (_, i) => {
    const x = -1600 + i * (4800 / 24)

    return `<path d="M${vx} ${horizon}L${f(x)} ${H}" stroke="#FF7FB0" stroke-width="1.5"/>`
  }).join('')
  const across = Array.from({ length: 10 }, (_, i) => {
    const y = horizon + Math.pow(i / 9, 2.2) * (H - horizon)

    return `<path d="M0 ${f(y)}H${W}" stroke="#FF7FB0" stroke-width="1.5"/>`
  }).join('')
  // drawn again on every tool call, so the pulse plays once each time
  const pulse = a.isMoving ? '<animate attributeName="opacity" values="0.9;0.3" dur="1.2s" fill="freeze"/>' : ''

  return `<defs><linearGradient id="atg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7FB0" stop-opacity="0"/><stop offset="1" stop-color="#FF7FB0" stop-opacity="0.25"/></linearGradient></defs><rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#atg)"/><g opacity="0.3">${pulse}${verticals}${across}</g><path d="M0 ${horizon}H${W}" stroke="#FFB6D0" stroke-width="2" opacity="0.6"/>`
}

const lava = (a: Air): string => {
  const r = rand(72)
  const colors = ['#FF7FB0', '#FFB45F', '#C58BFF', '#FF8F5F', '#FFD36A', '#FF5F9E']

  return `<defs><filter id="atl"><feGaussianBlur stdDeviation="30"/></filter></defs><g filter="url(#atl)" opacity="0.55">${colors
    .map((color, i) => {
      const x = 150 + r() * 1300
      const radius = 90 + r() * 120
      const top = 150 + r() * 200
      const bottom = 700 + r() * 250
      const seconds = 22 + r() * 18

      return `<circle cx="${f(x)}" cy="${f(bottom)}" r="${f(radius)}" fill="${color}">${a.isMoving ? `${loop('cy', `${f(bottom)};${f(top)};${f(bottom)}`, seconds, i * 4)}${loop('r', `${f(radius)};${f(radius * 1.25)};${f(radius)}`, seconds / 2, i * 2)}` : ''}</circle>`
    })
    .join('')}</g>`
}

const SNIPPETS = ['const x = await next(e)', 'if (ok) return', 'git push origin', 'npm test', '=> {', 'export default', 'fn(a, b)', '0x1f 0x2a', 'while (true)', 'return null', 'import { h }', 'let i = 0']

const code = (a: Air): string => {
  const r = rand(73)

  return `<g opacity="0.24" font-family="Menlo, monospace" font-size="26" font-weight="700" fill="#4FF0C8">${Array.from({ length: 28 }, (_, i) => {
    const x = 20 + i * 58 + r() * 20
    const said = SNIPPETS[Math.floor(r() * SNIPPETS.length)]!
    const seconds = 14 + r() * 16
    const column = `<text x="0" y="0" writing-mode="tb" letter-spacing="4">${said}</text>`

    return `<g transform="translate(${f(x)} 0)"><g>${a.isMoving ? slide(`0 -500;0 ${H + 100}`, seconds, r() * seconds) : `<g transform="translate(0 ${f(r() * H)})"></g>`}${a.isMoving ? column : ''}</g>${a.isMoving ? '' : `<g transform="translate(0 ${f(r() * 700)})">${column}</g>`}</g>`
  }).join('')}</g>`
}

const LAYERS: Record<Exclude<Atmosphere, 'off'>, (a: Air) => string> = { aurora, stars, seasons, weather, constellation, grid, lava, code }

/** The layer for an atmosphere, or nothing for "off". */
export const atmosphereLayer = (name: Atmosphere, a: Air): string => (name === 'off' ? '' : `<g class="atmosphere">${LAYERS[name](a)}</g>`)
