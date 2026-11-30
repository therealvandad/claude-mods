// The store front: which mods go on the shelves and the pictures that stand for them. No engine calls.

import type { CatalogMod } from './catalog'
import { baseName, GUARDS, NEEDED, SELF } from './pure'

export type Group = { id: string; label: string; categories: readonly string[] }

export const GROUPS: readonly Group[] = [
  { id: 'all', label: 'All', categories: [] },
  { id: 'look', label: 'Look', categories: ['look', 'layout'] },
  { id: 'helpers', label: 'Helpers', categories: ['assist', 'prompts', 'notes', 'learning', 'git'] },
  { id: 'animation', label: 'Animation', categories: ['animation', 'progress', 'charts'] },
  { id: 'fun', label: 'Fun', categories: ['fun'] },
  { id: 'safety', label: 'Safety', categories: ['safety'] },
  { id: 'more', label: 'More', categories: ['settings', 'alerts', 'manager'] },
]

export const FEATURED: readonly { bundle: string; title: string }[] = [
  { bundle: 'look', title: 'Make it pretty' },
  { bundle: 'focus', title: 'Stay focused' },
  { bundle: 'dev', title: 'Coding kit' },
  { bundle: 'calm', title: 'Calm and quiet' },
]

export const PER_PAGE = 8

/** Mods the store never offers to switch off or remove. */
export const isProtected = (name: string): boolean => GUARDS.includes(baseName(name)) || NEEDED.includes(baseName(name)) || baseName(name) === SELF

export type Status = 'enabled' | 'disabled' | 'error' | 'absent' | 'unknown'
export type Offer = { kind: 'protected' | 'on' | 'get' | 'fix' | 'unknown'; label: string; verb: 'install' | 'enable' | 'disable' | null }

/** What a card can offer. A button only ever puts a command in the message box. */
export const offerOf = (name: string, status: Status): Offer => {
  if (status === 'unknown') {
    return { kind: 'unknown', label: 'Status not read', verb: null }
  }

  if (status === 'enabled') {
    return isProtected(name) ? { kind: 'protected', label: 'Protected, stays on', verb: null } : { kind: 'on', label: 'Turn off', verb: 'disable' }
  }

  if (status === 'error') {
    return { kind: 'fix', label: 'Did not load', verb: null }
  }

  return { kind: 'get', label: status === 'absent' ? 'Get' : 'Turn on', verb: status === 'absent' ? 'install' : 'enable' }
}

/** The shelves: switched-on mods first, then by name, narrowed by group. */
export const shelf = (mods: readonly CatalogMod[], group: string, statuses: (name: string) => Status): CatalogMod[] => {
  const wanted = GROUPS.find(g => g.id === group)?.categories ?? []

  return mods
    .filter(m => wanted.length === 0 || wanted.includes(m.category))
    .sort((a, b) => Number(statuses(b.name) === 'enabled') - Number(statuses(a.name) === 'enabled') || a.name.localeCompare(b.name))
}

// ------------------------------------------------------------------ pictures

export type Picture = { source: string; width: number; height: number }

