// Atmospheres: a layer drawn over a premium look's backdrop, in its 1600 by 1000 space. Some follow the
// season or the clock, some react to what Claude is doing. No engine calls.

import type { Mood } from './premium'

export const ATMOSPHERES = ['off', 'aurora', 'stars', 'seasons', 'weather', 'constellation', 'grid', 'lava', 'code', 'sky', 'city', 'underwater', 'mountains', 'planet', 'campfire'] as const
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
  sky: 'Sky by the clock',
  city: 'City at night',
  underwater: 'Underwater',
  mountains: 'Mountains',
  planet: 'Planet',
  campfire: 'Campfire',
}

export const atmosphereOf = (v: unknown): Atmosphere => (ATMOSPHERES.includes(v as Atmosphere) ? (v as Atmosphere) : 'off')

export type Air = { isMoving: boolean; mood: Mood; hour: number; month: number; actions: number; steps?: { done: number; total: number }; streak?: number }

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

// the sky's colors through the day: top and bottom of the gradient
const SKY: readonly { from: number; top: string; bottom: string }[] = [
  { from: 0, top: '#05081C', bottom: '#1A1640' },
  { from: 5, top: '#2A2A6B', bottom: '#FF9A7A' },
  { from: 8, top: '#2E6FD8', bottom: '#9FD3FF' },
  { from: 17, top: '#3A3A8C', bottom: '#FF8F5F' },
  { from: 20, top: '#0B0F2E', bottom: '#3A2A6B' },
]

const sky = (a: Air): string => {
  const now = [...SKY].reverse().find(s => a.hour >= s.from) ?? SKY[0]!
  const isDay = a.hour >= 6 && a.hour < 19
  // the sun rises on the left at six and sets on the right at seven; the moon does the same at night
  const share = isDay ? (a.hour - 6) / 13 : ((a.hour + 24 - 19) % 24) / 11
  const x = 150 + share * 1300
  const y = 700 - Math.sin(share * Math.PI) * 560
  const body = isDay
    ? `<circle cx="${f(x)}" cy="${f(y)}" r="70" fill="#FFD36A"/><circle cx="${f(x)}" cy="${f(y)}" r="140" fill="#FFD36A" opacity="0.18">${a.isMoving ? loop('r', '130;160;130', 6) : ''}</circle>`
    : `<circle cx="${f(x)}" cy="${f(y)}" r="56" fill="#EEF2FF"/><circle cx="${f(x + 22)}" cy="${f(y - 14)}" r="50" fill="${now.top}"/>`
  const r = rand(65)
  const stars = isDay ? '' : Array.from({ length: 90 }, () => `<circle cx="${f(r() * W)}" cy="${f(r() * 650)}" r="${f(0.8 + r() * 1.6)}" fill="#ffffff" opacity="${f(0.3 + r() * 0.6)}">${a.isMoving && r() < 0.3 ? loop('opacity', '0.2;1;0.2', 2 + r() * 4, r() * 3) : ''}</circle>`).join('')

  return `<defs><linearGradient id="atsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${now.top}"/><stop offset="1" stop-color="${now.bottom}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#atsky)" opacity="0.75"/>${stars}${body}`
}

const city = (a: Air): string => {
  const r = rand(66)
  let x = -20
  const buildings: string[] = []
  const windows: string[] = []

  while (x < W + 40) {
    const w = 70 + r() * 90
    const h = 180 + r() * 380
    const top = H - 40 - h
    buildings.push(`<rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="${r() < 0.5 ? '#141A35' : '#1A2142'}"/>`)

    for (let wy = top + 20; wy < H - 70; wy += 34) {
      for (let wx = x + 14; wx < x + w - 18; wx += 26) {
        if (r() < 0.38) {
          const blink = a.isMoving && r() < 0.15 ? loop('opacity', '0.9;0.1;0.9', 4 + r() * 8, r() * 8) : ''
          windows.push(`<rect x="${f(wx)}" y="${f(wy)}" width="10" height="14" fill="#FFD98A" opacity="0.85">${blink}</rect>`)
        }
      }
    }
    x += w + 6
  }
  const cars = a.isMoving
    ? Array.from({ length: 8 }, (_, i) => {
        const isRight = i % 2 === 0
        const seconds = 6 + r() * 8

        return `<g><animateTransform attributeName="transform" type="translate" values="${isRight ? `-60 0;${W + 60} 0` : `${W + 60} 0;-60 0`}" dur="${f(seconds)}s" begin="-${f(r() * seconds)}s" repeatCount="indefinite"/><rect x="0" y="${isRight ? 968 : 982}" width="28" height="7" rx="3" fill="${isRight ? '#FFF3A0' : '#FF5F5F'}"/></g>`
      }).join('')
    : ''

  return `<rect y="${H - 40}" width="${W}" height="40" fill="#0D1020"/>${buildings.join('')}${windows.join('')}${cars}`
}

const underwater = (a: Air): string => {
  const r = rand(67)
  const rays = Array.from({ length: 6 }, (_, i) => {
    const x = 150 + i * 260 + r() * 80

    return `<path d="M${f(x)} -20L${f(x + 120)} -20L${f(x + 340)} ${H}L${f(x + 160)} ${H}Z" fill="#9FE1FF" opacity="0.06">${a.isMoving ? loop('opacity', '0.03;0.1;0.03', 7 + i * 1.5, i * 2) : ''}</path>`
  }).join('')
  const bubbles = Array.from({ length: 40 }, () => {
    const x = r() * W
    const size = 4 + r() * 16
    const seconds = 8 + r() * 10
    const bubble = `<circle cx="0" cy="0" r="${f(size)}" fill="none" stroke="#BFEFFF" stroke-width="2" opacity="0.55"/><circle cx="${f(-size / 3)}" cy="${f(-size / 3)}" r="${f(size / 4)}" fill="#ffffff" opacity="0.5"/>`

    return a.isMoving
      ? `<g transform="translate(${f(x)} 0)"><g>${slide(`0 ${H + 40};${f((r() - 0.5) * 80)} -40`, seconds, r() * seconds)}${bubble}</g></g>`
      : `<g transform="translate(${f(x)} ${f(r() * H)})">${bubble}</g>`
  }).join('')

  return `<rect width="${W}" height="${H}" fill="#0B3A5A" opacity="0.35"/>${rays}${bubbles}`
}

const ridge = (seed: number, base: number, height: number) => {
  const r = rand(seed)
  const points = Array.from({ length: 12 }, (_, i) => `${f(-300 + i * 200)} ${f(base - r() * height)}`)

  return `M-300 ${H}L${points.join('L')}L${W + 300} ${f(base - r() * height)}L${W + 300} ${H}Z`
}

const mountains = (a: Air): string =>
  [
    { seed: 741, base: 640, height: 320, color: '#2E3560', seconds: 80, reach: 40 },
    { seed: 742, base: 760, height: 260, color: '#3D4A80', seconds: 50, reach: 80 },
    { seed: 743, base: 880, height: 180, color: '#5A6AA8', seconds: 30, reach: 140 },
  ]
    .map(m => `<g opacity="0.85">${a.isMoving ? `<animateTransform attributeName="transform" type="translate" values="0 0;-${m.reach} 0;0 0" dur="${m.seconds}s" repeatCount="indefinite"/>` : ''}<path d="${ridge(m.seed, m.base, m.height)}" fill="${m.color}"/></g>`)
    .join('') + `<defs><linearGradient id="atmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#C3CAE6" stop-opacity="0.18"/></linearGradient></defs><rect y="${H - 360}" width="${W}" height="360" fill="url(#atmist)"/>`

const planet = (a: Air): string => {
  const cx = 1250
  const cy = 330
  const radius = 150
  const done = a.steps?.done ?? 0
  const total = a.steps?.total ?? 0
  const share = total > 0 ? Math.min(1, done / total) : 0
  const round = 2 * Math.PI * (radius + 40)
  // bands slide across the face, so the planet looks as if it turns; faster while Claude works
  const seconds = a.mood === 'working' ? 20 : 60
  const bands = [0, 1, 2, 3, 4]
    .map(i => `<rect x="${cx - radius * 3}" y="${cy - radius + i * 64}" width="${radius * 6}" height="32" fill="${i % 2 === 0 ? '#4FD68C' : '#2F9E6A'}" opacity="0.55"/>`)
    .join('')
  const spots = [0, 1, 2]
    .map(i => `<ellipse cx="${cx - radius * 2 + i * 210}" cy="${cy - 40 + i * 50}" rx="60" ry="30" fill="#ffffff" opacity="0.18"/>`)
    .join('')
  const ring = total > 0 ? `<circle cx="${cx}" cy="${cy}" r="${radius + 40}" fill="none" stroke="#252A47" stroke-width="10"/><circle cx="${cx}" cy="${cy}" r="${radius + 40}" fill="none" stroke="#FFD36A" stroke-width="10" stroke-linecap="round" stroke-dasharray="${f(share * round)} ${f(round)}" transform="rotate(-90 ${cx} ${cy})"/>` : ''

  return `<defs><clipPath id="atpc"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath><radialGradient id="atps" cx="0.35" cy="0.3"><stop offset="0" stop-color="#9FD3FF"/><stop offset="1" stop-color="#1F5FA8"/></radialGradient></defs>${ring}<circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#atps)"/><g clip-path="url(#atpc)"><g>${a.isMoving ? `<animateTransform attributeName="transform" type="translate" values="0 0;${radius * 2} 0" dur="${seconds}s" repeatCount="indefinite"/>` : ''}${bands}${spots}</g></g><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#9FD3FF" stroke-width="2" opacity="0.5"/><circle cx="${cx - 50}" cy="${cy - 50}" r="${radius}" fill="#0D1020" opacity="0.25" clip-path="url(#atpc)"/>`
}