const FONT = 'font-family="-apple-system, Segoe UI, sans-serif"'
const safe = (s: string) => s.replace(/[\u0000-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// one eased there-and-back animation; without movement support the element keeps its first value
const wave = (name: string, values: readonly number[], seconds: number, begin = 0): string =>
  `<animate attributeName="${name}" values="${values.join(';')}" dur="${seconds}s" begin="-${begin}s" repeatCount="indefinite" calcMode="spline" keyTimes="${values.map((_, i) => (i / (values.length - 1)).toFixed(3)).join(';')}" keySplines="${Array(values.length - 1).fill('0.45 0 0.55 1').join(';')}"/>`

const spin = (cx: number, cy: number, seconds: number, back = false) =>
  `<animateTransform attributeName="transform" type="rotate" from="${back ? 360 : 0} ${cx} ${cy}" to="${back ? 0 : 360} ${cx} ${cy}" dur="${seconds}s" repeatCount="indefinite"/>`

const seedOf = (text: string): number => [...text].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

// the ground every panel in these mods stands on
const GROUND = '#0D1020'

const SKINS: Record<string, { ground: string; a: string; b: string }> = {
  look: { ground: GROUND, a: '#c58bff', b: '#ff7fb0' },
  helpers: { ground: GROUND, a: '#6aa8ff', b: '#4ff0c8' },
  animation: { ground: GROUND, a: '#ff7fb0', b: '#ffd36a' },
  fun: { ground: GROUND, a: '#ffd36a', b: '#ff8f5f' },
  safety: { ground: GROUND, a: '#4ff0c8', b: '#9fe1cb' },
  more: { ground: GROUND, a: '#8b93b8', b: '#6aa8ff' },
}

export const groupOf = (category: string): string => GROUPS.find(g => g.categories.includes(category))?.id ?? 'more'

const art = (group: string, seed: number, a: string, b: string, isMoving: boolean): string => {
  const move = (x: string) => (isMoving ? x : '')
  const at = (seed % 30) - 15
  const phase = (seed % 50) / 10

  if (group === 'look') {
    return `<g><rect x="${118 + at}" y="14" width="46" height="46" rx="12" fill="${a}">${move(spin(141 + at, 37, 14))}</rect><circle cx="${170 + at / 2}" cy="44" r="20" fill="${b}" opacity="0.85">${move(wave('cy', [44, 32, 44], 4, phase))}</circle></g>`
  }

  if (group === 'helpers') {
    return [0, 1, 2, 3, 4].map(i => {
      const h = 14 + ((seed >>> (i * 3)) % 30)

      return `<rect x="${104 + i * 18}" y="${60 - h}" width="11" height="${h}" rx="3" fill="${i % 2 === 0 ? a : b}">${move(wave('height', [h, h + 12, h], 2.4, i * 0.4 + phase) + wave('y', [60 - h, 48 - h, 60 - h], 2.4, i * 0.4 + phase))}</rect>`
    }).join('')
  }

  if (group === 'animation') {
    return `<circle cx="148" cy="36" r="24" fill="none" stroke="#ffffff" stroke-opacity="0.15" stroke-width="2"/><g><circle cx="148" cy="12" r="8" fill="${a}"/><circle cx="148" cy="60" r="5" fill="${b}"/>${move(spin(148, 36, 5))}</g><circle cx="148" cy="36" r="9" fill="${b}">${move(wave('r', [9, 13, 9], 2, phase))}</circle>`
  }

  if (group === 'fun') {
    return [[124, 22, 5], [158, 16, 3.5], [178, 40, 6], [136, 48, 4], [162, 56, 3]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 === 0 ? a : b}">${move(wave('cy', [y!, y! - 9, y!], 1.6 + i * 0.35, phase + i * 0.3))}</circle>`).join('')
  }

  if (group === 'safety') {
    return `<circle cx="148" cy="36" r="22" fill="none" stroke="${a}" stroke-width="2">${move(wave('r', [22, 34, 22], 3, phase) + wave('stroke-opacity', [0.8, 0, 0.8], 3, phase))}</circle><path d="M148 12l24 8v15c0 13-10 21-24 26-14-5-24-13-24-26V20z" fill="${a}"/><path d="M137 36l8 8 15-15" fill="none" stroke="#0d1020" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
  }

  return `<g><circle cx="150" cy="36" r="18" fill="none" stroke="${a}" stroke-width="9" stroke-dasharray="8 6.1"/>${move(spin(150, 36, 12))}</g><circle cx="150" cy="36" r="5" fill="${b}"/>`
}

/** A card's cover: a drawing for its group, varied by the mod's name, with the name in large type. */
export const coverSvg = (name: string, category: string, width: number, isMoving: boolean): Picture => {
  const group = groupOf(category)
  const skin = SKINS[group] ?? SKINS.more!
  const seed = seedOf(name)
  const height = Math.round(width * 0.46)
  const shown = name.length > 15 ? `${name.slice(0, 14)}…` : name

  return {
    width,
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 200 92"><defs><radialGradient id="g"><stop offset="0" stop-color="${skin.a}" stop-opacity="0.5"/><stop offset="1" stop-color="${skin.a}" stop-opacity="0"/></radialGradient><linearGradient id="s"><stop offset="0" stop-color="${skin.a}"/><stop offset="1" stop-color="${skin.b}"/></linearGradient><clipPath id="c"><rect width="200" height="92" rx="12"/></clipPath></defs><g clip-path="url(#c)"><rect width="200" height="92" fill="${skin.ground}"/><circle cx="${50 + (seed % 90)}" cy="0" r="80" fill="url(#g)">${isMoving ? wave('cx', [30, 170, 30], 9 + (seed % 5), seed % 7) : ''}</circle>${art(group, seed, skin.a, skin.b, isMoving)}<rect width="200" height="3" fill="url(#s)"/><text x="12" y="80" font-size="${shown.length > 11 ? 17 : 21}" font-weight="700" fill="#f4f6ff" ${FONT}>${safe(shown)}</text></g></svg>`,
  }
}

/** The head of the store: a drifting aurora, the title and the counts. */
export const storeBannerSvg = (total: number, on: number | null, width: number, isMoving: boolean): Picture => {
  const glow = (id: string, color: string, cx: number, to: number, cy: number, r: number, seconds: number) =>
    `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="0.6"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})">${isMoving ? wave('cx', [cx, to, cx], seconds) : ''}</circle>`
  const stars = Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 97 + 31) % 470}" cy="${10 + ((i * 43) % 96)}" r="${i % 3 === 0 ? 1.8 : 1.1}" fill="#ffffff" opacity="0.7">${isMoving ? wave('opacity', [0.7, 0.1, 0.7], 2 + (i % 4), i * 0.37) : ''}</circle>`).join('')
  const sweep = isMoving ? `<rect y="0" width="90" height="5" fill="#ffffff" opacity="0.8"><animate attributeName="x" values="-100;500;500" keyTimes="0;0.45;1" dur="4.5s" repeatCount="indefinite"/></rect>` : ''

  return {
    width,
    height: Math.round((width * 116) / 480),
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round((width * 116) / 480)}" viewBox="0 0 480 116"><defs><clipPath id="c"><rect width="480" height="116" rx="16"/></clipPath><linearGradient id="s"><stop offset="0" stop-color="#4ff0c8"/><stop offset="0.5" stop-color="#6aa8ff"/><stop offset="1" stop-color="#c58bff"/></linearGradient></defs><g clip-path="url(#c)"><rect width="480" height="116" fill="#0d1020"/>${glow('a', '#7f77dd', 410, 250, 0, 170, 12)}${glow('b', '#1d9e75', 120, 300, 128, 140, 15)}${glow('d', '#d4537e', 20, 110, 120, 100, 18)}${stars}<rect width="480" height="5" fill="url(#s)"/>${sweep}<text x="22" y="62" font-size="36" font-weight="700" fill="#f4f6ff" ${FONT}>Mod store</text><text x="22" y="92" font-size="15" fill="#c3cae6" ${FONT}>${total} mods${on === null ? '' : `, ${on} switched on`}</text></g></svg>`,
  }
}