/** Days in a row with activity, ending today or yesterday, from a record keyed by day ("2026-11-30"). */
export const streakOf = (days: Record<string, unknown>, todayMs: number): number => {
  const key = (ms: number) => {
    const d = new Date(ms)

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  // a streak still stands on a day not yet started
  let at = days[key(todayMs)] === undefined ? todayMs - 86_400_000 : todayMs
  let n = 0

  while (days[key(at)] !== undefined && n < 400) {
    n += 1
    at -= 86_400_000
  }

  return n
}

/** How big the fire is for a streak: a flicker for none, a blaze from about ten days. */
export const fireScale = (streak: number): number => Math.min(3, 0.8 + Math.max(0, streak) * 0.22)

const campfire = (a: Air): string => {
  const scale = fireScale(a.streak ?? 0)
  const cx = W / 2
  const base = 900
  const flame = (color: string, w: number, h: number, seconds: number) => {
    const d = (k: number) => `M${f(cx - w)} ${base}C${f(cx - w)} ${f(base - h * 0.5)} ${f(cx - w * 0.3)} ${f(base - h * k)} ${f(cx)} ${f(base - h * k * 1.1)}C${f(cx + w * 0.3)} ${f(base - h * k)} ${f(cx + w)} ${f(base - h * 0.5)} ${f(cx + w)} ${base}Z`

    return `<path d="${d(0.9)}" fill="${color}">${a.isMoving ? `<animate attributeName="d" values="${d(0.9)};${d(1.05)};${d(0.85)};${d(0.9)}" dur="${seconds}s" repeatCount="indefinite"/>` : ''}</path>`
  }
  const r = rand(78)
  const sparkCount = Math.min(30, Math.round((a.streak ?? 0) * 3))
  const sparks = a.isMoving
    ? Array.from({ length: sparkCount }, () => {
        const seconds = 2 + r() * 2.5

        return `<circle cx="${f(cx + (r() - 0.5) * 60 * scale)}" cy="${base - 40}" r="${f(2 + r() * 3)}" fill="#FFD36A"><animate attributeName="cy" values="${base - 40};${f(base - 260 * scale - r() * 200)}" dur="${f(seconds)}s" begin="-${f(r() * seconds)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="${f(seconds)}s" begin="-${f(r() * seconds)}s" repeatCount="indefinite"/></circle>`
      }).join('')
    : ''

  return [
    `<defs><radialGradient id="atfg"><stop offset="0" stop-color="#FF8F5F" stop-opacity="0.45"/><stop offset="1" stop-color="#FF8F5F" stop-opacity="0"/></radialGradient></defs>`,
    `<circle cx="${cx}" cy="${base - 40}" r="${f(220 * scale)}" fill="url(#atfg)">${a.isMoving ? loop('opacity', '0.8;1;0.8', 1.6) : ''}</circle>`,
    flame('#FF5F3D', 60 * scale, 170 * scale, 0.9),
    flame('#FF8F5F', 42 * scale, 130 * scale, 0.7),
    flame('#FFD36A', 24 * scale, 80 * scale, 0.5),
    `<rect x="${cx - 110}" y="${base - 8}" width="220" height="26" rx="13" fill="#6B4226" transform="rotate(-8 ${cx} ${base})"/><rect x="${cx - 110}" y="${base - 8}" width="220" height="26" rx="13" fill="#5A361E" transform="rotate(8 ${cx} ${base})"/>`,
    sparks,
  ].join('')
}

const LAYERS: Record<Exclude<Atmosphere, 'off'>, (a: Air) => string> = { aurora, stars, seasons, weather, constellation, grid, lava, code, sky, city, underwater, mountains, planet, campfire }

/** The layer for an atmosphere, or nothing for "off". */
export const atmosphereLayer = (name: Atmosphere, a: Air): string => (name === 'off' ? '' : `<g class="atmosphere">${LAYERS[name](a)}</g>`)
